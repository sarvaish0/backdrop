'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { coverageOf, pauseReason } = require('../src/core/playback');
const lib = require('../src/core/library');
const { resolveInside, contentType, parseRange } = require('../src/core/web-files');

const monitor = {
  bounds: { x: 0, y: 0, width: 1920, height: 1080 },
  workArea: { x: 0, y: 0, width: 1920, height: 1032 },
};
const second = {
  bounds: { x: 1920, y: 0, width: 2560, height: 1440 },
  workArea: { x: 1920, y: 0, width: 2560, height: 1392 },
};
const win = (x, y, width, height) => ({ rect: { x, y, width, height } });

test('coverage: fullscreen, maximized (which overhangs by 8px) and ordinary windows', () => {
  assert.equal(coverageOf(monitor, [win(0, 0, 1920, 1080)]), 'fullscreen');
  assert.equal(coverageOf(monitor, [win(-8, -8, 1936, 1048)]), 'maximized');
  assert.equal(coverageOf(monitor, [win(100, 100, 800, 600)]), 'none');
  assert.equal(coverageOf(monitor, []), 'none');
});

test('coverage: a fullscreen window behind a maximized one still counts as fullscreen', () => {
  assert.equal(coverageOf(monitor, [win(-8, -8, 1936, 1048), win(0, 0, 1920, 1080)]), 'fullscreen');
});

test('coverage: only the covered monitor is affected', () => {
  const windows = [win(1920, 0, 2560, 1440)];
  assert.equal(coverageOf(monitor, windows), 'none');
  assert.equal(coverageOf(second, windows), 'fullscreen');
});

test('pause rules follow the settings', () => {
  const on = { pauseOnFullscreen: true, pauseOnMaximized: true, pauseOnBattery: true };
  const off = { pauseOnFullscreen: false, pauseOnMaximized: false, pauseOnBattery: false };
  assert.equal(pauseReason({}, on), null);
  assert.equal(pauseReason({ coverage: 'fullscreen' }, on), 'fullscreen');
  assert.equal(pauseReason({ coverage: 'maximized' }, on), 'maximized');
  assert.equal(pauseReason({ coverage: 'fullscreen' }, { ...off, pauseOnMaximized: true }), 'maximized');
  assert.equal(pauseReason({ onBattery: true }, on), 'battery');
  assert.equal(pauseReason({ coverage: 'fullscreen', onBattery: true }, off), null);
  assert.equal(pauseReason({ locked: true }, off), 'locked');
  assert.equal(pauseReason({ userPaused: true }, off), 'user');
});

test('sources: videos, web pages and addresses are recognised', () => {
  assert.deepEqual(lib.describeSource('C:\\Clips\\Rain.MP4'), { type: 'video', source: 'C:\\Clips\\Rain.MP4', name: 'Rain' });
  assert.equal(lib.describeSource('C:\\Walls\\Aurora\\index.html').name, 'Aurora');
  assert.equal(lib.describeSource('C:\\Walls\\Aurora\\clock.html').name, 'clock');
  assert.deepEqual(lib.describeSource(' https://example.com/a '), { type: 'url', source: 'https://example.com/a', name: 'example.com' });
});

test('sources: programs, scripts and odd addresses are refused', () => {
  for (const bad of ['C:\\x\\game.exe', 'C:\\x\\a.bat', 'C:\\x\\a.lnk', 'C:\\x\\a.mp4.exe', 'rain.mp4', '..\\rain.mp4',
    'file:///C:/x/index.html', 'javascript:alert(1)', 'https://user:pw@example.com', 'https://', '', null, 42]) {
    assert.equal(lib.describeSource(bad), null, String(bad));
  }
});

test('options are clamped to safe values', () => {
  assert.deepEqual(lib.cleanOptions({ volume: 9, speed: 0, fit: 'zoom' }), { volume: 1, speed: 0.25, fit: 'cover' });
  assert.deepEqual(lib.cleanOptions({ volume: NaN, speed: '2' }), lib.DEFAULT_OPTIONS);
  assert.deepEqual(lib.cleanOptions(null), lib.DEFAULT_OPTIONS);
});

test('saved data: damaged entries are dropped and good ones kept', () => {
  const data = lib.cleanData({
    wallpapers: [
      { id: 'a', source: 'C:\\v\\a.mp4', name: 'Mine', options: { volume: 0.5 } },
      { id: 'a', source: 'C:\\v\\duplicate.mp4' },
      { id: 'b', source: 'C:\\v\\bad.exe' },
      { id: '../c', source: 'C:\\v\\c.mp4' },
      null,
    ],
    assignments: { 1: 'a', 2: 'missing' },
    settings: { pauseOnBattery: false, pauseOnMaximized: 'yes', unknown: true },
  });
  assert.equal(data.wallpapers.length, 1);
  assert.equal(data.wallpapers[0].name, 'Mine');
  assert.equal(data.wallpapers[0].options.volume, 0.5);
  assert.deepEqual(data.assignments, { 1: 'a' });
  assert.deepEqual(data.settings, { ...lib.DEFAULT_SETTINGS, pauseOnBattery: false });
  for (const junk of [null, 'x', [], { wallpapers: 'x', assignments: 3 }]) {
    assert.deepEqual(lib.cleanData(junk), {
      wallpapers: [], playlists: [], assignments: {}, positions: {}, samples: 0, settings: lib.DEFAULT_SETTINGS,
    });
  }
});

test('web files: requests stay inside the wallpaper folder', () => {
  const root = 'C:\\Walls\\Aurora';
  assert.equal(resolveInside(root, '/index.html'), 'C:\\Walls\\Aurora\\index.html');
  assert.equal(resolveInside(root, '/img/a%20b.png'), 'C:\\Walls\\Aurora\\img\\a b.png');
  for (const bad of ['/../secret.txt', '/..%2f..%2fsecret.txt', '/%2e%2e/secret.txt', '/..\\secret.txt', '/C:/Windows/win.ini',
    '//server/share/x', '/a.txt:hidden', '/a%00.png', '/%zz', '/', '/../Aurora2/x.js']) {
    const got = resolveInside(root, bad);
    assert.ok(got === null || got.startsWith(root + '\\'), `${bad} -> ${got}`);
  }
  assert.equal(resolveInside(root, '/../secret.txt'), null);
  assert.equal(resolveInside(root, '/../Aurora2/x.js'), null);
  assert.equal(resolveInside(root, '/C:/Windows/win.ini'), null);
});

test('web files: content types and byte ranges', () => {
  assert.equal(contentType('a.JS'), 'text/javascript');
  assert.equal(contentType('a.unknown'), 'application/octet-stream');
  assert.equal(parseRange(null, 100), null);
  assert.deepEqual(parseRange('bytes=0-', 100), { start: 0, end: 99 });
  assert.deepEqual(parseRange('bytes=10-19', 100), { start: 10, end: 19 });
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=90-500', 100), { start: 90, end: 99 });
  assert.equal(parseRange('bytes=100-', 100), 'invalid');
});
