// Floating macOS-style window manager (Terminal & Preview/CV).
// Strict CSP: positions and sizes updated solely via el.style.setProperty().
import { h } from '../core/dom.js';
import { getLang, onLang, tr, bindAttr } from '../core/i18n.js';
import { clamp, reduced, ticker } from '../core/motion.js';

const MOBILE_BP = 768;
const MIN_MARGIN_X = 8;
const MIN_MARGIN_TOP = 8;
const MIN_MARGIN_BOTTOM = 12;
// Must match the CSS durations in windows.css
const ENTER_MS = 520;
const MINIMIZE_MS = 380;
const CLOSE_MS = 260;
const MAX_TILT = 7; // degrees, while dragging

const APPS = {
  terminal: {
    id: 'terminal',
    loader: () => import('./terminal.js'),
    defaultTitle: { fr: 'lincy — zsh — 80×24', en: 'lincy — zsh — 80×24' },
    ariaLabel: { fr: 'Fenêtre Terminal', en: 'Terminal window' },
    size(vw, vh) {
      return {
        w: Math.round(Math.min(640, vw * 0.92)),
        h: Math.round(Math.min(440, vh * 0.72)),
      };
    },
    position(vw, vh, w, h, topMin) {
      // Shift left so Terminal and CV sit harmoniously side-by-side on wide screens
      const offset = Math.min(vw * 0.23, 332);
      const rawX = (vw - w) / 2 - offset;
      const availBottom = Math.max(topMin + h, vh - 88);
      const rawY = topMin + (availBottom - topMin - h) * 0.34;
      return clampPos(rawX, rawY, w, h, vw, vh, topMin);
    },
  },
  photos: {
    id: 'photos',
    loader: () => import('./photos.js'),
    defaultTitle: { fr: 'Photos', en: 'Photos' },
    ariaLabel: { fr: 'Fenêtre Photos', en: 'Photos window' },
    size(vw, vh) {
      return {
        w: Math.round(Math.min(880, vw * 0.92)),
        h: Math.round(Math.min(492, vh * 0.78)),
      };
    },
    position(vw, vh, w, h, topMin) {
      const availBottom = Math.max(topMin + h, vh - 96);
      const rawY = topMin + (availBottom - topMin - h) * 0.42;
      return clampPos((vw - w) / 2, rawY, w, h, vw, vh, topMin);
    },
  },
  cv: {
    id: 'cv',
    loader: () => import('./cv.js'),
    defaultTitle: { fr: 'CV-Lincy-FR.pdf — Aperçu', en: 'CV-Lincy-EN.pdf — Preview' },
    ariaLabel: { fr: 'Fenêtre Aperçu du CV', en: 'Résumé Preview window' },
    size(vw, vh) {
      return {
        w: Math.round(Math.min(640, vw * 0.9)),
        h: Math.round(Math.min(740, vh * 0.84)),
      };
    },
    position(vw, vh, w, h, topMin) {
      // Shift right to pair cleanly with Terminal
      const offset = Math.min(vw * 0.23, 332);
      const rawX = (vw - w) / 2 + offset;
      const availBottom = Math.max(topMin + h, vh - 84);
      const rawY = topMin + (availBottom - topMin - h) * 0.5;
      return clampPos(rawX, rawY, w, h, vw, vh, topMin);
    },
  },
};

function isMobile() {
  return window.innerWidth < MOBILE_BP;
}

function getHeaderHeight() {
  const header = document.getElementById('site-header');
  if (header && header.offsetHeight > 0) return header.offsetHeight;
  const raw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'));
  return Number.isFinite(raw) && raw > 0 ? raw : 52;
}

function clampPos(x, y, w, h, vw, vh, topMin) {
  const maxX = Math.max(MIN_MARGIN_X, vw - w - MIN_MARGIN_X);
  const fullFitMaxY = vh - h - MIN_MARGIN_BOTTOM;
  const maxY = fullFitMaxY >= topMin ? fullFitMaxY : Math.max(topMin, vh - 46);
  return {
    x: Math.round(clamp(x, MIN_MARGIN_X, maxX)),
    y: Math.round(clamp(y, topMin, maxY)),
  };
}

// Leans the window with the drag velocity; a spring brings it back flat.
function createTilt(st) {
  let stop = null;
  let px = 0;
  let py = 0;
  let last = 0;
  const x = { a: 0, v: 0 };
  const y = { a: 0, v: 0 };

  function reset() {
    stop?.();
    stop = null;
    x.a = x.v = y.a = y.v = 0;
    st.el.classList.remove('is-tilting');
    st.el.style.removeProperty('--tilt-x');
    st.el.style.removeProperty('--tilt-y');
    st.el.style.removeProperty('transform-origin');
  }

  function spring(axis, target, n) {
    axis.v += ((target - axis.a) * 0.12 - axis.v * 0.3) * n;
    axis.a += axis.v * n;
  }

  function step(t) {
    const dt = last ? clamp(t - last, 8, 32) : 16;
    last = t;
    const dragging = st.el.classList.contains('is-dragging');
    const angle = (delta) => (dragging ? clamp((delta / dt) * 5, -MAX_TILT, MAX_TILT) : 0);
    spring(x, -angle(st.rect.y - py), dt / 16);
    spring(y, angle(st.rect.x - px), dt / 16);
    px = st.rect.x;
    py = st.rect.y;
    if (!dragging && [x.a, x.v, y.a, y.v].every((n) => Math.abs(n) < 0.04)) {
      reset();
      return;
    }
    st.el.style.setProperty('--tilt-x', `${clamp(x.a, -MAX_TILT, MAX_TILT).toFixed(2)}deg`);
    st.el.style.setProperty('--tilt-y', `${clamp(y.a, -MAX_TILT, MAX_TILT).toFixed(2)}deg`);
  }

  // Pivot on the grabbed point so it stays glued to the pointer
  function start(originX, originY) {
    if (reduced()) return;
    st.el.style.setProperty('transform-origin', `${Math.round(originX)}px ${Math.round(originY)}px`);
    st.el.classList.add('is-tilting');
    px = st.rect.x;
    py = st.rect.y;
    last = 0;
    if (!stop) stop = ticker(step);
  }

  return { start, reset };
}

function isPhotoViewerOpen() {
  if (document.body.classList.contains('pv-open')) return true;
  return Boolean(document.querySelector('[role="dialog"].pv:not([hidden])'));
}

export async function init(container = document.body) {
  if (document.querySelector('.win-layer')) return;

  const layer = h('div.win-layer', { dataset: { component: 'windows' } });
  const scrim = h('div.win-scrim', { 'aria-hidden': 'true' });
  layer.append(scrim);
  container.append(layer);

  const states = new Map();
  let topZ = 1;
  let focusedId = null;

  function emitState(st) {
    window.dispatchEvent(new CustomEvent('window:state', {
      detail: {
        id: st.id,
        open: st.open,
        minimized: st.minimized,
        focused: st.open && !st.minimized && focusedId === st.id,
      },
    }));
  }

  function emitAllStates() {
    for (const st of states.values()) emitState(st);
  }

  function syncMobileLayer() {
    const mobile = isMobile();
    const visibleOnMobile = mobile && [...states.values()].some((st) => st.open && !st.minimized);
    document.body.classList.toggle('win-mobile-open', visibleOnMobile);
    layer.classList.toggle('has-mobile-win', visibleOnMobile);
    for (const st of states.values()) {
      if (!st.el) continue;
      st.el.setAttribute('aria-modal', mobile && st.open && !st.minimized && focusedId === st.id ? 'true' : 'false');
    }
  }

  function applyRect(st, rect = st.rect) {
    st.el.style.setProperty('--win-x', `${Math.round(rect.x)}px`);
    st.el.style.setProperty('--win-y', `${Math.round(rect.y)}px`);
    st.el.style.setProperty('--win-w', `${Math.round(rect.w)}px`);
    st.el.style.setProperty('--win-h', `${Math.round(rect.h)}px`);
  }

  function computeMaximizedRect() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
    const bottomGap = 86;
    return {
      x: 16,
      y: topMin,
      w: Math.max(320, vw - 32),
      h: Math.max(260, vh - topMin - bottomGap),
    };
  }

  function setDockOrigin(st) {
    const dockEl = document.querySelector(`.dock__item[data-id="${st.id}"]`);
    if (!dockEl) {
      st.el.style.setProperty('--win-mx', '0px');
      st.el.style.setProperty('--win-my', '120px');
      return;
    }
    const dRect = dockEl.getBoundingClientRect();
    const r = st.maximized ? computeMaximizedRect() : st.rect;
    const cx = r.x + r.w / 2;
    const cy = r.y + r.h / 2;
    const dx = (dRect.left + dRect.width / 2) - cx;
    const dy = (dRect.top + dRect.height / 2) - cy;
    st.el.style.setProperty('--win-mx', `${Math.round(dx)}px`);
    st.el.style.setProperty('--win-my', `${Math.round(dy)}px`);
  }

  function syncMaxLabel(st) {
    if (!st.maxBtn) return;
    st.maxBtn.setAttribute('aria-label', tr(st.maximized
      ? { fr: 'Taille normale', en: 'Restore size' }
      : { fr: 'Agrandir la fenêtre', en: 'Expand window' }));
  }

  function raiseFocus(id) {
    const st = states.get(id);
    if (!st || !st.open || st.minimized) return;
    focusedId = id;
    topZ += 1;
    st.el.style.setProperty('--win-z', String(topZ));
    for (const other of states.values()) {
      other.el?.classList.toggle('is-focused', other.id === id && other.open && !other.minimized);
    }
    syncMobileLayer();
    emitAllStates();
  }

  function clearFocusToNext(closedId) {
    if (focusedId !== closedId) {
      emitAllStates();
      return;
    }
    let next = null;
    let bestZ = -1;
    for (const st of states.values()) {
      if (st.id === closedId || !st.open || st.minimized) continue;
      const z = parseInt(st.el.style.getPropertyValue('--win-z'), 10) || 0;
      if (z > bestZ) { bestZ = z; next = st; }
    }
    if (next) {
      raiseFocus(next.id);
    } else {
      focusedId = null;
      for (const other of states.values()) other.el?.classList.remove('is-focused');
      syncMobileLayer();
      emitAllStates();
    }
  }

  function toggleMaximize(st) {
    if (isMobile() || !st.open || st.minimized) return;
    st.tilt.reset();
    if (st.maximized) {
      st.maximized = false;
      st.el.classList.remove('is-maximized');
      if (st.restoreRect) {
        const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
        const clamped = clampPos(
          st.restoreRect.x,
          st.restoreRect.y,
          st.restoreRect.w,
          st.restoreRect.h,
          window.innerWidth,
          window.innerHeight,
          topMin,
        );
        st.rect = { ...st.restoreRect, ...clamped };
      }
      applyRect(st, st.rect);
    } else {
      st.restoreRect = { ...st.rect };
      st.maximized = true;
      st.el.classList.add('is-maximized');
      applyRect(st, computeMaximizedRect());
    }
    syncMaxLabel(st);
    raiseFocus(st.id);
  }

  function hideAfterTransition(st, cls, duration, onDone) {
    clearTimeout(st.hideTimer);
    clearTimeout(st.enterTimer);
    st.tilt.reset();
    st.el.classList.remove('is-open', 'is-entering', 'is-focused');
    st.el.classList.add(cls);
    const finish = () => {
      clearTimeout(st.hideTimer);
      st.el.classList.remove(cls);
      st.el.hidden = true;
      onDone?.();
    };
    if (reduced()) {
      finish();
    } else {
      st.hideTimer = window.setTimeout(finish, duration);
    }
  }

  function minimizeWindow(id) {
    const st = states.get(id);
    if (!st || !st.open || st.minimized) return;
    const hadFocus = focusedId === id || st.el.contains(document.activeElement);
    st.minimized = true;
    setDockOrigin(st);
    clearFocusToNext(id);
    syncMobileLayer();
    emitState(st);
    hideAfterTransition(st, 'is-minimizing', MINIMIZE_MS, () => {
      if (hadFocus && !focusedId) restoreOpener(st);
    });
  }

  function closeWindow(id) {
    const st = states.get(id);
    if (!st || !st.open) return;
    const hadFocus = focusedId === id || st.el.contains(document.activeElement);
    const wasMinimized = st.minimized;
    st.open = false;
    st.minimized = false;
    clearFocusToNext(id);
    syncMobileLayer();
    emitState(st);
    if (wasMinimized) {
      clearTimeout(st.hideTimer);
      st.el.classList.remove('is-open', 'is-minimizing', 'is-closing', 'is-focused');
      st.el.hidden = true;
      if (hadFocus && !focusedId) restoreOpener(st);
      return;
    }
    hideAfterTransition(st, 'is-closing', CLOSE_MS, () => {
      if (!hadFocus) return;
      if (st.opener && st.opener.isConnected && !st.opener.closest('[hidden]')) {
        st.opener.focus({ preventScroll: true });
      } else if (focusedId) {
        states.get(focusedId)?.el.focus({ preventScroll: true });
      }
    });
  }

  function restoreOpener(st) {
    if (st.opener && st.opener.isConnected && !st.opener.closest('[hidden]')) {
      st.opener.focus({ preventScroll: true });
    }
  }

  function bindDrag(st) {
    let dragging = false;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    st.bar.addEventListener('pointerdown', (e) => {
      if (isMobile() || e.pointerType === 'touch' || e.button !== 0) return;
      if (e.target.closest('button, a, input, textarea')) return;
      raiseFocus(st.id);
      if (st.maximized) return;
      dragging = true;
      pointerId = e.pointerId;
      startX = e.clientX;
      startY = e.clientY;
      originX = st.rect.x;
      originY = st.rect.y;
      st.el.classList.add('is-dragging');
      st.tilt.start(e.clientX - originX, e.clientY - originY);
      st.bar.setPointerCapture(pointerId);
    });

    st.bar.addEventListener('pointermove', (e) => {
      if (!dragging || e.pointerId !== pointerId) return;
      const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
      const next = clampPos(
        originX + (e.clientX - startX),
        originY + (e.clientY - startY),
        st.rect.w,
        st.rect.h,
        window.innerWidth,
        window.innerHeight,
        topMin,
      );
      st.rect.x = next.x;
      st.rect.y = next.y;
      st.el.style.setProperty('--win-x', `${next.x}px`);
      st.el.style.setProperty('--win-y', `${next.y}px`);
    });

    const endDrag = (e) => {
      if (!dragging || (e && e.pointerId !== pointerId)) return;
      dragging = false;
      st.el.classList.remove('is-dragging');
      try { st.bar.releasePointerCapture(pointerId); } catch { /* already released */ }
      pointerId = null;
    };

    st.bar.addEventListener('pointerup', endDrag);
    st.bar.addEventListener('pointercancel', endDrag);
    st.bar.addEventListener('lostpointercapture', endDrag);

    st.bar.addEventListener('dblclick', (e) => {
      if (isMobile() || e.target.closest('button, a, input, textarea')) return;
      toggleMaximize(st);
    });
  }

  function createShell(spec) {
    const titleId = `win-title-${spec.id}`;
    const titleEl = h(`span.win__title#${titleId}`, {}, tr(spec.defaultTitle));

    const closeBtn = h('button.win__light.win__light--close', {
      type: 'button',
      'i18n:aria-label': { fr: 'Fermer la fenêtre', en: 'Close window' },
      on: { click: () => closeWindow(spec.id) },
    });
    const minBtn = h('button.win__light.win__light--min', {
      type: 'button',
      'i18n:aria-label': { fr: 'Minimiser dans le Dock', en: 'Minimize to Dock' },
      on: { click: () => minimizeWindow(spec.id) },
    });
    const maxBtn = h('button.win__light.win__light--max', {
      type: 'button',
      'aria-label': tr({ fr: 'Agrandir la fenêtre', en: 'Expand window' }),
      on: { click: () => toggleMaximize(states.get(spec.id)) },
    });

    const lights = h('div.win__lights', {}, closeBtn, minBtn, maxBtn);
    const bar = h('header.win__bar', {}, lights, titleEl);
    const body = h('div.win__body');

    const el = h('section.win', {
      hidden: '',
      tabindex: '-1',
      role: 'dialog',
      'aria-modal': 'false',
      'aria-labelledby': titleId,
      dataset: { win: spec.id },
    }, bar, body);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
    const { w, h: winH } = spec.size(vw, vh);
    const { x, y } = spec.position(vw, vh, w, winH, topMin);

    const st = {
      id: spec.id,
      spec,
      el,
      bar,
      body,
      titleEl,
      maxBtn,
      open: false,
      minimized: false,
      maximized: false,
      restoreRect: null,
      rect: { x, y, w, h: winH },
      opener: null,
      api: null,
      mountPromise: null,
      pendingOpts: {},
      hideTimer: 0,
      enterTimer: 0,
      tilt: null,
      hasCustomTitle: false,
    };

    st.tilt = createTilt(st);
    applyRect(st);
    el.addEventListener('pointerdown', () => {
      if (st.open && !st.minimized && focusedId !== st.id) raiseFocus(st.id);
    });
    el.addEventListener('focusin', () => {
      if (st.open && !st.minimized && focusedId !== st.id) raiseFocus(st.id);
    });

    states.set(spec.id, st);
    bindDrag(st);
    layer.append(el);
    return st;
  }

  async function ensureMounted(st, opts) {
    if (st.api) return st.api;
    if (st.mountPromise) return st.mountPromise;

    const ctx = {
      lang: opts?.lang ?? getLang(),
      setTitle: (text) => {
        st.hasCustomTitle = true;
        st.titleEl.textContent = text;
      },
      close: () => closeWindow(st.id),
      minimize: () => minimizeWindow(st.id),
      focus: () => raiseFocus(st.id),
    };

    st.mountPromise = st.spec.loader()
      .then((mod) => mod.mount?.(st.body, ctx) || {})
      .then((api) => {
        st.api = api;
        return api;
      })
      .catch((err) => {
        st.mountPromise = null;
        console.error(`[windows:${st.id}] mount failed`, err);
        return {};
      });

    return st.mountPromise;
  }

  async function openWindow(id, opts = {}) {
    const spec = APPS[id];
    if (!spec) return;

    const st = states.get(id) || createShell(spec);
    const active = document.activeElement;
    if ((!st.open || st.minimized) && active instanceof HTMLElement && !st.el.contains(active)) {
      st.opener = active;
    }

    st.pendingOpts = { ...opts };

    // On mobile, show one foreground window at a time
    if (isMobile()) {
      for (const other of states.values()) {
        if (other.id !== id && other.open && !other.minimized) {
          minimizeWindow(other.id);
        }
      }
    }

    const wasHidden = st.el.hidden || !st.open || st.minimized;
    clearTimeout(st.hideTimer);
    st.el.classList.remove('is-closing', 'is-minimizing');

    // Clamp position in case viewport changed while closed
    if (!st.maximized) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
      const maxFitH = Math.max(260, vh - topMin - MIN_MARGIN_BOTTOM);
      const { w: defW } = spec.size(vw, vh);
      st.rect.w = Math.min(st.rect.w, defW);
      st.rect.h = Math.min(st.rect.h, maxFitH);
      const clamped = clampPos(st.rect.x, st.rect.y, st.rect.w, st.rect.h, vw, vh, topMin);
      st.rect.x = clamped.x;
      st.rect.y = clamped.y;
      applyRect(st);
    } else {
      applyRect(st, computeMaximizedRect());
    }

    const api = await ensureMounted(st, st.pendingOpts);
    const finalOpts = { ...st.pendingOpts };

    st.open = true;
    st.minimized = false;
    st.el.hidden = false;

    if (wasHidden) {
      setDockOrigin(st);
      clearTimeout(st.enterTimer);
      if (!reduced()) {
        void st.el.offsetWidth; // commit the Dock pose before animating out of it
        st.el.classList.add('is-entering');
        st.enterTimer = window.setTimeout(() => st.el.classList.remove('is-entering'), ENTER_MS);
      }
      st.el.classList.add('is-open');
    }

    raiseFocus(id);
    if (typeof api.onOpen === 'function') {
      api.onOpen(finalOpts);
    } else if (wasHidden) {
      st.el.focus({ preventScroll: true });
    }
  }

  /* ---------- Global events ---------- */
  window.addEventListener('window:open', (e) => {
    const id = e.detail?.id;
    if (!id || !APPS[id]) return;
    const opts = e.detail.lang ? { lang: e.detail.lang } : {};
    openWindow(id, opts);
  });

  // Click scrim on mobile closes active sheet
  scrim.addEventListener('click', () => {
    if (isMobile() && focusedId) closeWindow(focusedId);
  });

  // Escape closes topmost window unless photo viewer is open or Terminal input is non-empty
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return;
    if (isPhotoViewerOpen()) return;
    if (!focusedId) return;
    const st = states.get(focusedId);
    if (!st || !st.open || st.minimized) return;

    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement
    ) {
      if (active.closest('.win[data-win="terminal"]') && active.value.length > 0) {
        return;
      }
    }

    e.preventDefault();
    closeWindow(st.id);
  });

  // Mobile sheets are modal: keep Tab inside the focused window.
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !isMobile() || !focusedId || isPhotoViewerOpen()) return;
    const st = states.get(focusedId);
    if (!st || !st.open || st.minimized) return;
    const items = [...st.el.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex="0"]')]
      .filter((n) => n.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!st.el.contains(active) || (e.shiftKey && (active === first || active === st.el))) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });

  // Keep labels synchronized on language changes
  onLang(() => {
    for (const st of states.values()) {
      syncMaxLabel(st);
      if (!st.hasCustomTitle) st.titleEl.textContent = tr(st.spec.defaultTitle);
    }
  });

  // Re-clamp windows on viewport resize
  window.addEventListener('resize', () => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const topMin = getHeaderHeight() + MIN_MARGIN_TOP;
    for (const st of states.values()) {
      if (st.maximized && !isMobile()) {
        applyRect(st, computeMaximizedRect());
      } else if (!isMobile()) {
        const clamped = clampPos(st.rect.x, st.rect.y, st.rect.w, st.rect.h, vw, vh, topMin);
        st.rect.x = clamped.x;
        st.rect.y = clamped.y;
        applyRect(st);
      }
    }
    syncMobileLayer();
  }, { passive: true });
}
