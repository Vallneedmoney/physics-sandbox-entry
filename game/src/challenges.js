// The three scored challenges on top of free play. Each one sets up its
// scene, runs a timed test, and reports a score the player can beat:
//   TOWER — tallest tower that survives 10 s, then a magnitude-7 quake.
//   BRIDGE — span the 6 m gap and drive the cart across it.
//   DEMOLITION — flatten the fortress with 3 cannon shots.
// Best scores live in localStorage; a challenge never blocks free play.
import { BEST_KEY, FIELD, GAP } from './config.js';
import { spawnMaterial } from './materials.js';

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveBest(best) {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    // Headless or private mode: best scores simply do not persist.
  }
}

export function createChallenges(engine, tools) {
  const best = loadBest();
  const state = {
    mode: 'free',
    phase: 'build',
    t: 0,
    score: 0,
    shotsLeft: 3,
    peakHeight: 0,
    cartMaxX: 0,
    cart: null,
    fortress: [],
    message: '',
    driving: false,
  };

  function clearYard() {
    for (const b of [...engine.bodies]) if (b.alive) engine.removeBody(b);
  }

  function clear() {
    clearYard();
  }

  function starterSet() {
    spawnMaterial(engine, 'wood', 300, FIELD.groundY - 20, 0.5);
    spawnMaterial(engine, 'wood', 360, FIELD.groundY - 20, -0.5);
    spawnMaterial(engine, 'wood', 330, FIELD.groundY - 90, 0);
    spawnMaterial(engine, 'rubber', 500, FIELD.groundY - 30, 0);
    spawnMaterial(engine, 'balloon', 700, FIELD.groundY - 120, 0);
  }

  function buildTowerBase() {
    // A starter tower, 5 levels of 2 boxes, stone below and sandbags above,
    // so it stands on its own until the test's quake topples it. It stands
    // on solid ground right of the gap (the gap is x 520-760). The boxes are
    // welded to their neighbours (vertical and horizontal) so the stack
    // stands as one truss; the welds snap under the quake, which is what
    // brings the tower down. Neighbouring boxes keep a 4 px gap so no two
    // edges coincide (coincident edges jitter the stack apart).
    const cx = 1050;
    const grid = [];
    for (let level = 0; level < 5; level += 1) {
      const row = [];
      for (let col = 0; col < 2; col += 1) {
        let b;
        if (level < 2) {
          const y = FIELD.groundY - 30 - level * 62;
          b = spawnMaterial(engine, 'stone', cx - 32 + col * 64, y, 0);
        } else {
          const y = FIELD.groundY - 144 - (level - 2) * 42;
          b = spawnMaterial(engine, 'sand', cx - 37 + col * 74, y, 0);
        }
        row.push(b);
      }
      grid.push(row);
    }
    spawnMaterial(engine, 'glass', cx, FIELD.groundY - 260, 0);
    const weld = (a, b) => engine.addConstraint(a, b, { maxStrain: 0.12, breakable: true });
    for (let level = 0; level < 5; level += 1) {
      const [left, right] = grid[level];
      if (left && right) {
        weld(left.pts[1], right.pts[0]);
        weld(left.pts[2], right.pts[3]);
      }
      if (level > 0) {
        const [pl, pr] = grid[level - 1];
        if (pl && left) { weld(pl.pts[0], left.pts[3]); weld(pl.pts[1], left.pts[2]); }
        if (pr && right) { weld(pr.pts[0], right.pts[3]); weld(pr.pts[1], right.pts[2]); }
      }
    }
  }

  function buildCart() {
    const chassis = spawnMaterial(engine, 'wood', 300, FIELD.groundY - 64, 0);
    const w1 = spawnMaterial(engine, 'wheel', 262, FIELD.groundY - 28, 0);
    const w2 = spawnMaterial(engine, 'wheel', 338, FIELD.groundY - 28, 0);
    // Axles: weld each wheel to the nearest end of the chassis plank.
    engine.addConstraint(w1.pts[0], chassis.pts[0], { maxStrain: 0.5, breakable: false });
    engine.addConstraint(w2.pts[0], chassis.pts[1], { maxStrain: 0.5, breakable: false });
    state.cart = { chassis, w1, w2, x0: 300 };
  }

  function buildFortress() {
    state.fortress = [];
    const baseX = 980;
    const track = (b) => {
      if (!b) return;
      const p = engine.points[b.pts[0]];
      state.fortress.push({ body: b, x0: p.x, y0: p.y });
    };
    for (let i = 0; i < 3; i += 1) track(spawnMaterial(engine, 'stone', baseX - 60 + i * 60, FIELD.groundY - 30, 0));
    for (let i = 0; i < 2; i += 1) track(spawnMaterial(engine, 'wood', baseX - 30 + i * 60, FIELD.groundY - 78, 0));
    track(spawnMaterial(engine, 'tnt', baseX, FIELD.groundY - 128, 0));
    for (let i = 0; i < 2; i += 1) track(spawnMaterial(engine, 'glass', baseX - 30 + i * 60, FIELD.groundY - 180, 0));
    track(spawnMaterial(engine, 'wood', baseX, FIELD.groundY - 222, 0));
  }

  function setMode(mode) {
    state.mode = mode;
    state.phase = 'build';
    state.t = 0;
    state.score = 0;
    state.shotsLeft = 3;
    state.peakHeight = 0;
    state.cartMaxX = 0;
    state.cart = null;
    state.fortress = [];
    state.message = '';
    state.driving = false;
    tools.state.gravity = 1;
    clearYard();
    if (mode === 'free') starterSet();
    if (mode === 'tower') buildTowerBase();
    if (mode === 'bridge') buildCart();
    if (mode === 'demolition') buildFortress();
  }

  function start() {
    if (state.phase !== 'build') return;
    state.phase = 'running';
    state.t = 0;
    state.message = state.mode === 'tower' ? 'Survive 10 s, then the quake hits!' : state.mode === 'bridge' ? 'Drive! Cross the gap.' : 'Fire! 3 shots to flatten it.';
    if (state.mode === 'bridge') state.driving = true;
  }

  function canFire() {
    if (state.mode !== 'demolition') return true;
    return state.shotsLeft > 0;
  }

  function noteShot() {
    if (state.mode === 'demolition') {
      state.shotsLeft -= 1;
      if (state.phase === 'build') start();
      if (state.shotsLeft === 0) state.t = 0;
    }
  }

  function demolitionScore() {
    if (state.fortress.length === 0) return 0;
    let flat = 0;
    for (const f of state.fortress) {
      if (!f.body.alive) { flat += 1; continue; }
      const p = engine.points[f.body.pts[0]];
      if (Math.hypot(p.x - f.x0, p.y - f.y0) > 60) flat += 1;
    }
    return Math.round((flat / state.fortress.length) * 100);
  }

  function finish() {
    state.phase = 'done';
    if (state.mode === 'tower') state.score = Math.round(state.peakHeight * 10) / 10;
    if (state.mode === 'bridge') {
      const crossed = state.cartMaxX >= GAP.x1 + 20;
      state.score = crossed ? 100 : Math.max(0, Math.round(((state.cartMaxX - GAP.x0) / (GAP.x1 - GAP.x0)) * 100));
    }
    if (state.mode === 'demolition') state.score = demolitionScore();
    const key = state.mode;
    if (state.score > (best[key] ?? 0)) {
      best[key] = state.score;
      saveBest(best);
      state.message = `New best: ${state.score}${state.mode === 'demolition' || state.mode === 'bridge' ? '%' : ' m'}!`;
    } else {
      state.message = `Score: ${state.score}${state.mode === 'demolition' || state.mode === 'bridge' ? '%' : ' m'} — best ${best[key] ?? 0}${state.mode === 'demolition' || state.mode === 'bridge' ? '%' : ' m'}`;
    }
  }

  function update(dt) {
    if (state.phase !== 'running') return;
    state.t += dt;
    if (state.mode === 'tower') {
      for (const b of engine.bodies) {
        if (!b.alive) continue;
        for (const pi of b.pts) {
          const p = engine.points[pi];
          const h = (FIELD.groundY - p.y) / 100;
          if (h > state.peakHeight) state.peakHeight = h;
        }
      }
      if (state.t >= 10 && state.t < 12) tools.state.quake = Math.max(tools.state.quake, 1);
      if (state.t >= 12) finish();
    }
    if (state.mode === 'bridge') {
      if (state.cart && state.cart.chassis.alive) {
        const p = engine.points[state.cart.chassis.pts[0]];
        if (p.x > state.cartMaxX) state.cartMaxX = p.x;
        if (state.driving) {
          for (const w of [state.cart.w1, state.cart.w2]) {
            if (!w || !w.alive) continue;
            const wp = engine.points[w.pts[0]];
            wp.px -= 0.5;
            // Cap the drive at 3 px/step (180 px/s) so the cart cruises
            // instead of accelerating without limit on the deck.
            if (wp.x - wp.px > 3) wp.px = wp.x - 3;
          }
        }
        if (state.cartMaxX >= GAP.x1 + 20) { finish(); return; }
        if (p.y > FIELD.groundY + 40) { state.driving = false; finish(); return; }
      } else {
        state.driving = false;
        finish();
        return;
      }
      if (state.t >= 15) finish();
    }
    if (state.mode === 'demolition') {
      state.score = demolitionScore();
      if (state.shotsLeft === 0 && state.t >= 6) finish();
    }
  }

  return {
    state, best, setMode, start, canFire, noteShot, update, finish, demolitionScore, clear,
  };
}
