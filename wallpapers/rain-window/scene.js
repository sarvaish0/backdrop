'use strict';
// City lights through a fogged, rainy window. Moving the pointer wipes the glass, and it fogs over again.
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
uniform vec3 wipes[40]; // x, y as fractions of the screen; z = when

// The city behind the glass. soft: 0 is seen through a wiped patch, 1 through fog.
vec3 city(vec2 p, float soft) {
  vec3 color = mix(vec3(0.20, 0.13, 0.26), vec3(0.03, 0.05, 0.12), smoothstep(0.1, 0.9, p.y));
  float column = floor(p.x * 13.0);
  float roof = 0.22 + 0.34 * hash(vec2(column, 4.0));
  float tower = smoothstep(roof + 0.004 + soft * 0.06, roof - soft * 0.06, p.y);
  color = mix(color, vec3(0.035, 0.045, 0.09), tower * 0.85);
  vec2 pane = vec2(p.x * 104.0, p.y * 58.0);
  float lit = step(0.80, hash(floor(pane) + 7.0)) * step(0.25, fract(pane.x)) * step(0.3, fract(pane.y));
  color += tower * vec3(0.9, 0.66, 0.34) * mix(lit * 0.55, 0.05, soft);

  for (int layer = 0; layer < 3; layer++) {
    float fl = float(layer);
    float cells = 5.0 + fl * 3.0;
    vec2 g = p * cells + vec2(fl * 7.3, fl * 3.1);
    for (int oy = -1; oy <= 1; oy++) for (int ox = -1; ox <= 1; ox++) {
      vec2 id = floor(g) + vec2(ox, oy);
      float h = hash(id + fl * 19.0);
      if (h < 0.70 || (id.y - fl * 3.1) / cells > 0.52) continue;
      vec2 centre = id + 0.5 + 0.6 * (vec2(hash(id + 1.7), hash(id + 9.2)) - 0.5);
      float radius = mix(0.09, 0.24 + 0.26 * hash(id + 5.0), soft);
      float d = distance(g, centre);
      float disc = smoothstep(radius, radius * mix(0.45, 0.72, soft), d);
      float kind = hash(id + 31.0);
      vec3 light = kind < 0.4 ? vec3(1.0, 0.62, 0.25) : kind < 0.65 ? vec3(0.95, 0.22, 0.45)
        : kind < 0.85 ? vec3(0.2, 0.75, 0.85) : vec3(0.95, 0.92, 0.82);
      float flicker = 0.88 + 0.12 * sin(time * (0.3 + h) + h * 60.0);
      color += light * flicker * (disc * mix(0.95, 0.55, soft) + 0.16 * exp(-d * 2.6));
    }
  }
  return color;
}

// Water on the glass: xy bends what is seen through it, z is how much of the pixel is water.
float trail = 0.0;
vec3 water(vec2 p) {
  vec3 result = vec3(0.0);
  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    vec2 g = p * (24.0 + fl * 22.0);
    vec2 id = floor(g);
    float h = hash(id + fl * 11.0);
    vec2 d = fract(g) - 0.5 - 0.5 * (vec2(hash(id + 2.0), hash(id + 8.0)) - 0.5);
    float life = fract(time * 0.025 + h * 7.0);
    float radius = (0.12 + 0.22 * hash(id + 4.0)) * step(0.62, h) * smoothstep(1.0, 0.7, life);
    float mask = smoothstep(radius, radius * 0.7, length(d));
    if (mask > result.z) result = vec3(d / max(radius, 0.001), mask);
  }
  float columns = 14.0;
  float column = floor(p.x * columns);
  float h = hash(vec2(column, 2.0));
  float fall = time * (0.035 + 0.05 * h) + h * 13.0;
  float turn = floor(fall);
  fall = fract(fall);
  fall += 0.035 * sin(fall * 38.0); // drops stick and slip
  float centre = (column + 0.5 + 0.45 * (hash(vec2(column, turn)) - 0.5)) / columns;
  float x = p.x - centre - 0.004 * sin(p.y * 31.0 + h * 9.0);
  float y = 1.12 - fall * 1.3;
  vec2 d = vec2(x, (p.y - y) * 0.8);
  float radius = 0.016 + 0.009 * h;
  float mask = smoothstep(radius, radius * 0.7, length(d));
  if (mask > result.z) result = vec3(d / radius, mask);
  float above = p.y - y;
  if (above > 0.0 && above < 0.3) {
    trail = smoothstep(radius * 0.8, radius * 0.3, abs(x)) * (1.0 - above / 0.3);
    vec2 bead = vec2(x, (fract(p.y * 46.0) - 0.5) / 46.0);
    float r = radius * 0.45 * (1.0 - above / 0.3);
    float m = smoothstep(r, r * 0.6, length(bead));
    if (m > result.z) result = vec3(bead / max(r, 0.001), m);
  }
  return result;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float aspect = size.x / size.y;
  vec2 p = vec2(uv.x * aspect, uv.y);

  float clear = 0.0;
  for (int i = 0; i < 40; i++) {
    float age = time - wipes[i].z;
    if (wipes[i].z <= 0.0 || age > 14.0) continue;
    float d = distance(p, vec2(wipes[i].x * aspect, wipes[i].y)) + 0.012 * (noise(p * 40.0) - 0.5);
    clear = max(clear, smoothstep(0.075, 0.045, d) * smoothstep(14.0, 6.0, age));
  }

  vec3 drop = water(p);
  float soft = (1.0 - 0.85 * max(clear, trail * 0.8)) * (1.0 - drop.z);
  vec3 color = city(p, soft);
  color = mix(color, color * 0.82 + vec3(0.075, 0.085, 0.12), soft * 0.8);
  color += soft * 0.018 * (noise(p * 160.0) - 0.5);
  if (drop.z > 0.0) {
    // A drop is a small lens: it shows the lights below it, upside down.
    vec2 seen = vec2(p.x - drop.x * 0.10, p.y - 0.17 - drop.y * 0.13);
    vec3 lens = city(seen, 0.25) * 1.25 + vec3(0.04, 0.05, 0.08);
    float edge = smoothstep(0.55, 1.0, length(drop.xy));
    lens *= 1.0 - 0.55 * edge * smoothstep(-0.2, 0.6, drop.y);
    lens += vec3(0.30, 0.34, 0.45) * edge * smoothstep(0.1, -0.8, drop.y);
    lens += 0.55 * smoothstep(0.28, 0.08, distance(drop.xy, vec2(-0.32, 0.42)));
    color = mix(color, lens, drop.z);
  }
  color *= 1.0 - 0.35 * pow(distance(uv, vec2(0.5)), 2.0);
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

const UNIFORMS = ['size', 'time', 'wipes'];
const wipes = new Float32Array(40 * 3);
let next = 0;
let from = null;

function wipe(x, y) {
  wipes.set([x, y, elapsed], next * 3);
  next = (next + 1) % 40;
}

addEventListener('mousemove', (event) => {
  const to = [event.clientX / innerWidth, 1 - event.clientY / innerHeight];
  if (from) {
    const length = Math.hypot((to[0] - from[0]) * innerWidth / innerHeight, to[1] - from[1]);
    if (length < 0.035) return; // wait until the pointer has gone far enough to leave a new mark
    wipe(...to);
  }
  from = to;
});

function feed() {
  gl.uniform3fv(uniforms.wipes, wipes);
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
