// Lincy v4 — single source of truth for bilingual copy & facts (DESIGN.md §6 only).
// Privacy: no phone, no date of birth, no address. No link to the private PharmaLincy repository.

export const PROFILE = {
  handle: 'lincy',
  email: 'leo.lincy-garcia@epitech.eu',
  githubUrl: 'https://github.com/lincyexe',
  githubLabel: 'github.com/lincyexe',
  coords: '47.75°N 7.34°E',
  city: 'Mulhouse',
  timeZone: 'Europe/Paris',
};

export const UI = {
  skip: { fr: 'Aller au contenu', en: 'Skip to content' },
  pageTitle: {
    fr: 'lincy — Étudiant développeur · Epitech',
    en: 'lincy — Student developer · Epitech',
  },
  brandLabel: { fr: 'Retour en haut', en: 'Back to top' },
  langSwitch: { fr: 'Changer de langue', en: 'Switch language' },
  themeToDark: { fr: 'Noir', en: 'Dark' },
  themeToLight: { fr: 'Blanc', en: 'Light' },
  themeAriaToDark: { fr: 'Passer au thème noir', en: 'Switch to dark theme' },
  themeAriaToLight: { fr: 'Passer au thème blanc', en: 'Switch to light theme' },
  toastNow: { fr: 'maintenant', en: 'now' },
  toastClose: { fr: 'Fermer la notification', en: 'Dismiss notification' },
  toastRegion: { fr: 'Notifications', en: 'Notifications' },
  copiedTitle: { fr: 'Email copié', en: 'Email copied' },
  copyFailedTitle: { fr: 'Copie impossible', en: 'Copy unavailable' },
};

export const INTRO = {
  status: { fr: 'Stage · juil.–déc. 2027', en: 'Internship · Jul–Dec 2027' },
  border: { fr: 'Mulhouse · FR / CH / DE', en: 'Mulhouse · FR / CH / DE' },
  headline: {
    fr: 'Étudiant développeur en 1re année à Epitech Mulhouse. En recherche d’un stage de juillet à décembre 2027.',
    en: 'First-year software engineering student at Epitech Mulhouse. Seeking an internship from July to December 2027.',
  },
  sub: {
    fr: 'Programme Grande École · 1re place CTF Rhinetech · français, espagnol, anglais, allemand.',
    en: 'Grande École Programme · 1st place Rhinetech CTF · French, Spanish, English, German.',
  },
  portraitAlt: { fr: 'lincy de dos dans une rue de New York, la nuit', en: 'lincy seen from behind on a New York street at night' },
  ticker: ['C', 'Shell', 'Git', 'Makefile', 'CSFML', 'Criterion', 'Python', 'pandas', 'Three.js', 'D3', 'CTF Rhinetech #1', 'Epitech', 'Mulhouse', 'FR · CH · DE'],
  ctaCv: { fr: 'Ouvrir le CV', en: 'Open résumé' },
  ctaTerm: { fr: 'Terminal', en: 'Terminal' },
  copyAria: {
    fr: `Copier ${PROFILE.email}`,
    en: `Copy ${PROFILE.email}`,
  },
};

export const PROJECT = {
  label: { fr: '01 / Projets', en: '01 / Projects' },
  statusMeta: { fr: 'Terminés', en: 'Completed' },
  title: 'PharmaLincy',
  stage: { fr: 'Terminé · 6 / 6', en: 'Completed · 6 / 6' },
  summary: {
    fr: 'Analyse de données de santé publiques autour de Cosentyx® et vitrine 3D interactive.',
    en: 'Public health data analysis around Cosentyx® and an interactive 3D showcase.',
  },
  stackShort: 'Python · Three.js · D3',
  href: 'https://pharmalincy.pages.dev/',
  open: { fr: 'Voir le site', en: 'View the site' },
  stackLabel: { fr: 'Technologies', en: 'Tech stack' },
  stageStep: 6,
  stageTotal: 6,
  windowTitle: { fr: 'PharmaLincy — vitrine 3D', en: 'PharmaLincy — 3D showcase' },
  shotsLabel: { fr: 'Captures d’écran du site vitrine', en: 'Showcase site screenshots' },
  shotAria: {
    fr: 'Afficher la capture {n} sur {total} : {caption}',
    en: 'Show screenshot {n} of {total}: {caption}',
  },
  autoPause: { fr: 'Mettre en pause le défilement des captures', en: 'Pause the screenshot slideshow' },
  autoPlay: { fr: 'Reprendre le défilement des captures', en: 'Resume the screenshot slideshow' },
  expandAria: {
    fr: 'Afficher les détails de PharmaLincy',
    en: 'Show PharmaLincy details',
  },
  collapseAria: {
    fr: 'Masquer les détails de PharmaLincy',
    en: 'Hide PharmaLincy details',
  },
  previewAlt: {
    fr: 'Aperçu du site vitrine PharmaLincy',
    en: 'Preview of the PharmaLincy showcase site',
  },
  vialCaption: {
    fr: 'Fiole 3D en direct · glisser pour la faire tourner',
    en: 'Live 3D vial · drag to spin it',
  },
  shots: [
    {
      avif: 'assets/img/pharmalincy/v3-vial-800.avif 800w, assets/img/pharmalincy/v3-vial.avif 1600w',
      webp: 'assets/img/pharmalincy/v3-vial-800.webp 800w, assets/img/pharmalincy/v3-vial.webp 1600w',
      jpg: 'assets/img/pharmalincy/v3-vial-1200.jpg',
      alt: {
        fr: 'PharmaLincy : fiole en verre 3D générée en code',
        en: 'PharmaLincy: 3D glass vial generated in code',
      },
      caption: {
        fr: 'Fiole en verre 3D générée en code',
        en: '3D glass vial generated in code',
      },
    },
    {
      avif: 'assets/img/pharmalincy/v3-skin-800.avif 800w, assets/img/pharmalincy/v3-skin.avif 1600w',
      webp: 'assets/img/pharmalincy/v3-skin-800.webp 800w, assets/img/pharmalincy/v3-skin.webp 1600w',
      jpg: 'assets/img/pharmalincy/v3-skin.webp',
      alt: {
        fr: 'PharmaLincy : coupe de peau 3D : une plaque de psoriasis',
        en: 'PharmaLincy: 3D skin cross-section: a psoriasis plaque',
      },
      caption: {
        fr: 'Coupe de peau 3D : une plaque de psoriasis',
        en: '3D skin cross-section: a psoriasis plaque',
      },
    },
    {
      avif: 'assets/img/pharmalincy/v3-antibody-800.avif 800w, assets/img/pharmalincy/v3-antibody.avif 1600w',
      webp: 'assets/img/pharmalincy/v3-antibody-800.webp 800w, assets/img/pharmalincy/v3-antibody.webp 1600w',
      jpg: 'assets/img/pharmalincy/v3-antibody.webp',
      alt: {
        fr: 'PharmaLincy : l’anticorps fixé sur l’IL-17A, d’après de vraies structures',
        en: 'PharmaLincy: the antibody bound to IL-17A, from real structures',
      },
      caption: {
        fr: 'L’anticorps fixé sur l’IL-17A',
        en: 'The antibody bound to IL-17A',
      },
    },
    {
      avif: 'assets/img/pharmalincy/v3-results-800.avif 800w, assets/img/pharmalincy/v3-results.avif 1600w',
      webp: 'assets/img/pharmalincy/v3-results-800.webp 800w, assets/img/pharmalincy/v3-results.webp 1600w',
      jpg: 'assets/img/pharmalincy/v3-results.webp',
      alt: {
        fr: 'PharmaLincy : résultats de l’essai ERASURE en graphique interactif',
        en: 'PharmaLincy: ERASURE trial results in an interactive chart',
      },
      caption: {
        fr: 'Résultats de l’essai ERASURE',
        en: 'ERASURE trial results',
      },
    },
  ],
  details: [
    {
      k: { fr: 'Sources', en: 'Sources' },
      v: {
        fr: 'OpenFDA, ClinicalTrials.gov et Open Medic — requêtes et analyse en Python et pandas.',
        en: 'OpenFDA, ClinicalTrials.gov and Open Medic — querying and analysis with Python and pandas.',
      },
    },
    {
      k: { fr: 'Vitrine', en: 'Showcase' },
      v: {
        fr: 'Scène Three.js avec de vraies structures de protéines (Protein Data Bank) et 9 graphiques interactifs en D3.',
        en: 'Three.js scene with real protein structures (Protein Data Bank) and 9 interactive D3 charts.',
      },
    },
    {
      k: { fr: 'Règle', en: 'Rule' },
      v: {
        fr: '« Séparer ce que les données montrent de ce qu’elles prouvent. »',
        en: '“Separate what the data shows from what it proves.”',
      },
    },
  ],
  disclaimer: {
    fr: 'Projet étudiant indépendant, non affilié à Novartis. Ceci n’est pas un conseil médical.',
    en: 'Independent student project, not affiliated with Novartis. Not medical advice.',
  },
};

export const TROIS_POINTS = {
  title: { fr: 'La révolution du 3\u00a0points', en: 'The 3-point revolution' },
  windowTitle: { fr: 'La révolution du 3 points', en: 'The 3-point revolution' },
  href: 'https://trois-points.pages.dev/',
  repo: 'https://github.com/lincyexe/trois-points',
  summary: {
    fr: '30 saisons et 5,9 millions de tirs NBA sur un terrain en 3D. On y voit le tir à 3 points passer de 16 % à plus de 40 % des tirs. Construit avec des agents IA (Claude et Gemini) que j’ai dirigés.',
    en: '30 seasons and 5.9 million NBA shots on a 3D court. Watch the three-pointer grow from 16% to over 40% of all shots. Built with AI agents (Claude and Gemini) under my direction.',
  },
  stack: 'Python · pandas · WebGL2',
  open: { fr: 'Ouvrir le projet', en: 'Open the project' },
  code: { fr: 'Code sur GitHub', en: 'Code on GitHub' },
  shot: {
    webp: 'assets/img/trois-points/stage-800.webp 800w, assets/img/trois-points/stage-1280.webp 1280w',
    jpg: 'assets/img/trois-points/stage-1280.webp',
    alt: {
      fr: 'Demi-terrain en 3D : les colonnes orange des tirs à 3 points forment un arc',
      en: '3D half court: orange columns of three-pointers form an arc',
    },
  },
};

export const CONSTAT = {
  title: { fr: 'Constat', en: 'Constat' },
  windowTitle: { fr: 'Constat — rapport d’exemple', en: 'Constat — sample report' },
  href: { fr: 'https://constat-web.pages.dev/', en: 'https://constat-web.pages.dev/en/' },
  repo: 'https://github.com/lincyexe/constat',
  summary: {
    fr: 'Tapez l’adresse d’un site\u00a0: Constat le note sur 100 et explique, sans jargon, les 3 choses à corriger d’abord. Outil open source en français et en anglais\u00a0: site web, ligne de commande et action GitHub, sans aucune dépendance. Construit avec des agents IA (Claude et Gemini) que j’ai dirigés.',
    en: 'Enter a website address: Constat scores it out of 100 and explains, in plain words, the 3 things to fix first. An open-source tool in English and French: website, command line and GitHub Action, with zero dependencies. Built with AI agents (Claude and Gemini) under my direction.',
  },
  stack: 'JavaScript · Node.js · GitHub Actions',
  open: { fr: 'Essayer l’outil', en: 'Try the tool' },
  code: { fr: 'Code sur GitHub', en: 'Code on GitHub' },
  shot: {
    webp: {
      fr: 'assets/img/constat/report-fr-800.webp 800w, assets/img/constat/report-fr-1280.webp 1280w',
      en: 'assets/img/constat/report-en-800.webp 800w, assets/img/constat/report-en-1280.webp 1280w',
    },
    jpg: { fr: 'assets/img/constat/report-fr-1280.webp', en: 'assets/img/constat/report-en-1280.webp' },
    alt: {
      fr: 'Rapport de Constat pour un commerce fictif : note de 64 sur 100, trois priorités et un croquis de la page',
      en: 'Constat report for a fictional shop: a score of 70 out of 100, three priorities and a sketch of the page',
    },
  },
};

export const LACTEE = {
  title: { fr: 'Lactée', en: 'Lactée' },
  windowTitle: { fr: 'Lactée — notre galaxie en 3D', en: 'Lactée — our galaxy in 3D' },
  href: { fr: 'https://lactee.pages.dev/?lang=fr', en: 'https://lactee.pages.dev/?lang=en' },
  repo: 'https://github.com/lincyexe/lactee',
  summary: {
    fr: 'L’histoire de notre galaxie en 3D, en 16 chapitres, de la première étoile à celle dont la lumière est partie à votre naissance. Les étoiles et les planètes sont à leur vraie place\u00a0; galaxies, nébuleuses et trou noir sont calculés en direct par la carte graphique. Construit avec des agents IA (Claude et Gemini) que j’ai dirigés.',
    en: 'The story of our galaxy in 3D, in 16 chapters, from the first star to the one whose light left when you were born. Stars and planets are where they really are; galaxies, nebulae and the black hole are computed live by the graphics card. Built with AI agents (Claude and Gemini) under my direction.',
  },
  stack: 'Three.js · WebGL2 · GLSL · Python',
  open: { fr: 'Commencer le voyage', en: 'Start the journey' },
  code: { fr: 'Code sur GitHub', en: 'Code on GitHub' },
  shot: {
    webp: {
      fr: 'assets/img/lactee/home-fr-800.webp 800w, assets/img/lactee/home-fr-1280.webp 1280w',
      en: 'assets/img/lactee/home-en-800.webp 800w, assets/img/lactee/home-en-1280.webp 1280w',
    },
    jpg: { fr: 'assets/img/lactee/home-fr-1280.webp', en: 'assets/img/lactee/home-en-1280.webp' },
    alt: {
      fr: 'Écran d’ouverture de Lactée : la Voie lactée en 3D, vue de trois quarts',
      en: 'Opening screen of Lactée: the Milky Way in 3D, seen at an angle',
    },
  },
};

export const PHOTOS_META = {
  label: { fr: '02 / Photos', en: '02 / Photos' },
  count: { fr: '10 clichés', en: '10 frames' },
};

export const BACKGROUND = {
  label: { fr: '02 / Parcours', en: '02 / Background' },
  rows: [
    {
      date: { fr: '2026 — …', en: '2026 — …' },
      title: { fr: 'Epitech Mulhouse', en: 'Epitech Mulhouse' },
      detail: {
        fr: '1re année, Programme Grande École (depuis sept. 2026)',
        en: '1st year, Grande École Programme (since Sep 2026)',
      },
    },
    {
      date: { fr: 'nov. 2026', en: 'Nov 2026' },
      title: { fr: '1re place — CTF Rhinetech', en: '1st place — Rhinetech CTF' },
      detail: {
        fr: 'Compétition de cybersécurité, équipe de 3',
        en: 'Cybersecurity competition, team of 3',
      },
    },
    {
      date: { fr: '2024 — 2025', en: '2024 — 2025' },
      title: { fr: 'Kinésithérapie en Espagne', en: 'Physiotherapy in Spain' },
      detail: {
        fr: 'Une année d’études entièrement en espagnol',
        en: 'One full academic year taught in Spanish',
      },
    },
    {
      date: { fr: '2024', en: '2024' },
      title: { fr: 'Baccalauréat général', en: 'General baccalaureate' },
      detail: {
        fr: 'Spécialités mathématiques et anglais (LLCE)',
        en: 'Majors in mathematics and English (LLCE)',
      },
    },
  ],
  cols: [
    {
      label: { fr: 'Outils d’école', en: 'School tools' },
      text: {
        fr: 'C, Shell Unix/Linux, Git, Makefile, CSFML, Criterion',
        en: 'C, Unix/Linux Shell, Git, Makefile, CSFML, Criterion',
      },
    },
    {
      label: { fr: 'Jobs parallèles', en: 'Alongside studies' },
      text: {
        fr: 'Vendeur chez Foot Locker, plongeur à l’Hôtel Coquelicot, manutention en intérim',
        en: 'Sales associate at Foot Locker, kitchen porter at Hôtel Coquelicot, temp warehouse work',
      },
    },
    {
      label: { fr: 'Langues', en: 'Languages' },
      text: {
        fr: 'Français & espagnol (natifs) · Anglais B2 · Allemand A2',
        en: 'French & Spanish (native) · English B2 · German A2',
      },
    },
  ],
};

export const CONTACT = {
  label: { fr: '03 / Contact', en: '03 / Contact' },
  lead: {
    fr: 'Disponible pour un stage en programmation de juillet à décembre 2027.',
    en: 'Available for a programming internship from July to December 2027.',
  },
  copy: { fr: 'Copier', en: 'Copy' },
  copied: { fr: 'Copié', en: 'Copied' },
  copyAria: {
    fr: `Copier l’adresse ${PROFILE.email}`,
    en: `Copy email address ${PROFILE.email}`,
  },
  write: { fr: 'Écrire un email ↗', en: 'Write an email ↗' },
  github: { fr: 'GitHub ↗', en: 'GitHub ↗' },
  cv: { fr: 'CV (FR / EN / DE)', en: 'Résumé (FR / EN / DE)' },
  terminal: { fr: 'Terminal', en: 'Terminal' },
};

export const FOOTER = {
  copy: '© 2026 lincy',
  place: `${PROFILE.coords} · ${PROFILE.city}`,
  legal: { fr: 'Mentions légales', en: 'Legal notice' },
  privacy: { fr: 'Confidentialité', en: 'Privacy' },
};
