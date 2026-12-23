// Lincy — 01 / Projet: PharmaLincy showcase (macOS browser window + facts). Owned by the PROJET agent.
// Usage: import { init } from './sections/project.js'; init(document.getElementById('project-root'));
// Builds the whole module inside `root`. Children carry data-reveal → call reveal(document) afterwards.
import { h } from '../core/dom.js';
import { tr, onLang } from '../core/i18n.js';
import { reduced, finePointer, progress } from '../core/motion.js';
import { PROJECT } from '../content.js';
import { stage } from '../gl/stage.js';

const AUTO_MS = 5200;
const pad = (n) => String(n).padStart(2, '0');
const fill = (tpl, vars) => tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

export function init(root) {
  if (!root || root.dataset.projectReady) return;
  root.dataset.projectReady = '1';

  const shots = PROJECT.shots;
  const total = shots.length;
  let index = 0;

  /* ---------- window: chrome bar + screenshots ---------- */
  const frames = shots.map((s, i) => h('div.pl-shot', { 'aria-hidden': i === 0 ? null : 'true', class: i === 0 ? 'is-active' : null },
    h('picture', {},
      h('source', { type: 'image/avif', srcset: s.avif, sizes: '(max-width: 1039px) min(92vw, 640px), 520px' }),
      h('source', { type: 'image/webp', srcset: s.webp, sizes: '(max-width: 1039px) min(92vw, 640px), 520px' }),
      h('img', {
        src: s.jpg, width: 1280, height: 800, decoding: 'async',
        loading: i === 0 ? null : 'lazy',
        'i18n:alt': s.alt,
      }),
    ),
  ));

  const stage = h('div.pl-stage', {}, frames);
  const viewport = h('div.pl-viewport', {}, stage);

  const win = h('figure.pl-win', {},
    h('div.pl-win__bar', { 'aria-hidden': 'true' },
      h('span.pl-win__dots', {}, h('i'), h('i'), h('i')),
      h('span.pl-win__title.mono', { text: PROJECT.windowTitle }),
    ),
    viewport,
  );

  /* ---------- tabs + caption + pause ---------- */
  const tabs = shots.map((s, i) => h('button.pl-tab.mono', {
    type: 'button',
    'aria-pressed': i === 0 ? 'true' : 'false',
    class: i === 0 ? 'is-active' : null,
    dataset: { i: String(i) },
  },
    h('span.pl-tab__n', { 'aria-hidden': 'true' }, pad(i + 1)),
    h('span.pl-tab__bar', { 'aria-hidden': 'true' }),
  ));
  const labelTabs = () => tabs.forEach((t, i) => t.setAttribute('aria-label',
    fill(tr(PROJECT.shotAria), { n: i + 1, total, caption: tr(shots[i].caption) })));
  labelTabs();

  const caption = h('p.pl-caption', { 'aria-hidden': 'true' });
  let vial = null;
  const setCaption = () => { caption.textContent = tr(vial && index === 0 ? PROJECT.vialCaption : shots[index].caption); };
  setCaption();

  const pauseBtn = h('button.pl-pause', { type: 'button' }, h('span.pl-pause__icon', { 'aria-hidden': 'true' }));
  const tabGroup = h('div.pl-tabs', { role: 'group', 'i18n:aria-label': PROJECT.shotsLabel }, tabs);
  const controls = h('div.pl-controls', { 'data-reveal': 'fade', 'data-delay': '120' }, tabGroup, caption, pauseBtn);

  const rig = h('div.pl-rig', {}, win);
  const media = h('div.pl-media', {}, h('div.pl-space', { 'data-reveal': 'tilt' }, rig), controls);

  /* ---------- text ---------- */
  const segs = h('span.pl-meter', { 'aria-hidden': 'true' },
    Array.from({ length: PROJECT.stageTotal }, (_, i) => h('i', { class: i < PROJECT.stageStep ? 'is-on' : null })));

  const facts = h('dl.pl-facts', {}, PROJECT.details.map((d, i) =>
    h('div.pl-fact', { class: i === PROJECT.details.length - 1 ? 'pl-fact--rule' : null },
      h('dt.label', { text: d.k }),
      h('dd', { text: d.v }),
    )));

  const text = h('div.pl-text', { 'data-stagger': '' },
    h('h3.pl-title#pl-title', { 'data-reveal': 'up' }, PROJECT.title),
    h('p.pl-stage-meta', { 'data-reveal': 'up' }, segs, h('span.label', { text: PROJECT.stage })),
    h('p.pl-summary', { 'data-reveal': 'up', text: PROJECT.summary }),
    h('p.pl-stack.mono', { 'data-reveal': 'up' },
      h('span.sr-only', { text: { fr: `${PROJECT.stackLabel.fr} : `, en: `${PROJECT.stackLabel.en}: ` } }),
      PROJECT.stackShort),
    h('div', { 'data-reveal': 'up' },
      h('a.pl-link', { href: PROJECT.href, target: '_blank', rel: 'noopener', text: PROJECT.open }),
      facts),
    h('p.pl-disclaimer', { 'data-reveal': 'up', text: PROJECT.disclaimer }),
  );

  const mod = h('article.pl', { 'aria-labelledby': 'pl-title' }, media, text);
  root.replaceChildren(mod);

  /* ---------- live 3D vial, standing in front of the window (first shot only) ---------- */
  const mountVial = async () => {
    try {
      const { createVial } = await import('./vial.js');
      vial = createVial({ host: mod });
    } catch (err) { console.warn('[vial] keeping the screenshot', err); }
    if (!vial) return;
    rig.append(vial.el);
    mod.classList.add('has-vial');
    vial.setActive(index === 0);
    setCaption();
    window.dispatchEvent(new Event('vial:ready'));
  };
  if (!reduced()) {
    // Right after the hero when it runs in WebGL (the particles need their target), else when it gets close
    let mounted = false;
    const once = () => { if (!mounted) { mounted = true; near.disconnect(); mountVial(); } };
    const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) once(); }, { rootMargin: '300px 0px' });
    near.observe(win);
    if (stage.hero) once(); else window.addEventListener('hero:ready', once, { once: true });
  }

  /* ---------- state ---------- */
  const go = (next) => {
    next = ((next % total) + total) % total;
    if (next === index) return;
    const dir = next > index ? 1 : -1;
    frames.forEach((f, i) => { if (i !== index) f.classList.toggle('is-before', dir < 0 && i === next); });
    void frames[next].offsetWidth; // start the incoming shot from the right side of the turn
    frames[index].classList.toggle('is-before', dir > 0);
    frames[index].classList.remove('is-active');
    frames[index].setAttribute('aria-hidden', 'true');
    tabs[index].classList.remove('is-active');
    tabs[index].setAttribute('aria-pressed', 'false');
    index = next;
    frames[index].classList.remove('is-before');
    frames[index].classList.add('is-active');
    vial?.setActive(index === 0);
    frames[index].removeAttribute('aria-hidden');
    tabs[index].classList.add('is-active');
    tabs[index].setAttribute('aria-pressed', 'true');
    setCaption();
  };

  // Autoplay: the active tab's bar fills via a CSS animation; `animationend` advances.
  let userPaused = false;
  let hovering = false;
  let focused = false;
  let visible = false;
  const canAuto = () => !reduced();
  const sync = () => {
    const auto = canAuto() && !userPaused;
    mod.classList.toggle('is-auto', auto);
    mod.classList.toggle('is-held', auto && (hovering || focused || !visible || document.hidden));
    pauseBtn.hidden = !canAuto();
    pauseBtn.classList.toggle('is-paused', userPaused);
    pauseBtn.setAttribute('aria-label', tr(userPaused ? PROJECT.autoPlay : PROJECT.autoPause));
  };

  tabs.forEach((t) => t.addEventListener('animationend', (e) => {
    if (e.target.classList.contains('pl-tab__bar') && t.classList.contains('is-active') && mod.classList.contains('is-auto')) go(index + 1);
  }));

  tabs.forEach((t, i) => t.addEventListener('click', () => {
    userPaused = true; // explicit choice stops the slideshow
    go(i);
    sync();
  }));
  tabGroup.addEventListener('keydown', (e) => {
    const k = e.key;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) return;
    e.preventDefault();
    const at = tabs.indexOf(document.activeElement);
    const from = at < 0 ? index : at;
    const to = k === 'Home' ? 0 : k === 'End' ? total - 1 : from + (k === 'ArrowRight' ? 1 : -1);
    const target = tabs[((to % total) + total) % total];
    target.focus();
    target.click();
  });

  pauseBtn.addEventListener('click', () => { userPaused = !userPaused; sync(); });

  mod.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hovering = true; sync(); } });
  mod.addEventListener('pointerleave', () => { hovering = false; sync(); });
  mod.addEventListener('focusin', () => { focused = true; sync(); });
  mod.addEventListener('focusout', (e) => { if (!mod.contains(e.relatedTarget)) { focused = false; sync(); } });
  document.addEventListener('visibilitychange', sync);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', sync);

  // Touch: a tap brings the colour in (no hover on coarse pointers); leaving the viewport resets it.
  mod.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') mod.classList.add('is-touched'); });

  new IntersectionObserver((es) => {
    visible = es.at(-1).isIntersecting;
    if (!visible) mod.classList.remove('is-touched');
    sync();
  }, { threshold: 0.25 }).observe(win);

  /* ---------- the window lives in perspective: scroll and pointer tilt it ---------- */
  if (!reduced()) {
    progress(win, (p) => rig.style.setProperty('--sx', `${((0.5 - p) * 16).toFixed(2)}deg`), { mode: 'view' });
    if (finePointer()) {
      mod.addEventListener('pointermove', (e) => {
        const r = win.getBoundingClientRect();
        const x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
        const y = Math.max(-1, Math.min(1, (e.clientY - r.top) / r.height * 2 - 1));
        rig.style.setProperty('--ry', `${(x * 5).toFixed(2)}deg`);
        rig.style.setProperty('--rx', `${(-y * 3.5).toFixed(2)}deg`);
      });
      mod.addEventListener('pointerleave', () => {
        rig.style.setProperty('--ry', '0deg');
        rig.style.setProperty('--rx', '0deg');
      });
    }
  }

  onLang(() => { labelTabs(); setCaption(); sync(); });
  sync();
  return mod;
}
