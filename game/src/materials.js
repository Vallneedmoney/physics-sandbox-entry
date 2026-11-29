// The 14 materials. Each one names its shape, its point inverse-mass
// (heavier = smaller), its friction and bounce on the ground, and the strain
// at which its joints snap. spawnMaterial builds the body for a material at
// a position and angle; the palette order lives in config.js.
import { STRAIN } from './config.js';

export const MATERIALS = {
  wood: { label: 'Wood beam', shape: 'beam', len: 120, pointInv: 0.5, friction: 0.6, rest: 0.3, maxStrain: STRAIN.wood, color: '#b07a3f', dark: '#8a5c2c' },
  steel: { label: 'Steel beam', shape: 'beam', len: 120, pointInv: 0.25, friction: 0.45, rest: 0.2, maxStrain: STRAIN.steel, color: '#9aa7b5', dark: '#6b7887' },
  stone: { label: 'Stone block', shape: 'box', w: 60, h: 60, pointInv: 0.2, friction: 0.7, rest: 0.1, maxStrain: STRAIN.stone, color: '#8d8d94', dark: '#6e6e75' },
  glass: { label: 'Glass pane', shape: 'box', w: 84, h: 40, pointInv: 0.6, friction: 0.25, rest: 0.15, maxStrain: STRAIN.glass, color: '#a8d8e8', dark: '#7fb8cc' },
  rubber: { label: 'Rubber ball', shape: 'ball', r: 26, pointInv: 0.8, friction: 0.5, rest: 0.85, maxStrain: 9, color: '#e5534b', dark: '#b23a33' },
  bowling: { label: 'Bowling ball', shape: 'ball', r: 30, pointInv: 0.15, friction: 0.4, rest: 0.2, maxStrain: 9, color: '#2b2f38', dark: '#171a20' },
  tnt: { label: 'TNT crate', shape: 'box', w: 44, h: 44, pointInv: 0.35, friction: 0.6, rest: 0.2, maxStrain: STRAIN.stone, color: '#c0392b', dark: '#7e241a' },
  balloon: { label: 'Balloon', shape: 'ball', r: 24, pointInv: 0.9, friction: 0.1, rest: 0.6, maxStrain: 9, color: '#e84a7a', dark: '#b32d58' },
  rope: { label: 'Rope', shape: 'rope', len: 130, pointInv: 0.6, friction: 0.5, rest: 0.1, maxStrain: STRAIN.rope, color: '#d9c08a', dark: '#a98f56' },
  wheel: { label: 'Wheel', shape: 'ball', r: 28, pointInv: 0.3, friction: 0.08, rest: 0.35, maxStrain: 9, color: '#22262e', dark: '#101216' },
  spring: { label: 'Spring', shape: 'spring', len: 110, pointInv: 0.5, friction: 0.4, rest: 0.2, maxStrain: STRAIN.spring, color: '#f2c94c', dark: '#b8962e' },
  magnet: { label: 'Magnet', shape: 'box', w: 50, h: 30, pointInv: 0.3, friction: 0.6, rest: 0.2, maxStrain: STRAIN.stone, color: '#c0392b', dark: '#7e241a' },
  ice: { label: 'Ice block', shape: 'box', w: 56, h: 56, pointInv: 0.55, friction: 0.03, rest: 0.1, maxStrain: 0.08, color: '#bfe6f2', dark: '#8ec6da' },
  sand: { label: 'Sandbag', shape: 'box', w: 70, h: 40, pointInv: 0.3, friction: 0.95, rest: 0.05, maxStrain: STRAIN.sand, color: '#c9a86a', dark: '#9a7d46' },
};

/** Build one body of `key` at (x, y) with `angle` (radians). */
export function spawnMaterial(engine, key, x, y, angle = 0) {
  const m = MATERIALS[key];
  if (!m) return null;
  const opts = { pointInv: m.pointInv, maxStrain: m.maxStrain, breakable: m.maxStrain < 9, friction: m.friction, rest: m.rest };
  if (m.shape === 'box') return engine.addBox(x, y, m.w, m.h, angle, key, opts);
  if (m.shape === 'ball') return engine.addBall(x, y, m.r, key, opts);
  if (m.shape === 'beam') {
    const dx = (Math.cos(angle) * m.len) / 2;
    const dy = (Math.sin(angle) * m.len) / 2;
    return engine.addBeam(x - dx, y - dy, x + dx, y + dy, key, opts);
  }
  if (m.shape === 'rope') {
    return engine.addRope(x - m.len / 2, y, x + m.len / 2, y, 6, key, { ...opts, maxStrain: m.maxStrain });
  }
  if (m.shape === 'spring') {
    const dx = (Math.cos(angle) * m.len) / 2;
    const dy = (Math.sin(angle) * m.len) / 2;
    const body = engine.addBeam(x - dx, y - dy, x + dx, y + dy, key, { ...opts, spring: true, stiff: 0.12, breakable: false });
    body.data.spring = true;
    return body;
  }
  return null;
}
