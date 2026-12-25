'use strict';
// Drives the <video> element. The page itself runs no script.
const { ipcRenderer } = require('electron');

let paused = false;
const video = () => document.querySelector('video');

const ERRORS = {
  2: 'The video could not be read.',
  3: 'The video is damaged or uses an unsupported format.',
  4: 'The file is missing or its video format is not supported.',
};

function play() {
  video().play().catch((err) => {
    // Pausing while a play request is starting rejects it, which is expected.
    if (err.name !== 'AbortError' && err.name !== 'NotSupportedError') ipcRenderer.send('wallpaper:error', err.message);
  });
}

window.addEventListener('DOMContentLoaded', () => {
  const el = video();
  el.addEventListener('error', () => ipcRenderer.send('wallpaper:error', ERRORS[el.error?.code] || 'The video could not be played.'));
  el.addEventListener('playing', () => ipcRenderer.send('wallpaper:playing'));
});

ipcRenderer.on('video:source', (_event, url) => {
  video().src = url;
  if (!paused) play();
});

ipcRenderer.on('wallpaper:options', (_event, { volume, speed, fit }) => {
  const el = video();
  el.volume = volume;
  el.muted = volume === 0;
  el.defaultPlaybackRate = speed;
  el.playbackRate = speed;
  el.style.objectFit = fit;
});

ipcRenderer.on('wallpaper:paused', (_event, value) => {
  paused = value;
  if (paused) video().pause();
  else if (video().currentSrc) play();
});
