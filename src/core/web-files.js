'use strict';
// Maps a web wallpaper's request to a file, keeping it inside the wallpaper's own folder.
const path = require('node:path');

const TYPES = {
  '.html': 'text/html', '.htm': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm',
  '.txt': 'text/plain', '.xml': 'text/xml', '.svg': 'image/svg+xml', '.png': 'image/png', '.apng': 'image/apng',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif',
  '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.flac': 'audio/flac',
  '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm', '.glsl': 'text/plain', '.vert': 'text/plain',
  '.frag': 'text/plain', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary',
};

const isInside = (root, file) => {
  const relative = path.win32.relative(root, file);
  return relative !== '' && relative !== '..' && !relative.startsWith('..\\') && !path.win32.isAbsolute(relative);
};

/** Returns the absolute path for a URL pathname, or null if it is not allowed. */
function resolveInside(root, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  // Colons would allow drive letters and hidden file streams; NUL can cut a path short.
  if (/[\0:]/.test(decoded)) return null;
  const file = path.win32.resolve(root, '.' + path.win32.sep + decoded.replace(/^[\\/]+/, ''));
  return isInside(root, file) ? file : null;
}

const contentType = (file) => TYPES[path.win32.extname(file).toLowerCase()] || 'application/octet-stream';

/** Parses a Range header. Returns {start, end}, null for "send everything", or 'invalid'. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header || '');
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end || start >= size ? 'invalid' : { start, end };
}

module.exports = { isInside, resolveInside, contentType, parseRange };
