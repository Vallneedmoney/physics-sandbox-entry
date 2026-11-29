// Staged shots: deterministic builds + fixed sim time, one per screenshot.
// One job: put the game in its most readable state for each of the 4 shots.
// Each shot returns { steps } — main.js runs that many fixed steps, then the
// frame is rendered and window.__shotReady is set.

import { materialById, buildBox, buildBeam, buildBall, buildRope, buildCart } from './materials.js';
import { addBody, triggerQuake, makeLink } from './engine.js';
import { buildFortress, setMode } from './challenges.js';
import { burstDust, burstSparks, burstSmoke } from './particles.js';
import { TOWER_PAD, GROUND_Y, GAP_LEFT, GAP_RIGHT } from './config.js';

// A tower that leans: stone base, wood courses, glass near the top, slightly
// off-plumb so the quake tips it over while the frame is taken.
function stageTower(game) {
  const ch = game.challenges;
  setMode(ch, 'tower');
  const stone = materialById('stone');
  const wood = materialById('wood');
  const glass = materialById('glass');
  const rubber = materialById('rubber');
  const cx = TOWER_PAD.x + TOWER_PAD.w / 2;
  const base = GROUND_Y;
  const stack = [
    buildBox(stone, cx - 32, base - 30, 60, 60),
    buildBox(stone, cx + 32, base - 30, 60, 60),
    buildBox(glass, cx, base - 82, 80, 40),
    buildBeam(wood, cx - 62, base - 110, cx + 62, base - 110),
    buildBeam(wood, cx - 58, base - 168, cx + 58, base - 168),
    buildBeam(wood, cx - 54, base - 226, cx + 54, base - 226),
    buildBeam(wood, cx - 50, base - 284, cx + 50, base - 284),
    buildBeam(wood, cx - 44, base - 342, cx + 44, base - 342),
    buildBeam(wood, cx - 40, base - 400, cx + 40, base - 400),
  ];
  // Lean the top courses a touch so the collapse reads mid-frame.
  for (let i = 4; i < stack.length; i++) {
    for (const p of stack[i].points) p.x += (i - 3) * 3;
  }
  // Brace the courses together (diagonal welds, breakable): without them the
  // loose beams disintegrate at the first jolt instead of toppling as a
  // tower. The braces snap progressively on the tension side in the quake.
  for (let i = 0; i < stack.length - 1; i++) {
    const lower = stack[i];
    const upper = stack[i + 1];
    for (let k = 0; k < 2; k++) {
      const a = lower.points[k];
      const b = upper.points[k];
      const rest = Math.hypot(b.x - a.x, b.y - a.y);
      lower.links.push(makeLink(a, b, rest, 0.3, true, 'rod', 1));
    }
  }
  // Pin the stone base to the ground so the quake topples the top, not the
  // whole tower sliding away as one slab.
  for (const b of stack.slice(0, 2)) {
    b.points[2].inv = 0;
    b.points[3].inv = 0;
  }
  for (const b of stack) addBody(game.world, b);
  addBody(game.world, buildBall(rubber, 300, GROUND_Y - 26));
  // Short settle (the stack is unpinned, a long one slides apart), then the
  // quake, caught 0.7 s in while the top is coming down.
  return { steps: 60 * 2, quakeAt: 60 * 2, extra: 60 * 0.7 };
}

function stageBridge(game) {
  const ch = game.challenges;
  setMode(ch, 'bridge');
  const wood = materialById('wood');
  // One pinned plank as the deck, flush with the ground line, so the cart
  // rolls straight on instead of climbing a stack of planks.
  const plank = buildBeam(wood, GAP_LEFT - 30, GROUND_Y - 10, GAP_RIGHT + 30, GROUND_Y - 10);
  plank.points[0].inv = 0;
  plank.points[1].inv = 0;
  addBody(game.world, plank);
  // The cart, already on the deck and rolling, caught mid-gap.
  const cart = buildCart(GAP_LEFT + 40, GROUND_Y - 41);
  for (const b of cart) addBody(game.world, b);
  for (const b of cart) for (const p of b.points) p.ox = p.x - 5;
  ch.cart = cart;
  ch.driving = true;
  addBody(game.world, buildBall(materialById('rubber'), GAP_LEFT + 260, GROUND_Y - 39));
  return { steps: 60 * 0.6, quakeAt: -1, extra: 0 };
}

function stageDemolition(game) {
  const ch = game.challenges;
  setMode(ch, 'demolition');
  buildFortress(ch);
  ch.shotsLeft = 2;
  // One cannonball already in the air, arcing at the fortress.
  const ball = buildBall(materialById('bowling'), 430, 470);
  const p = ball.points[0];
  p.ox = p.x - 15;
  p.oy = p.y - 9;
  addBody(game.world, ball);
  // A second ball that already hit: debris + smoke where it landed.
  burstSparks(game.particles, 930, 560, 18);
  burstSmoke(game.particles, 950, 540, 8);
  burstDust(game.particles, 950, 620, 10);
  return { steps: 60 * 0.9, quakeAt: -1, extra: 0 };
}

function stageVehicle(game) {
  const ch = game.challenges;
  setMode(ch, 'free');
  const wood = materialById('wood');
  const balloon = materialById('balloon');
  const magnet = materialById('magnet');
  const glass = materialById('glass');
  const ropeMat = materialById('rope');
  // Balloon-lifted car: the car starts on the ground with the balloons just
  // above it and short ropes tied to the chassis ends, so the balloons lift
  // it gently instead of the ropes snapping on a long drop.
  const car = buildCart(420, GROUND_Y - 28);
  for (const b of car) addBody(game.world, b);
  const b1 = buildBall(balloon, 386, 500);
  const b2 = buildBall(balloon, 454, 500);
  addBody(game.world, b1);
  addBody(game.world, b2);
  const r1 = buildRope(ropeMat, 386, 524, 386, 586);
  const r2 = buildRope(ropeMat, 454, 524, 454, 586);
  // Tie both ends: rope top to its balloon, rope bottom to the chassis.
  r1.links.push(makeLink(r1.points[0], b1.points[0], 24, 0.9, false, 'rod', 1));
  r2.links.push(makeLink(r2.points[0], b2.points[0], 24, 0.9, false, 'rod', 1));
  r1.links.push(makeLink(r1.points[5], car[2].points[0], 12, 0.9, false, 'rod', 1));
  r2.links.push(makeLink(r2.points[5], car[2].points[1], 12, 0.9, false, 'rod', 1));
  addBody(game.world, r1);
  addBody(game.world, r2);
  // A magnet crane and a glass pane waiting on the ground.
  addBody(game.world, buildBox(magnet, 180, GROUND_Y - 15, 50, 30));
  addBody(game.world, buildBox(glass, 250, GROUND_Y - 20, 80, 40));
  return { steps: 60 * 2, quakeAt: -1, extra: 0 };
}

export const SHOTS = {
  collapse: stageTower,
  bridge: stageBridge,
  demolition: stageDemolition,
  vehicle: stageVehicle,
};

export function stageShot(game, name) {
  const fn = SHOTS[name];
  if (!fn) return null;
  return fn(game);
}
