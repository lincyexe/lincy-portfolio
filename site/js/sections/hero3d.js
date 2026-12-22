// Lincy v6 — the hero print, in depth.
// The photo stays whole: a disparity map (assets/img/portrait/lincy-nyc-depth.webp) gives every pixel a
// distance, and the shader re-projects the scene for a camera that follows the pointer and walks into the
// street on scroll. On load, a plane of light crosses the street and develops the print, near to far.
// Any failure (no WebGL2, slow software renderer, lost context) leaves the plain <img> in place.
import { ticker, clamp, lerp, finePointer } from '../core/motion.js';
import { getGL, program, texture, fit } from '../gl/kit.js';
import { stage } from '../gl/stage.js';

const DEPTH_SRC = 'assets/img/portrait/lincy-nyc-depth.webp';
const MOBILE = matchMedia('(max-width: 859px)');

const VS = `
in vec2 aPos;
out vec2 vUv;
void main() { vUv = vec2(aPos.x, -aPos.y) * .5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;

const FS = `
uniform sampler2D uImg;
uniform sampler2D uDepth;
uniform vec4 uCover;   // xy origin, zw size of the visible region, in image uv
uniform vec2 uFocus;   // point the camera walks toward
uniform vec2 uCam;     // lateral camera offset
uniform float uDolly;  // forward travel
uniform float uFront;  // reveal plane, 1 = near … 0 = far
uniform float uPulse;  // extra scan plane (click)
uniform float uPulseK;
uniform vec4 uMask;    // xy direction, z width
uniform float uGone;   // progress of the flight: the street leaves, far end first
uniform vec4 uLamp;    // xy position, z strength, w aspect
in vec2 vUv;
out vec4 o;

vec2 at(vec2 p, float d) {
  return uFocus + (p - uFocus) * (.965 - uDolly * d) - uCam * (d - .3);
}
float depth(vec2 s) { return texture(uDepth, s).r; }
float sheet(float h, float f, float w) { float k = (h - f) / w; return exp(-k * k); }

void main() {
  vec2 p = uCover.xy + vUv * uCover.zw;
  // march from the nearest layer back to the first surface hit
  const int N = 20;
  float hi = 1.02, lo = 1.02;
  for (int i = 1; i <= N; i++) {
    lo = 1.02 - 1.02 * float(i) / float(N);
    if (depth(at(p, lo)) >= lo) break;
    hi = lo;
  }
  for (int i = 0; i < 5; i++) {
    float m = (hi + lo) * .5;
    if (depth(at(p, m)) >= m) lo = m; else hi = m;
  }
  vec2 s = at(p, lo);
  float h = depth(s);
  float g = dot(texture(uImg, s).rgb, vec3(.299, .587, .114));
  g = clamp((g * .86 - .5) * 1.05 + .5, 0., 1.);

  // the pointer carries a lamp: relief comes from the slope of the depth map
  if (uLamp.z > .004) {
    vec2 e = vec2(.005, 0.);
    vec2 slope = vec2(depth(s - e.xy) - depth(s + e.xy), depth(s - e.yx) - depth(s + e.yx));
    vec3 n = normalize(vec3(clamp(slope * 9., -1.4, 1.4), 1.));
    vec3 l = vec3((uLamp.xy - vUv) * vec2(uLamp.w, 1.), .34 - .2 * h);
    float fall = 1. / (1. + dot(l, l) * 16.);
    g = min(g * (1. - .16 * uLamp.z) + (g * 1.5 + .05) * max(dot(n, normalize(l)), 0.) * fall * uLamp.z, 1.);
  }

  float lit = smoothstep(uFront - .01, uFront + .12, h);
  float line = sheet(h, uFront, .014) + .35 * sheet(h, uFront, .06);
  float col = g * lit + line * (.22 + .9 * g);
  col += uPulseK * (sheet(h, uPulse, .012) + .4 * sheet(h, uPulse, .07)) * (.12 + g);

  float gone = smoothstep(-.01, .06, uGone * 1.5 - h * .46 - .1 * fract(sin(dot(floor(vUv * 420.), vec2(12.9898, 78.233))) * 43758.5453));
  col *= 1. - gone;

  float a = clamp(dot(vUv, uMask.xy) / uMask.z, 0., 1.);
  o = vec4(vec3(min(col, 1.)) * a, a);
}`;

const loadImage = (src) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => res(im);
  im.onerror = rej;
  im.src = src;
});

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

export async function init({ hero, photo, img }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = getGL(canvas);
  if (!gl) return false;

  const [depthImg] = await Promise.all([loadImage(DEPTH_SRC), img.decode?.().catch(() => {})]);
  if (!img.naturalWidth) return false;

  const prog = program(gl, VS, FS, ['aPos']);
  prog.use();
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE1);
  texture(gl, depthImg);
  gl.activeTexture(gl.TEXTURE0);
  texture(gl, img, { mipmap: true });
  gl.uniform1i(prog.u.uImg, 0);
  gl.uniform1i(prog.u.uDepth, 1);

  photo.append(canvas);
  hero.classList.add('is-gl');

  const aspect = img.naturalWidth / img.naturalHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  let mobile = MOBILE.matches;

  // Same framing as the CSS object-fit: cover fallback
  function layout() {
    mobile = MOBILE.matches;
    fit(gl, canvas, dpr);
    const box = canvas.width / canvas.height;
    const [px, py] = mobile ? [0.4, 0.7] : [0.34, 0.6];
    const w = box > aspect ? 1 : box / aspect;
    const hh = box > aspect ? aspect / box : 1;
    mirror.cover = [(1 - w) * px, (1 - hh) * py, w, hh];
    mirror.mask = mobile ? [0, 1, 0.22, 0] : [1, 0, 0.34, 0];
    gl.uniform4f(prog.u.uCover, ...mirror.cover);
    gl.uniform4f(prog.u.uMask, ...mirror.mask);
    gl.uniform2f(prog.u.uFocus, ...mirror.focus);
  }
  const mirror = { canvas, img, depth: depthImg, cover: [0, 0, 1, 1], focus: [0.4, 0.42], mask: [1, 0, 0.34, 0], shift: [0, 0], dolly: 0, front: 1.35 };
  stage.hero = mirror;
  layout();
  new ResizeObserver(layout).observe(canvas);

  /* ---------- camera ---------- */
  const cam = { x: 0, y: 0, tx: 0, ty: 0, dolly: 0 };
  const lamp = { x: 0.7, y: 0.4, tx: 0.7, ty: 0.4, k: 0, on: 0 };
  if (finePointer()) {
    hero.addEventListener('pointermove', (e) => {
      cam.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      cam.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      const r = canvas.getBoundingClientRect();
      lamp.tx = (e.clientX - r.left) / r.width;
      lamp.ty = (e.clientY - r.top) / r.height;
      lamp.on = 1;
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { lamp.on = 0; });
    document.documentElement.addEventListener('pointerleave', () => { cam.tx = 0; cam.ty = 0; });
  }

  let pulseT = -1;
  hero.addEventListener('click', (e) => {
    if (e.target.closest('a, button, h1, p')) return;
    pulseT = performance.now();
  });

  let start = 0;
  let last = 0;
  let slow = 0;
  let stop = null;

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    // Drop the resolution once or twice rather than the frame rate
    if (last && t - last > 26 && t - last < 200) slow++; else if (slow > 0) slow -= 0.5;
    if (slow > 24 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.75); slow = 0; layout(); }
    last = t;
    if (!start) start = t;

    const k = 1 - Math.exp(-4.2 * dt);
    cam.x = lerp(cam.x, cam.tx, k);
    cam.y = lerp(cam.y, cam.ty, k);
    const r = photo.getBoundingClientRect();
    const walk = mobile
      ? clamp(1 - (r.top + r.height * 0.3) / window.innerHeight)
      : clamp(-r.top / r.height);
    cam.dolly = lerp(cam.dolly, walk, 1 - Math.exp(-9 * dt));

    const s = t / 1000;
    const sway = mobile ? 1 : 0.35;
    const amp = mobile ? 0.02 : 0.023;
    mirror.shift = [amp * (cam.x + sway * Math.sin(s * 0.42)), amp * 0.5 * (cam.y + sway * Math.sin(s * 0.31 + 1))];
    mirror.dolly = cam.dolly * (mobile ? 0.2 : 0.34) + 0.012 * Math.sin(s * 0.23);
    gl.uniform2f(prog.u.uCam, ...mirror.shift);
    gl.uniform1f(prog.u.uDolly, mirror.dolly);
    gl.uniform1f(prog.u.uGone, stage.linked ? stage.p : -1);

    const lk = 1 - Math.exp(-7 * dt);
    lamp.x = lerp(lamp.x, lamp.tx, lk);
    lamp.y = lerp(lamp.y, lamp.ty, lk);
    lamp.k = lerp(lamp.k, lamp.on, 1 - Math.exp(-3 * dt));
    gl.uniform4f(prog.u.uLamp, lamp.x, lamp.y, lamp.k, canvas.width / canvas.height);

    const q = clamp((t - start) / 2600);
    mirror.front = 1.3 - 1.52 * easeInOut(q);
    gl.uniform1f(prog.u.uFront, mirror.front);
    const pq = pulseT < 0 ? 1 : (t - pulseT) / 1900;
    gl.uniform1f(prog.u.uPulse, 1.06 - 1.2 * easeInOut(clamp(pq)));
    gl.uniform1f(prog.u.uPulseK, pq < 1 ? 0.7 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  let seen = false;
  const sync = () => {
    const on = seen && !document.hidden && !gl.isContextLost();
    if (on && !stop) { last = 0; stop = ticker(frame); }
    else if (!on && stop) { stop(); stop = null; }
  };
  new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; sync(); }, { threshold: mobile ? 0.15 : 0 }).observe(photo);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => {
    sync();
    canvas.remove();
    hero.classList.remove('is-gl'); // the <img> underneath takes over
  });
  return true;
}
