// Everything the player sees: sky, yard, bodies with procedural textures,
// stress glow, particles, the toolbar, and the title/pause overlays.
// hit(x, y) answers which toolbar control a click landed on, so main.js
// never duplicates the layout math.
import { FIELD, FONT, GAP, MATERIAL_ORDER, PALETTE, TOOLS } from './config.js';
import { MATERIALS } from './materials.js';

const TOOL_LABELS = {
  beam: 'Beam', ball: 'Part', grab: 'Grab', erase: 'Erase', pin: 'Pin',
  rotate: 'Rotate', wind: 'Wind', quake: 'Quake', gravity: 'Gravity', cannon: 'Cannon',
};
const MODE_LABELS = { free: 'Free play', tower: 'Tower', bridge: 'Bridge', demolition: 'Demolition' };

function rects() {
  const tools = TOOLS.map((id, i) => ({ type: 'tool', id, x: 8 + i * 66, y: 8, w: 62, h: 28 }));
  const modes = Object.keys(MODE_LABELS).map((id, i) => ({ type: 'mode', id, x: 684 + i * 78, y: 8, w: 74, h: 28 }));
  const action = { type: 'action', id: 'action', x: 1004, y: 8, w: 96, h: 28 };
  const materials = MATERIAL_ORDER.map((key, i) => ({ type: 'material', id: key, x: 8 + i * 46, y: 42, w: 42, h: 22 }));
  const buttons = [
    { type: 'button', id: 'undo', x: 1116, y: 8, w: 48, h: 28 },
    { type: 'button', id: 'clear', x: 1168, y: 8, w: 48, h: 28 },
    { type: 'button', id: 'pause', x: 1220, y: 8, w: 48, h: 28 },
    { type: 'button', id: 'mute', x: 1116, y: 42, w: 48, h: 22 },
  ];
  return { tools, modes, action, materials, buttons };
}

export function toolbarHit(x, y) {
  const r = rects();
  for (const group of [r.tools, r.modes, r.materials, r.buttons]) {
    for (const b of group) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
  }
  if (x >= r.action.x && x <= r.action.x + r.action.w && y >= r.action.y && y <= r.action.y + r.action.h) return r.action;
  return null;
}

function drawButton(ctx, b, label, active, disabled) {
  ctx.fillStyle = disabled ? '#232b3d' : active ? PALETTE.accent : PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = active ? '#1a2233' : disabled ? PALETTE.muted : PALETTE.text;
  ctx.font = `600 ${b.h >= 28 ? 12 : 11}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
}

function drawToolbar(ctx, world) {
  const { tools, challenges } = world;
  const r = rects();
  ctx.fillStyle = 'rgba(14, 20, 32, 0.88)';
  ctx.fillRect(0, 0, FIELD.width, 70);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 70, FIELD.width, 1);
  for (const b of r.tools) drawButton(ctx, b, TOOL_LABELS[b.id], tools.state.tool === b.id);
  for (const b of r.modes) drawButton(ctx, b, MODE_LABELS[b.id], challenges.state.mode === b.id);
  const mode = challenges.state.mode;
  const actionLabel = mode === 'free' ? '—' : mode === 'tower' ? (challenges.state.phase === 'build' ? 'TEST' : 'Testing…') : mode === 'bridge' ? (challenges.state.phase === 'build' ? 'DRIVE' : 'Driving…') : `Shots ${challenges.state.shotsLeft}`;
  drawButton(ctx, r.action, actionLabel, false, mode === 'free' || challenges.state.phase !== 'build');
  for (const b of r.materials) {
    const m = MATERIALS[b.id];
    ctx.fillStyle = m.color;
    ctx.strokeStyle = tools.state.material === b.id ? PALETTE.accent : PALETTE.panelEdge;
    ctx.lineWidth = tools.state.material === b.id ? 2.5 : 1;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 4);
    ctx.fill();
    ctx.stroke();
  }
  for (const b of r.buttons) {
    const label = b.id === 'undo' ? 'Undo' : b.id === 'clear' ? 'Clear' : b.id === 'pause' ? (world.paused ? 'Play' : 'Pause') : (world.muted ? 'Unmute' : 'Mute');
    drawButton(ctx, b, label, false);
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const m = MATERIALS[tools.state.material];
  ctx.fillText(`${m.label} · ${TOOL_LABELS[tools.state.tool]}`, 664, 48);
  const ch = challenges.state;
  const scoreLine = ch.mode === 'free' ? 'Build anything. Break everything.' : `${MODE_LABELS[ch.mode]} · score ${ch.score}${ch.mode === 'tower' ? ' m' : '%'} · best ${challenges.best[ch.mode] ?? 0}${ch.mode === 'tower' ? ' m' : '%'}`;
  ctx.fillStyle = PALETTE.accent;
  ctx.fillText(scoreLine, 664, 64);
  if (ch.message) {
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(ch.message, FIELD.width / 2, 92);
  }
}

function drawSky(ctx, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(1120, 84, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(1120, 84, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = PALETTE.cloud;
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 263 + 90 + time * 6) % 1400) - 60;
    const cy = 70 + (i * 37) % 90;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 14, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30, cy + 4, 32, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#2c4a72';
  ctx.beginPath();
  ctx.ellipse(220, FIELD.groundY, 340, 60, 0, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(1050, FIELD.groundY, 380, 72, 0, Math.PI, 0);
  ctx.fill();
}

function drawGround(ctx, world) {
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 8);
  ctx.fillStyle = PALETTE.pit;
  ctx.fillRect(GAP.x0, FIELD.groundY, GAP.x1 - GAP.x0, FIELD.height - FIELD.groundY);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(GAP.x0 + 2, FIELD.groundY + 2, GAP.x1 - GAP.x0 - 4, FIELD.height - FIELD.groundY - 4);
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('6 m GAP', (GAP.x0 + GAP.x1) / 2, FIELD.groundY + 22);
  if (world.challenges.state.mode === 'tower') {
    ctx.strokeStyle = PALETTE.accent;
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.strokeRect(900, FIELD.groundY - 320, 300, 320);
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('TOWER PAD — build inside the lines', 1050, FIELD.groundY - 326);
  }
  ctx.fillStyle = '#c9a86a';
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('100 px = 1 m', 12, FIELD.groundY + 22);
}

function bodyCenterAngle(engine, body) {
  const pts = body.pts.map((pi) => engine.points[pi]);
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const angle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
  return { cx, cy, angle, pts };
}

function drawBox(ctx, engine, body) {
  const m = MATERIALS[body.mat];
  const { cx, cy, angle } = bodyCenterAngle(engine, body);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const w = body.w;
  const h = body.h;
  ctx.fillStyle = m.color;
  ctx.strokeStyle = m.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 4);
  ctx.fill();
  ctx.stroke();
  if (body.mat === 'stone' || body.mat === 'ice') {
    ctx.fillStyle = m.dark;
    for (let i = 0; i < 5; i += 1) {
      const sx = -w / 2 + 8 + ((i * 13) % (w - 16));
      const sy = -h / 2 + 8 + ((i * 17) % (h - 16));
      ctx.fillRect(sx, sy, 3, 3);
    }
  }
  if (body.mat === 'glass') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 10, h / 2 - 8);
    ctx.lineTo(w / 2 - 18, -h / 2 + 8);
    ctx.stroke();
  }
  if (body.mat === 'tnt') {
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${Math.min(15, h * 0.4)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TNT', 0, 1);
  }
  if (body.mat === 'magnet') {
    ctx.fillStyle = '#f5f5f5';
    ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w / 2 - 3, h - 6);
    ctx.fillStyle = '#c0392b';
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', -w / 4, 0);
    ctx.fillText('S', w / 4, 0);
  }
  if (body.mat === 'sand') {
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 6, 0);
    ctx.lineTo(w / 2 - 6, 0);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBall(ctx, engine, body) {
  const m = MATERIALS[body.mat];
  const p = engine.points[body.pts[0]];
  const r = body.r;
  if (body.mat === 'balloon') {
    ctx.strokeStyle = '#d9c08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y + r);
    ctx.quadraticCurveTo(p.x + 8, p.y + r + 26, p.x, p.y + r + 44);
    ctx.stroke();
  }
  const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.1, p.x, p.y, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, m.color);
  grad.addColorStop(1, m.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = m.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (body.mat === 'wheel') {
    ctx.fillStyle = '#9aa7b5';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa7b5';
    ctx.lineWidth = 3;
    const t = body.id * 1.7;
    for (let i = 0; i < 3; i += 1) {
      const a = t + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(a) * (r - 4), p.y + Math.sin(a) * (r - 4));
      ctx.stroke();
    }
  }
  if (body.mat === 'bowling') {
    ctx.fillStyle = '#e5534b';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x - 6 + i * 6, p.y - 8, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBeam(ctx, engine, body) {
  const m = MATERIALS[body.mat];
  const a = engine.points[body.pts[0]];
  const b = engine.points[body.pts[1]];
  if (body.mat === 'spring' || body.data.spring) {
    ctx.strokeStyle = m.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * 10;
    const ny = (dx / len) * 10;
    ctx.moveTo(a.x, a.y);
    for (let i = 1; i < 8; i += 1) {
      const t = i / 8;
      const s = i % 2 === 0 ? 1 : -1;
      ctx.lineTo(a.x + dx * t + nx * s, a.y + dy * t + ny * s);
    }
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = m.dark;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.strokeStyle = m.color;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  if (body.mat === 'wood') {
    ctx.strokeStyle = 'rgba(90, 58, 26, 0.6)';
    ctx.lineWidth = 1;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    ctx.beginPath();
    ctx.moveTo(a.x + dx * 0.25, a.y + dy * 0.25);
    ctx.lineTo(b.x - dx * 0.25, b.y - dy * 0.25);
    ctx.stroke();
  }
  if (body.mat === 'steel') {
    ctx.fillStyle = m.dark;
    for (const p of [a, b]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRope(ctx, engine, body) {
  ctx.strokeStyle = MATERIALS.rope.color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  body.pts.forEach((pi, i) => {
    const p = engine.points[pi];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
}

function drawStress(ctx, engine) {
  for (const c of engine.constraints) {
    if (!c.alive || !c.breakable) continue;
    const ratio = c.strain / c.maxStrain;
    if (ratio < 0.55) continue;
    const a = engine.points[c.a];
    const b = engine.points[c.b];
    ctx.strokeStyle = ratio > 0.85 ? `rgba(255, 60, 40, ${0.5 + ratio * 0.4})` : `rgba(255, 170, 40, ${0.4 + ratio * 0.3})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function drawCannon(ctx) {
  const x = 60;
  const y = FIELD.groundY - 60;
  ctx.fillStyle = '#2b2f38';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9aa7b5';
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2f38';
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('CANNON', x, y + 40);
}

function drawGhosts(ctx, world) {
  const { tools } = world;
  const beam = tools.beamGhost();
  if (beam) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 8;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(beam.x1, beam.y1);
    ctx.lineTo(beam.x2, beam.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(beam.len / 100 * 10) / 10} m · ${MATERIALS[beam.material].label}`, beam.x2 + 8, beam.y2 - 8);
  }
  const wind = tools.windGhost();
  if (wind) {
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(wind.x1, wind.y1);
    ctx.lineTo(wind.x2, wind.y2);
    ctx.stroke();
  }
  if (tools.state.wind.t > 0) {
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      const y = 140 + i * 60;
      const x = 60 + ((world.time * 120 + i * 200) % 1100);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 46, y);
      ctx.lineTo(x + 38, y - 6);
      ctx.moveTo(x + 46, y);
      ctx.lineTo(x + 38, y + 6);
      ctx.stroke();
    }
  }
  if (tools.state.tool === 'cannon' && world.mouse && world.mouse.y > 72) {
    const ox = 60;
    const oy = FIELD.groundY - 60;
    const dx = world.mouse.x - ox;
    const dy = world.mouse.y - oy;
    const d = Math.hypot(dx, dy) || 1;
    const vx = (dx / d) * 1150;
    const vy = (dy / d) * 1150;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 1; i <= 10; i += 1) {
      const t = i * 0.09;
      const x = ox + vx * t;
      const y = oy + vy * t + 700 * t * t;
      if (y > FIELD.groundY) break;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (tools.state.tool === 'grab' && tools.state.grabPoint >= 0) {
    const p = world.engine.points[tools.state.grabPoint];
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPins(ctx, engine) {
  ctx.fillStyle = PALETTE.accent;
  for (const p of engine.points) {
    if (!p.fixed) continue;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a2233';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
  }
}

function drawOverlay(ctx, world) {
  if (world.screen === 'title') {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('TUMBLEYARD', FIELD.width / 2, 240);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `600 20px ${FONT}`;
    ctx.fillText('14 materials · 10 tools · 3 scored challenges · 1 custom verlet engine', FIELD.width / 2, 282);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 16px ${FONT}`;
    ctx.fillText('Build it. Break it. Launch it.', FIELD.width / 2, 316);
    ctx.font = `400 14px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Drag to build beams · click to drop parts · 1–0 pick tools · Space pause · U undo · R reset', FIELD.width / 2, 352);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('CLICK TO PLAY', FIELD.width / 2, 420);
    return;
  }
  if (world.paused) {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = `400 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Press P or the Pause button to resume', FIELD.width / 2, FIELD.height / 2 + 32);
  }
}

export function draw(ctx, world) {
  const { engine } = world;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake * 10, (Math.random() - 0.5) * world.shake * 8);
  }
  drawSky(ctx, world.time);
  drawGround(ctx, world);
  drawCannon(ctx);
  for (const b of engine.bodies) {
    if (!b.alive) continue;
    if (b.kind === 'box') drawBox(ctx, engine, b);
    else if (b.kind === 'ball') drawBall(ctx, engine, b);
    else if (b.kind === 'beam') drawBeam(ctx, engine, b);
    else if (b.kind === 'rope') drawRope(ctx, engine, b);
  }
  drawStress(ctx, engine);
  drawPins(ctx, engine);
  world.particles.draw(ctx);
  drawGhosts(ctx, world);
  ctx.restore();
  drawToolbar(ctx, world);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(world.tools.state.gravity < 0 ? 'GRAVITY: UP' : 'GRAVITY: DOWN', FIELD.width - 12, FIELD.height - 10);
  ctx.textAlign = 'left';
  ctx.fillText(`bodies ${engine.bodies.filter((b) => b.alive).length} · points ${engine.points.length}`, 12, FIELD.height - 10);
  drawOverlay(ctx, world);
}
