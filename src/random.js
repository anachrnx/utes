// ---------- randomness: everything random comes from one seed, so the same reef can be run again (#seed=<n> in the address).
// Every part of the game has its own stream of numbers: rng('sound')() does not change what the fish draw. Math.random is called nowhere else in src/, tests/random.mjs watches over it.
// fish = life of the reef, that is rn() from life.js (the film and the timeline save its state); the other streams are independent:
// corals coral spawning, weather weather, sound music and sounds, rarity sounds of rare events, surface sounds above the surface
const SEED_T0 = 1798000000000, // the moment in which a reef with a seed runs; tests/live-reef.mjs has the same one
  SEED_STEP = 7919,
  // a nonsensical or huge number would give an invalid date
  seedNumber = (v) => (isFinite(+v) ? Math.abs(Math.trunc(+v)) % 1e9 : 0),
  // the lab always has a seed even when the address has none: otherwise a copied address would give another reef
  SEED = H.has('seed') ? seedNumber(H.get('seed')) : LAB_ADDRESS ? 1 + (window.Date.now() % 99991) : null,
  seedTime = (n) => SEED_T0 + n * SEED_STEP,
  seedFrom = (ms) => (ms % 2147483646) + 1,
  SEED0 = SEED !== null ? seedFrom(seedTime(SEED)) : H.has('t') ? 12345 : seedFrom(window.Date.now()),
  // with a seed the clock stands too: the reef asks for the date (season) and would get another one after a pause or rewind. tests/live-reef.mjs does the same
  Date =
    SEED === null
      ? window.Date
      : class extends window.Date {
          constructor(...a) {
            a.length ? super(...a) : super(seedTime(SEED));
          }
          static now() {
            return seedTime(SEED);
          }
        };
// Browsers and Node differ in the last digit of sin, exp and the like, and within a few seconds the reef makes a different story out of it.
// So with a seed the result is rounded to 32 bits and comes out the same everywhere. tests/live-reef.mjs does the same.
if (SEED !== null)
  for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh']) {
    const original = Math[f];
    Math[f] = (a, b, ...c) => Math.fround(b === undefined ? original(a) : original(a, b, ...c));
  }
const RANDOM_STREAMS = {},
  // seed of a stream: a hash of its name (FNV-1a) mixed with the shared seed
  seedStream = (kind, s = SEED0) => {
    let h = 2166136261 ^ s;
    for (let i = 0; i < kind.length; i++) h = Math.imul(h ^ kind.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) % 2147483646 + 1;
  },
  newStream = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  rng = (kind) => (kind == 'fishes' ? rn : RANDOM_STREAMS[kind] || (RANDOM_STREAMS[kind] = newStream(seedStream(kind))));
