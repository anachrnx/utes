// ---------- movement of fish: a fish decides several times a second where the way is free and then turns smoothly in an arc.
// It never moves by a jump; it avoids rock, corals and other fish both in space and as the viewer sees them.
const angleOf = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  FAN = [0, 0.22, -0.22, 0.45, -0.45, 0.75, -0.75, 1.15, -1.15, 1.7, -1.7, 2.4, -2.4, 3.1];
// fish swim away when the reef is weak or hungry and come back by themselves. The first yellow tang leaves last and returns as soon as somebody feeds
// fish called from the menu (F.host = the time when they leave again) are always in the list after the residents
const residentCount = () => FISH.findLastIndex((F) => !F.host) + 1,
  shownCount = () => Math.max(1, Math.round(residentCount() * SETTINGS.fishes));
const shouldLeave = (F, h) =>
  F.hero
    ? false
    : F.predatory
      ? ECO.neglect > 0.5 || ECO.n[PREDATOR_KINDS[F.n].e] < (F.kinds ? 0.75 : 0.35) + (F.leaving ? 0.1 : 0)
      : F.juvenile
        ? !!F.gone || ECO.h < 0.5
        : F.atHome
          ? ECO.neglect > 0.72
          : F.cleaned
            ? ECO.neglect > 0.6
            : h
              ? (h.deepColor
                  ? (0.35 + 0.65 * eS(0.1, 0.5, ECO.p)) * (1 - eS(0.5, 1, ECO.neglect))
                  : 0.38 * (1 - eS(0.4, 0.9, ECO.neglect)) + 0.62 * ECO.h) < F.rank
              : F.host
                ? T > F.host
                : FISH.indexOf(F) == 0
                  ? ECO.neglect > 0.85 && ECO.care < 0.1
                  : ECO.n.b < 0.35 + (F.leaving ? 0.1 : 0) || // grazers that were fished out are missing in the picture too, the first tang stays
                    ECO.h <
                      0.36 +
                        (0.52 * FISH.indexOf(F)) / Math.max(1, FISH.filter((G) => !G.predatory && !G.host).length - 1) -
                        (F.leaving ? 0 : 0.05);
const prepareFish = (F) => {
  if (F.pr !== undefined) return;
  // the film may have turned the fish before it first swam: what it has stays and the rest is filled in
  if (F.yaw === undefined) F.yaw = Math.atan2(F.f[2], F.f[0]);
  F.pit = F.pit || 0;
  F.om = 0;
  F.pr = 0;
  F.vy = F.yaw;
  F.vp = 0;
  F.lookTimer = rn() * 0.15;
  F.heat = rn() * 9;
};
// ---- how each species swims. oc: constant share of the tail, hz: tail beats per second, pr: pectoral fin beats, pa: their amplitude, roll: rocking of the head, sk: how much it alternates strokes and gliding
const SWIM_STYLES = [
  { oc: 0.2, hz: 1.9, pr: 1.7, pa: 1, roll: 0.26, sk: 0.45 },
  { oc: 0.56, hz: 2.8, pr: 2.7, pa: 0.85, roll: 0.95, sk: 0.25 },
  { oc: 0.22, hz: 1.8, pr: 2.0, pa: 1, roll: 0.2, sk: 0.4 },
  { oc: 0.26, hz: 2.2, pr: 1.7, pa: 0.8, roll: 0.3, sk: 0.5 },
  { oc: 0.16, hz: 4.6, pr: 3.2, pa: 0.7, roll: 0.3, sk: 1 },
  { oc: 0.18, hz: 4.2, pr: 2.8, pa: 0.6, roll: 0.3, sk: 1 },
  { oc: 0.14, hz: 3.2, pr: 3.4, pa: 1.1, roll: 0.45, sk: 0.7 },
  { oc: 0.24, hz: 1.7, pr: 1.6, pa: 0.9, roll: 0.28, sk: 0.45 }, // emperor angelfish
  { oc: 0.2, hz: 2, pr: 2.1, pa: 1, roll: 0.22, sk: 0.4 }, // powder blue tang
  { oc: 0.12, hz: 1.8, pr: 1.9, pa: 1.2, roll: 0.3, sk: 0.5 }, // parrotfish
  { oc: 0.2, hz: 1.5, pr: 1.1, pa: 0.9, roll: 0.2, sk: 0.2 }, // grouper
  { oc: 0.12, hz: 1.0, pr: 0.5, pa: 1, roll: 0.12, sk: 0.05 }, // lionfish
  { oc: 0.5, hz: 2.6, pr: 0.2, pa: 0.15, roll: 0.1, sk: 0.3 }, // jack
  { oc: 0.18, hz: 4.2, pr: 3, pa: 0.7, roll: 0.3, sk: 1 }, // anthias
  { oc: 0.18, hz: 4, pr: 3, pa: 0.7, roll: 0.3, sk: 1 },
];
// tail stroke: a series of beats speeds up, then the body stiffens and glides. Returns a multiple of the target speed
function stroke(F, dt, vd, e) {
  const q = SWIM_STYLES[F.d.numParam || 0] || SWIM_STYLES[0],
    kl = Math.sqrt(F.d.sizeF);
  F.am = F.am || 0;
  F.zb = F.zb || 0;
  F.kl = (F.kl || 0) - dt;
  if (F.zb > 0) F.zb -= dt;
  else if (F.kl < 0 && (vd > F.v * 1.28 + 0.4 || Math.abs(e) > 0.95 || vd > 6.5 * kl || rn() < dt * q.sk * 0.9)) {
    F.zb = (1 + Math.floor(rn() * 3) + (vd > 8 * kl ? 2 : 0)) / q.hz;
    F.kl = F.zb + 0.35 + (rn() * 1.3) / (0.4 + q.sk);
  }
  const c = F.zb > 0 ? Math.min(1.1, 0.72 + 0.05 * Math.max(0, vd / kl)) : q.oc * Math.min(1.2, 0.45 + F.v / (5 * kl));
  F.am += (c - F.am) * (1 - Math.exp(-dt * (c > F.am ? 9 : 3.2)));
  return F.zb > 0 ? 1 + 0.34 * q.sk + 0.08 : 1 - 0.24 * q.sk;
}
function swimming(F) {
  const q = SWIM_STYLES[F.d.numParam || 0] || SWIM_STYLES[0],
    ak = Math.min(1, F.v / (6 * Math.sqrt(F.d.sizeF))),
    am = F.am || 0;
  F.SWIM = [
    F.tail,
    am,
    F.ot,
    q.pa * clampTo(0.25, 1, (0.45 + 0.6 * ak) * (1 - 0.65 * Math.max(0, am - 0.4))) + (F.brake || 0) * 0.2,
  ];
  F.OH = [F.oh || 0, F.oo || 0, q.roll, 1.45 * (1 - ss(0.15, 0.6, ak))];
}
// The choice of direction runs for every fish at every step and tries up to 17 directions. Where everybody will be in a moment does not
// depend on the direction being tried, so it is computed once beforehand.
const CHOICE_T = [0.5, 1.5, 2.8, 4.2],
  CHOICE_TH = [0.8, 2.2],
  CHOICE_NEAR = [3, 1.8, 0.8],
  CHOICE_V = [2.8, 1.2, 0.4],
  CHOICE_FAR = [0, 0, 0],
  CHOICE_R = []; // neighbours: [fish, reach, 4× (x, y, z, distance from the eye)]
function directionChoice(F, g, opt) {
  const v = Math.max(F.v, 2),
    needed = F.len * 0.65 + (opt.tight ? 0.2 : F.atHome ? 2.6 : 1.5);
  let best = -1e9;
  const gy = Math.atan2(g[2], g[0]),
    gp = clampTo(-0.42, 0.42, Math.asin(clampTo(-1, 1, g[1])));
  const P0 = F.p[0],
    P1 = F.p[1],
    P2 = F.p[2],
    farther = CHOICE_FAR,
    anemone = ANEMONE.v && !F.atHome && !F.small && !opt.toTask && FISH.some((G) => G.atHome);
  farther[0] = F.len * 1.05;
  farther[1] = F.len * 2.1 + v * 0.4;
  farther[2] = F.len * 3 + v * 1.1;
  let neighborCount = 0;
  for (const G of FISH) {
    if (G === F || G.outside || together(F, G)) continue;
    const R = (CHOICE_R[neighborCount++] ||= { G, m: 0, x: [0, 0, 0, 0], y: [0, 0, 0, 0], z: [0, 0, 0, 0] });
    R.G = G;
    R.m = (F.len + G.len) * 1.15;
    for (let i = 0; i < 4; i++) {
      R.x[i] = G.p[0] + G.f[0] * G.v * CHOICE_T[i];
      R.y[i] = G.p[1] + G.f[1] * G.v * CHOICE_T[i];
      R.z[i] = G.p[2] + G.f[2] * G.v * CHOICE_T[i];
    }
  }
  const tryIt = (y, p) => {
    const cp = Math.cos(p),
      dx = Math.cos(y) * cp,
      dy = Math.sin(p),
      dz = Math.sin(y) * cp;
    let s =
      1.5 * (dx * g[0] + dy * g[1] + dz * g[2]) -
      0.2 * Math.abs(angleOf(y - F.yaw)) -
      0.1 * Math.abs(angleOf(y - F.vy)) -
      (opt.toTask ? 0 : 0.28 * Math.abs(dz));
    for (let i = 0; i < 3; i++) {
      const o = clearance(P0 + dx * farther[i], P1 + dy * farther[i], P2 + dz * farther[i]);
      if (o < needed) s -= (1 - o / needed) * CHOICE_NEAR[i];
      if (o < 0) s -= CHOICE_V[i];
    }
    for (let j = 0; j < neighborCount; j++) {
      const R = CHOICE_R[j],
        G = R.G,
        m3 = R.m;
      for (let i = 0; i < 4; i++) {
        const t = CHOICE_T[i],
          x = P0 + dx * v * t,
          yy = P1 + dy * v * t,
          z = P2 + dz * v * t,
          X = R.x[i],
          Y = R.y[i],
          Z = R.z[i],
          d = Math.abs(x - X) < m3 && Math.abs(z - Z) < m3 ? Math.hypot(x - X, (yy - Y) * 1.25, z - Z) : m3;
        if (d < m3) s -= (1 - d / m3) * Math.max(0.3, 1.9 - t * 0.4);
        const a = EYE[2] - z,
          b = EYE[2] - Z;
        if (a > 8 && b > 8 && !opt.invitedFish) {
          const r = (F.len / a + G.len / b) * 1.2,
            u = (x - EYE[0]) / a - (X - EYE[0]) / b,
            q = Math.abs(u) < r ? Math.hypot(u, ((yy - EYE[1]) / a - (Y - EYE[1]) / b) * 1.45) : r;
          if (q < r) s -= (1 - q / r) * (2.3 - t * 0.35) * (G.atHome && !F.atHome ? 1.3 : 1);
        }
      }
    }
    if (!F.small && !opt.invitedFish)
      for (const h of SCHOOLS) {
        if (!h.V || h.deepColor || (h.F[0].outside && h.F.at(-1).outside)) continue;
        for (const t of CHOICE_TH) {
          const X = (F.p[0] + dx * v * t - h.V.p[0] - h.V.f[0] * h.V.v * t) / (h.R[0] + F.len),
            Y = (F.p[1] + dy * v * t - h.V.p[1]) / (h.R[1] + F.len),
            Z = (F.p[2] + dz * v * t - h.V.p[2] - h.V.f[2] * h.V.v * t) / (h.R[2] + F.len),
            d = Math.hypot(X, Y, Z);
          if (d < 1.15) s -= (1.15 - d) * 1.5;
        }
      }
    if (HOST && HOST.who == 'turtle' && !F.small) {
      const t = 1.4,
        d = Math.hypot(
          F.p[0] + dx * v * t - HOST.p[0],
          F.p[1] + dy * v * t - HOST.p[1],
          F.p[2] + dz * v * t - HOST.p[2],
        ),
        m = 25 + F.len;
      if (d < m) s -= (1 - d / m) * 2.6;
    }
    if (anemone) {
      const t = 1.8,
        x = F.p[0] + dx * v * t,
        yy = F.p[1] + dy * v * t,
        z = F.p[2] + dz * v * t,
        q = Math.hypot(
          (x - EYE[0]) / (EYE[2] - z) - (ANEMONE.p[0] - EYE[0]) / (EYE[2] - ANEMONE.p[2]),
          (yy - EYE[1]) / (EYE[2] - z) - (ANEMONE.p[1] + 9 - EYE[1]) / (EYE[2] - ANEMONE.p[2]),
        ),
        r = 0.17;
      if (q < r) s -= (1 - q / r) * 1.9;
    }
    if (s > best) {
      best = s;
      F.vy = y;
      F.vp = p;
    }
  };
  tryIt(gy, gp);
  for (const a of FAN) {
    tryIt(F.yaw + a, gp);
    if (Math.abs(a) < 1.2) tryIt(F.yaw + a, gp > 0.1 ? gp - 0.35 : gp + 0.35);
  }
}
// soft border of the reef: a fish does not get deep behind the rock or above the surface
function boundary(F, w) {
  if (F.outside || F.leaving || (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && F.filmTarget)) return; // where a fish led by the film may go is decided by the script
  const p = F.p;
  if (p[0] > 30) w[0] -= Math.min(5, (p[0] - 30) * 1.5);
  else if (p[0] < -60 && F.n != 'jack') w[0] += Math.min(5, (-60 - p[0]) * 1.5);
  if (p[1] > 42) w[1] -= Math.min(5, (p[1] - 42) * 1.5);
  else if (p[1] < -140) w[1] += Math.min(5, (-140 - p[1]) * 1.5);
  if (p[2] > 30) w[2] -= Math.min(5, (p[2] - 30) * 1.5);
  else if (p[2] < -44) w[2] += Math.min(5, (-44 - p[2]) * 1.5);
}
// ---------- stuck at an obstacle: a fish that hardly moves at a rock or coral backs off and turns smoothly elsewhere.
// Position samples every 0.15 s cover 0.6 s; one that only jitters from place to place between branches is recognised after 1.5 s.
const STUCK_DT = 0.15,
  STUCK_N = 11,
  STUCK_WINDOWS = [4, 10],
  STUCK_ATTEMPT = 0.3;
function stuckNear(F, o) {
  if (F.touchT !== undefined && T - F.touchT < 0.9) return true;
  if (o !== undefined && o < F.len * 0.9 + 1.2) return true;
  if (F.fromFrom !== undefined && F.fromFrom < F.len * 0.9 + 1.2) return true;
  return false;
}
// how many obstacles the body has in its way in direction s: it moves the real outline of the fish through the real branches and rock as a dry run.
// clearance() knows a coral only as a ball, so between the branches it does not know the way out. The body is turned along the direction as it will swim
// when backing off, or when it swims backwards (backward) it stays turned as it is
function stuckPath(F, s, backward) {
  const L = F.len * 1.2 + 3,
    N = 9,
    heading = !backward && Math.hypot(s[0], s[2]) > 0.3 ? Math.atan2(s[2], s[0]) : F.yaw,
    pitch = backward ? F.pit : clampTo(-0.45, 0.45, Math.asin(clampTo(-1, 1, s[1]))),
    G = bodyV(F, F.p, heading, pitch);
  let c = 0;
  const addHit = (g) => {
    if (touchU(g, 0.05)) c += Math.min(1.5, -REEF_CONTACT.m) + 0.15;
  };
  // before the fish swims off along the direction, it has to turn to it on the spot, and between branches that often cannot be done
  if (!backward) {
    const e = angleOf(heading - F.yaw);
    for (const k of [0.35, 0.7, 1]) addHit(bodyV(F, F.p, F.yaw + e * k, F.pit + (pitch - F.pit) * k));
  }
  for (let i = 1; i <= N; i++) {
    G.p = addScaled(F.p, s, (L * i) / N);
    addHit(G);
  }
  return c;
}
// the freest direction from the place where the fish got stuck; it avoids directions already tried in vain. backward: it gets out only when it does not turn
function stuckDir(F, worst0) {
  const p = F.p,
    f = F.f || [1, 0, 0],
    len = F.len || 3,
    bodyShape = F.droplets && COLLIDERS && F.touchT !== undefined && T - F.touchT < 0.9,
    n = F.endN && F.touchT !== undefined && T - F.touchT < 0.8 ? F.endN : null;
  const mayReverse = !F.small && !worst0 && T > (F.reverseT || 0); // swimming backwards is tried once, the second time the fish already turns
  let b = [-f[0], -f[1], -f[2]],
    bs = -1e9,
    bestBackward = false;
  const trial = (dx, dy, dz) => {
    const l = Math.hypot(dx, dy, dz) || 1;
    dx /= l;
    dy /= l;
    dz /= l;
    let s = (-dx * f[0] - dy * f[1] - dz * f[2]) * 0.7;
    let backward = false;
    if (bodyShape) {
      const turning = stuckPath(F, [dx, dy, dz]),
        straight = turning > 0 && mayReverse ? stuckPath(F, [dx, dy, dz], true) + 0.1 : 1e9;
      backward = straight < turning;
      s -= Math.min(turning, straight) * 4;
    }
    if (!bodyShape && n) s += (dx * n[0] + dy * n[1] + dz * n[2]) * 2;
    for (const t of [len * 0.8, len * 1.8, len * 3.5]) {
      const o = clearance(p[0] + dx * t, p[1] + dy * t, p[2] + dz * t);
      s += Math.min(o, 6) * (bodyShape ? 0.3 : 0.8);
      if (o < 0.4) s -= bodyShape ? 1 : 3;
    }
    if (worst0) for (const z of worst0) s -= Math.max(0, dx * z[0] + dy * z[1] + dz * z[2] - 0.6) * 20;
    if (s > bs) {
      bs = s;
      bestBackward = backward;
      b = [dx, dy, dz];
    }
  };
  trial(-f[0], -f[1], -f[2]);
  const g = grad(...p);
  if (g[0] || g[1] || g[2]) trial(g[0], g[1], g[2]);
  if (n) trial(n[0], n[1], n[2]);
  trial(0, 1, 0);
  for (const pt of [0, 0.7, -0.7])
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283,
        cp = Math.cos(pt);
      trial(Math.cos(a) * cp, Math.sin(pt), Math.sin(a) * cp);
    }
  if (bestBackward) F.reverseT = T + 8;
  return { s: b, backward: bestBackward };
}
function makeStuck(F) {
  if (F.slip) return;
  F.slip = {
    t: 0,
    to: 1.5,
    ...stuckDir(F),
    vainly: [],
    time: 0,
    p0: [F.p[0], F.p[1], F.p[2]],
  };
  F.lookTimer = 0;
  if (!F.small && !F.rockAction && !F.client && !F.zr && !F.atHome) {
    F.target = null;
    F.deadline = 0;
  }
}
// the next direction of retreat: when the fish has not moved, it picks again from where it is and leaves out the vain directions
function stuckTurn(F) {
  const U = F.slip;
  U.vainly.push(U.s);
  if (U.vainly.length > 3) U.vainly.shift();
  Object.assign(U, stuckDir(F, U.vainly));
}
// time of the retreat: watches whether the fish really backs off; returns true when the retreat has just ended
function stuckRetreat(F, dt) {
  const U = F.slip,
    again = () => {
      U.p0 = [F.p[0], F.p[1], F.p[2]];
      U.time = 0;
    };
  U.t += dt;
  U.time += dt;
  const touch = F.touchT !== undefined && T - F.touchT < 0.35;
  if (U.time >= 0.45) {
    if (touch && dist(F.p, U.p0) < 0.25 * (F.rate || 4) * U.time) stuckTurn(F);
    else if (U.backward && !touch) U.backward = false; // it has backed out, now it can turn
    again();
  }
  if (U.t < U.to) return false;
  if ((U.wheelBy || 0) < 2 && stuckNear(F)) {
    if (touch) stuckTurn(F);
    U.t = 0;
    U.wheelBy = (U.wheelBy || 0) + 1;
    again();
    return false;
  }
  F.slip = null;
  F.pN = 0;
  F.pT = 0;
  return true;
}
// on a real contact the retreat turns away from the surface (the real shape of the coral, not just an approximate ball)
function retreatDirection(F) {
  const s = F.slip.s;
  let x = s[0],
    y = s[1],
    z = s[2];
  if (F.endN && F.touchT !== undefined && T - F.touchT < 0.25) {
    const n = F.endN,
      d = x * n[0] + y * n[1] + z * n[2];
    if (d < 0.15) {
      const k = 0.15 - d;
      x += n[0] * k;
      y += n[1] * k;
      z += n[2] * k;
    }
  }
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}
function stuckMove(F, dt, rate, close) {
  if (F.slip) return false;
  let P = F.stuckSamples;
  if (!P) P = F.stuckSamples = new Float32Array(STUCK_N * 3);
  if (F.pLast === undefined || T - F.pLast > Math.max(dt * 1.6, 0.05)) {
    F.pN = 0;
    F.pT = 0;
  }
  F.pLast = T;
  F.pT = (F.pT || 0) + dt;
  if (F.pT < STUCK_DT) return false;
  F.pT = 0;
  const n = F.pN || 0,
    i = (n % STUCK_N) * 3;
  P[i] = F.p[0];
  P[i + 1] = F.p[1];
  P[i + 2] = F.p[2];
  for (const m of STUCK_WINDOWS) {
    if (n < m || !close) break;
    const j = ((n - m) % STUCK_N) * 3,
      d = Math.hypot(F.p[0] - P[j], F.p[1] - P[j + 1], F.p[2] - P[j + 2]);
    if (d < STUCK_ATTEMPT * rate * STUCK_DT * m) {
      F.pN = 0;
      F.pT = 0;
      makeStuck(F);
      return true;
    }
  }
  F.pN = n + 1;
  return false;
}
// the lunge or dash is over but its speed remains: the water damps it within two seconds, as fast as the dash itself.
// Neither ordinary swimming nor a fright (13 cm/s) goes over this limit, swimTo() slows that down gradually.
function runOut(F, dt, rate) {
  const calm = Math.max(14, rate * 1.5);
  if (F.v > calm) F.v = calm + (F.v - calm) * Math.exp(-dt * 2.6);
}
// one step of swimming to a target; returns the distance
function swimTo(F, c, dt, rate, opt = {}) {
  prepareFish(F);
  const maySlip = !F.rockAction && !F.client && !F.zr && !F.atHome;
  if (F.slip && stuckRetreat(F, dt)) {
    F.lookTimer = 0;
    if (maySlip) {
      F.target = null;
      F.deadline = 0;
    }
  }
  if (!F.slip && maySlip) stuckMove(F, dt, rate, stuckNear(F));
  const d = c.map((v, i) => v - F.p[i]),
    l = Math.hypot(...d) || 1e-3;
  if (F.slip) {
    const s = retreatDirection(F);
    F.vy = F.slip.backward ? F.yaw : Math.atan2(s[2], s[0]);
    F.vp = F.slip.backward ? F.pit : clampTo(-0.45, 0.45, Math.asin(clampTo(-1, 1, s[1])));
  } else {
    F.lookTimer -= dt;
    if (F.lookTimer < 0) {
      F.lookTimer = (0.13 + rn() * 0.05) * (F.farther ? 3 : SAVING.lookout);
      directionChoice(
        F,
        d.map((v) => v / l),
        opt,
      );
    }
  }
  const small = Math.sqrt(0.5 / Math.max(0.2, F.d.sizeF)),
    e = angleOf(F.vy - F.yaw),
    nearby = F.touchT !== undefined ? T - F.touchT < 0.6 : false,
    nearEye = F.fromFrom !== undefined && F.fromFrom < F.len * 0.7 + 1.5,
    omM = (opt.toTask ? 1.25 : 0.8) * small * (F.slip ? 5.5 : (nearby || nearEye) && Math.abs(e) > 0.5 ? 1.6 : 1),
    targetO = clampTo(-omM, omM, e * 1.35);
  F.om += (targetO - F.om) * (1 - Math.exp(-dt * (F.slip ? 5 : 3)));
  F.yaw = angleOf(F.yaw + F.om * dt);
  const cp = clampTo(-0.45, 0.45, (F.vp - F.pit) * 1.3);
  F.pr += (cp - F.pr) * (1 - Math.exp(-dt * 2.8));
  F.pit = clampTo(-0.45, 0.45, F.pit + F.pr * dt);
  F.heat += dt;
  const breath = 1 + 0.16 * Math.sin(F.heat * 0.9) + 0.1 * Math.sin(F.heat * 0.37 + 2);
  let vz = rate * breath * (1 - 0.42 * Math.min(1, Math.abs(e) / 1.6));
  if (F.slip)
    vz *= F.slip.backward ? Math.max(0, dot(F.f, F.slip.s)) : clampTo(0.08, 1, 0.15 + 0.85 * Math.max(0, Math.cos(e)));
  const vd = vz * stroke(F, dt, vz, e);
  F.wants = e;
  runOut(F, dt, rate);
  F.v += clampTo(-4.5 * dt, 3.6 * dt, (vd - F.v) * (1 - Math.exp(-dt * (F.zb > 0 ? 2.6 : 0.9))));
  finishMove(F, dt);
  return l;
}
// staying in place with a gentle sway: the pectoral fins adjust the position, not a jump
function hover(F, c, yaw, dt, mx = 3, na = 0) {
  prepareFish(F);
  const e = angleOf(yaw - F.yaw);
  F.om += (clampTo(-0.7, 0.7, e * 1.1) - F.om) * (1 - Math.exp(-dt * 2.5));
  F.yaw = angleOf(F.yaw + F.om * dt);
  F.pr += (clampTo(-0.3, 0.3, na - F.pit) - F.pr) * (1 - Math.exp(-dt * 2.5));
  F.pit += F.pr * dt;
  F.vy = F.yaw;
  F.v += (0.35 - F.v) * (1 - Math.exp(-dt * 1.6));
  const d = c.map((v, i) => v - F.p[i]),
    l = Math.hypot(...d) || 1,
    v = Math.min(mx, l * 0.8);
  F.dr = F.dr || [0, 0, 0];
  for (let i = 0; i < 3; i++) F.dr[i] += ((d[i] / l) * v - F.dr[i]) * (1 - Math.exp(-dt * 1.6));
  finishMove(F, dt);
  return l;
}
function finishMove(F, dt) {
  const cp = Math.cos(F.pit);
  F.f = [Math.cos(F.yaw) * cp, Math.sin(F.pit), Math.sin(F.yaw) * cp];
  F.dr = F.dr || [0, 0, 0];
  const w = [0, 0, 0];
  const o = clearance(...F.p),
    mm = F.len * 0.45 + 0.5;
  F.fromFrom = o;
  // beforehand it is only pushed away; what really touches is handled by spacing(). Whoever rushes blindly does not dodge
  const blind = ACTION && ACTION.F === F && ACTION.blind;
  if (o < mm && !blind) {
    const g = F.slip ? F.slip.s : grad(...F.p),
      s = Math.min(5, (mm - o) * 2.2);
    for (let i = 0; i < 3; i++) w[i] += g[i] * s;
  }
  if (F.slip) {
    const s = retreatDirection(F);
    for (let i = 0; i < 3; i++) w[i] += s[i] * clampTo(2.4, 5, (F.rate || 0) * 0.8);
  }
  for (const G of FISH)
    if (G !== F && !G.outside && !blind && !F.chase && !together(F, G)) {
      const m = (F.len + G.len) * 0.78;
      if (farAway(F.p, G.p, m)) continue;
      const q = F.p.map((v, i) => v - G.p[i]),
        d = Math.hypot(...q) || 1;
      if (d < m) for (let i = 0; i < 3; i++) w[i] += (q[i] / d) * Math.min(4, (m - d) * 1.3);
    }
  boundary(F, w);
  const vm = Math.hypot(...w),
    k = vm > 5 ? 5 / vm : 1;
  for (let i = 0; i < 3; i++) {
    F.dr[i] += (w[i] * k - F.dr[i]) * (1 - Math.exp(-dt * 3));
    F.p[i] += (F.f[i] * F.v + F.dr[i]) * dt;
  }
  F.ot += (clampTo(-0.42, 0.42, F.om * 0.3) - F.ot) * (1 - Math.exp(-dt * 4));
}
// the next target lies roughly ahead of the fish, away from the others and with a free way
function newTarget(F) {
  prepareFish(F);
  const vz = F.framing || T < F.invited;
  F.framing = false;
  F.grazing = false;
  if (F.atHome) {
    const D = FISH.filter((G) => G.atHome),
      di = D.indexOf(F),
      K = [
        [-8, 8.5],
        [7, 10.5],
        [0, 16],
        [-1, 4.5],
      ][di % 4];
    let b = null,
      bs = -1e9;
    for (let i = 0; i < 10; i++) {
      const a = rn() * 6.283,
        r = (1 + rn() * 4) * (1 - 0.4 * STORM),
        kk =
          (isAfraid(F) ? 0.5 : F.needState.wants == 'hunger' ? 1.2 : 1) *
          (1 - 0.35 * STORM) *
          (1 - 0.4 * (L.night || 0)) *
          (0.42 + 0.58 * eS(0.15, 0.9, ECO.a)),
        p = [
          ANEMONE.p[0] + K[0] * kk + Math.cos(a) * r,
          ANEMONE.p[1] + K[1] * kk + Math.sin(a) * r * 0.5,
          ANEMONE.p[2] + Math.sin(a) * r * 0.7 + 4,
        ];
      let s = -Math.abs(angleOf(Math.atan2(p[2] - F.p[2], p[0] - F.p[0]) - F.yaw)) * 0.5 + rn();
      for (const G of FISH) if (G !== F && G.atHome && G.target) s += Math.min(1.5, dist(p, G.target) / 6);
      if (s > bs) {
        bs = s;
        b = p;
      }
    }
    F.target = b;
    F.deadline = 7 + rn() * 4;
    return;
  }
  if (T < F.invited && !seeEachOther(F)) {
    // an invited fish first heads for the middle of the picture, where there is most room in front of the wall
    let bo = -1e9;
    for (let i = 0; i < 16; i++) {
      const p = [EYE[0] + rn() * 8 - 3, EYE[1] - 2.5 + (rn() - 0.5) * 12, rn() * 14],
        o = Math.min(F.len * 1.5, clearance(...p));
      if (o > bo) {
        bo = o;
        F.target = p;
      }
    }
    F.deadline = 12;
    F.retargetT = 0;
    return;
  }
  let [y0, y1] = F.bandRange;
  // whoever is troubled by parasites stays near the cleaner until its turn comes
  if (F.needState.wants == 'parasites' && !vz && STATIONS) {
    const p = STATIONS.p.map((v, i) => v + STATIONS.n[i] * (F.len * 1.5 + 9) + (rn() - 0.5) * [26, 14, 12][i]);
    if (clearance(...p) > F.len * 0.9 && dist(p, F.p) > F.len * 1.6) {
      F.target = p;
      F.deadline = 10 + rn() * 6;
      F.retargetT = 0;
      return;
    }
  }
  y1 = Math.max(y0 + 14, y1 - 26 * STORM);
  if (LURE && !vz && !F.grazing && rn() < 0.55) {
    const p = LURE.p.map((v, i) => v + (rn() - 0.5) * [16, 8, 8][i]);
    if (clearance(...p) > F.len * 0.9 && dist(p, F.p) > F.len * 1.6) {
      F.target = p;
      F.deadline = 10 + rn() * 6;
      F.retargetT = 0;
      return;
    }
  }
  if (vz) {
    y0 = clampTo(F.bandRange[0] - 20, F.bandRange[1], EYE[1] - 12);
    y1 = clampTo(y0 + 4, F.bandRange[1] + 6, EYE[1] + 6);
  }
  const halfTime = clampTo(12, 27, (cv.width / cv.height) * 20);
  let b = null,
    bs = -1e9,
    bp = false;
  // a hungry fish heads to the rock for food almost every time, a full one only now and then
  const eats = rn() < (F.needState.wants == 'hunger' ? 0.9 : F.n == 'butterflyfish' ? 0.2 : 0.1 + 0.35 * (1 - ECO.s)),
    aspect = cv.width / cv.height,
    inView = (p) => Math.abs(p[1] - EYE[1] + 2.5) < 20 && Math.abs(p[0] - EYE[0] + 1) < 21 * aspect + 5,
    crowded =
      !vz &&
      FISH.filter((G) => G !== F && !G.atHome && !G.cleaned && inView(G.target || G.p)).length >=
        Math.round(clampTo(2, 4, 1.2 + aspect * 1.7)); // only as many large fish in the shot as comfortably fit

  for (let i = 0; i < 34; i++) {
    const p = vz
        ? [EYE[0] - 3 + (rn() * 2 - 1) * halfTime, y0 + rn() * (y1 - y0), -14 + rn() * 30]
        : [
            -46 + 24 * STORM + rn() * (66 - 24 * STORM),
            clampTo(y0, y1, F.p[1] + (rn() - 0.5) * (crowded ? 64 : 30)),
            -24 + rn() * 44,
          ],
      o = clearance(...p),
      band = eats && i < 20;
    if (band ? o < F.len * 0.7 || o > F.len * 1.15 : o < F.len + 2.5 || o > 50 - 24 * STORM) continue;
    const q = p.map((v, k) => v - F.p[k]),
      l = Math.hypot(...q);
    if (l < F.len * 2.5) continue;
    let s =
      rn() * 0.7 -
      Math.abs(angleOf(Math.atan2(q[2], q[0]) - F.yaw)) * 0.42 -
      Math.abs(l - 30) * 0.012 -
      (Math.abs(q[1]) / l) * 0.5 +
      (band ? 0.8 : 0);
    const width = F.len * 0.7 + 0.6; // the passage has to be wider than the body, otherwise the target lies in a narrow crevice
    for (const t of [0.22, 0.44, 0.66, 0.84, 0.94])
      if (clearance(F.p[0] + q[0] * t, F.p[1] + q[1] * t, F.p[2] + q[2] * t) < width * (t < 0.9 ? 1 : 0.75)) {
        s -= 12;
        break;
      }
    for (const G of FISH)
      if (G !== F) {
        const c = G.target || G.p,
          a = Math.hypot(p[0] - c[0], (p[1] - c[1]) * 1.2);
        if (a < 24) s -= (1 - a / 24) * 1.1;
      }
    if (crowded && inView(p)) s -= 2.2;
    if (HUNT && HUNT.place && dist(p, HUNT.place) < 20) s -= 2.5; // the others avoid a hunt
    if (ANEMONE.v) {
      const a = Math.hypot(p[0] - ANEMONE.p[0], p[1] - ANEMONE.p[1] - 8);
      if (a < 19) s -= 1.6;
    }
    if (s > bs) {
      bs = s;
      b = p;
      bp = band;
    }
  }
  F.target = b || [-30, clampTo(y0, y1, F.p[1]), 8];
  F.grazing = bp && !!b;
  F.deadline = 12 + rn() * 8;
  F.retargetT = 0;
}
const ringShape = (F, c, i, n, r, dt, rate) => {
  const a = T * 0.24 + (i / n) * 6.283,
    k = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.62, c[2] + Math.sin(a + 1) * r * 0.35],
    k2 = [c[0] + Math.cos(a + 0.42) * r, c[1] + Math.sin(a + 0.42) * r * 0.62, c[2] + Math.sin(a + 1.42) * r * 0.35],
    l = dist(k, F.p);
  swimTo(F, k2, dt, l > 14 ? rate * 1.9 : clampTo(1.6, rate * 1.4, r * 0.24 + l * 0.35), { toTask: 1 });
};
function liveFish(F, dt) {
  FOREIGN = !F.atHome;
  if (F.caught) return;
  const night = L.night || 0,
    ti = (1 - 0.5 * night) * (1 - 0.25 * STORM) * (0.8 + 0.26 * ECO.s) * weakness(F);
  F.devours = false;
  if (liveHit(F, dt)) return;
  if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && F.filmTarget && !(HUNT && HUNT.D === F)) {
    const l = dist(F.filmTarget, F.p);
    if (l > F.len * 0.6 + 1.2) swimTo(F, F.filmTarget, dt, F.filmSpeed || F.rate, { toTask: 1, invitedFish: 1 });
    else hover(F, F.filmTarget, F.yaw || 0, dt, 2.5);
    drive(F, dt);
    return;
  }
  if (INTRO && F == FISH[0]) {
    const c = [
        EYE[0] - 2 + Math.sin(T * 0.35) * 1.6,
        EYE[1] - 1.8 + Math.sin(T * 0.7) * 0.5,
        clampTo(20, 34, 20 + (cv.width / cv.height) * 9),
      ],
      l = dist(c, F.p);
    if (l > 10) swimTo(F, c, dt, 8, { toTask: 1 });
    else hover(F, c, 0.42 + Math.sin(T * 0.4) * 0.22, dt);
    drive(F, dt, 1.6);
    return;
  }
  if (SHOWCASE && !INTRO && !CALLER && F == FISH[0] && !FOOD_GRAINS.length) {
    keepShowing(F, dt);
    return;
  }
  {
    const o = shouldLeave(F);
    if (o != !!F.leaving) {
      F.leaving = o;
      F.target = null;
      if (typeof creatureLeaveChange == 'function') creatureLeaveChange(F, o);
    }
    if (!o && F.outside && F.n != 'jack') {
      F.p = [-100, clampTo(-96, 16, (F.bandRange[0] + F.bandRange[1]) / 2), -40];
      F.yaw = F.vy = 0.3;
    }
    if (o) {
      if (!F.outside) {
        if (F.p[0] < -94) F.outside = true;
        else {
          // a guest is often deep between the corals, so it first gets in front of the wall into open water
          const out = F.host && F.p[0] > -45;
          swimTo(
            F,
            out ? [-60, clampTo(-100, 20, F.p[1]), 14] : [-112, clampTo(-100, 20, F.p[1]), -44],
            dt,
            F.rate * 1.35,
            {
              toTask: 1,
            },
          );
          drive(F, dt);
        }
      }
      return;
    }
    if (F.n != 'jack') F.outside = false;
  }
  if (F.predatory && livePredator(F, dt)) return;
  if (F.flee) {
    F.flee.t += dt;
    rotateTo(F, F.flee.v, dt, 16);
    F.v = 75 * Math.exp(-F.flee.t * 2.4);
    if (clearance(...addScaled(F.p, F.f, F.len)) < F.len * 0.3) F.v *= 0.2;
    F.p = addScaled(F.p, F.f, F.v * dt);
    if (F.flee.t > 1) F.flee = F.target = null;
    drive(F, dt);
    return;
  }
  // food: every grain has at most one fish after it, the others find another one or stay out of it
  // a hungry one sees it from further away and eats more, a frightened one does not think of it
  const hunger = F.needState.hunger;
  let z = null,
    zd = (F.atHome ? 24 : 44 + 30 * (1 - ECO.s)) * (0.7 + 0.6 * hunger);
  for (const q of FOOD_GRAINS) {
    if (isAfraid(F)) break;
    if (q.gone || (q.who && q.who !== F && q.who.zr === q)) continue;
    const d = Math.hypot(q.p[0] - F.p[0], (q.p[1] - F.p[1]) * 1.2, q.p[2] - F.p[2]) * (q === F.zr ? 0.6 : 1);
    if (d < zd && clearance(...q.p) > F.len * 0.3) {
      zd = d;
      z = q;
    }
  }
  if (F.zr && F.zr !== z) F.zr = null;
  if (z && (F.satiation || 0) < (1.4 + (F.atHome ? 0 : 1) + 2.6 * (1 - ECO.s)) * (0.6 + 0.8 * hunger)) {
    z.who = F;
    F.zr = z;
    F.devours = true;
    const u = F.p.map((v, i) => v + F.f[i] * F.len * 0.92),
      d = dist(u, z.p);
    swimTo(F, z.p, dt, clampTo(2.2, F.rate * 1.9, 1.8 + zd * 0.32), { toTask: 1, tight: 1 });
    if (d < 1.7 + 0.5 * F.d.sizeF) {
      z.gone = true;
      F.zr = null;
      F.satiation = (F.satiation || 0) + 1;
      needReduce(F, 'hunger', 0.15);
      F.target = null;
      if (typeof creatureFood == 'function') creatureFood(F);
    }
    drive(F, dt);
    return;
  }
  F.clearWay = CALLER ? F.clearWay : undefined;
  if (liveBehavior(F, dt)) return;
  if (!F.target) newTarget(F);
  const l = dist(F.target, F.p);
  F.deadline -= dt;
  if (F.grazing) {
    const u = F.p.map((v, i) => v + F.f[i] * F.len),
      o = clearance(...u);
    if (F.retargetT || o < 1.1 || l < F.len * 1.1) {
      F.retargetT += dt;
      F.vp = -0.26 + 0.16 * Math.sin(F.retargetT * 4.2);
      F.pit += (F.vp - F.pit) * (1 - Math.exp(-dt * 3));
      F.om *= Math.exp(-dt * 4);
      F.v += ((o > 0.9 ? 1.1 : 0.15) - F.v) * (1 - Math.exp(-dt * 3.5));
      finishMove(F, dt);
      if (F.retargetT > 2.4 || o < 0.1) {
        if (F.retargetT > 0.5) {
          needReduce(F, 'hunger', 0.16);
          if (!NO_ALGAE.has(F.n)) ecoGraze(F);
        }
        newTarget(F);
      }
    } else swimTo(F, F.target, dt, clampTo(1.8, F.rate * ti, 1.2 + l * 0.32), { tight: 1 });
  } else {
    const hurry = T < F.invited && !seeEachOther(F); // an invited fish heads straight into the shot: it does not go around schools or places where it would only overlap with another fish in the picture
    swimTo(F, F.target, dt, F.rate * ti * (hurry ? 1.4 : 1), { toTask: hurry, invitedFish: hurry });
    if (l < F.len * 1.5 + 2) newTarget(F);
  }
  if (F.deadline < 0) newTarget(F);
  drive(F, dt);
}
// calling from the menu: the nearest free fish of the species swims into the shot, and when there is none, a new one comes for a visit
const VISIT = 240,
  SPEEDS = { yellowTang: 4.6, blueTang: 6.2, butterflyfish: 3.2, coralButterfly: 4.4, powderTang: 6, parrotfish: 5 };
function summonFish(n) {
  INTRO = false;
  const V = FISH.filter((F, i) => F.n == n && !F.leaving && !F.outside && (F.host || i < shownCount())),
    farther = (F) => dist(F.p, EYE);
  let F = V.filter(freeSlot).sort((a, b) => farther(a) - farther(b))[0];
  if (!F && V.some(seeEachOther)) return; // it is in the shot and busy at the rock or at the cleaner
  if (!F) FISH.push((F = addFish(n, { host: 1, rate: SPEEDS[n], p: [-200, 0, 0] })));
  if (F.host) F.host = T + VISIT;
  F.invited = T + 45;
  F.bandRange = [Math.min(F.bandRange[0], EYE[1] - 16), Math.max(F.bandRange[1], EYE[1] + 8)];
  F.shelterSpot = null;
  F.fellAsleep = false;
  if (!seeEachOther(F)) {
    // starts just past the left edge of the picture, where there is most open water
    FOREIGN = true;
    let b = null,
      bo = -1e9;
    for (let i = 0; i < 24; i++) {
      const z = 2 + rn() * 14,
        p = [EYE[0] - 1.5 - TGX * (EYE[2] - z) - F.len * 1.4, EYE[1] - 2.5 + (rn() - 0.5) * 18, z],
        o = Math.min(F.len * 2, clearance(...p));
      if (o > bo) {
        bo = o;
        b = p;
      }
    }
    prepareFish(F);
    F.p = b;
    F.yaw = F.vy = F.pit = F.om = F.pr = 0;
    F.f = [1, 0, 0];
    F.dr = [0, 0, 0];
    F.v = F.rate;
  }
  newTarget(F);
}
function hostsLeave() {
  for (let i = FISH.length - 1; i >= 0 && FISH[i].host; i--)
    if (FISH[i].outside) {
      FISH[i].zr = null;
      FISH.splice(i, 1);
    }
}
// the tang swims to the new coral; when that is out of the shot, it waits at the edge of the picture and looks that way
function keepShowing(F, dt) {
  const c = SHOWCASE,
    k = c.p.map((v, i) => v + c.u[i] * (c.r * c.v + 5) + (i == 2 ? 6 : 0)),
    dy = k[1] - EYE[1] + 2,
    out = Math.abs(dy) > 15;
  showT += dt;
  if (showT > 240) return showDone();
  if (out) {
    const target = [
        clampTo(EYE[0] - 14, EYE[0] + 8, k[0]),
        EYE[1] - 2 + Math.sign(dy) * (10.5 + 1.8 * Math.sin(T * 0.8)),
        10,
      ],
      l = dist(target, F.p);
    if (l > 9) swimTo(F, target, dt, 7, { toTask: 1 });
    else hover(F, target, Math.cos(F.yaw) > 0 ? 0.1 : 3.04, dt);
  } else {
    const l = dist(k, F.p);
    if (l < 18 && (c.uk = (c.uk || 0) + dt) > 18) return showDone();
    ringShape(F, k, 0, 1, 8, dt, 5);
  }
  F.target = null;
  drive(F, dt, 1);
}
function drive(F, dt, x = 0) {
  const q = SWIM_STYLES[F.d.numParam || 0] || SWIM_STYLES[0];
  if (F.tk !== T) {
    F.tk = T;
    if (F.wants === undefined || F.small) stroke(F, dt, F.v, F.om * 0.6);
  }
  const am = F.am || 0;
  F.tail += dt * 6.283 * q.hz * (0.3 + 0.7 * Math.min(1, am * 1.7));
  F.fl += dt * 6.283 * q.pr * (0.55 + 0.45 * Math.min(1, F.v / 6) + Math.abs(F.om) * 0.25 + x * 0.06);
  F.cf += dt * 2;
  // the head goes into the turn first, the tail catches up
  const c = clampTo(-1, 1, (F.wants === undefined ? F.om * 0.45 : F.wants * 0.55) + F.om * 0.35),
    k = clampTo(-1.15, 1.15, F.om * 1.05);
  F.oh = (F.oh || 0) + (c - (F.oh || 0)) * (1 - Math.exp(-dt * 5));
  F.oo = (F.oo || 0) + (k - (F.oo || 0)) * (1 - Math.exp(-dt * 3));
  F.satiation = Math.max(0, (F.satiation || 0) - dt * 0.035);
  {
    const o = MZ(...F.p),
      h = clampTo(0, 1, -F.p[1] / 90),
      c = 1 - (0.12 + 0.58 * h) * (1 - clampTo(0, 1, (o - 2) / 26));
    F.dark = F.dark ? F.dark + (c - F.dark) * Math.min(1, dt * 1.5) : c;
  }
  if (!F.small) eyeView(F, dt);
  matrix(F);
}
// eyes: they follow food and the finger, otherwise jump elsewhere after a while
function eyeView(F, dt) {
  F.motion = F.motion || [0, 0];
  F.pc = F.pc || [0, 0];
  let c = F.zr && !F.zr.gone ? F.zr.p : HUNT && HUNT.D === F && !HUNT.K.eaten ? HUNT.K.p : CALLER;
  if (!c) {
    let b = 38;
    for (const z of FOOD_GRAINS)
      if (!z.gone) {
        const d = Math.hypot(z.p[0] - F.p[0], z.p[1] - F.p[1], z.p[2] - F.p[2]);
        if (d < b) {
          b = d;
          c = z.p;
        }
      }
  }
  if (c) {
    const d = norm(c.map((v, i) => v - F.p[i] - F.f[i] * F.len * 0.7)),
      m = F.MF,
      k = F.d.sizeF * F.k;
    F.pc = [
      (-(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / k) * 0.17,
      ((d[0] * m[4] + d[1] * m[5] + d[2] * m[6]) / k) * 0.17,
    ];
  } else if ((F.pt = (F.pt || 0) - dt) < 0) {
    F.pt = 0.5 + rn() * 2.6;
    F.pc = rn() < 0.4 ? [-0.05, 0] : [(rn() - 0.62) * 0.26, (rn() - 0.5) * 0.2];
  }
  const r = 1 - Math.exp(-dt * 22);
  for (let i = 0; i < 2; i++) F.motion[i] += (F.pc[i] - F.motion[i]) * r;
}
// school: the leading point swims like a large calm fish, the others keep their places around it and turn with a delay
function liveSchool(h, dtH) {
  const dt = dtH;
  FOREIGN = true;
  const night = L.night || 0;
  const V = h.V || (h.V = { p: [...h.c], f: [1, 0, 0], v: 3, d: { sizeF: 1 }, len: h.R[1] + 1, ot: 0, small: true });
  h.t -= dt;
  if (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && h.filmTarget) {
    h.w = h.filmTarget;
    h.t = 5;
  }
  const farther = h.w ? dist(h.w, V.p) : 0;
  if (!h.w || h.t < 0 || farther < 9) {
    h.t = 16 + rn() * 10;
    const day = h.deepColor && night < 0.5,
      sleeps = !h.deepColor && night > 0.7;
    if (day) h.w = freeSpace([12, -116, -22], 5);
    else if (sleeps) h.w = [-20 + rn() * 20, 14 + rn() * 6, -12 + rn() * 8];
    else {
      let bs = -1e9;
      for (let i = 0; i < 24; i++) {
        const v = h.deepColor ? h.bandRange[1] + 30 * (1 - GLOW) : h.bandRange[1] - 20 * STORM,
          p = [-46 + rn() * 52, h.bandRange[0] + rn() * (v - h.bandRange[0]), -28 + rn() * 30],
          q = p.map((x, k) => x - V.p[k]),
          s =
            Math.min(14, clearance(...p)) * 0.12 -
            Math.abs(angleOf(Math.atan2(q[2], q[0]) - (V.yaw || 0))) * 0.4 -
            Math.abs(q[2]) * 0.02 +
            rn() * 0.6 +
            Math.min(30, Math.hypot(...q)) * 0.02 +
            (h.deepColor ? 0 : swarmUpdate(p) * 1.6);
        if (s > bs) {
          bs = s;
          h.w = p;
        }
      }
    }
  }
  let c = h.w,
    ry = h.rate * 0.72 * (1 - 0.5 * night * (h.deepColor ? 0 : 1));
  if (CALLER && dist(CALLER, V.p) < 75) {
    c = [CALLER[0] - 8, CALLER[1] + 12, CALLER[2] - 14];
    ry *= 1.6;
  }
  swimTo(V, c, dt, dist(c, V.p) < 8 ? 1.4 : ry);
  h.c = V.p;
  for (const [i, F] of h.F.entries()) {
    const dt = animalTime(F, i, dtH);
    if (F.caught || F.waits) continue;
    prepareFish(F);
    const pr = shouldLeave(F, h),
      undetected = HUNT && HUNT.K === F && HUNT.success,
      withoutGrazing = typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && (h.filmNoSleep || F.filmTarget);
    // film shelter: the fish stands in place side on to the camera and only trembles, it does not go round the rock
    if (
      typeof FILM_RUNNING != 'undefined' &&
      FILM_RUNNING &&
      F.filmShelter &&
      F.filmTarget &&
      !F.flee &&
      dist(F.p, F.filmTarget) < 4
    ) {
      const c = F.filmShake || 0;
      hover(
        F,
        [F.filmTarget[0] + Math.sin(T * 1.1) * 0.25, F.filmTarget[1] + Math.sin(T * 0.8 + 1) * 0.2, F.filmTarget[2]],
        0.35 + 0.05 * Math.sin(T * 17) * c,
        dt,
        2.5,
        0.04 * Math.sin(T * 21) * c,
      );
      drive(F, dt, 0.4 + 0.5 * c);
      continue;
    }
    const hn = !pr && !withoutGrazing && !h.deepColor && night > 0.6 && !CALLER && nest(h, F),
      short = !pr && !hn && !CALLER && !undetected && !F.filmTarget && coverPlace(h, F);
    F.sleeps =
      (F.sleeps || 0) +
      ((hn && F.p.reduce((s, v, i) => s + (v - hn[i]) ** 2, 0) < 9 ? 1 : 0) - (F.sleeps || 0)) *
        (1 - Math.exp(-dt * 0.6));
    if (pr && F.outside) continue;
    if (!pr) F.outside = false;
    if (pr && F.p[0] < -92) {
      F.outside = true;
      continue;
    }
    const wants = F.needState.wants,
      alone = wants == 'loneliness' || wants == 'fear'; // whoever is afraid or lost keeps to the school and does not go for food
    let q = null,
      qd = 14 + 16 * F.needState.hunger;
    if (!short && !alone && F.fz % 1 < 0.45 && (F.satiation || 0) < 0.6 + F.needState.hunger)
      for (const z of FOOD_GRAINS)
        if (!z.gone && (!z.who || z.who.zr !== z)) {
          const e = dist(z.p, F.p) * (1 + ((F.fz * z.r * 37) % 1));
          if (e < qd) {
            qd = e;
            q = z;
          }
        }
    const coralSpot = F.coralSpot && HUNT && HUNT.place && !F.flee ? HUNT.place : null;
    if (coralSpot) q = null;
    if (alone) F.hunt = null;
    if (!q && !short && !alone && !h.deepColor && !pr && night < 0.5 && !coralSpot) {
      F.lt = (F.lt === undefined ? rn() * 5 : F.lt) - dt;
      if (F.hunt) {
        F.hunt.z += dt;
        if (F.hunt.z > 1.6 || F.hunt.k.s > 0) F.hunt = null;
      } else if (F.lt < 0) {
        F.hunt = prey(F);
        F.lt = wants == 'hunger' ? 1 + rn() * 2 : 4 + rn() * 7;
      }
      if (F.hunt) {
        const p = F.hunt.p,
          d = Math.hypot(...p.map((v, i) => v - F.p[i] - F.f[i] * F.len * 0.5));
        if (d < 1.1) {
          F.hunt.k.s = 3 + rn() * 5;
          needReduce(F, 'hunger', 0.16);
          F.hunt = null;
          ECO.p = Math.max(0.05, ECO.p - 2e-6);
        } else {
          q = { p };
          qd = 9;
        }
      }
    }
    const s =
        (h.deepColor ? 1 : 1 - 0.34 * STORM) *
        (1 - 0.3 * F.needState.fear) *
        (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && h.filmSpread ? h.filmSpread : 1),
      fc = typeof FILM_RUNNING != 'undefined' && FILM_RUNNING && !F.flee ? F.filmTarget : null,
      t = pr
        ? [-125, V.p[1] + F.of[1], -46]
        : fc
          ? F.filmShelter && F.filmShake
            ? [
                fc[0] + Math.sin(T * 26) * 0.14 * F.filmShake,
                fc[1] + Math.cos(T * 31) * 0.1 * F.filmShake,
                fc[2] + Math.sin(T * 22) * 0.08 * F.filmShake,
              ]
            : fc
          : coralSpot
            ? coralSpot.map((v, i) => v + [2.6, 1.6, 1.4][i] * Math.sin(T * (0.7 + i * 0.23) + F.fz * (i + 2)))
            : q
              ? q.p
              : hn || short
                ? hn || short
                : [
                    V.p[0] + F.of[0] * s + Math.sin(T * 0.31 + F.fz * 3) * 1.5,
                    V.p[1] + F.of[1] * s + Math.sin(T * 0.43 + F.fz * 5) * 0.9,
                    V.p[2] + F.of[2] * s + Math.cos(T * 0.27 + F.fz * 2) * 1.5,
                  ];
    F.cv = F.cv || [0, 0, 0];
    if (F.slip) stuckRetreat(F, dt);
    const neglect = 0.55 + 0.5 * (F.fz % 1),
      w = t.map(
        (v, i) =>
          V.f[i] * V.v * (q || hn || short || coralSpot || fc ? 0 : 1) +
          (v - F.p[i]) * (fc ? (F.filmShelter ? 3.2 : 1.6) : short ? 2.4 : q ? 1.1 : 0.42),
      );
    const o = hn || short ? 9 : clearance(...F.p);
    if (!hn && !short) F.fromFrom = o;
    if (!F.slip && !hn && !short && !F.flee) stuckMove(F, dt, F.rate, stuckNear(F, o));
    const r0 = F.len * 1.15 + 1.9;
    if (o < r0 && !hn && !short && !F.slip) {
      if (!F.obG || T - (F.stuckT || -9) > 0.35) {
        F.stuckT = T;
        F.obG = grad(...F.p);
      }
      const g = F.endN && F.touchT !== undefined && T - F.touchT < 0.3 ? F.endN : F.obG,
        gl = Math.hypot(g[0], g[1], g[2]) || 1;
      if (gl > 0.15) {
        const kk = (r0 - o) / r0,
          wn = w[0] * g[0] + w[1] * g[1] + w[2] * g[2],
          wl = Math.hypot(w[0], w[1], w[2]) || 1;
        let tx = w[0] - g[0] * wn,
          ty = w[1] - g[1] * wn,
          tz = w[2] - g[2] * wn;
        let tl = Math.hypot(tx, ty, tz);
        if (tl < wl * 0.12) {
          let ax = -g[2] / gl,
            az = g[0] / gl;
          const al = Math.hypot(ax, az);
          if (al < 0.15) {
            ax = 1;
            az = 0;
          } else {
            ax /= al;
            az /= al;
          }
          const tw = w[0] * ax + w[2] * az;
          if (Math.abs(tw) > wl * 0.08) F.obS = tw >= 0 ? 1 : -1;
          if (!F.obS) F.obS = F.fz % 1 < 0.5 ? 1 : -1;
          tx = ax * F.obS;
          ty = 0;
          tz = az * F.obS;
          tl = 1;
        }
        for (let i = 0; i < 3; i++)
          w[i] = ((i == 0 ? tx : i == 1 ? ty : tz) / tl) * wl * 0.85 + (g[i] / gl) * wl * (0.2 + 0.9 * kk);
      }
    }
    for (const G of FISH) {
      const m = G.len + (G.predatory ? (HUNT && HUNT.D === G ? 9 : 6.5) : 4.5);
      if (farAway(F.p, G.p, m)) continue;
      const e = F.p.map((v, i) => v - G.p[i]),
        d = Math.hypot(...e) || 1;
      if (HUNT && HUNT.K === F && HUNT.D === G) continue;
      if (d < m) for (let i = 0; i < 3; i++) w[i] += (e[i] / d) * (m - d) * 1.5;
    }
    for (const G of h.F)
      if (G !== F) {
        const a = F.p[0] - G.p[0],
          b = F.p[1] - G.p[1],
          e = F.p[2] - G.p[2],
          d = a * a + b * b * 1.6 + e * e;
        if (d < 14 && d > 0.01 && !(hn && F.sleeps > 0.5) && !short) {
          const k = ((14 - d) * 0.1) / Math.sqrt(d);
          w[0] += a * k;
          w[1] += b * k;
          w[2] += e * k;
        }
      }
    const ma = HOST && HOST.who == 'manta' && HOST.p[0] ? mantaDodge(HOST, F) : null; // dodges the manta upwards or downwards
    if (ma) for (let i = 0; i < 3; i++) w[i] = w[i] * 0.6 + ma.u[i] * Math.min(14, ma.wingGap * 1.8);
    if (!pr) boundary(F, w);
    let mx = h.rate * (short ? 2.5 : q || wants == 'loneliness' ? 1.7 : 1.35),
      rz = (short ? 5 : 1.9) * neglect;
    if (ma) {
      mx = Math.max(mx, 15);
      rz = Math.max(rz, 4);
    }
    if (F.slip) {
      const s = retreatDirection(F);
      for (let i = 0; i < 3; i++) w[i] = s[i] * F.rate * 1.05;
      mx = Math.max(mx, F.rate * 1.2);
      rz = Math.max(rz, 6);
    }
    // fright: fear spreads through the school like a wave, the nearest fish shoot off first
    if (h.fear && !undetected) {
      const s = h.fear,
        e = F.p.map((v, i) => v - s.p[i]),
        d = Math.hypot(...e) || 1,
        t = s.t - d * 0.006,
        a = t > 0 ? Math.exp(-t * 2.6) * clampTo(0, 1, (44 - d) / 26) : 0;
      if (a > 0.03) {
        for (let i = 0; i < 3; i++) w[i] = w[i] * (1 - a) + (e[i] / d + (i == 1 ? 0.15 : 0)) * 62 * a;
        mx = Math.max(mx, 62 * a);
        rz = Math.max(rz, 16 * a);
      }
    }
    if (F.flee) {
      const u = F.flee;
      u.t += dt;
      const s = 92 * Math.exp(-u.t * 2.6);
      if (clearance(...addScaled(F.p, u.v, 5)) < 2) u.v = norm(addScaled(u.v, grad(...F.p), 0.6));
      for (let i = 0; i < 3; i++) w[i] = u.v[i] * s;
      mx = 95;
      rz = 34;
      if (u.t > 0.9) F.flee = null;
    }
    const m = Math.hypot(...w),
      k = m > mx ? mx / m : 1;
    for (let i = 0; i < 3; i++) F.cv[i] += (w[i] * k - F.cv[i]) * (1 - Math.exp(-dt * rz));
    const vv = Math.hypot(...F.cv),
      jd = fc ? ss(0.15, 0.7, vv) : ss(0.8, 2.2, vv),
      whereTo = fc ? F.f : V.f, // the school does not turn a fish led by the film, even when it swims slowly
      // a trapped fish has almost no speed to turn by: it turns its head in the direction of the retreat
      us = F.slip && Math.hypot(F.slip.s[0], F.slip.s[2]) > 0.3 ? F.slip.s : null,
      hy = us
        ? Math.atan2(us[2], us[0])
        : Math.atan2(F.cv[2] * jd + whereTo[2] * (1 - jd), F.cv[0] * jd + whereTo[0] * (1 - jd)),
      e = angleOf(hy - F.yaw);
    const rl = vv > 16 ? clampTo(1, 9, vv / 8) : us ? 2 : 1; // in a dash the fish turns in a flash
    F.om += (clampTo(-2 * rl, 2 * rl, e * 2 * rl) - F.om) * (1 - Math.exp(-dt * 3.5 * neglect * rl));
    F.yaw = angleOf(F.yaw + F.om * dt);
    const ph = clampTo(-0.4, 0.4, F.cv[1] / Math.max(2.5, vv));
    F.pit += (ph - F.pit) * (1 - Math.exp(-dt * 1.8));
    F.v = vv;
    for (let i = 0; i < 3; i++) F.p[i] += F.cv[i] * dt * (0.93 + 0.22 * (F.am || 0));
    const cp = Math.cos(F.pit);
    F.f = [Math.cos(F.yaw) * cp, Math.sin(F.pit), Math.sin(F.yaw) * cp];
    F.ot += (clampTo(-0.4, 0.4, F.om * 0.16) - F.ot) * (1 - Math.exp(-dt * 4));
    if (q && !F.hunt && qd < 1.8) {
      q.gone = true;
      needReduce(F, 'hunger', 0.25);
      F.satiation = (F.satiation || 0) + 1;
      if (typeof creatureFood == 'function') creatureFood(F);
    }
    drive(F, dt);
  }
}
