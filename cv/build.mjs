#!/usr/bin/env node
// Génère les CV (FR / EN / DE) en PDF A4 d'une page.
//  - variante PUBLIQUE (sans téléphone ni date de naissance) -> ../site/assets/cv/cv-<lang>.pdf
//  - variante COMPLÈTE (privée, hors dépôt) -> OUT_PRIVATE_DIR, uniquement si private.json existe
// Dépendances : Node 22 + Chromium (Playwright). Aucun paquet npm.
// Usage : node cv/build.mjs   (CHROME=/chemin/chrome pour forcer le binaire)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync, mkdtempSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir, tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(here, '../site/assets/cv');
const buildDir = join(here, 'build'); // ignoré par git
const privateJson = process.env.CV_PRIVATE_JSON || join(homedir(), '.local/share/jarvis/cv/private.json');
const privateOut = process.env.CV_PRIVATE_OUT || join(homedir(), '.local/share/jarvis/cv/2026-12');
const LANGS = ['fr', 'en', 'de'];
const SUFFIX = { fr: 'FR', en: 'EN', de: 'DE' };

function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = join(homedir(), '.cache/ms-playwright');
  if (existsSync(base)) {
    const dirs = readdirSync(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const d of dirs) {
      const p = join(base, d, 'chrome-linux/chrome');
      if (existsSync(p)) return p;
    }
  }
  throw new Error('Chromium introuvable : définir CHROME=/chemin/vers/chrome');
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Les textes des fichiers JSON sont de confiance et peuvent contenir <b>, <sup>, <span>, &amp;.

function css() {
  let c = readFileSync(join(here, 'style.css'), 'utf8');
  return c.replace(/url\("fonts\/([^"]+)"\)/g, (_, f) => {
    const b64 = readFileSync(join(here, 'fonts', f)).toString('base64');
    return `url("data:font/woff2;base64,${b64}")`;
  });
}

function entryHtml(e) {
  const city = e.city ? `, ${e.city}` : '';
  const head = e.head ?? `${e.title} – ${e.org}${city} (${e.dates})`;
  let h = `<div class="e"><div class="head">${head}</div>`;
  if (e.sub) h += `<div class="sub">${e.sub}</div>`;
  if (e.text) h += `<p>${e.text}</p>`;
  if (e.bullets) h += `<ul>${e.bullets.map((b) => `<li>${b}</li>`).join('')}</ul>`;
  return h + '</div>';
}

function sectionHtml(s) {
  let h = `<section><h2>${s.title}</h2>`;
  if (s.entries) h += s.entries.map(entryHtml).join('');
  if (s.rows) {
    h += s.rows
      .map((r) => `<div class="row"><div class="label">${r.label}</div><div class="val">${r.lines.map((l) => `<div>${l}</div>`).join('')}</div></div>`)
      .join('');
  }
  return h + '</section>';
}

function render(data, priv) {
  const line1 = [];
  if (priv?.phone?.[data.lang]) line1.push(priv.phone[data.lang]);
  line1.push(data.contact.email);
  const line2 = [data.contact.location, data.contact.licence];
  if (priv?.birth?.[data.lang]) line2.push(priv.birth[data.lang]);
  const spans = (a) => a.map((i) => `<span>${esc(i)}</span>`).join(' ');
  const tpl = readFileSync(join(here, 'template.html'), 'utf8');
  const vars = {
    lang: data.lang,
    docTitle: esc(data.docTitle),
    css: css(),
    name: esc(data.name),
    objective: data.objective.map(esc).join('<br>'),
    contact: `${spans(line1)}<br>${spans(line2)}`,
    sections: data.sections.map(sectionHtml).join('\n'),
  };
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k]);
}

function toPdf(chrome, htmlPath, pdfPath) {
  const profile = mkdtempSync(join(tmpdir(), 'cv-chrome-'));
  try {
    const r = spawnSync(chrome, [
      '--headless', '--no-sandbox', '--disable-gpu', `--user-data-dir=${profile}`,
      '--no-pdf-header-footer', `--print-to-pdf=${pdfPath}`, `file://${htmlPath}`,
    ], { encoding: 'utf8' });
    if (r.status !== 0 || !existsSync(pdfPath)) throw new Error(`Échec Chromium : ${r.stderr}`);
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
}

function pages(pdfPath) {
  const r = spawnSync('pdfinfo', [pdfPath], { encoding: 'utf8' });
  const m = /Pages:\s+(\d+)/.exec(r.stdout || '');
  const size = /Page size:\s+(.+)/.exec(r.stdout || '');
  return { n: m ? Number(m[1]) : NaN, size: size ? size[1] : '?' };
}

const chrome = findChrome();
const priv = existsSync(privateJson) ? JSON.parse(readFileSync(privateJson, 'utf8')) : null;
mkdirSync(buildDir, { recursive: true });
mkdirSync(publicDir, { recursive: true });
if (priv) mkdirSync(privateOut, { recursive: true });
else console.warn(`(i) ${privateJson} absent : seules les versions publiques sont générées.`);

let ok = true;
for (const lang of LANGS) {
  const data = JSON.parse(readFileSync(join(here, 'data', `${lang}.json`), 'utf8'));
  const variants = [{ kind: 'public', priv: null }];
  if (priv) variants.push({ kind: 'full', priv });
  for (const v of variants) {
    const base = join(buildDir, `cv-${lang}-${v.kind}`);
    writeFileSync(`${base}.html`, render(data, v.priv));
    toPdf(chrome, `${base}.html`, `${base}.pdf`);
    const p = pages(`${base}.pdf`);
    if (p.n !== 1) { ok = false; console.error(`✗ ${lang}/${v.kind}: ${p.n} pages (attendu 1)`); } else console.log(`✓ ${lang}/${v.kind}: 1 page, ${p.size}`);
    if (v.kind === 'public') copyFileSync(`${base}.pdf`, join(publicDir, `cv-${lang}.pdf`));
    else {
      const name = `CV Léo LINCY-GARCIA (${SUFFIX[lang]})`;
      copyFileSync(`${base}.pdf`, join(privateOut, `${name}.pdf`));
      copyFileSync(`${base}.html`, join(privateOut, `${name}.html`));
    }
  }
}
process.exit(ok ? 0 : 1);
