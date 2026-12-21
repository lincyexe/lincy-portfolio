// Lincy — tiny DOM helpers. Owned by the integrator.
// h('a.btn.btn--accent', { href: '#x', 'aria-label': '…' }, 'text', childNode)
//   - tag may carry .classes and #id
//   - attrs: plain attributes; `class`, `dataset: {}`, `on: { click: fn }`, `text: { fr, en }` (bilingual text via bindText)
//   - NEVER pass a `style` attribute (CSP). Use el.style.setProperty('--x', v) instead.
import { bindText, bindAttr } from './i18n.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

export function h(spec, attrs = {}, ...children) {
  const [tag, ...rest] = spec.split(/(?=[.#])/);
  const el = document.createElement(tag || 'div');
  for (const r of rest) {
    if (r[0] === '.') el.classList.add(r.slice(1));
    else if (r[0] === '#') el.id = r.slice(1);
  }
  apply(el, attrs);
  append(el, children);
  return el;
}

export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}

function apply(el, attrs) {
  if (!attrs) return;
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'style') throw new Error('CSP: no inline style attributes, use CSS classes or style.setProperty');
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'on') for (const [ev, fn] of Object.entries(v)) el.addEventListener(ev, fn);
    else if (k === 'text') bindText(el, v);
    else if (k.startsWith('i18n:')) bindAttr(el, k.slice(5), v); // e.g. 'i18n:aria-label': { fr, en }
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Global macOS-style notification (rendered by the contact section's toast UI).
export function toast({ title, body = '', icon = 'mail' }) {
  window.dispatchEvent(new CustomEvent('toast', { detail: { title, body, icon } }));
}
