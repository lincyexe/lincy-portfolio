// Lincy v6 — shared state of the long take: street (hero3d.js) → particles (flight.js) → vial (vial.js).
export const stage = {
  hero: null,   // { img, depth, cam, cover, focus, dolly, front, mask } published by hero3d.js
  vial: null,   // { canvas, points, pose(t) } published by vial.js
  p: 0,         // 0 = the street is whole, 1 = the vial is whole
  linked: false, // true once the flight runs: the vial then waits for its particles
};
