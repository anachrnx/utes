// ---------- disturbances of the reef: warming, fishing out grazers, hunting predators, nutrient runoff and the classic disasters
// Every disturbance is described by data (power, course in days, effect on the inputs of ecoInput()).
// All visible texts are together in DISTURBANCE_TEXTS (cs/en) for a later move to src/texts.js (#68).
const DISTURBANCE_TEXTS = {
  cs: {
    heading: 'Zásahy do útesu',
    largeTitle: 'Dlouhodobé zásahy',
    eventsTitle: 'Náhlé události',
    power: 'Síla zásahu',
    weak: 'Slabý',
    medium: 'Střední',
    strong: 'Silný',
    active: 'Probíhá',
    recovery: 'Zotavuje se',
    daysOf: (n) => (n < 1 ? 'méně než den' : n == 1 ? '1 den' : n < 5 ? `${n} dny` : `${n} dní`),
    remaining: (n) =>
      n < 1 ? 'zbývá méně než den' : n == 1 ? 'zbývá 1 den' : n < 5 ? `zbývají ${n} dny` : `zbývá ${n} dní`,
    gameWarning:
      'Následky zásahu se uloží do tvého útesu. Péčí se ale dá všechno napravit a žádný druh nevymře. Opravdu chceš zásah spustit?',
    gameConfirm: 'Spustit zásah',
    gameCancel: 'Zrušit',
    compareOpen: 'Srovnat bez zásahu',
    compareClose: 'Skrýt srovnání',
    compareTitle: 'Útes se zásahem a bez něj',
    compareNow: (d) => `${d.toFixed(1).replace('.', ',')} dne od zásahu`,
    compareOutlook: (d) => `Výhled na ${d} dní, se zásahem a bez něj`,
    legendWith: 'Se zásahem',
    legendWithout: 'Bez zásahu',
    timelineTitle: 'Zásahy na časové ose',
    timelineDay: (d) => `${Math.round(d)}. den`,
    causeRecovery: (kind) => `Útes se zotavuje po zásahu: ${kind}.`,
    causeText: (parts) => parts.join(' '),
    metrics: {
      corals: 'Korály',
      bleaching: 'Bělení',
      algae: 'Řasy',
      plankton: 'Plankton',
      murk: 'Zákal vody',
      grazers: 'Býložravci',
      predators: 'Dravci',
      prey: 'Kořist',
    },
    kinds: {
      warming: {
        title: 'Oteplení vody',
        short: 'Oteplení',
        description: 'Korály bělají a slábnou, řasy se šíří.',
        cause: (s) => `Kvůli oteplení vody (${s} %) korály bělají a slábnou a řasy se šíří.`,
      },
      grazers: {
        title: 'Vylovení býložravců',
        short: 'Bez býložravců',
        description: 'Ubude ryb, které spásají řasy. Řasy přerostou a korály zeslábnou.',
        cause: (s) => `Po vylovení býložravců (${s} %) řasy přerůstají a korály slábnou.`,
      },
      predators: {
        title: 'Odlov dravců',
        short: 'Bez dravců',
        description: 'Ubude dravců a hejna jejich kořisti se přemnoží.',
        cause: (s) => `Po odlovu dravců (${s} %) se jejich kořist přemnožuje.`,
      },
      nutrients: {
        title: 'Splach živin',
        short: 'Splach živin',
        description: 'Plankton a řasy se přemnoží a voda se zakalí.',
        cause: (s) => `Kvůli splachu živin (${s} %) se přemnožil plankton i řasy a voda se zakalila.`,
      },
      storm: {
        title: 'Bouřka',
        short: 'Bouřka',
        description: 'Zakalí vodu a korály mají méně světla.',
        cause: (s) => `Bouřka (${s} %) zakalila vodu, rozvířila živiny a ubrala korálům světlo.`,
      },
      starfish: {
        title: 'Hvězdice trnová koruna',
        short: 'Hvězdice',
        description: 'Žere korály a oslabuje je.',
        cause: (s) => `Trnová koruna (${s} %) žere korály a oslabuje je.`,
      },
      net: {
        title: 'Rybářská síť',
        short: 'Síť',
        description: 'Stíní korálům a překáží rybám.',
        cause: (s) => `Rybářská síť (${s} %) stíní korálům a překáží rybám.`,
      },
      bottle: {
        title: 'Plastová lahev',
        short: 'Lahev',
        description: 'Stíní korálu a špiní vodu.',
        cause: (s) => `Plastová lahev (${s} %) stíní korálu a trochu špiní vodu.`,
      },
      silt: {
        title: 'Hlína po dešti',
        short: 'Hlína',
        description: 'Zakalí vodu a usadí se na korálech.',
        cause: (s) => `Hlína po dešti (${s} %) zakalila vodu a dusí korály.`,
      },
    },
  },
  en: {
    heading: 'Reef disturbances',
    largeTitle: 'Long-lasting disturbances',
    eventsTitle: 'Sudden events',
    power: 'Disturbance strength',
    weak: 'Mild',
    medium: 'Moderate',
    strong: 'Strong',
    active: 'Active',
    recovery: 'Recovering',
    daysOf: (n) => (n < 1 ? 'less than a day' : n == 1 ? '1 day' : `${n} days`),
    remaining: (n) => (n < 1 ? 'less than a day left' : n == 1 ? '1 day left' : `${n} days left`),
    gameWarning:
      'The effects of this disturbance will be saved to your reef. With care the reef can fully recover, and no species will die out. Start it anyway?',
    gameConfirm: 'Start disturbance',
    gameCancel: 'Cancel',
    compareOpen: 'Compare without disturbance',
    compareClose: 'Hide comparison',
    compareTitle: 'The reef with and without the disturbance',
    compareNow: (d) => `${d.toFixed(1)} days after the disturbance`,
    compareOutlook: (d) => `${d}-day outlook, with and without the disturbance`,
    legendWith: 'With disturbance',
    legendWithout: 'Without disturbance',
    timelineTitle: 'Disturbances on the timeline',
    timelineDay: (d) => `Day ${Math.round(d)}`,
    causeRecovery: (kind) => `The reef is recovering from: ${kind}.`,
    causeText: (parts) => parts.join(' '),
    metrics: {
      corals: 'Corals',
      bleaching: 'Bleaching',
      algae: 'Algae',
      plankton: 'Plankton',
      murk: 'Cloudy water',
      grazers: 'Grazers',
      predators: 'Predators',
      prey: 'Prey',
    },
    kinds: {
      warming: {
        title: 'Water warming',
        short: 'Warming',
        description: 'Corals bleach and weaken, algae spread.',
        cause: (s) => `Warmer water (${s}%) is bleaching and weakening the corals while algae spread.`,
      },
      grazers: {
        title: 'Overfishing of grazers',
        short: 'No grazers',
        description: 'With fewer fish to graze them, algae overgrow the corals.',
        cause: (s) => `With grazers fished out (${s}%), algae are overgrowing the corals and weakening them.`,
      },
      predators: {
        title: 'Removing predators',
        short: 'No predators',
        description: 'With fewer predators, their prey multiplies.',
        cause: (s) => `With predators removed (${s}%), their prey is multiplying.`,
      },
      nutrients: {
        title: 'Nutrient run-off',
        short: 'Run-off',
        description: 'Plankton and algae bloom and the water turns cloudy.',
        cause: (s) => `Nutrient run-off (${s}%) made plankton and algae bloom and turned the water cloudy.`,
      },
      storm: {
        title: 'Storm',
        short: 'Storm',
        description: 'Clouds the water and leaves corals with less light.',
        cause: (s) => `A storm (${s}%) clouded the water, stirred up nutrients and left the corals with less light.`,
      },
      starfish: {
        title: 'Crown-of-thorns starfish',
        short: 'Starfish',
        description: 'Feeds on corals and weakens them.',
        cause: (s) => `A crown-of-thorns starfish (${s}%) is feeding on corals and weakening them.`,
      },
      net: {
        title: 'Fishing net',
        short: 'Net',
        description: 'Shades corals and gets in the way of fish.',
        cause: (s) => `A fishing net (${s}%) is shading the corals and getting in the way of the fish.`,
      },
      bottle: {
        title: 'Plastic bottle',
        short: 'Bottle',
        description: 'Shades a coral and pollutes the water.',
        cause: (s) => `A plastic bottle (${s}%) is shading a coral and slightly polluting the water.`,
      },
      silt: {
        title: 'Silt after rain',
        short: 'Silt',
        description: 'Clouds the water and settles on corals.',
        cause: (s) => `Silt washed in by rain (${s}%) has clouded the water and is smothering the corals.`,
      },
    },
  },
};

const disturbanceLang = () => (typeof LANG == 'string' && DISTURBANCE_TEXTS[LANG] ? LANG : 'cs'),
  zT = () => DISTURBANCE_TEXTS[disturbanceLang()];

// Icons for long disturbances and the storm (classic disasters take the drawing from DRAWINGS if there is one)
const DISTURBANCE_ICONS = {
  warming:
    '<svg viewBox="0 0 32 32" fill="none"><rect x="13" y="4" width="6" height="16" rx="3" stroke="#ffd23f" stroke-width="1.8"/><circle cx="16" cy="23" r="4.5" fill="#ff6b4a"/><path d="M16 11v12" stroke="#ff6b4a" stroke-width="2.6" stroke-linecap="round"/><path d="M23 7h4M23 11h3M23 15h4" stroke="#ffd23f" stroke-width="1.5" stroke-linecap="round"/></svg>',
  grazers:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M6 17c4-4 10-5 15-3 3 1 5 3 6 4-2 2-4 3-7 4-5 1-10 0-14-5z" fill="#e6c44c"/><path d="M3 13l4 4-4 4z" fill="#c99b2e"/><path d="M5 7l22 18" stroke="#ff8a5c" stroke-width="2.2" stroke-linecap="round"/></svg>',
  predators:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M5 17c4-5 10-7 16-5 4 1 6 3 8 5-3 3-6 4-10 4-5 0-10-1-14-4z" fill="#d96846"/><path d="M12 12l4-5 3 5" fill="#b84a2a"/><path d="M5 7l22 18" stroke="#ff8a5c" stroke-width="2.2" stroke-linecap="round"/></svg>',
  nutrients:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M4 21c4-2 8 2 12 0s8 2 12 0v7H4z" fill="#4f9a62" opacity=".75"/><circle cx="9" cy="14" r="2.4" fill="#8ad87a"/><circle cx="16" cy="11" r="3" fill="#6cc768"/><circle cx="23" cy="15" r="2.2" fill="#8ad87a"/><circle cx="13" cy="18" r="1.8" fill="#a8e48c"/><circle cx="20" cy="19" r="1.6" fill="#a8e48c"/></svg>',
  storm:
    '<svg viewBox="0 0 32 32" fill="none"><path d="M8 19a5 5 0 0 1-.4-10A7 7 0 0 1 21 8a5.5 5.5 0 0 1 1 11z" fill="#9fb8c4"/><path d="M17 19l-3 6h4l-3 5" stroke="#ffd23f" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

// ---------- data of the disturbances: length in days, rise, fade-out, which quantities they affect and how they change the inputs in ecoInput()
const DISTURBANCE_KINDS = {
  warming: {
    group: 'big',
    duration: 18,
    rampUp: 1.8,
    release: 4.5,
    metrics: ['corals', 'bleaching', 'algae', 'fishes'],
    input(u, v) {
      v.warmth = e01((v.warmth || 0) + u);
    },
    instantT(power) {
      ECO.bleach = Math.max(ECO.bleach || 0, 0.22 * power);
      ecoT = 0;
      if (typeof ecoSnapshot == 'function') ECO_VIEW = ecoSnapshot();
      if (typeof submitDraw == 'function' && typeof Ld != 'undefined') submitDraw(Ld, 2.2);
      if (typeof newLight == 'function') newLight(2.2);
    },
  },
  grazers: {
    group: 'big',
    duration: 21,
    rampUp: 1.2,
    release: 4,
    metrics: ['grazers', 'algae', 'corals'],
    input(u, v) {
      v.huntGrazers = e01((v.huntGrazers || 0) + u);
    },
    instantT(power) {
      ECO.n.b = e01(ECO.n.b * (1 - 0.35 * power), 0.08, 1.6);
      ecoT = 0;
    },
  },
  predators: {
    group: 'big',
    duration: 24,
    rampUp: 1.2,
    release: 4,
    metrics: ['predators', 'prey', 'fishes'],
    input(u, v) {
      v.huntPredators = e01((v.huntPredators || 0) + u);
    },
    instantT(power) {
      for (const k of ['groupers', 'lionfishes', 'morays', 'jacks'])
        ECO.n[k] = e01(ECO.n[k] * (1 - 0.45 * power), 0.08, 1.6);
      ecoT = 0;
    },
  },
  nutrients: {
    group: 'big',
    duration: 16,
    rampUp: 1.4,
    release: 4,
    metrics: ['nutrients', 'plankton', 'algae', 'murk', 'water', 'corals'],
    input(u, v) {
      v.runoff = e01((v.runoff || 0) + u);
    },
    instantT(power) {
      ECO.z = e01(ECO.z + 0.2 * power);
      ECO.p = e01(ECO.p + 0.22 * power);
      ECO.turbidity = Math.max(ECO.turbidity, 0.38 * power);
      ecoT = 0;
      if (typeof newLight == 'function') newLight(2.2);
    },
  },
  storm: {
    group: 'events',
    duration: 4,
    rampUp: 0.35,
    release: 1.2,
    metrics: ['murk', 'water', 'nutrients', 'plankton', 'corals'],
    input(u, v) {
      v.storminess = e01(Math.max(v.storminess || 0, u));
      v.des = e01(Math.max(v.des || 0, 0.55 * u));
      v.sv = e01((v.sv ?? 0.8) * (1 - 0.35 * u), 0.12, 1);
    },
    instantT(power) {
      if (typeof STORM != 'undefined') STORM = Math.max(STORM, 0.85 * power);
      ECO.turbidity = Math.max(ECO.turbidity, 0.55 * power);
      ecoT = 0;
      if (typeof newLight == 'function') newLight(2.2);
    },
  },
  starfish: {
    group: 'events',
    duration: 10,
    rampUp: 0.6,
    release: 2,
    metrics: ['corals'],
    input(u, v) {
      v.starfish = e01((v.starfish || 0) + u);
    },
    instantT() {
      if (typeof INTRO != 'undefined') INTRO = false;
      if (typeof troubleNew == 'function') troubleNew('starfish');
    },
  },
  net: {
    group: 'events',
    duration: 10,
    rampUp: 0.6,
    release: 2,
    metrics: ['corals', 'fishes', 'prey'],
    input(u, v) {
      v.net = e01((v.net || 0) + u);
    },
    instantT() {
      if (typeof INTRO != 'undefined') INTRO = false;
      if (typeof troubleNew == 'function') troubleNew('net');
    },
  },
  bottle: {
    group: 'events',
    duration: 12,
    rampUp: 0.6,
    release: 2,
    metrics: ['corals', 'nutrients'],
    input(u, v) {
      v.bottle = e01((v.bottle || 0) + u);
    },
    instantT() {
      if (typeof INTRO != 'undefined') INTRO = false;
      if (typeof troubleNew == 'function') troubleNew('bottle');
    },
  },
  silt: {
    group: 'events',
    duration: 8,
    rampUp: 0.4,
    release: 2.5,
    metrics: ['murk', 'water', 'corals', 'hl'],
    input(u, v) {
      v.des = e01(Math.max(v.des || 0, u));
    },
    instantT(power) {
      ECO.kh = Math.max(ECO.kh, 0.75 * power);
      ECO.hl = Math.max(ECO.hl, 0.85 * power);
      ECO.oc = [];
      ecoT = 0;
      if (typeof ecoSnapshot == 'function') ECO_VIEW = ecoSnapshot();
      if (typeof newLight == 'function') newLight(3);
      if (typeof submitDraw == 'function' && typeof Ld != 'undefined') submitDraw(Ld, 2.5);
    },
  },
};

const DISTURBANCE_ORDER = Object.keys(DISTURBANCE_KINDS);
const DISTURBANCE_MAX_ACTIVE = 12,
  DISTURBANCE_MAX_LOG = 16;

// course of one disturbance at time t (in days): a smooth rise, peak and fade-out in the range 0–1
function disturbanceCourse(z) {
  const d = DISTURBANCE_KINDS[z && z.type];
  if (!d || z.t < 0 || z.t >= z.duration) return 0;
  const ramp = Math.min(d.rampUp, z.duration * 0.4),
    reverb = Math.min(d.release, z.duration * 0.5),
    upMask = ramp > 0 ? eS(0, ramp, z.t + 0.25 * ramp) : 1,
    downward = reverb > 0 ? 1 - eS(z.duration - reverb, z.duration, z.t) : 1;
  return e01(upMask * downward);
}

// ---------- the only link to the history (#55): once ecoEvent is in the repository, it marks disturbances on the timeline
function disturbanceToHistory(action, z) {
  if (typeof ecoEvent == 'function') ecoEvent('disturbance:' + z.type, action, z.type, null, Math.max(0.5, z.power));
  if (typeof timelineDrawMarkers == 'function') timelineDrawMarkers();
}

// ---------- link to ecoInput() and ecoStep()
function disturbanceToInput(basis, e) {
  const Z = e && e.disturbances;
  if (!Z || !Z.length) return basis;
  const v = { ...basis, _base: basis };
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i],
      d = DISTURBANCE_KINDS[z.type];
    if (!d) continue;
    const u = z.power * disturbanceCourse(z);
    if (u > 1e-4) d.input(u, v);
  }
  return v;
}

// baseline of the live reef for comparison (the state just before the disturbance); never changes the live ECO
let DISTURBANCE_BASELINE = null;

function disturbanceStepInput(e, v, d) {
  if (e === ECO && DISTURBANCE_BASELINE) DISTURBANCE_BASELINE.elapsed += d;
  const Z = e && e.disturbances;
  if (!Z || !Z.length) return v;
  const basis = v._base || v,
    w = disturbanceToInput(basis, e);
  for (let i = Z.length - 1; i >= 0; i--) {
    Z[i].t += d;
    if (Z[i].t >= Z[i].duration) {
      const ending = Z[i];
      Z.splice(i, 1);
      if (e === ECO) disturbanceToHistory('end', ending);
    }
  }
  return w;
}

// how much storm the Storm disturbance is adding right now (0 when it is not running → no change of the live reef)
function disturbanceStorm() {
  if (!ECO.disturbances || !ECO.disturbances.length) return 0;
  let b = 0;
  for (let i = 0; i < ECO.disturbances.length; i++) {
    const z = ECO.disturbances[i];
    if (z.type == 'storm') b = Math.max(b, z.power * disturbanceCourse(z));
  }
  return b;
}

// a gentle accent of murky green water during a bloom of plankton/nutrients and of a warm veil during warming;
// when the reef is normal and no disturbance is running, it does not change a single number
function disturbanceLight(l) {
  const Z = ECO.disturbances,
    hasDisturbance = Z && Z.length > 0;
  if (!hasDisturbance && (ECO.bleach || 0) < 0.02 && ECO.p < 0.58) return;
  let sp = 0,
    te = 0;
  if (hasDisturbance)
    for (let i = 0; i < Z.length; i++) {
      const u = Z[i].power * disturbanceCourse(Z[i]);
      if (Z[i].type == 'nutrients') sp = Math.min(1, sp + u);
      else if (Z[i].type == 'warming') te = Math.min(1, te + u);
    }
  const turbidityGreen = Math.max(sp * 0.7, Math.max(0, ECO.p - 0.55) * 1.4);
  if (turbidityGreen > 0.01) {
    l.uSig = l.uSig.map((v, i) => v * (1 + [0.85, 0.35, 1.05][i] * turbidityGreen));
    l.uHorizon = l.uHorizon.map((v, i) => v * (1 + [0.22, 0.42, -0.35][i] * turbidityGreen));
    l.uDown = l.uDown.map((v, i) => v * (1 + [0.28, 0.48, -0.3][i] * turbidityGreen));
    l.uCaustics *= 1 - 0.3 * Math.min(1, turbidityGreen);
  }
  const heat = Math.max(te * 0.5, (ECO.bleach || 0) * 0.25);
  if (heat > 0.01) {
    l.uWB = [l.uWB[0] * (1 + 0.06 * heat), l.uWB[1], l.uWB[2] * (1 - 0.05 * heat)];
  }
}

// ---------- saving and loading (old saved reefs without these fields load without a disturbance)
function disturbanceSanitizeRecord(q) {
  if (!q || typeof q != 'object' || !DISTURBANCE_KINDS[q.type]) return null;
  const d = DISTURBANCE_KINDS[q.type],
    power = e01(+q.power || 0, 0.1, 1),
    duration = e01(+q.duration || d.duration, 0.5, 90),
    t = e01(+q.t || 0, 0, duration),
    start = isFinite(+q.start) ? +q.start : 0;
  if (t >= duration) return null;
  return { type: q.type, power, t, duration, start };
}

function disturbanceSanitizeLog(q) {
  if (!q || typeof q != 'object' || !DISTURBANCE_KINDS[q.type]) return null;
  const d = DISTURBANCE_KINDS[q.type];
  return {
    type: q.type,
    power: e01(+q.power || 0, 0.1, 1),
    duration: e01(+q.duration || d.duration, 0.5, 90),
    start: isFinite(+q.start) ? +q.start : 0,
  };
}

function disturbanceLoad(o) {
  if (!o || typeof o != 'object') return { bleach: 0, disturbances: [], disturbanceLog: [] };
  const knock = Array.isArray(o.disturbances)
      ? o.disturbances.map(disturbanceSanitizeRecord).filter(Boolean).slice(-DISTURBANCE_MAX_ACTIVE)
      : [],
    disturbanceLog = Array.isArray(o.disturbanceLog)
      ? o.disturbanceLog.map(disturbanceSanitizeLog).filter(Boolean).slice(-DISTURBANCE_MAX_LOG)
      : [];
  return { bleach: e01(+o.bleach || 0), disturbances: knock, disturbanceLog };
}

function disturbanceSave(e) {
  const z = (x) => +(+x || 0).toFixed(4);
  return {
    bleach: z(e.bleach || 0),
    disturbances: (e.disturbances || []).slice(-DISTURBANCE_MAX_ACTIVE).map((q) => ({
      type: q.type,
      power: z(q.power),
      t: z(q.t),
      duration: z(q.duration),
      start: z(q.start),
    })),
    disturbanceLog: (e.disturbanceLog || []).slice(-DISTURBANCE_MAX_LOG).map((q) => ({
      type: q.type,
      power: z(q.power),
      duration: z(q.duration),
      start: z(q.start),
    })),
  };
}

// ---------- a pure addition of a disturbance to the ecosystem (used by the live reef and tests)
function disturbanceAdd(e, type, power = 0.75, startDay) {
  const d = DISTURBANCE_KINDS[type];
  if (!d) return null;
  if (!Array.isArray(e.disturbances)) e.disturbances = [];
  if (!Array.isArray(e.disturbanceLog)) e.disturbanceLog = [];
  const s = e01(+power || 0.75, 0.1, 1),
    start =
      startDay !== undefined
        ? +startDay
        : typeof ECO_HIST != 'undefined' && isFinite(ECO_HIST.t)
          ? ECO_HIST.t
          : typeof DAYS != 'undefined'
            ? DAYS
            : 0,
    z = { type, power: s, t: 0, duration: d.duration, start };
  const exist = e.disturbances.find((q) => q.type == type);
  if (exist) {
    exist.power = Math.max(exist.power, s);
    exist.t = 0;
    exist.duration = d.duration;
    exist.start = start;
  } else {
    e.disturbances.push(z);
    if (e.disturbances.length > DISTURBANCE_MAX_ACTIVE) e.disturbances.shift();
  }
  e.disturbanceLog.push({ type, power: s, duration: d.duration, start });
  if (e.disturbanceLog.length > DISTURBANCE_MAX_LOG) e.disturbanceLog.shift();
  return exist || z;
}

function disturbanceRemoved(type) {
  if (!ECO.disturbances || !ECO.disturbances.length) return;
  const i = ECO.disturbances.findIndex((q) => q.type == type);
  if (i >= 0) {
    const z = ECO.disturbances[i];
    ECO.disturbances.splice(i, 1);
    disturbanceToHistory('removed', z);
    disturbanceRefreshUi();
  }
}

// ---------- cloning and a comparison run without the disturbance (never touches the live ECO)
function disturbanceClone(e) {
  return {
    ...e,
    r: [...e.r],
    sp: e.sp.map((q) => [...q]),
    oc: [...e.oc],
    sn: [...e.sn],
    st: [...e.st],
    n: { ...e.n },
    scar: e.scar.map((q) => [...q]),
    bleach: e.bleach || 0,
    disturbances: (e.disturbances || []).map((q) => ({ ...q })),
    disturbanceLog: (e.disturbanceLog || []).map((q) => ({ ...q })),
  };
}

const disturbanceSummary = (e) => {
  const r = ecoAlgae(e),
    prey = (e.n.c + e.n.a + e.n.h + e.n.b) / 4,
    predators = (e.n.groupers + e.n.lionfishes + e.n.morays + e.n.jacks) / 4;
  return {
    corals: e.k,
    bleaching: e.bleach || 0,
    algae: r,
    plankton: e.p,
    nutrients: e.z,
    murk: Math.max(e.turbidity, e.kh || 0),
    silt: e.hl,
    fishes: e.h,
    anemone: e.a,
    grazers: e.n.b,
    prey,
    predators,
  };
};

// compares the state with and without the disturbance after a chosen number of days on separate copies
function disturbanceCompareState(state, days = 14, v, careLevel = true) {
  const baseV = {
    sv: v && isFinite(v.sv) ? v.sv : 0.8,
    storminess: v && isFinite(v.storminess) ? v.storminess : 0,
    clownfish: v && v.clownfish !== undefined ? v.clownfish : typeof DAYS != 'undefined' ? DAYS >= 6 : true,
    year: v && isFinite(v.year) ? v.year : typeof seasonal == 'function' ? seasonal() : 0,
    day: v && isFinite(v.day) ? v.day : typeof DAYS != 'undefined' ? DAYS : 60,
    live: false,
  };
  const s = disturbanceClone(state),
    without = disturbanceClone(state);
  without.disturbances = [];
  without.disturbanceLog = [];
  const series = [{ day: 0, s: disturbanceSummary(s), without: disturbanceSummary(without) }],
    stepCount = Math.max(1, Math.ceil(days)),
    step = days / stepCount;
  for (let i = 1; i <= stepCount; i++) {
    if (careLevel) {
      s.care = Math.max(s.care, 0.8);
      without.care = Math.max(without.care, 0.8);
      s.s = Math.max(s.s, 0.65);
      without.s = Math.max(without.s, 0.65);
    }
    ecoStep(s, baseV, step);
    ecoStep(without, baseV, step);
    series.push({ day: +(i * step).toFixed(2), s: disturbanceSummary(s), without: disturbanceSummary(without) });
  }
  const so = disturbanceSummary(s),
    bo = disturbanceSummary(without),
    difference = {};
  for (const k in so) difference[k] = +(so[k] - bo[k]).toFixed(4);
  return { days, s: so, without: bo, difference, series };
}

// comparison for the live reef: computes what the reef would look like without the disturbance now and forecastDays ahead
function disturbanceComparison(forecastDays = 14) {
  const baseV = {
    sv: 0.8,
    storminess: 0,
    clownfish: typeof DAYS != 'undefined' ? DAYS >= 6 : true,
    year: typeof seasonal == 'function' ? seasonal() : 0,
    day: typeof DAYS != 'undefined' ? Math.max(DAYS, (typeof ST != 'undefined' && ST.days) || 0) : 60,
    live: false,
  };
  let nowState = null;
  if (DISTURBANCE_BASELINE && DISTURBANCE_BASELINE.initial) {
    const withoutNow = disturbanceClone(DISTURBANCE_BASELINE.initial);
    withoutNow.disturbances = [];
    withoutNow.disturbanceLog = [];
    if (DISTURBANCE_BASELINE.elapsed > 1e-4) {
      const whole = Math.floor(DISTURBANCE_BASELINE.elapsed),
        zb = DISTURBANCE_BASELINE.elapsed - whole;
      for (let i = 0; i < whole; i++) {
        withoutNow.care = Math.max(withoutNow.care, 0.8);
        withoutNow.s = Math.max(withoutNow.s, 0.65);
        ecoStep(withoutNow, baseV, 1);
      }
      if (zb > 1e-4) ecoStep(withoutNow, baseV, zb);
    }
    const summaryNow = disturbanceSummary(ECO),
      bNow = disturbanceSummary(withoutNow),
      difference = {};
    for (const k in summaryNow) difference[k] = +(summaryNow[k] - bNow[k]).toFixed(4);
    nowState = { elapsed: DISTURBANCE_BASELINE.elapsed, s: summaryNow, without: bNow, difference };
  }
  const forecast = disturbanceCompareState(ECO, forecastDays, baseV, true);
  return { now: nowState, forecast, elapsed: DISTURBANCE_BASELINE ? DISTURBANCE_BASELINE.elapsed : 0 };
}

// ---------- explanation: names the disturbance as the cause of the state of the reef or of a given quantity
function disturbanceExplanation(e = ECO, metric = '') {
  const T = zT(),
    causes = [],
    active = e && Array.isArray(e.disturbances) ? e.disturbances : [],
    log = e && Array.isArray(e.disturbanceLog) ? e.disturbanceLog : [];
  for (let i = 0; i < active.length; i++) {
    const z = active[i],
      d = DISTURBANCE_KINDS[z.type],
      tx = T.kinds[z.type];
    if (!d || !tx) continue;
    if (metric && !d.metrics.includes(metric)) continue;
    const pct = Math.round(z.power * 100);
    causes.push({
      type: z.type,
      title: tx.title,
      power: z.power,
      active: true,
      remainingDays: Math.max(0, z.duration - z.t),
      description: tx.cause(pct),
    });
  }
  if (!causes.length && log.length) {
    const last = log[log.length - 1],
      d = DISTURBANCE_KINDS[last.type],
      tx = T.kinds[last.type],
      decays =
        (e.bleach || 0) > 0.06 ||
        e.k < 0.78 ||
        ecoAlgae(e) > 0.44 ||
        e.p > 0.58 ||
        e.turbidity > 0.1 ||
        e.hl > 0.08 ||
        e.n.b < 0.75 ||
        e.n.groupers < 0.75;
    if (d && tx && decays && (!metric || d.metrics.includes(metric))) {
      causes.push({
        type: last.type,
        title: tx.title,
        power: last.power,
        active: false,
        remainingDays: 0,
        description: T.causeRecovery(tx.title),
      });
    }
  }
  causes.sort((a, b) => b.power - a.power);
  return {
    causes,
    text: causes.length ? T.causeText(causes.map((p) => p.description)) : '',
  };
}

// marks of disturbances for the timeline (#55 / #57)
function disturbanceTimelineMarkers(e = ECO) {
  const T = zT(),
    log = e && Array.isArray(e.disturbanceLog) ? e.disturbanceLog : [],
    active = e && Array.isArray(e.disturbances) ? e.disturbances : [];
  return log.map((q) => ({
    type: q.type,
    title: (T.kinds[q.type] || {}).title || q.type,
    start: q.start,
    end: +(q.start + q.duration).toFixed(2),
    power: q.power,
    active: active.some((a) => a.type == q.type),
  }));
}

// ---------- starting a disturbance on the live reef and the #game check
const disturbanceNeedsConfirm = () =>
  typeof PREVIEW != 'undefined' && !PREVIEW && typeof ST != 'undefined' && !ST.disturbanceConfirmed;

function disturbanceLaunch(type, power = 0.75) {
  const d = DISTURBANCE_KINDS[type];
  if (!d) return null;
  if (!DISTURBANCE_BASELINE || !ECO.disturbances || !ECO.disturbances.length) {
    DISTURBANCE_BASELINE = { initial: disturbanceClone(ECO), elapsed: 0 };
  }
  const z = disturbanceAdd(ECO, type, power);
  if (!z) return null;
  if (d.instantT) d.instantT(z.power);
  disturbanceToHistory('start', z);
  if (typeof ecoSave == 'function') ecoSave();
  disturbanceRefreshUi();
  return z;
}

function disturbanceReset() {
  DISTURBANCE_BASELINE = null;
  if (ECO) {
    ECO.bleach = 0;
    ECO.disturbances = [];
    ECO.disturbanceLog = [];
  }
  disturbanceRefreshUi();
}

// ---------- user interface: attaches to #research-panel (#56), otherwise to the Health tab (#s_coral)
let disturbanceUi = null,
  disturbanceWaits = null,
  disturbanceCompareOpen = false,
  disturbancePower = 0.75,
  disturbanceObserver = null,
  disturbanceLastKey = '';

const DISTURBANCE_CSS = `#disturbances-box{--zp-fg:var(--foam,#eef8fa);--zp-muted:var(--mutedText,rgba(226,243,247,.78));--zp-ak:var(--yellow,#ffd23f);--zp-pl:var(--plate,rgba(214,240,247,.12));margin-top:16px;color:var(--zp-fg);font:14px/19px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
#disturbances-box *{box-sizing:border-box}#disturbances-box[hidden],#disturbances-box [hidden]{display:none!important}
#disturbances-box h3{margin:14px 0 8px;font-size:13px;line-height:18px;font-weight:500;color:var(--zp-muted)}
#disturbances-box h3:first-child{margin-top:0}
#disturbances-box button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;touch-action:manipulation;padding:0}
#disturbances-box :focus-visible,#disturbances-box .z-power input:focus-visible+span{outline:2px solid var(--zp-ak);outline-offset:2px}
#disturbances-box .z-row{display:grid;grid-template-columns:88px minmax(0,1fr);gap:10px;align-items:center;margin-bottom:10px;font-size:13px}
#disturbances-box .z-power{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));height:38px;padding:3px;border-radius:19px;background:var(--zp-pl)}
#disturbances-box .z-power label{position:relative;display:block;cursor:pointer}
#disturbances-box .z-power input{position:absolute;inset:0;opacity:0;margin:0;width:100%;height:100%;cursor:pointer}
#disturbances-box .z-power span{display:grid;place-items:center;height:32px;border-radius:16px;font-size:12.5px;transition:background-color .2s,color .2s}
#disturbances-box .z-power input:checked+span{background:var(--zp-fg);color:#07344a;font-weight:600}
#disturbances-box .z-big{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#disturbances-box .z-big button{display:grid;grid-template-columns:36px minmax(0,1fr);align-items:center;gap:8px;min-height:56px;padding:8px 10px;border-radius:16px;background:var(--zp-pl);text-align:left;transition:background-color .18s,transform .18s}
#disturbances-box .z-big button:active,#disturbances-box .z-ud button:active{transform:scale(.97)}
#disturbances-box .z-big svg{width:34px;height:34px;flex:none}
#disturbances-box .z-big b{display:block;font-size:13px;line-height:16px;font-weight:600}
#disturbances-box .z-big small{display:block;font-size:11.5px;line-height:14px;color:var(--zp-muted);margin-top:2px;text-align:left}
#disturbances-box .z-big button.is,#disturbances-box .z-ud button.is{box-shadow:inset 0 0 0 1.5px var(--zp-ak);background:rgba(255,210,63,.14)}
#disturbances-box .z-ud{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0 -4px}
#disturbances-box .z-ud button{display:grid;justify-items:center;align-content:center;gap:4px;height:68px;border-radius:14px;font-size:12px;line-height:15px;transition:background-color .18s,transform .18s}
#disturbances-box .z-ud svg{width:30px;height:30px}
#disturbances-box .z-question{margin-top:10px;padding:12px;border-radius:16px;background:rgba(255,154,98,.16);box-shadow:inset 0 0 0 1px rgba(255,180,120,.45)}
#disturbances-box .z-question p{margin:0 0 10px;font-size:13px;line-height:18px}
#disturbances-box .z-action{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
#disturbances-box .z-button{height:38px;border-radius:19px;background:var(--zp-pl);font-size:13px;font-weight:600;padding:0 12px}
#disturbances-box .z-button.primary{background:var(--zp-ak);color:#07344a}
#disturbances-box .z-state{margin-top:12px;padding:10px 12px;border-radius:16px;background:var(--zp-pl);display:grid;gap:8px}
#disturbances-box .z-chips{display:flex;flex-wrap:wrap;gap:6px}
#disturbances-box .z-chip{display:inline-flex;align-items:center;gap:6px;padding:3px 9px;border-radius:999px;font-size:12px;background:rgba(255,210,63,.18);color:var(--zp-fg)}
#disturbances-box .z-explain{margin:0;font-size:13px;line-height:18px;color:var(--zp-fg)}
#disturbances-box .z-timeline{display:flex;flex-wrap:wrap;gap:6px;font-size:11.5px;color:var(--zp-muted)}
#disturbances-box .z-timeline span{padding:2px 7px;border-radius:8px;background:rgba(214,240,247,.08)}
#disturbances-box .z-comparison{margin-top:8px;display:grid;gap:8px}
#disturbances-box .z-comparison h4{margin:0;font-size:12.5px;font-weight:600;color:var(--zp-muted)}
#disturbances-box .z-graph{width:100%;height:78px;border-radius:12px;background:rgba(3,18,28,.35);display:block}
#disturbances-box .z-leg{display:flex;gap:14px;font-size:11.5px;color:var(--zp-muted)}
#disturbances-box .z-leg i{display:inline-block;width:16px;height:0;vertical-align:middle;margin-right:5px;border-top:2px solid var(--zp-ak)}
#disturbances-box .z-leg i.without{border-top:2px dashed #8fe0d2}
#disturbances-box .z-tab{display:grid;gap:6px;font-size:12px}
#disturbances-box .z-r{display:grid;grid-template-columns:76px minmax(0,1fr) 64px;align-items:center;gap:8px}
#disturbances-box .z-bar{position:relative;height:8px;border-radius:4px;background:rgba(214,240,247,.14);overflow:hidden}
#disturbances-box .z-bar b{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#ff9a62;opacity:.9}
#disturbances-box .z-bar s{position:absolute;top:0;bottom:0;width:2px;background:#8fe0d2;text-decoration:none}
#disturbances-box .z-number{text-align:right;font-variant-numeric:tabular-nums;color:var(--zp-muted)}
@media(hover:hover){#disturbances-box .z-big button:hover,#disturbances-box .z-ud button:hover,#disturbances-box .z-button:hover{background:rgba(214,240,247,.2)}#disturbances-box .z-button.primary:hover{background:#ffe06e}}
@media(max-width:359px){#disturbances-box .z-big{grid-template-columns:1fr}#disturbances-box .z-row{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){#disturbances-box *{transition-duration:.01s!important}}`;

function disturbanceIcon(k) {
  if (DISTURBANCE_ICONS[k]) return DISTURBANCE_ICONS[k].replace('<svg ', '<svg aria-hidden="true" ');
  if (typeof DRAWINGS != 'undefined' && DRAWINGS[k]) return DRAWINGS[k].replace('<svg ', '<svg aria-hidden="true" ');
  return '';
}

function disturbanceDrawGraph(series) {
  if (!series || series.length < 2) return '';
  const W = 280,
    H_ = 74,
    px = (i) => 8 + (i / (series.length - 1)) * (W - 16),
    py = (v) => H_ - 8 - e01(v) * (H_ - 16),
    filePath = (f) => series.map((q, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)} ${py(f(q)).toFixed(1)}`).join('');
  return `<svg class="z-graph" viewBox="0 0 ${W} ${H_}" role="img" aria-label="${zT().compareTitle}">
<path d="${filePath((q) => q.without.corals)}" fill="none" stroke="#8fe0d2" stroke-width="1.8" stroke-dasharray="4 3"/>
<path d="${filePath((q) => q.s.corals)}" fill="none" stroke="#ffd23f" stroke-width="2.2"/>
<path d="${filePath((q) => q.without.algae)}" fill="none" stroke="#8fe0d2" stroke-width="1.3" stroke-dasharray="3 3" opacity=".55"/>
<path d="${filePath((q) => q.s.algae)}" fill="none" stroke="#ff9a62" stroke-width="1.6" opacity=".85"/>
</svg>`;
}

function disturbanceBuildUi() {
  const T = zT(),
    box = document.createElement('section');
  box.id = 'disturbances-box';
  box.setAttribute('aria-label', T.heading);
  const big = DISTURBANCE_ORDER.filter((k) => DISTURBANCE_KINDS[k].group == 'big'),
    ud = DISTURBANCE_ORDER.filter((k) => DISTURBANCE_KINDS[k].group == 'events');
  box.innerHTML = `<h3>${T.heading}</h3>
<div class="z-row"><span>${T.power}</span><div class="z-power" role="radiogroup" aria-label="${T.power}">${[
    [0.4, T.weak],
    [0.75, T.medium],
    [1, T.strong],
  ]
    .map(
      ([h, n]) =>
        `<label><input type="radio" name="disturbances_power" value="${h}"${h == disturbancePower ? ' checked' : ''}><span>${n}</span></label>`,
    )
    .join('')}</div></div>
<div class="z-big">${big
    .map(
      (k) =>
        `<button type="button" data-disturbances="${k}" aria-label="${T.kinds[k].title}: ${T.kinds[k].description}">${disturbanceIcon(k)}<span><b>${T.kinds[k].short}</b><small>${T.kinds[k].description}</small></span></button>`,
    )
    .join('')}</div>
<h3>${T.eventsTitle}</h3>
<div class="z-ud">${ud
    .map(
      (k) =>
        `<button type="button" data-disturbances="${k}" aria-label="${T.kinds[k].title}: ${T.kinds[k].description}">${disturbanceIcon(k)}<span>${T.kinds[k].short}</span></button>`,
    )
    .join('')}</div>
<div id="disturbances_question" class="z-question" role="alertdialog" aria-label="${T.heading}" hidden><p>${T.gameWarning}</p><div class="z-action"><button type="button" id="disturbances_yes" class="z-button primary">${T.gameConfirm}</button><button type="button" id="disturbances_no" class="z-button">${T.gameCancel}</button></div></div>
<div id="disturbances_state" class="z-state" hidden><div id="disturbances_chips" class="z-chips"></div><p id="disturbances_explain" class="z-explain" aria-live="polite"></p><div id="disturbances_timeline" class="z-timeline" aria-label="${T.timelineTitle}"></div><button type="button" id="disturbances_comparison_btn" class="z-button" aria-expanded="false" aria-controls="disturbances_comparison">${T.compareOpen}</button><div id="disturbances_comparison" class="z-comparison" hidden></div></div>`;

  for (const inp of box.querySelectorAll('input[name=disturbances_power]')) {
    inp.onchange = () => {
      disturbancePower = +inp.value;
    };
  }
  let lastButton = null;
  const runOrAsk = (type, tl) => {
    if (disturbanceNeedsConfirm()) {
      disturbanceWaits = { type, power: disturbancePower };
      lastButton = tl;
      const d = box.querySelector('#disturbances_question');
      d.hidden = false;
      if (d.scrollIntoView) d.scrollIntoView({ block: 'nearest' });
      box.querySelector('#disturbances_yes').focus();
      return;
    }
    disturbanceLaunch(type, disturbancePower);
  };
  for (const b of box.querySelectorAll('button[data-disturbances]')) {
    b.onclick = () => runOrAsk(b.dataset.disturbances, b);
  }
  box.querySelector('#disturbances_yes').onclick = () => {
    const c = disturbanceWaits;
    disturbanceWaits = null;
    box.querySelector('#disturbances_question').hidden = true;
    if (typeof ST != 'undefined') {
      ST.disturbanceConfirmed = true;
      if (typeof saveState == 'function') saveState();
    }
    if (c) disturbanceLaunch(c.type, c.power);
  };
  const cancelQuestion = () => {
    disturbanceWaits = null;
    box.querySelector('#disturbances_question').hidden = true;
    if (lastButton) lastButton.focus();
  };
  box.querySelector('#disturbances_no').onclick = cancelQuestion;
  box.querySelector('#disturbances_question').addEventListener('keydown', (e) => {
    if (e.key == 'Escape') {
      e.stopPropagation();
      cancelQuestion();
    }
  });
  box.querySelector('#disturbances_comparison_btn').onclick = () => {
    disturbanceCompareOpen = !disturbanceCompareOpen;
    disturbanceRefreshUi();
    if (disturbanceCompareOpen) {
      const s = box.querySelector('#disturbances_comparison');
      if (s && s.scrollIntoView) s.scrollIntoView({ block: 'nearest' });
    }
  };
  return box;
}

function disturbanceRefreshUi() {
  if (!disturbanceUi || !disturbanceUi.isConnected) return;
  const T = zT(),
    active = ECO.disturbances || [],
    log = ECO.disturbanceLog || [],
    key =
      active.map((z) => `${z.type}:${z.power.toFixed(2)}:${Math.ceil(z.duration - z.t)}`).join(',') +
      '|' +
      log.length +
      '|' +
      (disturbanceCompareOpen
        ? '1:' + (DISTURBANCE_BASELINE ? DISTURBANCE_BASELINE.elapsed.toFixed(1) : '0') + ':' + ECO.k.toFixed(2)
        : '0');
  if (key == disturbanceLastKey) return;
  disturbanceLastKey = key;
  for (const b of disturbanceUi.querySelectorAll('button[data-disturbances]')) {
    const is = active.some((z) => z.type == b.dataset.disturbances);
    b.classList.toggle('is', is);
    b.setAttribute('aria-pressed', is ? 'true' : 'false');
  }
  const state = disturbanceUi.querySelector('#disturbances_state');
  if (!active.length && !log.length) {
    state.hidden = true;
    return;
  }
  state.hidden = false;
  const chips = disturbanceUi.querySelector('#disturbances_chips');
  chips.innerHTML = active.length
    ? active
        .map((z) => {
          const tx = T.kinds[z.type] || { short: z.type };
          return `<span class="z-chip">${tx.short} ${Math.round(z.power * 100)} % · ${T.remaining(Math.ceil(z.duration - z.t))}</span>`;
        })
        .join('')
    : `<span class="z-chip">${T.recovery}</span>`;
  const explanation = disturbanceExplanation(ECO);
  disturbanceUi.querySelector('#disturbances_explain').textContent = explanation.text;
  const zn = disturbanceTimelineMarkers(ECO).slice(-5);
  disturbanceUi.querySelector('#disturbances_timeline').innerHTML = zn
    .map((q) => `<span>${T.timelineDay(q.start)}: ${q.title} (${Math.round(q.power * 100)} %)</span>`)
    .join('');
  const btn = disturbanceUi.querySelector('#disturbances_comparison_btn'),
    comparison = disturbanceUi.querySelector('#disturbances_comparison');
  btn.textContent = disturbanceCompareOpen ? T.compareClose : T.compareOpen;
  btn.setAttribute('aria-expanded', disturbanceCompareOpen ? 'true' : 'false');
  comparison.hidden = !disturbanceCompareOpen;
  if (!disturbanceCompareOpen) return;
  const sr = disturbanceComparison(14),
    pickPoints = sr.now && sr.now.elapsed >= 0.5 ? sr.now : sr.forecast,
    title = sr.now && sr.now.elapsed >= 0.5 ? T.compareNow(sr.now.elapsed) : T.compareOutlook(sr.forecast.days),
    rows = [
      ['corals', 1],
      ['bleaching', 1],
      ['algae', 1],
      ['plankton', 1],
      ['murk', 1],
      ['grazers', 1.6],
      ['predators', 1.6],
      ['prey', 1.6],
    ];
  comparison.innerHTML = `<h4>${title}</h4>${disturbanceDrawGraph(sr.forecast.series)}<div class="z-leg"><span><i></i>${T.legendWith}</span><span><i class="without"></i>${T.legendWithout}</span></div><div class="z-tab">${rows
    .map(([k, max]) => {
      const a = pickPoints.s[k],
        b = pickPoints.without[k],
        pa = Math.round(e01(a / max) * 100),
        pb = Math.round(e01(b / max) * 100),
        layout = Math.round((a - b) * 100);
      return `<div class="z-r"><span>${T.metrics[k]}</span><span class="z-bar"><b style="width:${pa}%"></b><s style="left:${pb}%"></s></span><span class="z-number">${layout > 0 ? '+' : ''}${layout} %</span></div>`;
    })
    .join('')}</div>`;
}

// Attaches the disturbance controls to #research-panel (#56); when it is missing, adds them to the end of the Health tab (#s_coral).
// When #research-panel shows up later, the controls move into it by themselves.
function disturbanceAttachUi() {
  if (typeof document == 'undefined' || !document.body) return;
  if (!document.getElementById('disturbances-css')) {
    const st = document.createElement('style');
    st.id = 'disturbances-css';
    st.textContent = DISTURBANCE_CSS;
    document.head.append(st);
  }
  if (!disturbanceUi) disturbanceUi = disturbanceBuildUi();
  const target = document.getElementById('research-panel') || document.getElementById('s_coral');
  if (target && disturbanceUi.parentElement !== target) target.append(disturbanceUi);
  disturbanceRefreshUi();
  if (!disturbanceObserver && typeof MutationObserver != 'undefined' && !document.getElementById('research-panel')) {
    disturbanceObserver = new MutationObserver(() => {
      const vp = document.getElementById('research-panel');
      if (vp && disturbanceUi && disturbanceUi.parentElement !== vp) {
        vp.append(disturbanceUi);
        disturbanceRefreshUi();
        disturbanceObserver.disconnect();
        disturbanceObserver = null;
      }
    });
    disturbanceObserver.observe(document.body, { childList: true, subtree: true });
  }
}

// optional address for tests/demos: #...&disturbance=warming&power=1
if (typeof H != 'undefined' && H.has('disturbance')) {
  const type = H.get('disturbance'),
    s = H.has('power') ? +H.get('power') : 0.85;
  if (DISTURBANCE_KINDS[type]) {
    setTimeout(() => {
      disturbanceLaunch(type, s);
      if (H.has('disturbanceDays')) {
        const dn = Math.min(30, Math.max(0, +H.get('disturbanceDays') || 0));
        for (let i = 0; i < dn; i++)
          ecoStep(ECO, { sv: 0.8, storminess: 0, clownfish: DAYS >= 6, year: seasonal() }, 1);
        ecoT = 0;
        ECO_VIEW = ecoSnapshot();
        if (typeof submitDraw == 'function' && typeof Ld != 'undefined') submitDraw(Ld, 0.5);
        if (typeof newLight == 'function') newLight(0.5);
        disturbanceRefreshUi();
      }
    }, 0);
  }
}
