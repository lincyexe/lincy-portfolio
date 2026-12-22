// Lincy v4 — interactive 3D business card for the Contact section.
// Autonomous component: nothing runs while off-screen or in a hidden tab.
import { h } from '../core/dom.js';
import { ticker, reduced, finePointer, lerp, clamp } from '../core/motion.js';
import { PROFILE } from '../content.js';

const COPY = {
  aria: { fr: 'Retourner la carte de visite', en: 'Flip the business card' },
  role: { fr: 'Étudiant développeur', en: 'Student developer' },
  school: 'Epitech Mulhouse',
  stageK: { fr: 'Stage', en: 'Internship' },
  stageV: { fr: 'juil.–déc. 2027', en: 'Jul–Dec 2027' },
};

const MAX_RX = 35;
const ENTER_MS = 1100;
const DRAG_PX = 5;
const COAST_STOP = 42;
const SLICE_COUNT = 9;

// Normalize angle in degrees to [-180, 180]
function normAngle(deg) {
  let a = ((deg + 180) % 360 + 360) % 360 - 180;
  return a === -180 ? 180 : a;
}

export function createCard() {
  const shadow = h('span.bcard__shadow', { 'aria-hidden': 'true' });

  const slices = Array.from({ length: SLICE_COUNT }, (_, i) =>
    h(`span.bcard__slice.bcard__slice--${i + 1}`),
  );

  const front = h('span.bcard__face.bcard__face--front', {},
    h('span.bcard__sheen.bcard__sheen--front'),
    h('span.bcard__top', {},
      h('span.bcard__brand', {}, PROFILE.handle, h('span.bcard__cursor')),
      h('span.bcard__status', {},
        h('span.bcard__k', { text: COPY.stageK }),
        h('span.bcard__v', { text: COPY.stageV }),
      ),
    ),
    h('span.bcard__bottom', {},
      h('span.bcard__role', { text: COPY.role }),
      h('span.bcard__school', {}, COPY.school),
    ),
  );

  const back = h('span.bcard__face.bcard__face--back', {},
    h('span.bcard__sheen.bcard__sheen--back'),
    h('span.bcard__frame', {},
      h('span.bcard__mark.bcard__mark--tl'),
      h('span.bcard__mark.bcard__mark--tr'),
      h('span.bcard__mark.bcard__mark--bl'),
      h('span.bcard__mark.bcard__mark--br'),
    ),
    h('span.bcard__back-main', {},
      h('span.bcard__line', {}, PROFILE.email),
      h('span.bcard__line.bcard__line--muted', {}, PROFILE.githubLabel),
    ),
    h('span.bcard__back-foot', {},
      h('span.bcard__coords', {}, PROFILE.coords),
    ),
  );

  const body = h('span.bcard__body', { 'aria-hidden': 'true' },
    ...slices,
    h('span.bcard__edge.bcard__edge--left'),
    h('span.bcard__edge.bcard__edge--right'),
    front,
    back,
  );

  const btn = h('button.bcard__hit', {
    type: 'button',
    'i18n:aria-label': COPY.aria,
  }, body);

  const root = h('div.bcard', {}, shadow, btn);

  /* ---------- Physics & animation state ---------- */
  let ry = 0;
  let rx = 0;
  let vy = 0;
  let vx = 0;
  let ty = 0;
  let op = 1;
  let targetY = 0;

  let visible = false;
  let tabVisible = !document.hidden;
  let entered = reduced();
  let entering = false;
  let enterStart = 0;

  let pointerDown = false;
  let dragging = false;
  let coasting = false;
  let suppressClick = false;
  let pointerId = -1;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastMoveT = 0;

  let hovering = false;
  let hoverX = 0;
  let hoverY = 0;

  let stopTick = null;
  let lastFrame = 0;

  // Hide slightly before first reveal when motion is allowed
  if (!entered) {
    ry = -360;
    rx = 12;
    ty = 18;
    op = 0;
  }

  function render() {
    const s = root.style;
    s.setProperty('--ry', `${ry.toFixed(2)}deg`);
    s.setProperty('--rx', `${rx.toFixed(2)}deg`);
    s.setProperty('--ty', `${ty.toFixed(2)}px`);
    if (op >= 1) s.removeProperty('--op');
    else s.setProperty('--op', op.toFixed(3));

    // Specular sheen per face (glides with orientation)
    const fy = normAngle(ry);
    const by = normAngle(ry - 180);
    const tiltF = Math.hypot(fy / 46, rx / 34);
    const tiltB = Math.hypot(by / 46, rx / 34);

    s.setProperty('--gxf', `${clamp(-fy * 0.72, -52, 52).toFixed(2)}%`);
    s.setProperty('--gyf', `${clamp(rx * 0.85, -32, 32).toFixed(2)}%`);
    s.setProperty('--gof', clamp(0.18 + Math.min(tiltF, 1.2) * 0.52, 0, 0.85).toFixed(3));

    s.setProperty('--gxb', `${clamp(-by * 0.72, -52, 52).toFixed(2)}%`);
    s.setProperty('--gyb', `${clamp(rx * 0.85, -32, 32).toFixed(2)}%`);
    s.setProperty('--gob', clamp(0.18 + Math.min(tiltB, 1.2) * 0.52, 0, 0.85).toFixed(3));

    // Ground shadow tracks projection, tilt and elevation
    const radY = (ry * Math.PI) / 180;
    const radX = (rx * Math.PI) / 180;
    const cosY = Math.abs(Math.cos(radY));
    const sinY = Math.sin(radY);
    const sinX = Math.sin(radX);

    const sx = -sinY * 14;
    const sy = 4 + sinX * 8 + (1 - cosY) * 6;
    const ssx = 0.26 + 0.74 * cosY;
    const ssy = 0.86 + Math.abs(sinX) * 0.24 + (1 - cosY) * 0.14;
    const so = (0.32 + 0.68 * cosY) * (1 - Math.abs(sinX) * 0.22) * op;

    s.setProperty('--sx', `${sx.toFixed(2)}px`);
    s.setProperty('--sy', `${sy.toFixed(2)}px`);
    s.setProperty('--ssx', ssx.toFixed(3));
    s.setProperty('--ssy', ssy.toFixed(3));
    s.setProperty('--so', clamp(so, 0, 1).toFixed(3));
  }

  function step(now) {
    if (!root.isConnected || !visible || !tabVisible || reduced()) {
      stopLoop();
      return;
    }

    const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.032) : 0.016;
    lastFrame = now;

    if (entering) {
      const p = clamp((now - enterStart) / ENTER_MS, 0, 1);
      const ease = 1 - Math.pow(1 - p, 4);
      ry = -360 * (1 - ease);
      rx = 12 * (1 - ease);
      ty = 18 * (1 - ease);
      op = clamp(p / 0.28, 0, 1);
      if (p >= 1) {
        entering = false;
        entered = true;
        ry = 0;
        rx = 0;
        ty = 0;
        op = 1;
        targetY = 0;
      }
      render();
      return;
    }

    if (!dragging) {
      if (coasting) {
        // Viscous inertia coast before latching onto the nearest face
        vy *= Math.exp(-3.4 * dt);
        vx *= Math.exp(-5.0 * dt);
        ry += vy * dt;
        rx = clamp(rx + vx * dt, -MAX_RX, MAX_RX);

        if (Math.abs(vy) <= COAST_STOP) {
          coasting = false;
          targetY = Math.round(ry / 180) * 180;
        }
      } else {
        // Gentle idle sway at rest; subtle hover tilt under mouse pointer
        const idleY = hovering ? hoverY : Math.sin(now * 0.00075) * 4.2;
        const idleX = hovering ? hoverX : Math.cos(now * 0.00055) * 2.0;

        const goalY = targetY + idleY;
        const goalX = clamp(idleX, -MAX_RX, MAX_RX);

        // Damped spring toward goal orientation
        const ay = (goalY - ry) * 140 - vy * 18;
        const ax = (goalX - rx) * 120 - vx * 18;
        vy += ay * dt;
        vx += ax * dt;
        ry += vy * dt;
        rx = clamp(rx + vx * dt, -MAX_RX, MAX_RX);
      }
      ty = lerp(ty, 0, 1 - Math.exp(-10 * dt));
      op = 1;
    }

    render();
  }

  function startLoop() {
    if (stopTick || reduced() || !visible || !tabVisible) return;
    lastFrame = 0;
    stopTick = ticker(step);
  }

  function stopLoop() {
    if (!stopTick) return;
    stopTick();
    stopTick = null;
  }

  function syncActive() {
    const active = visible && tabVisible;
    root.classList.toggle('is-active', active);

    if (active) {
      if (!entered && !entering) {
        if (reduced()) {
          entered = true;
          ry = 0;
          rx = 0;
          ty = 0;
          op = 1;
          render();
        } else {
          entering = true;
          enterStart = performance.now();
        }
      }
      startLoop();
    } else {
      stopLoop();
    }
  }

  /* ---------- Pointer & keyboard interaction ---------- */
  function cancelEntrance() {
    if (!entering) return;
    entering = false;
    entered = true;
    ty = 0;
    op = 1;
  }

  function flip() {
    cancelEntrance();
    coasting = false;
    targetY = Math.round(targetY / 180) * 180 + 180;
    if (reduced()) {
      ry = targetY;
      rx = 0;
      vy = 0;
      vx = 0;
      render();
    } else {
      // Subtle vertical lift impulse makes keyboard/click flips feel tactile
      vx += 55;
      startLoop();
    }
  }

  btn.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelEntrance();
    pointerDown = true;
    dragging = false;
    coasting = false;
    pointerId = e.pointerId;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    lastMoveT = performance.now();
    vy = 0;
    vx = 0;
  });

  btn.addEventListener('pointermove', (e) => {
    // Mouse hover tilt when not dragging
    if (!pointerDown) {
      if (e.pointerType === 'mouse' && finePointer() && !reduced()) {
        const r = btn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
          const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
          hovering = true;
          hoverY = nx * 11;
          hoverX = -ny * 8;
        }
      }
      return;
    }

    if (e.pointerId !== pointerId) return;

    const totalDx = e.clientX - downX;
    const totalDy = e.clientY - downY;

    if (!dragging) {
      // On touch, allow vertical page scroll (pan-y) and only grab horizontal gestures
      if (e.pointerType !== 'mouse') {
        if (Math.abs(totalDx) < DRAG_PX + 2 || Math.abs(totalDx) < Math.abs(totalDy)) return;
      } else if (Math.hypot(totalDx, totalDy) < DRAG_PX) {
        return;
      }
      dragging = true;
      suppressClick = true;
      root.classList.add('is-dragging');
      try { btn.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    }

    const now = performance.now();
    const dt = Math.max(4, now - lastMoveT) / 1000;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    lastMoveT = now;

    const dRy = dx * 0.58;
    const dRx = -dy * 0.36;
    ry += dRy;
    rx = clamp(rx + dRx, -MAX_RX, MAX_RX);

    vy = lerp(vy, clamp(dRy / dt, -1400, 1400), 0.45);
    vx = lerp(vx, clamp(dRx / dt, -600, 600), 0.45);

    if (reduced()) render();
  });

  function endDrag(e) {
    if (!pointerDown || (e && e.pointerId !== pointerId)) return;
    pointerDown = false;

    if (dragging) {
      dragging = false;
      root.classList.remove('is-dragging');
      try { btn.releasePointerCapture(pointerId); } catch { /* ignore */ }

      // Stale velocity if pointer paused before releasing
      if (performance.now() - lastMoveT > 90) { vy = 0; vx = 0; }

      if (reduced()) {
        targetY = Math.round(ry / 180) * 180;
        ry = targetY;
        rx = 0;
        vy = 0;
        vx = 0;
        render();
      } else if (Math.abs(vy) > COAST_STOP) {
        coasting = true;
      } else {
        targetY = Math.round(ry / 180) * 180;
      }

      // Clear click suppression if pointerup happened outside button (no click fired)
      setTimeout(() => { suppressClick = false; }, 0);
    }
    pointerId = -1;
  }

  btn.addEventListener('pointerup', endDrag);
  btn.addEventListener('pointercancel', endDrag);
  btn.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hovering = false;
  });

  btn.addEventListener('click', () => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    flip();
  });

  /* ---------- Visibility lifecycle ---------- */
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      visible = entry.isIntersecting;
      syncActive();
    }
  }, { threshold: 0.05 });
  io.observe(root);

  document.addEventListener('visibilitychange', () => {
    tabVisible = !document.hidden;
    syncActive();
  });

  render();
  return root;
}
