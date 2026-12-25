'use strict';
// A retro sunset over a neon grid. The view leans a little toward the pointer.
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
uniform float lean;

float ridge(float x, float seed) {
  float i = floor(x), f = fract(x);
  return mix(hash(vec2(i, seed)), hash(vec2(i + 1.0, seed)), f);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / size.y;
  float horizon = -0.06;
  float px = 1.0 / size.y;
  float y = p.y - horizon;
  vec3 color;
  if (y > 0.0) {
    color = mix(vec3(0.98, 0.34, 0.46), vec3(0.30, 0.09, 0.40), smoothstep(0.0, 0.2, y));
    color = mix(color, vec3(0.05, 0.03, 0.14), smoothstep(0.18, 0.55, y));
    vec2 cell = floor(gl_FragCoord.xy / 3.0);
    color += step(0.997, hash(cell)) * smoothstep(0.18, 0.4, y) * (0.5 + 0.5 * sin(time * 1.5 + hash(cell + 5.0) * 50.0));

    vec2 sun = p - vec2(-lean * 0.015, horizon + 0.20);
    float d = length(sun);
    float low = clamp((0.08 - sun.y) / 0.34, 0.0, 1.0);
    float stripe = step(low * 0.75, fract(sun.y * 34.0 + time * 0.45));
    vec3 fire = mix(vec3(1.0, 0.25, 0.56), vec3(1.0, 0.86, 0.34), smoothstep(-0.2, 0.22, sun.y));
    color += vec3(1.0, 0.32, 0.45) * 0.35 * exp(-max(d - 0.24, 0.0) * 9.0);
    color = mix(color, fire, smoothstep(0.24, 0.24 - 2.0 * px, d) * max(stripe, step(sun.y, 0.0) < 0.5 ? 1.0 : 0.0));

    for (int i = 0; i < 2; i++) {
      float depth = float(i);
      float x = p.x - lean * (0.02 + 0.03 * depth);
      float open_ = smoothstep(0.12, 0.55, abs(x));
      float u = x * (7.0 - 2.0 * depth) + depth * 40.0;
      float top = open_ * (0.04 + (0.20 + 0.04 * depth) * ridge(u, depth) * (1.0 - 0.35 * depth)) * (1.0 - 0.25 * depth) + 0.012 * depth;
      if (y < top) {
        color = mix(vec3(0.13, 0.04, 0.24), vec3(0.04, 0.02, 0.11), depth);
        float contour = abs(fract((top - y) * 38.0) - 0.5) / 38.0;
        float spoke = abs(fract(u * 2.0) - 0.5) / (2.0 * (7.0 - 2.0 * depth));
        float mesh = smoothstep(2.0 * px, 0.0, min(0.5 / 38.0 - contour, spoke));
        color += mix(vec3(0.55, 0.20, 0.85), vec3(0.15, 0.75, 0.90), depth) * (0.45 * mesh + 0.85 * smoothstep(3.0 * px, 0.0, top - y));
      }
    }
  } else {
    float z = 0.22 / -y;
    float x = (p.x * z) / 0.22 - lean * 0.7;
    float runs = z * 4.0 + time * 1.6;
    color = vec3(0.06, 0.02, 0.13);
    float along = abs(fract(runs) - 0.5);
    float across = abs(fract(x * 2.2) - 0.5);
    float a = smoothstep(0.5 - min(0.45, 4.0 * z * z * px * 9.0) - 0.02, 0.5, along);
    float b = smoothstep(0.5 - min(0.45, z * 2.2 * px * 7.0) - 0.01, 0.5, across);
    float crowded = smoothstep(0.08, 0.30, 18.0 * z * z * px);
    a = mix(a, 0.22, crowded);
    float fade = exp(-z * 0.22);
    color += vec3(1.0, 0.22, 0.72) * max(a, b * (1.0 - 0.7 * crowded)) * fade;
    color += vec3(0.55, 0.12, 0.55) * exp(y * 14.0) * 0.8;
    color += vec3(1.0, 0.45, 0.45) * 0.30 * exp(-abs(p.x + lean * 0.015) * 9.0) * step(0.5, fract(runs * 3.0)) * fade;
  }
  color += vec3(1.0, 0.55, 0.75) * 0.6 * exp(-abs(y) * 260.0);
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

const UNIFORMS = ['size', 'time', 'lean'];
let target = 0;
let lean = 0;
addEventListener('mousemove', (event) => { target = event.clientX / innerWidth * 2 - 1; });
function feed(seconds) {
  lean += (target - lean) * Math.min(1, seconds * 2);
  gl.uniform1f(uniforms.lean, lean);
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
