// Synthesized sound only (WebAudio, no assets): thuds pitched by impact
// mass, cracks for snapping joints, booms for TNT, a whoosh for wind. The
// context is created on the first user gesture; every call guards for its
// absence, so screenshot scenes (no gesture) stay silent and never throw.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, vol, lowpass = 1200) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t);
  }

  function thud(mag) {
    const v = Math.min(0.5, mag / 2400);
    if (v < 0.05) return;
    tone(70 + Math.min(60, mag / 20), 0.12, 'sine', v, 40);
    noise(0.08, v * 0.5, 500);
  }

  function crack() {
    noise(0.09, 0.4, 3200);
    tone(900, 0.06, 'square', 0.08, 300);
  }

  function boom() {
    tone(55, 0.5, 'sine', 0.6, 28);
    noise(0.45, 0.5, 900);
  }

  function whoosh() {
    noise(0.35, 0.25, 2400);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  return { unlock, thud, crack, boom, whoosh, toggleMute, get muted() { return muted; } };
}
