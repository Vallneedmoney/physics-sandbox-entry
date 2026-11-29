// Seeded RNG (mulberry32) so staged shots and the sandbox are deterministic.
// One job: every random number in the game comes from here, never Math.random.

// Create a generator from an integer seed. Same seed -> same stream, forever.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Range helper: rng in [lo, hi).
export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

// Pick one element of an array with the seeded stream.
export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
