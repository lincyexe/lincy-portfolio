// Lincy v6 — the PharmaLincy vial, live: lathe-turned meshes, an analytic studio and raw WebGL2.
// Monochrome at rest; colour follows the project module (hover, focus, tap), like the screenshots.
import { h } from '../core/dom.js';
import { getLang, onLang } from '../core/i18n.js';
import { ticker, clamp, lerp, reduced } from '../core/motion.js';
import { getGL, program, texture, upload, fit } from '../gl/kit.js';
import { stage } from '../gl/stage.js';

/* ---------- profiles: [radius, height] from bottom to top ---------- */
const arc = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const shoulder = (r, neck, y0, y1) => arc(16, (t) => [bez(r, r, neck, neck, t), bez(y0, y0 + 0.14, y1 - 0.14, y1, t)]);

const R = 0.72;
const R_LIQ = 0.64;
const GLASS = [
  [0, -1.505], [0.38, -1.53], [0.5, -1.55],
  ...arc(10, (t) => [0.56 + Math.sin(t * Math.PI / 2) * 0.16, -1.55 + (1 - Math.cos(t * Math.PI / 2)) * 0.16]),
  ...shoulder(R, 0.36, 0.58, 0.92), [0.36, 1.13],
];
const INNER = [
  [0, -1.32], [0.45, -1.32],
  ...arc(8, (t) => [0.45 + 0.19 * Math.sin(t * Math.PI / 2), -1.32 + 0.15 * (1 - Math.cos(t * Math.PI / 2))]),
  ...shoulder(R_LIQ, 0.28, 0.55, 0.88), [0.28, 1.1],
];
const CRIMP = [[0.37, 1.07], [0.415, 1.075], [0.468, 1.125], [0.486, 1.18], [0.488, 1.29], [0.484, 1.365], [0.462, 1.396], [0.405, 1.406]];
const CAP = [[0.4, 1.405], [0.468, 1.405], [0.494, 1.412], [0.496, 1.442], [0.478, 1.454], [0.47, 1.525], [0.448, 1.552], [0.365, 1.56], [0.338, 1.547], [0, 1.55]];
const STOPPER = [[0, 0.885], [0.235, 0.885], [0.272, 0.915], [0.273, 1.2]];

/* ---------- meshes: interleaved pos(3) normal(3) uv(2) ---------- */
function lathe(pts, seg = 72, arcLen = Math.PI * 2, from = 0) {
  const N = pts.slice(1).map((p, i) => {
    const dr = p[0] - pts[i][0];
    const dy = p[1] - pts[i][1];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  const mix = (a, b) => {
    if (!b || a[0] * b[0] + a[1] * b[1] < 0.72) return a; // keep hard creases
    const v = [a[0] + b[0], a[1] + b[1]];
    const l = Math.hypot(...v);
    return [v[0] / l, v[1] / l];
  };
  const out = [];
  N.forEach((n, k) => {
    const lo = [pts[k], mix(n, N[k - 1]), k / N.length];
    const hi = [pts[k + 1], mix(n, N[k + 1]), (k + 1) / N.length];
    const v = ([p, nn, t], i) => {
      const a = from + (i / seg) * arcLen;
      const s = Math.sin(a);
      const c = Math.cos(a);
      out.push(p[0] * s, p[1], p[0] * c, nn[0] * s, nn[1], nn[0] * c, i / seg, t);
    };
    for (let i = 0; i < seg; i++) {
      v(lo, i); v(lo, i + 1); v(hi, i + 1);
      v(lo, i); v(hi, i + 1); v(hi, i);
    }
  });
  return new Float32Array(out);
}

// Liquid: uv.y tells the vertex shader how much a point follows the moving surface
function liquid(seg = 72) {
  const floor = INNER.slice(0, 11);
  const side = lathe([...floor, [R_LIQ, -1.17], [R_LIQ, 0]], seg);
  for (let i = 0; i < side.length; i += 8) side[i + 7] = side[i + 1] > -0.5 ? 1 : 0;
  const top = lathe(arc(8, (t) => [R_LIQ * (1 - t), 0]), seg);
  for (let i = 0; i < top.length; i += 8) top[i + 7] = 1;
  return { side, top };
}

const VS = `
in vec3 aPos; in vec3 aNor; in vec2 aUv;
uniform mat4 uProj; uniform mat3 uRot; uniform vec3 uMove; uniform float uSpin;
uniform vec4 uSurf; // fill height, slope x, slope z, ripple
uniform float uTime; uniform int uMode;
out vec3 vPos; out vec3 vNor; out vec2 vUv; out vec3 vLoc;
float surf(vec2 q) {
  float r = length(q) / ${R_LIQ.toFixed(3)};
  return uSurf.x + uSurf.y * q.x + uSurf.z * q.y
    + uSurf.w * sin(r * 5.5 - uTime * 6.) * cos(q.y * 5. + uTime * 3.6)
    + .04 * pow(r, 5.);
}
void main() {
  vec3 p = aPos, n = aNor;
  if (uMode == 3 || uMode == 4) {
    p.y = mix(p.y, surf(p.xz), aUv.y);
    if (uMode == 4) {
      float e = .02;
      n = normalize(vec3(surf(p.xz - vec2(e, 0.)) - surf(p.xz + vec2(e, 0.)), 2. * e, surf(p.xz - vec2(0., e)) - surf(p.xz + vec2(0., e))));
    }
  }
  if (uMode == 1 || uMode == 2) {
    float c = cos(uSpin), s = sin(uSpin);
    mat2 m = mat2(c, -s, s, c);
    p.xz = m * p.xz; n.xz = m * n.xz;
  }
  vLoc = p;
  vPos = uRot * p + uMove;
  vNor = uRot * n;
  vUv = aUv;
  gl_Position = uProj * vec4(vPos, 1.);
}`;

const FS = `
uniform sampler2D uLabel;
uniform int uMode; // 0 glass, 1 label, 2 label seen from inside, 3 liquid, 4 surface, 5 metal, 6 cap, 7 rubber
uniform float uSide; uniform float uColor; uniform float uSpin; uniform float uTime;
in vec3 vPos; in vec3 vNor; in vec2 vUv; in vec3 vLoc;
out vec4 o;
const vec3 L = vec3(-.52, .62, .58);

float win(float a, float c, float w, float s) { return smoothstep(w + s, w, abs(a - c)); }
// The studio: a large window on the left, a thin strip on the right, a rim behind, a light bank above
float studio(vec3 r, float soft) {
  float az = atan(r.x, r.z);
  float e = .035 + .07 * smoothstep(-.4, 1., r.y);
  e += 1.55 * win(az, -.98, .24, .05 + soft) * win(r.y, .12, .62, .06 + soft);
  e += .95 * win(az, 1.12, .05, .03 + soft) * win(r.y, .05, .7, .08 + soft);
  e += .7 * win(abs(az), 2.55, .2, .1 + soft) * win(r.y, .1, .7, .1 + soft);
  e += 1.1 * smoothstep(.8 - soft, .97, r.y);
  return e;
}
vec3 tint(vec3 c) { return mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, uColor); }
float hash(float n) { return fract(sin(n * 91.17) * 43758.5); }

void main() {
  vec3 V = normalize(-vPos);
  vec3 N = normalize(vNor) * uSide;
  float nv = clamp(dot(N, V), 0., 1.);
  float fr = pow(1. - nv, 5.);
  vec3 Rf = reflect(-V, N);
  float dl = max(dot(N, L), 0.);
  vec3 c; float a = 1.;

  if (uMode == 0) {
    float back = uSide < 0. ? .45 : 1.;
    float rim = pow(1. - nv, 3.2);
    float s = studio(Rf, .0) * (.17 + .83 * fr) * back;
    c = vec3(s) + tint(vec3(.62, .9, .97)) * rim * .34 * back;
    a = clamp(rim * .3 * back, 0., 1.);
  } else if (uMode == 1) {
    vec3 t = tint(texture(uLabel, vec2(vUv.x, 1. - vUv.y)).rgb);
    c = t * (.3 + .72 * dl + .12 * nv) + studio(Rf, .4) * .05;
  } else if (uMode == 2) {
    float lum = dot(texture(uLabel, vec2(vUv.x, 1. - vUv.y)).rgb, vec3(.33));
    c = vec3(.2 + .2 * smoothstep(-1.1, .2, vLoc.y)) * (.75 + .25 * lum);
  } else if (uMode == 3) {
    float g = smoothstep(-1.32, .24, vLoc.y);
    float heart = exp(-dot(vLoc.xz, vLoc.xz) * .8 - (vLoc.y + .3) * (vLoc.y + .3) * 2.);
    c = tint(mix(vec3(.05, .32, .4), vec3(.42, .83, .92), .2 + .5 * g + .35 * heart * nv));
    a = mix(.26, .62, pow(1. - nv, 1.6)) * (uSide < 0. ? .7 : 1.);
    c = c * a + studio(Rf, .15) * .03;
  } else if (uMode == 4) {
    float ring = smoothstep(.8, 1., length(vLoc.xz) / ${R_LIQ.toFixed(3)});
    c = tint(vec3(.55, .88, .95));
    a = .3 + .45 * ring + .25 * fr;
    c = c * a + studio(Rf, .1) * (.1 + fr);
  } else if (uMode == 5) {
    float brush = hash(floor(vLoc.y * 210.)) * .16 + hash(floor(vLoc.y * 70.)) * .08;
    c = tint(vec3(.9, .94, 1.)) * (studio(Rf, .22) * (.62 + brush) + .1 + brush * .3);
  } else if (uMode == 6) {
    c = tint(vec3(.42, .84, .92)) * (.26 + .8 * dl) + studio(Rf, .28) * (.09 + .6 * fr);
  } else {
    c = vec3(.09) + .1 * dl;
  }
  o = vec4(min(c, 1.), a);
}`;

/* ---------- label (2D canvas, redrawn on language change) ---------- */
const COPY = {
  fr: { over: 'PROJET D’APPRENTISSAGE', inn: 'sécukinumab', mech: 'anticorps monoclonal · anti‑IL‑17A', badge: 'Étude de données', band: 'OBJET DE DÉMONSTRATION' },
  en: { over: 'LEARNING PROJECT', inn: 'secukinumab', mech: 'monoclonal antibody · anti‑IL‑17A', badge: 'Data study', band: 'DEMONSTRATION OBJECT' },
};
function drawLabel(cv) {
  const s = COPY[getLang()] || COPY.fr;
  const c = cv.getContext('2d');
  const W = cv.width;
  const H = cv.height;
  const font = (w, px, mono) => { c.font = `${w} ${px}px ${mono ? '"Geist Mono Variable", "Geist Mono", monospace' : '"Geist Variable", Geist, sans-serif'}`; };
  c.fillStyle = '#F2F1EE'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#121215'; c.fillRect(0, 0, W, 9);
  c.fillStyle = '#8FE3F0'; c.fillRect(0, H - 76, W, 76);
  c.fillStyle = '#121215'; c.fillRect(0, H - 78, W, 3);
  for (let i = 0; i <= 10; i++) { const w = i % 5 ? 14 : 28; c.fillRect(W - w, 62 + i * 46, w, 2); }
  for (const x of [70, 900]) {
    c.fillStyle = '#5A5A62'; font(500, 20, true); c.fillText(s.over, x, 74);
    c.fillStyle = '#121215'; font(600, 96); c.letterSpacing = '-4px'; c.fillText('PharmaLincy', x - 4, 182); c.letterSpacing = '0px';
    c.fillStyle = 'rgba(18,18,21,.2)'; c.fillRect(x, 220, 540, 2);
    c.fillStyle = '#121215'; font(600, 50); c.fillText(s.inn, x, 294);
    c.fillStyle = '#196879'; font(500, 27); c.fillText(s.mech, x, 340);
    c.fillStyle = 'rgba(18,18,21,.2)'; c.fillRect(x, 374, 540, 2);
    font(500, 25);
    const bw = c.measureText(s.badge).width + 44;
    c.fillStyle = '#121215'; c.beginPath(); c.roundRect(x, 406, bw, 66, 12); c.fill();
    c.fillStyle = '#F2F1EE'; c.fillText(s.badge, x + 22, 448);
    c.fillStyle = '#121215'; font(500, 22, true); c.fillText('Epitech · 2026', x + bw + 22, 447);
    font(600, 22, true); c.fillText(s.band, x, H - 28);
  }
}

/* ---------- small maths ---------- */
function rot(ax, ay, az) { // column-major Rz·Rx·Ry
  const [sx, cx, sy, cy, sz, cz] = [Math.sin(ax), Math.cos(ax), Math.sin(ay), Math.cos(ay), Math.sin(az), Math.cos(az)];
  return new Float32Array([
    cz * cy - sz * sx * sy, sz * cy + cz * sx * sy, -cx * sy,
    -sz * cx, cz * cx, sx,
    cz * sy + sz * sx * cy, sz * sy - cz * sx * cy, cx * cy,
  ]);
}

// Points spread over the vial (xyz + brightness) for the flight; the label keeps its print.
function scatter(count, art) {
  const { data, width, height } = art.getContext('2d').getImageData(0, 0, art.width, art.height);
  const parts = [[GLASS, 0.24, 0.5], [CRIMP, 0.1, 0.62], [CAP, 0.13, 0.82]];
  const out = new Float32Array(count * 4);
  const pick = (pts) => {
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]) * (p[0] + pts[i][0] + 0.02));
    const sum = seg.reduce((a, b) => a + b, 0);
    return () => {
      let x = Math.random() * sum;
      let i = 0;
      while (i < seg.length - 1 && x > seg[i]) x -= seg[i++];
      const t = Math.random();
      return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)];
    };
  };
  const picks = parts.map(([pts, share, lum]) => [pick(pts), share, lum]);
  for (let i = 0; i < count; i++) {
    let x = Math.random();
    let a = Math.random() * Math.PI * 2;
    let hit = null;
    for (const [fn, share, lum] of picks) {
      if (x < share) { hit = [...fn(), lum * (0.7 + Math.random() * 0.4)]; break; }
      x -= share;
    }
    if (!hit && x < 0.05) hit = [Math.sqrt(Math.random()) * R_LIQ, 0.27, 0.85]; // liquid surface
    if (!hit) {
      const [uu, v] = [Math.random(), Math.random()];
      a = LABEL_FROM + uu * LABEL_ARC;
      const px = (Math.floor((1 - v) * (height - 1)) * width + Math.floor(uu * (width - 1))) * 4;
      hit = [R + 0.006, lerp(-1.18, 0.16, v), 0.08 + (data[px] / 255) * 0.86];
    }
    out.set([Math.sin(a) * hit[0], hit[1], Math.cos(a) * hit[0], hit[2]], i * 4);
  }
  return out;
}

const LABEL_ARC = Math.PI * 1.4;
const LABEL_FROM = 0.62 * Math.PI - LABEL_ARC;
const REST_SPIN = -0.86; // three-quarter view: front panel plus a sliver of clear glass

// createVial({ host }) → { el, setActive(bool) } or null. `host` carries .is-touched / :hover / :focus-within.
export function createVial({ host }) {
  if (reduced()) return null;
  const canvas = h('canvas.pl-vial__gl', { 'aria-hidden': 'true' });
  const el = h('div.pl-vial', { 'aria-hidden': 'true' }, canvas, h('span.pl-vial__grab'));
  const gl = getGL(canvas, { antialias: true, depth: true });
  if (!gl) return null;

  const prog = program(gl, VS, FS, ['aPos', 'aNor', 'aUv']);
  const { u } = prog;
  prog.use();
  const mesh = (data) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[3, 0], [3, 12], [2, 24]].forEach(([n, off], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, off);
    });
    return { vao, n: data.length / 8 };
  };
  const liq = liquid();
  const M = {
    glass: mesh(lathe(GLASS)),
    inner: mesh(lathe(INNER)),
    label: mesh(lathe([[R + 0.006, -1.18], [R + 0.006, 0.16]], 72, LABEL_ARC, LABEL_FROM)),
    side: mesh(liq.side),
    top: mesh(liq.top),
    crimp: mesh(lathe(CRIMP)),
    cap: mesh(lathe(CAP)),
    stopper: mesh(lathe(STOPPER)),
  };

  const art = document.createElement('canvas');
  art.width = 1536;
  art.height = 660;
  drawLabel(art);
  const tex = texture(gl, art, { mipmap: true });
  const redraw = () => { drawLabel(art); upload(gl, tex, art, { mipmap: true }); };
  document.fonts?.load('600 96px "Geist Variable"').then(redraw, () => {});
  onLang(redraw);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const draw = (m, mode, { back = false, blend = false } = {}) => {
    gl.uniform1i(u.uMode, mode);
    gl.uniform1f(u.uSide, back ? -1 : 1);
    gl.cullFace(back ? gl.FRONT : gl.BACK);
    if (blend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
    gl.depthMask(!blend);
    gl.bindVertexArray(m.vao);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
  };

  /* ---------- state ---------- */
  const st = {
    spin: REST_SPIN, vel: 0, show: 0, want: 1, color: 0,
    slx: 0, slz: 0, vx: 0, vz: 0, energy: 0, tilt: 0,
  };
  let drag = null;
  let scrollY = window.scrollY;

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { id: e.pointerId, x: e.clientX, t: performance.now() };
    st.vel = 0;
    el.setPointerCapture(e.pointerId);
    el.classList.add('is-dragging');
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const now = performance.now();
    const dx = (e.clientX - drag.x) * 0.0135;
    st.spin += dx;
    st.vel = lerp(st.vel, dx / Math.max(0.008, (now - drag.t) / 1000), 0.4);
    drag.x = e.clientX;
    drag.t = now;
  });
  const release = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (performance.now() - drag.t > 90) st.vel = 0;
    drag = null;
    el.classList.remove('is-dragging');
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, release);

  const FOV = 0.42;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let last = 0;
  let prevSpin = st.spin;

  function pose(t) {
    const out = 1 - st.show;
    const lean = -0.075 + 0.02 * Math.sin(t / 1900) + out * 0.5;
    const pitch = 0.14 + 0.03 * Math.sin(t / 2300 + 1);
    const f = 1 / Math.tan(FOV / 2);
    const [zn, zf] = [2, 20];
    const asp = (canvas.clientWidth || 1) / (canvas.clientHeight || 1);
    return {
      lean,
      pitch,
      proj: [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (zf + zn) / (zn - zf), -1, 0, 0, (2 * zf * zn) / (zn - zf), 0],
      rot: rot(pitch, 0, lean),
      move: [0, -0.02 + 0.03 * Math.sin(t / 1700) - out * 0.9, -9.15 - out * 3],
      spin: st.spin + out * 5.5,
    };
  }

  function frame(t) {
    const dt = clamp((t - last) / 1000 || 0.016, 0.001, 0.04);
    last = t;
    fit(gl, canvas, dpr);
    if (canvas.width < 4) return;

    // entrance / exit
    st.show = lerp(st.show, st.want, 1 - Math.exp(-(st.want ? 3.4 : 9) * dt));
    // spin: inertia, then a soft pull home (nearest full turn); page scroll turns it a little
    const sy = window.scrollY;
    const push = (sy - scrollY) * 0.0011;
    scrollY = sy;
    if (!drag) {
      const home = REST_SPIN + Math.round((st.spin - REST_SPIN) / (Math.PI * 2)) * Math.PI * 2 + 0.16 * Math.sin(t / 2600);
      st.vel += ((home - st.spin) * 2.2 - st.vel * 1.5) * dt;
      st.spin += st.vel * dt + push;
    }
    // liquid: two damped springs excited by the spin
    const w = clamp((st.spin - prevSpin) / dt, -14, 14);
    prevSpin = st.spin;
    st.vx += (-st.slx * 95 - st.vx * 3.4 + w * 1.9) * dt;
    st.vz += (-st.slz * 80 - st.vz * 3.2 + Math.abs(w) * 1.1) * dt;
    st.slx = clamp(st.slx + st.vx * dt, -0.34, 0.34);
    st.slz = clamp(st.slz + st.vz * dt, -0.34, 0.34);
    st.energy = lerp(st.energy, Math.min(1, Math.abs(w) * 0.12), 1 - Math.exp(-2.4 * dt));
    const lit = host.matches(':hover, :focus-within, .is-touched') ? 1 : 0;
    st.color = lerp(st.color, lit, 1 - Math.exp(-6 * dt));

    const { proj, rot: turn, move, spin, lean, pitch } = pose(t);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(u.uProj, false, proj);
    gl.uniformMatrix3fv(u.uRot, false, turn);
    gl.uniform3f(u.uMove, ...move);
    gl.uniform1f(u.uSpin, spin);
    gl.uniform1f(u.uColor, st.color);
    gl.uniform1f(u.uTime, t / 1000);
    // the surface stays level in the world, whatever the lean of the glass
    gl.uniform4f(u.uSurf, 0.27, st.slx - Math.tan(lean), st.slz + Math.tan(pitch) * 0.25, 0.003 + 0.03 * st.energy);
    // during the flight the glass only appears once its particles have landed
    const landed = stage.linked ? clamp((stage.p - 0.86) / 0.14) : 1;
    canvas.style.setProperty('opacity', (clamp(st.show * 1.6) * landed).toFixed(3));

    draw(M.label, 2, { back: true });
    draw(M.stopper, 7);
    draw(M.crimp, 5);
    draw(M.cap, 6);
    draw(M.label, 1);
    draw(M.glass, 0, { back: true, blend: true });
    draw(M.side, 3, { back: true, blend: true });
    draw(M.top, 4, { blend: true });
    draw(M.side, 3, { blend: true });
    draw(M.inner, 0, { blend: true });
    draw(M.glass, 0, { blend: true });

    if (!st.want && st.show < 0.01) sync();
  }

  let stop = null;
  let seen = false;
  function sync() {
    const on = seen && !document.hidden && !gl.isContextLost() && (st.want || st.show > 0.01);
    if (on && !stop) { last = 0; scrollY = window.scrollY; stop = ticker(frame); }
    else if (!on && stop) { stop(); stop = null; }
  }
  new IntersectionObserver((es) => { seen = es.at(-1).isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync);
  canvas.addEventListener('webglcontextlost', () => { sync(); el.remove(); host.classList.remove('has-vial'); });

  if (stage.hero) st.show = 1; // the flight brings it in: no entrance of its own
  stage.vial = { canvas, pose, points: scatter(window.innerWidth < 860 ? 60000 : 130000, art) };

  return {
    el,
    setActive(on) { st.want = on ? 1 : 0; el.classList.toggle('is-off', !on); sync(); },
  };
}
