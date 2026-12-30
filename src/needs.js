// ---------- needs of animals: hunger, fear, tiredness, parasites and company decide what an animal does.
// Each has needs with values 0–1. The strongest need wins and the other files follow it; what the animal really does is told by one state and one reason.
// It is computed about twice a second, every animal in a different frame. Nobody dies of hunger, at most they slow down.
// Only needsOf(F), and conditions(c) for corals, give this out. They return keys, not sentences: the texts belong to whoever shows them.
const NEED_STATES = [
    'wandering', // just swims
    'food', // looks for food or eats
    'ambush', // a hungry predator waits in place
    'hunt',
    'flee', // dodges a predator or a neighbour
    'cover', // hides
    'school', // keeps to the school
    'return', // returns to the school
    'cleaning', // waits at the cleaner or is being cleaned
    'service', // the cleaner cleans
    'scratching', // scratches against the rock
    'guarding', // drives a neighbour away from its algae
    'curiosity', // swims after the finger or explores the reef
    'rest',
    'sleep',
    'gone', // is not on the reef or is swimming away
    'hunted',
  ],
  NEED_REASONS = [
    'comfort', // it lacks nothing
    'hunger',
    'feeding', // somebody has thrown food
    'satiety',
    'predator',
    'neighbour',
    'company',
    'loneliness',
    'parasites',
    'client',
    'algae',
    'calling',
    'curiosity',
    'tiredness',
    'night',
    'day',
    'weakReef',
    'few',
    'visit',
  ];
// from which value a need speaks up and below which it falls silent; the gap prevents jumping between states
const THRESHOLD = {
  fear: [0.5, 0.2],
  hunger: [0.55, 0.2],
  tiredness: [0.75, 0.25],
  parasites: [0.7, 0.25],
  loneliness: [0.5, 0.15],
};
const NEED_STEP = 0.5, // seconds between computations of one animal
  NEED_HOLD = 4, // the shortest time of one decision; fear does not wait
  NEED_EXTRA = 0.15; // by how much another need has to be stronger to beat the current one
// nature of the species: hunger and parasites grow per second, shyness multiplies fear, stamina divides tiredness
const TEMPER0 = { hunger: 0.002, parasites: 0.0015, shy: 1, endurance: 1 },
  TEMPER = {
    yellowTang: { hunger: 0.0026, parasites: 0.0011, shy: 1, endurance: 1 },
    blueTang: { hunger: 0.0019, parasites: 0.0016, shy: 1.3, endurance: 1.4 },
    butterflyfish: { hunger: 0.0021, parasites: 0.0012, shy: 1.15, endurance: 0.8 },
    coralButterfly: { hunger: 0.0021, parasites: 0.0014, shy: 1.1, endurance: 0.9 },
    powderTang: { hunger: 0.0024, parasites: 0.0017, shy: 0.9, endurance: 1.2 },
    parrotfish: { hunger: 0.0028, parasites: 0.0019, shy: 0.85, endurance: 1 },
    clownfish: { hunger: 0.0025, parasites: 0.0004, shy: 0.8, endurance: 1 },
    cleaner: { hunger: 0.003, parasites: 0, shy: 0.4, endurance: 1.5 },
    chromis: { hunger: 0.0036, parasites: 0.0005, shy: 1.2, endurance: 1 },
    anthias: { hunger: 0.0034, parasites: 0.0005, shy: 1, endurance: 1 },
    anthiasM: { hunger: 0.0038, parasites: 0.0006, shy: 0.8, endurance: 1.1 },
    flashlight: { hunger: 0.0015, parasites: 0.0004, shy: 1.3, endurance: 1 },
    grouper: { hunger: 0.0012, parasites: 0.0016, shy: 0, endurance: 0.8 },
    lionfish: { hunger: 0.0014, parasites: 0.0004, shy: 0, endurance: 1 },
    jack: { hunger: 0.0024, parasites: 0.0006, shy: 0, endurance: 2 },
    moray: { hunger: 0.0009, parasites: 0.0006, shy: 0, endurance: 0.8 },
  };
const needsNew = () => ({
  hunger: 0.1 + rn() * 0.5,
  fear: 0,
  tiredness: rn() * 0.3,
  parasites: rn() * 0.6,
  loneliness: 0,
  wants: '', // the need that decides right now
  holds: 0, // for how long the decision still holds
  scared: 0, // until when after a fright it only flees, and only then looks for shelter
  t: rn() * NEED_STEP,
  state: 'wandering',
  reason: 'comfort',
});
const needReduce = (F, what, o) => {
    F.needState[what] = Math.max(0, F.needState[what] - o);
  },
  isAfraid = (F) => F.needState.wants == 'fear',
  // only a very hungry animal is a little slower
  weakness = (F) => 1 - 0.15 * clampTo(0, 1, (F.needState.hunger - 0.7) / 0.3),
  // the wish to hunt: a full predator does not hunt, a hungry one all the more
  huntAppetite = (F) => (F.needState.hunger < 0.3 || F.needState.wants == 'tiredness' ? 0 : 0.4 + F.needState.hunger);
// a fright counts right away, without waiting for the next computation
function frighten(F, s) {
  const P = F.needState;
  s = Math.min(1, s * (TEMPER[F.n] || TEMPER0).shy);
  if (s <= P.fear) return;
  P.fear = s;
  if (s < THRESHOLD.fear[0] || P.wants == 'fear') return;
  P.wants = 'fear';
  P.scared = T + 1.2 + rn() * 1.8;
  needState(F, P);
}
// where the fish is heading: 0 nowhere, 1 to sleep, 2 to hide
function toShelter(F) {
  if (F.atHome || T < F.invited) return 0;
  if (isAfraid(F) && !F.predatory && !F.coralSpot && T > F.needState.scared) return 2;
  return atNight() || (F.needState.wants == 'tiredness' && !F.predatory) ? 1 : 0;
}
// what an animal can do with a given need; what it has no answer to does not decide its state
function needCan(F, what) {
  if (what == 'loneliness') return !!F.small;
  if (what == 'tiredness') return !F.small && !F.atHome && !F.cleaned;
  if (what == 'parasites')
    return !F.small && !F.atHome && !F.cleaned && !F.predatory && !F.eel && !F.juvenile && !!STATIONS && DAYS >= 18;
  return true;
}
function needDecide(F, P) {
  const b = P.wants;
  if (P.fear >= THRESHOLD.fear[0] || (b == 'fear' && P.fear > THRESHOLD.fear[1])) {
    P.wants = 'fear';
    P.holds = 0;
    return;
  }
  const lasts = b && b != 'fear' && P[b] > THRESHOLD[b][1] && needCan(F, b);
  if (lasts && P.holds > 0) return;
  let x = lasts ? b : '',
    m = lasts ? P[b] + NEED_EXTRA : 0;
  for (const k in THRESHOLD)
    if (k != 'fear' && k != b && P[k] >= THRESHOLD[k][0] && P[k] > m && needCan(F, k)) {
      x = k;
      m = P[k];
    }
  if (x != b) {
    P.wants = x;
    P.holds = NEED_HOLD;
  }
}
// how near the danger is: a calm predator only makes it nervous, one on a hunt frightens it
function needThreat(F, P, d) {
  if (F.predatory || F.eel || (HUNT && HUNT.K === F)) return 0;
  let s = 0;
  for (let i = 0; i < FISH.length; i++) {
    const G = FISH[i];
    if (!G.predatory || G.outside || (CALM && CALM.F === G)) continue;
    const l = dist(G.p, F.p);
    if (HUNT && HUNT.D === G) {
      if (l < 22 && HUNT.phase != 'swallows') s = Math.max(s, P.fear + 0.24 * d);
    } else if (l < 8 + F.len) s = Math.max(s, 0.35);
  }
  if (MORAY && !MORAY.isHidden && dist(MORAY.hl, F.p) < 10)
    s = Math.max(s, HUNT && HUNT.D === MORAY ? P.fear + 0.24 * d : 0.35);
  return s;
}
function needAnimal(F, d) {
  const P = F.needState,
    Q = TEMPER[F.eel ? 'moray' : F.n] || TEMPER0,
    night = atNight(),
    h = F.school,
    sleeps = (F.sleeps || 0) > 0.5,
    hunting = !!HUNT && HUNT.D === F,
    // how hard it works: 1 is the usual pace
    tempo = F.outside ? 0.6 : F.eel ? (hunting ? 3 : F.state == 'swim' ? 1.2 : 0.4) : Math.min(3, F.v / (F.rate || 5));
  P.holds -= d;
  // hunger
  let z = Q.hunger * (sleeps ? 0.25 : 0.6 + 0.4 * tempo);
  if (F.atHome && P.wants == 'hunger' && !night)
    z -= 0.02; // a clownfish at the anemone catches plankton
  else if (F.cleaned && CALM && CALM.arrived) z -= 0.03;
  else if (h && h.deepColor && night) z -= 0.012; // the deep school hunts plankton in the dark
  P.hunger = clampTo(0, 1, P.hunger + z * d);
  // fear: it drops faster in shelter and between branches, more slowly on the way there, so that the fish does not give up halfway
  P.fear *= Math.exp(
    -d * ((F.shelterSpot && F.shelterSpot.arrived) || (h && h.cover) ? 0.2 : F.shelterSpot ? 0.05 : 0.11),
  );
  const s = needThreat(F, P, d);
  if (s > P.fear) frighten(F, s / (Q.shy || 1));
  // tiredness: night animals rest by day, the others at night
  const nocturnal = F.predatory ? F.n != 'grouper' : F.eel || (h && h.deepColor),
    lie =
      sleeps ||
      (nocturnal ? !hunting && tempo < 0.8 && (!night || F.predatory || F.eel) : night && (F.atHome || F.cleaned));
  z = lie
    ? sleeps
      ? -0.012
      : -0.004
    : (0.0003 + 0.012 * Math.max(0, tempo - 1.4) + (night && !nocturnal ? 0.002 : 0)) / Q.endurance;
  P.tiredness = clampTo(0, 1, P.tiredness + z * d);
  // parasites
  P.parasites = clampTo(0, 1, P.parasites + (CALM && CALM.arrived && CALM.F === F ? -0.06 : Q.parasites) * d);
  // company
  if (h && h.V) {
    const farAway =
      !F.gone && !h.cover && !F.coralSpot && !sleeps && dist(F.p, h.V.p) > Math.max(h.R[0], h.R[2]) * 1.5 + 8;
    P.loneliness = clampTo(0, 1, P.loneliness + (farAway ? 0.1 : -0.12) * d);
  }
  needDecide(F, P);
  needState(F, P);
}
const needSet = (P, s, d) => {
  P.state = s;
  P.reason = d;
};
// the state comes from what the animal really does, and only then from what it would like
function needState(F, P) {
  const night = atNight(),
    c = P.wants,
    A = ACTION && ACTION.F === F ? ACTION.type : '';
  if (F.caught) return needSet(P, 'hunted', 'predator');
  if (HUNT && HUNT.D === F) return needSet(P, 'hunt', 'hunger');
  if (F.leaving || F.gone) {
    const n = F.predatory ? PREDATOR_KINDS[F.n]?.e : F.atHome || F.cleaned || F.school || F.juvenile ? null : 'b';
    return needSet(P, 'gone', F.host ? 'visit' : n && ECO.n[n] < 0.45 && ECO.neglect < 0.5 ? 'few' : 'weakReef');
  }
  if (F.outside) return needSet(P, 'gone', F.n == 'jack' ? 'curiosity' : 'weakReef');
  if (F.flee) return needSet(P, 'flee', 'predator');
  if (c == 'fear')
    return needSet(P, F.small && !F.school.cover ? 'school' : T < P.scared && !F.small ? 'flee' : 'cover', 'predator');
  if (F.client) return needSet(P, 'cleaning', 'parasites');
  if (F.chase) return F.chase == 'hunting' ? needSet(P, 'guarding', 'algae') : needSet(P, 'flee', 'neighbour');
  if (F.zr && !F.zr.gone) return needSet(P, 'food', P.hunger > THRESHOLD.hunger[1] ? 'hunger' : 'feeding');
  if (F.clearWay !== undefined) return needSet(P, 'curiosity', 'calling');
  if (A == 'nibble') return needSet(P, 'food', 'hunger');
  if (A == 'scratching') return needSet(P, 'scratching', 'parasites');
  if (A) return needSet(P, 'curiosity', 'curiosity');
  if (F.eel) {
    if (F.state == 'swim') return needSet(P, 'wandering', 'curiosity');
    return c == 'hunger'
      ? needSet(P, 'ambush', 'hunger')
      : needSet(P, 'rest', c == 'tiredness' ? 'tiredness' : 'satiety');
  }
  if (F.cleaned)
    return night
      ? needSet(P, 'rest', 'night')
      : CALM && CALM.arrived
        ? needSet(P, 'service', 'client')
        : c == 'hunger'
          ? needSet(P, 'food', 'hunger')
          : needSet(P, 'wandering', 'comfort');
  if (F.small) {
    if (F.school.cover) return needSet(P, 'cover', 'predator');
    if (F.school.deepColor && !night) return needSet(P, 'rest', 'day');
    if (F.hn && night && !F.school.deepColor) return needSet(P, 'sleep', 'night');
    return c == 'loneliness'
      ? needSet(P, 'return', 'loneliness')
      : c == 'hunger'
        ? needSet(P, 'food', 'hunger')
        : needSet(P, 'school', 'company');
  }
  if (F.atHome && night) return needSet(P, 'rest', 'night');
  if (F.predatory && !(F.n == 'grouper' && night)) {
    if (F.n == 'jack') return c == 'hunger' ? needSet(P, 'food', 'hunger') : needSet(P, 'wandering', 'comfort');
    return c == 'hunger'
      ? needSet(P, 'ambush', 'hunger')
      : needSet(P, 'rest', c == 'tiredness' ? 'tiredness' : 'satiety');
  }
  if (toShelter(F) == 1) return needSet(P, 'sleep', night ? 'night' : 'tiredness');
  if (c == 'hunger' || F.grazing) return needSet(P, 'food', 'hunger');
  if (c == 'parasites') return needSet(P, 'cleaning', 'parasites');
  needSet(P, 'wandering', 'comfort');
}
const needTick = (F, dt) => {
  const P = F.needState;
  if ((P.t -= dt) > 0) return;
  const d = NEED_STEP - P.t;
  P.t = NEED_STEP;
  needAnimal(F, d);
};
function needsStep(dt) {
  for (let i = 0; i < FISH.length; i++) needTick(FISH[i], dt);
  for (let j = 0; j < SCHOOLS.length; j++) {
    const S = SCHOOLS[j].F;
    for (let i = 0; i < S.length; i++) needTick(S[i], dt);
  }
  if (MORAY) needTick(MORAY, dt);
}
// ---- for cards, marks, graphs and subtitles. F is a fish from FISH or from the school, or the moray
const needsOf = (F) => {
  const P = F.needState,
    o = { hunger: P.hunger, fear: P.fear, tiredness: P.tiredness, parasites: P.parasites };
  if (F.small) o.loneliness = P.loneliness;
  return { needs: o, state: P.state, reason: P.reason };
};
// corals and the anemone have no needs but conditions, also 0–1; c is a coral from CORALS
const conditions = (c) => ({
  health: e01((c.kind == 'anemone' ? ECO.a : ECO.k) * (1 - 0.6 * breaking(ECO, c.i)) * (1 - 0.6 * (ECO.sn[c.i] || 0))),
  light: e01(Math.exp(1.12 * Math.min(c.p[1] + 12, 0) * 0.0143) * ecoInput().sv * (1 - 0.7 * (ECO.st[c.i] || 0))),
  algae: ECO.r[e01(Math.floor((56 - c.p[1]) / 19), 0, 11)],
  growth: e01(c.v),
});
