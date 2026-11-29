// The physics: a 2D verlet engine. Points carry position and previous
// position (so velocity is implicit); distance constraints hold bodies
// together; collisions push points out of the ground, walls, segments and
// each other. Nothing here draws or reads input: step() advances one fixed
// step and reports what happened (breaks, impacts, explosions) as events,
// so the caller can turn them into particles and sound.
import { DAMPING, FIELD, GAP, GRAVITY, RELAX_PASSES } from './config.js';

export function createEngine() {
  const points = [];
  const constraints = [];
  const bodies = [];
  let nextBody = 1;

  function addPoint(x, y, inv, r = 0, friction = 0.45, rest = 0.25) {
    const p = { x, y, px: x, py: y, ax: 0, ay: 0, inv, r, fixed: false, friction, rest, body: 0 };
    points.push(p);
    return points.length - 1;
  }

  function addConstraint(a, b, opts = {}) {
    const pa = points[a];
    const pb = points[b];
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y) || 0.0001;
    const c = {
      a, b, rest,
      maxStrain: opts.maxStrain ?? 0.2,
      breakable: opts.breakable !== false,
      spring: opts.spring ?? false,
      stiff: opts.stiff ?? 1,
      strain: 0,
      alive: true,
    };
    constraints.push(c);
    return constraints.length - 1;
  }

  function addBox(cx, cy, w, h, angle, mat, opts = {}) {
    const hw = w / 2;
    const hh = h / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const inv = opts.pointInv ?? 0.4;
    const friction = opts.friction ?? 0.45;
    const rest = opts.rest ?? 0.25;
    const corner = (dx, dy) => addPoint(cx + dx * cos - dy * sin, cy + dx * sin + dy * cos, inv, 0, friction, rest);
    const p0 = corner(-hw, -hh);
    const p1 = corner(hw, -hh);
    const p2 = corner(hw, hh);
    const p3 = corner(-hw, hh);
    const cons = [
      addConstraint(p0, p1, opts), addConstraint(p1, p2, opts),
      addConstraint(p2, p3, opts), addConstraint(p3, p0, opts),
      addConstraint(p0, p2, opts), addConstraint(p1, p3, opts),
    ];
    const body = { id: nextBody, kind: 'box', mat, pts: [p0, p1, p2, p3], cons, w, h, angle, alive: true, data: opts.data ?? {} };
    nextBody += 1;
    for (const pi of body.pts) points[pi].body = body.id;
    bodies.push(body);
    return body;
  }

  function addBall(cx, cy, r, mat, opts = {}) {
    const inv = opts.pointInv ?? 0.5;
    const p = addPoint(cx, cy, inv, r, opts.friction ?? 0.45, opts.rest ?? 0.25);
    const body = { id: nextBody, kind: 'ball', mat, pts: [p], cons: [], r, alive: true, data: opts.data ?? {} };
    nextBody += 1;
    for (const pi of body.pts) points[pi].body = body.id;
    bodies.push(body);
    return body;
  }

  function addBeam(x1, y1, x2, y2, mat, opts = {}) {
    const inv = opts.pointInv ?? 0.5;
    const a = addPoint(x1, y1, inv, 0, opts.friction ?? 0.45, opts.rest ?? 0.25);
    const b = addPoint(x2, y2, inv, 0, opts.friction ?? 0.45, opts.rest ?? 0.25);
    const cons = [addConstraint(a, b, opts)];
    const body = { id: nextBody, kind: 'beam', mat, pts: [a, b], cons, alive: true, data: opts.data ?? {} };
    nextBody += 1;
    for (const pi of body.pts) points[pi].body = body.id;
    bodies.push(body);
    return body;
  }

  function addRope(x1, y1, x2, y2, segments, mat, opts = {}) {
    const inv = opts.pointInv ?? 0.6;
    const pts = [];
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      pts.push(addPoint(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, inv, 0, opts.friction ?? 0.45, opts.rest ?? 0.25));
    }
    const cons = [];
    for (let i = 0; i < segments; i += 1) cons.push(addConstraint(pts[i], pts[i + 1], opts));
    const body = { id: nextBody, kind: 'rope', mat, pts, cons, alive: true, data: opts.data ?? {} };
    nextBody += 1;
    for (const pi of body.pts) points[pi].body = body.id;
    bodies.push(body);
    return body;
  }

  function removeBody(body) {
    body.alive = false;
    for (const ci of body.cons) constraints[ci].alive = false;
  }

  function groundAt(x) {
    return x >= GAP.x0 && x <= GAP.x1 ? Infinity : FIELD.groundY;
  }

  /** One fixed step. env: {gravity, wind, quake, time}. Returns events. */
  function step(dt, env) {
    const events = { broken: [], impacts: [], exploded: [], popped: [], fell: [] };
    const g = env.gravity ?? GRAVITY;
    const wind = env.wind ?? 0;
    const quake = env.quake ?? 0;
    const t = env.time ?? 0;
    const dt2 = dt * dt;

    // Forces: gravity, balloon lift, wind, magnet pull, quake shake.
    const magnets = bodies.filter((b) => b.alive && b.mat === 'magnet');
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (p.fixed) continue;
      p.ax = wind * 0.6;
      p.ay = g;
    }
    for (const b of bodies) {
      if (!b.alive) continue;
      if (b.mat === 'balloon') {
        for (const pi of b.pts) points[pi].ay -= 1800;
      }
      if (b.mat === 'magnet') continue;
      for (const m of magnets) {
        const mp = points[m.pts[0]];
        for (const pi of b.pts) {
          const p = points[pi];
          if (b.mat !== 'steel' && b.mat !== 'bowling' && b.mat !== 'wheel') continue;
          const dx = mp.x - p.x;
          const dy = mp.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 4 && d < 160) {
            const pull = 1100 * (1 - d / 160);
            p.ax += (dx / d) * pull;
            p.ay += (dy / d) * pull;
          }
        }
      }
    }
    if (quake > 0) {
      const shake = Math.sin(t * 42) * 1600 * quake;
      for (const p of points) if (!p.fixed) p.ax += shake;
    }

    // Verlet integrate.
    for (const p of points) {
      if (p.fixed) continue;
      const nx = p.x + (p.x - p.px) * DAMPING + p.ax * dt2;
      const ny = p.y + (p.y - p.py) * DAMPING + p.ay * dt2;
      p.px = p.x;
      p.py = p.y;
      p.x = nx;
      p.y = ny;
    }

    // Relax constraints; measure strain after the last pass.
    for (let pass = 0; pass < RELAX_PASSES; pass += 1) {
      for (const c of constraints) {
        if (!c.alive) continue;
        const a = points[c.a];
        const b = points[c.b];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - c.rest) / d;
        const k = c.spring ? c.stiff : 1;
        const wa = a.fixed ? 0 : a.inv;
        const wb = b.fixed ? 0 : b.inv;
        const sum = wa + wb;
        if (sum === 0) continue;
        const fa = (wa / sum) * k;
        const fb = (wb / sum) * k;
        a.x += dx * diff * fa;
        a.y += dy * diff * fa;
        b.x -= dx * diff * fb;
        b.y -= dy * diff * fb;
      }
    }
    for (const c of constraints) {
      if (!c.alive) continue;
      const a = points[c.a];
      const b = points[c.b];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      c.strain = Math.abs(d - c.rest) / c.rest;
      if (c.breakable && c.strain > c.maxStrain) {
        c.alive = false;
        events.broken.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, mat: 'wood' });
      }
    }

    // Collisions: ground, walls, segments, ball-ball.
    const segments = [];
    for (const b of bodies) {
      if (!b.alive) continue;
      if (b.kind === 'box') {
        for (let i = 0; i < 4; i += 1) segments.push([b.pts[i], b.pts[(i + 1) % 4], b.id]);
      } else if (b.kind === 'beam') {
        segments.push([b.pts[0], b.pts[1], b.id]);
      }
    }
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i];
      if (p.fixed) continue;
      const gy = groundAt(p.x);
      if (p.y + p.r > gy) {
        const vy = p.y - p.py;
        p.y = gy - p.r;
        if (vy > 3) {
          events.impacts.push({ x: p.x, y: gy, mag: vy });
          p.py = p.y + vy * p.rest;
        }
        const vx = p.x - p.px;
        p.px = p.x - vx * (1 - p.friction);
      }
      if (p.x - p.r < 0) p.x = p.r;
      if (p.x + p.r > FIELD.width) p.x = FIELD.width - p.r;
      if (p.y - p.r < 0) p.y = p.r;
      for (const [ai, bi, owner] of segments) {
        if (p.body === owner) continue;
        const a = points[ai];
        const b = points[bi];
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const len2 = abx * abx + aby * aby || 0.0001;
        let tt = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
        tt = Math.max(0, Math.min(1, tt));
        const cx = a.x + abx * tt;
        const cy = a.y + aby * tt;
        let dx = p.x - cx;
        let dy = p.y - cy;
        let d = Math.hypot(dx, dy);
        const minD = p.r + 2;
        if (d < minD) {
          if (d < 0.001) { dx = 0; dy = -1; d = 1; }
          const push = (minD - d) / d;
          p.x += dx * push;
          p.y += dy * push;
          void owner;
        }
      }
    }
    // Ball-ball collisions.
    const balls = bodies.filter((b) => b.alive && b.kind === 'ball');
    for (let i = 0; i < balls.length; i += 1) {
      for (let j = i + 1; j < balls.length; j += 1) {
        const pa = points[balls[i].pts[0]];
        const pb = points[balls[j].pts[0]];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const d = Math.hypot(dx, dy);
        const minD = balls[i].r + balls[j].r;
        if (d > 0.001 && d < minD) {
          const push = (minD - d) / d / 2;
          pa.x -= dx * push;
          pa.y -= dy * push;
          pb.x += dx * push;
          pb.y += dy * push;
        }
      }
    }

    // TNT: a hard shove sets it off, and so does a fast ball arriving
    // within arm's reach (a proximity fuse, so a cannon shot always works).
    for (const b of bodies) {
      if (!b.alive || b.mat !== 'tnt' || b.data.lit) continue;
      const c = points[b.pts[0]];
      const speed = Math.hypot(c.x - c.px, c.y - c.py) / dt;
      let fuse = speed > 380;
      if (!fuse) {
        const cx = (points[b.pts[0]].x + points[b.pts[2]].x) / 2;
        const cy = (points[b.pts[0]].y + points[b.pts[2]].y) / 2;
        for (const other of bodies) {
          if (!other.alive || other.kind !== 'ball' || other === b) continue;
          const op = points[other.pts[0]];
          const ospeed = Math.hypot(op.x - op.px, op.y - op.py) / dt;
          if (ospeed > 600 && Math.hypot(op.x - cx, op.y - cy) < 70) { fuse = true; break; }
        }
      }
      if (fuse) {
        b.data.lit = true;
        const cx = (points[b.pts[0]].x + points[b.pts[2]].x) / 2;
        const cy = (points[b.pts[0]].y + points[b.pts[2]].y) / 2;
        events.exploded.push({ x: cx, y: cy, radius: 200, power: 1100 });
        removeBody(b);
        for (const q of points) {
          if (q.fixed) continue;
          const dx = q.x - cx;
          const dy = q.y - cy;
          const d = Math.hypot(dx, dy);
          if (d > 4 && d < 200) {
            const kick = 1100 * (1 - d / 200) * Math.min(2, q.inv / 0.5) * dt;
            q.px -= (dx / d) * kick;
            q.py -= (dy / d) * kick;
          }
        }
      }
    }

    // Bodies that fell out of the world are gone.
    for (const b of bodies) {
      if (!b.alive) continue;
      let below = 0;
      for (const pi of b.pts) if (points[pi].y > FIELD.height + 80) below += 1;
      if (below === b.pts.length) {
        removeBody(b);
        events.fell.push(b.id);
      }
    }

    return events;
  }

  function snapshot() {
    return structuredClone({ points, constraints, bodies, nextBody });
  }

  function restore(snap) {
    points.length = 0;
    constraints.length = 0;
    bodies.length = 0;
    for (const p of snap.points) points.push(p);
    for (const c of snap.constraints) constraints.push(c);
    for (const b of snap.bodies) bodies.push(b);
    nextBody = snap.nextBody;
  }

  return {
    points, constraints, bodies,
    addPoint, addConstraint, addBox, addBall, addBeam, addRope,
    removeBody, step, snapshot, restore,
  };
}
