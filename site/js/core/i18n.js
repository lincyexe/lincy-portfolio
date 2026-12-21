// Lincy — i18n. Owned by the integrator.
// Usage: tr({ fr: '…', en: '…' }) → string for the current language.
//        bindText(el, { fr, en }) → sets text now and on every language change (no DOM rebuild).
//        bindAttr(el, 'aria-label', { fr, en })
//        onLang(cb) → cb(lang) on change. setLang('en').
const KEY = 'lincy.lang';
const SUPPORTED = ['fr', 'en'];

function detect() {
  const q = new URLSearchParams(location.search).get('lang');
  if (SUPPORTED.includes(q)) return q;
  try {
    const s = localStorage.getItem(KEY);
    if (SUPPORTED.includes(s)) return s;
  } catch { /* storage blocked */ }
  return (navigator.language || 'fr').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

let lang = detect();
document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLang(next) {
  if (!SUPPORTED.includes(next) || next === lang) return;
  lang = next;
  document.documentElement.lang = lang;
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  const url = new URL(location.href);
  url.searchParams.set('lang', lang);
  history.replaceState(history.state, '', url);
  window.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

export function onLang(cb) {
  const fn = (e) => cb(e.detail.lang);
  window.addEventListener('langchange', fn);
  return () => window.removeEventListener('langchange', fn);
}

export const tr = (o) => (o == null ? '' : typeof o === 'string' ? o : (o[lang] ?? o.fr ?? ''));

export function bindText(el, o) {
  el.textContent = tr(o);
  onLang(() => { el.textContent = tr(o); });
  return el;
}

export function bindAttr(el, attr, o) {
  el.setAttribute(attr, tr(o));
  onLang(() => el.setAttribute(attr, tr(o)));
  return el;
}

// Locale-aware formatting helpers
export const locale = () => (lang === 'fr' ? 'fr-FR' : 'en-GB');
