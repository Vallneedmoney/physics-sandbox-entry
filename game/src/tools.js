// The 10 tools + undo / clear / pause state. One job: turn mouse + keys into
// world edits, and keep a snapshot stack so every edit can be undone.
// The toolbelt owns the ghost preview and the cannon aim; render reads them.

import { CANNON_POS, GRAVITY, DT } from './config.js';
import { materialById, buildBeam, buildSpring, buildRope, spawnMaterial } from './materials.js';
import { addBody, removeBody, triggerQuake, explode, makePoint, makeLink, makeBody } from './engine.js';
import { burstDust, burstSplinters } from './particles.js';
import { playEvent } from './audio.js';

export function createToolbelt(world, fx) {
  return {
    world,
    fx, // { particles, audio, hooks }
    tool: 'beam',
    material: 'wood',
    paused: false,
    slowmo: false,
    ghost: null, // { x1, y1, x2, y2, len, angleDeg, ok }
    aim: null, // { x, y } cannon target while aiming
    grabbed: null,
    mouse: { x: 0, y: 0, down: false },
    undoStack: [],
    dragStart: null,
  };
}

// --- snapshots -----------------------------------------------------------

function snapshot(world) {
  return JSON.stringify(
    world.bodies
      .filter((b) => !b.dead)
      .map((b) => ({
        kind: b.kind,
        material: b.material,
        radius: b.radius,
        data: { mat: b.material, w: b.data.w, h: b.data.h, angle: b.data.angle, len: b.data.len },
        points: b.points.map((p) => [p.x, p.y, p.ox, p.oy, p.inv, p.r]),
        links: b.links.map((l) => [b.points.indexOf(l.a), b.points.indexOf(l.b), l.rest, l.maxStrain, l.breakable, l.kind, l.stiff]),
      })),
  );
}

export function pushUndo(tb) {
  tb.undoStack.push(snapshot(tb.world));
  if (tb.undoStack.length > 30) tb.undoStack.shift();
}

export function undo(tb) {
  const s = tb.undoStack.pop();
  if (!s) return false;
  const items = JSON.parse(s);
  tb.world.bodies = [];
  for (const it of items) {
    const pts = it.points.map(([x, y, ox, oy, inv, r]) => {
      const p = makePoint(x, y, inv, r);
      p.ox = ox;
      p.oy = oy;
      return p;
    });
    const links = it.links.map(([ai, bi, rest, maxStrain, brk, kind, stiff]) => makeLink(pts[ai], pts[bi], rest, maxStrain, brk, kind, stiff));
    const mat = materialById(it.material);
    tb.world.bodies.push(makeBody(it.kind, it.material, pts, links, it.radius, { mat, w: it.data.w, h: it.data.h, angle: it.data.angle, len: it.data.len }));
  }
  return true;
}

export function clearWorld(tb, keepShots) {
  pushUndo(tb);
  for (const b of tb.world.bodies) removeBody(tb.world, b);
  tb.world.bodies = [];
  if (tb.fx.hooks && tb.fx.hooks.onClear) tb.fx.hooks.onClear();
}

// --- picking -------------------------------------------------------------

function nearestPoint(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const b of world.bodies) {
    if (b.dead) continue;
    for (const p of b.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  return best;
}

function bodyAt(world, x, y) {
  let best = null;
  let bestD = 34;
  for (const b of world.bodies) {
    if (b.dead) continue;
    if (b.kind === 'ball' || b.kind === 'wheel' || b.kind === 'balloon') {
      const p = b.points[0];
      const d = Math.hypot(p.x - x, p.y - y) - b.radius;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
      continue;
    }
    for (const p of b.points) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
  }
  return best;
}

// --- mouse ---------------------------------------------------------------

export function toolMouseDown(tb, x, y) {
  const world = tb.world;
  tb.mouse.down = true;
  tb.mouse.x = x;
  tb.mouse.y = y;
  const mat = materialById(tb.material);
  if (tb.tool === 'beam') {
    tb.dragStart = { x, y };
    tb.ghost = { x1: x, y1: y, x2: x, y2: y, len: 0, angleDeg: 0, ok: false };
  } else if (tb.tool === 'part') {
    pushUndo(tb);
    const body = spawnMaterial(mat, x, y, 0);
    addBody(world, body);
    playEvent(tb.fx.audio, { type: 'click' });
    if (tb.fx.hooks && tb.fx.hooks.onBuild) tb.fx.hooks.onBuild(body);
  } else if (tb.tool === 'grab') {
    tb.grabbed = nearestPoint(world, x, y, 48);
  } else if (tb.tool === 'erase') {
    const b = bodyAt(world, x, y);
    if (b) {
      pushUndo(tb);
      const cx = b.points.reduce((s, p) => s + p.x, 0) / b.points.length;
      const cy = b.points.reduce((s, p) => s + p.y, 0) / b.points.length;
      burstSplinters(tb.fx.particles, cx, cy, 8, mat.color);
      removeBody(world, b);
      if (tb.fx.hooks && tb.fx.hooks.onErase) tb.fx.hooks.onErase(b);
    }
  } else if (tb.tool === 'pin') {
    const p = nearestPoint(world, x, y, 34);
    if (p) {
      pushUndo(tb);
      if (p.inv === 0) {
        p.inv = p.pinInv || 0.1;
      } else {
        p.pinInv = p.inv;
        p.inv = 0;
        p.ox = p.x;
        p.oy = p.y;
      }
      playEvent(tb.fx.audio, { type: 'click' });
    }
  } else if (tb.tool === 'rotate') {
    const b = bodyAt(world, x, y);
    if (b) {
      pushUndo(tb);
      rotateBody(b, Math.PI / 12);
      playEvent(tb.fx.audio, { type: 'click' });
    }
  } else if (tb.tool === 'wind') {
    world.wind = (x < 640 ? 1 : -1) * 1100;
    playEvent(tb.fx.audio, { type: 'whoosh' });
    burstDust(tb.fx.particles, x, y, 10);
  } else if (tb.tool === 'quake') {
    triggerQuake(world, 2);
    playEvent(tb.fx.audio, { type: 'boom' });
  } else if (tb.tool === 'gravity') {
    world.gravityDir *= -1;
    playEvent(tb.fx.audio, { type: 'whoosh' });
  } else if (tb.tool === 'cannon') {
    tb.aim = { x, y };
  }
}

export function toolMouseMove(tb, x, y) {
  tb.mouse.x = x;
  tb.mouse.y = y;
  if (tb.grabbed) {
    tb.grabbed.x = x;
    tb.grabbed.y = y;
    tb.grabbed.ox = x;
    tb.grabbed.oy = y;
  }
  if (tb.tool === 'beam' && tb.dragStart) {
    let dx = x - tb.dragStart.x;
    let dy = y - tb.dragStart.y;
    const len = Math.hypot(dx, dy);
    // Snap the beam angle to 15-degree steps for precise placement.
    let ang = Math.atan2(dy, dx);
    const snap = Math.PI / 12;
    ang = Math.round(ang / snap) * snap;
    const cl = Math.min(len, 260);
    dx = Math.cos(ang) * cl;
    dy = Math.sin(ang) * cl;
    tb.ghost = {
      x1: tb.dragStart.x,
      y1: tb.dragStart.y,
      x2: tb.dragStart.x + dx,
      y2: tb.dragStart.y + dy,
      len: Math.round(cl),
      angleDeg: Math.round((ang * 180) / Math.PI),
      ok: cl >= 24,
    };
  }
  if (tb.tool === 'cannon' && tb.aim) tb.aim = { x, y };
}

export function toolMouseUp(tb, x, y) {
  tb.mouse.down = false;
  if (tb.tool === 'beam' && tb.ghost && tb.ghost.ok) {
    const mat = materialById(tb.material);
    pushUndo(tb);
    let body;
    if (mat.shape === 'spring') body = buildSpring(mat, tb.ghost.x1, tb.ghost.y1, tb.ghost.x2, tb.ghost.y2);
    else if (mat.shape === 'rope') body = buildRope(mat, tb.ghost.x1, tb.ghost.y1, tb.ghost.x2, tb.ghost.y2);
    else body = buildBeam(mat.id === 'wood' || mat.id === 'steel' ? mat : materialById('wood'), tb.ghost.x1, tb.ghost.y1, tb.ghost.x2, tb.ghost.y2);
    addBody(tb.world, body);
    playEvent(tb.fx.audio, { type: 'click' });
    if (tb.fx.hooks && tb.fx.hooks.onBuild) tb.fx.hooks.onBuild(body);
  }
  if (tb.tool === 'cannon' && tb.aim) {
    fireCannon(tb, tb.aim.x, tb.aim.y);
    tb.aim = null;
  }
  tb.ghost = null;
  tb.dragStart = null;
  tb.grabbed = null;
}

// Rotate a body around its centroid by `ang` radians; zero its velocity.
export function rotateBody(body, ang) {
  const cx = body.points.reduce((s, p) => s + p.x, 0) / body.points.length;
  const cy = body.points.reduce((s, p) => s + p.y, 0) / body.points.length;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (const p of body.points) {
    const dx = p.x - cx;
    const dy = p.y - cy;
    p.x = cx + dx * c - dy * s;
    p.y = cy + dx * s + dy * c;
    p.ox = p.x;
    p.oy = p.y;
  }
  if (body.data.angle !== undefined) body.data.angle += ang;
}

// Fire one cannonball from the cannon toward (tx, ty).
export function fireCannon(tb, tx, ty) {
  if (tb.fx.hooks && tb.fx.hooks.beforeFire && !tb.fx.hooks.beforeFire()) return false;
  pushUndo(tb);
  const dx = tx - CANNON_POS.x;
  const dy = ty - CANNON_POS.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 980;
  const ball = spawnMaterial(materialById('bowling'), CANNON_POS.x, CANNON_POS.y, 0);
  const p = ball.points[0];
  // Give the verlet point an initial velocity via its previous position.
  p.ox = p.x - (dx / d) * speed * DT;
  p.oy = p.y - (dy / d) * speed * DT;
  ball.data.cannonball = true;
  addBody(tb.world, ball);
  playEvent(tb.fx.audio, { type: 'boom' });
  burstDust(tb.fx.particles, CANNON_POS.x, CANNON_POS.y, 8);
  if (tb.fx.hooks && tb.fx.hooks.onFire) tb.fx.hooks.onFire(ball);
  return true;
}

// Predicted cannonball path, for the aim dots. Euler, 12 dots, 1/30 s apart.
export function trajectoryDots(tx, ty) {
  const dx = tx - CANNON_POS.x;
  const dy = ty - CANNON_POS.y;
  const d = Math.hypot(dx, dy) || 1;
  let vx = (dx / d) * 980;
  let vy = (dy / d) * 980;
  let x = CANNON_POS.x;
  let y = CANNON_POS.y;
  const dots = [];
  const step = 1 / 30;
  for (let i = 0; i < 12; i++) {
    x += vx * step;
    y += vy * step;
    vy += GRAVITY * step;
    dots.push({ x, y });
  }
  return dots;
}

// TNT goes off on a hard impact: check cannonballs and fast bodies each step.
export function checkTnt(world, fx) {
  for (const b of world.bodies) {
    if (b.dead || b.kind !== 'tnt') continue;
    const p = b.points[0];
    const v = Math.hypot(p.x - p.ox, p.y - p.oy) / DT;
    if (v > 620) {
      const cx = b.points.reduce((s, q) => s + q.x, 0) / b.points.length;
      const cy = b.points.reduce((s, q) => s + q.y, 0) / b.points.length;
      removeBody(world, b);
      explode(world, cx, cy, 240, 1);
      if (fx.hooks && fx.hooks.onExplode) fx.hooks.onExplode(b);
    }
  }
}
