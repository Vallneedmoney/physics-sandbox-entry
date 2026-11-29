// Every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size. 100 px = 1 m for challenge scores.
export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Gravity in px/s^2; flipped by the gravity tool. */
export const GRAVITY = 1400;

/** The pit for the bridge challenge: no ground between these x values. */
export const GAP = { x0: 520, x1: 760 };

/** Constraint relaxation passes per step; strain is measured after these. */
export const RELAX_PASSES = 8;

/** Verlet velocity damping per step (1 = no loss). */
export const DAMPING = 0.999;

/** A constraint snaps when its strain passes its material's maxStrain. */
export const STRAIN = {
  wood: 0.12,
  steel: 0.35,
  stone: 0.5,
  glass: 0.04,
  rope: 0.3,
  spring: 0.6,
  sand: 0.9,
};

export const PALETTE = {
  backdrop: '#0e1420',
  skyTop: '#1c2b4a',
  skyBottom: '#3a5a8c',
  sun: '#ffd76a',
  cloud: '#ffffff',
  ground: '#3d2f23',
  groundTop: '#5d8a4a',
  pit: '#0a0d14',
  wood: '#b07a3f',
  woodDark: '#8a5c2c',
  steel: '#9aa7b5',
  steelDark: '#6b7887',
  stone: '#8d8d94',
  stoneDark: '#6e6e75',
  glass: '#a8d8e8',
  rubber: '#e5534b',
  bowling: '#2b2f38',
  tnt: '#c0392b',
  balloon: '#e84a7a',
  rope: '#d9c08a',
  wheel: '#22262e',
  spring: '#f2c94c',
  magnet: '#c0392b',
  ice: '#bfe6f2',
  sand: '#c9a86a',
  panel: '#1a2233',
  panelEdge: '#33405e',
  text: '#eef1f5',
  muted: '#93a0b5',
  accent: '#f2c94c',
  danger: '#ff5a4e',
  ok: '#58d68d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where best challenge scores are kept between visits (this browser only). */
export const BEST_KEY = 'tumbleyard.best';

/** Tool order on the toolbar (keys 1..9, 0). */
export const TOOLS = ['beam', 'ball', 'grab', 'erase', 'pin', 'rotate', 'wind', 'quake', 'gravity', 'cannon'];

/** Material order on the palette. */
export const MATERIAL_ORDER = ['wood', 'steel', 'stone', 'glass', 'rubber', 'bowling', 'tnt', 'balloon', 'rope', 'wheel', 'spring', 'magnet', 'ice', 'sand'];
