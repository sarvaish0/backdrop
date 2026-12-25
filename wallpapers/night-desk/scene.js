'use strict';
// A desk by a window at night: steam, a passing train, and a cat that wakes when the pointer comes near.
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const W = 1600;
const H = 900;
const TAU = Math.PI * 2;

/** A repeatable random number for a whole number, so the city does not change between frames. */
const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function shape(color, draw) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = color;
  ctx.fill();
}
const rect = (color, x, y, w, h, r = 0) => shape(color, () => ctx.roundRect(x, y, w, h, r));
const oval = (color, x, y, rx, ry, turn = 0) => shape(color, () => ctx.ellipse(x, y, rx, ry, turn, 0, TAU));
const poly = (color, points) => shape(color, () => { points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); });
function stroke(color, width, draw) {
  ctx.beginPath();
  draw();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.stroke();
}
function glow(x, y, radius, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  rect(g, x - radius, y - radius, radius * 2, radius * 2);
}

function outside(t) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(330, 90, 760, 500);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, 90, 0, 590);
  sky.addColorStop(0, '#16213f');
  sky.addColorStop(1, '#6a4a73');
  rect(sky, 330, 90, 760, 500);
  for (let i = 0; i < 60; i++) {
    ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * 0.8 + i * 7);
    rect('#f3ead8', 330 + rand(i) * 760, 90 + rand(i + 90) * 220, 3, 3);
  }
  ctx.globalAlpha = 1;
  glow(930, 180, 130, 'rgba(255,233,190,0.28)');
  oval('#f6e7c1', 930, 180, 40, 40);
  oval('#d9c9a8', 918, 170, 9, 9);

  for (let layer = 0; layer < 2; layer++) {
    for (let x = 320, i = 0; x < 1100; i++) {
      const n = i + layer * 50;
      const width = 50 + rand(n) * 70;
      const top = (layer ? 400 : 320) + rand(n + 3) * 110;
      rect(layer ? '#1d1f3a' : '#3a3459', x, top, width - 6, 600 - top);
      for (let wy = top + 14; wy < 560; wy += 22) {
        for (let wx = x + 9; wx < x + width - 18; wx += 17) {
          const seed = wx * 3 + wy;
          // Now and then someone switches a light on or off.
          if (rand(seed + Math.floor(t / 9 + rand(seed) * 9) * 0.01) > (layer ? 0.8 : 0.9)) rect(layer ? '#f2c36b' : '#a98f93', wx, wy, 7, 10);
        }
      }
      x += width;
    }
  }
  rect('#141428', 330, 540, 760, 14);
  const along = (t % 26) / 9; // a train crosses in nine of every twenty-six seconds
  if (along < 1) {
    const x = 1100 - along * 1400;
    for (let car = 0; car < 4; car++) {
      rect('#2b2d4c', x + car * 74, 514, 70, 26, 6);
      for (let k = 0; k < 4; k++) rect('#ffd98a', x + car * 74 + 8 + k * 15, 520, 10, 9);
    }
  }
  ctx.restore();
}

function room() {
  const wall = ctx.createLinearGradient(0, 0, W, 0);
  wall.addColorStop(0, '#2a2440');
  wall.addColorStop(1, '#3a2b45');
  // The wall is drawn around the window.
  rect(wall, -400, -300, 730, 1500);
  rect(wall, 1090, -300, 910, 1500);
  rect(wall, 330, -300, 760, 390);
  rect(wall, 330, 590, 760, 600);
}

function windowFrame(t) {
  const frame = '#191528';
  rect(frame, 312, 72, 796, 20, 4);
  rect(frame, 312, 586, 796, 26, 4);
  for (const x of [312, 700, 1088]) rect(frame, x, 72, 20, 540);
  rect(frame, 330, 300, 760, 12);
  // Curtain, stirred by the air.
  const sway = Math.sin(t * 0.5) * 10;
  shape('#7b3f5c', () => {
    ctx.moveTo(240, 50);
    ctx.lineTo(420, 50);
    ctx.bezierCurveTo(380, 250, 420 + sway, 420, 350 + sway * 1.6, 650);
    ctx.lineTo(230, 650);
    ctx.closePath();
  });
  for (const x of [262, 300, 345]) stroke('#5f2f49', 7, () => { ctx.moveTo(x, 60); ctx.quadraticCurveTo(x + 14, 330, x - 4 + sway, 640); });
  rect('#191528', 200, 42, 960, 14, 7);
}

function shelf() {
  rect('#171324', 1190, 250, 300, 16, 4);
  const books = ['#c46a5a', '#d7a45b', '#5d8a86', '#8d6f9e', '#c9bfa8', '#4f6d94'];
  let x = 1205;
  books.forEach((color, i) => {
    const h = 66 + rand(i + 40) * 42;
    rect(color, x, 250 - h, 24, h, 3);
    rect('rgba(0,0,0,0.25)', x + 4, 262 - h, 16, 6);
    x += 27;
  });
  poly(books[0], [[x + 8, 250], [x + 46, 168], [x + 66, 177], [x + 30, 250]]);
  rect('#b5654f', 1420, 215, 50, 35, 6);
  for (const [dx, dy, turn] of [[-22, -14, -0.8], [0, -28, 0], [22, -14, 0.8], [30, 14, 2.1]]) {
    oval('#4f7d5f', 1445 + dx, 205 + dy, 9, 22, turn);
  }
}

function desk() {
  rect('#8a5a48', -400, 668, 2400, 26);
  const top = ctx.createLinearGradient(0, 694, 0, 900);
  top.addColorStop(0, '#5b3a38');
  top.addColorStop(1, '#2e2030');
  rect(top, -400, 694, 2400, 700);
}

function lamp() {
  // The lit cone, then the lamp over it.
  const cone = ctx.createLinearGradient(1250, 420, 1150, 690);
  cone.addColorStop(0, 'rgba(255,205,125,0.34)');
  cone.addColorStop(1, 'rgba(255,205,125,0.04)');
  poly(cone, [[1205, 425], [1310, 462], [1340, 668], [960, 668]]);
  oval('#1c1729', 1390, 668, 70, 13);
  stroke('#1c1729', 14, () => { ctx.moveTo(1390, 662); ctx.lineTo(1425, 500); ctx.lineTo(1290, 405); });
  oval('#d9704f', 1425, 500, 13, 13);
  poly('#d9704f', [[1270, 375], [1318, 405], [1320, 468], [1195, 424]]);
  oval('#ffe3a8', 1256, 446, 64, 13, 0.34);
  glow(1256, 450, 150, 'rgba(255,215,140,0.45)');
}

function mug(t) {
  stroke('#e8ddc8', 11, () => ctx.arc(1064, 630, 24, -1.3, 1.3));
  rect('#e8ddc8', 990, 592, 76, 76, [6, 6, 22, 22]);
  rect('#c46a5a', 990, 618, 76, 16);
  oval('#4a2f2c', 1028, 594, 34, 7);
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.22 + i / 3) % 1;
    ctx.globalAlpha = 0.4 * Math.sin(phase * Math.PI);
    const x = 1012 + i * 16;
    const y = 582 - phase * 90;
    stroke('#f4ecdd', 7, () => {
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 18 * Math.sin(t + i), y - 20, x + 20 * Math.sin(t * 0.8 + i), y - 34, x + 6 * Math.sin(t + i * 2), y - 56);
    });
    ctx.globalAlpha = 1;
  }
}

function papers() {
  poly('#e8ddc8', [[720, 690], [900, 678], [935, 730], [745, 748]]);
  for (let i = 0; i < 4; i++) stroke('#8f8598', 3, () => { ctx.moveTo(750 + i * 4, 698 + i * 11); ctx.lineTo(875 + i * 6 - rand(i) * 40, 690 + i * 11); });
  stroke('#d7a45b', 9, () => { ctx.moveTo(910, 742); ctx.lineTo(985, 706); });
  stroke('#2a2036', 9, () => { ctx.moveTo(985, 706); ctx.lineTo(996, 701); });
}

let awake = 0; // 0 asleep, 1 wide awake
let pointer = null;
let pointerAt = -99;

function cat(t) {
  const x = 530;
  const y = 668;
  const fur = '#e0955a';
  const dark = '#b86c40';
  const breath = Math.sin(t * 1.7) * (awake > 0.5 ? 2 : 5);
  // The tail hangs over the desk's edge and flicks.
  const flick = Math.sin(t * (awake > 0.5 ? 3 : 0.9)) * (10 + awake * 22);
  stroke(dark, 30, () => { ctx.moveTo(x - 110, y - 22); ctx.bezierCurveTo(x - 185, y - 10, x - 170, y + 60, x - 150 + flick, y + 108); });
  oval(fur, x - 15, y - 50 - breath / 2, 128, 54 + breath / 2);
  for (const dx of [-80, -45, -10]) stroke(dark, 12, () => { ctx.moveTo(x + dx, y - 98 - breath); ctx.quadraticCurveTo(x + dx + 16, y - 80, x + dx + 10, y - 60); });
  const hx = x + 92;
  const hy = y - 52 - awake * 34;
  poly(fur, [[hx - 52, hy - 18], [hx - 46, hy - 78], [hx - 10, hy - 44]]);
  poly(fur, [[hx + 52, hy - 18], [hx + 46, hy - 78], [hx + 10, hy - 44]]);
  poly('#d9707a', [[hx - 42, hy - 30], [hx - 41, hy - 62], [hx - 22, hy - 43]]);
  poly('#d9707a', [[hx + 42, hy - 30], [hx + 41, hy - 62], [hx + 22, hy - 43]]);
  oval(fur, hx, hy, 60, 50);
  oval('#f3ddc0', hx, hy + 18, 32, 22);
  poly('#a94f5c', [[hx - 7, hy + 8], [hx + 7, hy + 8], [hx, hy + 17]]);
  const blink = awake > 0.5 && (t % 4.3) < 0.15;
  for (const side of [-1, 1]) {
    const ex = hx + side * 24;
    if (awake > 0.5 && !blink) {
      oval('#f1d465', ex, hy - 6, 12, 13);
      const look = pointer ? Math.max(-5, Math.min(5, (pointer[0] - ex) / 60)) : 0;
      oval('#231a26', ex + look, hy - 6, 4, 11);
    } else {
      stroke('#4a2a2a', 4, () => ctx.arc(ex, hy - 12, 11, 0.5, Math.PI - 0.5));
    }
    for (const lift of [0, 10]) stroke('rgba(255,244,224,0.7)', 2, () => { ctx.moveTo(hx + side * 34, hy + 14 + lift / 2); ctx.lineTo(hx + side * 80, hy + 6 + lift); });
  }
  oval('#f3ddc0', x + 60, y - 8, 30, 14);
  oval('#f3ddc0', x + 126, y - 8, 30, 14);
  if (awake < 0.2) {
    ctx.fillStyle = '#d9cbe4';
    for (let i = 0; i < 3; i++) {
      const phase = (t * 0.25 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.8;
      ctx.font = `700 ${18 + phase * 18}px Segoe UI, sans-serif`;
      ctx.fillText('z', hx + 40 + phase * 50 + Math.sin(phase * 7) * 8, hy - 70 - phase * 80);
    }
    ctx.globalAlpha = 1;
  }
}

function draw(t, seconds) {
  const width = Math.round(innerWidth * devicePixelRatio);
  const height = Math.round(innerHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  // Cover the screen, keeping the desk in view on wider or taller monitors.
  const scale = Math.max(width / W, height / H);
  ctx.setTransform(scale, 0, 0, scale, (width - W * scale) / 2, (height - H * scale) * 0.7);

  const near = pointer && t - pointerAt < 4 && Math.hypot(pointer[0] - 600, pointer[1] - 590) < 320;
  awake += ((near ? 1 : 0) - awake) * Math.min(1, seconds * (near ? 5 : 1.2));

  outside(t);
  room();
  shelf();
  windowFrame(t);
  glow(1180, 560, 520, 'rgba(255,190,110,0.20)');
  desk();
  lamp();
  papers();
  mug(t);
  cat(t);
}

addEventListener('mousemove', (event) => {
  const m = ctx.getTransform();
  pointer = [(event.clientX * devicePixelRatio - m.e) / m.a, (event.clientY * devicePixelRatio - m.f) / m.d];
  pointerAt = elapsed;
});

let elapsed = 0;
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const step = now - last;
  if (step < 32) return;
  last = now;
  const seconds = Math.min(step, 100) / 1000; // a pause must not make the scene jump
  elapsed += seconds;
  draw(elapsed, seconds);
}
requestAnimationFrame(frame);
