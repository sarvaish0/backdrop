'use strict';
// Playlist rules: what a valid playlist looks like, and which wallpaper comes next.

const ORDERS = ['listed', 'shuffle'];
const DEFAULT_MINUTES = 30;

/** Returns a valid playlist, or null if nothing playable is left in it. */
function cleanPlaylist(raw, isWallpaper) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return null;
  const items = [...new Set(raw.items)].filter(isWallpaper);
  if (!items.length) return null;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 120) : '';
  const minutes = Number.isFinite(raw.minutes) ? Math.min(1440, Math.max(1, Math.round(raw.minutes))) : DEFAULT_MINUTES;
  return { name: name || 'Playlist', items, minutes, order: ORDERS.includes(raw.order) ? raw.order : 'listed' };
}

/**
 * Picks the next wallpaper. `bag` holds what a shuffle has yet to show, so everything appears once
 * before anything repeats. Returns {current, bag}, or null if no item is usable.
 */
function nextItem({ items, order }, { current = null, bag = [] } = {}, isUsable = () => true, random = Math.random) {
  const usable = items.filter(isUsable);
  if (!usable.length) return null;

  if (order === 'shuffle') {
    let left = bag.filter((id) => usable.includes(id) && id !== current);
    if (!left.length) left = usable.filter((id) => id !== current);
    if (!left.length) return { current: usable[0], bag: [] };
    const pick = left[Math.floor(random() * left.length)];
    return { current: pick, bag: left.filter((id) => id !== pick) };
  }

  const start = items.indexOf(current);
  for (let step = 1; step <= items.length; step++) {
    const id = items[(start + step) % items.length];
    if (usable.includes(id)) return { current: id, bag: [] };
  }
  return null;
}

module.exports = { ORDERS, cleanPlaylist, nextItem };
