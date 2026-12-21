// Lincy v4 — scrollspy. Owned by the integrator.
// Emits window 'section:active' { id } for the active main section, with reliable top/bottom edge checks.
export function initScrollspy() {
  const sections = [...document.querySelectorAll('main > section[id]')];
  if (!sections.length) return;

  let current = null;
  const set = (id) => {
    if (!id || id === current) return;
    current = id;
    document.documentElement.dataset.section = id;
    window.dispatchEvent(new CustomEvent('section:active', { detail: { id } }));
  };

  const compute = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const docH = document.documentElement.scrollHeight;

    if (y < 40) {
      set(sections[0].id);
      return;
    }
    if (y + vh >= docH - 24) {
      set(sections[sections.length - 1].id);
      return;
    }

    const line = vh * 0.42;
    let best = sections[0];
    let bestDist = Infinity;
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= line && r.bottom >= line) {
        best = sec;
        break;
      }
      const dist = Math.abs(r.top - line);
      if (dist < bestDist) {
        bestDist = dist;
        best = sec;
      }
    }
    set(best.id);
  };

  let raf = false;
  const onScroll = () => {
    if (raf) return;
    raf = true;
    requestAnimationFrame(() => {
      raf = false;
      compute();
    });
  };

  const obs = new IntersectionObserver(() => compute(), {
    rootMargin: '-38% 0px -52% 0px',
    threshold: 0,
  });
  sections.forEach((s) => obs.observe(s));

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  compute();
}

export const SECTION_LABELS = {
  intro: { fr: 'Intro', en: 'Intro' },
  projet: { fr: 'Projet', en: 'Project' },
  photos: { fr: 'Photos', en: 'Photos' },
  parcours: { fr: 'Parcours', en: 'Background' },
  contact: { fr: 'Contact', en: 'Contact' },
};
