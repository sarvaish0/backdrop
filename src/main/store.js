'use strict';
// Loads and saves the library, monitor assignments and settings as one JSON file.
const fs = require('node:fs');
const path = require('node:path');
const { cleanData } = require('../core/library');

function createStore(folder) {
  const file = path.join(folder, 'backdrop.json');
  let data;
  try {
    data = cleanData(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (err) {
    // Keep an unreadable file for recovery rather than overwriting it on the next save.
    if (err.code !== 'ENOENT') {
      try { fs.copyFileSync(file, file + '.damaged'); } catch { /* nothing more can be done */ }
    }
    data = cleanData(null);
  }

  return {
    data,
    save() {
      fs.mkdirSync(folder, { recursive: true });
      // Write to a second file first, so a crash cannot leave a half-written one.
      fs.writeFileSync(file + '.tmp', JSON.stringify(data, null, 2));
      fs.renameSync(file + '.tmp', file);
    },
  };
}

module.exports = { createStore };
