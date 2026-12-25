'use strict';
// A black hole bending the light of its own disc. The pointer tilts the view.
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
const DETAIL = 0.6; // share of the screen's pixels that are drawn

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
uniform vec2 view;

vec3 stars(vec3 dir) {
  vec2 a = vec2(atan(dir.z, dir.x), asin(clamp(dir.y, -1.0, 1.0)));
  vec3 color = vec3(0.012, 0.014, 0.030) + vec3(0.05, 0.03, 0.09) * smoothstep(0.45, 0.8, fbm(a * 2.2));
  for (int i = 0; i < 2; i++) {
    vec2 g = a * (38.0 + 40.0 * float(i));
    vec2 id = floor(g);
    float h = hash(id + float(i) * 13.0);
    vec2 c = 0.25 + 0.5 * vec2(hash(id + 1.0), hash(id + 2.0));
    color += step(0.90, h) * smoothstep(0.16, 0.0, distance(fract(g), c)) * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.65), hash(id + 3.0));
  }
  return color;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * size) / size.y;
  p = mat2(0.985, -0.17, 0.17, 0.985) * p;
  float tilt = 0.13 + 0.10 * view.y;
  float turn = 0.25 * view.x + 0.05 * sin(time * 0.05);
  vec3 eye = 14.0 * vec3(sin(turn) * cos(tilt), sin(tilt), -cos(turn) * cos(tilt));
  vec3 forward = -normalize(eye);
  vec3 right = normalize(cross(vec3(0, 1, 0), forward));
  vec3 up = cross(forward, right);
  vec3 dir = normalize(forward * 1.5 + right * p.x + up * p.y);
  vec3 pos = eye;
  vec3 momentum = cross(pos, dir);
  float h2 = dot(momentum, momentum);

  vec3 color = vec3(0.0);
  float left = 1.0; // light still able to get through
  bool swallowed = false;
  for (int i = 0; i < 110; i++) {
    float r = length(pos);
    if (r < 1.0) { swallowed = true; break; }
    if (r > 16.0 && dot(pos, dir) > 0.0) break;
    float stride = clamp(r * 0.12, 0.06, 1.2);
    dir += -1.5 * h2 * pos / pow(r, 5.0) * stride;
    vec3 next = pos + dir * stride;
    if (pos.y * next.y < 0.0) {
      vec3 hit = mix(pos, next, pos.y / (pos.y - next.y));
      float d = length(hit.xz);
      if (d > 2.3 && d < 8.0) {
        float angle = atan(hit.z, hit.x) + time * 2.6 / pow(d, 1.5);
        vec2 swirl = vec2(cos(angle), sin(angle));
        float bands = fbm(vec2(d * 3.4, 0.0) + swirl * 1.3) * 0.7 + fbm(swirl * d * 2.2) * 0.3;
        float thick = smoothstep(2.3, 2.9, d) * smoothstep(8.0, 4.5, d) * (0.35 + 1.3 * smoothstep(0.3, 0.72, bands));
        float beaming = 1.0 + 0.55 * dot(normalize(vec3(-hit.z, 0.0, hit.x)), -normalize(dir));
        vec3 glow = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.50, 0.14), smoothstep(2.5, 4.8, d));
        glow = mix(glow, vec3(0.50, 0.11, 0.07), smoothstep(4.6, 7.8, d));
        float alpha = clamp(thick * 0.85, 0.0, 1.0);
        color += left * alpha * glow * pow(beaming, 2.5) * 1.15;
        left *= 1.0 - alpha;
      }
    }
    pos = next;
  }
  if (!swallowed) color += left * stars(normalize(dir));
  color = color / (1.0 + color * 0.35);
  gl_FragColor = vec4(color + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}
`;

const UNIFORMS = ['size', 'time', 'view'];
const target = [0, 0];
const view = [0, 0];
addEventListener('mousemove', (event) => {
  target[0] = event.clientX / innerWidth * 2 - 1;
  target[1] = 1 - event.clientY / innerHeight * 2;
});
function feed(seconds) {
  for (let i = 0; i < 2; i++) view[i] += (target[i] - view[i]) * Math.min(1, seconds * 1.5);
  gl.uniform2f(uniforms.view, view[0], view[1]);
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
