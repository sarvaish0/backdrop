'use strict';
// Lets Backdrop pause a web wallpaper without its cooperation, and passes clicks to it.
// Runs before the page's own scripts. Only the top page is covered, not content in iframes.
const { contextBridge, ipcRenderer } = require('electron');

const setPaused = contextBridge.executeInMainWorld({
  func: () => {
    let paused = false;
    let nextFrame = 1;
    const waiting = new Map(); // callbacks held back until playback resumes
    const liveFrames = new Map();
    const native = {
      raf: window.requestAnimationFrame.bind(window),
      caf: window.cancelAnimationFrame.bind(window),
      setTimeout: window.setTimeout.bind(window),
      clearTimeout: window.clearTimeout.bind(window),
      setInterval: window.setInterval.bind(window),
    };

    window.requestAnimationFrame = (callback) => {
      const id = nextFrame++;
      const request = () => liveFrames.set(id, native.raf((time) => {
        liveFrames.delete(id);
        if (paused) waiting.set(`frame${id}`, request);
        else callback(time);
      }));
      if (paused) waiting.set(`frame${id}`, request);
      else request();
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      waiting.delete(`frame${id}`);
      if (liveFrames.has(id)) native.caf(liveFrames.get(id));
      liveFrames.delete(id);
    };

    window.setTimeout = (callback, delay, ...args) => {
      if (typeof callback !== 'function') return native.setTimeout(callback, delay);
      const id = native.setTimeout(() => {
        if (paused) waiting.set(`timer${id}`, () => callback(...args));
        else callback(...args);
      }, delay);
      return id;
    };
    // Browsers let either function clear both kinds of timer.
    window.clearTimeout = window.clearInterval = (id) => {
      waiting.delete(`timer${id}`);
      native.clearTimeout(id);
    };
    window.setInterval = (callback, delay, ...args) => {
      if (typeof callback !== 'function') return native.setInterval(callback, delay);
      return native.setInterval(() => { if (!paused) callback(...args); }, delay);
    };

    const audioContexts = new Set();
    if (window.AudioContext) {
      window.AudioContext = new Proxy(window.AudioContext, {
        construct(target, args, newTarget) {
          const context = Reflect.construct(target, args, newTarget);
          audioContexts.add(context);
          return context;
        },
      });
    }

    let stopped = [];
    return (value) => {
      if (value === paused) return;
      paused = value;
      if (paused) {
        for (const media of document.querySelectorAll('video, audio')) {
          if (!media.paused) { media.pause(); stopped.push(() => media.play().catch(() => {})); }
        }
        for (const animation of document.getAnimations()) {
          if (animation.playState === 'running') { animation.pause(); stopped.push(() => animation.play()); }
        }
        for (const context of audioContexts) {
          if (context.state === 'closed') audioContexts.delete(context);
          else if (context.state === 'running') { context.suspend(); stopped.push(() => context.resume()); }
        }
      } else {
        const resume = [...stopped, ...waiting.values()];
        stopped = [];
        waiting.clear();
        for (const run of resume) {
          try { run(); } catch (err) { console.error(err); }
        }
      }
    };
  },
});

ipcRenderer.on('wallpaper:paused', (_event, value) => setPaused(value));

// Clicks arrive as page events, which never give the page the extra abilities a real click would.
let pressed = null;
ipcRenderer.on('wallpaper:button', (_event, down, clientX, clientY) => {
  const target = document.elementFromPoint(clientX, clientY) || document.documentElement;
  if (!target) return;
  const send = (Type, name, buttons) => target.dispatchEvent(new Type(name, {
    bubbles: true, cancelable: true, composed: true, view: window,
    clientX, clientY, screenX: clientX, screenY: clientY, button: 0, buttons, detail: 1,
    ...(Type === PointerEvent && { pointerId: 1, pointerType: 'mouse', isPrimary: true }),
  }));
  send(PointerEvent, down ? 'pointerdown' : 'pointerup', down ? 1 : 0);
  send(MouseEvent, down ? 'mousedown' : 'mouseup', down ? 1 : 0);
  if (!down && pressed === target) send(PointerEvent, 'click', 0);
  pressed = down ? target : null;
});
