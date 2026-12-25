'use strict';
// Mountain ridges at dusk with drifting mist. Drawn in one shader at 30 frames a second.
const canvas = document.querySelector('canvas');
const gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });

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

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float x = uv.x * size.x / size.y;
  vec3 color = mix(vec3(0.96, 0.62, 0.46), vec3(0.17, 0.20, 0.40), smoothstep(0.38, 1.0, uv.y));

  vec2 sun = vec2(0.66 * size.x / size.y, 0.60);
  float d = distance(vec2(x, uv.y), sun);
  color += vec3(1.0, 0.72, 0.42) * (0.55 * smoothstep(0.062, 0.057, d) + 0.30 * exp(-d * 5.0));
  color += 0.10 * fbm(vec2(x * 1.6 - time * 0.010, uv.y * 7.0)) * smoothstep(0.5, 0.9, uv.y);

  float stars = step(0.9975, hash(floor(gl_FragCoord.xy / 2.0)));
  color += stars * smoothstep(0.75, 1.0, uv.y) * (0.5 + 0.5 * sin(time + 40.0 * hash(floor(gl_FragCoord.xy / 2.0) + 3.0)));

  for (int i = 0; i < 6; i++) {
    float depth = float(i) / 5.0;
    float drift = time * mix(0.0015, 0.010, depth);
    float ridge = mix(0.56, 0.10, depth) + (fbm(vec2((x + drift) * mix(2.4, 1.3, depth) + depth * 31.0, depth * 9.0)) - 0.5) * mix(0.22, 0.34, depth);
    vec3 rock = mix(vec3(0.62, 0.44, 0.52), vec3(0.055, 0.075, 0.16), pow(depth, 0.75));
    float mist = fbm(vec2(x * 1.8 + time * 0.022 + depth * 11.0, uv.y * 5.0 - time * 0.006));
    rock = mix(rock, vec3(0.88, 0.60, 0.54), smoothstep(0.02, 0.26, ridge - uv.y) * mist * mix(0.75, 0.10, depth));
    color = mix(color, rock, smoothstep(0.0, 1.8 / size.y, ridge - uv.y));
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
  uniforms = { size: gl.getUniformLocation(program, 'size'), time: gl.getUniformLocation(program, 'time') };
}

let elapsed = 0;
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const step = now - last;
  if (step < 32) return;
  last = now;
  elapsed += Math.min(step, 100) / 1000; // a pause must not make the scene jump
  const width = Math.round(innerWidth * devicePixelRatio);
  const height = Math.round(innerHeight * devicePixelRatio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
  gl.uniform2f(uniforms.size, width, height);
  gl.uniform1f(uniforms.time, elapsed);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
canvas.addEventListener('webglcontextrestored', setup);
setup();
requestAnimationFrame(frame);
