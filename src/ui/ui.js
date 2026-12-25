'use strict';
const $ = (id) => document.getElementById(id);

/* global backdrop -- provided by preload.js */
let state = null;
let selected = null; // id of the selected monitor

const PAUSED = {
  user: 'Paused',
  locked: 'Paused while the PC is locked',
  fullscreen: 'Paused while an app is fullscreen',
  maximized: 'Paused while an app is maximized',
  battery: 'Paused while on battery',
};
const KINDS = { video: 'Video', web: 'Web page', url: 'Web address' };

/** Builds an element. Text is always set as text, so names cannot inject markup. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key.startsWith('aria-')) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.filter((child) => child !== null));
  return node;
}

const monitor = () => state.monitors.find((m) => m.id === selected);
const wallpaper = (id) => state.wallpapers.find((item) => item.id === id);
const playlist = (id) => state.playlists.find((item) => item.id === id);

function duration(minutes) {
  if (minutes === 1440) return 'day';
  if (minutes === 60) return 'hour';
  if (minutes === 1) return 'minute';
  return minutes % 60 ? `${minutes} minutes` : `${minutes / 60} hours`;
}

function showNotice(errors) {
  $('notice').textContent = errors.join('\n');
  $('notice').hidden = !errors.length;
}

async function add(promise) {
  const { ids, errors } = await promise;
  showNotice(errors);
  // Adding one wallpaper to an empty monitor most likely means "use this one".
  if (ids.length === 1 && monitor() && !monitor().assigned) await backdrop.assign(selected, ids[0]);
}

// ---------- Monitors ----------

function renderRig() {
  const rig = $('rig');
  const pad = 14; // room for the corner tape
  const boxes = state.monitors.map((m) => m.bounds);
  const left = Math.min(...boxes.map((b) => b.x));
  const top = Math.min(...boxes.map((b) => b.y));
  const width = Math.max(...boxes.map((b) => b.x + b.width)) - left;
  const height = Math.max(...boxes.map((b) => b.y + b.height)) - top;
  const scale = Math.min((rig.clientWidth - pad * 2) / width, (rig.clientHeight - pad * 2) / height);
  const offsetX = (rig.clientWidth - width * scale) / 2;
  const offsetY = (rig.clientHeight - height * scale) / 2;
  const gap = state.monitors.length > 1 ? 12 : 0;

  rig.replaceChildren(...state.monitors.map((m) => {
    const shown = wallpaper(m.wallpaperId);
    const node = el('button', {
      type: 'button',
      className: `monitor${m.pausedBecause ? ' paused' : ''}`,
      title: `${m.width} × ${m.height}`,
      'aria-pressed': String(m.id === selected),
      onclick: () => { selected = m.id; render(); },
    },
    shown && shown.thumbUrl ? el('img', { src: shown.thumbUrl, alt: '' }) : null,
    el('span', {}, m.name));
    Object.assign(node.style, {
      left: `${offsetX + (m.bounds.x - left) * scale + gap / 2}px`,
      top: `${offsetY + (m.bounds.y - top) * scale + gap / 2}px`,
      width: `${m.bounds.width * scale - gap}px`,
      height: `${m.bounds.height * scale - gap}px`,
    });
    return node;
  }));
}

/** Lights the stage with the wallpaper on the selected monitor. */
function renderSpill() {
  const shown = wallpaper(monitor().wallpaperId);
  const source = (shown && shown.thumbUrl) || '';
  const spill = $('spill');
  spill.hidden = !source;
  if (source && spill.getAttribute('src') !== source) spill.src = source;
}

function slider(label, props, format, onValue) {
  const id = `control-${label.toLowerCase()}`;
  const output = el('output', { htmlFor: id }, format(props.value));
  const input = el('input', { type: 'range', id, min: props.min, max: props.max, step: props.step });
  input.value = props.value;
  input.addEventListener('input', () => {
    output.textContent = format(Number(input.value));
    onValue(Number(input.value));
  });
  return el('div', { className: 'row' }, el('label', { htmlFor: id }, label), input, output);
}

let controlsKey = '';
function renderControls() {
  const m = monitor();
  const shown = wallpaper(m.wallpaperId);
  const list = playlist(m.assigned);
  // Rebuilding while a slider is being dragged would interrupt the drag.
  const key = JSON.stringify([m.id, m.name, shown && [shown.id, shown.name], list && [list.name, list.items.length], m.pausedBecause, m.error, state.paused]);
  if (key === controlsKey) return;
  controlsKey = key;

  const parts = [];
  if (!shown) {
    parts.push(el('h2', {}, m.name), el('p', {}, 'No wallpaper yet. Choose one from the library below.'));
  } else {
    const set = (options) => backdrop.setOptions(shown.id, options);
    parts.push(el('h2', { title: shown.name }, shown.name));
    parts.push(m.error
      ? el('p', { className: 'problem' }, m.error)
      : el('p', {}, `${PAUSED[m.pausedBecause] || 'Playing'} on ${m.name}${list ? `, from ${list.name}` : ''}`));
    if (shown.type === 'video') {
      const fit = el('select', { id: 'control-fit', onchange: (e) => set({ fit: e.target.value }) },
        el('option', { value: 'cover' }, 'Fill the screen'),
        el('option', { value: 'contain' }, 'Show all of it'),
        el('option', { value: 'fill' }, 'Stretch'));
      fit.value = shown.options.fit;
      parts.push(
        slider('Volume', { min: 0, max: 1, step: 0.01, value: shown.options.volume },
          (v) => (v === 0 ? 'Off' : `${Math.round(v * 100)}%`), (volume) => set({ volume })),
        slider('Speed', { min: 0.25, max: 2, step: 0.05, value: shown.options.speed },
          (v) => `${v.toFixed(2)}×`, (speed) => set({ speed })),
        el('div', { className: 'row' }, el('label', { htmlFor: 'control-fit' }, 'Fit'), fit));
    } else {
      const sound = el('select', { id: 'control-sound', onchange: (e) => set({ volume: Number(e.target.value) }) },
        el('option', { value: '0' }, 'Off'), el('option', { value: '1' }, 'On'));
      sound.value = shown.options.volume ? '1' : '0';
      parts.push(el('div', { className: 'row' }, el('label', { htmlFor: 'control-sound' }, 'Sound'), sound));
    }
    parts.push(el('div', { className: 'buttons' },
      el('button', { type: 'button', onclick: () => backdrop.setPaused(!state.paused) }, state.paused ? 'Resume all' : 'Pause all'),
      list && list.items.length > 1 ? el('button', { type: 'button', id: 'next', onclick: () => backdrop.next(m.id) }, 'Next') : null,
      el('button', { type: 'button', className: 'quiet', title: `Remove the wallpaper from ${m.name}`, onclick: () => backdrop.assign(m.id, null) }, 'Clear')));
  }
  $('controls').replaceChildren(...parts);
}

// ---------- Library ----------

function picture(item) {
  if (item.thumbUrl) return el('img', { src: item.thumbUrl, alt: '' });
  const title = el('b', {}, item.name);
  if (!item.previewUrl || item.missing) return title;
  const video = el('video', { muted: true, preload: 'metadata', onerror: () => video.replaceWith(title) });
  video.src = `${item.previewUrl}#t=1`;
  return video;
}

let libraryKey = '';
function renderLibrary() {
  const m = monitor();
  const key = JSON.stringify([m.assigned, state.playlists, state.wallpapers.map(({ options, ...rest }) => rest)]);
  if (key === libraryKey) return;
  libraryKey = key;
  $('empty').hidden = state.wallpapers.length > 0;
  const playlists = state.playlists.map((item) => el('li', { className: 'scene playlist' },
    el('button', {
      type: 'button', className: 'pick', 'aria-pressed': String(item.id === m.assigned),
      onclick: () => backdrop.assign(selected, item.id),
    },
    el('span', { className: 'picture' }, ...item.items.slice(0, 4).map((id) => el('span', {}, picture(wallpaper(id))))),
    el('span', { className: 'name' }, item.name),
    el('span', { className: 'detail' }, `Playlist of ${item.items.length}, ${item.order === 'shuffle' ? 'shuffled' : 'in order'}, every ${duration(item.minutes)}`)),
    el('div', { className: 'tools' },
      el('button', { type: 'button', className: 'edit', 'aria-label': `Edit ${item.name}`, onclick: () => editPlaylist(item) }, 'Edit'),
      el('button', {
        type: 'button', className: 'remove', title: 'The wallpapers stay in the library',
        'aria-label': `Remove the playlist ${item.name}`, onclick: () => backdrop.removePlaylist(item.id),
      }, 'Remove'))));
  $('library').replaceChildren(...playlists, ...state.wallpapers.map((item) => el('li', { className: 'scene' },
    el('button', {
      type: 'button', className: 'pick', title: item.source,
      'aria-pressed': String(item.id === m.assigned),
      onclick: () => backdrop.assign(selected, item.id),
    },
    el('span', { className: 'picture' }, picture(item)),
    el('span', { className: 'name' }, item.name),
    item.missing
      ? el('span', { className: 'detail problem' }, 'File not found')
      : el('span', { className: 'detail' }, KINDS[item.type])),
    el('div', { className: 'tools' }, el('button', {
      type: 'button', className: 'remove', title: 'Your file is not deleted',
      'aria-label': `Remove ${item.name} from the library`,
      onclick: () => backdrop.remove(item.id),
    }, 'Remove')))));
}

// ---------- Playlist dialog ----------

const INTERVALS = [1, 5, 10, 15, 30, 60, 120, 360, 720, 1440];
let draft = null; // {id, items} of the playlist being edited

function editPlaylist(item) {
  draft = { id: item ? item.id : null, items: item ? [...item.items] : [] };
  const minutes = item ? item.minutes : 30;
  $('playlist-title').textContent = item ? 'Edit playlist' : 'New playlist';
  $('playlist-name').value = item ? item.name : '';
  $('playlist-order').value = item ? item.order : 'listed';
  $('playlist-minutes').replaceChildren(...[...new Set([...INTERVALS, minutes])].sort((a, b) => a - b)
    .map((value) => el('option', { value: String(value) }, duration(value))));
  $('playlist-minutes').value = String(minutes);
  $('playlist-choices').replaceChildren(...state.wallpapers.map((choice) => {
    const node = el('button', { type: 'button', className: 'choice', onclick: () => toggleChoice(choice.id) },
      el('span', { className: 'picture' }, picture(choice)), el('span', { className: 'name' }, choice.name), el('i'));
    node.dataset.id = choice.id;
    return node;
  }));
  showDraft();
  $('playlist-dialog').showModal();
}

function toggleChoice(id) {
  draft.items = draft.items.includes(id) ? draft.items.filter((other) => other !== id) : [...draft.items, id];
  showDraft();
}

function showDraft() {
  const numbered = $('playlist-order').value === 'listed';
  $('playlist-hint').textContent = numbered ? 'Select wallpapers in the order they should play.' : 'Select the wallpapers to shuffle.';
  for (const node of $('playlist-choices').children) {
    const place = draft.items.indexOf(node.dataset.id);
    node.setAttribute('aria-pressed', String(place >= 0));
    node.lastChild.textContent = place < 0 ? '' : numbered ? String(place + 1) : '✓';
  }
  $('playlist-save').disabled = draft.items.length < 2;
  $('playlist-save').title = draft.items.length < 2 ? 'Select at least two wallpapers' : '';
}

async function savePlaylist() {
  const { id, error } = await backdrop.savePlaylist({
    ...draft, name: $('playlist-name').value, minutes: Number($('playlist-minutes').value), order: $('playlist-order').value,
  });
  showNotice(error ? [error] : []);
  if (id && !draft.id && !monitor().assigned) await backdrop.assign(selected, id);
}

function render() {
  if (!state || !state.monitors.length) return;
  if (!monitor()) selected = (state.monitors.find((m) => m.primary) || state.monitors[0]).id;
  document.documentElement.dataset.theme = state.settings.lightTheme ? 'light' : 'dark';
  renderSpill();
  renderRig();
  renderControls();
  renderLibrary();
  for (const box of document.querySelectorAll('[data-setting]')) box.checked = state.settings[box.dataset.setting];
}

// ---------- Actions ----------

$('add-files').addEventListener('click', () => add(backdrop.chooseFiles()));
$('settings-open').addEventListener('click', () => $('settings-dialog').showModal());
$('address-open').addEventListener('click', () => { $('address-form').reset(); $('address-dialog').showModal(); });
$('address-form').addEventListener('submit', () => add(backdrop.add([$('address').value])));
$('playlist-open').addEventListener('click', () => editPlaylist(null));
$('playlist-order').addEventListener('change', showDraft);
$('playlist-form').addEventListener('submit', savePlaylist);
for (const node of document.querySelectorAll('[data-close]')) node.addEventListener('click', () => node.closest('dialog').close());
for (const box of document.querySelectorAll('[data-setting]')) {
  box.addEventListener('change', () => backdrop.setSettings({ [box.dataset.setting]: box.checked }));
}

let dragDepth = 0;
const dragsFiles = (event) => event.dataTransfer.types.includes('Files');
addEventListener('dragenter', (event) => { if (dragsFiles(event)) { dragDepth++; $('drop').hidden = false; } });
addEventListener('dragleave', (event) => { if (dragsFiles(event) && --dragDepth <= 0) { dragDepth = 0; $('drop').hidden = true; } });
addEventListener('dragover', (event) => event.preventDefault());
addEventListener('drop', (event) => {
  event.preventDefault();
  dragDepth = 0;
  $('drop').hidden = true;
  const files = [...event.dataTransfer.files];
  if (files.length) add(backdrop.addDropped(files));
});

addEventListener('resize', () => { if (state) renderRig(); });
backdrop.onState((next) => { state = next; render(); });
backdrop.getState().then((first) => { state = first; render(); });
