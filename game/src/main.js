// Boot + game loop + ?shot= staging. One job: own the game object, step the
// sim at a fixed 60 Hz, render every frame, and drain engine events into
// sound and particles. In ?shot= mode it stages, steps synchronously, paints
// once, and sets window.__shotReady — the screenshot is that exact frame.

import { WORLD_W, WORLD_H, DT } from './config.js';
import { makeRng } from './random.js';
import { createWorld, stepWorld, bodyCount, pointCount, triggerQuake } from './engine.js';
import { createParticles, stepParticles, burstDust, burstSplinters, burstBlast } from './particles.js';
import { createAudio, playEvent } from './audio.js';
import { createToolbelt, checkTnt } from './tools.js';
import { createChallenges, setMode, buildFortress, updateChallenges } from './challenges.js';
import { createInput, bindInput, buildToolbar, refreshToolbar } from './input.js';
import { drawFrame, makeClouds } from './render.js';
import { stageShot } from './shots.js';
import { materialById, spawnMaterial } from './materials.js';

function params() {
  return new URLSearchParams(window.location.search);
}

function drainEvents(game) {
  const evs = game.world.events;
  game.world.events = [];
  for (const ev of evs) {
    if (ev.type === 'thud') playEvent(game.audio, ev);
    else if (ev.type === 'crack') {
      playEvent(game.audio, ev);
      burstSplinters(game.particles, ev.x, ev.y, 7, '#c99a4b');
    } else if (ev.type === 'splinters') {
      burstSplinters(game.particles, ev.x, ev.y, 10, '#c99a4b');
    } else if (ev.type === 'boom' || ev.type === 'blast') {
      playEvent(game.audio, { type: 'boom' });
      burstBlast(game.particles, ev.x, ev.y);
      burstDust(game.particles, ev.x, ev.y, 8);
    }
  }
}

function resetScene(game) {
  const ch = game.challenges;
  game.world.bodies = [];
  game.world.gravityDir = 1;
  game.world.wind = 0;
  game.world.quake = 0;
  // In ?shot= mode the stage function owns the scene; don't add starter props.
  if (game.shotMode) {
    refreshToolbar(game);
    return;
  }
  if (ch.mode === 'free') {
    game.world.bodies.push(spawnMaterial(materialById('rubber'), 300, 560, 0));
    const beam = spawnMaterial(materialById('wood'), 980, 600, 0.1);
    game.world.bodies.push(beam);
  } else if (ch.mode === 'demolition') {
    buildFortress(ch);
  }
  refreshToolbar(game);
}

function updateStatusBar(game) {
  const bar = document.getElementById('statusbar');
  if (!bar) return;
  const g = game.world.gravityDir === 1 ? 'DOWN' : 'UP';
  bar.innerHTML =
    `<span>100 px = 1 m</span><span>bodies ${bodyCount(game.world)} · points ${pointCount(game.world)}</span><span>GRAVITY: ${g}${game.toolbelt.paused ? ' · PAUSED' : ''}</span>`;
}

function boot() {
  const seed = Number(params().get('seed') || '1');
  const rng = makeRng(seed);
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const world = createWorld(rng);
  const particles = createParticles(rng);
  const audio = createAudio();
  const game = {
    canvas,
    ctx,
    world,
    rng,
    particles,
    audio,
    clouds: makeClouds(rng),
    toolbelt: null,
    challenges: null,
    shotMode: null,
  };
  game.toolbelt = createToolbelt(world, {
    particles,
    audio,
    hooks: {
      beforeFire() {
        const ch = game.challenges;
        if (ch.mode === 'demolition') {
          if (ch.shotsLeft <= 0) return false;
          ch.shotsLeft--;
          ch.status = `Shots ${ch.shotsLeft}`;
          refreshToolbar(game);
        }
        return true;
      },
    },
  });
  game.challenges = createChallenges(world, {
    particles,
    audio,
    hooks: {
      onMode() {
        resetScene(game);
      },
    },
  });
  game.resetScene = () => resetScene(game);
  const input = createInput(game);
  bindInput(input);
  buildToolbar(game);
  setMode(game.challenges, 'free');
  resetScene(game);

  const shot = params().get('shot');
  game.shotMode = shot || null;
  if (shot) {
    // Staged screenshot: deterministic build, fixed steps, one painted frame.
    const plan = stageShot(game, shot);
    if (plan) {
      for (let i = 0; i < plan.steps; i++) {
        stepWorld(world);
        checkTnt(world, game.toolbelt.fx);
        drainEvents(game);
      }
      if (plan.quakeAt >= 0) {
        triggerQuake(world, 2);
        for (let i = 0; i < plan.extra; i++) {
          stepWorld(world);
          checkTnt(world, game.toolbelt.fx);
          drainEvents(game);
        }
      }
      stepParticles(particles, 1 / 60);
      updateChallenges(game.challenges, 0);
      drawFrame(ctx, game);
      updateStatusBar(game);
      refreshToolbar(game);
      document.getElementById('status').textContent = `TUMBLEYARD — ${shot} shot ready`;
      window.__shotReady = true;
      return;
    }
  }

  // Live game loop: fixed-step accumulator, render every frame.
  let last = performance.now();
  let acc = 0;
  let lastScore = -1;
  let lastStatus = '';
  document.getElementById('status').textContent = 'TUMBLEYARD — 14-material physics sandbox. Keys 1-0 pick tools.';
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    const tb = game.toolbelt;
    if (!tb.paused) {
      acc += game.toolbelt.slowmo ? dt * 0.5 : dt;
      let n = 0;
      while (acc >= DT && n < 4) {
        stepWorld(world);
        checkTnt(world, game.toolbelt.fx);
        drainEvents(game);
        acc -= DT;
        n++;
      }
      // Challenge scoring runs on the stepped time.
      const ch = game.challenges;
      if (ch.mode === 'tower' || ch.mode === 'bridge' || ch.mode === 'demolition') {
        updateChallenges(ch, dt);
      }
    }
    stepParticles(particles, dt);
    drawFrame(ctx, game);
    updateStatusBar(game);
    if (game.challenges.score !== lastScore || game.challenges.status !== lastStatus) {
      lastScore = game.challenges.score;
      lastStatus = game.challenges.status;
      refreshToolbar(game);
      document.getElementById('status').textContent =
        `TUMBLEYARD — ${game.challenges.mode} score ${lastScore}. ${game.challenges.status}`;
    }
  }
  // The live loop needs updateChallenges; it is imported at the top.
  requestAnimationFrame(frame);
}

boot();
