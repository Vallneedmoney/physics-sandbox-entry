// One pool of short-lived particles: dust, splinters, sparks and smoke.
// Spawned from engine events (breaks, impacts, explosions); update() ages
// them, draw() paints them. Nothing here allocates per frame after boot:
// the pool is fixed and dead particles are reused.
export function createParticles(cap = 420) {
  const pool = [];
  for (let i = 0; i < cap; i += 1) {
    pool.push({ alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 2, color: '#fff', grav: 1 });
  }
  let cursor = 0;

  function spawn(x, y, vx, vy, life, size, color, grav = 1) {
    for (let n = 0; n < cap; n += 1) {
      const p = pool[cursor];
      cursor = (cursor + 1) % cap;
      if (!p.alive) {
        p.alive = true;
        p.x = x; p.y = y; p.vx = vx; p.vy = vy;
        p.life = life; p.max = life; p.size = size; p.color = color; p.grav = grav;
        return;
      }
    }
  }

  function burst(x, y, count, speed, color, size = 3, life = 0.7, grav = 1) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      spawn(x, y, Math.cos(a) * s, Math.sin(a) * s - speed * 0.25, life * (0.6 + Math.random() * 0.6), size, color, grav);
    }
  }

  function dust(x, y, count = 8) { burst(x, y, count, 90, '#cbb98f', 3, 0.9, 0.25); }
  function splinters(x, y, color, count = 10) { burst(x, y, count, 260, color, 3, 0.6, 1); }
  function sparks(x, y, count = 14) { burst(x, y, count, 420, '#ffd76a', 2, 0.4, 0.7); }
  function smoke(x, y, count = 12) { burst(x, y, count, 60, '#8a8f98', 6, 1.4, -0.25); }
  function explosion(x, y) {
    sparks(x, y, 22);
    smoke(x, y, 14);
    dust(x, y, 12);
  }

  function update(dt) {
    for (const p of pool) {
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      p.vy += 900 * p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function draw(ctx) {
    for (const p of pool) {
      if (!p.alive) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  return { spawn, burst, dust, splinters, sparks, smoke, explosion, update, draw };
}
