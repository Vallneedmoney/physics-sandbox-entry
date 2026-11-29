// The 14 materials: density, friction, bounce, break strain, colours.
// One job: know what each material is and how to build a body from it.
// Density is relative mass per point; friction 0..1; bounce 0..1; strain is
// the stretch fraction at which a breakable joint snaps.

import { makePoint, makeLink, makeBody } from './engine.js';

// id, label, density, friction, bounce, breakStrain, colour, dark, swatch
export const MATERIALS = [
  { id: 'wood', label: 'Wood beam', density: 1.0, friction: 0.45, bounce: 0.12, strain: 0.12, color: '#c99a4b', dark: '#8a6a2e', swatch: '#c99a4b', shape: 'beam', len: 120 },
  { id: 'steel', label: 'Steel beam', density: 2.6, friction: 0.3, bounce: 0.08, strain: 0.35, color: '#9aa5b5', dark: '#5d6a7a', swatch: '#9aa5b5', shape: 'beam', len: 120 },
  { id: 'stone', label: 'Stone block', density: 2.2, friction: 0.6, bounce: 0.02, strain: 0.5, color: '#a8a8a0', dark: '#6f6f68', swatch: '#a8a8a0', shape: 'box', size: 60 },
  { id: 'glass', label: 'Glass pane', density: 0.9, friction: 0.1, bounce: 0.05, strain: 0.04, color: '#bfe6f2', dark: '#7fb8cc', swatch: '#bfe6f2', shape: 'box', size: 80, w: 80, h: 40 },
  { id: 'rubber', label: 'Rubber ball', density: 0.8, friction: 0.7, bounce: 0.85, strain: 0.5, color: '#e5484d', dark: '#a02c30', swatch: '#e5484d', shape: 'ball', r: 26 },
  { id: 'bowling', label: 'Bowling ball', density: 3.4, friction: 0.25, bounce: 0.2, strain: 0.5, color: '#23232e', dark: '#101014', swatch: '#23232e', shape: 'ball', r: 30 },
  { id: 'tnt', label: 'TNT crate', density: 1.4, friction: 0.5, bounce: 0.05, strain: 0.3, color: '#d63c2f', dark: '#8f2318', swatch: '#d63c2f', shape: 'box', size: 44 },
  { id: 'balloon', label: 'Balloon', density: 0.15, friction: 0.05, bounce: 0.4, strain: 0.2, color: '#ff5d8f', dark: '#c22a5e', swatch: '#ff5d8f', shape: 'ball', r: 24 },
  { id: 'rope', label: 'Rope', density: 0.4, friction: 0.5, bounce: 0.05, strain: 0.9, color: '#d9c08a', dark: '#a68d55', swatch: '#d9c08a', shape: 'rope', len: 120 },
  { id: 'wheel', label: 'Wheel', density: 1.6, friction: 0.06, bounce: 0.15, strain: 0.5, color: '#1d1d24', dark: '#000000', swatch: '#1d1d24', shape: 'ball', r: 28 },
  { id: 'spring', label: 'Spring', density: 0.9, friction: 0.3, bounce: 0.3, strain: 0.6, color: '#f5b942', dark: '#b57f14', swatch: '#f5b942', shape: 'spring', len: 110 },
  { id: 'magnet', label: 'Magnet', density: 2.0, friction: 0.4, bounce: 0.1, strain: 0.5, color: '#e5484d', dark: '#7a1d20', swatch: '#e5484d', shape: 'box', size: 50, w: 50, h: 30 },
  { id: 'ice', label: 'Ice block', density: 1.1, friction: 0.02, bounce: 0.25, strain: 0.08, color: '#cfeef7', dark: '#8ec8dd', swatch: '#cfeef7', shape: 'box', size: 56 },
  { id: 'sandbag', label: 'Sandbag', density: 2.8, friction: 0.9, bounce: 0.02, strain: 0.5, color: '#c9a86a', dark: '#8f7440', swatch: '#c9a86a', shape: 'box', size: 70, w: 70, h: 40 },
];

export function materialById(id) {
  return MATERIALS.find((m) => m.id === id) || MATERIALS[0];
}

// Mass per point: density scaled so a 60 px box feels heavier than a ball.
function pointInv(density, share) {
  return 1 / (density * share * 10);
}

// --- builders: each returns a body whose points sit where asked -----------

export function buildBeam(mat, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const inv = pointInv(mat.density, len / 60);
  const a = makePoint(x1, y1, inv, 7);
  const b = makePoint(x2, y2, inv, 7);
  const link = makeLink(a, b, len, mat.strain, true, 'rod', 1);
  const body = makeBody('beam', mat.id, [a, b], [link], 0, { mat, angle: Math.atan2(y2 - y1, x2 - x1), len });
  return body;
}

export function buildBox(mat, cx, cy, w, h) {
  const hw = w / 2;
  const hh = h / 2;
  const inv = pointInv(mat.density, (w * h) / 3600);
  const tl = makePoint(cx - hw, cy - hh, inv, 7);
  const tr = makePoint(cx + hw, cy - hh, inv, 7);
  const br = makePoint(cx + hw, cy + hh, inv, 7);
  const bl = makePoint(cx - hw, cy + hh, inv, 7);
  const links = [
    makeLink(tl, tr, w, mat.strain, true, 'rod', 1),
    makeLink(tr, br, h, mat.strain, true, 'rod', 1),
    makeLink(br, bl, w, mat.strain, true, 'rod', 1),
    makeLink(bl, tl, h, mat.strain, true, 'rod', 1),
    makeLink(tl, br, Math.hypot(w, h), mat.strain, true, 'rod', 1),
    makeLink(tr, bl, Math.hypot(w, h), mat.strain, true, 'rod', 1),
  ];
  return makeBody(mat.id === 'tnt' ? 'tnt' : mat.id === 'magnet' ? 'magnet' : 'box', mat.id, [tl, tr, br, bl], links, 0, { mat, w, h });
}

export function buildBall(mat, x, y) {
  // A balloon is heavy for its size: it has to drag a car up through the rope.
  const inv = mat.id === 'balloon' ? 0.02 : pointInv(mat.density, 2.4);
  const p = makePoint(x, y, inv, mat.r);
  const kind = mat.id === 'balloon' ? 'balloon' : mat.id === 'wheel' ? 'wheel' : 'ball';
  return makeBody(kind, mat.id, [p], [], mat.r, { mat, spin: 0 });
}

export function buildRope(mat, x1, y1, x2, y2) {
  const n = 6;
  const inv = pointInv(mat.density, 1.5);
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    pts.push(makePoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, inv, 4));
  }
  const links = [];
  for (let i = 0; i < n - 1; i++) {
    const rest = Math.hypot(x2 - x1, y2 - y1) / (n - 1);
    links.push(makeLink(pts[i], pts[i + 1], rest, mat.strain, true, 'rope', 1));
  }
  return makeBody('rope', mat.id, pts, links, 0, { mat });
}

export function buildSpring(mat, x1, y1, x2, y2) {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const inv = pointInv(mat.density, 1.2);
  const a = makePoint(x1, y1, inv, 7);
  const b = makePoint(x2, y2, inv, 7);
  const link = makeLink(a, b, len, mat.strain, false, 'spring', 0.25);
  return makeBody('spring', mat.id, [a, b], [link], 0, { mat, angle: Math.atan2(y2 - y1, x2 - x1), len });
}

// Spawn one body of a material at a point, sized by the material's shape.
export function spawnMaterial(mat, x, y, angle) {
  const a = angle || 0;
  if (mat.shape === 'beam') {
    const dx = (Math.cos(a) * mat.len) / 2;
    const dy = (Math.sin(a) * mat.len) / 2;
    return buildBeam(mat, x - dx, y - dy, x + dx, y + dy);
  }
  if (mat.shape === 'box') {
    return buildBox(mat, x, y, mat.w || mat.size, mat.h || mat.size);
  }
  if (mat.shape === 'ball') {
    return buildBall(mat, x, y);
  }
  if (mat.shape === 'rope') {
    return buildRope(mat, x, y - mat.len / 2, x, y + mat.len / 2);
  }
  if (mat.shape === 'spring') {
    return buildSpring(mat, x - mat.len / 2, y, x + mat.len / 2, y);
  }
  return buildBox(mat, x, y, 60, 60);
}

// A wheeled cart: two wheels joined by a beam chassis. Returns the bodies.
export function buildCart(x, y) {
  const wheel = materialById('wheel');
  const wood = materialById('wood');
  const w1 = buildBall(wheel, x - 34, y);
  const w2 = buildBall(wheel, x + 34, y);
  const chassis = buildBeam(wood, x - 44, y - 26, x + 44, y - 26);
  // Pin the chassis ends to the wheel hubs so the cart holds together.
  chassis.links.push(makeLink(chassis.points[0], w1.points[0], 26, 0.5, false, 'rod', 1));
  chassis.links.push(makeLink(chassis.points[1], w2.points[0], 26, 0.5, false, 'rod', 1));
  return [w1, w2, chassis];
}
