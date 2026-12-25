'use strict';
// End-to-end check of playlists, fading and mouse input. Run it like app-check.js, with its own empty folder.
// The pointer is simulated: this never moves the real mouse or clicks anything.
const koffi = require('koffi');
const { captureWindow } = require('./capture');
const { BrowserWindow, fs, path, out, backdrop, w, sleep, check, until, desktopPicture, makeVideo, start } = require('./harness');

const user32 = koffi.load('user32.dll');
const foreground = user32.func('intptr_t __stdcall GetForegroundWindow()');
const childFromPoint = user32.func('intptr_t __stdcall ChildWindowFromPointEx(intptr_t parent, POINT pt, uint32 flags)');

start(async (display) => {
  const { api, wallpapers } = backdrop;
  const view = () => wallpapers.views.get(display);
  const run = (code, v = view()) => v.win.webContents.executeJavaScript(code);
  const named = (name) => api.getState().wallpapers.find((item) => item.name === name)?.id;
  const shown = () => view()?.wallpaper.name;
  api.setSettings({ pauseOnFullscreen: false, pauseOnMaximized: false, pauseOnBattery: false });

  check('both samples are in the library', named('Dusk ridges') && named('Still pond'));
  const video = path.join(out, 'clip.webm');
  if (!await makeVideo('video/webm;codecs=vp9', video)) throw new Error('could not record a test video');
  fs.writeFileSync(path.join(out, 'broken.mp4'), 'not a video');
  api.add([video, path.join(out, 'broken.mp4')]);
  const [dusk, pond, clip, broken] = ['Dusk ridges', 'Still pond', 'clip', 'broken'].map(named);

  // ---------- Mouse ----------
  api.assign(display, pond);
  await until(() => run('elapsed > 0.5').catch(() => false));
  check('pond draws', !view().error, view().error || '');
  await until(() => view().ready);
  const { bounds, scale } = view();
  let pointer = { x: bounds.x + 5, y: bounds.y + 5, down: false, clicked: false, desktop: true };
  const realRead = wallpapers.mouse.read;
  wallpapers.mouse.read = () => { const p = pointer; pointer = { ...p, clicked: false }; return { ...p, overDesktop: () => p.desktop }; };
  const move = async (x, y, more = {}) => { pointer = { ...pointer, x: bounds.x + x, y: bounds.y + y, ...more }; await sleep(60); };
  const listen = () => run(`window.got = []; for (const t of ['mousemove', 'mousedown', 'mouseup', 'click', 'pointerdown', 'mouseleave'])
    document.documentElement.addEventListener(t, (e) => got.push([t, e.clientX, e.clientY, e.buttons].join())); 0`);
  const got = () => run('got.splice(0)');
  await sleep(100); // let the starting position arrive first
  await listen();
  const windowBefore = Number(foreground());

  await move(500, 400);
  let events = await got();
  check('movement reaches the page at the right place', events.join() === `mousemove,${Math.round(500 / scale)},${Math.round(400 / scale)},0`, events.join(' '));
  await move(500, 400, { down: true }); await move(500, 400, { down: false });
  events = (await got()).map((e) => e.split(',')[0]);
  check('a click reaches the page', events.join() === 'pointerdown,mousedown,mouseup,click', events.join());
  await move(500, 400, { clicked: true });
  events = (await got()).map((e) => e.split(',')[0]);
  check('a very quick click reaches the page', events.join() === 'pointerdown,mousedown,mouseup,click', events.join());
  await move(520, 400, { down: true }); await got(); await move(700, 400);
  events = await got();
  check('dragging reports the held button', events.length === 1 && events[0].endsWith(',1'), events.join(' '));
  await move(700, 400, { down: false }); await got();
  check('clicks never count as user interaction', (await run('navigator.userActivation.hasBeenActive')) === false);
  check('clicks do not take focus from the app in use', Number(foreground()) === windowBefore);

  await move(900, 500, { desktop: false }); await got();
  await move(950, 520, { down: true }); await move(990, 540, { down: false });
  check('nothing is sent while the pointer is over another app', (await got()).length === 0);
  pointer = { ...pointer, desktop: true };

  const ripples = await run('dropped');
  for (let i = 0; i < 9; i++) { await move(700 + i * 75, 700 - i * 25); await sleep(50); }
  await move(1330, 560, { clicked: true }); await sleep(700);
  check('the pond ripples under the pointer', (await run('dropped')) >= ripples + 8, (await run('dropped')) - ripples);
  desktopPicture('pond.png');

  api.setPaused(true); await sleep(200); await got();
  await move(300, 300); await move(400, 300, { clicked: true });
  check('nothing is sent while paused', (await got()).length === 0);
  check('the pointer is not read while paused', !wallpapers.mouse.timer);
  api.setPaused(false); await sleep(200);
  api.setSettings({ mouseInput: false }); wallpapers.update();
  check('the setting turns it off', !wallpapers.mouse.timer);
  api.setSettings({ mouseInput: true }); wallpapers.update();
  check('and on again', Boolean(wallpapers.mouse.timer));

  // The real lookup: which part of the desktop is under a point, ignoring the apps in front of it.
  const DESKTOP = ['SysListView32', 'SHELLDLL_DefView', 'Progman', 'WorkerW'];
  const hit = Number(childFromPoint(w.findWindow('Progman'), { x: 900, y: 500 }, 1 | 4));
  check('the desktop itself is recognised as the desktop', hit !== view().hwnd && DESKTOP.includes(w.className(hit)), w.className(hit));
  const real = realRead();
  check('the real pointer can be read', Number.isInteger(real.x) && typeof real.down === 'boolean' && typeof real.overDesktop() === 'boolean');

  // A web wallpaper that is hostile about clicks
  const hostile = api.add([path.join(__dirname, '..', 'fixtures', 'hostile', 'index.html')]).ids[0];
  api.assign(display, hostile);
  await until(() => run('typeof done === "object"').catch(() => false)); await run('done');
  await run(`addEventListener('click', () => { const f = document.createElement('input'); f.type = 'file';
    try { f.showPicker(); window.picker = 'OPENED'; } catch (e) { window.picker = e.name; }
    document.documentElement.requestFullscreen().then(() => { window.full = 'ALLOWED'; }, (e) => { window.full = 'blocked'; }); }); 0`);
  await until(() => view().ready);
  await move(610, 410); await move(610, 410, { clicked: true }); await sleep(300);
  check('a click cannot open a file picker', (await run('window.picker')) === 'NotAllowedError', await run('String(window.picker)'));
  check('a click cannot go fullscreen', (await run('window.full')) === 'blocked', await run('String(window.full)'));
  api.remove(hostile);

  // ---------- Fading ----------
  api.assign(display, dusk);
  await until(() => view()?.ready && wallpapers.leaving.size === 0);
  const old = view();
  api.assign(display, pond);
  check('the old wallpaper stays until the new one is ready', view() !== old && !old.win.isDestroyed() && view().previous === old);
  // Watch the whole switch: Explorer's own background must never come between the icons and the wallpapers.
  const progman = w.findWindow('Progman');
  const pixel = () => { const { bits, width } = captureWindow(progman); return bits.readUInt8((500 * width + 700) * 4 + 2); }; // red
  const inFront = () => w.className(w.nextSibling(view().desktop.icons));
  const reds = [pixel()], front = new Set();
  let faded = false;
  for (const end = Date.now() + 9000; Date.now() < end && !old.win.isDestroyed(); await sleep(20)) {
    front.add(inFront());
    if (wallpapers.leaving.has(old) && !faded) { faded = true; await sleep(150); desktopPicture('fade.png'); }
    reds.push(pixel());
  }
  check('the old wallpaper is closed after the fade', faded && old.win.isDestroyed());
  await sleep(200); reds.push(pixel());
  const [first, last] = [reds[0], reds.at(-1)];
  check('the desktop shows only the two wallpapers during the switch', !front.has('WorkerW') && reds.every((red) => red >= last - 6 && red <= first + 6), `red ${reds.join(' ')}`);
  check('they blend', reds.some((red) => red > last + 20 && red < first - 20));
  for (const id of [dusk, clip, pond, clip, dusk]) { api.assign(display, id); await sleep(60); }
  check('switching quickly ends on the last choice', await until(() => shown() === 'Dusk ridges' && view().ready && !wallpapers.leaving.size, 9000), shown());
  check('and leaves no windows behind', BrowserWindow.getAllWindows().length === 1, BrowserWindow.getAllWindows().length);

  // ---------- Playlists ----------
  check('an empty playlist is refused', api.savePlaylist({ name: 'x', items: ['nope'] }).error);
  const { id: list } = api.savePlaylist({ name: 'Evening', items: [dusk, clip, pond], minutes: 10, order: 'listed' });
  api.assign(display, list);
  check('starts with the first wallpaper', await until(() => shown() === 'Dusk ridges'), shown());
  await until(() => view().ready);
  const dueSoon = () => { wallpapers.rotations.get(display).playedMs = 10 * 60000 - 1500; };
  dueSoon();
  check('moves on when its time is up', await until(() => shown() === 'clip', 4000), shown());
  api.next(display);
  check('Next moves on', shown() === 'Still pond', shown());
  api.next(display);
  check('goes round to the start', shown() === 'Dusk ridges', shown());
  await until(() => view().ready);
  api.setPaused(true); dueSoon(); await sleep(2600);
  check('does not move on while paused', shown() === 'Dusk ridges', shown());
  api.setPaused(false);
  await until(() => shown() === 'clip', 4000);
  api.savePlaylist({ id: list, name: 'Evening', items: [clip, broken, pond], minutes: 10, order: 'listed' });
  check('editing keeps the current wallpaper', shown() === 'clip' && api.getState().playlists.length === 1, shown());
  api.next(display);
  check('skips a wallpaper that does not work', shown() === 'broken' && await until(() => shown() === 'Still pond', 8000), shown());
  wallpapers.failed.clear();
  api.next(display); api.next(display); // clip, then the broken one
  view().win.webContents.ipc.removeAllListeners('wallpaper:error');
  check('skips a video that never reports back', shown() === 'broken' && await until(() => shown() === 'Still pond', 14000), shown());
  const saved = JSON.parse(fs.readFileSync(path.join(process.env.BACKDROP_DATA_DIR, 'backdrop.json'), 'utf8'));
  check('playlist and position are saved', saved.playlists[0].items.length === 3 && saved.positions[display] === pond);

  // ---------- Library window ----------
  await until(() => view().ready);
  backdrop.showLibrary();
  const ui = backdrop.uiWindow;
  const uiErrors = [];
  ui.webContents.on('console-message', (e) => { if (e.level === 'error') uiErrors.push(e.message); });
  const uiRun = (code) => ui.webContents.executeJavaScript(code);
  const picture = async (name) => { await sleep(500); fs.writeFileSync(path.join(out, name), (await ui.webContents.capturePage()).toPNG()); };
  check('the playlist is listed and marked', await until(() => uiRun('document.querySelector(".playlist .pick").getAttribute("aria-pressed") === "true"').catch(() => false)));
  await uiRun('document.getElementById("next").click()');
  check('the Next button works', await until(() => shown() === 'clip', 3000), shown());
  await uiRun('document.getElementById("playlist-open").click()');
  check('Save is off until two are chosen', await uiRun('document.getElementById("playlist-save").disabled'));
  await uiRun(`document.getElementById('playlist-name').value = 'Quiet hours';
    const c = document.querySelectorAll('.choice'); c[1].click(); c[0].click(); document.getElementById('playlist-minutes').value = '60'; 0`);
  await picture('ui-dialog.png');
  await uiRun('document.getElementById("playlist-save").click()');
  const made = await until(() => api.getState().playlists.find((p) => p.name === 'Quiet hours'), 3000);
  check('a playlist can be made in the window', made && made.items.join() === [pond, dusk].join() && made.minutes === 60);
  await picture('ui-playlists.png');
  await uiRun('document.querySelectorAll(".playlist .edit")[1].click()');
  check('Edit shows what was saved', (await uiRun('document.getElementById("playlist-name").value + document.querySelectorAll(".choice i")[1].textContent')) === 'Quiet hours1');
  await uiRun('document.querySelector("#playlist-dialog [data-close]").click(); document.querySelector(".playlist .remove").click()');
  check('removing a playlist keeps what is showing', await until(() => !api.getState().playlists.some((p) => p.id === list), 3000)
    && shown() === 'clip' && api.getState().monitors[0].assigned === clip, shown());
  api.remove(pond); api.remove(dusk);
  check('a playlist with nothing left is removed', api.getState().playlists.length === 0);
  check('library window has no errors', uiErrors.length === 0, uiErrors.join(' | '));
});
