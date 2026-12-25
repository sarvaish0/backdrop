'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const call = (name) => (...args) => ipcRenderer.invoke('ui:call', name, ...args);

contextBridge.exposeInMainWorld('backdrop', {
  getState: call('getState'),
  chooseFiles: call('chooseFiles'),
  add: call('add'),
  addDropped: (files) => call('add')(files.map((file) => webUtils.getPathForFile(file))),
  assign: call('assign'),
  setOptions: call('setOptions'),
  remove: call('remove'),
  setSettings: call('setSettings'),
  setPaused: call('setPaused'),
  savePlaylist: call('savePlaylist'),
  removePlaylist: call('removePlaylist'),
  next: call('next'),
  onState: (listener) => { ipcRenderer.on('ui:state', (_event, state) => listener(state)); },
});
