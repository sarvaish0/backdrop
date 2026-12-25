'use strict';
// End-to-end check of the real app on the real desktop, using a throwaway data folder.
// Run: BACKDROP_DATA_DIR=<empty folder> npx electron test/manual/app-check.js --hidden <output-folder>
// Run it a second time with the same folder to check that everything is restored.
const { app, BrowserWindow, screen, fs, path, out, secondRun, backdrop, w, host, sleep, check, until, desktopPicture, makeVideo, start } = require('./harness');

async function firstRun(display) {
  const { api, wallpapers } = backdrop;
  const view = () => wallpapers.views.get(display);
  const run = (code) => view().win.webContents.executeJavaScript(code);
  const quiet = { pauseOnFullscreen: false, pauseOnMaximized: false, pauseOnBattery: false };
  api.setSettings(quiet); // what is open on this PC must not affect the checks

  const sample = api.getState().wallpapers[0];
  check('first run adds the sample wallpaper', sample?.name === 'Dusk ridges', sample?.name);

  // Web wallpaper
  api.assign(display, sample.id);
  check('web wallpaper draws', await until(() => run('elapsed > 0.5').catch(() => false)), view().error || '');
  check('attached behind the icons', host.isAttached(view().hwnd, view().desktop), view().desktop?.layout);
  const { x, y, width, height } = w.getWindowRect(view().hwnd);
  const screenRect = screen.dipToScreenRect(null, screen.getPrimaryDisplay().bounds);
  check('fills the monitor', JSON.stringify({ x, y, width, height }) === JSON.stringify(screenRect), `${width}x${height}`);
  const t1 = await run('elapsed'); await sleep(1000); const t2 = await run('elapsed');
  check('web wallpaper animates', t2 > t1 + 0.5, (t2 - t1).toFixed(2));
  api.setPaused(true); await sleep(200);
  const p1 = await run('elapsed'); await sleep(700); const p2 = await run('elapsed');
  check('pause freezes it', p1 === p2);
  api.setPaused(false); await sleep(600);
  check('resume continues without a jump', (await run('elapsed')) > p2 && (await run('elapsed')) < p2 + 1.5);
  check('thumbnail is saved', await until(() => api.getState().wallpapers[0].thumbUrl));
  check('desktop picture is not blank', desktopPicture('desktop-web.png') > 50);

  // Repair after something detaches the window
  w.setParent(view().hwnd, 0);
  const lost = !host.isAttached(view().hwnd, view().desktop);
  check('repairs itself after being detached', lost && await until(() => host.isAttached(view().hwnd, view().desktop), 3000));

  // Real coverage detection, using an invisible window that covers the monitor
  api.setSettings({ pauseOnFullscreen: true, pauseOnMaximized: true });
  await sleep(200);
  const before = view().reason;
  // Electron fits a new window inside the work area, which is the size of a maximized app.
  const cover = new BrowserWindow({ ...screen.getPrimaryDisplay().bounds, frame: false, thickFrame: false, show: false, skipTaskbar: true });
  cover.setOpacity(0);
  cover.showInactive();
  check('pauses under a maximized window', await until(() => view().reason === 'maximized', 3000), `before: ${before}`);
  w.setWindowPos(w.handleOf(cover), 0, screenRect, w.SWP.NOACTIVATE);
  check('pauses under a fullscreen window', await until(() => view().reason === 'fullscreen', 3000));
  cover.destroy();
  check('resumes when it closes', await until(() => view().reason === before, 3000));
  api.setSettings(quiet);

  // Hostile page
  const hostile = api.add([path.join(__dirname, '..', 'fixtures', 'hostile', 'index.html')]);
  api.assign(display, hostile.ids[0]);
  await until(() => run('typeof done === "object"').catch(() => false));
  const r = await run('done');
  check('page can read its own files', r.ownFile === 'READ own file ok', r.ownFile);
  for (const key of ['parent', 'windowsFile', 'fileUrl']) check(`page cannot read: ${key}`, r[key].startsWith('blocked'), r[key]);
  check('page has no Node access', r.node === 'undefined/undefined', r.node);
  check('page cannot open windows', r.popup === 'null', r.popup);
  check('page cannot use the camera', r.camera !== 'ALLOWED', r.camera);
  check('page cannot notify', r.notify === 'denied', r.notify);
  check('page cannot navigate away', r.stillHere.startsWith('backdrop://'), r.stillHere);
  api.setPaused(true); await sleep(300);
  const c1 = await run('JSON.stringify(counts)'); await sleep(500); const c2 = await run('JSON.stringify(counts)');
  check('pause stops frames, timers and intervals', c1 === c2, c2);
  check('pause stops CSS animation', (await run('document.getAnimations()[0].playState')) === 'paused');
  api.setPaused(false); await sleep(500);
  const c3 = JSON.parse(await run('JSON.stringify(counts)')); const was = JSON.parse(c2);
  check('all of them resume', c3.frame > was.frame && c3.interval > was.interval && c3.timeout > was.timeout);

  // Programs are refused
  const refused = api.add(['C:\\Windows\\System32\\notepad.exe']);
  check('programs are refused', refused.ids.length === 0 && refused.errors.length === 1);

  // Video wallpapers
  const kinds = [['webm', 'video/webm;codecs=vp9'], ['mp4', 'video/mp4;codecs=avc1.42E01E']];
  const made = await Promise.all(kinds.map(([ext, type]) => makeVideo(type, path.join(out, `test-${ext}.${ext}`))));
  for (const [i, [ext]] of kinds.entries()) {
    if (!made[i]) { console.log(`SKIP  ${ext}: this Electron build cannot record one`); continue; }
    const { ids } = api.add([path.join(out, `test-${ext}.${ext}`)]);
    api.assign(display, ids[0]);
    const time = () => run('document.querySelector("video").currentTime');
    check(`${ext} plays`, await until(async () => (await time().catch(() => 0)) > 0.2), view().error || '');
    if (ext !== 'mp4') continue;
    api.setOptions(ids[0], { volume: 0.4, speed: 1.5, fit: 'contain' }); await sleep(200);
    const o = await run('(({volume, muted, playbackRate, style}) => [volume, muted, playbackRate, style.objectFit].join())(document.querySelector("video"))');
    check('volume, speed and fit apply', o === '0.4,false,1.5,contain', o);
    api.setPaused(true); await sleep(200);
    const v1 = await time(); await sleep(500);
    check('pause freezes video', v1 === await time());
    api.setPaused(false); await sleep(3200);
    check('video loops and keeps playing', await run('!document.querySelector("video").paused'));
    desktopPicture('desktop-video.png');
  }
  fs.writeFileSync(path.join(out, 'broken.mp4'), 'not a video');
  const broken = api.add([path.join(out, 'broken.mp4')]);
  api.assign(display, broken.ids[0]);
  check('a broken video reports an error', await until(() => view()?.error), view()?.error);

  // Library window
  api.assign(display, sample.id);
  backdrop.showLibrary();
  const ui = backdrop.uiWindow;
  const uiErrors = [];
  ui.webContents.on('console-message', (e) => { if (e.level === 'error') uiErrors.push(e.message); });
  const uiRun = (code) => ui.webContents.executeJavaScript(code);
  check('library lists everything', await until(async () => (await uiRun('document.querySelectorAll(".scene").length').catch(() => 0)) === api.getState().wallpapers.length));
  await until(() => view()?.win.webContents.isLoading() === false); await sleep(1200);
  fs.writeFileSync(path.join(out, 'ui.png'), (await ui.webContents.capturePage()).toPNG());
  check('a broken video shows its name on the tile', (await uiRun('[...document.querySelectorAll("#library .picture")].at(-1).textContent')) === 'broken');
  await uiRun('[...document.querySelectorAll(".pick")].at(-2).click()');
  const wanted = api.getState().wallpapers.at(-2).id;
  check('clicking a tile changes the wallpaper', await until(() => view()?.wallpaper.id === wanted));
  await sleep(800);
  fs.writeFileSync(path.join(out, 'ui-video.png'), (await ui.webContents.capturePage()).toPNG());
  await uiRun('document.getElementById("settings-open").click()'); await sleep(300);
  fs.writeFileSync(path.join(out, 'ui-settings.png'), (await ui.webContents.capturePage()).toPNG());
  const count = api.getState().wallpapers.length;
  await uiRun('[...document.querySelectorAll(".remove")].at(-1).click()');
  check('remove takes it out of the library', await until(() => api.getState().wallpapers.length === count - 1));
  check('remove leaves the file alone', fs.existsSync(path.join(out, 'broken.mp4')));
  check('library window has no errors', uiErrors.length === 0, uiErrors.join(' | '));
  api.assign(display, sample.id);
}

async function restored(display) {
  const { api, wallpapers } = backdrop;
  check('library is restored', api.getState().wallpapers.length >= 4, api.getState().wallpapers.length);
  check('settings are restored', api.getState().settings.pauseOnBattery === false);
  check('wallpaper comes back by itself', await until(() => wallpapers.views.get(display)?.wallpaper.name === 'Dusk ridges'));
  check('and is attached', await until(() => { const v = wallpapers.views.get(display); return v && host.isAttached(v.hwnd, v.desktop); }));

  // Resource use of all of the app's processes, playing and then paused
  const os = require('node:os');
  const measure = async (label) => {
    app.getAppMetrics(); await sleep(6000);
    const all = app.getAppMetrics();
    const cpu = all.reduce((n, p) => n + p.cpu.percentCPUUsage, 0);
    const mb = all.reduce((n, p) => n + p.memory.privateBytes, 0) / 1024;
    console.log(`INFO  ${label}: CPU ${cpu.toFixed(2)} (Electron's figure, ${os.cpus().length} logical cores), private memory ${mb.toFixed(0)} MB, ${all.length} processes`);
  };
  const video = api.getState().wallpapers.find((item) => item.name === 'test-mp4');
  await sleep(2000);
  await measure('web wallpaper playing');
  api.setPaused(true); await sleep(1000);
  await measure('web wallpaper paused');
  api.setPaused(false);
  if (video) { api.assign(display, video.id); await sleep(3000); await measure('640x360 video playing'); }
}

start((display) => (secondRun ? restored(display) : firstRun(display)));
