// The 10 tools and the material palette: what the mouse does in the yard.
// A tool either spawns (beam draws a line, ball drops a part), grabs a point,
// erases, pins, rotates, or fires an effect (wind, quake, gravity, cannon).
// Mutating actions push an engine snapshot first, so U undoes them.
import { FIELD, TOOLS } from './config.js';
import { MATERIALS, spawnMaterial } from './materials.js';

const SNAP_DEG = Math.PI / 12;

function nearestPoint(engine, x, y, maxD) {
  let best = -1;
  let bestD = maxD;
  for (let i = 0; i < engine.points.length; i += 1) {
    const p = engine.points[i];
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function bodyAt(engine, x, y, maxD) {
  for (const b of engine.bodies) {
    if (!b.alive) continue;
    for (const pi of b.pts) {
      const p = engine.points[pi];
      if (Math.hypot(p.x - x, p.y - y) < maxD) return b;
    }
  }
  return null;
}

export function createTools(engine) {
  const state = {
    tool: 'beam',
    material: 'wood',
    drag: null,
    grabPoint: -1,
    grabX: 0,
    grabY: 0,
    wind: { x: 0, y: 0, t: 0 },
    quake: 0,
    gravity: 1,
    cannonAim: null,
  };
  const undoStack = [];

  function pushUndo() {
    undoStack.push(engine.snapshot());
    if (undoStack.length > 20) undoStack.shift();
  }

  function undo() {
    const snap = undoStack.pop();
    if (snap) engine.restore(snap);
  }

  function selectTool(id) {
    if (TOOLS.includes(id)) {
      state.tool = id;
      state.drag = null;
      state.grabPoint = -1;
      state.cannonAim = null;
    }
  }

  function selectMaterial(key) {
    if (MATERIALS[key]) state.material = key;
  }

  function beamMaterial() {
    const key = state.material;
    if (key === 'wood' || key === 'steel' || key === 'spring' || key === 'rope') return key;
    return 'wood';
  }

  function onDown(x, y, canFire) {
    const t = state.tool;
    if (t === 'beam') {
      state.drag = { x1: x, y1: y, x2: x, y2: y };
      return;
    }
    if (t === 'ball') {
      pushUndo();
      spawnMaterial(engine, state.material, x, y, 0);
      return;
    }
    if (t === 'grab') {
      const pi = nearestPoint(engine, x, y, 36);
      if (pi >= 0) {
        state.grabPoint = pi;
        state.grabX = x;
        state.grabY = y;
      }
      return;
    }
    if (t === 'erase') {
      const b = bodyAt(engine, x, y, 30);
      if (b) {
        pushUndo();
        engine.removeBody(b);
      }
      return;
    }
    if (t === 'pin') {
      const pi = nearestPoint(engine, x, y, 30);
      if (pi >= 0) {
        pushUndo();
        engine.points[pi].fixed = !engine.points[pi].fixed;
      }
      return;
    }
    if (t === 'rotate') {
      const b = bodyAt(engine, x, y, 40);
      if (b) {
        pushUndo();
        const pts = b.pts.map((pi) => engine.points[pi]);
        const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
        const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
        const a = Math.PI / 12;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        for (const p of pts) {
          const dx = p.x - cx;
          const dy = p.y - cy;
          const nx = cx + dx * cos - dy * sin;
          const ny = cy + dx * sin + dy * cos;
          p.px += nx - p.x;
          p.py += ny - p.y;
          p.x = nx;
          p.y = ny;
        }
      }
      return;
    }
    if (t === 'wind') {
      state.drag = { x1: x, y1: y, x2: x, y2: y };
      return;
    }
    if (t === 'quake') {
      state.quake = 1;
      return;
    }
    if (t === 'gravity') {
      state.gravity *= -1;
      return;
    }
    if (t === 'cannon') {
      if (canFire && !canFire()) return;
      fireCannon(x, y);
      return 'fired';
    }
  }

  function fireCannon(x, y) {
    pushUndo();
    const ox = 60;
    const oy = FIELD.groundY - 60;
    const dx = x - ox;
    const dy = y - oy;
    const d = Math.hypot(dx, dy) || 1;
    const speed = 1150;
    const b = spawnMaterial(engine, 'bowling', ox, oy, 0);
    if (!b) return;
    const p = engine.points[b.pts[0]];
    p.px = p.x - (dx / d) * speed * (1 / 60);
    p.py = p.y - (dy / d) * speed * (1 / 60);
  }

  function onMove(x, y) {
    if (state.tool === 'beam' || state.tool === 'wind') {
      if (state.drag) {
        state.drag.x2 = x;
        state.drag.y2 = y;
      }
      return;
    }
    if (state.tool === 'grab' && state.grabPoint >= 0) {
      state.grabX = x;
      state.grabY = y;
      return;
    }
    if (state.tool === 'cannon') {
      state.cannonAim = { x, y };
    }
  }

  function onUp(x, y) {
    if (state.tool === 'beam' && state.drag) {
      const dx = state.drag.x2 - state.drag.x1;
      const dy = state.drag.y2 - state.drag.y1;
      const len = Math.hypot(dx, dy);
      if (len > 30) {
        const angle = Math.round(Math.atan2(dy, dx) / SNAP_DEG) * SNAP_DEG;
        const cx = (state.drag.x1 + state.drag.x2) / 2;
        const cy = (state.drag.y1 + state.drag.y2) / 2;
        const key = beamMaterial();
        pushUndo();
        if (key === 'rope') {
          spawnMaterial(engine, 'rope', cx, cy, angle);
        } else {
          spawnMaterial(engine, key, cx, cy, angle);
        }
        void len;
      }
      state.drag = null;
      return;
    }
    if (state.tool === 'wind' && state.drag) {
      const dx = state.drag.x2 - state.drag.x1;
      const dy = state.drag.y2 - state.drag.y1;
      const d = Math.hypot(dx, dy);
      if (d > 20) {
        state.wind = { x: (dx / d) * 900, y: (dy / d) * 300, t: 3 };
      }
      state.drag = null;
      return;
    }
    if (state.tool === 'grab') state.grabPoint = -1;
  }

  function applyGrab() {
    if (state.grabPoint < 0) return;
    const p = engine.points[state.grabPoint];
    if (!p) { state.grabPoint = -1; return; }
    p.px = p.x;
    p.py = p.y;
    p.x += (state.grabX - p.x) * 0.4;
    p.y += (state.grabY - p.y) * 0.4;
  }

  function update(dt) {
    if (state.wind.t > 0) state.wind.t = Math.max(0, state.wind.t - dt);
    if (state.quake > 0) state.quake = Math.max(0, state.quake - dt / 3);
    applyGrab();
  }

  function beamGhost() {
    if (state.tool !== 'beam' || !state.drag) return null;
    const dx = state.drag.x2 - state.drag.x1;
    const dy = state.drag.y2 - state.drag.y1;
    const len = Math.hypot(dx, dy);
    if (len < 30) return null;
    const angle = Math.round(Math.atan2(dy, dx) / SNAP_DEG) * SNAP_DEG;
    return {
      x1: state.drag.x1, y1: state.drag.y1,
      x2: state.drag.x1 + Math.cos(angle) * len,
      y2: state.drag.y1 + Math.sin(angle) * len,
      angle,
      len: Math.round(len),
      material: beamMaterial(),
    };
  }

  function windGhost() {
    if (state.tool !== 'wind' || !state.drag) return null;
    const dx = state.drag.x2 - state.drag.x1;
    const dy = state.drag.y2 - state.drag.y1;
    if (Math.hypot(dx, dy) < 20) return null;
    return { x1: state.drag.x1, y1: state.drag.y1, x2: state.drag.x2, y2: state.drag.y2 };
  }

  function clearAll() {
    pushUndo();
    for (const b of [...engine.bodies]) if (b.alive) engine.removeBody(b);
  }

  return {
    state, selectTool, selectMaterial, onDown, onMove, onUp,
    undo, update, beamGhost, windGhost, clearAll, fireCannon,
  };
}
