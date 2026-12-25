'use strict';
// Renders each built-in wallpaper offscreen and writes wallpapers/<folder>/preview.jpg, which the
// library shows until the wallpaper has been on a monitor. Also saves full-size pictures before and
// after some pointer movement, and reports script errors and the cost of one shader frame.
// Usage: electron test/manual/render-previews.js <out-dir> [folder ...]
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const [out, ...only] = process.argv.slice(2);
const root = path.join(__dirname, '..', '..', 'wallpapers');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function render(folder) {
  const win = new BrowserWindow({
    width: 1920, height: 1080, show: false, frame: false, enableLargerThanScreen: true,
    webPreferences: { offscreen: true, backgroundThrottling: false, sandbox: true },
  });
  const errors = [];
  win.webContents.on('console-message', (event) => {
    if ((event.level === 'error' || event.level === 'warning') && !event.message.includes('Security Warning')) errors.push(event.message);
  });
  await win.loadFile(path.join(root, folder, 'index.html'));
  await wait(3000);
  const still = await win.webContents.capturePage();
  fs.writeFileSync(path.join(out, `${folder}.png`), still.toPNG());
  fs.writeFileSync(path.join(root, folder, 'preview.jpg'), still.resize({ width: 640, quality: 'best' }).toJPEG(86));

  for (let i = 0; i <= 60; i += 1) {
    const x = Math.round(500 + i * 14);
    const y = Math.round(620 + Math.sin(i / 8) * 180);
    win.webContents.sendInputEvent({ type: 'mouseMove', x, y });
    await wait(16);
  }
  await wait(300);
  fs.writeFileSync(path.join(out, `${folder}-moved.png`), (await win.webContents.capturePage()).toPNG());

  const cost = await win.webContents.executeJavaScript(`
    if (typeof gl === 'undefined') null; else {
      const pixel = new Uint8Array(4);
      const read = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      read();
      const start = performance.now();
      for (let i = 0; i < 20; i += 1) { gl.drawArrays(gl.TRIANGLES, 0, 3); read(); }
      (performance.now() - start) / 20;
    }`);
  console.log(folder, cost === null ? 'canvas 2d' : `${cost.toFixed(1)} ms per frame`, errors.length ? errors : 'no errors');
  win.destroy();
}

app.on('window-all-closed', () => {});
app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  for (const folder of only.length ? only : fs.readdirSync(root)) await render(folder);
  app.quit();
});
