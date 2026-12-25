'use strict';
// Puts a window behind the desktop icons. See docs/design.md, "Attaching to the desktop".
const w = require('./win32');

const SPAWN_WORKERW = 0x052c;

/** Returns {layout, parent, icons}, or null if the wallpaper layer does not exist. */
function lookForDesktop(progman) {
  if (w.getExStyle(progman) & w.WS_EX.NOREDIRECTIONBITMAP) {
    const icons = w.findChild(progman, 'SHELLDLL_DefView');
    return icons && w.findChild(progman, 'WorkerW') ? { layout: 'raised', parent: progman, icons } : null;
  }
  // Classic: the wallpaper layer is the WorkerW directly after the window holding the icons.
  for (const hwnd of w.enumWindows()) {
    if (!w.findChild(hwnd, 'SHELLDLL_DefView')) continue;
    const layer = w.findChild(0, 'WorkerW', hwnd);
    if (layer) return { layout: 'classic', parent: layer, icons: 0 };
  }
  return null;
}

function findDesktop() {
  const progman = w.findWindow('Progman');
  if (!progman) return null; // Explorer is not running, or is restarting.
  const found = lookForDesktop(progman);
  if (found) return found;
  // Only when the layer is missing: on the raised layout this also moves Explorer's
  // own background in front of wallpapers that are already attached.
  w.sendMessage(progman, SPAWN_WORKERW, 0xd, 0);
  w.sendMessage(progman, SPAWN_WORKERW, 0xd, 1);
  return lookForDesktop(progman);
}

/** Positions an attached window. `below` is another attached window to go behind, if any. */
function place(hwnd, desktop, bounds, below = 0) {
  const origin = w.screenToClient(desktop.parent, bounds.x, bounds.y);
  // On the raised layout, "after the icons" means directly below them and above the static wallpaper.
  return w.setWindowPos(hwnd, below || desktop.icons, { ...bounds, ...origin },
    w.SWP.NOACTIVATE | w.SWP.FRAMECHANGED | w.SWP.SHOWWINDOW);
}

/** Attaches a window. `bounds` is the monitor area in physical pixels. Returns the desktop, or null. */
function attach(hwnd, bounds, below = 0) {
  const desktop = findDesktop();
  if (!desktop) return null;

  w.changeStyle(hwnd, w.WS.CHILD,
    w.WS.POPUP | w.WS.CAPTION | w.WS.THICKFRAME | w.WS.SYSMENU | w.WS.MINIMIZEBOX | w.WS.MAXIMIZEBOX);
  const raised = desktop.layout === 'raised';
  // TRANSPARENT lets clicks through, so the desktop's own clicks and menus keep working.
  w.changeExStyle(hwnd, w.WS_EX.NOACTIVATE | (raised ? w.WS_EX.LAYERED | w.WS_EX.TRANSPARENT : 0), w.WS_EX.APPWINDOW);
  // An unlayered child of the raised Progman is never drawn.
  if (raised) w.setOpacity(hwnd, 1);

  w.setParent(hwnd, desktop.parent);
  if (w.getParent(hwnd) !== desktop.parent) return null;
  place(hwnd, desktop, bounds, below);
  return desktop;
}

/** True while the window is still where `attach` put it. Explorer can rebuild the desktop at any time. */
function isAttached(hwnd, desktop) {
  if (!desktop || !w.isWindow(hwnd) || !w.isWindow(desktop.parent)) return false;
  if (w.getParent(hwnd) !== desktop.parent) return false;
  if (desktop.layout !== 'raised') return true;
  if (w.findChild(desktop.parent, 'SHELLDLL_DefView') !== desktop.icons) return false;

  // Nothing but our own process's windows may sit between the icons and this window.
  const ours = w.processId(hwnd);
  for (let next = w.nextSibling(desktop.icons); next; next = w.nextSibling(next)) {
    if (next === hwnd) return true;
    if (w.processId(next) !== ours) return false;
  }
  return false;
}

module.exports = { findDesktop, attach, place, isAttached };
