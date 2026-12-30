// ---------- timeline of the reef: a deterministic playback of the life of the reef from the first coral
// One time drives the age (DAYS), corals (CORALS), fish and schools (FISH, SCHOOLS, MORAY) and the state of the ecosystem (ECO).
// Browsing time never writes into the saved progress in #game; going back to the present (even closing the page halfway) leaves it untouched.

// Visible texts together for a later move to src/texts.js (#68)
const TIMELINE_TEXTS = {
  cs: {
    area: 'Časová osa útesu',
    playLabel: 'Přehrát život útesu',
    pauseLabel: 'Pozastavit přehrávání',
    speed: 'Rychlost přehrávání',
    slider: 'Den života útesu',
    day: (d) => `${Math.round(d)}. den`,
    dayValue: (d) => `${Math.round(d)}. den z ${TIMELINE_MAX_DAY}`,
    back: 'Teď',
    backText: 'Vrátit se do přítomnosti',
    living: 'Živě',
    daysOf: (n) => (n < 1 ? 'méně než den' : n == 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`),
    disturbanceText: (title, day, daysOf, power) => `${title} · ${day}. den · ${daysOf} · ${power} %`,
    event: {
      coral: 'Nový korál',
      arrival: 'Nový druh',
      hunt: 'Lov',
      thunderstorm: 'Bouřka',
      cleaning: 'Čištění',
      host: 'Vzácný host',
      troublesome: 'Zátěž útesu',
      turnover: 'Obměna korálů',
    },
    kinds: {
      anemone: 'Sasanka',
      chromis: 'Chromis',
      blueTang: 'Bodlok pestrý',
      clownfish: 'Klaun očkatý',
      anthias: 'Anthias',
      butterflyfish: 'Zobec obecný',
      flashlight: 'Hlubinné hejno',
      lionfish: 'Perutýn',
      cleaner: 'Čistič',
      grouper: 'Kanic',
      moray: 'Muréna',
      jack: 'Kranas',
    },
  },
  en: {
    area: 'Reef timeline',
    playLabel: 'Play reef life',
    pauseLabel: 'Pause playback',
    speed: 'Playback speed',
    slider: 'Day of reef life',
    day: (d) => `Day ${Math.round(d)}`,
    dayValue: (d) => `Day ${Math.round(d)} of ${TIMELINE_MAX_DAY}`,
    back: 'Now',
    backText: 'Return to the present',
    living: 'Live',
    daysOf: (n) => (n < 1 ? 'less than a day' : n == 1 ? '1 day' : `${n} days`),
    disturbanceText: (title, day, daysOf, power) => `${title} · day ${day} · ${daysOf} · ${power}%`,
    event: {
      coral: 'New coral',
      arrival: 'New species',
      hunt: 'Hunt',
      thunderstorm: 'Storm',
      cleaning: 'Cleaning',
      host: 'Rare visitor',
      troublesome: 'Reef stress',
      turnover: 'Coral turnover',
    },
    kinds: {
      anemone: 'Anemone',
      chromis: 'Chromis',
      blueTang: 'Blue tang',
      clownfish: 'Clownfish',
      anthias: 'Anthias',
      butterflyfish: 'Butterflyfish',
      flashlight: 'Deep shoal',
      lionfish: 'Lionfish',
      cleaner: 'Cleaner wrasse',
      grouper: 'Coral hind',
      moray: 'Moray',
      jack: 'Trevally',
    },
  },
};

const TIMELINE_MAX_DAY = 800,
  TIMELINE_SPEEDS = [0.5, 1, 2, 5, 15], // days per second; 1× plays the first 60 days in a minute
  TIMELINE_STORM = [45, 165, 340, 580],
  TIMELINE_ARRIVAL_PAUSE = 0.36, // seconds between arrivals of animals at 1×
  TIMELINE_NODE_STEP = 5; // spacing of the stored checkpoint days of the ecosystem

// The only place linking to parallel branches (#55 history, #56 Research mode and research-timeline, #61 graphs, #68 texts)
const TIMELINE_HOOKS = {
  language: () => (typeof LANG == 'string' && TIMELINE_TEXTS[LANG] ? LANG : 'cs'),
  slot: () => {
    const el = typeof document != 'undefined' && document.getElementById('research-timeline');
    return el && el.nodeType === 1 ? el : null;
  },
  history: (from, until) => (typeof ecoHistory == 'function' ? ecoHistory(from, until) : null),
  announce: (state) => {
    if (typeof panelRefresh == 'function') panelRefresh();
    if (typeof researchRefresh == 'function') researchRefresh(state);
    for (const f of TIMELINE.listeners)
      try {
        f(state);
      } catch (e) {}
    if (typeof CustomEvent == 'function') dispatchEvent(new CustomEvent('reef:day', { detail: state }));
  },
  samples: (from = 0, until = TIMELINE.day) => timelineSamplesTo(from, until),
};

const timelineText = (k) => {
  const j = TIMELINE_HOOKS.language();
  return (TIMELINE_TEXTS[j] || TIMELINE_TEXTS.cs)[k];
};

// ---------- deterministic state of the ecosystem for any day 0..800
const TIMELINE_NODES = [];

const timelineCloneEco = (e) => ({
  ...e,
  r: [...e.r],
  sp: e.sp.map((q) => [...q]),
  oc: [...e.oc],
  sn: [...e.sn],
  st: [...e.st],
  n: { ...e.n },
  scar: e.scar.map((q) => [...q]),
});

const timelineEcoStart = () => ({
  ...ECO0(),
  z: 0.42,
  p: 0.34,
  r: Array(12).fill(0.24),
  k: 0.62,
  s: 0.62,
  a: 0.55,
  h: 0.58,
  turbidity: 0.04,
  care: 1,
  neglect: 0,
  n: { c: 0.35, a: 0.25, h: 0.25, b: 0.45, groupers: 0.15, lionfishes: 0.15, morays: 0.15, jacks: 0.15 },
});

function timelineInputForDay(day) {
  let storminess = 0;
  for (let i = 0; i < TIMELINE_STORM.length; i++) {
    const d = Math.abs(day - TIMELINE_STORM[i]);
    if (d < 2) {
      const q = 1 - d / 2;
      storminess = Math.max(storminess, 0.85 * q * q);
    }
  }
  return {
    sv: 0.85 - 0.5 * storminess,
    storminess,
    clownfish: day >= 6,
    live: false,
    des: storminess > 0.35 ? (storminess - 0.35) * 1.1 : 0,
    year: Math.cos((day / 365) * 2 * Math.PI - 0.4),
    day,
    shadowAt: -1,
  };
}

function timelineAdvanceEco(e, from, until) {
  let t = from;
  while (t < until - 1e-6) {
    const step = Math.min(0.5, until - t);
    // regular care keeps the reef alive but lets growth, predators, the season and storms show
    e.care = Math.max(e.care, 0.72);
    e.s = Math.max(e.s, 0.64);
    ecoStep(e, timelineInputForDay(t + step * 0.5), step);
    t += step;
  }
  return e;
}

function timelineEcoForDay(day) {
  const d = clampTo(0, TIMELINE_MAX_DAY, +day || 0),
    u = Math.floor(d / TIMELINE_NODE_STEP);
  if (!TIMELINE_NODES.length) TIMELINE_NODES[0] = timelineEcoStart();
  for (let i = TIMELINE_NODES.length; i <= u; i++) {
    const e = timelineCloneEco(TIMELINE_NODES[i - 1]);
    timelineAdvanceEco(e, (i - 1) * TIMELINE_NODE_STEP, i * TIMELINE_NODE_STEP);
    TIMELINE_NODES[i] = e;
  }
  const e = timelineCloneEco(TIMELINE_NODES[u]);
  timelineAdvanceEco(e, u * TIMELINE_NODE_STEP, d);
  // if there already is a live history (#55) with a sample exactly for this day in #game, it can be read through TIMELINE_HOOKS
  return e;
}

const TIMELINE_SAMPLE_CACHE = { from: null, until: null, samples: null };
function timelineSamplesTo(from = 0, until = TIMELINE.day) {
  const a = Math.max(0, Math.floor(+from || 0)),
    b = Math.min(TIMELINE_MAX_DAY, Math.ceil(+until || 0));
  if (TIMELINE_SAMPLE_CACHE.from === a && TIMELINE_SAMPLE_CACHE.until === b && TIMELINE_SAMPLE_CACHE.samples)
    return TIMELINE_SAMPLE_CACHE.samples;
  const step = Math.max(1, Math.ceil((b - a) / 80)),
    out = [];
  for (let d = a; d <= b; d += step) {
    const e = timelineEcoForDay(d);
    out.push([
      d,
      e.z,
      e.p,
      e.k,
      e.a,
      e.h,
      e.turbidity,
      e.neglect,
      ecoAlgae(e),
      e.n.c,
      e.n.a,
      e.n.h,
      e.n.b,
      e.n.groupers,
      e.n.lionfishes,
      e.n.morays,
      e.n.jacks,
      e.s,
      e.hl,
    ]);
  }
  TIMELINE_SAMPLE_CACHE.from = a;
  TIMELINE_SAMPLE_CACHE.until = b;
  TIMELINE_SAMPLE_CACHE.samples = out;
  return out;
}

// ---------- deterministic list of animals for any day (matches settling() + populatePredators())
const timelineSeed = (day, salt = 0) => {
  const k = Math.round(day * 100) + 1;
  let h = (Math.imul(k ^ 0x5f356495, 2654435761) ^ Math.imul((salt + 1) ^ 0x27d4eb2d, 2246822519)) >>> 0;
  h = (h ^ (h >>> 15)) >>> 0;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0;
  return (h % 2147483646) + 1;
};

const timelinePieces = (day, from, a, b) =>
  Math.round(a + (b - a) * Math.sqrt(clampTo(0, 1, (day - from) / (TIMELINE_MAX_DAY - from))));

// the order in which fish and predators arrive on the reef
const TIMELINE_FISH_PLAN = [
  { id: 'yellowTang:0', from: 0, j: 'yellowTang', o: () => ({ bandRange: [-46, 26], p: [-26, 6, 12] }) },
  { id: 'blueTang:0', from: 3, j: 'blueTang', o: () => ({ bandRange: [-78, 18], rate: 6.2, p: [-34, -20, 6] }) },
  { id: 'clownfish:0', from: 6, j: 'clownfish', o: () => ({ atHome: 1, rate: 4.4 }) },
  { id: 'clownfish:1', from: 6, j: 'clownfish', o: () => ({ atHome: 1, k: 0.8, rate: 4.8 }) },
  {
    id: 'butterflyfish:0',
    from: 10,
    j: 'butterflyfish',
    o: () => ({ bandRange: [-100, -8], rate: 3.2, p: [-20, -60, 12] }),
  },
  {
    id: 'lionfish:0',
    from: 16,
    j: 'lionfish',
    predatory: 1,
    o: () => ({ predatory: 1, bandRange: [-46, 6], rate: 3.4, p: [-22, -16, 14], k: 0.95 }),
  },
  {
    id: 'cleaner:0',
    from: 18,
    j: 'cleaner',
    research: () => !!STATIONS,
    o: () => ({ cleaned: 1, rate: 5, bandRange: [-40, 10], p: STATIONS.p.map((v, i) => v + STATIONS.n[i] * 6) }),
  },
  {
    id: 'grouper:0',
    from: 20,
    j: 'grouper',
    predatory: 1,
    o: () => ({ predatory: 1, bandRange: [-40, 8], rate: 5, p: [-24, -4, 16] }),
  },
  {
    id: 'jack:0',
    from: 34,
    j: 'jack',
    predatory: 1,
    o: () => ({ predatory: 1, bandRange: [-90, 20], rate: 14, outside: true, p: [-100, 0, -40], pt: 60 + rn() * 60 }),
  },
  { id: 'yellowTang:1', from: 120, j: 'yellowTang', o: () => ({ bandRange: [-70, 10], k: 0.86, p: [-30, -34, 10] }) },
  {
    id: 'clownfish:2',
    from: 160,
    j: 'clownfish',
    juvenileK: (d) => 0.42 + 0.3 * ss(160, 260, d),
    o: (d) => ({ atHome: 1, k: 0.42 + 0.3 * ss(160, 260, d), rate: 5 }),
  },
  {
    id: 'butterflyfish:1',
    from: 200,
    j: 'butterflyfish',
    o: () => ({ bandRange: [-110, -30], rate: 3.1, k: 0.92, p: [-16, -70, 12] }),
  },
  {
    id: 'lionfish:1',
    from: 260,
    j: 'lionfish',
    predatory: 1,
    o: () => ({ predatory: 1, bandRange: [-104, -58], rate: 3.2, p: [-20, -80, 10], k: 0.85, kinds: 1 }),
  },
  {
    id: 'blueTang:1',
    from: 300,
    j: 'blueTang',
    o: () => ({ bandRange: [-90, 6], k: 0.85, rate: 6.4, p: [-36, -50, 6] }),
  },
  {
    id: 'grouper:1',
    from: 400,
    j: 'grouper',
    predatory: 1,
    o: () => ({ predatory: 1, bandRange: [-96, -44], rate: 4.8, p: [-22, -66, 12], k: 0.82, kinds: 1 }),
  },
  {
    id: 'clownfish:3',
    from: 420,
    j: 'clownfish',
    juvenileK: (d) => 0.4 + 0.3 * ss(420, 520, d),
    o: (d) => ({ atHome: 1, k: 0.4 + 0.3 * ss(420, 520, d), rate: 5.2 }),
  },
  {
    id: 'jack:1',
    from: 520,
    j: 'jack',
    predatory: 1,
    o: () => ({
      predatory: 1,
      bandRange: [-90, 20],
      rate: 14,
      outside: true,
      k: 0.9,
      kinds: 1,
      p: [-104, 4, -44],
      pt: 60,
    }),
  },
];

const TIMELINE_SCHOOL_PLAN = [
  {
    j: 'chromis',
    from: 2,
    a: 8,
    b: 22,
    e: 'c',
    o: () => ({ c: [-30, 14, -14], R: [15, 7, 9], rate: 6.5, bandRange: [-14, 26] }),
  },
  {
    j: 'anthias',
    from: 8,
    a: 4,
    b: 11,
    e: 'a',
    o: () => ({ c: [-14, -6, 4], R: [11, 6, 7], rate: 6, bandRange: [-46, 8], from: 60 }),
  },
  {
    j: 'flashlight',
    from: 14,
    a: 6,
    b: 16,
    e: 'h',
    o: () => ({ c: [-10, -104, -6], R: [17, 8, 10], rate: 6, bandRange: [-128, -92], deepColor: true }),
  },
];

// deterministic post of a predator: it does not depend on the camera position or visibility
function timelineSpot(F) {
  if (!REEF_DETAILS || !REEF_DETAILS.length) return null;
  let b = null,
    bs = -1e9;
  for (let i = 0; i < 200; i++) {
    const a = REEF_DETAILS[(rn() * REEF_DETAILS.length) | 0];
    if (a.p[1] < F.bandRange[0] || a.p[1] > F.bandRange[1] || a.p[2] < -20 || a.n[2] < 0 || Math.abs(a.p[0] + 2) > 20)
      continue;
    const p = addScaled(a.p, a.n, F.len * 0.75),
      o = clearance(...p);
    if (o < F.len * 0.45 || o > F.len * 1.2 || (ANEMONE && ANEMONE.v && dist(p, ANEMONE.p) < 15 + F.len)) continue;
    if (STATIONS && dist(p, STATIONS.p) < 12 + F.len * 0.5) continue;
    if (FISH.some((G) => G !== F && G.predatory && G.headTurn && dist(p, G.headTurn.p) < 26)) continue;
    const l = dist(p, F.p),
      s = -a.O * 0.5 - Math.abs(l - 24) * 0.012 + rn() * 0.5;
    if (s > bs) {
      bs = s;
      b = p;
    }
  }
  if (!b) return null;
  return { p: b, yaw: b[0] > -2 ? 2.9 + rn() * 0.2 : rn() < 0.5 ? 0.15 + rn() * 0.2 : 2.9 };
}

function timelineCreateFish(plan, day, arrival) {
  const F = addFish(plan.j, { ...plan.o(day), timelineId: plan.id });
  if (F.atHome && ANEMONE) {
    const target = [ANEMONE.p[0] + rn() * 4 - 2, ANEMONE.p[1] + 9 + rn() * 3, ANEMONE.p[2] + 4];
    if (arrival) {
      F.p = [ANEMONE.p[0] - 28, ANEMONE.p[1] + 10, ANEMONE.p[2] + 8];
      F.f = [1, 0, 0];
      F.target = target;
    } else F.p = target;
  } else if (F.predatory && !F.outside) {
    const s = timelineSpot(F);
    if (s) {
      F.headTurn = s;
      if (arrival) {
        F.p = [-68, s.p[1], Math.max(8, s.p[2])];
        F.f = [1, 0, 0];
        prepareFish(F);
      } else {
        F.p = [...s.p];
        prepareFish(F);
        F.yaw = F.vy = s.yaw;
      }
    }
  } else if (arrival && !F.outside) {
    const target = [...F.p];
    F.p = [-68, target[1], Math.max(8, target[2])];
    F.f = [1, 0, 0];
    F.target = target;
    prepareFish(F);
  }
  return F;
}

function timelineCreateSchool(pl, day, howMany) {
  const m = timelinePieces(day, pl.from, pl.a, pl.b),
    o = pl.o();
  o.c = freeSpace(o.c, o.R[1] + 3);
  const h = { j: pl.j, M: m, c: [...o.c], w: null, t: 0, ...o, F: [] };
  for (let i = 0; i < howMany; i++) {
    const F = schoolAdd(h, pl.j == 'anthias' && !i ? 'anthiasM' : pl.j);
    F.rank = (F.fz * 7.31) % 1;
    h.F.push(F);
  }
  return h;
}

// ---------- state of the timeline and protection of the saved progress in #game
const TIMELINE = {
  browsing: false, // true while browsing or playing; blocks any write into #game
  isPlaying: false,
  day: DAYS,
  drawnDay: DAYS,
  speed: 1,
  presentTime: null, // a complete backup of the live reef before entering the timeline
  arrivalT: 0,
  redrawT: 0,
  frameMs: 16.7,
  adapt: 1, // makes the step larger when drawing is slow (Duo) so that the picture does not stutter
  pulls: false,
  dragT: 0,
  root: null,
  ui: null,
  lastUiDay: -1,
  lastUiEvent: '',
  slotSearchT: 0,
  listeners: [],
};

const timelineBrowsing = () => TIMELINE.browsing;

function timelineBackupPresent() {
  if (TIMELINE.presentTime) return;
  TIMELINE.presentTime = {
    st: JSON.parse(JSON.stringify(ST)),
    daysOf: DAYS,
    eco: timelineCloneEco(ECO),
    ecoSpeed,
    timeShift: TIME_SHIFT,
    weather: { ...WEATHER },
    storminess: STORM,
    intro: INTRO,
    show: SHOWCASE,
    sr: sR,
    coralLength: CORALS.length,
    fishes: FISH.slice(),
    schools: SCHOOLS.slice(),
    morays: MORAY,
    hunt: HUNT,
    calmState: CALM,
    action: ACTION,
    wanted: WANTED,
    host: HOST,
    hostWhen,
    hostWho,
    hostRecord,
    trouble: TROUBLE,
    grains: FOOD_GRAINS.slice(),
  };
  TIMELINE.browsing = true;
}

// back to the present with one tap: restores exactly the live state of the reef and ST from before browsing
function timelineReturn() {
  TIMELINE.isPlaying = false;
  if (!TIMELINE.presentTime) {
    TIMELINE.browsing = false;
    timelineRefreshUi(true);
    return false;
  }
  const z = TIMELINE.presentTime;
  TIMELINE.presentTime = null;
  TIMELINE.browsing = false;
  for (const k in ST) delete ST[k];
  Object.assign(ST, z.st);
  DAYS = z.daysOf;
  ECO = z.eco;
  ecoSpeed = z.ecoSpeed;
  TIME_SHIFT = z.timeShift;
  WEATHER = z.weather;
  STORM = z.storminess;
  INTRO = z.intro;
  SHOWCASE = z.show;
  sR = z.sr;
  if (CORALS.length > z.coralLength) CORALS.length = z.coralLength;
  CORAL_LOSS = ECO.loss;
  growth();
  COLLISION_FIELD = GET_COLLISION_FIELD();
  wormDay = -1;
  if (typeof placeWorm == 'function') placeWorm();
  colliderMatrix = '';
  FISH.length = 0;
  FISH.push(...z.fishes);
  SCHOOLS.length = 0;
  SCHOOLS.push(...z.schools);
  MORAY = z.morays;
  HUNT = z.hunt;
  CALM = z.calmState;
  ACTION = z.action;
  WANTED = z.wanted;
  HOST = z.host;
  hostWhen = z.hostWhen;
  hostWho = z.hostWho;
  hostRecord = z.hostRecord;
  TROUBLE = z.trouble;
  FOOD_GRAINS.length = 0;
  FOOD_GRAINS.push(...z.grains);
  ECO_VIEW = ecoSnapshot();
  SCARS = ECO_VIEW.scar;
  TIMELINE.day = DAYS;
  TIMELINE.drawnDay = DAYS;
  if (typeof submitDraw == 'function') submitDraw(Ld, 0.35);
  if (!H.has('state') && typeof newLight == 'function') newLight(0.4);
  timelineRefreshUi(true);
  TIMELINE_HOOKS.announce(timelineState());
  return true;
}

// ---------- main function: sets the whole reef to the given day
// smoothly: false (default) = a deterministic jump for dragging the slider and tests (same day -> same reef)
// smoothly: true = playing forward without deleting fish, animals arrive one by one
function reefToDay(day, choices = {}) {
  const target = clampTo(0, TIMELINE_MAX_DAY, Math.round((+day || 0) * 100) / 100),
    smoothly = !!choices.smoothly,
    withoutRedraw = !!choices.withoutRedraw;
  if (!TIMELINE.browsing) timelineBackupPresent();

  // deterministic look of corals and the ecosystem
  if (TIMELINE.presentTime && CORALS.length > TIMELINE.presentTime.coralLength)
    CORALS.length = TIMELINE.presentTime.coralLength;
  DAYS = target;
  ECO = timelineEcoForDay(target);
  CORAL_LOSS = ECO.loss;
  growth();
  COLLISION_FIELD = GET_COLLISION_FIELD();
  wormDay = -1;
  if (typeof placeWorm == 'function') placeWorm();
  colliderMatrix = '';

  ECO_VIEW = ecoSnapshot();
  SCARS = ECO_VIEW.scar;
  STORM = timelineInputForDay(target).storminess;
  INTRO = false;
  SHOWCASE = null;

  if (!smoothly) {
    // deterministic population for an exact day: it does not depend on the previous state or the camera position
    HUNT = null;
    CALM = null;
    ACTION = null;
    WANTED = null;
    HOST = null;
    TROUBLE = null;
    FOOD_GRAINS.length = 0;
    FISH.length = 0;
    SCHOOLS.length = 0;
    MORAY = null;

    const originalSr = sR;
    sR = timelineSeed(target, 1);
    if (!H.has('tour')) {
      for (let i = 0; i < TIMELINE_FISH_PLAN.length; i++) {
        const plan = TIMELINE_FISH_PLAN[i];
        if (target < plan.from || (plan.research && !plan.research())) continue;
        sR = timelineSeed(target, 10 + i);
        FISH.push(timelineCreateFish(plan, target, false));
      }
      for (let i = 0; i < TIMELINE_SCHOOL_PLAN.length; i++) {
        const pl = TIMELINE_SCHOOL_PLAN[i];
        if (target < pl.from) continue;
        sR = timelineSeed(target, 100 + i);
        const m = timelinePieces(target, pl.from, pl.a, pl.b),
          howMany = Math.max(3, Math.round(m * ECO.n[pl.e]));
        SCHOOLS.push(timelineCreateSchool(pl, target, howMany));
      }
      if (target >= 26 && HOLES.length) {
        sR = timelineSeed(target, 200);
        MORAY = morayNew(0);
      }
    }
    sR = originalSr;
  } else {
    // young clownfish growing up and updating the target counts of schools without deleting existing fish
    for (let i = 0; i < TIMELINE_FISH_PLAN.length; i++) {
      const plan = TIMELINE_FISH_PLAN[i];
      if (!plan.juvenileK) continue;
      const F = FISH.find((r) => r.timelineId == plan.id);
      if (F) {
        F.k = plan.juvenileK(target);
        F.len = 6.6 * F.d.sizeF * F.k;
      }
    }
    for (let i = 0; i < TIMELINE_SCHOOL_PLAN.length; i++) {
      const pl = TIMELINE_SCHOOL_PLAN[i],
        h = SCHOOLS.find((q) => q.j == pl.j);
      if (h) h.M = timelinePieces(target, pl.from, pl.a, pl.b);
    }
  }

  if (!choices.keepTime) TIMELINE.day = target;
  TIMELINE.drawnDay = target;
  if (!withoutRedraw && typeof submitDraw == 'function') {
    const dur = choices.dur ?? (smoothly ? 0.35 : 0.25);
    submitDraw(Ld, dur);
    if (!H.has('state') && typeof newLight == 'function') newLight(dur + 0.1);
  }
  timelineRefreshUi(false);
  TIMELINE_HOOKS.announce(timelineState());
  return timelineState();
}

// while playing at most one new animal arrives at a time
function timelineFillAnimals(day, dt) {
  if (H.has('tour')) return false;
  if ((TIMELINE.arrivalT -= dt) > 0) return false;
  const pause = TIMELINE_ARRIVAL_PAUSE / clampTo(0.5, 4, TIMELINE.speed);
  const originalSr = sR;

  // 1. single fish and predators
  for (let i = 0; i < TIMELINE_FISH_PLAN.length; i++) {
    const plan = TIMELINE_FISH_PLAN[i];
    if (day < plan.from || (plan.research && !plan.research())) continue;
    if (FISH.some((F) => F.timelineId == plan.id)) continue;
    sR = timelineSeed(plan.from, 10 + i);
    const F = timelineCreateFish(plan, day, true);
    FISH.push(F);
    sR = originalSr;
    TIMELINE.arrivalT = pause;
    return true;
  }

  // 2. the moray in its hole
  if (day >= 26 && !MORAY && HOLES.length) {
    sR = timelineSeed(26, 200);
    MORAY = morayNew(0);
    sR = originalSr;
    TIMELINE.arrivalT = pause;
    return true;
  }

  // 3. schools: found them and then let them arrive one fish at a time from open water
  for (let i = 0; i < TIMELINE_SCHOOL_PLAN.length; i++) {
    const pl = TIMELINE_SCHOOL_PLAN[i];
    if (day < pl.from) continue;
    let h = SCHOOLS.find((q) => q.j == pl.j);
    if (!h) {
      sR = timelineSeed(pl.from, 100 + i);
      h = timelineCreateSchool(pl, day, 0);
      SCHOOLS.push(h);
    }
    h.M = timelinePieces(day, pl.from, pl.a, pl.b);
    const target = Math.max(3, Math.round(h.M * ECO.n[pl.e])),
      livingCount = h.F.filter((F) => !F.gone).length;
    if (livingCount < target) {
      sR = timelineSeed(pl.from + livingCount * 0.1, 300 + i * 31 + livingCount);
      const speciesJ = pl.j == 'anthias' && !h.F.some((F) => F.n == 'anthiasM') ? 'anthiasM' : pl.j,
        F = schoolAdd(h, speciesJ);
      F.kc = F.k;
      F.k *= 0.55;
      F.p = [-93, clampTo(-110, 20, h.c[1]), -40];
      F.rank = (F.fz * 7.31) % 1;
      h.F.push(F);
      sR = originalSr;
      TIMELINE.arrivalT = pause * 0.7;
      return true;
    }
    if (livingCount > target + 1 && !h.cover) {
      const F = h.F.filter((q) => !q.gone && !huntsNow(q)).at(-1);
      if (F) {
        F.gone = true;
        F.rank = 9;
      }
    }
  }
  sR = originalSr;
  return false;
}

// Who belongs on the reef between the day before (already here) and the day now (just swimming in). For the sped-up time of the living reef:
// the fish that are here stay, only new ones are added and schools may grow more.
function timelineGrew(before, day) {
  if (H.has('tour') || LAB) return;
  const fresh = (from) => from > before && from <= day;
  for (const plan of TIMELINE_FISH_PLAN) {
    if (fresh(plan.from) && !(plan.research && !plan.research())) FISH.push(timelineCreateFish(plan, day, true));
    else if (plan.juvenileK && plan.from <= before) {
      const F = FISH.find((r) => r.timelineId == plan.id) || FISH.filter((r) => r.atHome)[plan.id.split(':')[1]];
      if (F) {
        F.k = plan.juvenileK(day);
        F.len = 6.6 * F.d.sizeF * F.k;
      }
    }
  }
  if (fresh(26) && !MORAY && HOLES.length) MORAY = morayNew(0);
  for (const pl of TIMELINE_SCHOOL_PLAN) {
    if (day < pl.from) continue;
    const h = SCHOOLS.find((q) => q.j == pl.j);
    if (h) h.M = timelinePieces(day, pl.from, pl.a, pl.b);
    else {
      const n = timelineCreateSchool(pl, day, 3); // the rest of the school swims in one by one in populationStep()
      for (const F of n.F) F.p = [-93, clampTo(-110, 20, n.c[1]), -40];
      SCHOOLS.push(n);
    }
  }
  if (typeof creatureAssignAll == 'function') creatureAssignAll();
}

// ---------- events for the marks on the timeline
function timelineEvents() {
  const list = [],
    wasAdded = new Set(),
    add = (day, type, description, source = 'reef') => {
      const k = `${Math.round(day * 2)}:${type}`;
      if (wasAdded.has(k) || day < 0 || day > TIMELINE_MAX_DAY) return;
      wasAdded.add(k);
      list.push({ day, type, description, source });
    };
  const language = TIMELINE_HOOKS.language(),
    disturbanceT = typeof DISTURBANCE_TEXTS != 'undefined' ? DISTURBANCE_TEXTS[language] || DISTURBANCE_TEXTS.cs : null;
  const addDisturbance = (type, start, duration, power, source = 'disturbance') => {
    if (!isFinite(start) || start < 0 || start > TIMELINE_MAX_DAY) return;
    if (list.some((x) => x.type == 'disturbance' && x.species == type && Math.abs(x.day - start) < 0.11)) return;
    const tx = disturbanceT && disturbanceT.kinds && disturbanceT.kinds[type],
      title = tx ? tx.title : type,
      daysLength = Math.max(0, +duration || 0),
      end = Math.min(TIMELINE_MAX_DAY, start + daysLength),
      powerPct = Math.round(Math.min(1, Math.max(0, +power || 0)) * 100),
      daysText =
        disturbanceT && typeof disturbanceT.daysOf == 'function'
          ? disturbanceT.daysOf(Math.round(daysLength))
          : timelineText('daysOf')(Math.round(daysLength)),
      description = timelineText('disturbanceText')(title, Math.round(start), daysText, powerPct);
    list.push({
      day: start,
      type: 'disturbance',
      species: type,
      title,
      description,
      source,
      end,
      duration: daysLength,
      power: powerPct,
    });
  };

  // disturbances (#60) from the live reef and from the backup before entering the timeline
  for (const e of [typeof ECO != 'undefined' ? ECO : null, TIMELINE.presentTime && TIMELINE.presentTime.eco]) {
    if (!e) continue;
    if (typeof disturbanceTimelineMarkers == 'function') {
      try {
        for (const q of disturbanceTimelineMarkers(e))
          addDisturbance(q.type, q.start, q.end - q.start, q.power, 'disturbance');
      } catch (x) {}
    } else if (Array.isArray(e.disturbanceLog)) {
      for (const q of e.disturbanceLog) addDisturbance(q.type, q.start, q.duration, q.power, 'disturbance');
    }
  }

  // real recorded events from the history (#55) if it is connected
  const h = TIMELINE_HOOKS.history(0, TIMELINE_MAX_DAY);
  if (h && Array.isArray(h.events)) {
    const shadowMap = {
      hunt: 'hunt',
      capture: 'hunt',
      thunderstorm: 'thunderstorm',
      new_coral: 'coral',
      visitor: 'host',
      rarity: 'host',
      starfish: 'troublesome',
      litter: 'troublesome',
    };
    for (const u of h.events) {
      const kind = u && u[1];
      if (typeof kind == 'string' && kind.indexOf('disturbance:') === 0) {
        if (u[2] === 'start' || !u[2]) {
          const species = kind.slice('disturbance:'.length),
            d = typeof DISTURBANCE_KINDS != 'undefined' ? DISTURBANCE_KINDS[species] : null;
          addDisturbance(species, u[0], d ? d.duration : 0, u[5] || 0.5, 'history');
        }
        continue;
      }
      const type = shadowMap[kind];
      if (!type) continue;
      add(u[0], type, timelineEventText(type, u), 'history');
    }
  }

  // key milestones of the origin and life of the reef (corals, arrivals of species, storms, hunts of predators, renewal)
  const speciesT = timelineText('kinds'),
    eventText = timelineText('event');
  add(1, 'coral', speciesT.anemone);
  for (const d of [2, 10, 25, 44, 100, 200]) {
    if (CORALS.some((c) => !c.hl && c.day == d)) add(d, 'coral', eventText.coral);
  }
  for (const [d, j] of [
    [2, 'chromis'],
    [3, 'blueTang'],
    [6, 'clownfish'],
    [8, 'anthias'],
    [10, 'butterflyfish'],
    [14, 'flashlight'],
    [16, 'lionfish'],
    [18, 'cleaner'],
    [20, 'grouper'],
    [26, 'moray'],
    [34, 'jack'],
  ])
    add(d, 'arrival', speciesT[j]);
  for (const d of TIMELINE_STORM) add(d, 'thunderstorm', eventText.thunderstorm);
  // first hunts of settled predators as approximate marks if they are not in the history yet
  if (!list.some((u) => u.type == 'hunt')) {
    add(22, 'hunt', `${eventText.hunt} · ${speciesT.grouper}`);
    add(38, 'hunt', `${eventText.hunt} · ${speciesT.jack}`);
  }
  add(200, 'turnover', eventText.turnover);
  list.sort((a, b) => a.day - b.day);
  return list;
}

// readable description of a recorded event: the kind of event and whom it concerns, by the name of the animal or the species
function timelineEventText(type, u) {
  const what = timelineText('event')[type],
    who = u[2],
    rare = typeof rareT == 'function' && u[1] == 'rarity' ? rareT().events[who] : null,
    title = rare
      ? rare.title
      : { bottle: tx('event.bottle'), net: tx('event.net') }[who] ||
        (creatureHasText('species.' + who) ? creatureSpeciesName(who) : who == 'human' ? '' : who);
  return title ? `${what} · ${title}` : what;
}

const timelineState = () => ({
  day: TIMELINE.day,
  drawnDay: TIMELINE.drawnDay,
  maxDay: TIMELINE_MAX_DAY,
  browsing: TIMELINE.browsing,
  isPlaying: TIMELINE.isPlaying,
  speed: TIMELINE.speed,
  adapt: TIMELINE.adapt,
  eco: ECO,
});

// ---------- playing and an adaptive step (smooth even on the iPhone Duo)
function timelinePlay(sinceDay) {
  if (sinceDay !== undefined) {
    reefToDay(sinceDay, { smoothly: false });
  } else if (!TIMELINE.browsing || TIMELINE.day >= TIMELINE_MAX_DAY - 0.05) {
    // from the first coral
    reefToDay(0, { smoothly: false });
  }
  TIMELINE.isPlaying = true;
  TIMELINE.arrivalT = 0;
  TIMELINE.redrawT = 0;
  timelineRefreshUi(true);
}

function timelinePause() {
  if (!TIMELINE.isPlaying) return;
  TIMELINE.isPlaying = false;
  // brings the last step of the corals to the exact day shown
  if (Math.abs(TIMELINE.day - TIMELINE.drawnDay) > 0.05) reefToDay(Math.round(TIMELINE.day), { smoothly: true });
  else timelineRefreshUi(true);
}

function timelineToggle() {
  if (TIMELINE.isPlaying) timelinePause();
  else timelinePlay();
}

function timelineSpeed(v) {
  if (v === undefined) {
    const i = TIMELINE_SPEEDS.indexOf(TIMELINE.speed);
    TIMELINE.speed = TIMELINE_SPEEDS[(i + 1) % TIMELINE_SPEEDS.length];
  } else {
    TIMELINE.speed = clampTo(0.25, 30, +v || 1);
  }
  timelineRefreshUi(true);
  return TIMELINE.speed;
}

// called in step(dt) once per frame; with the timeline off it does almost nothing
function timelineStep(dt) {
  if (!TIMELINE.root) {
    if ((TIMELINE.slotSearchT -= dt) <= 0) {
      TIMELINE.slotSearchT = 0.5;
      const sl = TIMELINE_HOOKS.slot();
      if (sl) timelineAttach(sl);
    }
    if (!TIMELINE.browsing) return;
  }

  // measuring the frame time without allocations for an adaptive step size
  const ms = dt * 1000;
  if (ms > 1 && ms < 250) TIMELINE.frameMs = TIMELINE.frameMs * 0.9 + ms * 0.1;
  const targetMs = typeof hz == 'number' ? Math.max(16.7, hz) : 16.7;
  if (TIMELINE.frameMs > targetMs * 1.35) TIMELINE.adapt = Math.min(5, TIMELINE.adapt + dt * 0.8);
  else if (TIMELINE.frameMs < targetMs * 1.1) TIMELINE.adapt = Math.max(1, TIMELINE.adapt - dt * 0.25);

  if (TIMELINE.pulls && TIMELINE.dragT > 0) {
    TIMELINE.dragT -= dt;
    if (TIMELINE.dragT <= 0 && Math.abs(TIMELINE.day - TIMELINE.drawnDay) > 0.01) {
      reefToDay(Math.round(TIMELINE.day), { smoothly: false, dur: 0.12 });
    }
  }

  if (!TIMELINE.isPlaying) return;

  // a smooth advance of the playback time
  const next = Math.min(TIMELINE_MAX_DAY, TIMELINE.day + dt * TIMELINE.speed);
  TIMELINE.day = next;

  // animals arrive one by one without stuttering
  timelineFillAnimals(next, dt);

  // redrawing corals and the ecosystem respects tiles in progress and the power of the device (a larger step instead of stuttering)
  TIMELINE.redrawT -= dt;
  const difference = next - TIMELINE.drawnDay,
    minStep = Math.max(0.5, 0.9 * TIMELINE.adapt * Math.max(1, TIMELINE.speed * 0.45)),
    freeToScreen = !workNow && !CROSSFADE && !motionActive && !dr;

  if (next >= TIMELINE_MAX_DAY) {
    reefToDay(TIMELINE_MAX_DAY, { smoothly: true, dur: 0.3 });
    TIMELINE.isPlaying = false;
    timelineRefreshUi(true);
    return;
  }

  if (difference >= minStep && TIMELINE.redrawT <= 0 && (freeToScreen || difference >= minStep * 2.5)) {
    const stepDay = Math.min(TIMELINE_MAX_DAY, Math.floor(next));
    if (stepDay > TIMELINE.drawnDay) {
      reefToDay(stepDay, {
        smoothly: true,
        keepTime: true,
        dur: Math.min(0.45, 0.35 / Math.max(1, TIMELINE.speed * 0.35)),
      });
      TIMELINE.redrawT = 0.55 * TIMELINE.adapt;
    }
  } else {
    // only a light update of the day shown on the slider
    timelineRefreshUi(false);
  }
}

// ---------- controls of the timeline in the element #research-timeline (it creates it itself for the address #timeline)
const TIMELINE_ICONS = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 5.5 18.5 12 7.5 18.5z" fill="currentColor" stroke="none"/></svg>',
  pause:
    '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor" stroke="none"/><rect x="13.5" y="5.5" width="4" height="13" rx="1.4" fill="currentColor" stroke="none"/></svg>',
};

const TIMELINE_CSS = `#research-timeline.timeline-standalone{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(560px,calc(100vw - 156px));z-index:7;pointer-events:none}
.duo #research-timeline.timeline-standalone{position:absolute;left:12px;top:calc(var(--vh) - 12px);bottom:auto;right:auto;width:calc(var(--vw) - 24px);transform:translateY(-100%)}
@media(max-width:599px){#research-timeline.timeline-standalone{left:max(10px,env(safe-area-inset-left));right:max(72px,calc(env(safe-area-inset-right) + 64px));width:auto;transform:none;bottom:max(12px,env(safe-area-inset-bottom))}:is([data-device=mac],[data-device=win],[data-device=linux]) #research-timeline.timeline-standalone{left:12px;right:12px;bottom:62px}}
@media(max-height:480px){#research-timeline.timeline-standalone{bottom:max(8px,env(safe-area-inset-bottom))}}
.timeline-bar{--foam:#eef8fa;--mutedText:rgba(226,243,247,.78);--yellow:#ffd23f;--plate:rgba(214,240,247,.14);--calm:cubic-bezier(.22,.9,.24,1);pointer-events:auto;width:100%;box-sizing:border-box;padding:8px 14px 6px;border-radius:22px;color:var(--foam);font:13.5px/18px -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.04) 55%,rgba(255,255,255,.08)),rgba(7,38,54,.68);-webkit-backdrop-filter:blur(22px) saturate(1.65);backdrop-filter:blur(22px) saturate(1.65);box-shadow:inset 0 1px .5px rgba(255,255,255,.36),inset 0 0 0 .5px rgba(214,242,248,.22),0 10px 30px rgba(1,14,24,.34)}
.timeline-bar *{box-sizing:border-box}.timeline-bar :where(button,input){font:inherit;color:inherit;margin:0;touch-action:manipulation}.timeline-bar :where(button){border:0;background:none;padding:0;cursor:pointer}
.timeline-bar :focus-visible{outline:2px solid var(--yellow);outline-offset:2px}
.timeline-upper{display:flex;align-items:center;gap:8px;min-height:34px}
.timeline-play{position:relative;flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.16);transition:transform .18s var(--calm),background-color .18s}
.timeline-play::after{content:"";position:absolute;inset:-5px}.timeline-play:active{transform:scale(.92)}.timeline-play svg{width:17px;height:17px;display:block}
.timeline-rate{position:relative;flex:none;height:30px;min-width:44px;padding:0 10px;border-radius:15px;background:var(--plate);font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums;transition:transform .18s var(--calm),background-color .18s}
.timeline-rate::after{content:"";position:absolute;inset:-7px -2px}.timeline-rate:active{transform:scale(.94)}
.timeline-description{flex:1 1 auto;min-width:0;display:flex;align-items:baseline;gap:6px;overflow:hidden}
.timeline-day{flex:none;font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:-.01em}
.timeline-event{min-width:0;font-size:12px;color:var(--mutedText);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.timeline-now{position:relative;flex:none;height:30px;padding:0 12px;border-radius:15px;font-size:12.5px;font-weight:600;background:var(--plate);color:var(--mutedText);transition:transform .18s var(--calm),background-color .18s,color .18s}
.timeline-now::after{content:"";position:absolute;inset:-7px -2px}.timeline-now:active{transform:scale(.94)}
.timeline-now[data-back="1"]{background:rgba(255,210,63,.2);color:var(--yellow);box-shadow:inset 0 0 0 1px rgba(255,210,63,.45)}
.timeline-trail{position:relative;height:34px;display:flex;align-items:center}
.timeline-line{position:absolute;left:10px;right:10px;height:5px;border-radius:3px;background:rgba(214,240,247,.22);pointer-events:none;overflow:hidden}
.timeline-line i{display:block;height:100%;width:var(--f,0%);border-radius:3px;background:linear-gradient(90deg,#7be0c3,var(--yellow))}
.timeline-markers{position:absolute;left:10px;right:10px;top:50%;height:0;pointer-events:none}
.timeline-markers span{position:absolute;top:-5px;width:4px;height:10px;margin-left:-2px;border-radius:2px;opacity:.88}
.timeline-markers span[data-t="coral"]{background:#7be0c3;height:8px;top:-4px;opacity:.75}
.timeline-markers span[data-t="arrival"]{background:#ffd23f}
.timeline-markers span[data-t="thunderstorm"]{background:#7ab8ff;height:12px;top:-6px}
.timeline-markers span[data-t="hunt"]{background:#ff8a5c;height:11px;top:-5.5px}
.timeline-markers span[data-t="cleaning"]{background:#9ce6f5}
.timeline-markers span[data-t="host"]{background:#ffe57f;height:12px;top:-6px}
.timeline-markers span[data-t="troublesome"]{background:#f07088}
.timeline-markers span[data-t="turnover"]{background:#b8a6ff}
.timeline-markers .timeline-disturbance{position:absolute;top:-6px;height:12px;min-width:6px;padding:0;margin:0;border:0;border-radius:3px;background:#f07088;opacity:.88;pointer-events:auto;cursor:pointer;z-index:2;box-shadow:0 0 0 1px rgba(4,24,38,.35)}
.timeline-markers .timeline-disturbance::after{content:"";position:absolute;inset:-8px -4px}
.timeline-markers .timeline-disturbance:active{opacity:1}
.timeline-pos{position:relative;z-index:1;-webkit-appearance:none;appearance:none;width:100%;height:34px;background:none;cursor:pointer;touch-action:none}
.timeline-pos::-webkit-slider-runnable-track{height:5px;background:none}.timeline-pos::-moz-range-track{height:5px;background:none}
.timeline-pos::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;margin-top:-7.5px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#dff3f7 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.45);transition:transform .18s var(--calm)}
.timeline-pos::-moz-range-thumb{width:20px;height:20px;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 14%,rgba(255,255,255,0) 30%),radial-gradient(circle,#dff3f7 55%,#fff 100%);box-shadow:0 2px 8px rgba(1,18,30,.45)}
.timeline-pos:active::-webkit-slider-thumb{transform:scale(1.18)}
@media(hover:hover){.timeline-play:hover,.timeline-rate:hover,.timeline-now:hover{background:rgba(214,240,247,.26)}.timeline-now[data-back="1"]:hover{background:rgba(255,210,63,.3)}}
@media(max-height:480px){.timeline-bar{padding:5px 12px 4px;border-radius:18px}.timeline-trail,.timeline-pos{height:28px}}
@media(prefers-reduced-motion:reduce){.timeline-bar *,.timeline-bar *::before{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){.timeline-bar{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.38)}}`;

let timelineStyleAdded = false;

function timelineNearestEvent(day, events) {
  let best = null,
    bestD = 2.5;
  for (let i = 0; i < events.length; i++) {
    const d = Math.abs(events[i].day - day);
    if (d <= bestD) {
      bestD = d;
      best = events[i];
    }
  }
  return best;
}

function timelineDrawMarkers() {
  if (!TIMELINE.ui) return;
  const ud = timelineEvents(),
    esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  TIMELINE.ui.events = ud;
  TIMELINE.ui.markers.innerHTML = ud
    .map((u) => {
      if (u.type == 'disturbance') {
        const l = Math.max(0, Math.min(100, (u.day / TIMELINE_MAX_DAY) * 100)),
          k = Math.max(l, Math.min(100, (u.end / TIMELINE_MAX_DAY) * 100)),
          w = Math.max(0.55, k - l),
          description = esc(u.description);
        return `<button type="button" class="timeline-disturbance" data-t="disturbance" data-disturbance="${esc(u.species)}" data-day="${u.day}" style="left:${l.toFixed(2)}%;width:${w.toFixed(2)}%" title="${description}" aria-label="${description}"></button>`;
      }
      const p = ((u.day / TIMELINE_MAX_DAY) * 100).toFixed(2);
      return `<span data-t="${u.type}" aria-hidden="true" style="left:${p}%" title="${esc(timelineText('day')(u.day) + ' · ' + u.description)}"></span>`;
    })
    .join('');
}

function timelineRefreshUi(all) {
  const ui = TIMELINE.ui;
  if (!ui) return;
  const d = Math.round(TIMELINE.day),
    pct = `${((TIMELINE.day / TIMELINE_MAX_DAY) * 100).toFixed(2)}%`;
  ui.fill.style.setProperty('--f', pct);
  if (!TIMELINE.pulls && ui.pos.value != d) ui.pos.value = d;
  const back = !!TIMELINE.browsing,
    backText = back ? timelineText('back') : timelineText('living'),
    backAria = back ? timelineText('backText') : timelineText('living');
  if (ui.now.dataset.back != String(back ? 1 : 0) || ui.now.textContent != backText) {
    ui.now.dataset.back = back ? '1' : '0';
    ui.now.textContent = backText;
    ui.now.setAttribute('aria-label', backAria);
  }
  ui.now.disabled = !back;
  if (all || d !== TIMELINE.lastUiDay) {
    TIMELINE.lastUiDay = d;
    ui.day.textContent = timelineText('day')(d);
    ui.pos.setAttribute('aria-valuetext', timelineText('dayValue')(d));
    const happening = timelineNearestEvent(TIMELINE.day, ui.events || []),
      txt = happening ? `· ${happening.description}` : '';
    if (txt !== TIMELINE.lastUiEvent) {
      TIMELINE.lastUiEvent = txt;
      ui.happening.textContent = txt;
    }
  }
  if (!all) return;
  ui.play.innerHTML = TIMELINE.isPlaying ? TIMELINE_ICONS.pause : TIMELINE_ICONS.play;
  ui.play.setAttribute('aria-label', TIMELINE.isPlaying ? timelineText('pauseLabel') : timelineText('playLabel'));
  ui.play.setAttribute('aria-pressed', String(TIMELINE.isPlaying));
  ui.rate.textContent = TIMELINE.speed + '×';
  ui.rate.setAttribute('aria-label', `${timelineText('speed')}: ${TIMELINE.speed}×`);
}

// A tap or Enter on the mark of a disturbance jumps to its start and shows its description in the bar of the timeline.
function timelineDisturbanceDay(day) {
  const d = +day;
  if (!isFinite(d)) return false;
  if (TIMELINE.isPlaying) {
    TIMELINE.isPlaying = false;
    timelineRefreshUi(true);
  }
  return reefToDay(Math.max(0, Math.min(TIMELINE_MAX_DAY, d)), { smoothly: false, dur: 0.2 });
}

function timelineAttach(target) {
  const root = target || TIMELINE_HOOKS.slot();
  if (!root || TIMELINE.root === root) return root;
  if (!timelineStyleAdded && typeof document != 'undefined' && document.head) {
    const st = document.createElement('style');
    st.id = 'timeline-style';
    st.textContent = TIMELINE_CSS;
    document.head.append(st);
    timelineStyleAdded = true;
  }
  TIMELINE.root = root;
  TIMELINE.day = DAYS;
  TIMELINE.drawnDay = DAYS;
  root.innerHTML = `<section class="timeline-bar" role="region" aria-label="${timelineText('area')}">
<div class="timeline-upper">
<button type="button" class="timeline-play" id="timeline_play" aria-label="${timelineText('playLabel')}" aria-pressed="false">${TIMELINE_ICONS.play}</button>
<button type="button" class="timeline-rate" id="timeline_rate" aria-label="${timelineText('speed')}: 1×">1×</button>
<div class="timeline-description"><span class="timeline-day" id="timeline_day"></span><span class="timeline-event" id="timeline_event" aria-live="polite"></span></div>
<button type="button" class="timeline-now" id="timeline_now" data-back="0" disabled>${timelineText('living')}</button>
</div>
<div class="timeline-trail">
<div class="timeline-line" aria-hidden="true"><i id="timeline_fill"></i></div>
<div class="timeline-markers" id="timeline_markers"></div>
<input type="range" class="timeline-pos" id="timeline_pos" min="0" max="${TIMELINE_MAX_DAY}" step="1" value="${Math.round(DAYS)}" aria-label="${timelineText('slider')}">
</div>
</section>`;

  const stripe = root.firstElementChild;
  TIMELINE.ui = {
    stripe,
    play: stripe.querySelector('#timeline_play'),
    rate: stripe.querySelector('#timeline_rate'),
    day: stripe.querySelector('#timeline_day'),
    happening: stripe.querySelector('#timeline_event'),
    now: stripe.querySelector('#timeline_now'),
    fill: stripe.querySelector('#timeline_fill'),
    markers: stripe.querySelector('#timeline_markers'),
    pos: stripe.querySelector('#timeline_pos'),
    events: [],
  };

  // dragging along the timeline must not move the camera or feed fish; but a drag that started on the reef is allowed to finish
  for (const e of ['pointerdown', 'wheel', 'keydown']) stripe.addEventListener(e, (x) => x.stopPropagation());
  for (const e of ['pointermove', 'pointerup', 'pointercancel'])
    stripe.addEventListener(e, (x) => {
      if (!dr) x.stopPropagation();
    });

  const ui = TIMELINE.ui;
  ui.play.onclick = () => timelineToggle();
  ui.rate.onclick = () => timelineSpeed();
  ui.now.onclick = () => timelineReturn();
  stripe.addEventListener('click', (e) => {
    const b = e.target && typeof e.target.closest == 'function' ? e.target.closest('.timeline-disturbance') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    timelineDisturbanceDay(b.dataset.day);
  });

  ui.pos.addEventListener('pointerdown', () => {
    TIMELINE.pulls = true;
    if (TIMELINE.isPlaying) TIMELINE.isPlaying = false;
    timelineRefreshUi(true);
  });
  const dragEnd = () => {
    if (!TIMELINE.pulls) return;
    TIMELINE.pulls = false;
    TIMELINE.dragT = 0;
    reefToDay(+ui.pos.value, { smoothly: false, dur: 0.2 });
  };
  ui.pos.addEventListener('pointerup', dragEnd);
  ui.pos.addEventListener('pointercancel', dragEnd);

  ui.pos.oninput = (e) => {
    const v = +e.target.value;
    if (TIMELINE.isPlaying) {
      TIMELINE.isPlaying = false;
      timelineRefreshUi(true);
    }
    TIMELINE.day = v;
    if (TIMELINE.pulls) {
      // while dragging live, update the reading right away and do the heavy redrawing at most every ~120 ms
      timelineRefreshUi(false);
      if (TIMELINE.dragT <= 0) {
        reefToDay(v, { smoothly: false, dur: 0.1 });
        TIMELINE.dragT = 0.12;
      }
    } else {
      // keyboard or a direct change of the value
      reefToDay(v, { smoothly: false, dur: 0.2 });
    }
  };
  ui.pos.onchange = (e) => {
    TIMELINE.pulls = false;
    TIMELINE.dragT = 0;
    reefToDay(+e.target.value, { smoothly: false, dur: 0.2 });
  };

  stripe.addEventListener('keydown', (e) => {
    if (
      e.key == ' ' &&
      e.target !== ui.play &&
      e.target !== ui.rate &&
      e.target !== ui.now &&
      !(e.target && e.target.classList && e.target.classList.contains('timeline-disturbance'))
    ) {
      e.preventDefault();
      timelineToggle();
    } else if (e.key == 'PageUp') {
      e.preventDefault();
      reefToDay(Math.min(TIMELINE_MAX_DAY, Math.round(TIMELINE.day) + 10), { smoothly: false });
    } else if (e.key == 'PageDown') {
      e.preventDefault();
      reefToDay(Math.max(0, Math.round(TIMELINE.day) - 10), { smoothly: false });
    } else if (e.key == 'Home') {
      e.preventDefault();
      reefToDay(0, { smoothly: false });
    } else if (e.key == 'End') {
      e.preventDefault();
      reefToDay(TIMELINE_MAX_DAY, { smoothly: false });
    }
  });

  timelineDrawMarkers();
  timelineRefreshUi(true);
  return root;
}

// automatic attachment: either into the existing #research-timeline (#56), or into its own element for the test address #timeline
{
  const slot = TIMELINE_HOOKS.slot();
  if (slot) timelineAttach(slot);
  else if (H.has('timeline') && typeof document != 'undefined' && document.body) {
    const d = document.createElement('div');
    d.id = 'research-timeline';
    d.className = 'timeline-standalone';
    document.body.append(d);
    timelineAttach(d);
  } else if (
    typeof MutationObserver == 'function' &&
    typeof document != 'undefined' &&
    document.body &&
    document.body.nodeType === 1
  ) {
    const watcher = new MutationObserver(() => {
      const s = TIMELINE_HOOKS.slot();
      if (s) {
        watcher.disconnect();
        timelineAttach(s);
      }
    });
    watcher.observe(document.body, { childList: true, subtree: true });
  }
}
