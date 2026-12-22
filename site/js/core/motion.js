// Lincy — motion engine. Owned by the integrator.
// reveal(root)        → [data-reveal="up|fade|scale|blur|mask"], [data-stagger] parents, [data-delay=ms], .split (from splitWords)
// splitWords(el, txt) → word-by-word mask reveal (re-callable on language change)
// progress(el, cb, {mode:'pin'|'view'}) → p∈[0,1], also writes --p on el. 'pin' = sticky section (top hits top → bottom hits bottom)
// parallax(root)      → [data-speed="0.15"] writes --py (applied through the CSS `translate` property in base.css)
// magnetic(el, k)     → pointer attraction (fine pointers only)
// countUp(el, to)     → animated number when visible
// inView(el, cb, {once, margin}) · ticker(fn) shared rAF loop · reduced() · lerp · clamp · scrollToId(id)
const mq = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => mq.matches;
export const finePointer = () => matchMedia('(hover: hover) and (pointer: fine)').matches;
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

/* ---------- shared rAF ticker ---------- */
const subs = new Set();
let running = false;
function loop(t) {
  for (const fn of subs) fn(t);
  if (subs.size) requestAnimationFrame(loop); else running = false;
}
export function ticker(fn) {
  subs.add(fn);
  if (!running) { running = true; requestAnimationFrame(loop); }
  return () => subs.delete(fn);
}

/* ---------- reveal ---------- */
let io;
function revealObserver() {
  if (io) return io;
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });
  return io;
}

export function reveal(root = document) {
  const scope = root instanceof Element || root instanceof Document ? root : document;
  for (const p of scope.querySelectorAll('[data-stagger]')) {
    let i = 0;
    for (const c of p.children) if (c.hasAttribute('data-reveal') || c.classList.contains('split')) c.style.setProperty('--i', i++);
  }
  const els = [...scope.querySelectorAll('[data-reveal], .split')];
  if (scope instanceof Element && scope.matches('[data-reveal], .split')) els.unshift(scope);
  for (const el of els) {
    if (el.classList.contains('is-in')) continue;
    if (el.dataset.delay) el.style.setProperty('--d', `${el.dataset.delay}ms`);
    if (reduced()) { el.classList.add('is-in'); continue; }
    revealObserver().observe(el);
  }
}

/* ---------- word splitting ---------- */
export function splitWords(el, text = el.textContent) {
  const wasIn = el.classList.contains('is-in');
  el.textContent = '';
  el.classList.add('split');
  const sr = document.createElement('span');
  sr.className = 'sr-only';
  sr.textContent = text;
  el.append(sr);
  let i = 0;
  for (const part of text.split(/(\s+)/)) {
    if (!part) continue;
    if (/^\s+$/.test(part)) { el.append(document.createTextNode(' ')); continue; }
    const outer = document.createElement('span');
    outer.className = 'w';
    outer.setAttribute('aria-hidden', 'true');
    const inner = document.createElement('span');
    inner.textContent = part;
    inner.style.setProperty('--i', i++);
    outer.append(inner);
    el.append(outer);
  }
  if (wasIn) el.classList.add('is-in');
  return el;
}

/* ---------- scroll progress ---------- */
export function progress(el, cb, { mode = 'pin', margin = '25%' } = {}) {
  let last = -1;
  let stop = null;
  const compute = () => {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight;
    let p = mode === 'pin' ? -r.top / Math.max(1, r.height - vh) : (vh - r.top) / (r.height + vh);
    p = clamp(p);
    if (Math.abs(p - last) > 0.0004) {
      last = p;
      el.style.setProperty('--p', p.toFixed(4));
      if (cb) cb(p);
    }
  };
  const obs = new IntersectionObserver((es) => {
    const e = es.at(-1); // several changes can arrive in one batch
    if (e.isIntersecting && !stop) stop = ticker(compute);
    else if (!e.isIntersecting && stop) { stop(); stop = null; compute(); }
  }, { rootMargin: `${margin} 0px ${margin} 0px` });
  obs.observe(el);
  compute();
  return () => { obs.disconnect(); if (stop) stop(); };
}

/* ---------- parallax ---------- */
export function parallax(root = document) {
  if (reduced()) return;
  for (const el of root.querySelectorAll('[data-speed]')) {
    if (el.dataset.parallaxBound) continue;
    el.dataset.parallaxBound = '1';
    const speed = parseFloat(el.dataset.speed) || 0;
    progress(el, () => {
      const r = el.getBoundingClientRect();
      const off = r.top + r.height / 2 - window.innerHeight / 2;
      el.style.setProperty('--py', `${(-off * speed).toFixed(1)}px`);
    }, { mode: 'view' });
  }
}

/* ---------- magnetic ---------- */
export function magnetic(el, strength = 0.28) {
  if (reduced() || !finePointer()) return () => {};
  el.classList.add('is-magnetic');
  const move = (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) * strength;
    const y = (e.clientY - (r.top + r.height / 2)) * strength;
    el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  };
  const leave = () => { el.style.translate = '0px 0px'; };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
}

/* ---------- in view ---------- */
export function inView(el, cb, { once = true, margin = '0px 0px -15% 0px', threshold = 0.01 } = {}) {
  const obs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      cb(e.isIntersecting, e);
      if (e.isIntersecting && once) obs.disconnect();
    }
  }, { rootMargin: margin, threshold });
  obs.observe(el);
  return () => obs.disconnect();
}

/* ---------- count up ---------- */
export function countUp(el, to, { duration = 1600, decimals = 0, format = (n) => n.toFixed(decimals) } = {}) {
  if (reduced()) { el.textContent = format(to); return; }
  el.textContent = format(0);
  inView(el, (vis) => {
    if (!vis) return;
    const t0 = performance.now();
    const stop = ticker((t) => {
      const k = clamp((t - t0) / duration);
      el.textContent = format(to * easeOutExpo(k));
      if (k >= 1) stop();
    });
  });
}

/* ---------- navigation ---------- */
export function scrollToId(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
}
