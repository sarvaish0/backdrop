'use strict';
// Manual check: shows a test pattern behind the desktop icons for a few seconds, then removes it.
// Run: npx electron test/manual/desktop-probe.js <output-folder>
// Saves a picture of the desktop layer only; other open windows are not captured.
const { app, BrowserWindow, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const w = require('../../src/main/win32');
const host = require('../../src/main/desktop-host');
const { captureWindow } = require('./capture');

const outDir = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const page = `<body style="margin:0;overflow:hidden;background:#0a5c4a">
<div style="position:absolute;inset:25%;background:#ff7a1a"></div>
<div id="n" style="position:absolute;left:45%;top:45%;font:80px sans-serif">0</div>
<script>let n=0;(function t(){document.getElementById('n').textContent=++n;requestAnimationFrame(t)})()</script>`;

app.whenReady().then(async () => {
  let win;
  try {
    const display = screen.getPrimaryDisplay();
    const bounds = screen.dipToScreenRect(null, display.bounds);
    const progman = w.findWindow('Progman');
    const before = captureWindow(progman);
    fs.writeFileSync(path.join(outDir, 'before.png'), before.image.toPNG());

    win = new BrowserWindow({
      ...display.bounds, show: false, frame: false, thickFrame: false, skipTaskbar: true, focusable: false,
      webPreferences: { backgroundThrottling: false },
    });
    await win.loadURL('data:text/html,' + encodeURIComponent(page));
    const hwnd = w.handleOf(win);
    const desktop = host.attach(hwnd, bounds);
    win.showInactive();
    if (desktop) host.place(hwnd, desktop, bounds);
    await sleep(2000);

    const frame = () => win.webContents.executeJavaScript('n');
    const f1 = await frame();
    await sleep(1000);
    const f2 = await frame();

    const after = captureWindow(progman);
    fs.writeFileSync(path.join(outDir, 'after.png'), after.image.toPNG());
    const px = (x, y) => { const i = (y * after.width + x) * 4; return [after.bits[i + 2], after.bits[i + 1], after.bits[i]]; };
    const siblings = [];
    for (let c = 0; (c = w.findChild(progman, null, c));) siblings.push(w.className(c) + (c === hwnd ? ' <- wallpaper' : ''));
    console.log(JSON.stringify({
      bounds, layout: desktop && desktop.layout, attached: host.isAttached(hwnd, desktop),
      rect: w.getWindowRect(hwnd), progmanChildren: siblings, framesPerSecond: f2 - f1,
      printed: after.printed, centre: px(after.width >> 1, 320),
      edges: [px(1, 540), px(after.width - 2, 540), px(960, 1), px(960, after.height - 2)].join(' | '), expected: { centre: [255, 122, 26], edges: '10,92,74 on all four' },
    }, null, 1));
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    if (win) win.destroy();
    app.quit();
  }
});
setTimeout(() => app.exit(2), 20000);
