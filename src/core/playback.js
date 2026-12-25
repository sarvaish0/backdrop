'use strict';
// Decides whether a wallpaper should be playing.

const covers = (outer, inner) =>
  outer.x <= inner.x && outer.y <= inner.y &&
  outer.x + outer.width >= inner.x + inner.width &&
  outer.y + outer.height >= inner.y + inner.height;

/**
 * How a monitor is covered: 'fullscreen', 'maximized' or 'none'.
 * `windows` are the ordinary visible app windows; all rectangles are in physical pixels.
 */
function coverageOf(monitor, windows) {
  let result = 'none';
  for (const win of windows) {
    if (covers(win.rect, monitor.bounds)) return 'fullscreen';
    if (covers(win.rect, monitor.workArea)) result = 'maximized';
  }
  return result;
}

/** Returns why playback should pause, or null to keep playing. */
function pauseReason({ coverage = 'none', onBattery = false, locked = false, userPaused = false }, settings) {
  if (userPaused) return 'user';
  if (locked) return 'locked';
  if (coverage === 'fullscreen' && settings.pauseOnFullscreen) return 'fullscreen';
  // A fullscreen window hides the desktop at least as well as a maximized one.
  if (coverage !== 'none' && settings.pauseOnMaximized) return 'maximized';
  if (onBattery && settings.pauseOnBattery) return 'battery';
  return null;
}

module.exports = { covers, coverageOf, pauseReason };
