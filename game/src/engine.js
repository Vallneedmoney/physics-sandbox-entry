// Verlet engine: points + distance constraints, fixed 1/60 s steps, no libraries.
// One job: integrate, relax constraints, collide, and snap over-strained joints.
// Bodies are plain objects: { id, kind, material, points[], links[], radius, data }.
// A point is { x, y, ox, oy, inv, r, fx, fy } — inv is inverse mass (0 = pinned).
// A link is { a, b, rest, maxStrain, breakable, kind, stiff } — kind: 'rod' | 'rope' | 'spring'.

import { WORLD_W, GROUND_Y, PIT_FLOOR, GAP_LEFT, GAP_RIGHT, GRAVITY, DT, RELAX_PASSES, DAMPING, clamp } from './config.js';

let nextBodyId = 1;
let nextPointId = 1;

export function makePoint(x, y, inv, r) {
  return { id: nextPointId++, x, y, ox: x, oy: y, inv, r: r || 6, fx: 0, fy: 0 };
}

export function makeLink(a, b, rest, maxStrain, breakable, kind, stiff) {
  return { a, b, rest, maxStrain: maxStrain || 0.5, breakable: !!breakable, kind: kind || 'rod', stiff: stiff === undefined ? 1 : stiff, strain: 0, broken: false };
}

export function makeBody(kind, material, points, links, radius, data) {
  return { id: nextBodyId++, kind, material, points, links, radius: radius || 0, data: data || {}, dead: false };
}

// --- world ---------------------------------------------------------------

export function createWorld(rng) {
  return {
    rng,
    bodies: [],
    gravityDir: 1, // 1 = down, -1 = up
    wind: 0, // px/s^2, decays each step
    quake: 0, // seconds of shaking left
    quakeT: 0,
    shake: 0, // render shake magnitude
    time: 0,
    events: [], // { type, x, y, power } — consumed by audio/particles
    stats: { breaks: 0, impacts: 0 },
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  return body;
}

export function removeBody(world, body) {
  body.dead = true;
}

export function allPoints(world) {
  const pts = [];
  for (const b of world.bodies) if (!b.dead) for (const p of b.points) pts.push(p);
  return pts;
}

export function bodyCount(world) {
  return world.bodies.filter((b) => !b.dead).length;
}

export function pointCount(world) {
  let n = 0;
  for (const b of world.bodies) if (!b.dead) n += b.points.length;
  return n;
}

// --- forces --------------------------------------------------------------

// Ground height at x: the yard floor, or the pit floor inside the gap.
export function groundAt(x) {
  if (x > GAP_LEFT && x < GAP_RIGHT) return PIT_FLOOR;
  return GROUND_Y;
}

function applyForces(world) {
  const g = GRAVITY * world.gravityDir;
  for (const b of world.bodies) {
    if (b.dead) continue;
    for (const p of b.points) {
      if (p.inv === 0) continue;
      p.fy += g;
      if (world.wind !== 0) p.fx += world.wind * (b.kind === 'balloon' ? 3 : 1);
      if (b.kind === 'balloon') p.fy -= GRAVITY * 4; // strong lift: a balloon must carry a car + rope
      if (b.kind === 'magnet') p.fy += g * 0.15;
    }
  }
  // Magnets pull steel points within range.
  for (const b of world.bodies) {
    if (b.dead || b.kind !== 'magnet') continue;
    const mx = (b.points[0].x + b.points[2].x) / 2;
    const my = (b.points[0].y + b.points[2].y) / 2;
    for (const o of world.bodies) {
      if (o.dead || o === b || o.material !== 'steel') continue;
      for (const p of o.points) {
        const dx = mx - p.x;
        const dy = my - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 150 * 150 && d2 > 400) {
          const d = Math.sqrt(d2);
          const pull = 2600 * p.inv * (1 - d / 150);
          p.fx += (dx / d) * pull;
          p.fy += (dy / d) * pull;
        }
      }
    }
  }
}

// --- integration ---------------------------------------------------------

function integrate(world) {
  const dt2 = DT * DT;
  for (const b of world.bodies) {
    if (b.dead) continue;
    // Balloons get extra air drag so a freed balloon drifts instead of
    // rocketing to a wall.
    const damp = b.kind === 'balloon' ? 0.97 : DAMPING;
    for (const p of b.points) {
      if (p.inv === 0) {
        p.ox = p.x;
        p.oy = p.y;
        p.fx = 0;
        p.fy = 0;
        continue;
      }
      let vx = (p.x - p.ox) * damp;
      let vy = (p.y - p.oy) * damp;
      // A balloon's rise is capped: it climbs steadily instead of rocketing,
      // and a tethered car rises with it at the same gentle speed.
      if (b.kind === 'balloon' && vy < -2.5) vy = -2.5;
      p.ox = p.x;
      p.oy = p.y;
      p.x += vx + p.fx * dt2;
      p.y += vy + p.fy * dt2;
      p.fx = 0;
      p.fy = 0;
    }
  }
}

// --- constraints ---------------------------------------------------------

function relax(world) {
  for (let iter = 0; iter < RELAX_PASSES; iter++) {
    for (const b of world.bodies) {
      if (b.dead) continue;
      for (const l of b.links) {
        if (l.broken) continue;
        const a = l.a;
        const b2 = l.b;
        const dx = b2.x - a.x;
        const dy = b2.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.0001;
        const diff = (d - l.rest) / d;
        const w = a.inv + b2.inv;
        if (w === 0) continue;
        const k = l.kind === 'spring' ? 0.25 : l.stiff;
        const off = diff * k;
        a.x += dx * off * (a.inv / w);
        a.y += dy * off * (a.inv / w);
        b2.x -= dx * off * (b2.inv / w);
        b2.y -= dy * off * (b2.inv / w);
      }
    }
  }
  // Strain is measured after relaxing, so the renderer's heat-glow is honest.
  for (const b of world.bodies) {
    if (b.dead) continue;
    for (const l of b.links) {
      if (l.broken) continue;
      const dx = l.b.x - l.a.x;
      const dy = l.b.y - l.a.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      l.strain = Math.abs(d - l.rest) / l.rest;
    }
  }
}

// --- collisions ----------------------------------------------------------

function collidePointGround(p, friction, bounce, world) {
  const gy = groundAt(p.x);
  if (p.y + p.r > gy) {
    const vy = p.y - p.oy;
    p.y = gy - p.r;
    if (vy > 2.5) {
      world.events.push({ type: 'thud', x: p.x, y: gy, power: clamp(vy / 22, 0.1, 1) });
      world.stats.impacts++;
    }
    // Friction eats sideways motion; bounce reflects the fall.
    p.ox = p.x - (p.x - p.ox) * (1 - friction);
    p.oy = p.y + vy * bounce;
  }
  if (p.y - p.r < 0) {
    p.y = p.r;
    p.oy = p.y + (p.y - p.oy) * 0.3;
  }
  if (p.x - p.r < 0) {
    p.x = p.r;
    p.ox = p.x + (p.x - p.ox) * 0.4;
  }
  if (p.x + p.r > WORLD_W) {
    p.x = WORLD_W - p.r;
    p.ox = p.x + (p.x - p.ox) * 0.4;
  }
}

// Circle (single-point body) vs a segment link: push them apart, split by
// inverse mass — a light rope yields to a heavy wheel, a pinned beam does not.
function collideCircleSegment(c, r, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const sx = a.x + dx * t;
  const sy = a.y + dy * t;
  const ox = c.x - sx;
  const oy = c.y - sy;
  const d = Math.sqrt(ox * ox + oy * oy);
  const min = r + 3;
  if (d < min && d > 0.0001) {
    const nx = ox / d;
    const ny = oy / d;
    const depth = min - d;
    const wa = c.inv;
    const wb = a.inv * (1 - t) + b.inv * t;
    const w = wa + wb || 1;
    c.x += nx * depth * (wa / w);
    c.y += ny * depth * (wa / w);
    a.x -= nx * depth * (wb / w) * (1 - t);
    a.y -= ny * depth * (wb / w) * (1 - t);
    b.x -= nx * depth * (wb / w) * t;
    b.y -= ny * depth * (wb / w) * t;
  }
}

// Any point vs any other body's segment: lets beams and boxes stack on each
// other instead of falling through. Inverse-mass weighted, with a bite of
// tangential friction (from both materials) so stacked beams grip instead of
// sliding straight off — while wheels keep rolling.
function collidePointSegment(p, a, b, friction) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 0.0001;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  t = clamp(t, 0, 1);
  const sx = a.x + dx * t;
  const sy = a.y + dy * t;
  const ox = p.x - sx;
  const oy = p.y - sy;
  const d = Math.sqrt(ox * ox + oy * oy);
  const min = p.r + 3;
  if (d >= min || d < 0.0001) return;
  const nx = ox / d;
  const ny = oy / d;
  const depth = min - d;
  const wa = p.inv;
  const wb = a.inv * (1 - t) + b.inv * t;
  const w = wa + wb || 1;
  // Velocity first: the push below must not become fake velocity.
  const vx = p.x - p.ox;
  const vy = p.y - p.oy;
  p.x += nx * depth * (wa / w);
  p.y += ny * depth * (wa / w);
  a.x -= nx * depth * (wb / w) * (1 - t);
  a.y -= ny * depth * (wb / w) * (1 - t);
  b.x -= nx * depth * (wb / w) * t;
  b.y -= ny * depth * (wb / w) * t;
  // Friction: keep the normal part of the velocity, damp the tangential part
  // by the materials' friction (wheels barely slow, sandbags grip hard).
  const keep = 1 - (friction === undefined ? 0.35 : friction) * 0.8;
  const vn = vx * nx + vy * ny;
  const vt = vx * -ny + vy * nx;
  const nvx = nx * vn + -ny * vt * keep;
  const nvy = ny * vn + nx * vt * keep;
  p.ox = p.x - nvx;
  p.oy = p.y - nvy;
}

function collide(world) {
  const bodies = world.bodies.filter((b) => !b.dead);
  // Circle vs circle.
  const circles = bodies.filter((b) => b.kind === 'ball' || b.kind === 'wheel' || b.kind === 'balloon');
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const A = circles[i];
      const B = circles[j];
      const pa = A.points[0];
      const pb = B.points[0];
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      const min = A.radius + B.radius;
      if (d < min && d > 0.0001) {
        const push = (min - d) / d / 2;
        const wa = pa.inv;
        const wb = pb.inv;
        const w = wa + wb || 1;
        pa.x -= dx * push * 2 * (wa / w);
        pa.y -= dy * push * 2 * (wa / w);
        pb.x += dx * push * 2 * (wb / w);
        pb.y += dy * push * 2 * (wb / w);
      }
    }
  }
  // Circles vs beam / box-edge segments.
  for (const c of circles) {
    const cp = c.points[0];
    for (const b of bodies) {
      if (b === c || b.kind === 'ball' || b.kind === 'wheel' || b.kind === 'balloon') continue;
      for (const l of b.links) {
        if (l.broken) continue;
        collideCircleSegment(cp, c.radius, l.a, l.b);
      }
    }
  }
  // Every point vs every other body's segments: stacking. Friction uses the
  // lower of the two materials (a wheel rolls on wood; ice slides on steel).
  for (const b of bodies) {
    const fP = (b.data.mat || {}).friction ?? 0.35;
    for (const p of b.points) {
      for (const o of bodies) {
        if (o === b) continue;
        const fO = (o.data.mat || {}).friction ?? 0.35;
        for (const l of o.links) {
          if (l.broken) continue;
          collidePointSegment(p, l.a, l.b, Math.min(fP, fO));
        }
      }
    }
  }
  // Ground / walls LAST, with per-material friction and bounce: no segment
  // push may leave a point under the floor.
  for (const b of bodies) {
    const m = b.data.mat || {};
    const friction = m.friction === undefined ? 0.35 : m.friction;
    const bounce = m.bounce === undefined ? 0.1 : m.bounce;
    for (const p of b.points) collidePointGround(p, friction, bounce, world);
  }
}

// --- breaking ------------------------------------------------------------

function breakCheck(world) {
  for (const b of world.bodies) {
    if (b.dead) continue;
    for (const l of b.links) {
      if (l.broken || !l.breakable) continue;
      if (l.strain > l.maxStrain) {
        l.broken = true;
        world.stats.breaks++;
        const mx = (l.a.x + l.b.x) / 2;
        const my = (l.a.y + l.b.y) / 2;
        world.events.push({ type: 'crack', x: mx, y: my, power: 0.8 });
        world.events.push({ type: 'splinters', x: mx, y: my, power: 1 });
      }
    }
  }
}

// --- TNT -----------------------------------------------------------------

export function explode(world, x, y, radius, power) {
  for (const b of world.bodies) {
    if (b.dead) continue;
    for (const p of b.points) {
      if (p.inv === 0) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < radius && d > 1) {
        const f = (1 - d / radius) * power;
        p.x += (dx / d) * f * 14;
        p.y += (dy / d) * f * 14 - f * 6;
      }
    }
  }
  world.shake = Math.max(world.shake, 14);
  world.events.push({ type: 'blast', x, y, power: 1 });
}

// --- step ----------------------------------------------------------------

export function stepWorld(world) {
  world.time += DT;
  if (world.quake > 0) {
    world.quake -= DT;
    world.quakeT += DT;
    world.shake = Math.max(world.shake, 5);
    // The ground heaves: every free point gets a sideways jolt. Strong
    // enough to topple a loose stack, weak enough that a pinned, braced
    // tower can ride it out.
    const jolt = Math.sin(world.quakeT * 31) * 15 + (world.rng() - 0.5) * 10;
    for (const b of world.bodies) {
      if (b.dead) continue;
      for (const p of b.points) if (p.inv !== 0) p.x += jolt * DT * 1.2;
    }
  }
  if (world.wind !== 0) world.wind *= 0.985;
  world.shake *= 0.9;
  applyForces(world);
  integrate(world);
  relax(world);
  collide(world);
  breakCheck(world);
  // Sweep the dead.
  world.bodies = world.bodies.filter((b) => !b.dead);
}

export function triggerQuake(world, seconds) {
  world.quake = seconds;
  world.quakeT = 0;
}
