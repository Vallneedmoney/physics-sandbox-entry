// Canvas rendering: sky, ground, bodies with procedural textures, stress
// heat-glow, particles, ghost preview, aim dots, and challenge markers.
// One job: turn the world state into a picture. It never mutates the sim.

import { WORLD_W, WORLD_H, GROUND_Y, GAP_LEFT, GAP_RIGHT, TOWER_PAD, SKY, CANNON_POS, clamp } from './config.js';
import { trajectoryDots } from './tools.js';
import { drawParticles } from './particles.js';

// Seeded clouds, made once per page load so the sky never flickers.
export function makeClouds(rng) {
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({ x: 40 + rng() * 1200, y: 60 + rng() * 130, s: 0.7 + rng() * 0.9 });
  }
  return clouds;
}

function drawSky(ctx, game) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  g.addColorStop(0, SKY.top);
  g.addColorStop(0.55, SKY.mid);
  g.addColorStop(1, SKY.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // Sun with a soft radial halo (a flat alpha disc reads as a grey moon).
  const halo = ctx.createRadialGradient(1080, 110, 30, 1080, 110, 86);
  halo.addColorStop(0, 'rgba(255, 215, 106, 0.4)');
  halo.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(1080, 110, 86, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = SKY.sun;
  ctx.beginPath();
  ctx.arc(1080, 110, 42, 0, Math.PI * 2);
  ctx.fill();
  // Clouds.
  ctx.fillStyle = 'rgba(235, 240, 250, 0.85)';
  for (const c of game.clouds) {
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 46 * c.s, 15 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 30 * c.s, c.y + 4, 30 * c.s, 11 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 32 * c.s, c.y + 5, 28 * c.s, 10 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = SKY.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 620);
  ctx.quadraticCurveTo(320, 540, 640, 610);
  ctx.quadraticCurveTo(960, 660, 1280, 585);
  ctx.lineTo(1280, 702);
  ctx.lineTo(0, 702);
  ctx.fill();
  ctx.fillStyle = SKY.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, 640);
  ctx.quadraticCurveTo(400, 590, 800, 635);
  ctx.quadraticCurveTo(1060, 660, 1280, 630);
  ctx.lineTo(1280, 702);
  ctx.lineTo(0, 702);
  ctx.fill();
}

function drawGround(ctx) {
  // Dirt band.
  ctx.fillStyle = SKY.dirt;
  ctx.fillRect(0, GROUND_Y, WORLD_W, WORLD_H - GROUND_Y);
  ctx.fillStyle = SKY.dirtDark;
  ctx.fillRect(0, GROUND_Y + 34, WORLD_W, 4);
  // Grass lip.
  ctx.fillStyle = SKY.grass;
  ctx.fillRect(0, GROUND_Y - 4, WORLD_W, 8);
  ctx.fillStyle = SKY.grassLight;
  for (let x = 8; x < WORLD_W; x += 26) {
    ctx.fillRect(x, GROUND_Y - 10, 3, 8);
  }
  // The gap: a dark pit in the dirt.
  ctx.fillStyle = SKY.gap;
  ctx.fillRect(GAP_LEFT, GROUND_Y - 2, GAP_RIGHT - GAP_LEFT, 64);
  ctx.strokeStyle = '#f5b942';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(GAP_LEFT + 2, GROUND_Y + 2, GAP_RIGHT - GAP_LEFT - 4, 56);
  ctx.setLineDash([]);
  ctx.fillStyle = '#f5b942';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('6 m GAP', (GAP_LEFT + GAP_RIGHT) / 2, GROUND_Y + 34);
}

function drawTowerPad(ctx, game) {
  if (game.challenges.mode !== 'tower') return;
  ctx.strokeStyle = '#f5b942';
  ctx.setLineDash([8, 6]);
  ctx.lineWidth = 2;
  ctx.strokeRect(TOWER_PAD.x, TOWER_PAD.y, TOWER_PAD.w, TOWER_PAD.h);
  ctx.setLineDash([]);
  ctx.fillStyle = '#f5b942';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOWER PAD — build inside the lines', TOWER_PAD.x + TOWER_PAD.w / 2, TOWER_PAD.y - 8);
}

function drawCannon(ctx, game) {
  const { x, y } = CANNON_POS;
  const aim = game.toolbelt.aim;
  const ang = aim ? Math.atan2(aim.y - y, aim.x - x) : -0.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = '#2c2c38';
  ctx.fillRect(0, -11, 52, 22);
  ctx.fillStyle = '#45455a';
  ctx.fillRect(40, -13, 12, 26);
  ctx.restore();
  ctx.fillStyle = '#1d1d24';
  ctx.beginPath();
  ctx.arc(x, y, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#45455a';
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#dbe4f5';
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8fa0bd';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CANNON', x, y + 42);
}

// --- materials -----------------------------------------------------------

function strainOf(body) {
  let s = 0;
  for (const l of body.links) s = Math.max(s, l.strain / (l.maxStrain || 1));
  return s;
}

function heatColor(mat, strain) {
  // As stress rises the material glows toward red.
  const t = clamp((strain - 0.35) / 0.65, 0, 1);
  if (t <= 0) return mat.color;
  const r = Math.round(0xc9 + (0xe5 - 0xc9) * t);
  const g = Math.round(0x9a * (1 - t) + 0x48 * t);
  const b = Math.round(0x4b * (1 - t) + 0x4d * t);
  return `rgb(${r},${g},${b})`;
}

function drawBeam(ctx, body) {
  const [a, b] = body.points;
  const mat = body.data.mat;
  const s = strainOf(body);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate((a.x + b.x) / 2, (a.y + b.y) / 2);
  ctx.rotate(ang);
  if (s > 0.55) {
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 18 * s;
  }
  ctx.fillStyle = heatColor(mat, s);
  ctx.fillRect(-len / 2, -7, len, 14);
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-len / 2, -7, len, 14);
  // Grain / rivets.
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 6, -2);
  ctx.lineTo(len / 2 - 6, -2);
  ctx.moveTo(-len / 2 + 6, 3);
  ctx.lineTo(len / 2 - 6, 3);
  ctx.stroke();
  if (mat.id === 'steel') {
    ctx.fillStyle = '#d7dde8';
    ctx.beginPath();
    ctx.arc(-len / 2 + 10, 0, 2.5, 0, Math.PI * 2);
    ctx.arc(len / 2 - 10, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBox(ctx, body) {
  const mat = body.data.mat;
  const s = strainOf(body);
  const cx = (body.points[0].x + body.points[2].x) / 2;
  const cy = (body.points[0].y + body.points[2].y) / 2;
  const w = body.data.w;
  const h = body.data.h;
  const ang = Math.atan2(body.points[1].y - body.points[0].y, body.points[1].x - body.points[0].x);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  if (s > 0.55) {
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 16 * s;
  }
  if (mat.id === 'glass' || mat.id === 'ice') ctx.globalAlpha = 0.82;
  // Boxes keep their own colour under stress; only the glow marks the strain
  // (a red stone block reads as TNT). Beams tint red instead.
  ctx.fillStyle = mat.color;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = mat.dark;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  if (mat.id === 'stone') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 7; i++) {
      const px = -w / 2 + 8 + ((i * 23) % (w - 16));
      const py = -h / 2 + 8 + ((i * 17) % (h - 16));
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (mat.id === 'glass' || mat.id === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 10, h / 2 - 8);
    ctx.lineTo(w / 2 - 14, -h / 2 + 8);
    ctx.stroke();
  }
  if (mat.id === 'tnt') {
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(h * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
    ctx.textBaseline = 'alphabetic';
  }
  if (mat.id === 'magnet') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(-w / 2, -h / 2, w / 2, h);
    ctx.fillStyle = '#e5484d';
    ctx.font = `bold ${Math.round(h * 0.6)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, 1);
    ctx.textBaseline = 'alphabetic';
  }
  if (mat.id === 'sandbag') {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
    ctx.setLineDash([]);
  }
  ctx.restore();
  // Pinned corners get a pin dot.
  for (const p of body.points) {
    if (p.inv === 0) {
      ctx.fillStyle = '#f5b942';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1a1206';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}

function drawBall(ctx, body) {
  const p = body.points[0];
  const mat = body.data.mat;
  const r = body.radius;
  ctx.save();
  if (body.kind === 'wheel') {
    ctx.fillStyle = '#1d1d24';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#45455a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#8b8fa3';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
    ctx.fill();
    // Spokes rotate as the wheel rolls.
    const spin = (body.data.spin += (p.x - p.ox) / r);
    ctx.strokeStyle = '#c8ccd8';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (r - 4), p.y + Math.sin(a) * (r - 4));
      ctx.stroke();
    }
  } else {
    const g = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, mat.color);
    g.addColorStop(1, mat.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    if (mat.id === 'bowling') {
      ctx.fillStyle = '#d7dde8';
      ctx.beginPath();
      ctx.arc(p.x - 7, p.y - 8, 3, 0, Math.PI * 2);
      ctx.arc(p.x + 2, p.y - 11, 3, 0, Math.PI * 2);
      ctx.arc(p.x + 8, p.y - 4, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'balloon') {
      // Knot + string under the balloon.
      ctx.fillStyle = mat.dark;
      ctx.beginPath();
      ctx.moveTo(p.x - 5, p.y + r - 2);
      ctx.lineTo(p.x + 5, p.y + r - 2);
      ctx.lineTo(p.x, p.y + r + 8);
      ctx.fill();
      ctx.strokeStyle = '#e8dcc0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y + r + 8);
      ctx.quadraticCurveTo(p.x + 8, p.y + r + 26, p.x - 2, p.y + r + 44);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRope(ctx, body) {
  ctx.strokeStyle = body.data.mat.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(body.points[0].x, body.points[0].y);
  for (const p of body.points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.stroke();
}

function drawSpring(ctx, body) {
  const [a, b] = body.points;
  const coils = 7;
  const dx = (b.x - a.x) / coils;
  const dy = (b.y - a.y) / coils;
  const nx = -dy;
  const ny = dx;
  const nl = Math.hypot(nx, ny) || 1;
  ctx.strokeStyle = body.data.mat.color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  for (let i = 1; i < coils; i++) {
    const off = i % 2 === 0 ? 9 : -9;
    ctx.lineTo(a.x + dx * i + (nx / nl) * off, a.y + dy * i + (ny / nl) * off);
  }
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function drawBody(ctx, body) {
  if (body.kind === 'beam' || body.kind === 'spring') {
    if (body.kind === 'spring') drawSpring(ctx, body);
    else drawBeam(ctx, body);
  } else if (body.kind === 'box' || body.kind === 'tnt' || body.kind === 'magnet') {
    drawBox(ctx, body);
  } else if (body.kind === 'rope') {
    drawRope(ctx, body);
  } else {
    drawBall(ctx, body);
  }
}

// --- ghost + aim ---------------------------------------------------------

function drawGhost(ctx, game) {
  const g = game.toolbelt.ghost;
  if (!g) return;
  ctx.save();
  ctx.strokeStyle = g.ok ? '#f5b942' : '#e5484d';
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(g.x1, g.y1);
  ctx.lineTo(g.x2, g.y2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#f5b942';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${g.len} px · ${g.angleDeg}°`, g.x2 + 8, g.y2 - 8);
  ctx.restore();
}

function drawAim(ctx, game) {
  const aim = game.toolbelt.aim;
  if (!aim) return;
  const dots = trajectoryDots(aim.x, aim.y);
  ctx.fillStyle = 'rgba(245, 185, 66, 0.9)';
  for (const d of dots) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// --- frame ---------------------------------------------------------------

export function drawFrame(ctx, game) {
  const w = game.world;
  ctx.save();
  if (w.shake > 0.3) {
    const s = w.shake;
    ctx.translate((game.rng() - 0.5) * s, (game.rng() - 0.5) * s);
  }
  drawSky(ctx, game);
  drawGround(ctx);
  drawTowerPad(ctx, game);
  drawCannon(ctx, game);
  for (const b of w.bodies) if (!b.dead) drawBody(ctx, b);
  drawParticles(ctx, game.particles);
  drawGhost(ctx, game);
  drawAim(ctx, game);
  ctx.restore();
}
