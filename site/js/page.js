// Lincy v4 — main page controller: header clock, theme View Transition, lang toggle,
// portrait hero, parcours, contact, toast.
import { h, toast } from './core/dom.js';
import { getLang, setLang, onLang, tr, bindText, bindAttr } from './core/i18n.js';
import { splitWords, reduced } from './core/motion.js';
import { PROFILE, UI, INTRO, PROJECT, PHOTOS_META, BACKGROUND, CONTACT, FOOTER } from './content.js';

const VALID_ICONS = new Set(['finder', 'mail', 'notes', 'photos', 'preview', 'terminal']);

async function copyText(str) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try { await navigator.clipboard.writeText(str); return true; } catch { /* fallback */ }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', '');
    ta.className = 'sr-only';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

function openWindow(id, lang) {
  const detail = lang ? { id, lang } : { id };
  window.dispatchEvent(new CustomEvent('window:open', { detail }));
}

/* ---------- Toast notification manager ---------- */
let toastBound = false;
function initToast() {
  if (toastBound) return;
  toastBound = true;
  const stack = h('div.toast-stack', {
    role: 'region',
    'aria-live': 'polite',
    'aria-atomic': 'false',
    'i18n:aria-label': UI.toastRegion,
  });
  document.body.append(stack);
  const items = [];

  window.addEventListener('toast', (e) => {
    const { title = '', body = '', icon = 'mail' } = e.detail || {};
    const safeIcon = VALID_ICONS.has(icon) ? icon : 'mail';
    let remaining = 4000;
    let startedAt = 0;
    let timer = null;
    let closed = false;

    const closeBtn = h('button.toast__close', {
      type: 'button',
      'aria-label': tr(UI.toastClose),
      on: { click: (ev) => { ev.stopPropagation(); dismiss(); } },
    }, '×');

    const el = h('div.toast', {
      role: 'status',
      on: {
        click: () => dismiss(),
        pointerenter: () => pause(),
        pointerleave: () => resume(),
        focusin: () => pause(),
        focusout: () => resume(),
      },
    },
      h('img.toast__icon', { src: `assets/icons/${safeIcon}.png`, alt: '', width: 34, height: 34, decoding: 'async' }),
      h('div.toast__content', {},
        h('div.toast__head', {},
          h('strong.toast__title', {}, title),
          h('span.toast__time', {}, tr(UI.toastNow)),
        ),
        body ? h('p.toast__body', {}, body) : null,
      ),
      closeBtn,
    );

    const start = () => {
      if (closed) return;
      clearTimeout(timer);
      startedAt = Date.now();
      timer = setTimeout(dismiss, remaining);
    };
    const pause = () => {
      if (closed || !timer) return;
      clearTimeout(timer);
      timer = null;
      remaining = Math.max(400, remaining - (Date.now() - startedAt));
    };
    const resume = () => { if (!closed && !timer) start(); };
    const dismiss = () => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      const i = items.indexOf(entry);
      if (i !== -1) items.splice(i, 1);
      el.classList.remove('is-shown');
      el.classList.add('is-leaving');
      const done = () => el.remove();
      el.addEventListener('transitionend', done, { once: true });
      setTimeout(done, reduced() ? 60 : 380);
    };

    const entry = { dismiss };
    items.unshift(entry);
    stack.prepend(el);
    while (items.length > 3) items.pop()?.dismiss();

    requestAnimationFrame(() => requestAnimationFrame(() => { if (!closed) el.classList.add('is-shown'); }));
    start();
  });
}

/* ---------- Theme management with circular View Transition ---------- */
function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function applyTheme(next) {
  document.documentElement.setAttribute('data-theme', next);
  try { localStorage.setItem('lincy.theme', next); } catch { /* ignore */ }
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', next === 'dark' ? '#0A0A0A' : '#FFFFFF');
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
}

function toggleTheme(originEl) {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  if (!reduced() && typeof document.startViewTransition === 'function') {
    const r = originEl?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : window.innerWidth - 60;
    const y = r ? r.top + r.height / 2 : 26;
    const maxDist = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.style.setProperty('--vt-x', `${x.toFixed(1)}px`);
    root.style.setProperty('--vt-y', `${y.toFixed(1)}px`);
    root.style.setProperty('--vt-r', `${Math.ceil(maxDist)}px`);
    document.startViewTransition(() => applyTheme(next));
  } else {
    applyTheme(next);
  }
}

/* ---------- Header ---------- */
function initHeader() {
  const header = document.getElementById('site-header');
  const timeEl = document.getElementById('header-time');
  const themeBtn = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  const langGroup = document.querySelector('.lang-toggle');
  const langBtns = [...document.querySelectorAll('.lang-toggle__btn')];

  // Scroll hairline
  const onScroll = () => header?.classList.toggle('is-scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Brand aria label
  const brand = document.querySelector('.brand');
  if (brand) bindAttr(brand, 'aria-label', UI.brandLabel);

  // Mulhouse live clock
  if (timeEl) {
    const fmt = new Intl.DateTimeFormat('fr-FR', {
      timeZone: PROFILE.timeZone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const tick = () => { timeEl.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  // Language toggle
  if (langGroup) bindAttr(langGroup, 'aria-label', UI.langSwitch);
  const syncLang = (lang) => {
    document.title = tr(UI.pageTitle);
    langBtns.forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === lang ? 'true' : 'false'));
  };
  langBtns.forEach((btn) => btn.addEventListener('click', () => setLang(btn.dataset.lang)));
  syncLang(getLang());
  onLang(syncLang);

  // Theme toggle
  const syncTheme = () => {
    const dark = currentTheme() === 'dark';
    if (themeLabel) themeLabel.textContent = tr(dark ? UI.themeToLight : UI.themeToDark);
    if (themeBtn) themeBtn.setAttribute('aria-label', tr(dark ? UI.themeAriaToLight : UI.themeAriaToDark));
  };
  themeBtn?.addEventListener('click', () => toggleTheme(themeBtn));
  window.addEventListener('themechange', syncTheme);
  onLang(syncTheme);
  syncTheme();

  // Expose theme setter for Terminal `theme light|dark`
  window.addEventListener('theme:set', (e) => {
    const next = e.detail?.theme;
    if (next === 'light' || next === 'dark') {
      if (next !== currentTheme()) toggleTheme(themeBtn);
    }
  });
}

/* ---------- Static data-i18n bindings ---------- */
function bindStaticCopy() {
  const MAP = {
    skip: UI.skip,
    'intro.status': INTRO.status,
    'intro.border': INTRO.border,
    'intro.sub': INTRO.sub,
    'intro.ctaCv': INTRO.ctaCv,
    'intro.ctaTerm': INTRO.ctaTerm,
    'project.label': PROJECT.label,
    'project.statusMeta': PROJECT.statusMeta,
    'photos.label': PHOTOS_META.label,
    'photos.count': PHOTOS_META.count,
    'bg.label': BACKGROUND.label,
    'contact.label': CONTACT.label,
    'footer.legal': FOOTER.legal,
    'footer.privacy': FOOTER.privacy,
  };
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const entry = MAP[el.dataset.i18n];
    if (entry) bindText(el, entry);
  });
  // Chaque langue a sa propre ancre sur la page des mentions légales.
  const privacy = document.querySelector('[data-i18n="footer.privacy"]');
  if (privacy) bindAttr(privacy, 'href', { fr: 'mentions-legales#confidentialite', en: 'mentions-legales#privacy' });
}

/* ---------- Intro ---------- */
function initIntro() {
  const titleEl = document.getElementById('intro-title');
  if (titleEl) {
    splitWords(titleEl, tr(INTRO.headline));
    onLang(() => {
      titleEl.classList.remove('is-in');
      splitWords(titleEl, tr(INTRO.headline));
      requestAnimationFrame(() => requestAnimationFrame(() => titleEl.classList.add('is-in')));
    });
    // Trigger crisp cascade immediately on load
    requestAnimationFrame(() => requestAnimationFrame(() => titleEl.classList.add('is-in')));
  }

  // Portrait hero: develop the print once the image is decoded, then gentle scroll drift.
  const hero = document.getElementById('intro');
  const img = document.getElementById('hero-img');
  if (img) bindAttr(img, 'alt', INTRO.portraitAlt);
  if (hero) {
    const show = () => requestAnimationFrame(() => hero.classList.add('is-in'));
    const photo = document.getElementById('hero-portrait');
    // Depth version of the print (WebGL); the plain <img> develops instead when it cannot run.
    const develop = async () => {
      if (!reduced() && img?.naturalWidth && photo) {
        try {
          const { init } = await import('./sections/hero3d.js');
          if (await init({ hero, photo, img })) {
            // the long take: street → particles → vial
            const { createFlight } = await import('./sections/flight.js');
            const { stage } = await import('./gl/stage.js');
            const link = () => { try { createFlight(); } catch (err) { console.warn('[flight] skipped', err); } };
            if (stage.vial) link(); else window.addEventListener('vial:ready', link, { once: true });
            window.dispatchEvent(new Event('hero:ready'));
          }
        } catch (err) {
          hero.classList.remove('is-gl');
          console.warn('[hero3d] fallback to the still print', err);
        }
      }
      show();
    };
    if (!img || img.complete) develop();
    else {
      img.addEventListener('load', develop, { once: true });
      img.addEventListener('error', show, { once: true });
    }
    const header = document.getElementById('site-header');
    const syncHeader = () => {
      const limit = hero.offsetHeight - (header?.offsetHeight || 52) - 8;
      header?.classList.toggle('on-hero', window.scrollY < limit);
    };
    window.addEventListener('scroll', syncHeader, { passive: true });
    window.addEventListener('resize', syncHeader, { passive: true });
    syncHeader();
    if (!reduced()) {
      const portrait = document.getElementById('hero-portrait');
      let last = -1;
      const onScroll = () => {
        const y = Math.min(window.scrollY, window.innerHeight);
        if (y === last) return;
        last = y;
        portrait?.style.setProperty('--hero-py', `${(y * 0.18).toFixed(1)}px`);
      };
      window.addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });
      onScroll();
    }
  }

  const track = document.getElementById('hero-track');
  if (track) {
    const run = () => INTRO.ticker.flatMap((t) => [h('span', {}, t), h('span.sep', {}, '·')]);
    track.replaceChildren(...run(), ...run());
  }

  const cvBtn = document.getElementById('btn-open-cv');
  const termBtn = document.getElementById('btn-open-terminal');
  const emailBtn = document.getElementById('btn-copy-intro-email');

  cvBtn?.addEventListener('click', () => openWindow('cv'));
  termBtn?.addEventListener('click', () => openWindow('terminal'));

  if (emailBtn) {
    bindAttr(emailBtn, 'aria-label', INTRO.copyAria);
    emailBtn.addEventListener('click', async () => {
      const ok = await copyText(PROFILE.email);
      toast({
        title: tr(ok ? UI.copiedTitle : UI.copyFailedTitle),
        body: PROFILE.email,
        icon: 'mail',
      });
    });
  }
}

/* ---------- Parcours ---------- */
function initParcours() {
  const root = document.getElementById('parcours-root');
  if (!root) return;

  const list = h('div.parcours-list', { 'data-stagger': '' }, BACKGROUND.rows.map((r) =>
    h('div.parcours-row', { 'data-reveal': 'fold' },
      h('span.parcours-row__date.mono', { text: r.date }),
      h('div.parcours-row__main', {},
        h('span.parcours-row__title', { text: r.title }),
        h('span.parcours-row__detail', { text: r.detail }),
      ),
    ),
  ));

  const cols = h('div.parcours-cols', { 'data-stagger': '' }, BACKGROUND.cols.map((c) =>
    h('div.parcours-col', { 'data-reveal': 'fold' },
      h('h3.label', { text: c.label }),
      h('p.parcours-col__text', { text: c.text }),
    ),
  ));

  root.replaceChildren(list, cols);
}

/* ---------- Contact ---------- */
function initContact() {
  const root = document.getElementById('contact-root');
  if (!root) return;

  const badge = h('span.contact-email__badge', { text: CONTACT.copy });
  let timer = null;

  const emailBtn = h('button.contact-email', {
    type: 'button',
    'i18n:aria-label': CONTACT.copyAria,
    on: {
      click: async () => {
        const ok = await copyText(PROFILE.email);
        emailBtn.classList.add('is-copied');
        badge.textContent = tr(CONTACT.copied);
        clearTimeout(timer);
        timer = setTimeout(() => {
          emailBtn.classList.remove('is-copied');
          badge.textContent = tr(CONTACT.copy);
        }, 2200);
        toast({
          title: tr(ok ? UI.copiedTitle : UI.copyFailedTitle),
          body: PROFILE.email,
          icon: 'mail',
        });
      },
    },
  },
    h('span.contact-email__addr', {}, PROFILE.email),
    badge,
  );

  onLang(() => {
    badge.textContent = tr(emailBtn.classList.contains('is-copied') ? CONTACT.copied : CONTACT.copy);
  });

  const links = h('div.contact-links', {},
    h('a.link-line', { href: `mailto:${PROFILE.email}`, text: CONTACT.write }),
    h('a.link-line', { href: PROFILE.githubUrl, target: '_blank', rel: 'noopener', text: CONTACT.github }),
    h('button.link-line', { type: 'button', text: CONTACT.cv, on: { click: () => openWindow('cv') } }),
    h('button.link-line', { type: 'button', text: CONTACT.terminal, on: { click: () => openWindow('terminal') } }),
  );

  const slot = h('div.contact-card');
  root.replaceChildren(h('div.contact-body', {},
    h('p.contact-lead', { text: CONTACT.lead }),
    emailBtn,
    links,
  ), slot);

  import('./sections/card.js')
    .then(({ createCard }) => slot.append(createCard()))
    .catch((err) => { slot.remove(); console.warn('[card] skipped', err); });
}

export function initPage() {
  initToast();
  initHeader();
  bindStaticCopy();
  initIntro();
  initParcours();
  initContact();
}
