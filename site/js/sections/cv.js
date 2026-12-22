// Preview / CV content mounted inside the floating macOS Preview window (windows.js).
// Strict CSP: only seg.style.setProperty('--seg-i', ...).
import { h, s } from '../core/dom.js';
import { getLang, onLang, tr } from '../core/i18n.js';
import { reduced } from '../core/motion.js';

const TURN_MS = 620;

const DOCS = [
  {
    id: 'fr',
    code: 'FR',
    filename: 'CV-Lincy-FR.pdf',
    pdf: 'assets/cv/cv-fr.pdf',
    img620: 'assets/cv/previews/cv-fr-620.webp',
    img1240: 'assets/cv/previews/cv-fr-1240.webp',
    meta: { fr: 'Français · PDF · 1 page', en: 'French · PDF · 1 page' },
    alt: {
      fr: 'Aperçu de la première page du CV de Lincy en français',
      en: 'First page preview of Lincy’s résumé in French',
    },
  },
  {
    id: 'en',
    code: 'EN',
    filename: 'CV-Lincy-EN.pdf',
    pdf: 'assets/cv/cv-en.pdf',
    img620: 'assets/cv/previews/cv-en-620.webp',
    img1240: 'assets/cv/previews/cv-en-1240.webp',
    meta: { fr: 'Anglais · PDF · 1 page', en: 'English · PDF · 1 page' },
    alt: {
      fr: 'Aperçu de la première page du CV de Lincy en anglais',
      en: 'First page preview of Lincy’s résumé in English',
    },
  },
  {
    id: 'de',
    code: 'DE',
    filename: 'CV-Lincy-DE.pdf',
    pdf: 'assets/cv/cv-de.pdf',
    img620: 'assets/cv/previews/cv-de-620.webp',
    img1240: 'assets/cv/previews/cv-de-1240.webp',
    meta: { fr: 'Allemand · PDF · 1 page', en: 'German · PDF · 1 page' },
    alt: {
      fr: 'Aperçu de la première page du CV de Lincy en allemand',
      en: 'First page preview of Lincy’s résumé in German',
    },
  },
];

function downloadIcon() {
  return s(
    'svg',
    {
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    s('path', { d: 'M8 2.5v7.75' }),
    s('path', { d: 'M4.75 7.5 8 10.75 11.25 7.5' }),
    s('path', { d: 'M3 13.25h10' }),
  );
}

function externalIcon() {
  return s(
    'svg',
    {
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
    },
    s('path', { d: 'M6 3.5h6.5V10' }),
    s('path', { d: 'M12.5 3.5 6.5 9.5' }),
    s('path', { d: 'M11 11.5v1a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h1' }),
  );
}

function indexForLang(lang) {
  const idx = DOCS.findIndex((d) => d.id === lang);
  return idx >= 0 ? idx : -1;
}

export function mount(bodyEl, ctx = {}) {
  const initialLang = indexForLang(ctx.lang);
  let activeIdx = initialLang >= 0 ? initialLang : (getLang() === 'en' ? 1 : 0);
  let userPicked = Boolean(ctx.lang && initialLang >= 0);

  // Segmented control (accessible tablist)
  const segThumb = h('span.cv__seg-thumb', { 'aria-hidden': 'true' });
  const tabs = [];
  const seg = h(
    'div.cv__seg',
    {
      role: 'tablist',
      'i18n:aria-label': { fr: 'Langue du CV', en: 'Résumé language' },
    },
    segThumb,
  );
  seg.style.setProperty('--seg-i', String(activeIdx));

  // Action buttons
  const downloadBtn = h(
    'a.cv__btn.cv__btn--primary',
    {
      href: DOCS[activeIdx].pdf,
      download: DOCS[activeIdx].filename,
    },
    downloadIcon(),
    h('span', { text: { fr: 'Télécharger', en: 'Download' } }),
  );

  const openBtn = h(
    'a.cv__btn',
    {
      href: DOCS[activeIdx].pdf,
      target: '_blank',
      rel: 'noopener',
    },
    h('span', { text: { fr: 'Ouvrir', en: 'Open' } }),
    externalIcon(),
  );

  const toolbar = h(
    'div.cv__toolbar',
    {},
    seg,
    h('div.cv__actions', {}, downloadBtn, openBtn),
  );

  // Stage displaying stacked A4 sheets, turned like real pages
  const stage = h(
    'div.cv__stage',
    {
      id: 'cv-panel',
      role: 'tabpanel',
      'aria-labelledby': `cv-tab-${DOCS[activeIdx].id}`,
    },
  );

  const sheets = [];
  DOCS.forEach((doc, i) => {
    const img = h('img.cv__img', {
      src: doc.img620,
      srcset: `${doc.img620} 620w, ${doc.img1240} 1240w`,
      sizes: '(max-width: 767px) 86vw, 560px',
      width: 1240,
      height: 1755,
      decoding: 'async',
      alt: tr(doc.alt),
    });

    const paper = h(
      'figure.cv__paper',
      {
        dataset: { doc: doc.id, active: i === activeIdx ? 'true' : 'false' },
        'aria-hidden': i === activeIdx ? 'false' : 'true',
      },
      img,
    );
    sheets.push({ paper, img, doc });
    stage.append(paper);
  });

  const metaEl = h('p.cv__meta', {}, tr(DOCS[activeIdx].meta));
  const canvas = h('div.cv__canvas', {}, stage, metaEl);
  const root = h('div.cv', {}, toolbar, canvas);
  bodyEl.replaceChildren(root);

  function updateTitle() {
    const doc = DOCS[activeIdx];
    ctx.setTitle?.(`${doc.filename} — ${tr({ fr: 'Aperçu', en: 'Preview' })}`);
  }

  // Page turn around the left hinge: forward lifts the old sheet away,
  // backward lays the new one back down. The sheet underneath gets a light shadow.
  let turn = [];
  function endTurn() {
    turn.forEach((a) => a.cancel());
    turn = [];
    stage.classList.remove('is-turning');
  }

  function turnPage(from, to) {
    endTurn();
    if (from === to || reduced() || !stage.offsetParent) return;
    const forward = to > from;
    const top = sheets[forward ? from : to].paper;
    const under = sheets[forward ? to : from].paper;
    const flat = { transform: 'perspective(1800px) rotateY(0deg)', opacity: 1, visibility: 'visible', zIndex: 2 };
    const away = { ...flat, transform: 'perspective(1800px) rotateY(-100deg)', opacity: 0 };
    const mid = { transform: 'perspective(1800px) rotateY(-75deg)', opacity: 1, visibility: 'visible', zIndex: 2 };
    const frames = [flat, { ...mid, offset: 0.75 }, away];
    const timing = { duration: TURN_MS, easing: 'cubic-bezier(.45, .05, .35, 1)' };
    const shade = [{ opacity: 0.22 }, { opacity: 0 }];
    stage.classList.add('is-turning');
    turn = [
      top.animate(forward ? frames : [away, { ...mid, offset: 0.25 }, flat], timing),
      under.animate([{ opacity: 1, visibility: 'visible' }, { opacity: 1, visibility: 'visible' }], timing),
      under.animate(forward ? shade : [...shade].reverse(), { ...timing, pseudoElement: '::after' }),
    ];
    turn[0].onfinish = endTurn;
  }

  function select(idx, { focusTab = false, fromUser = false } = {}) {
    if (idx < 0 || idx >= DOCS.length) return;
    if (fromUser) userPicked = true;
    const previous = activeIdx;
    activeIdx = idx;
    const doc = DOCS[activeIdx];

    seg.style.setProperty('--seg-i', String(activeIdx));
    tabs.forEach((tab, i) => {
      const selected = i === activeIdx;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.setAttribute('tabindex', selected ? '0' : '-1');
    });
    if (focusTab) tabs[activeIdx].focus();

    stage.setAttribute('aria-labelledby', `cv-tab-${doc.id}`);
    downloadBtn.setAttribute('href', doc.pdf);
    downloadBtn.setAttribute('download', doc.filename);
    openBtn.setAttribute('href', doc.pdf);
    metaEl.textContent = tr(doc.meta);

    sheets.forEach(({ paper, img, doc: item }, i) => {
      const isCurrent = i === activeIdx;
      paper.dataset.active = isCurrent ? 'true' : 'false';
      paper.setAttribute('aria-hidden', isCurrent ? 'false' : 'true');
      img.alt = tr(item.alt);
    });

    updateTitle();
    if (previous !== idx) turnPage(previous, idx);
  }

  DOCS.forEach((doc, i) => {
    const selected = i === activeIdx;
    const tab = h(
      'button.cv__seg-btn',
      {
        id: `cv-tab-${doc.id}`,
        type: 'button',
        role: 'tab',
        'aria-selected': selected ? 'true' : 'false',
        'aria-controls': 'cv-panel',
        tabindex: selected ? '0' : '-1',
        on: {
          click: () => select(i, { fromUser: true }),
          keydown: (e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              select((i + 1) % DOCS.length, { focusTab: true, fromUser: true });
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              select((i - 1 + DOCS.length) % DOCS.length, { focusTab: true, fromUser: true });
            } else if (e.key === 'Home') {
              e.preventDefault();
              select(0, { focusTab: true, fromUser: true });
            } else if (e.key === 'End') {
              e.preventDefault();
              select(DOCS.length - 1, { focusTab: true, fromUser: true });
            }
          },
        },
      },
      doc.code,
    );
    tabs.push(tab);
    seg.append(tab);
  });

  updateTitle();

  onLang((nextLang) => {
    if (!userPicked) {
      select(nextLang === 'en' ? 1 : 0, { fromUser: false });
    } else {
      metaEl.textContent = tr(DOCS[activeIdx].meta);
      sheets.forEach(({ img, doc: item }) => { img.alt = tr(item.alt); });
      updateTitle();
    }
  });

  return {
    onOpen(opts = {}) {
      const requested = indexForLang(opts?.lang);
      if (requested >= 0) {
        select(requested, { fromUser: true });
      } else if (!userPicked) {
        select(getLang() === 'en' ? 1 : 0, { fromUser: false });
      } else {
        updateTitle();
      }
      tabs[activeIdx]?.focus({ preventScroll: true });
    },
  };
}
