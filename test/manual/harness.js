'use strict';
// Shared by the end-to-end checks: starts the real app with a throwaway data folder and reports results.
const { app, BrowserWindow, screen } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

if (!process.env.BACKDROP_DATA_DIR) { console.error('Set BACKDROP_DATA_DIR first.'); process.exit(1); }
const out = process.argv.at(-1);
const secondRun = fs.existsSync(path.join(process.env.BACKDROP_DATA_DIR, 'backdrop.json'));
// Never take keyboard focus from whoever is using this PC.
BrowserWindow.prototype.show = BrowserWindow.prototype.showInactive;
BrowserWindow.prototype.focus = () => {};

const backdrop = require('../../src/main/index.js');
const w = require('../../src/main/win32');
const host = require('../../src/main/desktop-host');
const { captureWindow } = require('./capture');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `  [${detail}]`}`); };
async function until(test, ms = 8000) {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) { const v = await test(); if (v) return v; }
  return null;
}
const desktopPicture = (name) => {
  const shot = captureWindow(w.findWindow('Progman'));
  fs.writeFileSync(path.join(out, name), shot.image.toPNG());
  const colors = new Set();
  for (let i = 0; i < shot.bits.length; i += 4 * 997) colors.add(shot.bits.readUInt32LE(i));
  return colors.size;
};

async function makeVideo(type, file) {
  const win = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, offscreen: true } });
  await win.loadURL('data:text/html,<canvas width=640 height=360></canvas>');
  const base64 = await win.webContents.executeJavaScript(`(async () => {
    if (!MediaRecorder.isTypeSupported('${type}')) return null;
    const c = document.querySelector('canvas'), g = c.getContext('2d'); let n = 0;
    const draw = setInterval(() => { g.fillStyle = 'hsl(' + (n * 6 % 360) + ' 70% 45%)'; g.fillRect(0, 0, 640, 360); g.fillStyle = '#fff'; g.fillRect(n * 8 % 640, 150, 60, 60); n++; }, 33);
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: '${type}' }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const ended = new Promise((r) => { rec.onstop = r; });
    rec.start(); await new Promise((r) => setTimeout(r, 2500)); rec.stop(); await ended; clearInterval(draw);
    const bytes = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  })()`);
  win.destroy();
  if (base64) fs.writeFileSync(file, Buffer.from(base64, 'base64'));
  return Boolean(base64);
}

/** Runs the checks once the app is up, then quits it. */
function start(checks) {
  app.whenReady().then(async () => {
    try {
      await sleep(300);
      const display = String(screen.getPrimaryDisplay().id);
      await checks(display);
    } catch (err) { failures++; console.error(err); }
    console.log(failures ? `${failures} FAILED` : 'ALL PASSED');
    app.once('will-quit', (event) => { event.preventDefault(); app.exit(failures ? 1 : 0); });
    app.quit();
  });
  setTimeout(() => { console.log('TIMED OUT'); app.exit(2); }, 75000);
}

module.exports = { app, BrowserWindow, screen, fs, path, out, secondRun, backdrop, w, host, sleep, check, until, desktopPicture, makeVideo, start };
