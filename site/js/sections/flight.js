// Lincy v6 — the long take. Scrolling out of the hero takes the street apart, point by point, and the same
// points build the PharmaLincy vial. Everything is a function of the scroll position, so it also plays backwards.
// On load, the same cloud condenses into the photo. One fixed canvas, one draw call, no per-point JS.
import { ticker, clamp, lerp } from '../core/motion.js';
import { getGL, program, texture, fit } from '../gl/kit.js';
import { stage } from '../gl/stage.js';

const VS = `
in vec4 aTo;            // vial point (local space) + brightness
uniform sampler2D uImg; uniform sampler2D uDepth;
uniform vec2 uGrid; uniform vec2 uView; uniform float uPx;
uniform vec4 uCover; uniform vec2 uFocus; uniform vec2 uCam; uniform float uDolly;
uniform vec4 uMask; uniform vec4 uPhoto; uniform vec4 uVial; uniform vec4 uWin;
uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uMove; uniform float uSpin;
uniform float uFront; uniform float uP; uniform float uTime; uniform float uInk; uniform float uHeroB; uniform float uSolid;
out float vA; out float vC;

vec4 hash4(float n) { return fract(sin(vec4(n, n + 1.3, n + 2.7, n + 4.1) * vec4(12.9898, 78.233, 37.719, 91.17)) * vec4(43758.5453, 22578.1459, 19642.349, 31415.926)); }

void main() {
  float id = float(gl_VertexID);
  vec4 r = hash4(mod(id, 8191.) + floor(id / 8191.) * .37);
  vec2 cell = vec2(mod(id, uGrid.x), floor(id / uGrid.x));
  vec2 s = uCover.xy + (cell + .5 + (r.xy - .5) * .8) / uGrid * uCover.zw;
  float d = texture(uDepth, s).r;
  float g = dot(texture(uImg, s).rgb, vec3(.299, .587, .114));

  // where the point sits in the photo (exact inverse of the hero shader)
  vec2 q = uFocus + (s - uFocus + uCam * (d - .3)) / (.965 - uDolly * d);
  vec2 v = (q - uCover.xy) / uCover.zw;
  vec2 from = uPhoto.xy + v * uPhoto.zw;
  float inside = step(0., v.x) * step(v.x, 1.) * step(0., v.y) * step(v.y, 1.);
  float mask = clamp(dot(v, uMask.xy) / uMask.z, 0., 1.) * inside;

  // where it lands on the vial
  float c = cos(uSpin), k = sin(uSpin);
  vec3 l = aTo.xyz;
  l.xz = mat2(c, -k, k, c) * l.xz;
  vec3 w = uRot * l;
  vec4 clip = uProj * vec4(w + uMove, 1.);
  vec2 to = uVial.xy + (vec2(clip.x, -clip.y) / clip.w * .5 + .5) * uVial.zw;
  float front = smoothstep(-.12, .3, w.z);

  // the far end of the street leaves first, the figure last
  float t = clamp((uP * 1.5 - d * .46 - r.x * .22) / .82, 0., 1.);
  float e = t * t * (3. - 2. * t);
  float mid = sin(3.14159 * e);
  float ang = r.y * 6.2831 + e * 3.4 + uTime * .12;
  vec2 swirl = vec2(cos(ang), sin(ang) * .7) * (.25 + r.z) * mid * min(uView.x, uView.y) * .2;
  vec2 pos = mix(from, to, e) + swirl;
  pos.y -= mid * uView.y * .07 * (r.w - .3);
  float near = 1. + mid * (r.w * r.w * 2.6 + .3);

  // birth: the cloud condenses just ahead of the light plane
  float b = clamp((uFront - d) / .42, 0., 1.);
  float ba = r.z * 6.2831 + b * 2.6;
  pos += vec2(cos(ba), sin(ba)) * b * b * (.15 + r.w) * uView.y * .42 * (1. - e);
  near += b * r.x * 1.6 * (1. - e);

  float born = b * (1. - b) * 3.2;
  float fly = smoothstep(0., .03, t) * mix(1., 1. - uSolid, step(.999, t));
  float a = max(born * (1. - step(.0001, t)), fly);
  a *= mix(mask, mix(.12, 1., front), e);
  a *= mix(.35 + .65 * g, 1., e);

  // light points over dark surfaces, ink over a white page
  float inWin = step(uWin.x, pos.x) * step(pos.x, uWin.x + uWin.z) * step(uWin.y, pos.y) * step(pos.y, uWin.y + uWin.w);
  float dark = max(step(pos.y, uHeroB), inWin);
  float light = mix(clamp(g * 1.15 + .1, 0., 1.), aTo.w, e);
  vC = mix(mix(uInk, 1. - uInk, light * .55), light, dark);
  vA = clamp(a, 0., 1.) * mix(1., .55, clamp((near - 1.) * .4, 0., 1.));
  gl_PointSize = max(1., uPx * near * mix(1., .72, e));
  gl_Position = vec4(pos.x / uView.x * 2. - 1., 1. - pos.y / uView.y * 2., 0., 1.);
  if (vA < .01) gl_Position = vec4(2., 2., 0., 1.);
}`;

const FS = `
in float vA; in float vC;
out vec4 o;
void main() {
  vec2 q = gl_PointCoord - .5;
  float a = vA * smoothstep(.5, .28, length(q));
  o = vec4(vec3(vC) * a, a);
}`;

export function createFlight() {
  const { hero, vial } = stage;
  if (!hero || !vial) return false;
  const canvas = document.createElement('canvas');
  canvas.className = 'flight';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = getGL(canvas);
  if (!gl || gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) < 2) return false;
  const prog = program(gl, VS, FS, ['aTo']);
  const { u } = prog;
  prog.use();
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vial.points, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE1);
  texture(gl, hero.depth);
  gl.activeTexture(gl.TEXTURE0);
  texture(gl, hero.img);
  gl.uniform1i(u.uImg, 0);
  gl.uniform1i(u.uDepth, 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const heroEl = document.getElementById('intro');
  const winEl = vial.canvas.closest('.pl-rig').querySelector('.pl-viewport');
  document.body.append(canvas);

  const total = vial.points.length / 4;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  let last = 0;
  let slow = 0;
  let shown = false;
  const rect4 = (loc, r) => gl.uniform4f(loc, r.left, r.top, r.width, r.height);

  // Scroll range of the take: from the photo in full view to the vial well inside the viewport
  function target(photo, vialR, vh) {
    const y = window.scrollY;
    const photoMid = photo.top + y + Math.min(photo.height, vh) / 2;
    const s0 = Math.max(vh * 0.05, photoMid - vh * 0.42);
    const s1 = Math.max(s0 + 220, vialR.top + y + vialR.height / 2 - vh * 0.58);
    return clamp((y - s0) / (s1 - s0));
  }

  function frame(t) {
    const dt = clamp((t - last) / 1000 || 0.016, 0.001, 0.05);
    if (shown && last && t - last > 28 && t - last < 200) slow++; else if (slow > 0) slow -= 0.5;
    if (slow > 24 && dpr > 1) { dpr = 1; slow = 0; }
    last = t;
    const vh = window.innerHeight;
    const photo = hero.canvas.getBoundingClientRect();
    const vr = vial.canvas.getBoundingClientRect();
    const goal = target(photo, vr, vh);
    stage.p = Math.abs(goal - stage.p) < 0.0008 ? goal : lerp(stage.p, goal, 1 - Math.exp(-7 * dt));

    const birth = hero.front > -0.2 && hero.front < 1.3;
    // Past the take the hero is off screen and its birth is paused: nothing left to draw
    const on = stage.p < 1 && (birth || stage.p > 0);
    if (on !== shown) { shown = on; canvas.classList.toggle('is-on', on); }
    if (!on) return;

    fit(gl, canvas, dpr);
    const vw = canvas.clientWidth;
    const ratio = (hero.cover[2] * hero.img.naturalWidth) / (hero.cover[3] * hero.img.naturalHeight);
    const cols = Math.floor(Math.sqrt(total * ratio));
    const rows = Math.floor(total / cols);
    const pose = vial.pose(t);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(u.uGrid, cols, rows);
    gl.uniform2f(u.uView, vw, canvas.clientHeight);
    gl.uniform1f(u.uPx, Math.sqrt((photo.width * photo.height) / (cols * rows)) * 1.05 * dpr);
    gl.uniform4f(u.uCover, ...hero.cover);
    gl.uniform2f(u.uFocus, ...hero.focus);
    gl.uniform2f(u.uCam, ...hero.shift);
    gl.uniform1f(u.uDolly, hero.dolly);
    gl.uniform4f(u.uMask, ...hero.mask);
    rect4(u.uPhoto, photo);
    rect4(u.uVial, vr);
    rect4(u.uWin, winEl.getBoundingClientRect());
    gl.uniformMatrix4fv(u.uProj, false, pose.proj);
    gl.uniformMatrix3fv(u.uRot, false, pose.rot);
    gl.uniform3f(u.uMove, ...pose.move);
    gl.uniform1f(u.uSpin, pose.spin);
    gl.uniform1f(u.uFront, hero.front);
    gl.uniform1f(u.uP, stage.p);
    gl.uniform1f(u.uSolid, clamp((stage.p - 0.9) / 0.1));
    gl.uniform1f(u.uTime, t / 1000);
    gl.uniform1f(u.uInk, document.documentElement.dataset.theme === 'dark' ? 0.95 : 0.06);
    gl.uniform1f(u.uHeroB, heroEl.getBoundingClientRect().bottom);
    gl.drawArrays(gl.POINTS, 0, cols * rows);
  }

  stage.linked = true;
  let stop = ticker(frame);
  const sync = () => {
    const run = !document.hidden && !gl.isContextLost();
    if (run && !stop) { last = 0; stop = ticker(frame); } else if (!run && stop) { stop(); stop = null; }
  };
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => {
    sync();
    canvas.remove();
    stage.linked = false;
    stage.p = 0;
  });
  return true;
}
