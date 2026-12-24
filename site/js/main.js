// Lincy v4 — app entry. Owned by the integrator.
import './core/i18n.js';
import { initPage } from './page.js';
import { reveal } from './core/motion.js';
import { initScrollspy } from './core/scrollspy.js';

try { initPage(); } catch (err) { console.error('[page] init failed', err); }

const mount = async (path, target, label) => {
  try {
    const mod = await import(path);
    await mod.init?.(target);
  } catch (err) {
    console.error(`[${label}] init failed`, err);
  }
};

await Promise.allSettled([
  mount('./sections/project.js', document.getElementById('project-root'), 'project'),
  mount('./sections/dock.js', document.querySelector('[data-section="dock"]'), 'dock'),
  mount('./sections/windows.js', document.body, 'windows'),
]);
// Après project.js, qui remplace le contenu de #project-root. Dans l'ordre d'affichage.
await mount('./sections/lactee.js', document.getElementById('project-root'), 'lactee');
await mount('./sections/trois-points.js', document.getElementById('project-root'), 'trois-points');
await mount('./sections/constat.js', document.getElementById('project-root'), 'constat');

reveal(document);
initScrollspy();
window.dispatchEvent(new Event('app:ready'));
