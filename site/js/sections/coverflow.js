// 3D CSS Cover Flow view for the Photos window — Lincy v4.
// Single spring-driven continuous position (`pos` -> `target`) via motion.js ticker().
// Pure CSS 3D transforms + mirrored reflection via mask-image (no -webkit-box-reflect).
// Strict CSP: zero inline style attributes; only style.setProperty() and transform/opacity/zIndex.

import { h } from '../core/dom.js';
import { clamp, easeOutExpo, reduced, ticker } from '../core/motion.js';

const SPRING_K = 195;
const SPRING_D = 26;
const MAX_ANGLE = 60;
const INTRO_MS = 680;
const DRAG_THRESHOLD = 6;
const WHEEL_THRESHOLD = 34;
const WHEEL_COOLDOWN = 135;
const CF_SIZES = '(max-width: 599px) 58vw, 280px';

const COPY = {
  region: { fr: 'Galerie photos Cover Flow', en: 'Cover Flow photo gallery' },
};

export function createCoverFlow({ photos, buildPicture, markWhenLoaded, onOpenPhoto }) {
  const count = photos.length;
  const initialIndex = count >= 7 ? 6 : Math.floor((count - 1) / 2);

  let pos = initialIndex;
  let target = initialIndex;
  let vel = 0;
  let spread = reduced() ? 1 : 0;
  let introActive = false;
  let introStart = 0;

  let stopLoop = null;
  let lastFrameTime = 0;
  let stageW = 840;
  let stageH = 400;
  let cardW = 192;
  let cardH = 240;

  // Drag & wheel state
  let pointerState = null;
  let suppressClickUntil = 0;
  let wheelAccum = 0;
  let wheelResetTimer = 0;
  let lastWheelStep = 0;

  const floor = h('div.cf__floor', { 'aria-hidden': 'true' });
  const track = h('div.cf__track', {
    role: 'group',
    'i18n:aria-label': COPY.region,
  });
  const stage = h('div.cf__stage', {}, floor, track);
  const root = h('div.cf', {}, stage);

  const items = photos.map((photo, idx) => {
    const frame = h('span.cf__frame');

    if (photo.lqip) {
      frame.append(h('img.cf__lqip', {
        src: photo.lqip,
        alt: '',
        'aria-hidden': 'true',
        decoding: 'async',
        draggable: 'false',
      }));
    }

    const { pic, img } = buildPicture(photo, {
      picClass: 'cf__picture',
      imgClass: 'cf__img',
      sizes: CF_SIZES,
      eager: true,
    });
    img.setAttribute('draggable', 'false');
    frame.append(pic);

    const btn = h('button.cf__btn', {
      type: 'button',
      tabindex: idx === initialIndex ? '0' : '-1',
      'aria-current': idx === initialIndex ? 'true' : 'false',
      'i18n:aria-label': {
        fr: `Ouvrir la photo ${idx + 1} sur ${count} : ${photo.alt.fr}`,
        en: `Open photo ${idx + 1} of ${count}: ${photo.alt.en}`,
      },
      on: {
        click: () => handleCardClick(idx, btn),
      },
    }, frame);

    // Duplicated flipped image for floor reflection (masked via CSS mask-image)
    const { pic: refPic, img: refImg } = buildPicture(photo, {
      picClass: 'cf__picture',
      imgClass: 'cf__img',
      sizes: CF_SIZES,
      eager: true,
      decorative: true,
    });
    refImg.setAttribute('draggable', 'false');

    const reflect = h('div.cf__reflect', { 'aria-hidden': 'true' },
      h('div.cf__reflect-flip', {}, refPic),
    );

    const item = h('div.cf__item', {
      dataset: { index: String(idx), slug: photo.slug },
    }, btn, reflect);

    markWhenLoaded(img, item);
    track.append(item);
    return { item, btn, frame };
  });

  function syncTabIndex(activeIdx) {
    items.forEach((rec, i) => {
      const active = i === activeIdx;
      rec.btn.setAttribute('tabindex', active ? '0' : '-1');
      rec.btn.setAttribute('aria-current', active ? 'true' : 'false');
    });
  }

  function measure() {
    const w = stage.clientWidth;
    const hVal = stage.clientHeight;
    if (w < 40 || hVal < 40) return false;

    stageW = w;
    stageH = hVal;

    const compact = w < 520;
    const maxW = compact ? w * 0.50 : w * 0.34;
    const maxH = hVal * (compact ? 0.52 : 0.58);
    cardH = Math.round(clamp(Math.min(maxH, maxW / 0.8), 144, 310));
    cardW = Math.round(cardH * 0.8);

    const lift = Math.round(cardH * (compact ? 0.18 : 0.14));
    const persp = Math.round(clamp(w * 1.15, 900, 1180));

    stage.style.setProperty('--cf-w', `${cardW}px`);
    stage.style.setProperty('--cf-h', `${cardH}px`);
    stage.style.setProperty('--cf-lift', `${lift}px`);
    stage.style.setProperty('--cf-persp', `${persp}px`);
    return true;
  }

  function render() {
    const compact = stageW < 520;
    const extraGap = cardW * (compact ? 0.43 : 0.56);
    const stackStep = cardW * (compact ? 0.18 : 0.27);
    const zFront = compact ? 38 : 56;
    const zDrop = compact ? 142 : 172;
    const zStep = compact ? 20 : 24;
    const maxVis = compact ? 2.6 : 4.2;

    for (let i = 0; i < count; i++) {
      const rec = items[i];
      const d = i - pos;
      const effD = d * spread;
      const a = Math.abs(effD);
      const rawA = Math.abs(d);
      const s = effD > 0 ? 1 : effD < 0 ? -1 : 0;

      const tx = s * (extraGap * Math.tanh(a * 1.45) + stackStep * a);
      const tz = zFront - zDrop * Math.tanh(a * 1.6) - zStep * a - (1 - spread) * rawA * 8;
      const ry = -s * MAX_ANGLE * Math.tanh(a * 1.65);

      const distOp = clamp(1 - Math.max(0, rawA - maxVis) * 0.72, 0, 1);
      const depthOp = 1 - clamp(a * 0.08, 0, 0.24);
      const introOp = rawA < 0.01 ? 1 : clamp(spread * 1.35, 0, 1);
      const op = distOp * depthOp * introOp;

      const gray = clamp(rawA * 1.35, 0, 1);
      const contrast = 1 + gray * 0.06;

      rec.item.style.transform = `translate3d(${tx.toFixed(1)}px, 0, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg)`;
      rec.item.style.opacity = op.toFixed(3);
      rec.item.style.zIndex = String(Math.round(100 - rawA * 10));
      rec.item.style.setProperty('--cf-gray', gray.toFixed(3));
      rec.item.style.setProperty('--cf-contrast', contrast.toFixed(3));
      rec.item.classList.toggle('is-center', rawA < 0.35);
      rec.item.classList.toggle('is-far', op < 0.02);
    }
  }

  function stopTicker() {
    if (stopLoop) {
      stopLoop();
      stopLoop = null;
    }
  }

  function tick(now) {
    const dt = lastFrameTime ? Math.min(0.05, (now - lastFrameTime) / 1000) : 1 / 60;
    lastFrameTime = now;

    if (introActive) {
      const k = clamp((now - introStart) / INTRO_MS, 0, 1);
      spread = easeOutExpo(k);
      if (k >= 1) {
        spread = 1;
        introActive = false;
      }
    }

    const isDragging = Boolean(pointerState?.dragging);
    if (!isDragging) {
      const acc = (target - pos) * SPRING_K - vel * SPRING_D;
      vel += acc * dt;
      pos += vel * dt;
    }

    render();

    if (!isDragging && !introActive && Math.abs(target - pos) < 0.0005 && Math.abs(vel) < 0.0005) {
      pos = target;
      vel = 0;
      render();
      stopTicker();
    }
  }

  function ensureRunning() {
    if (stopLoop) return;
    lastFrameTime = performance.now();
    stopLoop = ticker(tick);
  }

  function goTo(idx, { focus = false, instant = false } = {}) {
    const next = clamp(Math.round(idx), 0, count - 1);
    target = next;
    syncTabIndex(next);

    if (instant || reduced()) {
      pos = next;
      vel = 0;
      spread = 1;
      introActive = false;
      stopTicker();
      render();
    } else {
      ensureRunning();
    }

    if (focus) {
      items[next]?.btn.focus({ preventScroll: true });
    }
  }

  function snapTo(idx) {
    if (pointerState?.dragging) {
      stage.classList.remove('is-dragging');
      pointerState = null;
    }
    goTo(idx, { instant: true });
  }

  function handleCardClick(idx, btn) {
    if (performance.now() < suppressClickUntil) return;
    if (idx === target && Math.abs(idx - pos) < 0.35) {
      onOpenPhoto?.(idx, btn);
    } else {
      goTo(idx);
    }
  }

  /* ---------- Pointer drag with inertia & snap ---------- */
  function rubberBand(raw) {
    if (raw < 0) return raw * 0.28;
    const max = count - 1;
    if (raw > max) return max + (raw - max) * 0.28;
    return raw;
  }

  stage.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pointerState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPos: pos,
      lastX: e.clientX,
      lastTime: performance.now(),
      vel: 0,
      dragging: false,
      aborted: false,
    };
  });

  stage.addEventListener('pointermove', (e) => {
    if (!pointerState || e.pointerId !== pointerState.id || pointerState.aborted) return;

    const dx = e.clientX - pointerState.startX;
    const dy = e.clientY - pointerState.startY;

    if (!pointerState.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx) * 1.2) {
        pointerState.aborted = true;
        return;
      }
      pointerState.dragging = true;
      stage.classList.add('is-dragging');
      try { stage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      if (introActive) {
        introActive = false;
        spread = 1;
      }
      ensureRunning();
    }

    const now = performance.now();
    const dt = Math.max(4, now - pointerState.lastTime) / 1000;
    const dragStep = Math.max(88, cardW * 0.72);
    const nextPos = rubberBand(pointerState.startPos - dx / dragStep);
    const instVel = -(e.clientX - pointerState.lastX) / dragStep / dt;

    pointerState.vel = pointerState.vel * 0.65 + instVel * 0.35;
    pointerState.lastX = e.clientX;
    pointerState.lastTime = now;

    pos = nextPos;
    vel = 0;

    if (reduced()) render();
  });

  function endDrag(e) {
    if (!pointerState || e.pointerId !== pointerState.id) return;
    const st = pointerState;
    pointerState = null;

    if (!st.dragging) return;

    stage.classList.remove('is-dragging');
    try { stage.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
    suppressClickUntil = performance.now() + 350;

    const inertia = clamp(st.vel * 0.2, -3, 3);
    const snapped = clamp(Math.round(pos + inertia), 0, count - 1);
    target = snapped;
    syncTabIndex(snapped);

    if (reduced()) {
      pos = snapped;
      vel = 0;
      render();
    } else {
      vel = clamp(st.vel * 0.55, -14, 14);
      ensureRunning();
    }
  }

  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  /* ---------- Wheel / trackpad navigation (debounced) ---------- */
  stage.addEventListener('wheel', (e) => {
    if (document.body.classList.contains('pv-open')) return;

    const raw = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const mult = e.deltaMode === 1 ? 28 : e.deltaMode === 2 ? 200 : 1;
    const delta = raw * mult;
    if (Math.abs(delta) < 1) return;

    const dir = delta > 0 ? 1 : -1;
    const atEdge = (dir < 0 && target <= 0) || (dir > 0 && target >= count - 1);
    if (atEdge) return;

    e.preventDefault();

    if (wheelAccum !== 0 && Math.sign(wheelAccum) !== dir) {
      wheelAccum = 0;
    }
    wheelAccum += delta;

    clearTimeout(wheelResetTimer);
    wheelResetTimer = window.setTimeout(() => { wheelAccum = 0; }, 220);

    const now = performance.now();
    if (Math.abs(wheelAccum) >= WHEEL_THRESHOLD && now - lastWheelStep >= WHEEL_COOLDOWN) {
      wheelAccum = 0;
      lastWheelStep = now;
      goTo(target + dir);
    }
  }, { passive: false });

  /* ---------- Keyboard navigation when Cover Flow has focus ---------- */
  track.addEventListener('keydown', (e) => {
    if (document.body.classList.contains('pv-open')) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goTo(target + 1, { focus: true });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goTo(target - 1, { focus: true });
    } else if (e.key === 'Home') {
      e.preventDefault();
      goTo(0, { focus: true });
    } else if (e.key === 'End') {
      e.preventDefault();
      goTo(count - 1, { focus: true });
    }
  });

  /* ---------- Responsive sizing via ResizeObserver ---------- */
  const ro = new ResizeObserver(() => {
    if (measure()) render();
  });
  ro.observe(stage);

  function resize() {
    if (measure()) render();
  }

  function playIntro() {
    measure();
    if (reduced()) {
      spread = 1;
      introActive = false;
      pos = target;
      vel = 0;
      render();
      return;
    }
    spread = 0;
    pos = target;
    vel = 0;
    introActive = true;
    introStart = performance.now();
    render();
    ensureRunning();
  }

  function getFrame(idx) {
    snapTo(idx);
    return items[idx]?.frame || null;
  }

  function getButton(idx) {
    const i = clamp(Math.round(idx), 0, count - 1);
    syncTabIndex(i);
    return items[i]?.btn || null;
  }

  function destroy() {
    stopTicker();
    clearTimeout(wheelResetTimer);
    ro.disconnect();
  }

  return {
    el: root,
    playIntro,
    resize,
    snapTo,
    goTo,
    getFrame,
    getButton,
    getIndex: () => target,
    destroy,
  };
}
