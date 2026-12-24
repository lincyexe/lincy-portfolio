// Lincy — 01 / Projets : « Constat ». L'ordre des fiches est dans main.js.
import { CONSTAT } from '../content.js';
import { fiche } from './fiche.js';

export const init = (root) => fiche(root, CONSTAT, 'ct');
