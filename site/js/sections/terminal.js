// Terminal content mounted inside the floating macOS Terminal window (windows.js).
// Facts: DESIGN.md §6 only. DOM-built output (never innerHTML); past output keeps its language.
import { h, toast } from '../core/dom.js';
import { tr, getLang, setLang, locale } from '../core/i18n.js';
import { reduced, finePointer, scrollToId, ticker } from '../core/motion.js';

const EMAIL = 'leo.lincy-garcia@epitech.eu';
const GITHUB = 'https://github.com/lincyexe';
const USER = 'lincy@mulhouse';
const WINDOW_TITLE = 'lincy — zsh — 80×24';

const LS_ENTRIES = [
  { label: 'intro/', cmd: 'open intro', type: 'dir' },
  { label: 'projet/', cmd: 'open projet', type: 'dir' },
  { label: 'photos/', cmd: 'open photos', type: 'dir' },
  { label: 'parcours/', cmd: 'open parcours', type: 'dir' },
  { label: 'contact/', cmd: 'open contact', type: 'dir' },
  { label: 'cv.pdf', cmd: 'cv', type: 'file' },
];

const OPEN_MAP = {
  intro: 'intro', home: 'intro', accueil: 'intro',
  projet: 'projet', projets: 'projet', project: 'projet', projects: 'projet',
  photos: 'photos',
  parcours: 'parcours', about: 'parcours', 'a-propos': 'parcours', apropos: 'parcours',
  contact: 'contact',
};
const OPEN_ARGS = ['intro', 'projet', 'photos', 'parcours', 'contact'];

// canonical command → { names (visible, completable), aliases (accepted only), args (completion) }
const CMDS = {
  help: { names: ['help'], aliases: ['aide', '?'] },
  whoami: { names: ['whoami'] },
  projet: { names: ['projet', 'project'], aliases: ['projets', 'projects'] },
  photos: { names: ['photos'] },
  cv: { names: ['cv'], args: ['fr', 'en', 'de'] },
  contact: { names: ['contact'] },
  langues: { names: ['langues', 'languages'] },
  stack: { names: ['stack'] },
  parcours: { names: ['parcours', 'about'] },
  open: { names: ['open'], aliases: ['ouvrir'], args: OPEN_ARGS },
  theme: { names: ['theme'], args: ['light', 'dark'] },
  lang: { names: ['lang'], args: ['fr', 'en'] },
  date: { names: ['date'] },
  donut: { names: ['donut'] },
  ls: { names: ['ls'] },
  clear: { names: ['clear'], aliases: ['cls'] },
};

const ALIAS = new Map();
const NAMES = [];
for (const [key, c] of Object.entries(CMDS)) {
  for (const n of [...c.names, ...(c.aliases || [])]) ALIAS.set(n, key);
  NAMES.push(...c.names);
}

const CHIP_CMDS = ['help', 'whoami', 'projet', 'cv', 'contact', 'donut'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lcp = (list) => list.reduce((a, b) => {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(0, i);
});

// The spinning torus of donut.c: A and B are the two rotation angles.
function donutFrame(A, B, cols, rows) {
  const chars = '.,-~:;=!*#$@';
  const cells = new Array(cols * rows).fill(' ');
  const depth = new Float32Array(cols * rows);
  const ky = rows * 0.68;
  const kx = ky * 2; // character cells are about twice as tall as wide
  const cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
  for (let j = 0; j < 6.28; j += 0.07) {
    const ct = Math.cos(j), st = Math.sin(j);
    for (let i = 0; i < 6.28; i += 0.02) {
      const cp = Math.cos(i), sp = Math.sin(i);
      const h = ct + 2;
      const ooz = 1 / (sp * h * sA + st * cA + 5);
      const t = sp * h * cA - st * sA;
      const x = Math.floor(cols / 2 + kx * ooz * (cp * h * cB - t * sB));
      const y = Math.floor(rows / 2 + ky * ooz * (cp * h * sB + t * cB));
      const o = x + cols * y;
      if (x < 0 || x >= cols || y < 0 || y >= rows || ooz <= depth[o]) continue;
      const lum = Math.floor(8 * ((st * sA - sp * ct * cA) * cB - sp * ct * sA - st * cA - cp * ct * sB));
      depth[o] = ooz;
      cells[o] = chars[Math.max(0, lum)];
    }
  }
  let text = '';
  for (let r = 0; r < rows; r++) text += `${cells.slice(r * cols, (r + 1) * cols).join('')}\n`;
  return text.slice(0, -1);
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
  try {
    const ta = h('textarea', { 'aria-hidden': 'true', tabindex: '-1', readonly: '' });
    ta.className = 'sr-only';
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export function mount(bodyEl, ctx = {}) {
  ctx.setTitle?.(WINDOW_TITLE);

  const log = h('div.term__log', {
    role: 'log',
    'aria-live': 'polite',
    'aria-relevant': 'additions',
    'i18n:aria-label': { fr: 'Sortie du terminal', en: 'Terminal output' },
  });

  const input = h('input.term__input#term-input', {
    type: 'text',
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'send',
    inputmode: 'text',
    'aria-describedby': 'term-hint',
  });

  const promptEl = () => h('span.term__prompt', { 'aria-hidden': 'true' },
    h('span.term__user', {}, USER),
    ' ',
    h('span.term__cwd', {}, '~'),
    ' ',
    h('span.term__sign', {}, '%'),
    ' ',
  );

  const form = h('form.term__form', { novalidate: '' },
    h('label.sr-only', { for: 'term-input', text: { fr: 'Saisir une commande', en: 'Enter a command' } }),
    promptEl(),
    input,
  );

  const scroller = h('div.term__body', {}, log, form);

  const hint = h('p.sr-only#term-hint', {
    text: {
      fr: 'Tapez help pour la liste des commandes. Tab complète, flèches haut et bas parcourent l’historique. Échap vide la ligne puis retire le focus.',
      en: 'Type help for the list of commands. Tab completes; up and down arrows browse history. Escape clears the line then blurs focus.',
    },
  });

  const chips = h('div.term__chips', {
    role: 'group',
    'i18n:aria-label': { fr: 'Commandes suggérées', en: 'Suggested commands' },
  },
  ...CHIP_CMDS.map((cmd) => h('button.term__chip', {
    type: 'button',
    on: { click: () => typeAndRun(cmd, { focus: true }) },
  }, cmd)),
  );

  const root = h('div.term', {}, scroller, chips, hint);
  bodyEl.replaceChildren(root);

  /* ---------- output helpers ---------- */
  const toBottom = () => { scroller.scrollTop = scroller.scrollHeight; };

  const out = (...nodes) => {
    const block = h('div.term__block', {}, nodes);
    [...block.children].forEach((c, i) => c.style.setProperty('--i', String(Math.min(i, 14))));
    log.append(block);
    toBottom();
    return block;
  };

  const line = (content, cls = '') => h(cls ? `div.term__line.${cls}` : 'div.term__line', {}, content);

  const echo = (text) => {
    log.append(h('div.term__block', {}, h('div.term__line.term__echo', {}, promptEl(), h('span.term__cmdtext', {}, text))));
    toBottom();
  };

  const cmdBtn = (cmd, label = cmd) => h('button.term__cmd', {
    type: 'button',
    on: { click: () => typeAndRun(cmd, { focus: true }) },
  }, label);

  const extLink = (href, label) => h('a.term__link', { href, target: '_blank', rel: 'noopener' }, label);
  const dim = (s) => h('span.term__dim', {}, s);
  const table = (rows) => h('div.term__table', {}, rows.map(([a, b]) => [h('div.term__key', {}, a), h('div.term__val', {}, b)]));

  /* ---------- banner ---------- */
  log.append(h('div.term__block', {}, line(h('span.term__dim', {
    text: {
      fr: 'Portfolio de Lincy — tapez help pour la liste des commandes.',
      en: 'Lincy’s portfolio — type help for the list of commands.',
    },
  }))));

  /* ---------- donut animation ---------- */
  const DONUT_MS = 30000;
  const FRAME_MS = 1000 / 30;
  let donut = null; // { pre, cols, rows, A, B, spent, last, stop }

  const drawDonut = (d) => { d.pre.textContent = donutFrame(d.A, d.B, d.cols, d.rows); };

  function donutStep(t) {
    const d = donut;
    if (!d) return;
    if (!d.last) { d.last = t; return; }
    const dt = t - d.last;
    if (dt < FRAME_MS - 2) return;
    d.last = t;
    d.spent += Math.min(dt, 100);
    d.A += 0.07;
    d.B += 0.035;
    drawDonut(d);
    if (d.spent >= DONUT_MS) stopDonut();
  }

  function pauseDonut(paused) {
    if (!donut) return;
    if (paused) {
      donut.stop?.();
      donut.stop = null;
    } else if (!donut.stop) {
      donut.last = 0;
      donut.stop = ticker(donutStep);
    }
  }

  // The last frame stays in the history
  function stopDonut() {
    pauseDonut(true);
    donut = null;
  }

  window.addEventListener('window:state', (e) => {
    if (e.detail?.id !== 'terminal') return;
    if (!e.detail.open) stopDonut();
    else pauseDonut(e.detail.minimized);
  });

  // Ctrl+C also works when the focus is elsewhere in the terminal
  root.addEventListener('keydown', (e) => {
    if (!donut || e.target === input || !e.ctrlKey || e.key.toLowerCase() !== 'c') return;
    if (!String(getSelection() || '')) stopDonut();
  });

  /* ---------- commands ---------- */
  const H = {
    help() {
      const L = (fr, en) => tr({ fr, en });
      const rows = [
        ['help', L('cette aide', 'show this help')],
        ['whoami', L('qui je suis', 'who I am')],
        ['projet', L('ce que je construis', 'what I build')],
        ['photos', L('mes photos de voyage', 'travel photos')],
        ['cv [fr|en|de]', L('ouvrir le CV dans Aperçu', 'open the résumé in Preview')],
        ['contact', L('email et GitHub', 'email and GitHub')],
        [getLang() === 'fr' ? 'langues' : 'languages', L('langues parlées', 'spoken languages')],
        ['stack', L('outils et technologies', 'tools and technologies')],
        ['parcours', L('formation et parcours', 'education and background')],
        ['open <section>', L('aller à une section', 'jump to a section')],
        ['theme light|dark', L('changer le thème noir/blanc', 'switch light/dark theme')],
        ['lang fr|en', L('changer la langue', 'switch language')],
        ['date', L('heure à Mulhouse', 'time in Mulhouse')],
        ['donut', L('un donut en 3D, comme donut.c', 'a 3D donut, donut.c style')],
        ['ls', L('lister les sections', 'list the sections')],
        ['clear', L('effacer l’écran (Ctrl+L)', 'clear the screen (Ctrl+L)')],
      ];
      out(
        line(tr({ fr: 'Commandes disponibles', en: 'Available commands' }), 'term__head'),
        table(rows.map(([c, d]) => [cmdBtn(c.split(' ')[0], c), d])),
      );
    },

    whoami() {
      out(
        line('Lincy', 'term__strong'),
        line(tr({
          fr: 'Étudiant en 1re année du Programme Grande École d’Epitech, à Mulhouse (47.75°N 7.34°E).',
          en: 'First-year student in Epitech’s Grande École Programme, in Mulhouse (47.75°N 7.34°E).',
        })),
        line(tr({
          fr: 'Je cherche un stage en programmation : juillet – décembre 2027.',
          en: 'Looking for a programming internship: July – December 2027.',
        })),
        line([
          dim(tr({ fr: 'Essayez ', en: 'Try ' })),
          cmdBtn('projet'),
          dim(', '),
          cmdBtn('cv'),
          dim(tr({ fr: ' ou ', en: ' or ' })),
          cmdBtn('contact'),
          dim('.'),
        ]),
      );
    },

    projet() {
      out(
        line('PharmaLincy', 'term__strong'),
        line(tr({
          fr: 'Terminé (6 étapes sur 6) : analyse de données de santé publiques autour de Cosentyx® (psoriasis) — Python, pandas, OpenFDA, ClinicalTrials.gov et Open Medic.',
          en: 'Completed (6 of 6 steps): analysing public health data around Cosentyx® (psoriasis) — Python, pandas, OpenFDA, ClinicalTrials.gov and Open Medic.',
        })),
        line(tr({
          fr: 'Site vitrine 3D en Three.js et D3, avec 9 graphiques interactifs et de vraies structures de protéines.',
          en: '3D showcase site built with Three.js and D3, featuring 9 interactive charts and real protein structures.',
        })),
        line(tr({
          fr: 'Règle du projet : « séparer ce que les données montrent de ce qu’elles prouvent ».',
          en: 'Project rule: “separate what the data shows from what it proves.”',
        })),
        line(dim(tr({
          fr: 'Projet étudiant indépendant, non affilié à Novartis. Ceci n’est pas un conseil médical.',
          en: 'Independent student project, not affiliated with Novartis. Not medical advice.',
        }))),
        line('Lactée', 'term__strong'),
        line(tr({
          fr: 'L’histoire de notre galaxie en 3D, en 16 chapitres — Three.js, WebGL2, GLSL.',
          en: 'The story of our galaxy in 3D, in 16 chapters — Three.js, WebGL2, GLSL.',
        })),
        line(tr({ fr: 'La révolution du 3 points', en: 'The 3-point revolution' }), 'term__strong'),
        line(tr({
          fr: '30 saisons de tirs NBA sur un terrain en 3D — Python, pandas, WebGL2.',
          en: '30 seasons of NBA shots on a 3D court — Python, pandas, WebGL2.',
        })),
        line('Constat', 'term__strong'),
        line(tr({
          fr: 'Audit de sites web expliqué sans jargon. Open source : site, ligne de commande et action GitHub — JavaScript, zéro dépendance.',
          en: 'Website audits explained in plain words. Open source: website, command line and GitHub Action — JavaScript, zero dependencies.',
        })),
        line(dim('npx github:lincyexe/constat example.com')),
        line([dim('→ '), cmdBtn('open projet')]),
      );
    },

    photos() {
      out(
        line(tr({
          fr: '10 clichés de voyage, dans l’app Photos — cliquez sur une photo pour l’ouvrir en plein écran.',
          en: '10 travel photographs in the Photos app — click any photo to view it full screen.',
        })),
        line([dim('→ '), cmdBtn('open photos')]),
      );
    },

    cv(args) {
      const valid = ['fr', 'en', 'de'];
      const want = args[0];
      if (want && !valid.includes(want)) {
        out(line(tr({
          fr: `langue de CV inconnue : ${want} — utilisez fr, en ou de`,
          en: `unknown résumé language: ${want} — use fr, en or de`,
        }), 'term__err'));
        return;
      }
      const code = (want || (getLang() === 'en' ? 'en' : 'fr')).toUpperCase();
      const detail = want ? { id: 'cv', lang: want } : { id: 'cv' };
      window.dispatchEvent(new CustomEvent('window:open', { detail }));
      out(line([
        dim('→ '),
        tr({
          fr: `Ouverture de CV-Lincy-${code}.pdf dans Aperçu.`,
          en: `Opening CV-Lincy-${code}.pdf in Preview.`,
        }),
      ]));
    },

    contact() {
      const copyBtn = h('button.term__cmd.term__email', {
        type: 'button',
        'i18n:aria-label': { fr: `Copier l’adresse ${EMAIL}`, en: `Copy the address ${EMAIL}` },
      }, EMAIL);
      copyBtn.addEventListener('click', async () => {
        const ok = await copyText(EMAIL);
        toast(ok
          ? { title: tr({ fr: 'Email copié', en: 'Email copied' }), body: EMAIL, icon: 'mail' }
          : { title: tr({ fr: 'Copie impossible', en: 'Couldn’t copy' }), body: EMAIL, icon: 'mail' });
      });
      out(
        table([
          ['email', copyBtn],
          ['github', extLink(GITHUB, 'github.com/lincyexe ↗')],
        ]),
        line(dim(tr({ fr: 'Cliquez sur l’email pour le copier.', en: 'Click the email to copy it.' }))),
      );
    },

    langues() {
      out(table([
        [tr({ fr: 'Français', en: 'French' }), tr({ fr: 'natif', en: 'native' })],
        [tr({ fr: 'Espagnol', en: 'Spanish' }), tr({ fr: 'natif', en: 'native' })],
        [tr({ fr: 'Anglais', en: 'English' }), 'B2'],
        [tr({ fr: 'Allemand', en: 'German' }), 'A2'],
      ]));
    },

    stack() {
      out(table([
        [tr({ fr: 'école', en: 'school' }), 'C · Shell Unix/Linux · Git · Makefile · CSFML · Criterion'],
        ['PharmaLincy', 'Python · pandas · OpenFDA · ClinicalTrials.gov · Open Medic · Three.js · D3'],
      ]));
    },

    parcours() {
      out(table([
        ['2026', tr({ fr: 'Epitech Mulhouse — Programme Grande École (1re année, en cours)', en: 'Epitech Mulhouse — Grande École Programme (1st year, ongoing)' })],
        ['nov. 2026', tr({ fr: '1re place au CTF Rhinetech (cybersécurité, équipe de 3)', en: '1st place at the Rhinetech CTF (cybersecurity, team of 3)' })],
        ['2024–2025', tr({ fr: 'Kinésithérapie en Espagne (entièrement en espagnol)', en: 'Physiotherapy studies in Spain (entirely in Spanish)' })],
        ['2024', tr({ fr: 'Bac général — spécialités maths et anglais (LLCE)', en: 'General baccalaureate — maths and English (LLCE)' })],
        [tr({ fr: 'jobs', en: 'work' }), tr({ fr: 'Vendeur chez Foot Locker · plongeur à l’Hôtel Coquelicot · manutention en intérim', en: 'Sales associate at Foot Locker · dishwasher at Hôtel Coquelicot · warehouse temp work' })],
      ]));
    },

    open(args) {
      const usage = tr({
        fr: 'usage : open <intro|projet|photos|parcours|contact>',
        en: 'usage: open <intro|projet|photos|parcours|contact>',
      });
      if (!args[0]) { out(line(usage, 'term__err')); return; }
      const target = args[0];
      if (target === 'cv' || target === 'terminal' || target === 'photos') {
        window.dispatchEvent(new CustomEvent('window:open', { detail: { id: target } }));
        out(line(dim(`→ ${target}`)));
        return;
      }
      const id = OPEN_MAP[target];
      if (!id) {
        out(line(tr({ fr: `section introuvable : ${target}`, en: `section not found: ${target}` }), 'term__err'), line(dim(usage)));
        return;
      }
      out(line(dim(`→ #${id}`)));
      setTimeout(() => scrollToId(id), reduced() ? 0 : 180);
    },

    theme(args) {
      const v = args[0];
      if (v !== 'light' && v !== 'dark') {
        out(line(tr({ fr: 'usage : theme light|dark', en: 'usage: theme light|dark' }), 'term__err'));
        return;
      }
      window.dispatchEvent(new CustomEvent('theme:set', { detail: { theme: v } }));
      out(line(tr({
        fr: `thème : ${v === 'dark' ? 'noir' : 'blanc'}`,
        en: `theme: ${v}`,
      })));
    },

    lang(args) {
      const v = args[0];
      if (v !== 'fr' && v !== 'en') {
        out(line(tr({ fr: 'usage : lang fr|en', en: 'usage: lang fr|en' }), 'term__err'));
        return;
      }
      setLang(v);
      out(line(tr({ fr: 'langue : français', en: 'language: English' })));
    },

    date() {
      const d = new Date();
      const s = new Intl.DateTimeFormat(locale(), {
        timeZone: 'Europe/Paris',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        timeZoneName: 'short',
      }).format(d);
      out(line(`${s} · Mulhouse`));
    },

    donut() {
      const still = reduced();
      const probe = h('span', {}, '0'.repeat(10));
      const pre = h('pre.term__donut', { 'aria-hidden': 'true' }, probe);
      const sr = h('span.sr-only', {}, still
        ? tr({ fr: 'Image fixe d’un donut en 3D dessiné en ASCII.', en: 'Still picture of a 3D donut drawn in ASCII.' })
        : tr({ fr: 'Un donut en 3D tourne en ASCII. Ctrl+C pour l’arrêter.', en: 'A 3D ASCII donut is spinning. Press Ctrl+C to stop it.' }));
      const block = out(pre, sr);
      const charW = probe.offsetWidth / 10;
      // Fit the width and the visible height (rows are ~14px; keep room for the prompt)
      const fitW = charW ? Math.floor(pre.clientWidth / charW) : 60;
      const fitH = Math.floor((scroller.clientHeight - 96) / 13.8);
      const rows = Math.max(10, Math.min(22, fitH, Math.round((fitW * 22) / 60)));
      const cols = Math.max(24, Math.min(60, fitW, Math.round((rows * 60) / 22)));
      const d = { pre, cols, rows, A: 1, B: 0.5, spent: 0, last: 0, stop: null };
      drawDonut(d);
      if (!still && finePointer()) {
        block.append(line(dim(tr({ fr: 'Ctrl+C pour arrêter.', en: 'Ctrl+C to stop.' }))));
      }
      toBottom();
      if (still) return;
      donut = d;
      pauseDonut(false);
    },

    ls() {
      out(h('div.term__ls', {}, LS_ENTRIES.map((item) => h('button.term__cmd', {
        type: 'button',
        class: item.type === 'dir' ? 'term__dir' : 'term__file',
        'i18n:aria-label': {
          fr: `Ouvrir ${item.label}`,
          en: `Open ${item.label}`,
        },
        on: { click: () => typeAndRun(item.cmd, { focus: true }) },
      }, item.label))));
    },

    clear() {
      stopDonut();
      log.replaceChildren();
    },
  };

  /* ---------- execution ---------- */
  const history = [];
  let histIdx = 0;
  let draft = '';
  let hasOpenedOnce = false;
  let touched = false;
  let token = 0;

  function exec(raw) {
    stopDonut();
    echo(raw);
    const text = raw.trim();
    if (!text) return;
    if (history[history.length - 1] !== text) history.push(text);
    const [name, ...args] = text.split(/\s+/);
    const key = ALIAS.get(name.toLowerCase());
    if (!key) {
      out(line(tr({
        fr: `commande introuvable : ${name} — tapez help`,
        en: `command not found: ${name} — type help`,
      }), 'term__err'));
      return;
    }
    H[key](args.map((a) => a.toLowerCase()));
  }

  function submit() {
    token++;
    const v = input.value;
    input.value = '';
    histIdx = history.length;
    draft = '';
    exec(v);
  }

  async function typeAndRun(cmd, { focus = false } = {}) {
    touched = true;
    const my = ++token;
    input.value = '';
    if (reduced()) {
      input.value = cmd;
    } else {
      for (const ch of cmd) {
        await sleep(34 + Math.random() * 34);
        if (my !== token) return;
        input.value += ch;
      }
      await sleep(190);
      if (my !== token) return;
    }
    submit();
    if (focus && finePointer()) input.focus({ preventScroll: true });
  }

  /* ---------- tab completion ---------- */
  function complete() {
    const v = input.value;
    if (!v.trim()) return false;
    const trailing = /\s$/.test(v);
    const toks = v.trimStart().split(/\s+/);
    let cands;
    let prefix;
    let base;
    let cmdMode = false;
    if (toks.length === 1 && !trailing) {
      cands = NAMES;
      prefix = toks[0];
      base = '';
      cmdMode = true;
    } else if ((toks.length === 1 && trailing) || (toks.length === 2 && !trailing)) {
      const key = ALIAS.get(toks[0].toLowerCase());
      cands = (key && CMDS[key].args) || [];
      prefix = trailing ? '' : toks[1];
      base = `${toks[0]} `;
    } else {
      return false;
    }
    const p = prefix.toLowerCase();
    const matches = cands.filter((c) => c.startsWith(p));
    if (!matches.length) return false;
    if (matches.length === 1) {
      input.value = base + matches[0] + (cmdMode ? ' ' : '');
      return true;
    }
    const common = lcp(matches);
    if (common.length > p.length) {
      input.value = base + common;
      return true;
    }
    echo(v);
    out(line(matches.join('   '), 'term__dim'));
    return true;
  }

  /* ---------- events ---------- */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    touched = true;
    submit();
  });

  input.addEventListener('input', () => {
    touched = true;
    token++;
  });

  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const end = () => requestAnimationFrame(() => input.setSelectionRange(input.value.length, input.value.length));
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (input.value.length > 0) {
        token++;
        input.value = '';
      } else {
        input.blur();
        bodyEl.closest('.win')?.focus({ preventScroll: true });
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!history.length) return;
      if (histIdx === history.length) draft = input.value;
      histIdx = Math.max(0, histIdx - 1);
      input.value = history[histIdx];
      end();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx >= history.length) return;
      histIdx++;
      input.value = histIdx === history.length ? draft : history[histIdx];
      end();
    } else if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
      if (complete()) { e.preventDefault(); end(); }
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      H.clear();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      if (input.selectionStart !== input.selectionEnd) return;
      e.preventDefault();
      token++;
      stopDonut();
      echo(`${input.value}^C`);
      input.value = '';
    }
  });

  scroller.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    if (String(getSelection() || '')) return;
    input.focus({ preventScroll: true });
  });

  return {
    onOpen() {
      ctx.setTitle?.(WINDOW_TITLE);
      if (finePointer()) {
        requestAnimationFrame(() => input.focus({ preventScroll: true }));
      } else {
        bodyEl.closest('.win')?.focus({ preventScroll: true });
      }
      if (!hasOpenedOnce) {
        hasOpenedOnce = true;
        if (!touched && !history.length) {
          typeAndRun('whoami', { focus: finePointer() });
        }
      }
    },
    focus() {
      input.focus({ preventScroll: true });
    },
  };
}
