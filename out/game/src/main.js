// Boot and the game loop. ?shot=collapse|bridge|demolition|vehicle&seed=N
// paints one staged scene and sets window.__shotReady (the harness calls
// it twice so the frame is settled); without ?shot this is the playable
// game: title screen, then play, with a fixed-step simulation underneath.
import { FIELD, GRAVITY, STEP, TOOLS } from './config.js';
import { createEngine } from './engine.js';
import { createTools } from './tools.js';
import { createChallenges } from './challenges.js';
import { createParticles } from './particles.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { draw, toolbarHit } from './render.js';
import { stageShot } from './shots.js';
import { createRandom } from './random.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') ?? '1') || 1;
const shot = params.get('shot');
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const status = document.querySelector('#status');

const engine = createEngine();
const tools = createTools(engine);
const challenges = createChallenges(engine, tools);
const particles = createParticles();
const audio = createAudio();

const world = {
  engine, tools, challenges, particles,
  screen: 'title', paused: false, muted: false,
  time: 0, shake: 0, mouse: { x: FIELD.width / 2, y: 200 },
};

let dpr = 1;

function paint() {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, rect.width, rect.height);
  ctx.translate((rect.width - FIELD.width * scale) / 2, (rect.height - FIELD.height * scale) / 2);
  ctx.scale(scale, scale);
  draw(ctx, world);
}

function resize() {
  dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.max(1, Math.round(rect.width * dpr));
  canvas.height = Math.max(1, Math.round(rect.height * dpr));
  paint();
}

let lastThud = 0;
let lastCrack = 0;

function handleEvents(events, now) {
  for (const b of events.broken) {
    particles.splinters(b.x, b.y, '#b07a3f', 8);
    if (now - lastCrack > 0.12) { audio.crack(); lastCrack = now; }
  }
  for (const im of events.impacts) {
    if (im.mag > 420) {
      particles.dust(im.x, im.y, 5);
      if (now - lastThud > 0.1) { audio.thud(im.mag); lastThud = now; }
    }
  }
  for (const e of events.exploded) {
    particles.explosion(e.x, e.y);
    audio.boom();
    world.shake = 1;
  }
  for (const p of events.popped) particles.smoke(p.x, p.y, 6);
}

function simulate(dt) {
  tools.update(dt);
  const env = {
    gravity: GRAVITY * tools.state.gravity,
    wind: tools.state.wind.t > 0 ? tools.state.wind.x : 0,
    quake: tools.state.quake,
    time: world.time,
  };
  const events = engine.step(dt, env);
  handleEvents(events, world.time);
  challenges.update(dt);
  particles.update(dt);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 1.5);
  world.time += dt;
}

function runGame() {
  challenges.setMode('free');
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!world.paused) {
      acc += elapsed;
      while (acc >= STEP) {
        simulate(STEP);
        acc -= STEP;
      }
    }
    paint();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  setInterval(() => {
    const ch = challenges.state;
    const mode = ch.mode === 'free' ? 'Free play' : ch.mode;
    status.textContent = `${mode} · ${engine.bodies.filter((b) => b.alive).length} bodies · tool ${tools.state.tool} · ${tools.state.material}`;
  }, 1000);
}

function onToolbar(x, y) {
  const hit = toolbarHit(x, y);
  if (!hit) return false;
  if (hit.type === 'tool') tools.selectTool(hit.id);
  else if (hit.type === 'material') tools.selectMaterial(hit.id);
  else if (hit.type === 'mode') challenges.setMode(hit.id);
  else if (hit.type === 'action') {
    const mode = challenges.state.mode;
    if (mode === 'tower' || mode === 'bridge') challenges.start();
    if (mode === 'demolition') tools.selectTool('cannon');
  } else if (hit.type === 'button') {
    if (hit.id === 'undo') tools.undo();
    if (hit.id === 'clear') tools.clearAll();
    if (hit.id === 'pause') world.paused = !world.paused;
    if (hit.id === 'mute') world.muted = audio.toggleMute();
  }
  return true;
}

const input = createInput(canvas, {
  onDown(x, y) {
    audio.unlock();
    if (world.screen === 'title') {
      world.screen = 'play';
      return;
    }
    if (y < 72 && onToolbar(x, y)) return;
    if (world.paused) return;
    const result = tools.onDown(x, y, () => challenges.canFire());
    if (result === 'fired') challenges.noteShot();
  },
  onMove(x, y) {
    world.mouse = { x, y };
    tools.onMove(x, y);
  },
  onUp(x, y) {
    tools.onUp(x, y);
  },
  onKey(key) {
    if (key >= '1' && key <= '9') tools.selectTool(TOOLS[Number(key) - 1]);
    else if (key === '0') tools.selectTool(TOOLS[9]);
    else if (key === ' ') { world.paused = !world.paused; }
    else if (key === 'p') world.paused = !world.paused;
    else if (key === 'u') tools.undo();
    else if (key === 'r') challenges.setMode(challenges.state.mode);
    else if (key === 'm') world.muted = audio.toggleMute();
    else if (key === 'g') tools.state.gravity *= -1;
    else if (key === 'q') tools.state.quake = 1;
  },
});

window.addEventListener('resize', () => { resize(); input.fit(); });

if (shot) {
  const random = createRandom(seed);
  const realRandom = Math.random;
  Math.random = random;
  const result = stageShot(shot, world);
  Math.random = realRandom;
  if (result) {
    world.screen = 'play';
    world.time = result.time;
    world.shake = 0;
  }
  resize();
  paint();
  paint();
  window.__shotReady = true;
  document.title = `TUMBLEYARD shot: ${shot}`;
} else {
  resize();
  input.fit();
  runGame();
}
