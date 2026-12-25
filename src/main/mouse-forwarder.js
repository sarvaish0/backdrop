'use strict';
// Passes the pointer to web wallpapers. Windows gives mouse input to the icons, never to what is behind them.
// The pointer is read on a timer: a system-wide hook would make every app's mouse wait for this process.
const w = require('./win32');
const { createMouseState, mouseEvents, forget } = require('../core/mouse');

const INTERVAL = 16;
const DESKTOP_CLASSES = new Set(['SysListView32', 'SHELLDLL_DefView', 'Progman', 'WorkerW']);

const readPointer = () => {
  const point = w.cursorPosition();
  return { ...point, ...w.leftButton(), overDesktop: () => DESKTOP_CLASSES.has(w.className(w.windowFromPoint(point.x, point.y))) };
};

class MouseForwarder {
  /** `getTargets` returns the views that may receive input now. */
  constructor(getTargets) {
    this.getTargets = getTargets;
    this.state = createMouseState();
    this.timer = null;
    this.read = readPointer; // replaced in tests
  }

  /** Runs the timer only while there is something to send to. */
  setActive(active) {
    if (active && !this.timer) {
      w.leftButton(); // discards a click made while nothing was listening
      this.timer = setInterval(() => this.tick(), INTERVAL);
    } else if (!active && this.timer) {
      clearInterval(this.timer);
      this.timer = null;
      this.state = createMouseState();
    }
  }

  tick() {
    const { x, y, down, clicked, overDesktop } = this.read();
    const { state } = this;
    if (x === state.x && y === state.y && down === state.wasDown && !clicked) return;
    const under = this.getTargets().find(({ bounds: b }) => x >= b.x && y >= b.y && x < b.x + b.width && y < b.y + b.height);
    // Wallpapers never learn where the pointer is while it is over another app.
    const target = under && overDesktop() ? under : null;

    for (const event of mouseEvents(state, { x, y, down, clicked, target })) {
      const { win, bounds, scale } = event.target;
      if (win.isDestroyed()) continue;
      const at = { x: Math.round((x - bounds.x) / scale), y: Math.round((y - bounds.y) / scale) };
      if (event.type === 'mouseDown' || event.type === 'mouseUp') {
        // Not a real input event: that would count as the user interacting with the page, which lets
        // an untrusted page open a file picker. The preload dispatches a page event instead.
        win.webContents.send('wallpaper:button', event.type === 'mouseDown', at.x, at.y);
      } else {
        const dragging = event.type === 'mouseMove' && state.pressed;
        win.webContents.sendInputEvent({ type: event.type, ...at, ...(dragging && { modifiers: ['leftButtonDown'] }) });
      }
    }
  }

  forget(view) {
    forget(this.state, view);
  }
}

module.exports = { MouseForwarder };
