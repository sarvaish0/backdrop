'use strict';
// Turns pointer readings into the events a wallpaper should receive.

const createMouseState = () => ({ x: null, y: null, wasDown: false, over: null, pressed: null });

/**
 * `input` is {x, y, down, clicked, target}. `target` is the wallpaper under the pointer, or null when
 * the pointer is over another window. `clicked` marks a press and release that fell between readings.
 * Returns [{target, type}] and updates `state`.
 */
function mouseEvents(state, { x, y, down, clicked = false, target }) {
  const events = [];
  const moved = x !== state.x || y !== state.y;
  const pressedNow = down && !state.wasDown;
  const released = !down && state.wasDown;
  // A drag that began on a wallpaper stays with it, even over other windows.
  const receiver = state.pressed || target;

  if (state.over && state.over !== receiver) events.push({ target: state.over, type: 'mouseLeave' });
  if (receiver && (moved || receiver !== state.over)) events.push({ target: receiver, type: 'mouseMove' });
  if (target && (pressedNow || (clicked && !down && !state.wasDown))) {
    events.push({ target, type: 'mouseDown' });
    if (down) state.pressed = target;
    else events.push({ target, type: 'mouseUp' });
  }
  if (released && state.pressed) {
    events.push({ target: state.pressed, type: 'mouseUp' });
    if (state.pressed !== target) events.push({ target: state.pressed, type: 'mouseLeave' });
    state.pressed = null;
    state.over = target;
  } else {
    state.over = receiver;
  }

  Object.assign(state, { x, y, wasDown: down });
  return events;
}

/** Drops a wallpaper that is closing or pausing, so it is not sent anything else. */
function forget(state, target) {
  if (state.over === target) state.over = null;
  if (state.pressed === target) state.pressed = null;
}

module.exports = { createMouseState, mouseEvents, forget };
