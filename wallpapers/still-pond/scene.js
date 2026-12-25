'use strict';
// A pond at night, seen from above. The pointer trails ripples and a click drops a pebble.
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
const DROPS = 16;

const FRAGMENT = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform vec4 drops[${DROPS}]; // x, y, start time, strength

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0.0, scale = 0.5;
  for (int i = 0; i < 4; i++) { sum += scale * noise(p); p = p * 2.03 + 17.0; scale *= 0.5; }
  return sum;
}

vec2 slope(vec2 p) {
  vec2 s = 0.05 * (vec2(noise(p * 5.0 + time * 0.25), noise(p * 5.0 + 40.0 - time * 0.21)) - 0.5);
  for (int i = 0; i < ${DROPS}; i++) {
    float age = time - drops[i].z;
    if (age < 0.0 || age > 5.0) continue;
    vec2 away = p - drops[i].xy;
    float d = length(away) + 0.0001;
    float behind = d - age * 0.20;
    float ring = sin(behind * 95.0) * exp(-abs(behind) * 22.0) * exp(-age * 0.95) * smoothstep(0.0, 0.12, age);
    s += away / d * ring * drops[i].w;
  }
  return s;
}

// What the water reflects: a clouded sky, the moon, and trees leaning in from the banks.
vec3 sky(vec2 p, float aspect) {
  vec3 c = mix(vec3(0.035, 0.125, 0.145), vec3(0.10, 0.30, 0.30), smoothstep(-0.1, 1.1, p.y));
  c += vec3(0.10, 0.17, 0.15) * smoothstep(0.42, 0.85, fbm(p * 2.1 + vec2(time * 0.008, 0.0)));
  float d = distance(p, vec2(aspect * 0.70, 0.62));
  c += vec3(0.95, 0.90, 0.74) * 0.18 * exp(-d * 5.5);
  c = mix(c, vec3(0.93, 0.90, 0.78) * (0.80 + 0.20 * fbm(p * 15.0 + 5.0)), smoothstep(0.085, 0.080, d));
  float edge = min(min(p.x, aspect - p.x) * 0.8, 1.05 - p.y);
  float leaves = edge + 0.30 * (fbm(p * 6.0) - 0.5) + 0.10 * (fbm(p * 26.0) - 0.5);
  return mix(c, vec3(0.012, 0.050, 0.055), smoothstep(0.105, 0.075, leaves) * 0.92);
}

// Lily pads: a disc with a notch. Returns its color and how much it covers.
vec4 pad(vec2 p, vec2 at, float radius, float turn) {
  vec2 q = p - at - 0.004 * vec2(sin(time * 0.5 + turn), cos(time * 0.4 + turn));
  q += slope(at) * 0.02;
  float d = length(q);
  float angle = abs(mod(atan(q.y, q.x) - turn + 3.14159, 6.28318) - 3.14159);
  float cover = smoothstep(radius, radius - 2.0 / size.y, d) * smoothstep(0.16, 0.16 + 0.006 / max(d, 0.004), angle);
  float veins = 0.5 + 0.5 * cos(angle * 13.0);
  vec3 c = mix(vec3(0.10, 0.27, 0.16), vec3(0.22, 0.42, 0.22), d / radius * 0.6 + 0.25 * veins);
  c += vec3(0.16, 0.18, 0.12) * smoothstep(0.86, 0.98, d / radius);
  return vec4(c, cover);
}

void main() {
  float aspect = size.x / size.y;
  vec2 p = gl_FragCoord.xy / size.y;
  vec2 s = slope(p);
  vec3 color = sky(p + s * 0.045, aspect);
  color += vec3(0.62, 0.78, 0.70) * max(0.0, dot(s, vec2(0.6, 0.8))) * 0.34 * (1.0 - color.g);
  color *= 1.0 - 0.35 * max(0.0, -dot(s, vec2(0.6, 0.8)));

  for (int i = 0; i < 6; i++) {
    vec3 where = i == 0 ? vec3(0.17, 0.20, 0.085) : i == 1 ? vec3(0.245, 0.10, 0.060) : i == 2 ? vec3(0.105, 0.075, 0.050)
      : i == 3 ? vec3(0.86, 0.17, 0.070) : i == 4 ? vec3(0.925, 0.29, 0.046) : vec3(0.40, 0.80, 0.042);
    vec2 at = vec2(where.x * aspect, where.y);
    float shade = smoothstep(where.z * 1.25, where.z * 0.8, distance(p, at + vec2(-0.008, -0.012)));
    color *= 1.0 - 0.45 * shade;
    vec4 leaf = pad(p, at, where.z, float(i) * 2.1);
    color = mix(color, leaf.rgb, leaf.a);
  }
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

let uniforms;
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
  uniforms = Object.fromEntries(['size', 'time', 'drops'].map((name) => [name, gl.getUniformLocation(program, name)]));
}

let elapsed = 0;
let last = 0;
const drops = new Float32Array(DROPS * 4).fill(-100);
let slot = 0;
let dropped = 0; // how many ripples have been made
function drop(x, y, strength) {
  drops.set([x, y, elapsed, strength], slot * 4);
  slot = (slot + 1) % DROPS;
  dropped++;
}

let trail = null;
addEventListener('mousemove', (event) => {
  const x = event.clientX / innerHeight;
  const y = 1 - event.clientY / innerHeight;
  if (trail && (Math.hypot(x - trail.x, y - trail.y) < 0.045 || elapsed - trail.at < 0.07)) return;
  if (trail) drop(x, y, 0.32);
  trail = { x, y, at: elapsed };
});
addEventListener('mousedown', (event) => drop(event.clientX / innerHeight, 1 - event.clientY / innerHeight, 1));

let nextRaindrop = 0.6;
function frame(now) {
  requestAnimationFrame(frame);
  const step = now - last;
  if (step < 15) return;
  last = now;
  elapsed += Math.min(step, 100) / 1000; // a pause must not make the scene jump
  if (elapsed > nextRaindrop) {
    drop((0.15 + 0.7 * Math.random()) * innerWidth / innerHeight, 0.15 + 0.7 * Math.random(), 0.55);
    nextRaindrop = elapsed + 3 + 5 * Math.random();
  }
  const width = Math.round(innerWidth * devicePixelRatio);
  const height = Math.round(innerHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
  gl.uniform2f(uniforms.size, width, height);
  gl.uniform1f(uniforms.time, elapsed);
  gl.uniform4fv(uniforms.drops, drops);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
canvas.addEventListener('webglcontextrestored', setup);
setup();
requestAnimationFrame(frame);
