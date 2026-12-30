// ---------- rare events: coral spawning, the glowing night and the whale song.
// One shared planner decides by the state of the reef, season, moon and weather; never two large things at once and never during the intro.
// Visible UI texts stay together here with cs and en until src/texts.js (#68) is wired in.
const RARE_TEXTS = {
  cs: {
    section: 'Vzácné chvíle',
    when: 'Kdy nastává',
    first: 'První setkání',
    now: 'Právě teď',
    unseen: 'Zatím neviděno',
    firstTime: 'Poprvé',
    day: (d) => `${Math.round(d)}. den`,
    summonLabel: 'Přivolat',
    events: {
      spawning: {
        title: 'Tření korálů',
        short: 'Tření korálů',
        subheading: 'všechny korály naráz po úplňku',
        aria: 'Tření korálů, spustit',
        when: 'Klidná noc koncem jara, těsně po úplňku, když jsou korály zdravé',
        description:
          'Jednou za rok, za teplé noci těsně po úplňku, vypustí všechny korály naráz tisíce růžových vajíček. Stoupají k hladině, jako by sněžilo vzhůru, a kolem se sbíhají hejna drobných ryb.',
      },
      glow: {
        title: 'Svítící noc',
        short: 'Svítící noc',
        subheading: 'plankton, který světélkuje',
        aria: 'Svítící noc, spustit',
        when: 'Tmavá noc kolem novu v klidné vodě bohaté na plankton',
        description:
          'Za tmavých nocí bez měsíce je ve vodě plno obrněnek, drobného planktonu, který světélkuje. Rychlá ryba za sebou nechá slabou modrou stopu, která hned pohasne.',
      },
      whale: {
        title: 'Zpěv velryby',
        short: 'Zpěv velryby',
        subheading: 'keporkak daleko na moři',
        aria: 'Zpěv velryby, spustit',
        when: 'Čistá a klidná voda v době tahu, od podzimu do jara',
        description:
          'Daleko od útesu táhne otevřeným mořem keporkak. Vidět ho není, ale jeho hluboký táhlý zpěv se vodou nese celé kilometry.',
      },
    },
  },
  en: {
    section: 'Rare moments',
    when: 'When it happens',
    first: 'First sighting',
    now: 'Happening now',
    unseen: 'Not seen yet',
    firstTime: 'First seen',
    day: (d) => `day ${Math.round(d)}`,
    summonLabel: 'Summon',
    events: {
      spawning: {
        title: 'Coral spawning',
        short: 'Coral spawning',
        subheading: 'all corals at once after a full moon',
        aria: 'Coral spawning, start',
        when: 'A calm late-spring night just after a full moon when corals are healthy',
        description:
          'Once a year, on a warm night just after the full moon, all the corals release thousands of pink egg bundles at once. They rise to the surface like snow falling upwards, and shoals of small fish gather around them.',
      },
      glow: {
        title: 'Glowing night',
        short: 'Glowing night',
        subheading: 'plankton that glows',
        aria: 'Glowing night, start',
        when: 'A dark night around the new moon in calm, plankton-rich water',
        description:
          'On dark, moonless nights the water fills with dinoflagellates, tiny plankton that glow. A fast fish leaves a faint blue trail that fades at once.',
      },
      whale: {
        title: 'Whale song',
        short: 'Whale song',
        subheading: 'a humpback far out at sea',
        aria: 'Whale song, start',
        when: 'Clear, calm water during the migration season, from autumn to spring',
        description:
          "Far beyond the reef, a humpback whale is crossing the open sea. You can't see it, but its long, low song carries for kilometres through the water.",
      },
    },
  },
};
const rareT = () => RARE_TEXTS[typeof LANG == 'string' && RARE_TEXTS[LANG] ? LANG : 'cs'];
const RARE_KEYS = ['spawning', 'glow', 'whale'];
// Length and rise of the events in real time (seconds)
const RARE_LENGTH = { spawning: 110, glow: 100, whale: 75 };
// Shortest gaps in days between repeats of the same event and between any two rare events
const RARE_SPACING = { spawning: 300, glow: 24, whale: 26 };
const RARE_PAUSE = 4;

// ---- pure ecological evaluation: can run in Node without drawing (tests/rare-events.mjs)
// How many nights have passed since the peak of the full moon (1..6), or -1 when there was no full moon in the last days
function daysAfterFullMoon(t) {
  const dayMs = 864e5;
  for (let d = 1; d <= 6; d++) {
    const f0 = moon(new Date(+t - (d + 1) * dayMs)).phase,
      f1 = moon(new Date(+t - d * dayMs)).phase,
      f2 = moon(new Date(+t - (d - 1) * dayMs)).phase;
    if (f1 >= f0 && f1 >= f2 && f1 > 0.94) return d;
  }
  return -1;
}
// Season from any date: +1 summer, -1 winter (the same formula as seasonal() in ecosystem.js)
const rareYear = (t) => Math.cos(((t.getMonth() + t.getDate() / 30 - 7.5) / 12) * 2 * Math.PI);
const rareDayNumber = (t) => Math.round(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 864e5);

// Rates how suitable each of the three events is (0 = cannot happen, >0 = probability on that day/moment)
function rareCandidates(s, storedMemory = {}) {
  if (s.intro || s.host || s.trouble || s.active) return [];
  const day = s.dayNumber ?? rareDayNumber(s.t),
    last = storedMemory.last || {},
    lastAny = storedMemory.lastAny ?? -1e9;
  if (day - lastAny < RARE_PAUSE) return [];
  const year = s.year ?? rareYear(s.t),
    moonOf = s.moon || moon(s.t),
    afterFullMoon = s.afterFullMoon ?? daysAfterFullMoon(s.t),
    night = s.night ?? ss(1, -9, sun(s.t).alt),
    moonGlow = s.moonGlow ?? moonOf.phase * ss(-3, 18, moonOf.alt) * (1 - 0.6 * (s.clouds || 0)),
    monthOfYear = s.t.getMonth(), // 0..11
    out = [];

  // 1. Coral spawning: a single calm night after the full moon in late spring / early summer (May–July), healthy corals
  if (
    day - (last.spawning ?? -1e9) >= RARE_SPACING.spawning &&
    s.daysOf >= 10 &&
    night > 0.55 &&
    s.storminess < 0.38 &&
    s.k >= 0.55 &&
    s.neglect < 0.45 &&
    monthOfYear >= 4 &&
    monthOfYear <= 6 &&
    afterFullMoon >= 1 &&
    afterFullMoon <= 4
  ) {
    // The first calm night after the full moon in May–June has the highest priority (in a storm the corals wait 1–3 nights)
    const window = monthOfYear == 4 || monthOfYear == 5 ? 1 : 0.7;
    const p = window * (afterFullMoon <= 2 ? 0.92 : 0.75) * eS(0.52, 0.85, s.k) * (1 - s.storminess);
    if (p > 0.05) out.push({ k: 'spawning', p, weight: 3 });
  }

  // 2. Glowing night: a dark calm night around the new moon, enough plankton, the warmer part of the year
  if (
    day - (last.glow ?? -1e9) >= RARE_SPACING.glow &&
    s.daysOf >= 4 &&
    night > 0.55 &&
    s.storminess < 0.42 &&
    s.p >= 0.35 &&
    moonOf.phase < 0.36 &&
    moonGlow < 0.25 &&
    year > -0.35
  ) {
    const dark = 1 - moonOf.phase / 0.36,
      pl = eS(0.33, 0.65, s.p),
      warmth = eS(-0.35, 0.6, year);
    const p = 0.04 + 0.24 * dark * (0.45 + 0.55 * pl) * (0.5 + 0.5 * warmth) * (1 - s.storminess * 0.8);
    if (p > 0.01) out.push({ k: 'glow', p, weight: 1.5 });
  }

  // 3. Whale song: the time of migration (the colder half of the year, November–May), clear and calm water
  if (
    day - (last.whale ?? -1e9) >= RARE_SPACING.whale &&
    s.daysOf >= 5 &&
    s.storminess < 0.48 &&
    s.turbidity < 0.42 &&
    s.kh < 0.38 &&
    year < 0.38
  ) {
    const pull = eS(0.38, -0.55, year),
      clean = (1 - s.turbidity / 0.45) * (1 - s.kh / 0.45);
    const p = 0.025 + 0.14 * pull * (0.5 + 0.5 * clean) * (1 - s.storminess * 0.7);
    if (p > 0.01) out.push({ k: 'whale', p, weight: 1.2 });
  }

  return out;
}

// Picks at most one event for the given state of the reef; rnd is a random number in [0,1)
function rarePick(s, storedMemory = {}, rnd = rn) {
  const candidates = rareCandidates(s, storedMemory);
  if (!candidates.length) return null;
  candidates.sort((a, b) => b.weight - a.weight || b.p - a.p);
  for (const c of candidates) if (rnd() < c.p) return c.k;
  return null;
}

// For the demo reef (a visitor who stays 10 minutes): picks the event that best fits the current time and state of the reef
function rareForDemo(s) {
  if (s.intro) return null;
  const night = s.night ?? ss(1, -9, sun(s.t).alt),
    moonOf = s.moon || moon(s.t);
  if (night > 0.55) {
    if (s.daysOf >= 10 && s.k >= 0.5 && (moonOf.phase > 0.65 || daysAfterFullMoon(s.t) >= 1)) return 'spawning';
    return 'glow';
  }
  return 'whale';
}

// ---- link to the history (#55) and saving the first encounter to the Atlas
// Once ecosystem.js has the function ecoEvent(), events are written right there; until then to RARE_DIARY too.
const RARE_DIARY = [];
const RARE_SEEN = {};
function rareLoadState() {
  if (PREVIEW) return;
  const v = ST.rare;
  if (!v || typeof v != 'object') return;
  if (v.first && typeof v.first == 'object') {
    for (const k of RARE_KEYS) {
      const z = v.first[k];
      if (z && typeof z == 'object' && typeof z.date == 'string') RARE_SEEN[k] = { date: z.date, day: +z.day || 0 };
    }
  }
}
rareLoadState();

function rareWriteLog(k, point) {
  const recording = { k, day: DAYS, date: today(), t: +NOW(), point: point ? point.map((x) => +x.toFixed(1)) : null };
  RARE_DIARY.push(recording);
  if (RARE_DIARY.length > 60) RARE_DIARY.shift();
  if (typeof ecoEvent == 'function') ecoEvent('rarity', k, '', point || [0, EYE ? EYE[1] : 0, 0], 1);
}

function rareWriteSeen(k) {
  const day = dayNumber();
  if (!RARE_SEEN[k]) RARE_SEEN[k] = { date: today(), day: DAYS };
  if (PREVIEW) return;
  if (!ST.rare || typeof ST.rare != 'object') ST.rare = { last: {}, lastAny: -1e9, first: {} };
  if (!ST.rare.last || typeof ST.rare.last != 'object') ST.rare.last = {};
  if (!ST.rare.first || typeof ST.rare.first != 'object') ST.rare.first = {};
  if (!ST.rare.first[k]) ST.rare.first[k] = { date: RARE_SEEN[k].date, day: RARE_SEEN[k].day };
  ST.rare.last[k] = day;
  ST.rare.lastAny = day;
  saveState();
}

// ---- live run and planner
let RARE = null, // { k, t, dur, u, power, manual, recorded, soundT, whale? }
  rareWhen = 1e9,
  rarePrepared = null,
  rareDemoDone = false;

// Whether event k is active right now and how strong it is (0..1)
const rarePower = (k) => (RARE && RARE.k == k ? RARE.power : 0);

function rareStop() {
  RARE = null;
  rarePrepared = null;
  rareWhen = 1e9;
  SPAWNING = 0;
  glowClear();
}

function rareCurrentState() {
  return {
    t: NOW(),
    daysOf: DAYS,
    night: L.night || 0,
    clouds: WEATHER.clouds || 0,
    storminess: STORM,
    k: ECO.k,
    p: ECO.p,
    turbidity: ECO.turbidity,
    kh: ECO.kh,
    neglect: ECO.neglect,
    year: seasonal(),
    intro: INTRO,
    host: !!HOST,
    trouble: !!TROUBLE,
    active: !!RARE,
  };
}

function rareLaunch(k, manual = false, fromAddress = false) {
  if (!RARE_KEYS.includes(k)) return;
  if (!manual && (INTRO || SHOWCASE || HOST || TROUBLE || RARE)) return;
  if (manual) {
    INTRO = false;
    HOST = null;
    hostWhen = 1e9;
    glowClear();
  }
  const dur = RARE_LENGTH[k] || 90,
    t0 = fromAddress ? (k == 'whale' ? dur * 0.42 : 8) : 0;
  RARE = {
    k,
    t: t0,
    dur,
    power: fromAddress ? 0.9 : 0,
    manual,
    written: false,
    soundT: k == 'whale' ? 1.2 : 0.4,
    phrases: 0,
    sizeF: null,
  };
  if (k == 'glow' && fromAddress) glowWarmup();
  const point = [EYE ? EYE[0] : 0, EYE ? EYE[1] : 0, k == 'whale' ? -190 : 0];
  rareWriteLog(k, point);
  if (fromAddress || manual) {
    RARE.written = true;
    rareWriteSeen(k);
  }
}

// One shared planner: takes care of the ordinary reef, the demo reef (within 10 minutes) and direct addresses (#spawning, #glow, #whale)
function rareSchedule() {
  if (RARE) return;
  const vUrl = H.get('rare') || (H.has('spawning') ? 'spawning' : '');
  if (vUrl && RARE_KEYS.includes(vUrl) && !rarePrepared && rareWhen > 1e8) {
    rareLaunch(vUrl, true, true);
    return;
  }
  if (INTRO || SHOWCASE || HOST || TROUBLE) return;
  // Demo reef (the default visit to the web): a visitor who stays 10 minutes sees at least one suitable event
  if (PREVIEW && !H.has('t') && !H.has('measurement')) {
    if (!rareDemoDone && rareWhen > 1e8) {
      const k = rareForDemo(rareCurrentState());
      if (k) {
        rarePrepared = k;
        rareWhen = T + 150 + rn() * 210; // 2.5 to 6 minutes: certainly under 10 minutes, but it does not disturb the first seconds
      }
    }
    return;
  }
  if (PREVIEW || rareWhen < 1e8) return;
  const storedMemory = (ST.rare && typeof ST.rare == 'object' ? ST.rare : null) || { last: {}, lastAny: -1e9 };
  const k = rarePick(rareCurrentState(), storedMemory, rn);
  if (k) {
    rarePrepared = k;
    rareWhen = T + 20 + rn() * 45;
  }
}

// ---- bioluminescence: a fixed ring buffer without allocations per frame
const GLOW_MAX = 260;
const GLOW_POINTS = Array.from({ length: GLOW_MAX }, () => ({
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  t: 1,
  d: 1,
  k: 0,
  r: 0.1,
  cr: 0.08,
  cg: 0.78,
  cb: 1.45,
}));
let glowIdx = 0,
  glowCount = 0,
  glowRush = 0;

function glowClear() {
  for (let i = 0; i < GLOW_MAX; i++) GLOW_POINTS[i].t = GLOW_POINTS[i].d;
  glowCount = 0;
  glowRush = 0;
}

function glowAdd(x, y, z, vx, vy, vz, k, r, d, cr = 0.08, cg = 0.78, cb = 1.45) {
  const b = GLOW_POINTS[glowIdx];
  glowIdx = (glowIdx + 1) % GLOW_MAX;
  b.x = x;
  b.y = y;
  b.z = z;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  b.t = 0;
  b.d = d;
  b.k = k;
  b.r = r;
  b.cr = cr;
  b.cg = cg;
  b.cb = cb;
  glowCount = Math.min(GLOW_MAX, glowCount + 1);
}

function glowWarmup() {
  if (!EYE) return;
  // When the direct address #glow is opened, it prepares the first flashes around fish and swarms
  for (let i = 0; i < FISH.length; i++) {
    const F = FISH[i];
    if (F.outside || Math.abs(F.p[1] - EYE[1]) > 34) continue;
    for (let k = 0; k < 3; k++) {
      const u = -(0.4 + k * 0.5) * (F.len || 12) * 0.45;
      glowAdd(
        F.p[0] + F.f[0] * u + (rn() - 0.5) * 2.5,
        F.p[1] + F.f[1] * u + (rn() - 0.5) * 2,
        F.p[2] + F.f[2] * u + (rn() - 0.5) * 2,
        (rn() - 0.5) * 0.8,
        (rn() - 0.5) * 0.6,
        (rn() - 0.5) * 0.4,
        0.5 - k * 0.1,
        0.16 + rn() * 0.14,
        2.2 + rn() * 1.4,
        0.08,
        1.05,
        1.95,
      );
    }
  }
  for (let i = 0; i < 10; i++) {
    const px = EYE[0] - 38 + rn() * 68,
      py = EYE[1] - 20 + rn() * 40,
      pz = -12 + rn() * 38;
    if (clearance(px, py, pz) > 1)
      glowAdd(px, py, pz, (rn() - 0.5) * 0.6, 0.2 + (rn() - 0.5) * 0.4, 0, 0.25 + rn() * 0.2, 0.08 + rn() * 0.14, 2.4 + rn() * 1.6, 0.06, 0.95, 1.85);
  }
}

function glowStep(dt, s) {
  glowRush *= Math.exp(-dt * 1.8);
  if (s > 0.02 && EYE) {
    // Fish and schools stir up bright blue-green trails by their movement and speed
    for (let i = 0; i < FISH.length; i++) {
      const F = FISH[i];
      if (F.outside || Math.abs(F.p[1] - EYE[1]) > 36) continue;
      const v = F.v || 3;
      if (F.fellAsleep || v < 2.5) continue;
      const m = Math.min(9, v) * (F.len || 16) * 0.016 * s * dt * 6;
      if (v > 6) glowRush = Math.min(1, glowRush + dt * 0.4);
      for (let n = m + rn(); n >= 1; n--) {
        const len = F.len || 16,
          u = (rn() * 1.4 - 1.05) * len,
          w = (rn() - 0.5) * len * 0.6,
          blue = rn() < 0.35;
        glowAdd(
          F.p[0] + F.f[0] * u + (rn() - 0.5) * 1.8,
          F.p[1] + F.f[1] * u + w,
          F.p[2] + F.f[2] * u + (rn() - 0.5) * 2.0,
          -F.f[0] * v * 0.14 + (rn() - 0.5) * 1.1,
          -F.f[1] * v * 0.14 + (rn() - 0.5) * 0.9,
          (rn() - 0.5) * 0.7,
          (0.3 + 0.35 * Math.min(1, v / 9)) * s,
          0.14 + rn() * 0.14,
          1.7 + rn() * 2.3,
          blue ? 0.06 : 0.14,
          blue ? 0.82 : 1.15,
          1.95,
        );
      }
    }
    for (let j = 0; j < SCHOOLS.length; j++) {
      const h = SCHOOLS[j];
      if (Math.abs(h.c[1] - EYE[1]) > 40) continue;
      for (let i = 0; i < h.F.length; i++) {
        const F = h.F[i];
        if (F.outside || F.sleeps || (F.v || 0) < 3) continue;
        if (rn() < dt * 1.2 * s) {
          glowAdd(
            F.p[0] - F.f[0] * F.len * 0.8 + (rn() - 0.5),
            F.p[1] + (rn() - 0.5),
            F.p[2] - F.f[2] * F.len * 0.8 + (rn() - 0.5),
            -F.f[0] * 0.6 + (rn() - 0.5) * 0.8,
            (rn() - 0.5) * 0.8,
            (rn() - 0.5) * 0.5,
            (0.3 + rn() * 0.25) * s,
            0.12 + rn() * 0.11,
            1.5 + rn() * 1.8,
            0.08,
            1.05,
            1.9,
          );
        }
      }
    }
    // A current passing through swarms of plankton lights up long waves
    for (let i = 0; i < SWARMS.length; i++) {
      const r = SWARMS[i];
      if (!r.c || Math.abs(r.y - EYE[1]) > 38 || !swarmVisible(r, i)) continue;
      if (rn() < dt * 1.5 * s) {
        const k = r.K[(rn() * r.K.length) | 0],
          p = swarmPoint(r, k);
        glowAdd(
          p[0],
          p[1],
          p[2],
          (rn() - 0.5) * 0.7,
          0.25 + (rn() - 0.5) * 0.6,
          (rn() - 0.5) * 0.4,
          (0.3 + 0.15 * Math.sin(T * 1.3 + i)) * s,
          0.12 + rn() * 0.12,
          1.6 + rn() * 1.8,
          0.06,
          0.95,
          1.85,
        );
      }
    }
    // Fine free flashes carried by the current in front of the camera
    if (rn() < dt * 2 * s) {
      const px = EYE[0] - 38 + rn() * 68,
        py = EYE[1] - 20 + rn() * 40,
        pz = -12 + rn() * 38;
      if (clearance(px, py, pz) > 1.2)
        glowAdd(
          px,
          py,
          pz,
          (rn() - 0.5) * 0.9,
          (rn() - 0.5) * 0.6,
          (rn() - 0.5) * 0.4,
          (0.22 + rn() * 0.2) * s,
          0.1 + rn() * 0.1,
          1.5 + rn() * 1.8,
          0.06,
          0.92,
          1.85,
        );
    }
  }
  if (!glowCount) return;
  let live = 0;
  for (let i = 0; i < GLOW_MAX; i++) {
    const b = GLOW_POINTS[i];
    if (b.t >= b.d) continue;
    b.t += dt;
    if (b.t < b.d) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.vx *= Math.exp(-dt * 1.2);
      b.vy *= Math.exp(-dt * 1.2);
      live++;
    }
  }
  glowCount = live;
}

// ---- main step and drawing of all three events
function rareStep(dt) {
  if (!RARE && T > rareWhen && !motionActive) {
    if (INTRO || SHOWCASE || HOST || TROUBLE) {
      rareWhen = T + 15;
    } else {
      const k = rarePrepared;
      rarePrepared = null;
      rareWhen = 1e9;
      if (PREVIEW) rareDemoDone = true;
      if (k) rareLaunch(k, false, false);
    }
  }
  if (RARE) {
    const V = RARE;
    V.t += dt;
    const u = V.t / V.dur;
    if (u >= 1) {
      RARE = null;
    } else {
      V.power = ss(0, 0.12, u) * ss(1, 0.86, u);
      if (!V.written && V.t > 10) {
        V.written = true;
        rareWriteSeen(V.k);
      }
      if (V.k == 'spawning') {
        // During spawning small plankton-eating fish enjoy the eggs
        for (let j = 0; j < SCHOOLS.length; j++) {
          const S = SCHOOLS[j].F;
          for (let i = 0; i < S.length; i++) if (!S[i].outside && !S[i].sleeps) needReduce(S[i], 'hunger', 0.025 * dt * V.power);
        }
      }
    }
  }
  const targetSpawning = rarePower('spawning');
  SPAWNING += (targetSpawning - SPAWNING) * (1 - Math.exp(-dt * 1.5));
  glowStep(dt, rarePower('glow'));
}

function rarePoints() {
  // Glowing night: bioluminescent trails behind fish and waves in the plankton
  if (glowCount) {
    for (let i = 0; i < GLOW_MAX; i++) {
      const b = GLOW_POINTS[i];
      if (b.t >= b.d) continue;
      const u = b.t / b.d,
        a = b.k * Math.min(1, b.t * 14) * (1 - u) * (1 - u);
      if (a > 0.004) addPoint([b.x, b.y, b.z], -b.r * 4, [b.cr, b.cg, b.cb], a);
    }
  }
}

// ---- procedural sound of all three events (no recordings, only Web Audio through the effects bus and reverb)
const rareNoise = rng('rarity'),
  rareRange = (a, b) => a + rareNoise() * (b - a);
function rareSingWhale(pan, power) {
  const { a } = AU,
    t = a.currentTime + 0.04,
    v = (0.13 + 0.08 * power) * (0.7 + 0.3 * rareNoise()),
    type = rareNoise();
  // Two characteristic motifs of a humpback whale: a deep long moan and a high calling arc
  const lp = a.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(type < 0.55 ? 420 : 780, t);
  lp.Q.value = 1.6;
  const g0 = a.createGain();
  g0.gain.value = 1;
  lp.connect(g0);
  mPan(g0, pan).connect(HU.ef);

  const lfo = a.createOscillator(),
    lfoG = a.createGain();
  lfo.frequency.value = rareRange(3.2, 5.4);

  if (type < 0.55) {
    // A deep song (72–145 Hz) with the second and third harmonic
    const f0 = rareRange(72, 108),
      f1 = f0 * rareRange(1.22, 1.55),
      f2 = f0 * rareRange(0.76, 0.92),
      len = rareRange(3.8, 5.6);
    lfoG.gain.value = f0 * 0.028;
    lfo.connect(lfoG);
    for (const [m, w, tv] of [
      [1, 1, 'sine'],
      [2, 0.42, 'triangle'],
      [3, 0.16, 'sine'],
    ]) {
      const o = a.createOscillator(),
        g = a.createGain();
      o.type = tv;
      o.frequency.setValueAtTime(f0 * m, t);
      o.frequency.exponentialRampToValueAtTime(f1 * m, t + len * 0.38);
      o.frequency.exponentialRampToValueAtTime(f2 * m, t + len);
      if (m == 1) lfoG.connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * w, t + len * 0.25);
      g.gain.setValueAtTime(v * w * 0.85, t + len * 0.65);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + len + 0.15);
    }
    lfo.start(t);
    lfo.stop(t + len + 0.15);
  } else {
    // A distant long call (185 → 380 → 145 Hz)
    const f0 = rareRange(175, 240),
      f1 = f0 * rareRange(1.45, 1.9),
      f2 = f0 * rareRange(0.72, 0.88),
      len = rareRange(2.6, 4.2);
    lfoG.gain.value = f0 * 0.032;
    lfo.connect(lfoG);
    for (const [m, w] of [
      [1, 0.85],
      [2, 0.28],
    ]) {
      const o = a.createOscillator(),
        g = a.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f0 * m, t);
      o.frequency.exponentialRampToValueAtTime(f1 * m, t + len * 0.42);
      o.frequency.exponentialRampToValueAtTime(f2 * m, t + len);
      if (m == 1) lfoG.connect(o.frequency);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * 0.72 * w, t + len * 0.22);
      g.gain.linearRampToValueAtTime(0, t + len);
      o.connect(g).connect(lp);
      o.start(t);
      o.stop(t + len + 0.15);
    }
    lfo.start(t);
    lfo.stop(t + len + 0.15);
  }
  // A quiet deep echo of the current as the giant swims past nearby
  mTone(HU.ef, t + 0.2, 46, v * 0.32, { nb: 1.4, len: 4.5, pan: pan * 0.6, to: 38 });
}

function rareSoundStep(dt) {
  if (!RARE || !AU || !HU || AU.a.state != 'running' || !voiceTarget) return;
  const V = RARE,
    s = V.power;
  if (s < 0.05) return;
  V.soundT -= dt;
  if (V.soundT > 0) return;
  const t = AU.a.currentTime + 0.02;

  if (V.k == 'whale') {
    const pan = rareRange(-0.6, 0.6);
    rareSingWhale(pan, s);
    V.soundT = rareRange(7.5, 13.5);
  } else if (V.k == 'spawning') {
    // A fine rustle of rising eggs and a soft choral tone
    for (let i = 0; i < 3; i++)
      mBubble(t + i * rareRange(0.08, 0.22), rareRange(950, 2100), rareRange(0.014, 0.032) * s, rareRange(-0.8, 0.8));
    if (rareNoise() < 0.35) {
      const f = [293.66, 329.63, 440, 587.33][(rareNoise() * 4) | 0];
      mTone(HU.ef, t, f, 0.016 * s, { nb: 1.2, len: 3.6, pan: rareRange(-0.7, 0.7) });
    }
    V.soundT = rareRange(0.45, 1.25);
  } else if (V.k == 'glow') {
    // Sparkling glassy glints, clearer when fish move
    const isLiving = 0.55 + 0.9 * glowRush,
      f = rareRange(1150, 2600);
    mTone(HU.ef, t, f, rareRange(0.012, 0.03) * s * isLiving, { nb: 0.006, len: rareRange(0.35, 0.85), pan: rareRange(-0.85, 0.85), to: f * 1.04 });
    if (rareNoise() < 0.28) mNoise(t, 1800, 3200, 2.6, 0.018 * s * isLiving, 0.15, 0.9, rareRange(-0.7, 0.7));
    V.soundT = rareRange(0.28, 0.9) / isLiving;
  }
}

// ---- drawings, Atlas and the menu for starting by hand
const RARE_DRAWINGS = {
  v_spawning:
    '<g fill="none" stroke="#b98a4a" stroke-width="2.6" stroke-linecap="round"><path d="M16 30V20M16 25l-6-4v-5M16 23l6-4v-5M16 20l-2-5"/></g><g fill="#f5a29c"><circle cx="10" cy="11" r="1.4"/><circle cx="15" cy="8" r="1.6"/><circle cx="21" cy="10" r="1.3"/><circle cx="13" cy="4" r="1.1"/><circle cx="19" cy="5" r="1.5"/><circle cx="25" cy="13" r="1.1"/><circle cx="7" cy="15" r="1"/></g><g fill="#ffd2b0"><circle cx="17" cy="13" r="1.2"/><circle cx="12" cy="14" r="1.1"/><circle cx="22" cy="6" r="1"/></g>',
  v_glow:
    '<path d="M5 20c5-4 11-5 17-3 3 1 5 2 6 3-1 1-3 2-6 3-6 2-12 1-17-3z" fill="#174c70"/><path d="M5 20l-3-4v8z" fill="#174c70"/><path d="M6 21c5-5 11-6 17-4" fill="none" stroke="#63e5ff" stroke-width="1.6" stroke-linecap="round"/><g fill="#7bf0ff"><circle cx="11" cy="11" r="1.6"/><circle cx="20" cy="9" r="1.3"/><circle cx="26" cy="14" r="1.4"/><circle cx="8" cy="26" r="1.2"/><circle cx="18" cy="26" r="1.5"/><circle cx="25" cy="24" r="1"/><circle cx="15" cy="6" r="1"/></g>',
  v_whale:
    '<path d="M2 18c4-5 10-8 17-7 5 1 9 3 11 5-3 2-7 3-11 3-4 0-7-1-10 0-3 1-5 3-7 5 0-2 0-4 0-6z" fill="#3a6f92"/><path d="M16 17c-2 4-5 8-9 10 2-4 3-7 3-10z" fill="#639bb8"/><path d="M3 18c-1-3-2-5-2-7 2 2 4 4 5 6z" fill="#3a6f92"/><path d="M24 9c2 2 2 6 0 8M27 7c3 3 3 9 0 12" fill="none" stroke="#9ad7ea" stroke-width="1.4" stroke-linecap="round"/>',
};

function rareAtlasAdd(atlas, drawings) {
  Object.assign(drawings, RARE_DRAWINGS);
  const T_ = rareT();
  atlas.push([
    T_.section,
    RARE_KEYS.map((k) => {
      const u = T_.events[k];
      return {
        k: 'v_' + k,
        vk: k,
        n: u.title,
        la: u.subheading,
        summon: 'p_v_' + k,
        t: u.description,
        tu: () => !!(RARE && RARE.k == k),
        len: `<dt>${T_.when}</dt><dd>${u.when}</dd><dt>${T_.first}</dt><dd id="when${k}">${T_.unseen}</dd>`,
        state: () => {
          if (RARE && RARE.k == k) return [T_.now, 1];
          const z = RARE_SEEN[k];
          return z ? [T_.firstTime + ' ' + z.date, 1] : [T_.unseen, 0];
        },
      };
    }),
  ]);
}

function rareAtlasShow() {
  const T_ = rareT();
  for (const k of RARE_KEYS) {
    const e = document.getElementById('when_' + k);
    if (!e) continue;
    const z = RARE_SEEN[k];
    e.textContent = z ? `${z.date} (${T_.day(z.day)})` : T_.unseen;
  }
}

function rareMenuHtml() {
  const T_ = rareT();
  return `<h3>${T_.section}</h3><div class="pr" style="grid-template-columns:repeat(3,minmax(0,1fr))">${RARE_KEYS.map((k) => {
    const u = T_.events[k];
    return thingRow('p_v_' + k, 'v_' + k, u.short, u.aria);
  }).join('')}</div>`;
}

function rarePanelConnect(summon, { timeAt, age, pickSet, $ }) {
  summon('p_v_spawning', () => {
    if (DAYS < 10) {
      $('p_day').value = 60;
      age();
    }
    if ((L.night || 0) < 0.55) {
      pickSet('p_moon', '1');
      timeAt(23.5);
    }
    rareLaunch('spawning', true, false);
  });
  summon('p_v_glow', () => {
    if ((L.night || 0) < 0.55) {
      pickSet('p_moon', '0');
      timeAt(23.5);
    }
    rareLaunch('glow', true, false);
  });
  summon('p_v_whale', () => {
    rareLaunch('whale', true, false);
  });
}
