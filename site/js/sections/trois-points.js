// Lincy — 01 / Projets : « La révolution du 3 points ». L'ordre des fiches est dans main.js.
import { TROIS_POINTS } from '../content.js';
import { fiche } from './fiche.js';

export const init = (root) => fiche(root, TROIS_POINTS, 'r3');
