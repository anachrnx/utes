// ---------- predators: the grouper lies in wait at the rock, the lionfish sneaks with spread fins, the jack comes from open water and the moray lunges from its hole
// There is always only one hunt. The predator picks one fish, follows it and attacks; the result depends on whether the prey reacts in time.
const PREDATOR_KINDS = {
  grouper: {
    from: 20,
    two: 80,
    e: 'groupers',
    success: 0.45,
    appetite: { anthias: 0.8, chromis: 0.2 },
    kind: 'Grouper',
  },
  lionfish: {
    from: 16,
    two: 48,
    e: 'lionfishes',
    success: 0.72,
    appetite: { anthias: 0.5, chromis: 0.4, flashlight: 0.4 },
    kind: 'Lionfish',
  },
  jack: { from: 34, two: 90, e: 'jacks', success: 0.42, appetite: { chromis: 0.75, anthias: 0.35 }, kind: 'Jack' },
  moray: {
    from: 26,
    two: 1e9,
    e: 'morays',
    success: 0.55,
    appetite: { chromis: 0.5, anthias: 0.5, flashlight: 0.4 },
    kind: 'Moray',
  },
};
const FORCED_HUNT = H.get('hunt'); // #hunt=grouper: that predator hunts over and over, #hunt=all any of them
let huntT = FORCED_HUNT ? 1.5 : 35,
  huntWanted = null,
  bubbleT = 0,
  aloneT = 0;
const huntsNow = (F) => HUNT && (HUNT.D === F || HUNT.K === F),
  schoolKind = (j) => SCHOOLS.find((h) => h.j == j),
  mouthP = (F) => addScaled(F.p, F.f, snout(F)),
  concealed = (F) => !F.host && FISH.indexOf(F) >= shownCount(); // turned off by the Fish count slider
function populatePredators() {
  HUNT = null;
  MORAY = null;
  if (H.has('tour')) return;
  const n = DAYS,
    pr = (j, o) => FISH.push(addFish(j, { predatory: 1, ...o }));
  if (n >= 16) pr('lionfish', { bandRange: [-46, 6], rate: 3.4, p: [-22, -16, 14], k: 0.95 });
  if (n >= 20) pr('grouper', { bandRange: [-40, 8], rate: 5, p: [-24, -4, 16] });
  if (n >= 34) pr('jack', { bandRange: [-90, 20], rate: 14, outside: true, p: [-100, 0, -40], pt: 60 + rn() * 60 });
  if (n >= 260) pr('lionfish', { bandRange: [-104, -58], rate: 3.2, p: [-20, -80, 10], k: 0.85, kinds: 1 });
  if (n >= 400) pr('grouper', { bandRange: [-96, -44], rate: 4.8, p: [-22, -66, 12], k: 0.82, kinds: 1 });
  if (n >= 520)
    pr('jack', { bandRange: [-90, 20], rate: 14, outside: true, k: 0.9, kinds: 1, p: [-104, 4, -44], pt: 60 });
  if (n >= 26 && HOLES.length) MORAY = morayNew(0);
  for (const F of FISH)
    if (F.predatory && !F.outside) {
      const s = spotFor(F);
      if (s) {
        F.headTurn = s;
        F.p = [...s.p];
        prepareFish(F);
        F.yaw = F.vy = s.yaw;
      }
      if (atNight() && F.n == 'grouper') {
        F.shelterSpot = shelter(F);
        F.p = [...F.shelterSpot.p];
        F.fellAsleep = true;
        F.sleeps = 1;
      }
    }
  for (const h of SCHOOLS) while (h.F.length > Math.max(3, Math.round(h.M * ECO.n[POPULATION_KEY[h.j]]))) h.F.pop();
}
// ---- how many of them live: the ecosystem computes the abundance of species, here real fish are born and disappear by it
const POPULATION_KEY = { chromis: 'c', anthias: 'a', flashlight: 'h' };
function populationsStep(dt) {
  if (typeof timelineBrowsing == 'function' && timelineBrowsing()) return;
  for (const h of SCHOOLS) for (const F of h.F) if (F.kc) F.k = Math.min(F.kc, F.k + (dt * F.kc) / 420);
  if ((bubbleT -= dt) > 0) return;
  bubbleT = 1.6;
  for (const h of SCHOOLS) {
    const x = POPULATION_KEY[h.j];
    if (!x) continue;
    h.F = h.F.filter((F) => !(F.gone && F.outside));
    const c = Math.round(h.M * ECO.n[x]),
      z = h.F.filter((F) => !F.gone).length;
    if (c > z && h.V) {
      // a young fish arrives from open water as a larva and grows up on the reef
      const F = schoolAdd(h, h.j);
      F.kc = F.k;
      F.k *= 0.42;
      F.p = [-93, clampTo(-110, 20, h.V.p[1]), -40];
      F.rank = rn() * 0.5;
      h.F.push(F);
      ecoEvent('arrival', F, h.j, F.p, 0.4);
    } else if (c < z - 1 && !h.cover) {
      const F = h.F.filter((F) => !F.gone && !F.hero && !huntsNow(F)).at(-1);
      if (F) {
        F.gone = true;
        F.rank = 9;
        if (typeof creatureLeave == 'function') creatureLeave(F);
      }
    }
    // among anthias one male leads the school; when it disappears, the largest female turns into one
    if (h.j == 'anthias' && z > 3 && !h.F.some((F) => F.n == 'anthiasM')) {
      if ((aloneT += 1.6) > 45) {
        const F = h.F.filter((F) => !F.hero && !huntsNow(F)).sort((a, b) => b.k - a.k)[0];
        if (F && (!seeEachOther(F) || aloneT > 120)) {
          F.n = 'anthiasM';
          F.d = speciesReady('anthiasM');
          F.k = 0.95;
          F.kc = 1.05;
          F.len = 6.6 * F.d.sizeF;
          aloneT = 0;
        }
      }
    } else aloneT = 0;
  }
  // young tangs: they come when there is an excess of grazers, and they are easy prey
  const M = FISH.filter((F) => F.juvenile),
    c = DAYS < 12 ? 0 : clampTo(0, 2, Math.round((ECO.n.b - 1) * 7));
  if (c > M.length) {
    const F = addFish('yellowTang', {
      juvenile: 1,
      k: 0.4 + rn() * 0.08,
      bandRange: [-50, 14],
      rate: 5.5,
      p: [-93, -8, -38],
    });
    FISH.splice(1, 0, F);
  } else if (c < M.length && !huntsNow(M[0])) {
    M[0].gone = 1;
    if (typeof creatureLeave == 'function') creatureLeave(M[0]);
  }
  for (const F of M) if (F.gone && F.outside) FISH.splice(FISH.indexOf(F), 1);
}
// ---- where they stay: a corner at the rock with free space in front
function spotFor(F) {
  let b = null,
    yaw = 0,
    bs = -1e9;
  for (let i = 0; i < 260; i++) {
    const a = REEF_DETAILS[(rn() * REEF_DETAILS.length) | 0];
    if (a.p[1] < F.bandRange[0] || a.p[1] > F.bandRange[1] || a.p[2] < -20 || a.n[2] < 0 || Math.abs(a.p[0] + 2) > 20)
      continue;
    const p = addScaled(a.p, a.n, F.len * 0.75),
      o = clearance(...p);
    if (o < F.len * 0.45 || o > F.len * 1.2 || (ANEMONE.v && dist(p, ANEMONE.p) < 15 + F.len)) continue;
    if (STATIONS && dist(p, STATIONS.p) < 12 + F.len * 0.5) continue;
    if (FISH.some((G) => G !== F && G.predatory && G.headTurn && dist(p, G.headTurn.p) < 26)) continue;
    const l = dist(p, F.p),
      s =
        -a.O * 0.5 -
        Math.abs(l - 24) * 0.012 +
        rn() * 0.5 +
        (inImage(p, 0.75) ? 0.5 : 0) +
        (i % 4 ? 0 : occluders(p) ? -1.5 : 0.2);
    if (s > bs) {
      const y = p[0] > -2 ? 2.9 + rn() * 0.2 : rn() < 0.5 ? 0.15 + rn() * 0.2 : 2.9;
      if (bodyBlocks(F, p, y) > 0) continue; // clearance() knows a coral only as a ball, branches would trap the fish in place
      bs = s;
      b = p;
      yaw = y;
    }
  }
  if (!b || occluders(b)) return null;
  return { p: b, yaw };
}
// returns true when the fish is being led by its life of a predator
function livePredator(F, dt) {
  F.fan = (F.fan ?? 0.5) + ((HUNT && HUNT.D === F ? 1 : 0.55) - (F.fan ?? 0.5)) * (1 - Math.exp(-dt * 1.5));
  if (HUNT && HUNT.D === F) {
    huntLead(F, dt);
    drive(F, dt, 0.6);
    return true;
  }
  F.mouth = Math.max(0, (F.mouth || 0) - dt * 3);
  if (F.n == 'jack') return (liveJack(F, dt), true);
  if (F.n == 'grouper' && (F.client || atNight())) return liveBehavior(F, dt);
  F.shelterSpot = null;
  F.fellAsleep = false;
  F.sleeps = 0;
  F.st = (F.st ?? 6) - dt;
  if (!F.headTurn || F.st < 0) {
    F.headTurn = spotFor(F) || F.headTurn;
    F.st = 22 + rn() * 30;
  }
  if (!F.headTurn) {
    swimTo(F, [-14, (F.bandRange[0] + F.bandRange[1]) / 2, 16], dt, F.rate);
    drive(F, dt);
    return true;
  }
  const c = F.headTurn.p.map((v, i) => v + [0.8, 0.5, 0.4][i] * Math.sin(T * (0.3 + i * 0.11) + i)),
    l = dist(c, F.p);
  if (l > F.len * 0.7 + 1) swimTo(F, c, dt, clampTo(1.4, F.rate, 1 + l * 0.25), { toTask: 1, tight: 1 });
  else hover(F, c, F.headTurn.yaw + 0.12 * Math.sin(T * 0.21), dt, 2, 0.05);
  // breathes: the mouth opens slightly
  F.mouth = Math.max(F.mouth, 0.07 + 0.06 * Math.sin(T * 2.1 + (F.k || 1) * 9));
  drive(F, dt, 0.5);
  return true;
}
// the jack only passes through the reef: it comes from the blue water, runs along the wall and disappears
const JACK_PASSES = [
  [-34, 8, 10],
  [-4, 3, 24],
  [-24, -6, 26],
  [-112, 2, -40],
];
function liveJack(F, dt) {
  if (F.outside) {
    if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) return; // it does not swim into a film uninvited
    F.pt -= dt;
    if (F.pt > 0 || atNight() || INTRO) return;
    const V = FISH.find((G) => G.n == 'jack' && G !== F && !G.outside);
    F.outside = false;
    F.ry = V ? V.ry + 5 : clampTo(-84, 12, EYE[1] + (rn() - 0.5) * 16);
    F.p = [-92 - (F.kinds ? 14 : 0), F.ry + 4, -30];
    prepareFish(F);
    F.yaw = F.vy = 0.45;
    F.v = 12;
    F.short = 0;
    if (!F.kinds) for (const G of FISH) if (G.n == 'jack' && G !== F) G.pt = 0.8;
  }
  const q = JACK_PASSES[F.short],
    c = [q[0] - (F.kinds ? 9 : 0), F.ry + q[1] + (F.kinds ? 3 : 0), q[2] - (F.kinds ? 8 : 0)],
    l = swimTo(F, c, dt, F.rate, { toTask: 1 });
  if (l < 16 && F.short < 3) F.short++;
  if (F.short == 3 && F.p[0] < -88) {
    F.outside = true;
    F.pt = 130 + rn() * 170;
    if (typeof creatureLeave == 'function') creatureLeave(F);
  }
  drive(F, dt);
}
// ---- choosing a predator and prey
const isHere = (j) =>
  j == 'moray' ? !!MORAY && ECO.n.morays > 0.3 : FISH.some((F) => F.n == j && !F.leaving && !concealed(F));
function pickPredator(who) {
  const night = L.night || 0,
    twilight = night > 0.15 && night < 0.85,
    V = [];
  for (const F of [...FISH.filter((F) => F.predatory), ...(MORAY ? [MORAY] : [])]) {
    const j = F.eel ? 'moray' : F.n;
    if (F.eel && !who) continue; // it does not go after prey, it only lies in wait: morayLurks
    if (
      (who && j != who) ||
      F.leaving ||
      F.client ||
      (!F.eel && concealed(F)) ||
      (F.eel && (F.state != 'hole' || F.knock > 3 || ECO.n.morays < 0.3))
    )
      continue;
    if (j == 'jack' && (F.kinds || (night > 0.7 && !who))) continue;
    if (j == 'grouper' && atNight()) continue;
    let s = {
      grouper: 1,
      lionfish: twilight ? 1.5 : night > 0.5 ? 1.2 : 0.45,
      jack: twilight ? 1.2 : 0.7,
      moray: 0.7 + 0.5 * night,
    }[j];
    if (j != 'jack') s *= Math.abs((F.eel ? F.hl : F.p)[1] - EYE[1]) < stripVisible(24) ? 1 : who ? 0.02 : 0;
    if (!who) s *= huntAppetite(F);
    if (s > 0) V.push([F, s]);
  }
  let x = rn() * V.reduce((a, v) => a + v[1], 0);
  for (const [F, s] of V) if ((x -= s) <= 0) return F;
  return null;
}
// the loneliest fish at the edge of the school: in a crowd the predator cannot focus on one
function pickPrey(D, j) {
  const p = D.eel ? D.hl : D.outside ? [-20, EYE[1], 5] : D.p,
    M = FISH.filter((F) => F.juvenile && !F.outside && !F.leaving && dist(F.p, p) < 60);
  if (M.length && j != 'lionfish' && rn() < 0.6) return { K: M[0], h: null };
  const S = SCHOOLS.filter(
    (h) =>
      h.V && PREDATOR_KINDS[j].appetite[h.j] && dist(h.V.p, p) < 95 && h.F.length > 4 && !(h.cover && !FORCED_HUNT),
  ).sort((a, b) => (rn() + 0.3) * PREDATOR_KINDS[j].appetite[b.j] - (rn() + 0.3) * PREDATOR_KINDS[j].appetite[a.j]);
  for (const h of S) {
    // rare prey is not worth looking for: a sparse school has peace and can recover
    const x = ECO.n[POPULATION_KEY[h.j]];
    if (!huntWanted && !FORCED_HUNT && rn() > (1.36 * x * x) / (0.36 + x * x) + 0.1) continue;
    let b = null,
      bs = -1e9;
    for (const F of h.F) {
      if (F.outside || F.gone || F.hero || F.p[0] < -60) continue;
      const d = h.F.filter((G) => G !== F && !G.outside)
          .map((G) => dist(G.p, F.p))
          .sort((a, b) => a - b),
        s = Math.min(14, d[1] || 14) * 0.5 - dist(F.p, p) * 0.12 + (1 - F.k) * 3 + (F.n == 'anthiasM' ? 1 : 0) + rn();
      if (s > bs) {
        bs = s;
        b = F;
      }
    }
    if (b) return { K: b, h };
  }
  return null;
}
function huntStart(who, options = null) {
  const D =
    (options && options.D) ||
    pickPredator(who == 'all' ? ['grouper', 'lionfish', 'jack', 'moray'][(rn() * 4) | 0] : who);
  if (!D) return false;
  const j = D.eel ? 'moray' : D.n,
    k = options && options.K ? { K: options.K, h: options.h ?? options.K.school ?? null } : pickPrey(D, j);
  if (!k) return false;
  const u = PREDATOR_KINDS[j].success * (1.18 - 0.2 * ECO.k) * (k.K.k < 0.7 ? 1.25 : 1),
    success = k.K.hero ? false : options && typeof options.success == 'boolean' ? options.success : rn() < u;
  HUNT = {
    D,
    j,
    ...k,
    phase: 'stalks',
    t: 0,
    success,
    attempt: 1,
    escapes: (options && options.escapes) || null,
    film: !!(options && options.film),
    strikeWas: false,
  };
  if (j != 'jack') {
    // the prey stays within sight of the predator, the rest of the school feeds a bit further away
    const o =
      (options && options.place) ||
      (D.eel ? addScaled(addScaled(HOLES[D.i].p, HOLES[D.i].n, 7), HOLES[D.i].g, 19) : null);
    let m = o;
    if (!m) {
      let bs = -1e9;
      for (let i = 0; i < 40; i++) {
        const a = rn() * 6.283,
          r = 15 + rn() * 9,
          q = [
            clampTo(-36, 16, D.p[0] + Math.cos(a) * r),
            clampTo(D.bandRange[0], D.bandRange[1], D.p[1] + (rn() - 0.45) * 9),
            clampTo(-14, 28, D.p[2] + (D.p[2] > 20 ? (rn() - 0.7) * 8 : 1 + rn() * 7)),
          ],
          v = clearance(...q);
        if (v < 4) continue;
        const s = Math.min(8, v) * 0.15 - dist(q, k.K.p) * 0.03 + (inImage(q, 0.8) ? 1.5 : 0) - (occluders(q) ? 2 : 0);
        if (s > bs) {
          bs = s;
          m = q;
        }
      }
    }
    HUNT.place = m || addScaled(D.p, D.f, 16);
    if (k.h) {
      k.h.w = addScaled(HUNT.place, [-0.55, 0.6, -0.35], 15);
      k.h.t = 16;
      k.h.cover = null;
    }
  } else if (D.outside) {
    D.outside = false;
    D.ry = k.K.p[1];
    D.p = [-92, k.K.p[1] + 6, -26];
    prepareFish(D);
    D.yaw = D.vy = 0.4;
    D.v = 14;
    for (const G of FISH) if (G.n == 'jack' && G !== D && G.outside && !G.leaving) G.pt = 1.2;
  }
  if (HUNT.place)
    for (const F of FISH)
      if (
        !F.predatory &&
        !F.atHome &&
        !F.cleaned &&
        F.target &&
        dist(F.target, HUNT.place) < 20 &&
        !F.rockAction &&
        !F.client
      )
        F.target = null;
  if (!D.eel) D.knock = null;
  k.K.knock = null; // a hunt overrides shaking off after a collision
  k.K.coralSpot = true;
  return true;
}
function huntEnd(za) {
  if (!HUNT) return;
  const { D, K } = HUNT;
  // only a real strike that failed belongs in the diary; eatenK writes the catch and nobody saw an interrupted stalking
  if (HUNT.strikeWas && !K.eaten) ecoEvent('hunt', D, K, K.p || D.p, 0.6);
  K.coralSpot = false;
  D.headTurn = null;
  D.target = null;
  if (D.n == 'jack') D.short = 3;
  if (D.eel) D.calm = Math.max(za, 40);
  HUNT = null;
  huntT = FORCED_HUNT ? 7 : za;
}
// ---- how the school gets frightened: a wave from the predator, scattering and a dash between the branches
function startle(h, p, s) {
  smallLifeStartle(p);
  for (const F of FISH) if (!F.predatory && !huntsNow(F) && dist(F.p, p) < 26) frighten(F, 1);
  if (h) {
    for (const F of h.F) if (!huntsNow(F)) frighten(F, clampTo(0, 1, (50 - dist(F.p, p)) / 26));
    h.fear = { p: [...p], t: 0, s };
    h.to = 0;
    if (!h.cover && rn() < 0.6) coverStart(h);
  }
  for (const F of FISH)
    if (
      !F.predatory &&
      !F.atHome &&
      !F.cleaned &&
      !F.client &&
      !F.rockAction &&
      !F.outside &&
      dist(F.p, p) < 26 &&
      !huntsNow(F)
    ) {
      F.target = addScaled(F.p, norm(F.p.map((v, i) => v - p[i])), 30);
      F.deadline = 4;
      F.v = Math.max(F.v, 13);
    }
}
// a lightning turn away from the attacker, diagonally to the side so that the way stays free
function dodge(K, D) {
  const p = D.eel ? D.hl : D.p,
    d = norm(K.p.map((v, i) => v - p[i])),
    s = norm(cross(d, [0, 1, 0.2])),
    o = clearance(...addScaled(K.p, s, 9)) > clearance(...addScaled(K.p, s, -9)) ? 1 : -1,
    g = grad(...K.p),
    b = clearance(...K.p) < 9 ? 0.7 : 0;
  K.flee = { t: 0, v: norm([0, 1, 2].map((i) => d[i] * 0.55 + s[i] * o * 0.95 + g[i] * b + (i == 1 ? 0.25 : 0))) };
}
function eatK() {
  const { K, h, D } = HUNT;
  if (K.hero) {
    dodge(K, D);
    K.caught = false;
    return;
  }
  ecoEvent('capture', D, K, K.p || D.p, 1);
  K.eaten = true;
  if (typeof creatureDied == 'function') creatureDied(K);
  if (h) {
    h.F = h.F.filter((F) => F !== K);
    ECO.n[POPULATION_KEY[h.j]] = Math.max(0.08, ECO.n[POPULATION_KEY[h.j]] - 1 / h.M);
  } else {
    const i = FISH.indexOf(K);
    if (i > 0) FISH.splice(i, 1);
    ECO.n.b = Math.max(0.08, ECO.n.b - 1 / 7);
  }
  const e = PREDATOR_KINDS[HUNT.j].e;
  ECO.n[e] = Math.min(1.5, ECO.n[e] + 0.01);
  needReduce(D, 'hunger', 0.6);
}
function biteOff(p, v, tooMuch) {
  soundEffect('bite', p);
  for (let i = 0; i < 12 + 10 * tooMuch; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    CRUMBS.push({
      p: addScaled(p, d, 1.2),
      v: addScaled(addScaled(v, d, 9), [0, 1, 0], 0.5),
      t: 0,
      to: 3 + rn() * 4,
      r: 0.035 + 0.035 * rn(),
      c: [1.5, 1.7, 1.8],
      a: 0.95,
      scaleBumps: rn() * 9,
    });
  }
  // the cloud trails behind the prey in streaks, thins quickly and turns brown with depth
  if (+SETTINGS.blood)
    for (let i = 0; i < 10 + 14 * tooMuch; i++) {
      const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5],
        s = 0.1 + rn() * 1.1;
      CRUMBS.push({
        p: addScaled(p, d, 1.6),
        v: addScaled(
          v.map((x) => x * s),
          d,
          11,
        ),
        t: 0,
        to: 4 + rn() * 6,
        r: 0.25 + rn() * 0.45,
        growth: 0.5 + rn() * 0.35,
        c: [0.13, 0.007, 0.008],
        a: 0.15 + 0.1 * tooMuch * rn(),
        fog: 1,
      });
    }
}
// ---- the main step of a hunt
function huntStep(dt) {
  populationsStep(dt);
  for (const h of SCHOOLS) if (h.fear && (h.fear.t += dt) > 2.4) h.fear = null;
  const calm = !INTRO && !SHOWCASE && !CALLER && STORM < 0.75 && !(HOST && HOST.who == 'turtle');
  if (!HUNT) {
    if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && !huntWanted) return;
    if (calm && !huntWanted && !FORCED_HUNT && morayLurks(dt)) return;
    if (!calm && !huntWanted) return;
    if ((huntT -= dt) < 0) {
      const ch = huntWanted || FORCED_HUNT;
      if (huntStart(ch)) huntWanted = null;
      else huntT = ch ? 0.7 : 5;
    }
    return;
  }
  const { D, K, h } = HUNT;
  HUNT.t += dt;
  const interrupted =
    HUNT.phase == 'stalks' &&
    (!calm ||
      D.leaving ||
      K.gone ||
      K.outside ||
      (h ? !h.F.includes(K) : !FISH.includes(K)) ||
      HUNT.t > (D.n == 'jack' ? 42 : 30));
  if (interrupted) return huntEnd(12);
  if (D.eel) huntMoray(D, K, dt);
}
const phase = (f) => {
  HUNT.phase = f;
  HUNT.t = 0;
};
// a fish that the predator holds or sucks into its mouth
function holdFish(K, p, f, z) {
  K.p = p;
  K.f = f;
  K.k0 = K.k0 || K.k;
  K.k = K.k0 * z;
  K.am = 0.9;
  K.tail += 0.5;
  K.v = 0;
  K.oo = 0;
  K.oh = 0;
  matrix(K);
}
function rotateTo(F, d, dt, k) {
  F.f = norm(lerp(F.f, d, 1 - Math.exp(-dt * k)));
  const y = Math.atan2(F.f[2], F.f[0]);
  F.om = clampTo(-2.5, 2.5, angleOf(y - F.yaw) / Math.max(dt, 1e-3));
  F.yaw = F.vy = y;
  F.pit = F.vp = Math.asin(clampTo(-1, 1, F.f[1]));
  F.pr = 0;
  F.dr = [0, 0, 0];
  F.wants = 0;
}
// grouper, lionfish and jack: sneaking, aiming, lunging, swallowing
const ATTACK = {
  grouper: { stalks: 5.5, close: 13, aims: 0.7, v: 125, a: 1100, ot: 13, t: 0.45 },
  lionfish: { stalks: 3.4, close: 6.5, aims: 0.9, v: 75, a: 1000, ot: 9, t: 0.24 },
  jack: { stalks: 24, close: 45, aims: 0, v: 135, a: 260, ot: 6.5, t: 1.25 },
};
function huntLead(F, dt) {
  const { K, h, j } = HUNT,
    U = ATTACK[j],
    u = mouthP(F),
    k = K.p.map((v, i) => v - F.p[i]),
    l = dist(u, K.p),
    d = norm(k);
  if (HUNT.phase == 'stalks') {
    F.mouth = Math.max(0, (F.mouth || 0) - dt * 2);
    swimTo(F, K.p, dt, j == 'jack' ? U.stalks : clampTo(1.6, U.stalks, 1 + l * 0.22), { toTask: 1, tight: 1 });
    const aimDot = dot(F.f, d),
      dc = Math.hypot(...k);
    if (l < U.close + (h ? 0 : 3) && aimDot > (j == 'jack' ? 0.6 : 0.78) && HUNT.t > 1.2 && F.p[0] > -60)
      phase(U.aims ? 'aims' : 'strike');
    else if ((l < 5 || dc < U.close) && j != 'jack') {
      // too close and badly turned: it waits and finishes turning in place
      rotateTo(F, d, dt, 2.4);
      F.v *= Math.exp(-dt * 3);
    }
    if (HUNT.phase == 'strike') strike(F, U);
    return;
  }
  if (HUNT.phase == 'aims') {
    // it stiffens for a moment, bends into an S and lines up with the target
    rotateTo(F, d, dt, 3.2);
    F.v += (0.6 - F.v) * (1 - Math.exp(-dt * 4));
    F.p = addScaled(F.p, F.f, F.v * dt);
    F.oo = 0.75 * ss(0.1, U.aims, HUNT.t) * (F.k > 0.9 ? 1 : -1);
    F.am = 0.1;
    if (l > U.close * 2.2) return phase('stalks');
    if (HUNT.t > U.aims) {
      phase('strike');
      strike(F, U);
    }
    return;
  }
  if (HUNT.phase == 'strike') {
    const n = K.f.map((v, i) => v * (K.v || 0) * 0.03);
    rotateTo(F, norm(k.map((v, i) => v + n[i])), dt, U.ot);
    F.v = Math.min(U.v, F.v + U.a * dt);
    F.p = addScaled(F.p, F.f, F.v * dt);
    F.am = 1.1;
    F.zb = 0.2;
    F.tail += dt * 34;
    F.mouth = Math.max(F.mouth || 0, ss(j == 'jack' ? 16 : 9, 2.5, l));
    if ((!HUNT.success || K.hero) && !K.flee && (j != 'jack' || l < 22) && HUNT.t > (j == 'jack' ? 0 : 0.035))
      dodge(K, F);
    if (HUNT.escapes && !HUNT.escapes.flee && HUNT.t > 0.02) dodge(HUNT.escapes, F);
    const g = clearance(...addScaled(F.p, F.f, F.len * 0.5));
    if (g < F.len * 0.25) {
      F.p = addScaled(F.p, grad(...F.p), 30 * dt);
      F.v *= Math.exp(-dt * 10);
    }
    if (dist(mouthP(F), K.p) < 1.5 + 0.55 * F.d.sizeF * F.k) {
      if (K.hero) {
        dodge(K, F);
        K.coralSpot = false;
        phase('outside');
        return;
      }
      K.caught = true;
      K.flee = null;
      F.mouth = 1;
      biteOff(mouthP(F), addScaled([0, 0, 0], F.f, F.v * 0.12), j == 'jack' ? 0.8 : 0.35);
      phase('swallows');
    } else if (HUNT.t > U.t || (HUNT.t > 0.12 && dot(d, F.f) < 0)) {
      K.coralSpot = false;
      if (j == 'jack' && HUNT.attempt < 2 && K.p[0] > -50) {
        HUNT.attempt++;
        HUNT.success = rn() < 0.3;
        K.coralSpot = true;
        return phase('stalks');
      }
      phase('outside');
    }
    return;
  }
  // after the strike it coasts and brakes with spread fins
  F.v += ((j == 'jack' ? 15 : 2.2) - F.v) * (1 - Math.exp(-dt * (j == 'jack' ? 2 : 5)));
  F.om *= Math.exp(-dt * 5);
  if (clearance(...F.p) < F.len * 0.6) F.p = addScaled(F.p, grad(...F.p), 5 * dt);
  F.p = addScaled(F.p, F.f, F.v * dt);
  F.pit *= Math.exp(-dt * 1.2);
  F.f = direction(F.yaw, F.pit);
  F.brake = 0.6;
  if (HUNT.phase == 'swallows') {
    const t = HUNT.t,
      z = 1 - ss(0, 0.16, t);
    if (!K.eaten) {
      // suction: the mouth opens and the current of water pulls the prey in
      holdFish(K, addScaled(F.p, F.f, snout(F) * (0.62 + 0.4 * z)), K.f, 0.25 + 0.75 * z);
      if (t > 0.17) eatK();
    }
    F.mouth =
      t < 0.16
        ? 1
        : Math.max(0, 1 - (t - 0.16) * 4) +
          0.32 * Math.max(0, Math.sin((t - 0.5) * 7)) * ss(0.5, 0.7, t) * (1 - ss(1.3, 1.9, t));
    if (t > 2.1) huntEnd(75 + rn() * 75);
  } else {
    F.mouth = Math.max(0, (F.mouth || 0) - dt * 3.5);
    if (HUNT.t > 1.3) huntEnd(30 + rn() * 35);
  }
}
function strike(F, U) {
  if (HUNT) HUNT.strikeWas = true;
  soundEffect('strike', HUNT.D.eel ? F.hl : F.p);
  startle(HUNT.h, HUNT.K.p, 1);
}
// The moray does not chase or lure anyone from its hole: only when a fish swims in front of the hole by itself does it start watching it.
function morayLurks(dt) {
  const m = MORAY;
  if (!m || m.state != 'hole' || m.knock > 3 || ECO.n.morays < 0.3 || (m.calm = (m.calm ?? 20) - dt) > 0) return false;
  m.calm = 0.4;
  if (!huntAppetite(m)) return false;
  const g = HOLES[m.i].g,
    close = (F) =>
      !F.outside && !F.gone && !F.hero && dist(F.p, m.hl) < 19 && dot(norm(F.p.map((v, i) => v - m.hl[i])), g) > 0.35;
  let K = FISH.find((F) => F.juvenile && !F.leaving && close(F)),
    h = null;
  if (!K)
    for (h of SCHOOLS)
      if (
        PREDATOR_KINDS.moray.appetite[h.j] &&
        h.F.length > 4 &&
        (K = h.F.filter(close).sort((a, b) => dist(a.p, m.hl) - dist(b.p, m.hl))[0])
      )
        break;
  if (!K) return false;
  HUNT = {
    D: m,
    j: 'moray',
    K,
    h,
    phase: 'stalks',
    t: 0,
    success: rn() < PREDATOR_KINDS.moray.success,
    attempt: 1,
    escapes: null,
    film: false,
    strikeWas: false,
    lurks: true,
  };
  return true;
}
// moray: watches the prey from its hole, shoots out, grips it with its teeth and pulls it inside
function huntMoray(m, K, dt) {
  const D = HOLES[m.i],
    k = K.p.map((v, i) => v - m.hl[i]),
    l = Math.hypot(...k),
    d = norm(k);
  if (HUNT.phase == 'stalks') {
    if (HUNT.lurks && l > 24) {
      // it swam out of reach, the moray stays at home
      HUNT = null;
      m.calm = 1;
      return;
    }
    if (
      HUNT.t > (HUNT.lurks ? 0.5 : HUNT.film ? 0.6 : 2) &&
      l < (HUNT.film ? 16 : 12.5) &&
      dot(m.f, d) > (HUNT.film ? 0.4 : 0.55)
    ) {
      phase('strike');
      m.v = 10;
      strike(m);
    }
    return;
  }
  if (HUNT.phase == 'strike') {
    m.v = Math.min(150, m.v + 1300 * dt);
    m.f = norm(lerp(m.f, d, 1 - Math.exp(-dt * 16)));
    const n = addScaled(m.hl, m.f, Math.min(m.v * dt, Math.max(0, l - 0.4)));
    if (dist(n, D.p) < 29) m.hl = n;
    m.mu += (0.78 - m.mu) * (1 - Math.exp(-dt * 26));
    if ((!HUNT.success || K.hero) && !K.flee && HUNT.t > 0.02) dodge(K, m);
    if (HUNT.escapes && !HUNT.escapes.flee && HUNT.t > 0.01) dodge(HUNT.escapes, m);
    if (dist(m.hl, K.p) < 2.1) {
      if (K.hero) {
        dodge(K, m);
        K.coralSpot = false;
        phase('outside');
        return;
      }
      K.caught = true;
      K.flee = null;
      K.side = norm(cross(m.f, [0, 1, 0]));
      if (dot(K.side, K.f) < 0) K.side = K.side.map((v) => -v);
      K.grip = { t: 0, p: [...K.p], f: [...K.f], scaleGlsl: 0 };
      biteOff(m.hl, addScaled([0, 0, 0], m.f, 4), 1);
      phase('press');
    } else if (HUNT.t > 0.42) {
      K.coralSpot = false;
      phase('outside');
    }
  } else if (HUNT.phase == 'press') {
    // the teeth dig in, the head jerks the prey from side to side, then moves it into the throat in several gulps
    const t = HUNT.t,
      z = K.grip,
      jerkTurn = Math.sin(t * 19) * 0.42 * Math.exp(-t * 2.6) * ss(0, 0.08, t),
      biteAmount = Math.exp(-(((t - 0.06) / 0.05) ** 2));
    if (!z.hl) {
      z.hl = [...m.hl];
      z.mf = [...m.f];
    }
    let open = 0;
    z.gulp = 0;
    MORAY_GULPS.forEach((d, i) => {
      z.gulp += ss(d, d + 0.13, t) / MORAY_GULPS.length;
      open += Math.exp(-(((t - d - 0.03) / 0.07) ** 2));
      if (t >= d && z.scaleGlsl <= i) {
        z.scaleGlsl++;
        morayScales(m, K, 5);
      }
    });
    m.f = norm(
      addScaled(
        addScaled(z.mf, K.side, jerkTurn),
        [0, 1, 0],
        0.1 * Math.sin(t * 13) * Math.exp(-t * 2.2) + 0.09 * open,
      ),
    );
    m.hl = addScaled(addScaled(z.hl, K.side, jerkTurn * 2.2), z.mf, -1.6 * ss(0.1, 1.4, t) - 0.5 * open);
    m.mu +=
      (lerp1(morayBite(K) * (0.72 - 0.22 * biteAmount), 0.15, z.gulp ** 2) + 0.24 * open - m.mu) *
      (1 - Math.exp(-dt * 30));
    if (t > 1.5) phase('back');
  } else if (HUNT.phase == 'back') {
    m.knock += dt * clampTo(2, 18, HUNT.t * 18);
    if (m.isHidden && m.knock > m.emerged + 7) {
      if (!K.eaten) eatK();
      m.sunUp = 0.3;
      m.neighbors = 5;
      if (HUNT.t > 4.5) huntEnd(80 + rn() * 80);
    }
  } else if (HUNT.phase == 'outside') {
    m.mu += (0.12 - m.mu) * (1 - Math.exp(-dt * 7));
    m.knock = Math.min(12, m.knock + dt * 14);
    if (HUNT.t > 1.2) huntEnd(30 + rn() * 35);
  }
}
// how far the jaws close: the teeth rest on the back and belly of the prey
const morayBite = (K) => clampTo(0.22, 0.6, 1.15 * K.d.sizeF * K.k);
const MORAY_GULPS = [0.68, 0.96, 1.24]; // when the moray swallows, in seconds from the bite
// scales fall from the prey while it is torn and swallowed
function morayScales(m, K, n) {
  for (let i = 0; i < n; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    CRUMBS.push({
      p: addScaled(addScaled(m.hl, m.f, -0.8), d, 1.4),
      v: addScaled(addScaled([0, 0, 0], m.f, 2.5), d, 7),
      t: 0,
      to: 2.5 + rn() * 3,
      r: 0.03 + 0.03 * rn(),
      c: [1.6, 1.0, 0.55],
      a: 0.9,
      scaleBumps: rn() * 9,
    });
  }
}
// Prey in the moray's jaws: head at an angle into the throat, the tail sticks out and with every gulp less of it is visible.
// The centre of the fish lies in the axis of the open mouth, so the upper jaw is above it and the lower one below it.
function morayHolds(m, dt) {
  const K = HUNT && HUNT.D === m && HUNT.K;
  if (!K || !K.caught || K.eaten) return;
  const h = morayHead(m),
    z = K.grip;
  z.t += dt;
  const q = z.gulp || 0,
    s = 2.1 + 3.5 * q,
    y = -0.22 * (1 - q) - Math.max(0, MORAY_JAW[0] - s) * Math.tan(0.36 * m.mu),
    // the throat bends with the body, so the morsel goes along the spine
    short = MORAY_LENGTH / (MORAY_POINTS - 1),
    along = (d) => {
      const i = Math.min(MORAY_POINTS - 2, Math.floor(d / short));
      return lerp([...m.B.slice(i * 4, i * 4 + 3)], [...m.B.slice(i * 4 + 4, i * 4 + 7)], d / short - i);
    },
    hf = norm(lerp(h.f, norm(along(s - 1.5).map((v, i) => v - along(s + 2)[i])), Math.min(1, q * 2))),
    target = addScaled(along(s), [...m.N.slice(0, 3)], y),
    b = norm(addScaled(K.side, hf, -dot(K.side, hf))),
    a = 1.12 + 0.45 * Math.min(1, q * 2),
    f = norm([0, 1, 2].map((i) => b[i] * Math.cos(a) - hf[i] * Math.sin(a))),
    n = ss(0, 0.13, z.t),
    alive = Math.exp(-z.t * 1.6);
  K.ot = K.lean = 0;
  // a swallowed fish shrinks in the bent neck so that it does not show through the skin
  holdFish(K, lerp(z.p, target, n), norm(lerp(z.f, f, n)), HUNT.phase == 'back' ? 1 - 0.75 * ss(0.15, 0.5, HUNT.t) : 1);
  // it thrashes for a while, then goes limp: the free end of the body bends down over the teeth
  K.tail += dt * 20 - 0.5;
  K.am = 0.1 + 0.6 * alive;
  K.press = [
    Math.max(-7.5, (0.9 - s) / (K.d.sizeF * K.k)),
    ss(0.02, 0.12, z.t),
    ss(0.05, 0.3, z.t) * (0.42 + 0.1 * Math.sin(z.t * 9)) * (1 - 0.5 * q),
    ss(0.04, 0.12, z.t) * 0.75 * alive * Math.sin(z.t * 19 - 1.1),
  ];
  K.throat = (MORAY_JAW[0] - 0.4 - s) / (K.d.sizeF * K.k);
  // the morsel swells the throat
  m.neighbors = s + 1.2;
  m.sunUp = 0.3 * q;
  matrix(K);
}
// from the panel: the chosen predator sets off right away
function huntNow(who) {
  INTRO = false;
  if (HUNT) huntEnd(0);
  ECO.n[PREDATOR_KINDS[who].e] = Math.max(ECO.n[PREDATOR_KINDS[who].e], 1);
  for (const F of FISH) if (F.n == who) F.leaving = false;
  if (MORAY && who == 'moray') {
    if (MORAY.state != 'hole') MORAY = morayNew(MORAY.i);
    MORAY.knock = 0;
  }
  huntWanted = who;
  huntT = 0.6;
}
var predatorsReady = true;
if (!VP) camera();
populatePredators();
