// The 3 scored challenges + free play. One job: own the mode state, the
// test/drive/fire flows, the live score, and the best score in localStorage.
// Modes: free | tower | bridge | demolition.

import { TOWER_PAD, FORTRESS, GAP_LEFT, GAP_RIGHT, GROUND_Y } from './config.js';
import { materialById, buildBox, buildBeam, buildCart } from './materials.js';
import { addBody, removeBody, triggerQuake } from './engine.js';

const BEST_KEY = 'tumbleyard.best.v1';

export function loadBests() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return { tower: 0, bridge: 0, demolition: 0 };
    const b = JSON.parse(raw);
    return { tower: b.tower || 0, bridge: b.bridge || 0, demolition: b.demolition || 0 };
  } catch {
    return { tower: 0, bridge: 0, demolition: 0 };
  }
}

function saveBests(bests) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(bests));
  } catch {
    /* private mode: bests just don't persist */
  }
}

export function createChallenges(world, fx) {
  return {
    world,
    fx,
    mode: 'free',
    bests: loadBests(),
    score: 0,
    status: '', // right-hand status chip: Testing… / Driving… / Shots 3
    // tower test state
    testT: 0,
    testing: false,
    quakeDone: false,
    // bridge state
    cart: null,
    driving: false,
    driveT: 0,
    // demolition state
    shotsLeft: 3,
    fortressMass: 0,
    fortressStart: 0,
  };
}

export function setMode(ch, mode) {
  ch.mode = mode;
  ch.score = 0;
  ch.status = '';
  ch.testing = false;
  ch.driving = false;
  ch.cart = null;
  if (mode === 'demolition') {
    ch.shotsLeft = 3;
    ch.status = 'Shots 3';
  }
  if (ch.fx.hooks && ch.fx.hooks.onMode) ch.fx.hooks.onMode(mode);
}

// --- tower ---------------------------------------------------------------

// Tallest surviving point inside the pad, in metres above the ground.
export function towerHeight(ch) {
  let top = GROUND_Y;
  for (const b of ch.world.bodies) {
    if (b.dead) continue;
    for (const p of b.points) {
      if (p.x > TOWER_PAD.x && p.x < TOWER_PAD.x + TOWER_PAD.w && p.y < top) top = p.y;
    }
  }
  return Math.max(0, (GROUND_Y - top) / 100);
}

export function startTowerTest(ch) {
  if (ch.testing) return;
  ch.testing = true;
  ch.testT = 0;
  ch.quakeDone = false;
  ch.status = 'Testing…';
}

// --- bridge --------------------------------------------------------------

export function startDrive(ch) {
  if (ch.driving) return;
  const cart = buildCart(GAP_LEFT - 120, GROUND_Y - 28);
  for (const b of cart) addBody(ch.world, b);
  ch.cart = cart;
  ch.driving = true;
  ch.driveT = 0;
  ch.status = 'Driving…';
  // The cart rolls right on its own: give the wheels a push.
  for (const b of cart) {
    for (const p of b.points) {
      p.ox = p.x - 3.2;
    }
  }
}

// Cart progress across the gap, 0..1 (1 = fully past the right edge).
export function bridgeProgress(ch) {
  if (!ch.cart) return 0;
  const wheels = ch.cart.slice(0, 2);
  const xs = wheels.map((w) => w.points[0].x);
  const lead = Math.max(...xs);
  const p = (lead - GAP_LEFT) / (GAP_RIGHT - GAP_LEFT);
  return Math.max(0, Math.min(1, p));
}

// --- demolition ----------------------------------------------------------

export function buildFortress(ch) {
  const stone = materialById('stone');
  const wood = materialById('wood');
  const glass = materialById('glass');
  const bodies = [];
  const base = FORTRESS.y + FORTRESS.h;
  // Two stone walls with a wooden roof beam and a glass window.
  bodies.push(buildBox(stone, FORTRESS.x + 40, base - 30, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 40, base - 90, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 40, base - 150, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 160, base - 30, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 160, base - 90, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 280, base - 30, 60, 60));
  bodies.push(buildBox(stone, FORTRESS.x + 280, base - 90, 60, 60));
  bodies.push(buildBox(glass, FORTRESS.x + 160, base - 150, 80, 40));
  bodies.push(buildBeam(wood, FORTRESS.x + 10, base - 185, FORTRESS.x + 310, base - 185));
  bodies.push(buildBeam(wood, FORTRESS.x + 40, base - 120, FORTRESS.x + 160, base - 120));
  for (const b of bodies) {
    b.data.fortress = true;
    addBody(ch.world, b);
    markHome(b);
  }
  ch.fortressStart = bodies.length;
  ch.fortressMass = bodies.length;
  return bodies;
}

// % of the fortress displaced: bodies whose centroid moved > 40 px or broke.
export function demolitionScore(ch) {
  let standing = 0;
  for (const b of ch.world.bodies) {
    if (b.dead || !b.data.fortress) continue;
    const cx = b.points.reduce((s, p) => s + p.x, 0) / b.points.length;
    const cy = b.points.reduce((s, p) => s + p.y, 0) / b.points.length;
    const moved = Math.hypot(cx - (b.data.homeX || cx), cy - (b.data.homeY || cy));
    if (moved < 40) standing++;
  }
  const total = ch.fortressStart || 1;
  return Math.round(((total - standing) / total) * 100);
}

// --- per-frame update ----------------------------------------------------

export function updateChallenges(ch, dt) {
  const w = ch.world;
  if (ch.mode === 'tower') {
    if (ch.testing) {
      ch.testT += dt;
      if (ch.testT >= 10 && !ch.quakeDone) {
        ch.quakeDone = true;
        triggerQuake(w, 2);
        ch.status = 'Quake!';
      }
      if (ch.testT >= 12.5) {
        ch.testing = false;
        ch.score = Math.round(towerHeight(ch) * 10) / 10;
        ch.status = '';
        if (ch.score > ch.bests.tower) {
          ch.bests.tower = ch.score;
          saveBests(ch.bests);
        }
      } else {
        ch.score = Math.round(towerHeight(ch) * 10) / 10;
      }
    } else {
      ch.score = Math.round(towerHeight(ch) * 10) / 10;
    }
  }
  if (ch.mode === 'bridge' && ch.driving) {
    ch.driveT += dt;
    const p = bridgeProgress(ch);
    ch.score = Math.round(p * 100);
    // Keep the cart rolling: a gentle push while it is on the bridge.
    for (const b of ch.cart || []) {
      for (const pt of b.points) pt.x += 0.12;
    }
    if (p >= 1 || ch.driveT > 12) {
      ch.driving = false;
      ch.status = p >= 1 ? 'Crossed!' : 'Stalled';
      if (ch.score > ch.bests.bridge) {
        ch.bests.bridge = ch.score;
        saveBests(ch.bests);
      }
    }
  }
  if (ch.mode === 'demolition') {
    ch.score = demolitionScore(ch);
    if (ch.score > ch.bests.demolition) {
      ch.bests.demolition = ch.score;
      saveBests(ch.bests);
    }
  }
}

// Record a body's home position (for demolition displacement scoring).
export function markHome(body) {
  body.data.homeX = body.points.reduce((s, p) => s + p.x, 0) / body.points.length;
  body.data.homeY = body.points.reduce((s, p) => s + p.y, 0) / body.points.length;
}
