'use strict';
// Owns one desktop window per monitor that has a wallpaper.
const { BrowserWindow, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const w = require('./win32');
const host = require('./desktop-host');
const webSession = require('./web-session');
const { listAppWindows } = require('./app-windows');
const { MouseForwarder } = require('./mouse-forwarder');
const { coverageOf, pauseReason } = require('../core/playback');
const { nextItem } = require('../core/playlist');

const PLAYER = path.join(__dirname, '..', 'player');
const MAX_CRASHES = 3;
const FADE_MS = 700;
const READY_TIMEOUT = 5000; // stop waiting for a slow wallpaper before removing the old one
const START_TIMEOUT = 10000; // a video that has not played or failed by now is stuck
const RETRY_FAILED_AFTER = 10 * 60 * 1000;

class WallpaperWindows {
  constructor({ data, thumbFolder, onChange, save }) {
    this.data = data;
    this.thumbFolder = thumbFolder;
    this.onChange = onChange;
    this.save = save;
    this.views = new Map(); // display id -> view
    this.crashes = new Map(); // wallpaper id -> count
    this.leaving = new Set(); // replaced views that are fading out
    this.rotations = new Map(); // display id -> {bag, playedMs}
    this.failed = new Map(); // wallpaper id -> when it failed
    this.lastUpdate = Date.now();
    this.mouse = new MouseForwarder(() => this.mouseTargets());
    this.conditions = { userPaused: false, onBattery: false, locked: false };
  }

  /** Makes the open windows match the assignments and the connected monitors. */
  sync() {
    const displays = new Map(screen.getAllDisplays().map((d) => [String(d.id), d]));
    for (const displayId of [...this.views.keys()]) {
      if (!displays.has(displayId)) this.close(displayId);
    }
    for (const [displayId, display] of displays) {
      const wallpaper = this.choose(displayId);
      const view = this.views.get(displayId);
      const bounds = screen.dipToScreenRect(null, display.bounds);
      if (!wallpaper) {
        this.close(displayId);
      } else if (!view || view.wallpaper.id !== wallpaper.id) {
        this.open(displayId, display, wallpaper, bounds);
      } else if (JSON.stringify(view.bounds) !== JSON.stringify(bounds) || view.scale !== display.scaleFactor) {
        view.bounds = bounds;
        view.scale = display.scaleFactor;
        if (view.desktop) host.place(view.hwnd, view.desktop, bounds);
      }
    }
    this.update();
  }

  playlistOn(displayId) {
    return this.data.playlists.find((item) => item.id === this.data.assignments[displayId]) || null;
  }

  isUsable(wallpaperId) {
    const item = this.data.wallpapers.find((entry) => entry.id === wallpaperId);
    if (!item || Date.now() - (this.failed.get(wallpaperId) ?? -Infinity) < RETRY_FAILED_AFTER) return false;
    return item.type === 'url' || fs.existsSync(item.source);
  }

  /** The wallpaper a monitor should show now, or undefined. */
  choose(displayId) {
    let id = this.data.assignments[displayId];
    const playlist = this.playlistOn(displayId);
    if (playlist) {
      if (!playlist.items.includes(this.data.positions[displayId])) this.step(displayId, playlist);
      id = this.data.positions[displayId];
    } else {
      delete this.data.positions[displayId];
    }
    return this.data.wallpapers.find((item) => item.id === id);
  }

  /** Moves a monitor's playlist on by one. With nothing usable, it stays put so its error can be seen. */
  step(displayId, playlist) {
    const { bag } = this.rotations.get(displayId) || {};
    const next = nextItem(playlist, { current: this.data.positions[displayId], bag }, (id) => this.isUsable(id));
    this.data.positions[displayId] = next ? next.current : this.data.positions[displayId] ?? playlist.items[0];
    this.rotations.set(displayId, { bag: next ? next.bag : [], playedMs: 0 });
    this.save();
  }

  /** Forgets how far a monitor had got, because it was given something else to show. */
  restartPlaylist(displayId) {
    this.rotations.delete(displayId);
    this.failed.clear(); // choosing it again is a request to try again
    delete this.data.positions[displayId];
  }

  /** Shows the next wallpaper on one monitor, or on every monitor that has a playlist. */
  next(displayId = null) {
    for (const id of displayId === null ? [...this.views.keys()] : [displayId]) {
      const playlist = this.playlistOn(id);
      if (playlist) this.step(id, playlist);
    }
    this.sync();
    this.onChange();
  }

  open(displayId, display, wallpaper, bounds) {
    // The old wallpaper stays in front until the new one has something to show.
    let previous = this.views.get(displayId) || null;
    if (previous && !previous.ready && previous.previous) {
      const visible = previous.previous;
      previous.previous = null;
      this.destroy(previous);
      previous = visible;
    }
    const isVideo = wallpaper.type === 'video';
    const web = isVideo ? null : webSession.prepare(wallpaper);
    const win = new BrowserWindow({
      ...display.bounds,
      show: false, frame: false, thickFrame: false, skipTaskbar: true, focusable: false,
      backgroundColor: '#000000', title: 'Backdrop wallpaper',
      webPreferences: {
        preload: path.join(PLAYER, isVideo ? 'video-preload.js' : 'web-preload.js'),
        sandbox: true, contextIsolation: true, nodeIntegration: false,
        backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required', disableDialogs: true,
        ...(web && { partition: web.partition }),
      },
    });
    const view = {
      win, wallpaper, bounds, scale: display.scaleFactor, hwnd: w.handleOf(win), desktop: null,
      reason: null, sentPaused: false, error: null, ready: false, started: false, previous,
    };
    this.views.set(displayId, view);

    const { webContents } = win;
    webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    webContents.on('will-navigate', (event) => event.preventDefault());
    webContents.ipc.on('wallpaper:error', (_event, message) => this.setError(view, String(message).slice(0, 300)));
    webContents.ipc.on('wallpaper:playing', () => { view.started = true; this.setError(view, null); this.markReady(view); this.scheduleThumbnail(view); });
    webContents.on('did-fail-load', (_event, code, description, _url, isMainFrame) => {
      if (isMainFrame && code !== -3) this.setError(view, `The page could not be loaded (${description || code}).`);
    });
    webContents.on('render-process-gone', () => {
      if (this.views.get(displayId) !== view) return;
      const count = (this.crashes.get(wallpaper.id) || 0) + 1;
      this.crashes.set(wallpaper.id, count);
      if (count > MAX_CRASHES) {
        this.setError(view, 'This wallpaper keeps crashing and was stopped.');
        return;
      }
      this.close(displayId);
      setTimeout(() => this.sync(), 1000);
    });
    webContents.on('did-finish-load', () => {
      this.applyOptions(wallpaper);
      webContents.send('wallpaper:paused', Boolean(view.reason));
      view.sentPaused = Boolean(view.reason);
      if (isVideo) webContents.send('video:source', pathToFileURL(wallpaper.source).href);
      else if (!view.error) {
        setTimeout(() => this.markReady(view), 300); // time to draw a first frame
        this.scheduleThumbnail(view);
      }
    });

    view.readyTimer = setTimeout(() => this.markReady(view), READY_TIMEOUT);
    if (isVideo) {
      view.startTimer = setTimeout(() => {
        if (!view.started && !view.error && !view.reason) this.setError(view, 'The video did not start.');
      }, START_TIMEOUT);
    }
    this.attach(view);
    if (isVideo) win.loadFile(path.join(PLAYER, 'video.html'));
    else win.loadURL(web.url).catch(() => { /* reported by did-fail-load */ });
  }

  attach(view) {
    const below = view.previous && !view.previous.win.isDestroyed() ? view.previous.hwnd : 0;
    view.desktop = host.attach(view.hwnd, view.bounds, below);
    if (!view.desktop) return;
    view.win.showInactive();
    host.place(view.hwnd, view.desktop, view.bounds, below);
  }

  close(displayId) {
    const view = this.views.get(displayId);
    if (!view) return;
    this.views.delete(displayId);
    this.rotations.delete(displayId);
    this.destroy(view);
  }

  destroy(view) {
    this.leaving.delete(view);
    this.mouse.forget(view);
    clearTimeout(view.thumbTimer);
    clearTimeout(view.readyTimer);
    clearTimeout(view.startTimer);
    clearInterval(view.fadeTimer);
    if (view.previous) this.destroy(view.previous);
    view.previous = null;
    if (!view.win.isDestroyed()) view.win.destroy();
  }

  /** The new wallpaper is drawing, so the one it replaces can go. */
  markReady(view) {
    if (view.ready || view.win.isDestroyed()) return;
    view.ready = true;
    clearTimeout(view.readyTimer);
    const old = view.previous;
    view.previous = null;
    if (!old) return;
    // Fading needs the raised layout's layered windows, and is pointless while nobody can see it.
    if (old.win.isDestroyed() || view.reason || old.desktop?.layout !== 'raised') {
      this.destroy(old);
      return;
    }
    this.leaving.add(old);
    this.mouse.forget(old);
    clearTimeout(old.thumbTimer);
    old.win.webContents.setAudioMuted(true);
    const start = Date.now();
    old.fadeTimer = setInterval(() => {
      const left = 1 - (Date.now() - start) / FADE_MS;
      if (left <= 0 || old.win.isDestroyed()) this.destroy(old);
      else w.setOpacity(old.hwnd, left);
    }, 16);
  }

  closeAll() {
    this.mouse.setActive(false);
    for (const displayId of [...this.views.keys()]) this.close(displayId);
    for (const view of [...this.leaving]) this.destroy(view);
  }

  mouseTargets() {
    if (!this.data.settings.mouseInput) return [];
    return [...this.views.values()].filter((view) => view.wallpaper.type !== 'video' && !view.reason && !view.win.isDestroyed());
  }

  setError(view, message) {
    if (view.error === message) return;
    view.error = message;
    this.onChange();
    if (!message) return;
    this.markReady(view);
    // A playlist moves past a wallpaper that does not work.
    const displayId = [...this.views].find(([, shown]) => shown === view)?.[0];
    const playlist = displayId && this.playlistOn(displayId);
    if (!playlist) return;
    this.failed.set(view.wallpaper.id, Date.now());
    if (playlist.items.some((id) => this.isUsable(id))) {
      setTimeout(() => { if (this.views.get(displayId) === view) this.next(displayId); }, 2000);
    }
  }

  /** Sends changed options to every monitor showing this wallpaper. */
  applyOptions(wallpaper) {
    for (const { win, wallpaper: shown } of this.views.values()) {
      if (shown.id !== wallpaper.id || win.isDestroyed()) continue;
      if (shown.type === 'video') win.webContents.send('wallpaper:options', wallpaper.options);
      // Web pages control their own volume, so sound can only be on or off.
      else win.webContents.setAudioMuted(wallpaper.options.volume === 0);
    }
  }

  setConditions(changes) {
    Object.assign(this.conditions, changes);
    this.update();
  }

  /** Runs regularly: repairs attachment and applies the pause rules. */
  update() {
    // Capped, so time asleep does not count as playing time.
    const elapsed = Math.min(Date.now() - this.lastUpdate, 2000);
    this.lastUpdate = Date.now();
    if (!this.views.size) {
      this.mouse.setActive(false);
      return;
    }
    const due = [];
    const windows = listAppWindows();
    let changed = false;
    for (const [displayId, view] of this.views) {
      if (view.win.isDestroyed()) {
        // Explorer restarting destroys everything attached to it.
        this.views.delete(displayId);
        setTimeout(() => this.sync(), 1000);
        changed = true;
        continue;
      }
      if (!host.isAttached(view.hwnd, view.desktop)) this.attach(view);

      const monitor = w.monitorOf(view.hwnd);
      const coverage = monitor ? coverageOf(monitor, windows) : 'none';
      const reason = pauseReason({ ...this.conditions, coverage }, this.data.settings);
      if (reason !== view.reason) {
        view.reason = reason;
        changed = true;
      }
      if (Boolean(reason) !== view.sentPaused) {
        view.sentPaused = Boolean(reason);
        view.win.webContents.send('wallpaper:paused', view.sentPaused);
        if (reason) this.mouse.forget(view);
      }

      const playlist = this.playlistOn(displayId);
      if (playlist && !reason && playlist.items.length > 1) {
        const rotation = this.rotations.get(displayId) || { bag: [], playedMs: 0 };
        rotation.playedMs += elapsed;
        this.rotations.set(displayId, rotation);
        if (rotation.playedMs >= playlist.minutes * 60000) due.push(displayId);
      }
    }
    this.mouse.setActive(this.mouseTargets().length > 0);
    if (changed) this.onChange();
    for (const displayId of due) this.next(displayId);
  }

  thumbnailPath(wallpaperId) {
    return path.join(this.thumbFolder, `${wallpaperId}.png`);
  }

  scheduleThumbnail(view) {
    if (view.thumbTimer || fs.existsSync(this.thumbnailPath(view.wallpaper.id))) return;
    view.thumbTimer = setTimeout(async () => {
      try {
        const image = await view.win.webContents.capturePage();
        if (image.isEmpty()) return;
        await fs.promises.mkdir(this.thumbFolder, { recursive: true });
        await fs.promises.writeFile(this.thumbnailPath(view.wallpaper.id), image.resize({ width: 640 }).toPNG());
        this.onChange();
      } catch { /* a missing thumbnail only means a plain tile */ }
    }, 2500);
  }

  /** What the library window needs to know about each monitor. */
  status() {
    return screen.getAllDisplays().map((d, index) => {
      const view = this.views.get(String(d.id));
      const size = screen.dipToScreenRect(null, d.bounds);
      return {
        id: String(d.id),
        name: `Monitor ${index + 1}`,
        primary: d.id === screen.getPrimaryDisplay().id,
        width: size.width,
        height: size.height,
        bounds: d.bounds,
        assigned: this.data.assignments[String(d.id)] || null,
        wallpaperId: view ? view.wallpaper.id : null,
        pausedBecause: view ? view.reason : null,
        error: view ? view.error : null,
      };
    });
  }
}

module.exports = { WallpaperWindows };
