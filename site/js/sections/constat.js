// Lincy — 01 / Projets : « Constat », sous « La révolution du 3 points ». Même fiche et mêmes styles (trois-points.css).
import { h } from '../core/dom.js';
import { CONSTAT as P } from '../content.js';

export function init(root) {
  if (!root || root.querySelector('.ct')) return;

  const sizes = '(max-width: 1039px) min(92vw, 640px), 520px';
  const shot = h('div.pl-shot.is-active', {},
    h('picture', {},
      h('source', { type: 'image/webp', 'i18n:srcset': P.shot.webp, sizes }),
      h('img', { width: 1280, height: 800, loading: 'lazy', decoding: 'async', 'i18n:src': P.shot.jpg, 'i18n:alt': P.shot.alt }),
    ),
  );

  const win = h('a.pl-win.tp-win', { 'i18n:href': P.href, target: '_blank', rel: 'noopener', 'data-reveal': 'up' },
    h('span.pl-win__bar', { 'aria-hidden': 'true' },
      h('span.pl-win__dots', {}, h('i'), h('i'), h('i')),
      h('span.pl-win__title.mono', { text: P.windowTitle }),
    ),
    h('span.pl-viewport', {}, shot),
  );

  const text = h('div.pl-text', { 'data-stagger': '' },
    h('h3.pl-title#ct-title', { 'data-reveal': 'up', text: P.title }),
    h('p.pl-summary', { 'data-reveal': 'up', text: P.summary }),
    h('p.pl-stack.mono', { 'data-reveal': 'up' }, P.stack),
    h('p.tp-links', { 'data-reveal': 'up' },
      h('a.tp-link', { 'i18n:href': P.href, target: '_blank', rel: 'noopener', text: P.open }),
      h('a.tp-link.tp-link--quiet', { href: P.repo, target: '_blank', rel: 'noopener', text: P.code }),
    ),
  );

  const mod = h('article.pl.tp.ct', { 'aria-labelledby': 'ct-title' }, h('div.pl-media', {}, win), text);
  mod.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') mod.classList.add('is-touched'); });
  root.append(mod);
  return mod;
}
