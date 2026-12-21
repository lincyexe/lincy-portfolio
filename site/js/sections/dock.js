// Floating macOS Dock navigation — v4 monochrome edition.
// Sections scroll via #id; Terminal and CV open floating macOS windows via window:open.
import { h } from '../core/dom.js';
import { bindAttr } from '../core/i18n.js';
import { ticker, lerp, clamp, reduced, finePointer, scrollToId } from '../core/motion.js';

const ITEMS = [
  { id: 'projet',   icon: 'finder',   label: { fr: 'Projet',   en: 'Project' } },
  { id: 'photos',   icon: 'photos',   label: { fr: 'Photos',   en: 'Photos' },   action: 'window' },
  { id: 'parcours', icon: 'notes',    label: { fr: 'Parcours', en: 'Background' } },
  { id: 'terminal', icon: 'terminal', label: { fr: 'Terminal', en: 'Terminal' }, action: 'window' },
  { id: 'cv',       icon: 'preview',  label: { fr: 'CV',       en: 'Résumé' },   action: 'window' },
  { id: 'contact',  icon: 'mail',     label: { fr: 'Contact',  en: 'Contact' },  sepBefore: true },
];

const DESKTOP_BP = 900;
const MAX_SCALE = 1.48;
const FALLOFF_RADIUS = 138;
const MAX_LIFT = 3.5;

export function init(root) {
  if (!root) return;
  bindAttr(root, 'aria-label', { fr: 'Navigation principale', en: 'Main navigation' });

  const entries = [];
  let sepEl = null;
  let sepIndex = -1;

  const tray = h('div.dock__tray');

  ITEMS.forEach((item, idx) => {
    if (item.sepBefore) {
      sepIndex = idx;
      sepEl = h('span.dock__sep', { 'aria-hidden': 'true' });
      tray.append(sepEl);
    }

    const tip = h('span.dock__tip', { 'aria-hidden': 'true', text: item.label });
    const img = h('img.dock__icon', {
      src: `assets/icons/${item.icon}.png`,
      alt: '',
      width: 256,
      height: 256,
      decoding: 'async',
      draggable: 'false',
    });
    const wrap = h('span.dock__icon-wrap', {}, img);
    const dot = h('span.dock__dot', { 'aria-hidden': 'true' });

    const el = item.action === 'window'
      ? h('button.dock__item', {
        type: 'button',
        'aria-pressed': 'false',
        dataset: { id: item.id, action: 'window' },
        'i18n:aria-label': item.label,
      }, tip, wrap, dot)
      : h('a.dock__item', {
        href: `#${item.id}`,
        dataset: { id: item.id },
        'i18n:aria-label': item.label,
      }, tip, wrap, dot);

    const entry = {
      id: item.id,
      action: item.action || 'scroll',
      el,
      cur: 1,
      target: 1,
      bounceTimer: 0,
    };

    el.addEventListener('click', (e) => {
      if (entry.action === 'scroll') {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
      }
      activateItem(entry);
    });

    entries.push(entry);
    tray.append(el);
  });

  root.replaceChildren(tray);

  /* ---------- Click bounce + scroll / window open ---------- */
  function performAction(entry) {
    if (entry.action === 'window') {
      window.dispatchEvent(new CustomEvent('window:open', { detail: { id: entry.id } }));
    } else {
      scrollToId(entry.id);
    }
  }

  function activateItem(entry) {
    if (reduced()) {
      performAction(entry);
      return;
    }

    clearTimeout(entry.bounceTimer);
    entry.el.classList.remove('is-bouncing');
    void entry.el.offsetWidth;
    entry.el.classList.add('is-bouncing');
    entry.bounceTimer = window.setTimeout(() => {
      entry.el.classList.remove('is-bouncing');
    }, 560);

    if (entry.action === 'window') {
      performAction(entry);
    } else {
      window.setTimeout(() => performAction(entry), 75);
    }
  }

  /* ---------- Active section indicator ---------- */
  function setActive(id) {
    const showDot = Boolean(id) && id !== 'intro';
    for (const entry of entries) {
      if (entry.action === 'window') continue;
      const isCurrent = showDot && entry.id === id;
      entry.el.classList.toggle('is-active', isCurrent);
      if (isCurrent) entry.el.setAttribute('aria-current', 'true');
      else entry.el.removeAttribute('aria-current');
    }
  }

  window.addEventListener('section:active', (e) => setActive(e.detail?.id));
  if (document.documentElement.dataset.section) {
    setActive(document.documentElement.dataset.section);
  }

  /* ---------- Floating window state indicator ---------- */
  window.addEventListener('window:state', (e) => {
    const { id, open, minimized, focused } = e.detail || {};
    const entry = entries.find((item) => item.action === 'window' && item.id === id);
    if (!entry) return;
    const isOpen = Boolean(open) && !minimized;
    const isMin = Boolean(open) && Boolean(minimized);
    entry.el.classList.toggle('is-open', isOpen);
    entry.el.classList.toggle('is-minimized', isMin);
    entry.el.classList.toggle('is-focused', isOpen && Boolean(focused));
    entry.el.setAttribute('aria-pressed', isOpen ? 'true' : 'false');
  });

  /* ---------- Magnification engine (desktop fine pointers >= 900px) ---------- */
  const canMagnify = () => !reduced() && finePointer() && window.innerWidth >= DESKTOP_BP;

  let restOffsets = [];
  let dockCenterX = window.innerWidth / 2;
  let pointerActive = false;
  let pointerX = 0;
  let hoveredEntry = null;
  let stopTick = null;
  let lastFrame = 0;

  function setHovered(next) {
    if (hoveredEntry === next) return;
    if (hoveredEntry) hoveredEntry.el.classList.remove('is-hovered');
    hoveredEntry = next;
    if (hoveredEntry) hoveredEntry.el.classList.add('is-hovered');
  }

  function updateHoveredFromPointer(clientX) {
    if (!pointerActive || !canMagnify()) {
      setHovered(null);
      return;
    }
    let best = null;
    let bestDist = Infinity;
    for (const entry of entries) {
      const r = entry.el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const dist = Math.abs(clientX - cx);
      if (dist < bestDist && dist <= r.width * 0.65) {
        bestDist = dist;
        best = entry;
      }
    }
    setHovered(best);
  }

  function measureRestGeometry() {
    const rootCs = getComputedStyle(root);
    const trayCs = getComputedStyle(tray);
    const base = parseFloat(rootCs.getPropertyValue('--dock-base')) || 46;
    const gap = parseFloat(trayCs.columnGap || trayCs.gap) || 4;
    let sepSpan = 0;
    if (sepEl) {
      const sepCs = getComputedStyle(sepEl);
      sepSpan = sepEl.offsetWidth
        + (parseFloat(sepCs.marginLeft) || 0)
        + (parseFloat(sepCs.marginRight) || 0);
    }

    let x = 0;
    const centers = [];
    for (let i = 0; i < entries.length; i++) {
      if (i === sepIndex) x += sepSpan + gap;
      centers.push(x + base / 2);
      x += base + (i < entries.length - 1 ? gap : 0);
    }
    const half = x / 2;
    restOffsets = centers.map((c) => c - half);

    const rect = tray.getBoundingClientRect();
    dockCenterX = rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth / 2;
  }

  function applyScales() {
    for (const entry of entries) {
      const s = entry.cur;
      const lift = -((s - 1) / (MAX_SCALE - 1)) * MAX_LIFT;
      entry.el.style.setProperty('--s', s.toFixed(4));
      entry.el.style.setProperty('--lift', `${lift.toFixed(2)}px`);
    }
  }

  function resetScalesImmediate() {
    pointerActive = false;
    setHovered(null);
    if (stopTick) { stopTick(); stopTick = null; }
    for (const entry of entries) {
      entry.cur = 1;
      entry.target = 1;
      entry.el.style.setProperty('--s', '1');
      entry.el.style.setProperty('--lift', '0px');
    }
  }

  function computeTargets() {
    if (!pointerActive || !canMagnify() || !restOffsets.length) {
      for (const entry of entries) entry.target = 1;
      return;
    }
    const relX = pointerX - dockCenterX;
    for (let i = 0; i < entries.length; i++) {
      const dist = Math.abs(relX - restOffsets[i]);
      if (dist < FALLOFF_RADIUS) {
        const wave = 0.5 * (1 + Math.cos((Math.PI * dist) / FALLOFF_RADIUS));
        entries[i].target = 1 + (MAX_SCALE - 1) * wave;
      } else {
        entries[i].target = 1;
      }
    }
  }

  function startLoop() {
    if (stopTick) return;
    lastFrame = performance.now();
    stopTick = ticker((now) => {
      const dt = clamp((now - lastFrame) / 1000, 0.001, 0.05);
      lastFrame = now;

      computeTargets();

      const speed = pointerActive ? 17 : 12;
      const alpha = 1 - Math.exp(-speed * dt);
      let settled = true;

      for (const entry of entries) {
        const next = lerp(entry.cur, entry.target, alpha);
        if (Math.abs(next - entry.target) > 0.0008) {
          entry.cur = next;
          settled = false;
        } else {
          entry.cur = entry.target;
        }
      }

      applyScales();
      if (pointerActive) updateHoveredFromPointer(pointerX);

      if (settled && !pointerActive) {
        stopTick();
        stopTick = null;
      }
    });
  }

  tray.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch' || !canMagnify()) return;
    measureRestGeometry();
    pointerActive = true;
    pointerX = e.clientX;
    updateHoveredFromPointer(pointerX);
    startLoop();
  });

  tray.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !canMagnify()) return;
    if (!restOffsets.length) measureRestGeometry();
    pointerActive = true;
    pointerX = e.clientX;
    updateHoveredFromPointer(pointerX);
    startLoop();
  });

  function releasePointer() {
    setHovered(null);
    if (!pointerActive) return;
    pointerActive = false;
    startLoop();
  }

  tray.addEventListener('pointerleave', releasePointer);
  window.addEventListener('blur', releasePointer);

  /* ---------- Visibility: hidden while the hero is in view ---------- */
  const intro = document.getElementById('intro');
  let heroHidden = false;
  let scrollRaf = false;
  const openIds = new Set();

  // Hidden until ~35% of #intro has scrolled past. The hidden dock stays in
  // the tab order on purpose: focusing it reveals it. Open windows bring it in.
  function updateHero() {
    let hidden = false;
    if (intro && openIds.size === 0 && !root.matches(':focus-within')) {
      hidden = window.scrollY < intro.offsetHeight * 0.35;
    }
    if (hidden === heroHidden) return;
    heroHidden = hidden;
    root.classList.toggle('is-hero-hidden', hidden);
  }

  const queueUpdate = () => {
    if (scrollRaf) return;
    scrollRaf = true;
    requestAnimationFrame(() => { scrollRaf = false; updateHero(); });
  };

  window.addEventListener('scroll', queueUpdate, { passive: true });
  window.addEventListener('resize', queueUpdate, { passive: true });
  root.addEventListener('focusin', () => {
    if (!heroHidden) return;
    heroHidden = false;
    root.classList.remove('is-hero-hidden');
  });
  root.addEventListener('focusout', (e) => {
    if (!root.contains(e.relatedTarget)) window.setTimeout(updateHero, 0);
  });
  window.addEventListener('window:state', (e) => {
    const { id, open } = e.detail || {};
    if (!id) return;
    if (open) openIds.add(id); else openIds.delete(id);
    updateHero();
  });

  updateHero();

  /* ---------- Media-query & resize reactivity ---------- */
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');

  function handleEnvironmentChange() {
    if (!canMagnify()) {
      resetScalesImmediate();
    } else {
      measureRestGeometry();
    }
  }

  window.addEventListener('resize', handleEnvironmentChange, { passive: true });
  mqReduce.addEventListener?.('change', handleEnvironmentChange);
  mqFine.addEventListener?.('change', handleEnvironmentChange);

  // Visible immediately at load — measure geometry right away and after first frame
  measureRestGeometry();
  requestAnimationFrame(measureRestGeometry);
}
