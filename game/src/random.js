// random.js — seeded randomness. One seed builds the whole mountain:
// the pass, its nine regions, the single quest, the true clue and the gear.
// Same seed, same mountain, every time — so a run can be shared and retried.

// Hash a seed string ("falcon-7", "20261212") into a 32-bit integer.
export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// mulberry32: tiny, fast, good enough for a mountain.
export function makeRng(seedText) {
  let state = hashSeed(seedText) || 1;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    // integer in [lo, hi] inclusive
    int(lo, hi) {
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    chance(p) {
      return next() < p;
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i -= 1) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

// A fresh seed for a fresh mountain, readable enough to say out loud.
const SEED_WORDS = [
  'falcon', 'summit', 'lantern', 'scree', 'tarn', 'col', 'mist', 'pine',
  'glacier', 'shrine', 'wolf', 'bell', 'rope', 'salt', 'storm', 'crack',
];

export function freshSeed() {
  const word = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  return `${word}-${Math.floor(Math.random() * 900 + 100)}`;
}

// Compass word from one point to another, for the true clue.
export function compass(dx, dy) {
  if (dx === 0 && dy === 0) return 'here';
  const ns = dy < 0 ? 'north' : dy > 0 ? 'south' : '';
  const ew = dx < 0 ? 'west' : dx > 0 ? 'east' : '';
  if (ns && ew) return `${ns}${ew}`;
  return ns || ew;
}
