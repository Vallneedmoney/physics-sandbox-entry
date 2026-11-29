// Particles: dust, splinters, sparks, smoke. One job: spawn, step, draw.
// Particles are visual only — they never touch the physics.

import { MAX_PARTICLES } from './config.js';

export function createParticles(rng) {
  return { rng, list: [] };
}

function push(ps, p) {
  if (ps.list.length >= MAX_PARTICLES) ps.list.shift();
  ps.list.push(p);
}

export function burstDust(ps, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = ps.rng() * Math.PI * 2;
    const s = 12 + ps.rng() * 42;
    push(ps, { kind: 'dust', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 18, life: 0.7 + ps.rng() * 0.7, max: 1.4, size: 3 + ps.rng() * 6, rot: ps.rng() * 6, vr: (ps.rng() - 0.5) * 4 });
  }
}

export function burstSplinters(ps, x, y, n, color) {
  for (let i = 0; i < n; i++) {
    const a = ps.rng() * Math.PI * 2;
    const s = 40 + ps.rng() * 150;
    push(ps, { kind: 'splinter', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.5 + ps.rng() * 0.6, max: 1.1, size: 2 + ps.rng() * 5, rot: ps.rng() * 6, vr: (ps.rng() - 0.5) * 16, color: color || '#c99a4b' });
  }
}

export function burstSparks(ps, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = ps.rng() * Math.PI * 2;
    const s = 120 + ps.rng() * 320;
    push(ps, { kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.25 + ps.rng() * 0.4, max: 0.65, size: 1.5 + ps.rng() * 2.5, rot: 0, vr: 0 });
  }
}

export function burstSmoke(ps, x, y, n) {
  for (let i = 0; i < n; i++) {
    push(ps, { kind: 'smoke', x: x + (ps.rng() - 0.5) * 40, y: y + (ps.rng() - 0.5) * 30, vx: (ps.rng() - 0.5) * 16, vy: -28 - ps.rng() * 34, life: 0.9 + ps.rng() * 0.9, max: 1.8, size: 8 + ps.rng() * 14, rot: 0, vr: 0 });
  }
}

export function burstBlast(ps, x, y) {
  burstSparks(ps, x, y, 26);
  burstSmoke(ps, x, y, 12);
  burstDust(ps, x, y, 14);
}

export function stepParticles(ps, dt) {
  for (const p of ps.list) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.kind === 'dust' || p.kind === 'splinter') p.vy += 320 * dt;
    if (p.kind === 'spark') p.vy += 500 * dt;
    if (p.kind === 'smoke') {
      p.vy -= 12 * dt;
      p.size += 14 * dt;
    }
    if (p.y > 700) {
      p.y = 700;
      p.vy *= -0.3;
      p.vx *= 0.7;
    }
  }
  ps.list = ps.list.filter((p) => p.life > 0);
}

export function drawParticles(ctx, ps) {
  for (const p of ps.list) {
    const t = Math.max(0, p.life / p.max);
    if (p.kind === 'dust') {
      ctx.globalAlpha = t * 0.55;
      ctx.fillStyle = '#b8a888';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'splinter') {
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillRect(-p.size, -p.size / 4, p.size * 2, p.size / 2);
      ctx.restore();
    } else if (p.kind === 'spark') {
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = p.size;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else {
      ctx.globalAlpha = t * 0.35;
      ctx.fillStyle = '#9aa0ad';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
