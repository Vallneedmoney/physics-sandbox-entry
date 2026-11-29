// Synthesized WebAudio: thuds, cracks, booms, whooshes. No assets, no files.
// One job: turn engine events into sound, or stay silent when audio is off.

export function createAudio() {
  return { ctx: null, muted: false, ready: false };
}

// Lazily create the context on the first user gesture (browsers demand it).
export function ensureAudio(audio) {
  if (audio.ready || audio.muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audio.ctx = new AC();
    audio.ready = true;
  } catch {
    audio.ready = false;
  }
}

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playTone(audio, freq, dur, type, gain, slideTo) {
  if (!audio.ready || audio.muted || !audio.ctx) return;
  try {
    const ctx = audio.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  } catch {
    /* audio is decoration; never break the game */
  }
}

function playNoise(audio, dur, gain, filterFreq) {
  if (!audio.ready || audio.muted || !audio.ctx) return;
  try {
    const ctx = audio.ctx;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start();
  } catch {
    /* audio is decoration; never break the game */
  }
}

// One event -> one sound. power is 0..1.
export function playEvent(audio, ev) {
  if (audio.muted) return;
  ensureAudio(audio);
  if (ev.type === 'thud') playTone(audio, 90 + ev.power * 60, 0.12, 'sine', 0.25 * ev.power, 45);
  else if (ev.type === 'crack') playNoise(audio, 0.09, 0.3, 3200);
  else if (ev.type === 'boom') {
    playTone(audio, 70, 0.7, 'sine', 0.6, 28);
    playNoise(audio, 0.5, 0.4, 500);
  } else if (ev.type === 'whoosh') playNoise(audio, 0.4, 0.2, 900);
  else if (ev.type === 'pop') playTone(audio, 500, 0.08, 'square', 0.15, 900);
  else if (ev.type === 'click') playTone(audio, 1200, 0.04, 'square', 0.08, 1200);
}

export function setMuted(audio, muted) {
  audio.muted = muted;
}
