// Input: mouse + keyboard + the DOM toolbar. One job: translate browser
// events into toolbelt calls and mode changes, and keep the toolbar labels
// in sync with the game state.

import { TOOLS, MODES } from './config.js';
import { MATERIALS, materialById } from './materials.js';
import { toolMouseDown, toolMouseMove, toolMouseUp, undo, clearWorld } from './tools.js';
import { setMode, startTowerTest, startDrive } from './challenges.js';
import { setMuted } from './audio.js';

export function createInput(game) {
  return { game, canvas: game.canvas };
}

// Canvas coordinates from a pointer event (canvas is 1280x702 logical).
function toGame(input, ev) {
  const r = input.canvas.getBoundingClientRect();
  const sx = 1280 / r.width;
  const sy = 702 / r.height;
  return { x: (ev.clientX - r.left) * sx, y: (ev.clientY - r.top) * sy };
}

export function bindInput(input) {
  const { game } = input;
  const canvas = game.canvas;
  const tb = game.toolbelt;
  const ch = game.challenges;

  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const p = toGame(input, ev);
    toolMouseDown(tb, p.x, p.y);
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    const p = toGame(input, ev);
    toolMouseMove(tb, p.x, p.y);
  });
  canvas.addEventListener('pointerup', (ev) => {
    const p = toGame(input, ev);
    toolMouseUp(tb, p.x, p.y);
  });
  canvas.addEventListener('pointercancel', () => {
    tb.ghost = null;
    tb.dragStart = null;
    tb.grabbed = null;
    tb.aim = null;
  });

  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.key.toLowerCase();
    const tool = TOOLS.find((t) => t.key === k);
    if (tool) {
      tb.tool = tool.id;
      refreshToolbar(game);
      return;
    }
    if (k === ' ') {
      ev.preventDefault();
      tb.paused = !tb.paused;
      refreshToolbar(game);
    } else if (k === 'r') {
      clearWorld(tb);
      game.resetScene();
    } else if (k === 'u') {
      undo(tb);
    } else if (k === 'm') {
      setMuted(game.audio, !game.audio.muted);
      refreshToolbar(game);
    } else if (k === 'g') {
      game.world.gravityDir *= -1;
    } else if (k === 't' && ch.mode === 'tower') {
      startTowerTest(ch);
    } else if (k === 'd' && ch.mode === 'bridge') {
      startDrive(ch);
    }
  });
}

// --- toolbar -------------------------------------------------------------

export function buildToolbar(game) {
  const bar = document.getElementById('toolbar');
  const tb = game.toolbelt;
  const ch = game.challenges;
  bar.innerHTML = '';

  const toolRow = document.createElement('div');
  toolRow.className = 'tool-row';
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.textContent = t.label;
    b.dataset.tool = t.id;
    b.title = `${t.label} (key ${t.key})`;
    b.addEventListener('click', () => {
      tb.tool = t.id;
      refreshToolbar(game);
    });
    toolRow.appendChild(b);
  }
  const modeRow = document.createElement('div');
  modeRow.className = 'mode-row';
  for (const m of MODES) {
    const b = document.createElement('button');
    b.textContent = m.label;
    b.dataset.mode = m.id;
    b.addEventListener('click', () => {
      setMode(ch, m.id);
      game.resetScene();
      refreshToolbar(game);
    });
    modeRow.appendChild(b);
  }
  const actionBtn = document.createElement('button');
  actionBtn.id = 'action-btn';
  actionBtn.textContent = '—';
  actionBtn.addEventListener('click', () => {
    if (ch.mode === 'tower') startTowerTest(ch);
    else if (ch.mode === 'bridge') startDrive(ch);
  });
  modeRow.appendChild(actionBtn);
  const undoBtn = document.createElement('button');
  undoBtn.textContent = 'Undo';
  undoBtn.addEventListener('click', () => undo(tb));
  const clearBtn = document.createElement('button');
  clearBtn.textContent = 'Clear';
  clearBtn.addEventListener('click', () => {
    clearWorld(tb);
    game.resetScene();
  });
  const pauseBtn = document.createElement('button');
  pauseBtn.id = 'pause-btn';
  pauseBtn.textContent = 'Pause';
  pauseBtn.addEventListener('click', () => {
    tb.paused = !tb.paused;
    refreshToolbar(game);
  });
  const muteBtn = document.createElement('button');
  muteBtn.id = 'mute-btn';
  muteBtn.textContent = 'Mute';
  muteBtn.addEventListener('click', () => {
    setMuted(game.audio, !game.audio.muted);
    refreshToolbar(game);
  });
  modeRow.append(undoBtn, clearBtn, pauseBtn, muteBtn);
  bar.append(toolRow, modeRow);

  // Material palette: one swatch per material.
  const pal = document.getElementById('palette');
  pal.innerHTML = '';
  for (const m of MATERIALS) {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.dataset.mat = m.id;
    b.style.background = m.swatch;
    b.title = m.label;
    b.addEventListener('click', () => {
      tb.material = m.id;
      refreshToolbar(game);
    });
    pal.appendChild(b);
  }
  refreshToolbar(game);
}

export function refreshToolbar(game) {
  const tb = game.toolbelt;
  const ch = game.challenges;
  document.querySelectorAll('#toolbar [data-tool]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === tb.tool);
  });
  document.querySelectorAll('#toolbar [data-mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === ch.mode);
  });
  document.querySelectorAll('#palette .swatch').forEach((b) => {
    b.classList.toggle('active', b.dataset.mat === tb.material);
  });
  const action = document.getElementById('action-btn');
  if (action) {
    if (ch.mode === 'tower') action.textContent = ch.testing ? 'Testing…' : 'Test tower';
    else if (ch.mode === 'bridge') action.textContent = ch.driving ? 'Driving…' : 'Drive cart';
    else if (ch.mode === 'demolition') action.textContent = `Shots ${ch.shotsLeft}`;
    else action.textContent = '—';
    action.disabled = ch.mode === 'free' || ch.mode === 'demolition';
  }
  const pause = document.getElementById('pause-btn');
  if (pause) pause.textContent = tb.paused ? 'Resume' : 'Pause';
  const mute = document.getElementById('mute-btn');
  if (mute) mute.textContent = game.audio.muted ? 'Unmute' : 'Mute';
  const mat = materialById(tb.material);
  const info = document.getElementById('mode-info');
  if (info) {
    const mode = MODES.find((m) => m.id === ch.mode);
    const unit = ch.mode === 'tower' ? 'm' : '%';
    info.innerHTML = `<b>${mat.label}</b> · ${tb.tool} &nbsp; ${mode.label} · score ${ch.score}${unit} · best ${ch.bests[ch.mode] ?? 0}${unit}<br><span>${mode.hint}</span>`;
  }
}
