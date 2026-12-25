'use strict';
const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, nativeTheme, powerMonitor, screen, session } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createStore } = require('./store');
const { WallpaperWindows } = require('./wallpaper-windows');
const { registerScheme } = require('./web-session');
const { VIDEO_EXTENSIONS, WEB_EXTENSIONS, DEFAULT_OPTIONS, describeSource, cleanOptions, cleanSettings } = require('../core/library');
const { cleanPlaylist } = require('../core/playlist');

const UI_FILE = path.join(__dirname, '..', 'ui', 'index.html');
const UI_URL = pathToFileURL(UI_FILE).href;
const SAMPLE_DIR = path.join(__dirname, '..', '..', 'wallpapers');
// In the order they were introduced: `samples` in the saved data counts how many have been offered.
const SAMPLES = [
  ['dusk-ridges', 'Dusk ridges'], ['still-pond', 'Still pond'],
  ['rain-window', 'Rain on glass'], ['night-desk', 'Night desk'], ['summer-sky', 'Summer clouds'],
  ['night-drive', 'Night drive'], ['event-horizon', 'Event horizon'], ['marbled-ink', 'Marbled ink'],
];

if (process.env.BACKDROP_DATA_DIR) app.setPath('userData', path.resolve(process.env.BACKDROP_DATA_DIR));

let store;
let wallpapers;
let uiWindow = null;
let tray = null;

// ---------- Library ----------

function addSource(input) {
  const found = describeSource(input);
  if (!found) return { error: `Backdrop can't use "${String(input).slice(0, 120)}". Add a video (mp4, webm, m4v, mov), an HTML file or a web address.` };
  if (found.type !== 'url' && !fs.existsSync(found.source)) return { error: `"${found.source}" was not found.` };
  const same = store.data.wallpapers.find((item) => item.source.toLowerCase() === found.source.toLowerCase());
  if (same) return { id: same.id };
  const item = { id: crypto.randomUUID(), ...found, options: { ...DEFAULT_OPTIONS } };
  store.data.wallpapers.push(item);
  return { id: item.id };
}

function addSources(inputs) {
  const results = inputs.map(addSource);
  changed();
  return { ids: results.filter((r) => r.id).map((r) => r.id), errors: results.filter((r) => r.error).map((r) => r.error) };
}

const find = (id) => store.data.wallpapers.find((item) => item.id === id);
const findPlaylist = (id) => store.data.playlists.find((item) => item.id === id);

/** Adds samples this library has not had before, so one that was removed does not come back. */
function addSamples(firstRun) {
  const had = firstRun ? 0 : Math.max(1, store.data.samples);
  for (const [folder, name] of SAMPLES.slice(had)) {
    const { id } = addSource(path.join(SAMPLE_DIR, folder, 'index.html'));
    if (id) find(id).name = name;
  }
  if (store.data.samples === SAMPLES.length) return;
  store.data.samples = SAMPLES.length;
  store.save();
}

const api = {
  getState,

  async chooseFiles() {
    const { filePaths } = await dialog.showOpenDialog(uiWindow, {
      title: 'Add wallpapers',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Videos and web pages', extensions: [...VIDEO_EXTENSIONS, ...WEB_EXTENSIONS].map((e) => e.slice(1)) }],
    });
    return addSources(filePaths);
  },

  add: (inputs) => addSources(Array.isArray(inputs) ? inputs.slice(0, 200) : []),

  /** Shows a wallpaper or a playlist on a monitor. Null clears it. */
  assign(displayId, id) {
    if (!screen.getAllDisplays().some((d) => String(d.id) === displayId)) return;
    if (id !== null && !find(id) && !findPlaylist(id)) return;
    if (id === store.data.assignments[displayId]) return;
    if (id === null) delete store.data.assignments[displayId];
    else store.data.assignments[displayId] = id;
    wallpapers.restartPlaylist(displayId);
    changed();
  },

  /** Creates a playlist, or replaces the one with the same id. */
  savePlaylist(raw) {
    const playlist = cleanPlaylist(raw, (id) => Boolean(find(id)));
    if (!playlist) return { error: 'Choose at least one wallpaper for the playlist.' };
    const existing = findPlaylist(raw.id);
    const id = existing ? existing.id : crypto.randomUUID();
    if (existing) Object.assign(existing, playlist);
    else store.data.playlists.push({ id, ...playlist });
    changed();
    return { id };
  },

  /** Removes a playlist. Monitors that were using it keep the wallpaper they are showing. */
  removePlaylist(playlistId) {
    if (!findPlaylist(playlistId)) return;
    dropPlaylist(playlistId);
    changed();
  },

  next(displayId = null) {
    wallpapers.next(displayId);
  },

  setOptions(wallpaperId, options) {
    const item = find(wallpaperId);
    if (!item) return;
    item.options = cleanOptions({ ...item.options, ...options });
    wallpapers.applyOptions(item);
    changed();
  },

  /** Removes the entry and what Backdrop saved for it. The wallpaper's own files are left alone. */
  remove(wallpaperId) {
    const index = store.data.wallpapers.findIndex((item) => item.id === wallpaperId);
    if (index < 0) return;
    const [item] = store.data.wallpapers.splice(index, 1);
    for (const [displayId, id] of Object.entries(store.data.assignments)) {
      if (id === item.id) delete store.data.assignments[displayId];
    }
    for (const playlist of [...store.data.playlists]) {
      playlist.items = playlist.items.filter((id) => id !== item.id);
      if (!playlist.items.length) dropPlaylist(playlist.id);
    }
    changed();
    fs.rmSync(wallpapers.thumbnailPath(item.id), { force: true });
    if (item.type !== 'video') session.fromPartition(`persist:wallpaper-${item.id}`).clearStorageData().catch(() => {});
  },

  setSettings(settings) {
    const before = store.data.settings.startWithWindows;
    store.data.settings = cleanSettings({ ...store.data.settings, ...settings });
    if (store.data.settings.startWithWindows !== before) applyStartup();
    applyTheme();
    changed();
  },

  setPaused(paused) {
    wallpapers.setConditions({ userPaused: Boolean(paused) });
    refresh();
  },
};

function dropPlaylist(playlistId) {
  const { assignments, positions, playlists } = store.data;
  for (const [displayId, id] of Object.entries(assignments)) {
    if (id !== playlistId) continue;
    if (find(positions[displayId])) assignments[displayId] = positions[displayId];
    else delete assignments[displayId];
  }
  playlists.splice(playlists.findIndex((item) => item.id === playlistId), 1);
}

/** A screenshot of the wallpaper once it has run; before that, the picture a sample ships with. */
function thumbnailUrl(item) {
  const files = [wallpapers.thumbnailPath(item.id)];
  const folder = path.dirname(item.source);
  if (item.type === 'web' && path.dirname(folder) === SAMPLE_DIR) files.push(path.join(folder, 'preview.jpg'));
  const file = files.find((candidate) => fs.existsSync(candidate));
  return file ? pathToFileURL(file).href : null;
}

function getState() {
  return {
    monitors: wallpapers.status(),
    settings: store.data.settings,
    paused: wallpapers.conditions.userPaused,
    playlists: store.data.playlists,
    wallpapers: store.data.wallpapers.map((item) => {
      return {
        ...item,
        missing: item.type !== 'url' && !fs.existsSync(item.source),
        thumbUrl: thumbnailUrl(item),
        previewUrl: item.type === 'video' ? pathToFileURL(item.source).href : null,
      };
    }),
  };
}

function changed() {
  store.save();
  wallpapers.sync();
  refresh();
}

function refresh() {
  if (uiWindow && !uiWindow.isDestroyed()) uiWindow.webContents.send('ui:state', getState());
  updateTray();
}

function applyStartup() {
  app.setLoginItemSettings({
    openAtLogin: store.data.settings.startWithWindows,
    name: 'Backdrop',
    path: process.execPath,
    args: app.isPackaged ? ['--hidden'] : [`"${app.getAppPath()}"`, '--hidden'],
  });
}

// ---------- Library window ----------

/** The page's own ground colour, so the window does not flash before it draws. */
function windowGround() {
  return store.data.settings.lightTheme ? '#e4e9f1' : '#0e1230';
}

/** Also colours the title bar, menus and file dialogs. */
function applyTheme() {
  nativeTheme.themeSource = store.data.settings.lightTheme ? 'light' : 'dark';
  if (uiWindow && !uiWindow.isDestroyed()) uiWindow.setBackgroundColor(windowGround());
}

function showLibrary() {
  if (uiWindow && !uiWindow.isDestroyed()) {
    if (uiWindow.isMinimized()) uiWindow.restore();
    uiWindow.show();
    uiWindow.focus();
    return;
  }
  uiWindow = new BrowserWindow({
    width: 1120, height: 780, minWidth: 720, minHeight: 560, show: false,
    backgroundColor: windowGround(), title: 'Backdrop', icon: drawIcon(64), autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'ui', 'preload.js'),
      sandbox: true, contextIsolation: true, nodeIntegration: false,
    },
  });
  uiWindow.removeMenu();
  uiWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  uiWindow.webContents.on('will-navigate', (event) => event.preventDefault());
  uiWindow.once('ready-to-show', () => uiWindow.show());
  uiWindow.on('closed', () => { uiWindow = null; });
  uiWindow.loadFile(UI_FILE);
}

ipcMain.handle('ui:call', (event, name, ...args) => {
  const trusted = uiWindow && event.sender === uiWindow.webContents && event.senderFrame?.url === UI_URL;
  if (!trusted || !Object.hasOwn(api, name)) throw new Error('Not allowed');
  return api[name](...args);
});

// ---------- Tray ----------

/** Draws the icon: a dark stage with yellow corner marks. */
function drawIcon(size) {
  const pixels = Buffer.alloc(size * size * 4);
  const unit = size / 16;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = Math.min(x, size - 1 - x) / unit;
      const cy = Math.min(y, size - 1 - y) / unit;
      const mark = (cx < 2 && cy < 6) || (cy < 2 && cx < 6);
      const stage = cx >= 3 && cy >= 4;
      const [r, g, b, a] = mark ? [244, 196, 48, 255] : stage ? [92, 132, 196, 255] : [0, 0, 0, 0];
      pixels.set([b, g, r, a], (y * size + x) * 4);
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: size, height: size });
}

function updateTray() {
  if (!tray) return;
  const { userPaused } = wallpapers.conditions;
  tray.setToolTip(userPaused ? 'Backdrop (paused)' : 'Backdrop');
  const hasPlaylist = Object.values(store.data.assignments).some(findPlaylist);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Open Backdrop', click: showLibrary },
    { label: userPaused ? 'Resume wallpapers' : 'Pause wallpapers', click: () => api.setPaused(!userPaused) },
    ...(hasPlaylist ? [{ label: 'Next wallpaper', click: () => api.next() }] : []),
    { type: 'separator' },
    { label: 'Quit Backdrop', click: () => app.quit() },
  ]));
}

// ---------- Startup ----------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  registerScheme();
  app.setAppUserModelId('Backdrop');
  app.on('second-instance', showLibrary);
  app.on('window-all-closed', () => { /* wallpapers and the tray keep running */ });

  app.whenReady().then(() => {
    const folder = app.getPath('userData');
    const firstRun = !fs.existsSync(path.join(folder, 'backdrop.json'));
    store = createStore(folder);
    wallpapers = new WallpaperWindows({
      data: store.data,
      thumbFolder: path.join(folder, 'thumbnails'),
      onChange: refresh,
      // Called from timers. Losing a playlist's position is harmless, and the next save writes it again.
      save() {
        try { store.save(); } catch (err) { console.error('Could not save:', err.message); }
      },
    });
    addSamples(firstRun);
    applyTheme();

    tray = new Tray(drawIcon(32));
    tray.on('click', showLibrary);
    updateTray();

    wallpapers.setConditions({ onBattery: powerMonitor.isOnBatteryPower() });
    wallpapers.sync();

    const resync = () => { wallpapers.sync(); refresh(); };
    for (const name of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(name, resync);
    powerMonitor.on('lock-screen', () => wallpapers.setConditions({ locked: true }));
    powerMonitor.on('unlock-screen', () => wallpapers.setConditions({ locked: false }));
    powerMonitor.on('on-battery', () => wallpapers.setConditions({ onBattery: true }));
    powerMonitor.on('on-ac', () => wallpapers.setConditions({ onBattery: false }));
    const timer = setInterval(() => wallpapers.update(), 1000);

    app.on('before-quit', () => { clearInterval(timer); wallpapers.closeAll(); });
    if (!process.argv.includes('--hidden')) showLibrary();
  });
}

module.exports = {
  api,
  showLibrary,
  get wallpapers() { return wallpapers; },
  get uiWindow() { return uiWindow; },
};
