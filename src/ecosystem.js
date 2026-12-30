// ---------- ecosystem: light, weather, nutrients, plankton, algae, corals, anemone and fish hold each other
// Everything moves towards a balance and has a floor, so the reef can weaken, but nothing in it dies out and it always comes back.
// abundance of species, 1 = the usual state: c chromis, a anthias, h deep school, b grazers; grouper, lionfish, moray, jack
const POP0 = { c: 1, a: 1, h: 1, b: 1, groupers: 1, lionfishes: 1, morays: 1, jacks: 1 };
// who hunts whom and from which day it lives on the reef
const DIET = {
  groupers: { from: 20, c: 0.25, a: 1, h: 0, b: 0.15 },
  lionfishes: { from: 16, c: 0.5, a: 0.6, h: 0.35, b: 0.1 },
  morays: { from: 26, c: 0.4, a: 0.4, h: 0.35, b: 0.5 },
  jacks: { from: 34, c: 1, a: 0.3, h: 0.2, b: 0.6 },
};
const PREY = ['c', 'a', 'h', 'b'],
  HUNT_SUM = Object.fromEntries(PREY.map((k) => [k, Object.values(DIET).reduce((s, d) => s + d[k], 0)])),
  LIVE = 240; // with the reef open, birth and ageing of fish run faster: a minute for four hours
const ECO0 = () => ({
  z: 0.48,
  p: 0.4,
  r: Array(12).fill(0.32),
  k: 0.9,
  s: 0.73,
  a: 0.96,
  h: 1,
  turbidity: 0,
  sp: [],
  neglect: 0,
  care: 1,
  kh: 0,
  hl: 0,
  oc: [],
  sn: [],
  st: [],
  n: { ...POP0 },
  scar: [],
  bleach: 0,
  loss: 0,
  disturbances: [],
  disturbanceLog: [],
});
// The history uses days of the reef, not processor time. In the recent part it stores four samples a day,
// in the older part one a day; both rings have fixed limits: 900 samples of at most 130 characters and 160 events
// of at most 140 characters, together under 140 kB. The length therefore does not have to be measured by converting the whole history to text.
const ECO_HIST_SAMPLES = 900,
  ECO_HIST_EVENTS = 160,
  ECO_HIST_COMMON_MAX = 60, // this many of them may be taken by grazing, bites and cleaning
  ECO_HIST_COMMON = 0.4,
  ECO_HIST = { t: 0, v: [], u: [] },
  ecoValue = (e) =>
    [
      e.z,
      e.p,
      e.k,
      e.a,
      e.h,
      e.turbidity,
      e.neglect,
      e.r.reduce((a, b) => a + b, 0) / e.r.length,
      ...Object.keys(POP0).map((q) => e.n[q] || 0),
    ].map((x) => +x.toFixed(3));
function ecoHistorySample(force = false) {
  if (!force && ECO_HIST.t - (ECO_HIST.v.at(-1)?.[0] ?? -Infinity) < 0.25 - 1e-6) return;
  ECO_HIST.v.push([+ECO_HIST.t.toFixed(3), ...ecoValue(ECO)]);
  const boundary = ECO_HIST.t - 14;
  ECO_HIST.v = ECO_HIST.v.filter((q) => q[0] >= boundary || q[0] - Math.floor(q[0]) < 0.26);
  while (ECO_HIST.v.length > ECO_HIST_SAMPLES) ECO_HIST.v.shift();
}
// Common things (grazing, a bite, cleaning) are written once a day for the same animal and have only their share of the space in the diary,
// otherwise they would soon push out a hunt, a visit of the turtle or a new coral.
function ecoEvent(type, who = '', whom = '', p = null, interest = 0.5) {
  // what happens in the film or while browsing another day does not belong in the diary of the living reef
  if (
    (typeof timelineBrowsing == 'function' && timelineBrowsing()) ||
    (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)
  )
    return;
  const point = Array.isArray(p) ? p.slice(0, 3).map((x) => +(+x).toFixed(1)) : null;
  const name = (x) => (typeof creatureRef == 'function' ? creatureRef(x) : String(x?.cardName || x?.n || x || ''));
  const U = ECO_HIST.u,
    z = [
      +ECO_HIST.t.toFixed(3),
      String(type).slice(0, 24),
      String(name(who)).slice(0, 24),
      String(name(whom)).slice(0, 24),
      point,
      +e01(+interest || 0),
    ],
    isCommon = (u) => u[5] < ECO_HIST_COMMON;
  if (isCommon(z)) {
    const day = Math.floor(z[0]);
    let howMany = 0;
    for (let i = U.length - 1; i >= 0; i--) {
      if (!isCommon(U[i])) continue;
      if (Math.floor(U[i][0]) == day && U[i][1] == z[1] && U[i][2] == z[2] && U[i][3] == z[3]) {
        U.splice(i, 1);
        break;
      }
      howMany++;
    }
    if (howMany >= ECO_HIST_COMMON_MAX) U.splice(U.findIndex(isCommon), 1);
  }
  U.push(z);
  if (U.length > ECO_HIST_EVENTS) {
    const i = U.findIndex(isCommon);
    U.splice(Math.max(0, i), 1);
  }
}
function ecoHistory(from = -Infinity, until = Infinity, creature) {
  const j = (x) => (x == null ? '' : String(x?.n || x)),
    t = j(creature);
  const samples = ECO_HIST.v.filter((q) => q[0] >= from && q[0] <= until);
  const species = { grouper: 'groupers', lionfish: 'lionfishes', moray: 'morays', jack: 'jacks' }[t] || t,
    index = ['c', 'a', 'h', 'b', 'groupers', 'lionfishes', 'morays', 'jacks'].indexOf(species);
  return {
    events: ECO_HIST.u.filter(
      (q) => q[0] >= from && q[0] <= until && (!t || q[2] == t || q[3] == t || q[2] == species || q[3] == species),
    ),
    samples,
    species: index < 0 ? null : { name: t, samples: samples.map((q) => [q[0], q[9 + index]]) },
  };
}
// The contributions are terms of the real equations in ecoStep/populationStep; the sign shows the direction of the change.
// The inputs of disturbances (#60) are computed the same way as in ecoStep, so the target and trend match the simulation.
function ecoCauses(e, v = {}) {
  const basis = v && v._base ? v._base : v || {};
  let w = {
    sv: 0.8,
    storminess: 0,
    clownfish: true,
    year: 0,
    day: typeof DAYS != 'undefined' ? DAYS : 60,
    live: false,
    ...basis,
  };
  if (typeof disturbanceToInput == 'function' && e && Array.isArray(e.disturbances) && e.disturbances.length)
    w = disturbanceToInput(w, e);
  const te = e01(w.warmth || 0),
    lb = e01(w.huntGrazers || 0),
    sp = e01(w.runoff || 0),
    hv = e01(w.starfish || 0),
    si = e01(w.net || 0),
    la = e01(w.bottle || 0),
    R = ecoAlgae(e),
    neglect = e.neglect,
    RO = w.year || 0,
    turbidityTarget = sp > 0 ? e01(Math.max(w.storminess || 0, 0.62 * sp)) : e01(w.storminess || 0),
    planktonTarget = e01(
      (0.08 + 0.95 * e.z * (0.4 + 0.6 * w.sv) + 0.22 * w.storminess + 0.28 * sp - 0.04 * e.h * (e.n.c + e.n.a)) *
        (1 + 0.15 * RO) +
        0.35 * neglect,
    ),
    coralBase = 0.25 * (1 - 0.5 * neglect),
    coralFactors = {
      light: 0.3 + 0.7 * w.sv,
      algae: 1 - 0.85 * eS(0.45, 0.82, R),
      murk: 1 - 0.45 * e.turbidity,
      fishes: 0.62 + 0.38 * e.h,
      neglectLevel: 1 - 0.6 * neglect,
      silt: 1 - 0.4 * e.hl * (1 - e.oc.reduce((a, b) => a + (b || 0), 0) / 50),
      plankton: 1 - 0.22 * eS(0.6, 0.95, e.p),
      scars: 1 - 0.018 * e.scar.reduce((a, q) => a + q[9], 0),
      warmth: 1 - 0.72 * te,
      bleaching: 1 - 0.25 * (e.bleach || 0),
      starfish: 1 - 0.35 * hv,
      net: 1 - 0.26 * si,
      bottle: 1 - 0.18 * la,
    },
    coralGrowth = Object.values(coralFactors).reduce((a, b) => a * b, 1),
    coralTarget = coralBase + 0.75 * coralGrowth;
  const up = (x) => (1.36 * x * x) / (0.36 + x * x),
    ko = e01(e.k / 0.9, 0.2),
    pl = e01(0.55 + (0.45 * e.p) / 0.4, 0.5, 1.2),
    capacity = {
      c: 1.35 * pl * (0.4 + 0.6 * ko) * (1 - 0.6 * neglect),
      a: 1.35 * pl * (0.4 + 0.6 * ko) * (1 - 0.6 * neglect),
      h: 1.35 * pl * (1 - 0.6 * neglect),
      b: 1.35 * e01(0.6 + (0.4 * R) / 0.3, 0.6, 1.2) * (0.6 + 0.4 * ko) * (1 - 0.6 * neglect),
    };
  const kinds = {};
  for (const q of PREY) {
    const P =
        Object.entries(DIET)
          .filter(([, x]) => (w.day ?? Math.max(DAYS, ST.days)) >= x.from)
          .reduce((a, [j, x]) => a + x[q] * e.n[j], 0) / HUNT_SUM[q],
      vz = 1 - e.n[q] / capacity[q];
    kinds[q] = {
      growth: 0.12 * e.n[q] * vz + 0.01 * Math.max(0, vz),
      hunt: -0.0337 * P * up(e.n[q]) * (1.5 - 0.5 * ko) * (w.live && q != 'h' ? 0.35 : 1),
    };
    if (si > 0) kinds[q].net = -0.06 * si * e.n[q];
    if (w.huntPredators > 0) kinds[q].huntPredators = withoutPredators(e01(w.huntPredators), e.n[q]);
  }
  for (const [j, x] of Object.entries(DIET)) {
    const ww = PREY.reduce((a, q) => a + x[q], 0),
      f = (PREY.reduce((a, q) => a + x[q] * up(e.n[q]), 0) / ww) * (0.5 + 0.5 * ko) * (1 - 0.7 * neglect);
    kinds[j] = {
      dietOf: 0.05 * e.n[j] * f,
      balance: -0.05 * e.n[j] * e.n[j],
      natural_growth: 0.004 * (1 - e.n[j]) * (1 - neglect),
    };
    if (e01(w.huntPredators || 0) > 0) kinds[j].huntPredators = -0.55 * e01(w.huntPredators || 0) * e.n[j];
  }
  if (lb > 0) kinds.b.huntGrazers = -0.65 * lb * e.n.b;
  const algaeGrowth =
    e.r.reduce(
      (a, x, i) =>
        a +
        0.5 *
          (1 - 0.035 * i) *
          (0.5 + 0.5 * w.sv) *
          (0.35 + 1.1 * e.z) *
          (1 - 0.4 * e.turbidity) *
          (1 + 0.18 * RO) *
          (1 + 1.2 * neglect) *
          (1 + 0.55 * te + 0.45 * sp) *
          x *
          (1 - x),
      0,
    ) / e.r.length;
  const algaeGrazing =
    -e.r.reduce((a, x) => a + x * 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb), 0) / e.r.length;
  const gAverage =
    0.5 *
    0.8075 *
    (0.5 + 0.5 * w.sv) *
    (0.35 + 1.1 * e.z) *
    (1 - 0.4 * e.turbidity) *
    (1 + 0.18 * RO) *
    (1 + 1.2 * neglect) *
    (1 + 0.55 * te + 0.45 * sp);
  const sAverage = 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb);
  const satietyTarget = 0.1 + 0.18 * R + 0.08 * e.p,
    hTarget = (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, neglect)) * (1 - 0.18 * si),
    aTarget = 0.3 + 0.7 * (w.clownfish ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k),
    neglectGrowth = e.care < 0.06 ? 1 / 30 : e.care > 0.2 ? -1 / 6 : 0,
    refill = 0.07 + 0.03 * e.s + 0.24 * w.storminess + 0.52 * sp + 0.06 * la,
    outflow = 0.12 + 0.25 * R,
    kh = e.kh || 0,
    des = e01(w.des || 0);
  return {
    nutrients: {
      refill,
      consumption: -e.z * outflow,
      outflow,
      target: e01(refill / Math.max(1e-6, outflow)),
      change: refill - e.z * outflow,
    },
    plankton: {
      nutrients: 0.95 * e.z * (0.4 + 0.6 * w.sv) * (1 + 0.15 * RO),
      storm: 0.22 * w.storminess,
      fishes: -0.04 * e.h * (e.n.c + e.n.a) * (1 + 0.15 * RO),
      neglectLevel: 0.35 * neglect,
      runoff: 0.28 * sp,
      target: planktonTarget,
      change: 0.6 * (planktonTarget - e.p),
    },
    algae: {
      growth: algaeGrowth,
      nibbling: algaeGrazing,
      target: e01(gAverage > 1e-4 ? 1 - sAverage / gAverage : 0.06, 0.06, 0.97),
      change: algaeGrowth + algaeGrazing,
    },
    corals: {
      target: coralTarget,
      change: (coralTarget - e.k) * (coralTarget > e.k ? 0.24 : 0.13),
      basis: coralBase,
      ...Object.fromEntries(
        Object.entries(coralFactors).map(([q, x]) => [q, x ? (0.75 * (x - 1) * coralGrowth) / x : 0]),
      ),
    },
    satiety: {
      algae_field: 0.18 * R,
      plankton: 0.08 * e.p,
      target: satietyTarget,
      change: 0.22 * (satietyTarget - e.s),
    },
    fishes: {
      corals: 0.35 * e.k,
      satiety: 0.65 * e.s,
      barrenness: -eS(0.3, 0.9, neglect),
      net: -0.18 * si,
      target: hTarget,
      change: (hTarget - e.h) * (hTarget > e.h ? 0.55 : 0.2),
    },
    anemone: {
      clownfish: w.clownfish ? 0.4 + 0.6 * e.h : 0.35,
      corals: 0.45 + 0.55 * e.k,
      target: aTarget,
      change: 0.35 * (aTarget - e.a),
    },
    murk: {
      thunderstorm: w.storminess,
      runoff: sp,
      target: turbidityTarget,
      change: (turbidityTarget - e.turbidity) * (turbidityTarget > e.turbidity ? 2.5 : 1.1),
    },
    silt: {
      kh,
      des,
      target: kh > 0.02 ? e01((0.9 * kh) / (0.9 * kh + 0.1)) : 0,
      change: 0.9 * kh * (1 - e.hl) - 0.1 * e.hl,
    },
    neglectLevel: {
      careLevel: neglectGrowth,
      target: e.care < 0.06 ? 1 : e.care > 0.2 ? 0 : e.neglect,
      change: neglectGrowth,
    },
    kinds,
  };
}
// scars after breaking: [coral, centre of the break 3×, direction 3×, radius, height, freshness 1–0] in the coordinates of the coral
// loss missed days of coral growth, then the neglect level, how recently somebody took care, silt in the water, silt on the reef; for every coral how cleaned it is, how much a starfish has eaten, how much rubbish shades it
const ECO_PER_CORAL = ['oc', 'sn', 'st'],
  seasonal = () => Math.cos(((NOW().getMonth() + NOW().getDate() / 30 - 7.5) / 12) * 2 * Math.PI); // 1 the height of summer, -1 winter
let ECO = ECO0(),
  ecoSpeed = 1;
const e01 = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)),
  eS = (a, b, x) => {
    x = e01((x - a) / (b - a));
    return x * x * (3 - 2 * x);
  },
  ecoAlgae = (e) => e.r.reduce((a, b) => a + b, 0) / e.r.length;
// Prey grows to the carrying capacity and a little of it always arrives as larvae from open water. Predators take mostly abundant species: rare prey
// hides between corals, so it does not die out. Predators increase when they have something to eat and keep each other in check. Without predators the schools would overgrow by a third.
// when somebody fishes out the predators, even the young that would otherwise fall before anybody sees them grow up: the prey exceeds the usual state
const withoutPredators = (hunt, n) => 0.2 * hunt * n * (1 - n / 1.6);
function populationStep(e, d, day, live, v) {
  const n = e.n,
    R = ecoAlgae(e),
    ko = e01(e.k / 0.9, 0.2),
    up = (x) => (1.36 * x * x) / (0.36 + x * x),
    neglect = 1 - 0.6 * e.neglect,
    pl = e01(0.55 + (0.45 * e.p) / 0.4, 0.5, 1.2),
    carrying = {
      c: 1.35 * pl * (0.4 + 0.6 * ko) * neglect,
      a: 1.35 * pl * (0.4 + 0.6 * ko) * neglect,
      h: 1.35 * pl * neglect,
      b: 1.35 * e01(0.6 + (0.4 * R) / 0.3, 0.6, 1.2) * (0.6 + 0.4 * ko) * neglect,
    },
    is = Object.entries(DIET).filter(([, x]) => day >= x.from),
    s = {};
  for (const k of PREY) {
    const P = is.reduce((a, [j, x]) => a + x[k] * n[j], 0) / HUNT_SUM[k],
      m = live && k != 'h' ? 0.35 : 1, // on an open reef most hunts can really be seen and are subtracted fish by fish
      vz = 1 - n[k] / carrying[k];
    s[k] = 0.12 * n[k] * vz + 0.01 * Math.max(0, vz) - 0.0337 * P * up(n[k]) * (1.5 - 0.5 * ko) * m;
  }
  for (const [j, x] of Object.entries(DIET)) {
    const w = PREY.reduce((a, k) => a + x[k], 0),
      f = (PREY.reduce((a, k) => a + x[k] * up(n[k]), 0) / w) * (0.5 + 0.5 * ko) * (1 - 0.7 * e.neglect);
    s[j] = 0.05 * n[j] * (f - n[j]) + 0.004 * (1 - n[j]) * (1 - e.neglect);
  }
  if (v) {
    if (v.huntGrazers > 0) s.b -= 0.65 * v.huntGrazers * n.b;
    if (v.huntPredators > 0) {
      for (const j in DIET) s[j] -= 0.55 * v.huntPredators * n[j];
      for (const k of PREY) s[k] += withoutPredators(v.huntPredators, n[k]);
    }
    if (v.net > 0) for (const k of PREY) s[k] -= 0.06 * v.net * n[k];
  }
  for (const k in s) n[k] = e01(n[k] + d * s[k], 0.08, 1.6);
}
// nutrients, plankton, algae per nineteen centimetres of height, corals, satiety of fish, anemone, how many fish stay here, turbidity. Time in days, v={light, storm, clownfish}
function ecoStep(e, v, days) {
  for (let t = days; t > 1e-9;) {
    const d = Math.min(t, 0.05);
    t -= d;
    const w = typeof disturbanceStepInput == 'function' ? disturbanceStepInput(e, v, d) : v,
      R = ecoAlgae(e),
      k = (c, x, r) => c + (x - c) * (1 - Math.exp(-r * d));
    {
      const de = w.des || 0;
      e.kh = k(e.kh, de, de > e.kh ? 3 : 1.4);
      e.hl = e01(e.hl + d * (0.9 * e.kh * (1 - e.hl) - 0.1 * e.hl));
      if (e.hl < 0.03 && !e.kh) e.oc = [];
      else for (const i in e.oc) e.oc[i] = e01(e.oc[i] - d * 1.2 * e.kh);
      for (const i in e.sn) e.sn[i] = e01(e.sn[i] - d * 0.07 * e.k);
      for (const i in e.st) e.st[i] = e01(e.st[i] + d * (i == w.shadowAt ? 0.09 : -0.25));
    }
    // a living polyp overgrows a wound in a few weeks, a weak coral more slowly; when algae are everywhere, they settle in it and healing stops
    for (const q of e.scar) q[9] -= d * 0.05 * e.k * (1 - 0.95 * eS(0.42, 0.75, R));
    e.scar = e.scar.filter((q) => q[9] > 0.02);
    e.care = k(e.care, 0, 0.3);
    e.neglect = e01(e.neglect + d * (e.care < 0.06 ? 1 / 30 : e.care > 0.2 ? -1 / 6 : 0));
    populationStep(e, w.live ? d * LIVE : d, w.day ?? Math.max(DAYS, ST.days), w.live, w);
    const RO = w.year || 0,
      neglect = e.neglect,
      te = e01(w.warmth || 0),
      lb = e01(w.huntGrazers || 0),
      sp = e01(w.runoff || 0),
      hv = e01(w.starfish || 0),
      si = e01(w.net || 0),
      la = e01(w.bottle || 0);
    if (te > 0 || e.bleach > 0) {
      e.bleach = k(e.bleach || 0, e01(te * 1.15), te > (e.bleach || 0) ? 0.55 : 0.1 * (0.35 + 0.65 * e.k));
      if (e.bleach < 0.002 && !te) e.bleach = 0;
    }
    const turbidityTarget = sp > 0 ? e01(Math.max(w.storminess || 0, 0.62 * sp)) : w.storminess;
    e.turbidity = k(e.turbidity, turbidityTarget, turbidityTarget > e.turbidity ? 2.5 : 1.1);
    e.z = e01(e.z + d * (0.07 + 0.03 * e.s + 0.24 * w.storminess + 0.52 * sp + 0.06 * la - e.z * (0.12 + 0.25 * R)));
    e.p = k(
      e.p,
      e01(
        (0.08 + 0.95 * e.z * (0.4 + 0.6 * w.sv) + 0.22 * w.storminess + 0.28 * sp - 0.04 * e.h * (e.n.c + e.n.a)) *
          (1 + 0.15 * RO) +
          0.35 * neglect,
      ),
      0.6,
    );
    for (let i = 0; i < e.r.length; i++) {
      const g =
        0.5 *
        (1 - 0.035 * i) *
        (0.5 + 0.5 * w.sv) *
        (0.35 + 1.1 * e.z) *
        (1 - 0.4 * e.turbidity) *
        (1 + 0.18 * RO) *
        (1 + 1.2 * neglect) *
        (1 + 0.55 * te + 0.45 * sp);
      e.r[i] = e01(
        e.r[i] + d * (g * e.r[i] * (1 - e.r[i]) - e.r[i] * 0.215 * e.h * (0.55 + 0.45 * e.n.b) * (1 - 0.48 * lb)),
        0.06,
        0.97,
      );
    }
    const kt =
      0.25 * (1 - 0.5 * neglect) +
      0.75 *
        (0.3 + 0.7 * w.sv) *
        (1 - 0.85 * eS(0.45, 0.82, R)) *
        (1 - 0.45 * e.turbidity) *
        (0.62 + 0.38 * e.h) *
        (1 - 0.6 * neglect) *
        (1 - 0.4 * e.hl * (1 - e.oc.reduce((a, b) => a + (b || 0), 0) / 50)) *
        (1 - 0.22 * eS(0.6, 0.95, e.p)) *
        (1 - 0.018 * e.scar.reduce((a, q) => a + q[9], 0)) *
        (1 - 0.72 * te) *
        (1 - 0.25 * (e.bleach || 0)) *
        (1 - 0.35 * hv) *
        (1 - 0.26 * si) *
        (1 - 0.18 * la);
    e.k = k(e.k, kt, kt > e.k ? 0.24 : 0.13);
    // weak corals do not grow: the missed days add up and a healthy reef slowly catches up
    e.loss = e01((e.loss || 0) + d * (eS(0.7, 0.42, e.k) - 0.5 * eS(0.72, 0.85, e.k)), 0, CORAL_LOSS_MAX);
    e.s = k(e.s, 0.1 + 0.18 * R + 0.08 * e.p, 0.22);
    const ht = (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, neglect)) * (1 - 0.18 * si);
    e.h = k(e.h, ht, ht > e.h ? 0.55 : 0.2);
    const at = 0.3 + 0.7 * (w.clownfish ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k);
    e.a = k(e.a, at, 0.35);
    for (const q of e.sp) q[3] -= d * 2.2;
    e.sp = e.sp.filter((q) => q[3] > 0.8);
  }
  return e;
}
// how much of coral i is missing: a broken one is paler and grows worse
const breaking = (e, i) => Math.min(1, 0.4 * e.scar.reduce((a, q) => a + (q[0] == i ? q[9] : 0), 0));
const ecoCare = (x) => {
    ECO.care = e01(ECO.care + x);
  },
  ecoEat = () => {
    ECO.s = e01(ECO.s + 0.055 * (1 - ECO.s));
  },
  ecoRest = () => {
    ECO.z = e01(ECO.z + 0.014);
  };
// what can be seen on the reef right now: it changes only in steps, so that the finished picture is redrawn and cross-faded at once
const ecoSnapshot = () => ({
  r: new Float32Array(ECO.r),
  k: ECO.k,
  bleach: ECO.bleach || 0,
  turbidity: ECO.turbidity,
  p: ECO.p,
  sp: new Float32Array(32).map((_, i) => (ECO.sp[i >> 2] || [0, 0, 0, 0])[i & 3]),
  n: ECO.sp.length,
  hl: ECO.hl,
  oc: [...ECO.oc],
  sn: [...ECO.sn],
  st: [...ECO.st],
  scar: ECO.scar.map((q) => [...q]),
});
let ECO_VIEW = ecoSnapshot(),
  ecoT = 0,
  ecoSaveT = 0,
  ecoStormy = false;
const ecoNum = () => ECO.h,
  ecoInput = () => {
    const b = Math.max(STORM, WEATHER.rain / 6),
      v = {
        sv: 0.92 - 0.62 * Math.pow(WEATHER.clouds, 1.4),
        storminess: e01(STORM),
        clownfish: DAYS >= 6,
        live: ecoSpeed == 1,
        des: e01((WEATHER.rain - 1.2) / 2.5),
        year: seasonal(),
        shadowAt: TROUBLE && TROUBLE.st == 'lie' && TROUBLE.type != 'starfish' ? TROUBLE.c : -1,
      };
    return typeof disturbanceToInput == 'function' ? disturbanceToInput(v, ECO) : v;
  };
// a grazed place on the rock: a tang bit off the algae here
function ecoGraze(F) {
  const q = [0, 1, 2].map((i) => F.p[i] + F.f[i] * F.len),
    i = e01(Math.floor((56 - q[1]) / 19), 0, 11);
  soundEffect('grazing', q);
  ecoEvent('nibbling', F, '', q, 0.22);
  ECO.r[i] = e01(ECO.r[i] - 0.006, 0.06, 0.97);
  ECO.s = e01(ECO.s + 0.012 * (1 - ECO.s));
  const b = ECO.sp.find((s) => Math.hypot(s[0] - q[0], s[1] - q[1], s[2] - q[2]) < 4);
  if (b) b[3] = Math.min(7, b[3] + 0.9);
  else {
    ECO.sp.push([...q, 3.6 + rn() * 1.4]);
    if (ECO.sp.length > 8) ECO.sp.shift();
  }
}
const ecoHost = (k) => {
  if (k == 'turtle') for (let i = 0; i < 5; i++) ECO.r[i] = e01(ECO.r[i] - 0.1 * ECO.r[i], 0.06, 0.97);
  else ECO.p = e01(ECO.p * 0.82);
};
function ecoLoad() {
  if (PREVIEW) {
    ECO_HIST.t = DAYS; // the demo reef has its own age, events in the diary must not start with day zero
    if (H.has('neglectDays')) {
      ecoStep(ECO, { sv: 0.8, storminess: 0, clownfish: true }, +H.get('neglectDays'));
      ECO_VIEW = ecoSnapshot();
      ecoCoralGrowth();
    }
    return;
  }
  let hasHistory = false;
  try {
    const h = ST.ecoHistory;
    if (h && Array.isArray(h.v) && Array.isArray(h.u) && h.v.length <= 1000 && h.u.length <= 200) {
      hasHistory = true;
      ECO_HIST.t = isFinite(h.t) ? +h.t : +(ST.days || 0);
      ECO_HIST.v = h.v.filter((q) => Array.isArray(q) && q.length == 17 && q.every(isFinite)).slice(-ECO_HIST_SAMPLES);
      ECO_HIST.u = h.u
        .filter((q) => Array.isArray(q) && q.length == 6 && isFinite(q[0]) && typeof q[1] == 'string')
        .filter((q) => !(q[1] == 'hunt' && q[5] > 0.9)) // a successful hunt used to be written twice: as a hunt and as a catch
        .map((q) => (q[1] == 'new_coral' && q[2] == 'human' ? [q[0], 'starfish_gone', ...q.slice(2)] : q)) // a starfish driven away used to be written as a new coral
        .slice(-ECO_HIST_EVENTS);
    } else ECO_HIST.t = +(ST.days || 0);
  } catch {
    ECO_HIST.t = +(ST.days || 0);
    ECO_HIST.v = [];
    ECO_HIST.u = [];
  }
  const o = ST.eco;
  if (
    o &&
    Array.isArray(o.r) &&
    o.r.length == 12 &&
    ['z', 'p', 'k', 's', 'a', 'h', 'turbidity'].every((q) => isFinite(o[q]))
  ) {
    ECO = {
      ...ECO0(),
      ...o,
      ...Object.fromEntries(
        ECO_PER_CORAL.map((q) => [q, Array.isArray(o[q]) ? Array.from(o[q], (x) => e01(+x || 0)) : []]),
      ),
      ...Object.fromEntries(['neglect', 'kh', 'hl'].map((q) => [q, e01(+o[q] || 0)])),
      loss: e01(+o.loss || 0, 0, CORAL_LOSS_MAX),
      care: o.care === undefined ? 1 : e01(+o.care || 0),
      r: o.r.map((x) => e01(+x || 0, 0.06, 0.97)),
      n: Object.fromEntries(Object.keys(POP0).map((q) => [q, o.n && isFinite(o.n[q]) ? e01(+o.n[q], 0.08, 1.6) : 1])), // older saved reefs do not know the abundance of species
      sp: (Array.isArray(o.sp) ? o.sp : []).filter((q) => q.length == 4 && q.every(isFinite)).slice(0, 8),
      ...(typeof disturbanceLoad == 'function'
        ? disturbanceLoad(o)
        : { bleach: e01(+o.bleach || 0), disturbances: [], disturbanceLog: [] }),
    };
    ECO.scar = (Array.isArray(o.scar) ? o.scar : [])
      .filter((q) => Array.isArray(q) && q.length == 10 && q.every(isFinite) && CORALS[q[0]] && q[9] <= 1)
      .slice(0, 8);
    const d = e01((NOW() - (ST.ecoT || 0)) / 864e5, 0, 120);
    if (!hasHistory) ECO_HIST.t = Math.max(0, (ST.days || 0) - d);
    if (ST.ecoT) {
      const v = { sv: 0.8, storminess: 0, clownfish: ST.days >= 6, year: seasonal() },
        whole = Math.floor(d);
      for (let i = 0; i < whole; i++) {
        ecoStep(ECO, v, 1);
        ECO_HIST.t += 1;
        ecoHistorySample(true);
      }
      const rest = d - whole;
      if (rest > 0) {
        ecoStep(ECO, v, rest);
        ECO_HIST.t += rest;
      }
    }
  }
  if (!ST.ecoT && !hasHistory) ECO_HIST.t = +(ST.days || 0);
  ECO_HIST.t = Math.max(ECO_HIST.t, +(ST.days || 0));
  ECO_VIEW = ecoSnapshot();
  CORAL_LOSS = ECO.loss;
}
// Recomputes the size of corals when the age of the reef or the number of missed days has changed. Returns whether there is something to redraw.
function ecoCoralGrowth() {
  if (DAYS == growthDay && Math.abs(ECO.loss - CORAL_LOSS) < 0.5) return false;
  CORAL_LOSS = ECO.loss;
  growth();
  COLLISION_FIELD = GET_COLLISION_FIELD();
  return true;
}
const ecoSave = () => {
  if (
    PREVIEW ||
    (typeof timelineBrowsing == 'function' && timelineBrowsing()) ||
    (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)
  )
    return;
  const z = (x) => +x.toFixed(4);
  ST.eco = {
    ...ECO,
    r: ECO.r.map(z),
    ...Object.fromEntries(ECO_PER_CORAL.map((q) => [q, Array.from(ECO[q], (x) => z(x || 0))])),
    n: Object.fromEntries(Object.entries(ECO.n).map(([k, v]) => [k, z(v)])),
    sp: ECO.sp.map((q) => q.map(z)),
    scar: ECO.scar.map((q) => q.map(z)),
    ...(typeof disturbanceSave == 'function' ? disturbanceSave(ECO) : { bleach: z(ECO.bleach || 0) }),
  };
  ST.ecoHistory = ECO_HIST;
  ST.ecoT = +NOW();
  saveState();
};
addEventListener('pagehide', ecoSave);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ecoSave();
});
function ecoTick(dt) {
  if (typeof timelineBrowsing == 'function' && timelineBrowsing()) return;
  const days = (dt / 86400) * ecoSpeed;
  ecoStep(ECO, ecoInput(), days);
  if (ecoSpeed > 1) reefGrowsOlder(days); // the sped-up time applies to the whole reef, not only to the indicators
  ECO_HIST.t += days;
  ecoHistorySample();
  if (STORM > 0.75 && !ecoStormy) ecoEvent('thunderstorm', '', '', null, 0.7);
  ecoStormy = STORM > 0.25;
  ecoSaveT += dt;
  if (ecoSaveT > 60) {
    ecoSaveT = 0;
    ecoSave();
  }
  ecoT -= dt;
  if (ecoT > 0 || workNow || motionActive || CROSSFADE) return;
  ecoT = 2;
  const n = ecoSnapshot();
  let m = Math.max(Math.abs(n.k - ECO_VIEW.k), Math.abs((n.bleach || 0) - (ECO_VIEW.bleach || 0)));
  for (let i = 0; i < 12; i++) m = Math.max(m, Math.abs(n.r[i] - ECO_VIEW.r[i]));
  for (let i = 0; i < 32; i++) m = Math.max(m, Math.abs(n.sp[i] - ECO_VIEW.sp[i]) * ((i & 3) == 3 ? 0.05 : 0.012));
  for (let i = 0; i < CORALS.length; i++)
    m = Math.max(
      m,
      Math.abs((n.sn[i] || 0) - (ECO_VIEW.sn[i] || 0)) * 0.5,
      Math.abs((n.st[i] || 0) - (ECO_VIEW.st[i] || 0)) * 0.4,
    );
  m = Math.max(m, Math.abs(n.hl - ECO_VIEW.hl) * 0.6, Math.abs(n.scar.length - ECO_VIEW.scar.length));
  n.scar.forEach((q, i) => (m = Math.max(m, Math.abs(q[9] - (ECO_VIEW.scar[i] || q)[9]) * 0.35)));
  if (ecoCoralGrowth()) m = 1;
  const mv = Math.max(
    m,
    Math.abs((n.turbidity || 0) - (ECO_VIEW.turbidity || 0)),
    Math.abs((n.p || 0) - (ECO_VIEW.p || 0)),
  );
  if (m > 0.03) {
    ECO_VIEW = n;
    ecoT = ecoSpeed > 1 ? 1.2 : 8;
    submitDraw(Ld, ecoSpeed > 1 ? 1 : 3);
  } else if (mv > 0.03) {
    ECO_VIEW.turbidity = n.turbidity;
    ECO_VIEW.p = n.p;
  }
  if ((mv > 0.03 || ecoSpeed > 1) && !H.has('state')) newLight(ecoSpeed > 1 ? 1.2 : 9);
}
