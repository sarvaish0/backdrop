'use strict';
// Lists ordinary app windows that are really on screen, to work out which monitors are covered.
const w = require('./win32');

const SHELL_CLASSES = new Set([
  'Progman', 'WorkerW', 'Shell_TrayWnd', 'Shell_SecondaryTrayWnd',
  'Windows.UI.Core.CoreWindow', 'XamlExplorerHostIslandWindow',
]);
// Overlays (recorders, driver tools) cover the screen but are see-through or not real windows.
const OVERLAY = w.WS_EX.TOOLWINDOW | w.WS_EX.TRANSPARENT | w.WS_EX.NOACTIVATE;

function listAppWindows() {
  const out = [];
  for (const hwnd of w.enumWindows()) {
    if (!w.isVisible(hwnd) || w.isMinimized(hwnd)) continue;
    if (w.getExStyle(hwnd) & OVERLAY) continue;
    const rect = w.getWindowRect(hwnd);
    if (!rect || rect.width < 200 || rect.height < 200) continue;
    if (w.isCloaked(hwnd) || SHELL_CLASSES.has(w.className(hwnd))) continue;
    out.push({ hwnd, rect });
  }
  return out;
}

module.exports = { listAppWindows };
