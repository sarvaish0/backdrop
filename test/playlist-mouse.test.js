'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanPlaylist, nextItem } = require('../src/core/playlist');
const { createMouseState, mouseEvents, forget } = require('../src/core/mouse');
const { cleanData } = require('../src/core/library');

const known = (id) => ['a', 'b', 'c'].includes(id);

test('playlist: cleaned, with unknown and repeated wallpapers dropped', () => {
  assert.deepEqual(cleanPlaylist({ name: ' Evening ', items: ['b', 'x', 'b', 'a'], minutes: 5, order: 'shuffle' }, known),
    { name: 'Evening', items: ['b', 'a'], minutes: 5, order: 'shuffle' });
  assert.deepEqual(cleanPlaylist({ items: ['a'], minutes: 0, order: 'odd' }, known),
    { name: 'Playlist', items: ['a'], minutes: 1, order: 'listed' });
  assert.equal(cleanPlaylist({ items: ['a'], minutes: 1e9 }, known).minutes, 1440);
  assert.equal(cleanPlaylist({ items: ['a'], minutes: 'soon' }, known).minutes, 30);
  for (const bad of [null, {}, { items: [] }, { items: ['x'] }, { items: 'a' }]) assert.equal(cleanPlaylist(bad, known), null);
});

test('playlist: listed order goes round and skips unusable items', () => {
  const list = { items: ['a', 'b', 'c'], order: 'listed' };
  assert.equal(nextItem(list).current, 'a');
  assert.equal(nextItem(list, { current: 'a' }).current, 'b');
  assert.equal(nextItem(list, { current: 'c' }).current, 'a');
  assert.equal(nextItem(list, { current: 'a' }, (id) => id !== 'b').current, 'c');
  assert.equal(nextItem(list, { current: 'gone' }).current, 'a');
  assert.equal(nextItem(list, { current: 'a' }, () => false), null);
});

test('playlist: shuffle shows everything once per round and never repeats back to back', () => {
  const list = { items: ['a', 'b', 'c', 'd', 'e'], order: 'shuffle' };
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let state = {};
  const seen = [];
  for (let i = 0; i < 500; i++) { state = nextItem(list, state, undefined, random); seen.push(state.current); }
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
  assert.equal(new Set(seen.slice(0, 5)).size, 5);
  const counts = list.items.map((id) => seen.filter((s) => s === id).length);
  assert.ok(Math.min(...counts) > 80, counts.join());
  assert.equal(nextItem({ items: ['a'], order: 'shuffle' }, { current: 'a' }).current, 'a');
});

test('saved data: playlists, assignments to them, and positions survive cleaning', () => {
  const data = cleanData({
    wallpapers: [{ id: 'a', source: 'C:\\v\\a.mp4' }, { id: 'b', source: 'C:\\v\\b.mp4' }],
    playlists: [
      { id: 'p1', name: 'Mix', items: ['a', 'b', 'gone'], minutes: 10, order: 'shuffle' },
      { id: 'a', name: 'Clashes with a wallpaper', items: ['a'] },
      { id: 'p2', name: 'Empty', items: ['gone'] },
    ],
    assignments: { 1: 'p1', 2: 'p2', 3: 'b' },
    positions: { 1: 'b', 2: 'a', 3: 'b', 4: 'gone' },
    samples: 2,
  });
  assert.deepEqual(data.playlists, [{ id: 'p1', name: 'Mix', items: ['a', 'b'], minutes: 10, order: 'shuffle' }]);
  assert.deepEqual(data.assignments, { 1: 'p1', 3: 'b' });
  assert.deepEqual(data.positions, { 1: 'b' });
  assert.equal(data.samples, 2);
});

const at = (x, target, more = {}) => ({ x, y: 0, down: false, target, ...more });
const show = (events) => events.map((e) => `${e.target}:${e.type}`).join(' ');

test('mouse: moves are sent only over a wallpaper, and only when something changed', () => {
  const s = createMouseState();
  assert.equal(show(mouseEvents(s, at(1, null))), '');
  assert.equal(show(mouseEvents(s, at(2, 'A'))), 'A:mouseMove');
  assert.equal(show(mouseEvents(s, at(2, 'A'))), '');
  assert.equal(show(mouseEvents(s, at(3, 'B'))), 'A:mouseLeave B:mouseMove');
  assert.equal(show(mouseEvents(s, at(4, null))), 'B:mouseLeave');
  assert.equal(show(mouseEvents(s, at(5, null))), '');
});

test('mouse: clicks, including ones too quick to be seen held down', () => {
  const s = createMouseState();
  mouseEvents(s, at(1, 'A'));
  assert.equal(show(mouseEvents(s, at(1, 'A', { down: true }))), 'A:mouseDown');
  assert.equal(show(mouseEvents(s, at(1, 'A', { down: true }))), '');
  assert.equal(show(mouseEvents(s, at(1, 'A'))), 'A:mouseUp');
  assert.equal(show(mouseEvents(s, at(1, 'A', { clicked: true }))), 'A:mouseDown A:mouseUp');
});

test('mouse: a drag stays with the wallpaper it began on', () => {
  const s = createMouseState();
  mouseEvents(s, at(1, 'A', { down: true }));
  assert.equal(show(mouseEvents(s, at(2, null, { down: true }))), 'A:mouseMove');
  assert.equal(show(mouseEvents(s, at(2, null))), 'A:mouseUp A:mouseLeave');
  assert.equal(show(mouseEvents(s, at(3, null))), '');
});

test('mouse: a press that began on another window is not a click on the wallpaper', () => {
  const s = createMouseState();
  mouseEvents(s, at(1, null, { down: true }));
  assert.equal(show(mouseEvents(s, at(2, 'A', { down: true }))), 'A:mouseMove');
  assert.equal(show(mouseEvents(s, at(2, 'A'))), '');
});

test('mouse: a closed wallpaper is sent nothing more', () => {
  const s = createMouseState();
  mouseEvents(s, at(1, 'A', { down: true }));
  forget(s, 'A');
  assert.equal(show(mouseEvents(s, at(2, null))), '');
});
