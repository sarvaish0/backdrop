'use strict';
// A tall summer cloud over fields and power lines, in the flat shading of animation backgrounds.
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
float blob(vec2 p, vec2 c, float r) { return 1.0 - length(p - c) / r; }

// How far inside the big cloud a point is (below 0 is sky).
float tower(vec2 p) {
  vec2 q = p + 0.055 * vec2(fbm(p * 6.0 + time * 0.018), fbm(p * 6.0 + 4.0 - time * 0.014)) - 0.027;
  float d = blob(q, vec2(1.22, 0.36), 0.24);
  d = max(d, blob(q, vec2(1.02, 0.31), 0.16));
  d = max(d, blob(q, vec2(1.46, 0.33), 0.19));
  d = max(d, blob(q, vec2(1.20, 0.56), 0.18));
  d = max(d, blob(q, vec2(1.33, 0.70), 0.145));
  d = max(d, blob(q, vec2(1.21, 0.77), 0.105));
  d = max(d, blob(q, vec2(1.42, 0.55), 0.13));
  d = max(d, blob(q, vec2(1.66, 0.28), 0.13));
  d = max(d, blob(q, vec2(0.86, 0.27), 0.11));
  return d + 0.34 * (fbm(q * 13.0 + vec2(time * 0.012, 0.0)) - 0.5);
}

float line(vec2 p, vec2 a, vec2 b, float sag, float width) {
  float t = (p.x - a.x) / (b.x - a.x);
  if (t < 0.0 || t > 1.0) return 0.0;
  float y = mix(a.y, b.y, t) - sag * 4.0 * t * (1.0 - t);
  return smoothstep(width, width * 0.3, abs(p.y - y));
}

float box(vec2 p, vec2 centre, vec2 half_) {
  vec2 d = abs(p - centre) - half_;
  return smoothstep(1.2 / size.y, 0.0, max(d.x, d.y));
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float aspect = size.x / size.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  vec2 s = vec2(p.x - (aspect - 1.78) * 0.5, p.y); // the scene is laid out for 16:9 and kept centred

  vec3 color = mix(vec3(0.72, 0.90, 0.97), vec3(0.31, 0.66, 0.90), smoothstep(0.15, 0.55, p.y));
  color = mix(color, vec3(0.08, 0.31, 0.70), smoothstep(0.5, 1.05, p.y));

  float wisp = fbm(vec2(p.x * 2.0 - time * 0.012, p.y * 11.0));
  color = mix(color, vec3(0.90, 0.95, 1.0), smoothstep(0.55, 0.78, wisp) * smoothstep(0.55, 0.9, p.y) * 0.55);

  float d = tower(s);
  float edge = smoothstep(0.0, 0.018, d);
  if (d > -0.02) {
    // Light comes from the upper left: a point is lit where the cloud thins out that way.
    float toward = tower(s + vec2(-0.045, 0.055));
    vec3 cloud = vec3(0.66, 0.74, 0.90);
    cloud = mix(cloud, vec3(0.86, 0.89, 0.96), smoothstep(0.015, -0.015, toward - d + 0.07));
    cloud = mix(cloud, vec3(1.0, 0.985, 0.95), smoothstep(0.015, -0.015, toward - d * 0.6 - 0.02));
    cloud = mix(vec3(0.60, 0.70, 0.87), cloud, smoothstep(0.17, 0.34, s.y));
    color = mix(color, cloud, edge);
  }

  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float x = mod(hash(vec2(fi, 1.0)) * 2.4 + time * (0.006 + 0.003 * fi), aspect + 0.5) - 0.25;
    vec2 c = vec2(x, 0.33 + 0.42 * hash(vec2(fi, 2.0)));
    vec2 q = p - c;
    float big = 0.6 + 0.6 * hash(vec2(fi, 3.0));
    q /= big;
    float puff = -1.0;
    for (int k = 0; k < 5; k++) {
      float fk = float(k);
      vec2 lobe = vec2((fk - 2.0) * 0.042, 0.022 * hash(vec2(fi, fk + 7.0)) - 0.004 * abs(fk - 2.0));
      puff = max(puff, 0.052 - 0.009 * abs(fk - 2.0) - length(q - lobe));
    }
    puff += 0.022 * (fbm(q * 34.0 + fi * 9.0) - 0.45);
    puff = min(puff, q.y + 0.020 + 0.006 * (fbm(q * 20.0) - 0.5));
    vec3 white = mix(vec3(0.70, 0.79, 0.93), vec3(1.0, 0.985, 0.95), smoothstep(-0.012, 0.022, q.y + 0.02 * (fbm(q * 30.0) - 0.5)));
    color = mix(color, white, smoothstep(0.0, 0.004, puff) * 0.95);
  }

  float far = 0.215 + 0.075 * (fbm(vec2(p.x * 2.2 + 3.0, 0.0)) - 0.4);
  color = mix(color, vec3(0.30, 0.52, 0.64), smoothstep(1.5 / size.y, 0.0, p.y - far));
  float near = 0.17 + 0.09 * (fbm(vec2(p.x * 1.4 + 9.0, 2.0)) - 0.45) + 0.012 * fbm(vec2(p.x * 40.0, 0.0));
  color = mix(color, mix(vec3(0.14, 0.36, 0.30), vec3(0.24, 0.52, 0.30), smoothstep(0.06, near, p.y)), smoothstep(1.5 / size.y, 0.0, p.y - near));

  float wind = sin(time * 1.4 + p.x * 5.0) * 0.6 + sin(time * 0.7 + p.x * 13.0) * 0.4;
  float ground = 0.085 + 0.045 * noise(vec2(p.x * 3.0, 5.0));
  float blade = hash(vec2(floor((p.x + wind * 0.006 * smoothstep(0.05, 0.14, p.y)) * 240.0), 3.0));
  float top = ground + 0.045 * blade;
  vec3 grass = mix(vec3(0.07, 0.24, 0.17), vec3(0.42, 0.66, 0.26), smoothstep(0.0, top, p.y) * (0.55 + 0.45 * blade));
  grass += 0.07 * smoothstep(0.55, 0.75, fbm(vec2(p.x * 3.0 - time * 0.35, p.y * 9.0)));
  color = mix(color, grass, smoothstep(1.5 / size.y, 0.0, p.y - top));

  vec3 dark = vec3(0.07, 0.11, 0.20);
  float wires = line(s, vec2(-0.6, 0.60), vec2(0.30, 0.665), 0.045, 0.0022)
    + line(s, vec2(-0.6, 0.555), vec2(0.30, 0.62), 0.05, 0.0022)
    + line(s, vec2(0.30, 0.665), vec2(0.74, 0.335), 0.04, 0.0017)
    + line(s, vec2(0.30, 0.62), vec2(0.74, 0.31), 0.045, 0.0017)
    + line(s, vec2(0.74, 0.335), vec2(2.4, 0.42), 0.06, 0.0011);
  color = mix(color, dark, min(wires, 1.0) * 0.85);
  float poles = box(s, vec2(0.30, 0.37), vec2(0.0075, 0.32)) + box(s, vec2(0.30, 0.665), vec2(0.055, 0.005))
    + box(s, vec2(0.30, 0.62), vec2(0.042, 0.0045)) + box(s, vec2(0.315, 0.575), vec2(0.012, 0.022))
    + box(s, vec2(0.74, 0.245), vec2(0.0035, 0.10)) + box(s, vec2(0.74, 0.335), vec2(0.024, 0.0028));
  color = mix(color, dark, min(poles, 1.0));

  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

const UNIFORMS = ['size', 'time'];
function feed() {}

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
