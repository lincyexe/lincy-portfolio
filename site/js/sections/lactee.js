// Lincy — 01 / Projets : « Lactée ». L'ordre des fiches est dans main.js.
import { LACTEE } from '../content.js';
import { fiche } from './fiche.js';

export const init = (root) => fiche(root, LACTEE, 'lc');
