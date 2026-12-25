'use strict';
// Inks floating on water, slowly folding into each other. The pointer stirs them.
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
const DETAIL = 1.0; // share of the screen's pixels that are drawn

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, scale = 0.5;
  for (int i = 0; i < 5; i++) { sum += scale * noise(p); p = p * 2.03 + 17.0; scale *= 0.5; }
  return sum;
}
uniform vec4 stirs[12]; // x, y, strength, spin

// Two octaves only: more detail breaks the ink into blotches.
float flow(vec2 p) { return noise(p) * 0.72 + noise(p * 2.1 + 11.0) * 0.28; }

void main() {
  vec2 p = gl_FragCoord.xy / size.y;
  for (int i = 0; i < 12; i++) {
    vec2 centre = stirs[i].xy * vec2(size.x / size.y, 1.0);
    vec2 d = p - centre;
    float a = stirs[i].z * stirs[i].w * exp(-dot(d, d) * 38.0);
    p = centre + mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  }
  float t = time * 0.012;
  vec2 q = vec2(flow(p * 1.4 + vec2(0.0, t)), flow(p * 1.4 + vec2(5.2, -t)));
  vec2 r = vec2(flow(p * 1.6 + 2.4 * q + vec2(1.7 + t, 9.2)), flow(p * 1.6 + 2.4 * q + vec2(8.3, 2.8 - t)));
  float level = (p.x * 0.35 + p.y * 0.2 + flow(p * 1.1 + 2.2 * r)) * 17.0;
  float band = floor(level);
  float f = fract(level);

  // Mostly deep water colours, with a warm ribbon now and then.
  vec3 inks[8];
  inks[0] = vec3(0.045, 0.120, 0.165);
  inks[1] = vec3(0.075, 0.300, 0.340);
  inks[2] = vec3(0.050, 0.170, 0.225);
  inks[3] = vec3(0.900, 0.855, 0.750);
  inks[4] = vec3(0.055, 0.145, 0.190);
  inks[5] = vec3(0.140, 0.450, 0.450);
  inks[6] = vec3(0.780, 0.300, 0.220);
  inks[7] = vec3(0.900, 0.640, 0.240);
  vec3 here = inks[0], after = inks[1];
  for (int i = 0; i < 8; i++) {
    if (float(i) == mod(band, 8.0)) here = inks[i];
    if (float(i) == mod(band + 1.0, 8.0)) after = inks[i];
  }
  float soft = min(0.5, 30.0 / size.y);
  vec3 color = mix(here, after, smoothstep(1.0 - soft, 1.0, f));
  float vein = 1.0 - smoothstep(0.0, 0.07, abs(f - 0.5));
  color = mix(color, vec3(0.93, 0.89, 0.80), vein * 0.35 * step(0.6, hash(vec2(band, 3.0))));
  color *= 0.93 + 0.14 * flow(p * 3.0 + 4.0 * r);
  color += (hash(gl_FragCoord.xy) - 0.5) * 0.025;
  gl_FragColor = vec4(color, 1.0);
}
`;

const UNIFORMS = ['size', 'time', 'stirs'];
const stirs = new Float32Array(12 * 4);
let next = 0;
let from = null;
addEventListener('mousemove', (event) => {
  const to = [event.clientX / innerWidth, 1 - event.clientY / innerHeight];
  if (from) {
    const dx = (to[0] - from[0]) * innerWidth / innerHeight;
    const dy = to[1] - from[1];
    if (Math.hypot(dx, dy) < 0.05) return;
    stirs.set([...to, 0, Math.sign(dx + dy) * 2.2], next * 4);
    next = (next + 1) % 12;
  }
  from = to;
});
// A stir winds up, then relaxes, so the ink finds its way back.
const ages = new Float32Array(12).fill(99);
let newest = 0;
function feed(seconds) {
  while (newest !== next) { ages[newest] = 0; newest = (newest + 1) % 12; }
  for (let i = 0; i < 12; i++) {
    ages[i] += seconds;
    stirs[i * 4 + 2] = Math.min(1, ages[i] * 2) * Math.exp(-ages[i] / 5);
  }
  gl.uniform4fv(uniforms.stirs, stirs);
}

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

const uniforms = {};
function setup() {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0, 1); }'));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  for (const name of UNIFORMS) uniforms[name] = gl.getUniformLocation(program, name);
}

let elapsed = 0;
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const step = now - last;
  if (step < 32) return;
  last = now;
  const seconds = Math.min(step, 100) / 1000; // a pause must not make the scene jump
  elapsed += seconds;
  const width = Math.round(innerWidth * devicePixelRatio * DETAIL);
  const height = Math.round(innerHeight * devicePixelRatio * DETAIL);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
  gl.uniform2f(uniforms.size, width, height);
  gl.uniform1f(uniforms.time, elapsed);
  feed(seconds);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
canvas.addEventListener('webglcontextrestored', setup);
setup();
requestAnimationFrame(frame);
