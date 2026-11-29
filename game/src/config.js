// TUMBLEYARD tuning: world size, physics constants, colours, tool list.
// One job: every magic number the game runs on lives here, nowhere else.

// Logical canvas size. The world is measured in pixels; 100 px = 1 m.
export const WORLD_W = 1280;
export const WORLD_H = 702;
export const GROUND_Y = 640;
export const PIT_TOP = 640;
export const PIT_FLOOR = 700;
export const GAP_LEFT = 520;
export const GAP_RIGHT = 760;
export const PX_PER_M = 100;

// Physics.
export const DT = 1 / 60;
export const GRAVITY = 1500; // px / s^2
export const RELAX_PASSES = 8;
export const DAMPING = 0.999;
export const MAX_PARTICLES = 420;
export const CANNON_POS = { x: 72, y: 592 };

// Challenge geometry.
export const TOWER_PAD = { x: 880, y: 300, w: 360, h: 340 };
export const FORTRESS = { x: 900, y: 380, w: 320, h: 260 };

// Palette: sky, ground, UI.
export const SKY = {
  top: '#1c2a4a',
  mid: '#2e4a7a',
  low: '#4a6fa0',
  sun: '#ffd76a',
  sunHalo: 'rgba(255, 215, 106, 0.25)',
  hillFar: '#22375e',
  hillNear: '#2c4a72',
  dirt: '#4a3421',
  dirtDark: '#3a2817',
  grass: '#5da244',
  grassLight: '#7cbf5a',
  gap: '#0d0d14',
};

export const UI = {
  barBg: 'rgba(12, 18, 34, 0.92)',
  barBorder: '#2a3a5e',
  btnBg: '#1c2947',
  btnActive: '#f5b942',
  btnActiveText: '#1a1206',
  btnText: '#dbe4f5',
  accent: '#f5b942',
  danger: '#e5484d',
  ok: '#46c07a',
  muted: '#8fa0bd',
};

// Tools in keyboard order (1-9, 0). id, label, key.
export const TOOLS = [
  { id: 'beam', label: 'Beam', key: '1' },
  { id: 'part', label: 'Part', key: '2' },
  { id: 'grab', label: 'Grab', key: '3' },
  { id: 'erase', label: 'Erase', key: '4' },
  { id: 'pin', label: 'Pin', key: '5' },
  { id: 'rotate', label: 'Rotate', key: '6' },
  { id: 'wind', label: 'Wind', key: '7' },
  { id: 'quake', label: 'Quake', key: '8' },
  { id: 'gravity', label: 'Gravity', key: '9' },
  { id: 'cannon', label: 'Cannon', key: '0' },
];

// Modes.
export const MODES = [
  { id: 'free', label: 'Free play', hint: 'Build anything. Break everything.' },
  { id: 'tower', label: 'Tower', hint: 'Survive 10 s, then the quake hits!' },
  { id: 'bridge', label: 'Bridge', hint: 'Drive! Cross the gap.' },
  { id: 'demolition', label: 'Demolition', hint: 'Flatten the fortress. 3 shots.' },
];

// Clamp helper shared by sim and render.
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
