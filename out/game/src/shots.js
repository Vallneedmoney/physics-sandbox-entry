// The four screenshot scenes. Each one builds a real scene with the same
// spawn functions the player uses, runs the same simulation a fixed number
// of steps, and hands back a world the renderer can paint — so a screenshot
// is the game itself, mid-action, not a mock-up. The caller seeds
// Math.random before staging, so a scene is identical on every run.
import { FIELD, GAP, GRAVITY, STEP } from './config.js';
import { spawnMaterial } from './materials.js';

function stepMany(engine, tools, challenges, particles, audio, n, env) {
  for (let i = 0; i < n; i += 1) {
    tools.update(STEP);
    const events = engine.step(STEP, env);
    for (const b of events.broken) particles.splinters(b.x, b.y, '#b07a3f', 6);
    for (const e of events.exploded) particles.explosion(e.x, e.y);
    for (const im of events.impacts) if (im.mag > 400) particles.dust(im.x, im.y, 4);
    particles.update(STEP);
    challenges.update(STEP);
  }
}

function envFor(tools, t) {
  return {
    gravity: GRAVITY * tools.state.gravity,
    wind: tools.state.wind.t > 0 ? tools.state.wind.x : 0,
    quake: tools.state.quake,
    time: t,
  };
}

function collapse(engine, tools, challenges, particles, audio) {
  // setMode('tower') already builds the stable box tower on the pad.
  challenges.setMode('tower');
  spawnMaterial(engine, 'rubber', 790, FIELD.groundY - 30, 0);
  let t = 0;
  stepMany(engine, tools, challenges, particles, audio, 40, envFor(tools, t));
  t = 40 * STEP;
  challenges.start();
  stepMany(engine, tools, challenges, particles, audio, 30, envFor(tools, t));
  t = 70 * STEP;
  tools.state.quake = 0.5;
  // 15 quake steps: the tower is leaning hard and starting to break apart.
  stepMany(engine, tools, challenges, particles, audio, 15, envFor(tools, t));
  return { time: 85 * STEP, shake: 0 };
}

function bridge(engine, tools, challenges, particles, audio) {
  challenges.setMode('bridge');
  // Two planks exactly spanning bank to bank (500 to 780), welded at the
  // middle joint and pinned at both ends, flush with the ground so the
  // cart rolls straight on.
  const deckY = FIELD.groundY - 8;
  const b1 = engine.addBeam(500, deckY, 640, deckY, 'wood', { pointInv: 0.5, maxStrain: 0.3, breakable: false, friction: 0.6, rest: 0.3 });
  const b2 = engine.addBeam(640, deckY, 780, deckY, 'wood', { pointInv: 0.5, maxStrain: 0.3, breakable: false, friction: 0.6, rest: 0.3 });
  engine.addConstraint(b1.pts[1], b2.pts[0], { maxStrain: 0.3, breakable: false });
  engine.points[b1.pts[0]].fixed = true;
  engine.points[b2.pts[1]].fixed = true;
  spawnMaterial(engine, 'rubber', 900, FIELD.groundY - 30, 0);
  challenges.start();
  let t = 0;
  // At 180 px/s the cart reaches mid-gap around step 110; capture it there.
  stepMany(engine, tools, challenges, particles, audio, 110, envFor(tools, t));
  t = 110 * STEP;
  return { time: t, shake: 0 };
}

function demolition(engine, tools, challenges, particles, audio) {
  challenges.setMode('demolition');
  spawnMaterial(engine, 'stone', 300, FIELD.groundY - 30, 0);
  spawnMaterial(engine, 'wood', 300, FIELD.groundY - 95, 0);
  let t = 0;
  stepMany(engine, tools, challenges, particles, audio, 30, envFor(tools, t));
  t = 30 * STEP;
  tools.fireCannon(980, FIELD.groundY - 130);
  // The ball arrives in ~48 steps; capture just after the TNT goes off,
  // while the debris is still in the air around the fortress.
  stepMany(engine, tools, challenges, particles, audio, 45, envFor(tools, t));
  return { time: 75 * STEP, shake: 0 };
}

function vehicle(engine, tools, challenges, particles, audio) {
  challenges.setMode('free');
  challenges.clear();
  // The car sits on solid ground left of the gap (gap is x 520-760).
  const chassis = spawnMaterial(engine, 'wood', 380, FIELD.groundY - 80, 0);
  const w1 = spawnMaterial(engine, 'wheel', 340, FIELD.groundY - 40, 0);
  const w2 = spawnMaterial(engine, 'wheel', 420, FIELD.groundY - 40, 0);
  // Axles: weld each wheel to the nearest end of the chassis plank.
  engine.addConstraint(w1.pts[0], chassis.pts[0], { maxStrain: 0.5, breakable: false });
  engine.addConstraint(w2.pts[0], chassis.pts[1], { maxStrain: 0.5, breakable: false });
  const balloon = spawnMaterial(engine, 'balloon', 380, FIELD.groundY - 210, 0);
  const rope = engine.addRope(380, FIELD.groundY - 94, 380, FIELD.groundY - 188, 4, 'rope', { maxStrain: 0.3, breakable: false });
  // Tether: balloon to rope top, rope bottom to both chassis ends, so the
  // balloon really lifts the car instead of floating away on its own.
  engine.addConstraint(balloon.pts[0], rope.pts[rope.pts.length - 1], { maxStrain: 0.5, breakable: false });
  engine.addConstraint(rope.pts[0], chassis.pts[0], { maxStrain: 0.5, breakable: false });
  engine.addConstraint(rope.pts[0], chassis.pts[1], { maxStrain: 0.5, breakable: false });
  spawnMaterial(engine, 'magnet', 150, FIELD.groundY - 30, 0);
  spawnMaterial(engine, 'steel', 210, FIELD.groundY - 30, 0);
  spawnMaterial(engine, 'glass', 200, FIELD.groundY - 30, 0);
  let t = 0;
  for (let i = 0; i < 60; i += 1) {
    tools.update(STEP);
    const events = engine.step(STEP, envFor(tools, t));
    for (const b of events.broken) particles.splinters(b.x, b.y, '#b07a3f', 6);
    for (const e of events.exploded) particles.explosion(e.x, e.y);
    particles.update(STEP);
    challenges.update(STEP);
    t += STEP;
  }
  return { time: t, shake: 0 };
}

const STAGES = { collapse, bridge, demolition, vehicle };

export function stageShot(name, world) {
  const fn = STAGES[name];
  if (!fn) return null;
  const { engine, tools, challenges, particles, audio } = world;
  const shot = fn(engine, tools, challenges, particles, audio);
  return { ...shot, screen: 'play' };
}
