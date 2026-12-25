'use strict';
// What may be added to the library, and the shape of saved data.
const path = require('node:path');
const { cleanPlaylist } = require('./playlist');

const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.m4v', '.mov'];
const WEB_EXTENSIONS = ['.html'];
const FITS = ['cover', 'contain', 'fill'];

const DEFAULT_OPTIONS = { volume: 0, speed: 1, fit: 'cover' };
const DEFAULT_SETTINGS = {
  pauseOnFullscreen: true,
  pauseOnMaximized: false,
  pauseOnBattery: true,
  mouseInput: true,
  startWithWindows: false,
  lightTheme: false,
};

/** Works out what a path or address is. Returns {type, source, name}, or null if it is not supported. */
function describeSource(input) {
  if (typeof input !== 'string') return null;
  const text = input.trim();
  if (!text) return null;

  if (/^https?:\/\//i.test(text)) {
    let url;
    try { url = new URL(text); } catch { return null; }
    if (url.username || url.password) return null;
    return { type: 'url', source: url.href, name: url.hostname };
  }

  if (!path.win32.isAbsolute(text)) return null;
  const { ext, name, dir } = path.win32.parse(text);
  const kind = ext.toLowerCase();
  if (VIDEO_EXTENSIONS.includes(kind)) return { type: 'video', source: text, name };
  if (WEB_EXTENSIONS.includes(kind)) {
    const folder = path.win32.basename(dir);
    return { type: 'web', source: text, name: name.toLowerCase() === 'index' && folder ? folder : name };
  }
  return null;
}

const clamp = (value, min, max, fallback) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

function cleanOptions(options = {}) {
  const o = options && typeof options === 'object' ? options : {};
  return {
    volume: clamp(o.volume, 0, 1, DEFAULT_OPTIONS.volume),
    speed: clamp(o.speed, 0.25, 2, DEFAULT_OPTIONS.speed),
    fit: FITS.includes(o.fit) ? o.fit : DEFAULT_OPTIONS.fit,
  };
}

function cleanSettings(settings = {}) {
  const s = settings && typeof settings === 'object' ? settings : {};
  return Object.fromEntries(Object.entries(DEFAULT_SETTINGS)
    .map(([key, fallback]) => [key, typeof s[key] === 'boolean' ? s[key] : fallback]));
}

/** Turns whatever was on disk into valid data. Anything unusable is dropped. */
function cleanData(raw) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const seen = new Set();
  const wallpapers = [];
  for (const item of Array.isArray(data.wallpapers) ? data.wallpapers : []) {
    const found = describeSource(item && item.source);
    if (!found || typeof item.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    const name = typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 120) : found.name;
    wallpapers.push({ id: item.id, ...found, name, options: cleanOptions(item.options) });
  }
  const isWallpaper = (id) => wallpapers.some((item) => item.id === id);

  const playlists = [];
  for (const item of Array.isArray(data.playlists) ? data.playlists : []) {
    const playlist = cleanPlaylist(item, isWallpaper);
    if (!playlist || typeof item.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(item.id) || seen.has(item.id)) continue;
    seen.add(item.id);
    playlists.push({ id: item.id, ...playlist });
  }

  // A monitor is assigned either a wallpaper or a playlist.
  const entries = (value) => Object.entries(value && typeof value === 'object' ? value : {});
  const assignments = {};
  for (const [display, id] of entries(data.assignments)) {
    if (seen.has(id)) assignments[display] = id;
  }
  // Where each monitor had got to in its playlist.
  const positions = {};
  for (const [display, id] of entries(data.positions)) {
    if (playlists.find((p) => p.id === assignments[display])?.items.includes(id)) positions[display] = id;
  }
  const samples = Number.isInteger(data.samples) && data.samples > 0 ? data.samples : 0;
  return { wallpapers, playlists, assignments, positions, samples, settings: cleanSettings(data.settings) };
}

module.exports = {
  VIDEO_EXTENSIONS, WEB_EXTENSIONS, DEFAULT_OPTIONS, DEFAULT_SETTINGS,
  describeSource, cleanOptions, cleanSettings, cleanData,
};
