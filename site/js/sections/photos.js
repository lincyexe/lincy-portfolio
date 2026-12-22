// Section "photos" (#photos) — Lincy v4.
// Compact B&W contact sheet (5×2 desktop, 3 cols tablet, 2 cols mobile)
// that shifts to color on hover/focus and opens an Apple Photos-like
// full-screen color viewer with FLIP transitions.
// Strict rule: NO visible captions, titles, badges, or counters in the sheet.
// The viewer shows no text either: the "01 / 10" counter is a visually-hidden live region.

import { h, s } from '../core/dom.js';
import { tr, onLang, bindAttr } from '../core/i18n.js';
import { reduced, clamp } from '../core/motion.js';
import { createCoverFlow } from './coverflow.js';

const PRIMARY_MANIFEST = 'assets/img/photos/photos.json';
const FALLBACK_MANIFEST = 'assets/photos/photos.json';

const COPY = {
  gridLabel: { fr: 'Planche contact photographique', en: 'Photo contact sheet' },
  viewerLabel: { fr: 'Visionneuse photo', en: 'Photo viewer' },
  close: { fr: 'Fermer la visionneuse', en: 'Close viewer' },
  prev: { fr: 'Photo précédente', en: 'Previous photo' },
  next: { fr: 'Photo suivante', en: 'Next photo' },
  scrubber: { fr: 'Vignettes des photos', en: 'Photo thumbnails' },
  viewMode: { fr: 'Mode d’affichage', en: 'View mode' },
  viewCoverFlow: { fr: 'Vue Cover Flow', en: 'Cover Flow view' },
  viewGrid: { fr: 'Vue grille', en: 'Grid view' },
};

const CARD_SIZES = '(max-width: 599px) 46vw, (max-width: 899px) 30vw, 190px';
const VIEWER_SIZES = '(max-width: 639px) 96vw, 90vw';
const THUMB_SIZES = '112px';

const pad2 = (n) => String(n).padStart(2, '0');

function normalizePhoto(raw, index) {
  const slug = raw.slug || `photo-${index + 1}`;
  const w = Number(raw.w ?? raw.width) || 1500;
  const hVal = Number(raw.h ?? raw.height) || 2000;
  const altFr = raw.alt_fr ?? raw.caption_fr ?? `Photo ${index + 1}`;
  const altEn = raw.alt_en ?? raw.caption_en ?? `Photo ${index + 1}`;
  const avif = raw.sources?.avif || null;
  const webp = raw.sources?.webp || null;
  const jpg = raw.sources?.jpg || raw.src || '';
  const thumb = raw.thumb || jpg;
  return {
    index,
    slug,
    w,
    h: hVal,
    alt: { fr: altFr, en: altEn },
    avif,
    webp,
    jpg,
    thumb,
    lqip: raw.lqip || null,
    color: raw.color || '#141414',
  };
}

async function loadPhotos() {
  for (const url of [PRIMARY_MANIFEST, FALLBACK_MANIFEST]) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      if (Array.isArray(data) && data.length) {
        return data.map(normalizePhoto);
      }
    } catch { /* try fallback manifest */ }
  }
  return [];
}

function makeIcon(pathD) {
  return s('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.8',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  }, s('path', { d: pathD }));
}

function markWhenLoaded(img, container) {
  if (img.complete && img.naturalWidth > 0) {
    container.classList.add('is-loaded');
    return;
  }
  img.addEventListener('load', () => container.classList.add('is-loaded'), { once: true });
}

function buildPicture(photo, { picClass, imgClass, sizes, eager = false, decorative = false } = {}) {
  const pic = h(picClass ? `picture.${picClass}` : 'picture');
  if (photo.avif) pic.append(h('source', { type: 'image/avif', srcset: photo.avif, sizes }));
  if (photo.webp) pic.append(h('source', { type: 'image/webp', srcset: photo.webp, sizes }));

  const img = h('img', {
    class: imgClass,
    src: photo.jpg,
    width: photo.w,
    height: photo.h,
    loading: eager ? 'eager' : 'lazy',
    decoding: 'async',
  });

  if (decorative) {
    img.alt = '';
  } else {
    bindAttr(img, 'alt', photo.alt);
  }
  pic.append(img);
  return { pic, img };
}

/* ==========================================================================
   Apple Photos-like Full-Screen Color Viewer
   ========================================================================== */

function createViewer(photos, getCardFrame, getCardButton) {
  let isOpen = false;
  let isClosing = false;
  let activeIndex = 0;
  let lastTrigger = null;
  let animToken = 0;
  let activeAnims = [];
  const preloaded = new Set();

  const backdrop = h('div.pv__backdrop', { 'aria-hidden': 'true' });

  const closeBtn = h('button.pv__btn.pv__close', {
    type: 'button',
    'i18n:aria-label': COPY.close,
  }, makeIcon('M18 6 6 18M6 6l12 12'));

  const counterEl = h('div.pv__counter.sr-only', {
    'aria-live': 'polite',
    'aria-atomic': 'true',
  }, `01 / ${pad2(photos.length)}`);

  const topBar = h('div.pv__top', {},
    closeBtn,
    counterEl,
    h('div.pv__spacer', { 'aria-hidden': 'true' }),
  );

  const prevBtn = h('button.pv__btn.pv__nav.pv__nav--prev', {
    type: 'button',
    'i18n:aria-label': COPY.prev,
  }, makeIcon('M15 18 9 12l6-6'));

  const nextBtn = h('button.pv__btn.pv__nav.pv__nav--next', {
    type: 'button',
    'i18n:aria-label': COPY.next,
  }, makeIcon('M9 18l6-6-6-6'));

  const lqipImg = h('img.pv__lqip', { alt: '', 'aria-hidden': 'true', decoding: 'async' });
  const photoBox = h('div.pv__photo-box', {}, lqipImg);
  const canvas = h('div.pv__canvas', {}, photoBox);
  const stage = h('div.pv__stage', {}, prevBtn, canvas, nextBtn);

  let thumbsMounted = false;

  const thumbButtons = photos.map((photo, idx) => {
    const children = [];
    if (photo.lqip) {
      children.push(h('img.pv__thumb-lqip', {
        src: photo.lqip,
        alt: '',
        'aria-hidden': 'true',
        decoding: 'async',
      }));
    }

    return h('button.pv__thumb', {
      type: 'button',
      'aria-current': 'false',
      'i18n:aria-label': {
        fr: `Photo ${idx + 1} sur ${photos.length} : ${photo.alt.fr}`,
        en: `Photo ${idx + 1} of ${photos.length}: ${photo.alt.en}`,
      },
      on: { click: () => goTo(idx, idx > activeIndex ? 1 : -1) },
    }, ...children);
  });

  function mountScrubberPictures() {
    if (thumbsMounted) return;
    thumbsMounted = true;
    photos.forEach((photo, idx) => {
      const btn = thumbButtons[idx];
      const pic = h('picture');
      if (photo.avif) pic.append(h('source', { type: 'image/avif', srcset: photo.avif, sizes: THUMB_SIZES }));
      if (photo.webp) pic.append(h('source', { type: 'image/webp', srcset: photo.webp, sizes: THUMB_SIZES }));
      const tImg = h('img.pv__thumb-img', {
        src: photo.thumb,
        width: photo.w,
        height: photo.h,
        alt: '',
        loading: 'eager',
        decoding: 'sync',
      });
      pic.append(tImg);
      btn.append(pic);
      markWhenLoaded(tImg, btn);
    });
  }

  const scrubber = h('div.pv__scrubber', {
    role: 'group',
    'i18n:aria-label': COPY.scrubber,
  }, ...thumbButtons);

  const scrubberWrap = h('div.pv__scrubber-wrap', {}, scrubber);
  const chrome = h('div.pv__chrome', {}, topBar, stage, scrubberWrap);

  const dialog = h('div.pv', {
    role: 'dialog',
    'aria-modal': 'true',
    'i18n:aria-label': COPY.viewerLabel,
    hidden: true,
  }, backdrop, chrome);

  document.body.append(dialog);

  let currentPic = null;
  let currentImg = null;

  function cancelAnims() {
    for (const anim of activeAnims) {
      try { anim.cancel(); } catch { /* ignore */ }
    }
    activeAnims = [];
  }

  function fitBox(photo) {
    const cs = getComputedStyle(canvas);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const maxW = Math.max(120, canvas.clientWidth - padX);
    const maxH = Math.max(120, canvas.clientHeight - padY);
    const ratio = photo.w / photo.h;
    let w = maxW;
    let hVal = w / ratio;
    if (hVal > maxH) {
      hVal = maxH;
      w = hVal * ratio;
    }
    photoBox.style.setProperty('--pv-w', `${Math.round(w)}px`);
    photoBox.style.setProperty('--pv-h', `${Math.round(hVal)}px`);
  }

  function preloadIndex(idx) {
    const i = ((idx % photos.length) + photos.length) % photos.length;
    if (preloaded.has(i)) return;
    preloaded.add(i);
    const p = photos[i];
    const img = new Image();
    img.decoding = 'async';
    img.sizes = VIEWER_SIZES;
    if (p.webp) img.srcset = p.webp;
    img.src = p.jpg;
  }

  function preloadNeighbours(idx) {
    preloadIndex(idx - 1);
    preloadIndex(idx + 1);
  }

  function updateThumbs(idx, { smooth = true } = {}) {
    thumbButtons.forEach((btn, i) => {
      const active = i === idx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'true' : 'false');
    });
    const activeBtn = thumbButtons[idx];
    if (activeBtn && activeBtn.scrollIntoView) {
      activeBtn.scrollIntoView({
        behavior: smooth && !reduced() ? 'smooth' : 'auto',
        inline: 'center',
        block: 'nearest',
      });
    }
  }

  function renderPhoto(idx, { dir = 0, instant = false } = {}) {
    activeIndex = ((idx % photos.length) + photos.length) % photos.length;
    const photo = photos[activeIndex];

    counterEl.textContent = `${pad2(activeIndex + 1)} / ${pad2(photos.length)}`;
    photoBox.style.setProperty('--pv-bg', photo.color);
    photoBox.classList.remove('is-loaded');

    if (photo.lqip) {
      lqipImg.src = photo.lqip;
      lqipImg.hidden = false;
    } else {
      lqipImg.hidden = true;
    }

    fitBox(photo);

    if (currentPic) currentPic.remove();
    const pic = h('picture.pv__picture');
    if (photo.avif) pic.append(h('source', { type: 'image/avif', srcset: photo.avif, sizes: VIEWER_SIZES }));
    if (photo.webp) pic.append(h('source', { type: 'image/webp', srcset: photo.webp, sizes: VIEWER_SIZES }));
    const img = h('img.pv__img', {
      src: photo.jpg,
      width: photo.w,
      height: photo.h,
      alt: tr(photo.alt),
      decoding: 'async',
    });
    pic.append(img);
    photoBox.append(pic);
    currentPic = pic;
    currentImg = img;
    markWhenLoaded(img, photoBox);

    updateThumbs(activeIndex, { smooth: !instant });
    preloadNeighbours(activeIndex);

    if (!instant && !reduced() && dir !== 0 && photoBox.animate) {
      photoBox.animate([
        { transform: `translate3d(${dir * 26}px, 0, 0) scale(.985)`, opacity: 0.45 },
        { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 1 },
      ], {
        duration: 260,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      });
    }
  }

  onLang(() => {
    if (currentImg && photos[activeIndex]) {
      currentImg.alt = tr(photos[activeIndex].alt);
    }
  });

  function resetDragVars() {
    photoBox.classList.remove('is-settling');
    photoBox.style.removeProperty('--drag-x');
    photoBox.style.removeProperty('--drag-y');
    photoBox.style.removeProperty('--drag-s');
    backdrop.style.removeProperty('--backdrop-o');
  }

  function goTo(idx, dir = 0) {
    if (!isOpen || isClosing) return;
    const target = ((idx % photos.length) + photos.length) % photos.length;
    if (target === activeIndex) return;
    resetDragVars();
    renderPhoto(target, { dir });
  }

  function step(delta) {
    goTo(activeIndex + delta, delta > 0 ? 1 : -1);
  }

  function lockScroll() {
    const sbw = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    document.documentElement.style.setProperty('--pv-sbw', `${sbw}px`);
    document.body.classList.add('pv-open');
  }

  function unlockScroll() {
    document.body.classList.remove('pv-open');
    document.documentElement.style.removeProperty('--pv-sbw');
  }

  async function open(index, triggerEl) {
    if (isOpen || !photos.length) return;
    const token = ++animToken;
    cancelAnims();
    isClosing = false;
    lastTrigger = triggerEl || getCardButton(index);

    const sourceFrame = getCardFrame(index);
    const srcRect = sourceFrame ? sourceFrame.getBoundingClientRect() : null;

    lockScroll();
    resetDragVars();
    dialog.hidden = false;
    mountScrubberPictures();
    renderPhoto(index, { instant: true });
    isOpen = true;

    const dstRect = photoBox.getBoundingClientRect();
    const canFlip = !reduced() && srcRect && srcRect.width > 10 && dstRect.width > 10 && photoBox.animate;

    const anims = [];
    if (canFlip) {
      const dx = (srcRect.left + srcRect.width / 2) - (dstRect.left + dstRect.width / 2);
      const dy = (srcRect.top + srcRect.height / 2) - (dstRect.top + dstRect.height / 2);
      const scale = clamp(Math.min(srcRect.width / dstRect.width, srcRect.height / dstRect.height), 0.12, 1.4);

      anims.push(backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 320,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      }));
      anims.push(topBar.animate([
        { opacity: 0, transform: 'translate3d(0, -10px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], {
        duration: 280,
        delay: 50,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
        fill: 'backwards',
      }));
      anims.push(scrubberWrap.animate([
        { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' },
      ], {
        duration: 300,
        delay: 60,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
        fill: 'backwards',
      }));
      anims.push(prevBtn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 80, fill: 'backwards' }));
      anims.push(nextBtn.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 80, fill: 'backwards' }));
      anims.push(photoBox.animate([
        { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`, borderRadius: '6px', opacity: 0.85 },
        { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '10px', opacity: 1 },
      ], {
        duration: 400,
        easing: 'cubic-bezier(.16, 1, .3, 1)',
      }));
    } else if (!reduced() && dialog.animate) {
      anims.push(dialog.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 180,
        easing: 'ease-out',
      }));
    }

    activeAnims = anims;
    closeBtn.focus({ preventScroll: true });
    if (anims.length) {
      await Promise.allSettled(anims.map((a) => a.finished));
    }
    if (token === animToken) activeAnims = [];
  }

  async function close({ fromSwipe = false } = {}) {
    if (!isOpen || isClosing) return;
    isClosing = true;
    const token = ++animToken;
    cancelAnims();

    const targetFrame = getCardFrame(activeIndex);
    const targetRect = targetFrame ? targetFrame.getBoundingClientRect() : null;
    const isTargetVisible = targetRect &&
      targetRect.width > 10 &&
      targetRect.right > 0 &&
      targetRect.left < window.innerWidth &&
      targetRect.bottom > 0 &&
      targetRect.top < window.innerHeight;

    const anims = [];
    if (!reduced() && photoBox.animate) {
      const dstRect = photoBox.getBoundingClientRect();
      const curBackdropOpacity = parseFloat(backdrop.style.getPropertyValue('--backdrop-o')) || 1;

      anims.push(backdrop.animate([{ opacity: curBackdropOpacity }, { opacity: 0 }], {
        duration: 260,
        easing: 'cubic-bezier(.4, 0, .2, 1)',
        fill: 'forwards',
      }));
      anims.push(topBar.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }));
      anims.push(scrubberWrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }));
      anims.push(prevBtn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }));
      anims.push(nextBtn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, fill: 'forwards' }));

      if (!fromSwipe && isTargetVisible && dstRect.width > 10) {
        const dx = (targetRect.left + targetRect.width / 2) - (dstRect.left + dstRect.width / 2);
        const dy = (targetRect.top + targetRect.height / 2) - (dstRect.top + dstRect.height / 2);
        const scale = clamp(Math.min(targetRect.width / dstRect.width, targetRect.height / dstRect.height), 0.12, 1.4);
        anims.push(photoBox.animate([
          { transform: 'translate3d(0, 0, 0) scale(1)', borderRadius: '10px', opacity: 1 },
          { transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`, borderRadius: '6px', opacity: 0.2 },
        ], {
          duration: 280,
          easing: 'cubic-bezier(.4, 0, .2, 1)',
          fill: 'forwards',
        }));
      } else {
        const startY = parseFloat(photoBox.style.getPropertyValue('--drag-y')) || 0;
        const startS = parseFloat(photoBox.style.getPropertyValue('--drag-s')) || 1;
        anims.push(photoBox.animate([
          { transform: `translate3d(0, ${startY}px, 0) scale(${startS})`, opacity: 1 },
          { transform: `translate3d(0, ${startY + 90}px, 0) scale(${(startS * 0.88).toFixed(3)})`, opacity: 0 },
        ], {
          duration: 230,
          easing: 'cubic-bezier(.4, 0, .2, 1)',
          fill: 'forwards',
        }));
      }

      activeAnims = anims;
      await Promise.allSettled(anims.map((a) => a.finished));
      if (token !== animToken) return;
      cancelAnims();
    }

    resetDragVars();
    dialog.hidden = true;
    isOpen = false;
    isClosing = false;
    unlockScroll();

    const restoreBtn = (isTargetVisible && getCardButton(activeIndex)) || lastTrigger;
    if (restoreBtn && typeof restoreBtn.focus === 'function') {
      restoreBtn.focus({ preventScroll: true });
    }
  }

  // Controls
  closeBtn.addEventListener('click', () => close());
  prevBtn.addEventListener('click', () => step(-1));
  nextBtn.addEventListener('click', () => step(1));

  // Backdrop click closes (ignore clicks on photoBox)
  canvas.addEventListener('click', (e) => {
    if (e.target === canvas) close();
  });
  backdrop.addEventListener('click', () => close());

  // Keyboard navigation + focus trap (capture phase so Escape never closes an underlying window)
  function getFocusables() {
    return [...dialog.querySelectorAll('button:not([disabled])')];
  }

  window.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopImmediatePropagation();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopImmediatePropagation();
      step(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopImmediatePropagation();
      goTo(0, -1);
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopImmediatePropagation();
      goTo(photos.length - 1, 1);
    } else if (e.key === 'Tab') {
      const focusables = getFocusables();
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    }
  }, { capture: true });

  // Touch swipe gestures: left/right to navigate, swipe down to close
  let drag = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (!isOpen || isClosing || !e.isPrimary || e.pointerType === 'mouse') return;
    photoBox.classList.remove('is-settling');
    drag = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      dx: 0,
      dy: 0,
      t0: performance.now(),
      axis: null,
    };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    drag.dx = dx;
    drag.dy = dy;

    if (!drag.axis) {
      if (Math.hypot(dx, dy) < 8) return;
      if (Math.abs(dx) >= Math.abs(dy)) drag.axis = 'x';
      else if (dy > 0) drag.axis = 'y';
      else return;
    }

    if (drag.axis === 'x') {
      photoBox.style.setProperty('--drag-x', `${dx.toFixed(1)}px`);
    } else if (drag.axis === 'y') {
      const clampedY = Math.max(0, dy);
      const scale = clamp(1 - clampedY / 900, 0.78, 1);
      const opacity = clamp(1 - clampedY / 380, 0.16, 1);
      photoBox.style.setProperty('--drag-y', `${clampedY.toFixed(1)}px`);
      photoBox.style.setProperty('--drag-s', scale.toFixed(4));
      backdrop.style.setProperty('--backdrop-o', opacity.toFixed(3));
    }
  });

  function finishDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { dx, dy, t0, axis } = drag;
    drag = null;
    try { canvas.releasePointerCapture(e.pointerId); } catch { /* ignore */ }

    const dt = Math.max(16, performance.now() - t0);
    const vx = Math.abs(dx) / dt;
    const vy = dy / dt;

    if (axis === 'x' && (Math.abs(dx) > 48 || (Math.abs(dx) > 20 && vx > 0.35))) {
      resetDragVars();
      step(dx < 0 ? 1 : -1);
      return;
    }
    if (axis === 'y' && (dy > 85 || (dy > 36 && vy > 0.35))) {
      close({ fromSwipe: true });
      return;
    }
    photoBox.classList.add('is-settling');
    photoBox.style.setProperty('--drag-x', '0px');
    photoBox.style.setProperty('--drag-y', '0px');
    photoBox.style.setProperty('--drag-s', '1');
    backdrop.style.setProperty('--backdrop-o', '1');
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  window.addEventListener('resize', () => {
    if (isOpen && photos[activeIndex]) fitBox(photos[activeIndex]);
  }, { passive: true });

  return { open, close };
}

/* ==========================================================================
   Section Initialization
   ========================================================================== */

function makeCoverFlowIcon() {
  return s('svg', {
    viewBox: '0 0 18 14',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.4',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  },
    s('rect', { x: '6', y: '2', width: '6', height: '10', rx: '1.2' }),
    s('path', { d: 'M3.5 3.4v7.2M1.4 4.8v4.4M14.5 3.4v7.2M16.6 4.8v4.4' }),
  );
}

function makeGridIcon() {
  return s('svg', {
    viewBox: '0 0 18 14',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.4',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true',
  },
    s('rect', { x: '2.5', y: '1.75', width: '5.2', height: '4.4', rx: '1' }),
    s('rect', { x: '10.3', y: '1.75', width: '5.2', height: '4.4', rx: '1' }),
    s('rect', { x: '2.5', y: '7.85', width: '5.2', height: '4.4', rx: '1' }),
    s('rect', { x: '10.3', y: '7.85', width: '5.2', height: '4.4', rx: '1' }),
  );
}

function buildGrid(photos, onOpenPhoto) {
  const cardRecords = [];

  const grid = h('div.photos-grid', {
    role: 'group',
    dataset: { stagger: '' },
    'i18n:aria-label': COPY.gridLabel,
  });

  photos.forEach((photo, idx) => {
    const frame = h('span.pc-card__frame');

    if (photo.lqip) {
      frame.append(h('img.pc-card__lqip', {
        src: photo.lqip,
        alt: '',
        'aria-hidden': 'true',
        decoding: 'async',
      }));
    }

    const { pic, img } = buildPicture(photo, {
      picClass: 'pc-card__picture',
      imgClass: 'pc-card__img',
      sizes: CARD_SIZES,
      eager: idx < 5,
    });
    frame.append(pic);

    const btn = h('button.pc-card', {
      type: 'button',
      dataset: { index: String(idx), slug: photo.slug, reveal: 'up' },
      'i18n:aria-label': {
        fr: `Ouvrir la photo ${idx + 1} sur ${photos.length} : ${photo.alt.fr}`,
        en: `Open photo ${idx + 1} of ${photos.length}: ${photo.alt.en}`,
      },
      on: {
        click: () => onOpenPhoto(idx, btn),
      },
    }, frame);

    markWhenLoaded(img, btn);
    grid.append(btn);
    cardRecords.push({ btn, frame });
  });

  return { grid, cardRecords };
}

/* Mounted inside the macOS "Photos" window (windows.js). */
export async function mount(bodyEl) {
  bodyEl.classList.add('photos-win');

  const photos = await loadPhotos();
  if (!photos.length) return {};

  let view = reduced() ? 'grid' : 'coverflow';
  let viewer = null;
  let needsIntro = true;
  let gridRevealed = false;

  const segThumb = h('span.photos-seg__thumb', { 'aria-hidden': 'true' });
  const cfBtn = h('button.photos-seg__btn', {
    type: 'button',
    'aria-pressed': String(view === 'coverflow'),
    'i18n:aria-label': COPY.viewCoverFlow,
    on: { click: () => setView('coverflow') },
  }, makeCoverFlowIcon());
  const gridBtn = h('button.photos-seg__btn', {
    type: 'button',
    'aria-pressed': String(view === 'grid'),
    'i18n:aria-label': COPY.viewGrid,
    on: { click: () => setView('grid') },
  }, makeGridIcon());

  const seg = h('div.photos-seg', {
    role: 'group',
    'i18n:aria-label': COPY.viewMode,
  }, segThumb, cfBtn, gridBtn);

  const topBar = h('div.photos-win__top', {}, seg);

  const coverflow = createCoverFlow({
    photos,
    buildPicture,
    markWhenLoaded,
    onOpenPhoto: (idx, trigger) => viewer?.open(idx, trigger),
  });

  const { grid, cardRecords } = buildGrid(photos, (idx, btn) => viewer?.open(idx, btn));
  const scroller = h('div.photos-win__scroll', {}, grid);

  bodyEl.append(topBar, coverflow.el, scroller);

  viewer = createViewer(
    photos,
    (idx) => (view === 'coverflow' ? coverflow.getFrame(idx) : cardRecords[idx]?.frame || null),
    (idx) => (view === 'coverflow' ? coverflow.getButton(idx) : cardRecords[idx]?.btn || null),
  );

  function revealGrid() {
    if (gridRevealed) return;
    gridRevealed = true;
    const cards = scroller.querySelectorAll('[data-reveal]');
    if (reduced()) {
      cards.forEach((el) => el.classList.add('is-in'));
      return;
    }
    cards.forEach((el, i) => {
      el.style.setProperty('--d', `${Math.min(i, 9) * 36}ms`);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-in')));
    });
  }

  function setView(next, { fromOpen = false } = {}) {
    view = next;
    const isCf = view === 'coverflow';
    seg.style.setProperty('--seg-i', isCf ? '0' : '1');
    cfBtn.setAttribute('aria-pressed', String(isCf));
    gridBtn.setAttribute('aria-pressed', String(!isCf));
    coverflow.el.hidden = !isCf;
    scroller.hidden = isCf;

    if (isCf) {
      if (fromOpen && needsIntro) {
        needsIntro = false;
        coverflow.playIntro();
      } else {
        coverflow.resize();
      }
    } else {
      revealGrid();
    }
  }

  // Initial hidden/visible state before window becomes visible
  seg.style.setProperty('--seg-i', view === 'coverflow' ? '0' : '1');
  coverflow.el.hidden = view !== 'coverflow';
  scroller.hidden = view === 'coverflow';

  window.addEventListener('window:state', (e) => {
    if (e.detail?.id === 'photos' && (!e.detail.open || e.detail.minimized)) {
      needsIntro = true;
    }
  });

  return {
    onOpen() {
      setView(view, { fromOpen: true });
    },
  };
}

export async function init(root) {
  if (!root) return;

  const photos = await loadPhotos();
  if (!photos.length) return;

  let viewer = null;
  const { grid, cardRecords } = buildGrid(photos, (idx, btn) => viewer?.open(idx, btn));
  root.append(grid);

  viewer = createViewer(
    photos,
    (idx) => cardRecords[idx]?.frame || null,
    (idx) => cardRecords[idx]?.btn || null,
  );
}
