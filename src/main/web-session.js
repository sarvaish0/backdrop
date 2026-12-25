'use strict';
// Gives each web wallpaper its own locked-down session, serving only files from its own folder.
const { protocol, session } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { isInside, resolveInside, contentType, parseRange } = require('../core/web-files');

const SCHEME = 'backdrop';
const roots = new Map(); // session partition -> wallpaper folder

/** Must run before the app is ready. */
function registerScheme() {
  protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
  ]);
}

async function serve(root, request) {
  const fail = (status) => new Response(null, { status });
  if (request.method !== 'GET' && request.method !== 'HEAD') return fail(405);
  const wanted = resolveInside(root, new URL(request.url).pathname);
  if (!wanted) return fail(403);
  try {
    // Resolve links as well, so a shortcut inside the folder cannot lead out of it.
    const [realRoot, file] = await Promise.all([fs.promises.realpath(root), fs.promises.realpath(wanted)]);
    if (!isInside(realRoot, file)) return fail(403);
    const { size } = await fs.promises.stat(file);
    const range = parseRange(request.headers.get('range'), size);
    if (range === 'invalid') return fail(416);

    const headers = {
      'content-type': contentType(file),
      'accept-ranges': 'bytes',
      'content-length': String(range ? range.end - range.start + 1 : size),
    };
    if (range) headers['content-range'] = `bytes ${range.start}-${range.end}/${size}`;
    const body = request.method === 'HEAD' || size === 0 ? null : Readable.toWeb(fs.createReadStream(file, range || {}));
    return new Response(body, { status: range ? 206 : 200, headers });
  } catch (err) {
    return fail(err.code === 'ENOENT' ? 404 : 500);
  }
}

/** Prepares the session for a web wallpaper. Returns {partition, url}. */
function prepare(wallpaper) {
  const partition = `persist:wallpaper-${wallpaper.id}`;
  const ses = session.fromPartition(partition);
  const isNew = !roots.has(partition);
  roots.set(partition, path.dirname(wallpaper.source));
  if (isNew) {
    ses.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
    ses.setPermissionCheckHandler(() => false);
    ses.on('will-download', (event) => event.preventDefault());
    if (wallpaper.type === 'web') ses.protocol.handle(SCHEME, (request) => serve(roots.get(partition), request));
  }
  const url = wallpaper.type === 'web'
    ? `${SCHEME}://wallpaper/${encodeURIComponent(path.basename(wallpaper.source))}`
    : wallpaper.source;
  return { partition, url };
}

module.exports = { registerScheme, prepare };
