// ---------- fish and the reef: now and then one of them picks a place on the rock or a coral and does something there.
// nibble = nibbles algae or polyps, swimThrough = swims through a hidden place behind a coral, scratching = rubs its side against the rock, cover = the school dashes between branches and peeks out again,
// collision = a fish gets carried away, forgets to look ahead and runs into a coral
const ROCK_ACTIONS = ['nibble', 'swimThrough', 'scratching', 'cover', 'collision'],
  APPETITE = {
    yellowTang: { nibble: 0.56, swimThrough: 0.18, scratching: 0.2, collision: 0.06 },
    butterflyfish: { nibble: 0.66, swimThrough: 0.3, collision: 0.04 },
    blueTang: { swimThrough: 0.46, scratching: 0.46, collision: 0.08 },
    coralButterfly: { nibble: 0.46, swimThrough: 0.5, collision: 0.04 },
    powderTang: { nibble: 0.56, swimThrough: 0.18, scratching: 0.2, collision: 0.06 },
    parrotfish: { nibble: 0.76, swimThrough: 0.2, collision: 0.04 },
  },
  NO_ALGAE = new Set(['butterflyfish', 'coralButterfly']); // they look for small animals at the rock, they leave algae alone
const FORCED_ACTION = ROCK_ACTIONS.includes(H.get('atRock')) ? H.get('atRock') : null; // #atRock=nibble: one behaviour over and over, for a demo
let ACTION = null,
  WANTED = null,
  actionT = FORCED_ACTION ? 1 : 12,
  coverT = FORCED_ACTION ? 1 : 35,
  CRUMBS = [];
const snout = (F) => 7.1 * F.d.sizeF * F.k,
  side = (F) => 1.2 * F.d.sizeF * F.k,
  direction = (y, p) => [Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)];
const inImage = (p, m = 0.8) => {
  const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  return (
    w > 10 &&
    Math.abs((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w) < m &&
    Math.abs((VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w) < m
  );
};
// does rock or a coral hide point p from the viewer? except = a coral that does not count
const occluders = (p, without) => {
  const d = norm(EYE.map((v, i) => v - p[i]));
  for (let t = 2; t < 46; t += 1.6) {
    const q = addScaled(p, d, t);
    if (MZ(...q) < -0.2) return true;
    for (const c of CORALS)
      if (c.v && c !== without && c.kind != 'anemone') {
        const s = c.hl ? [0, 5, 0] : addScaled(c.p, c.u, c.r * c.v * 0.5);
        if (dist(q, s) < c.r * c.v * 0.72) return true;
      }
  }
  return false;
};
// a sample of the real surface of every kind of coral: where a bite is possible
const CORAL_SURFACE = Object.fromEntries(
  [['coral', DATA.coral], ...Object.entries(DATA.tv)]
    .filter(([k]) => k != 'anemone')
    .map(([k, x]) => {
      const u = b64(x),
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        scale = d.getFloat32(8, true),
        B = [],
        short = Math.max(1, Math.floor(n / 700));
      for (let i = 0; i < n; i += short) {
        const o = 20 + i * 20;
        let a = d.getInt8(o + 8) / 127,
          b = d.getInt8(o + 9) / 127;
        const z = 1 - Math.abs(a) - Math.abs(b);
        if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
        B.push([[0, 2, 4].map((j) => (d.getInt16(o + j, true) / 32767) * scale), norm([a, b, z])]);
      }
      return [k, B];
    }),
);
const onCoral = (c, [q, m]) => {
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]) || 1;
  return {
    p: [0, 1, 2].map((j) => M[j] * q[0] + M[4 + j] * q[1] + M[8 + j] * q[2] + M[12 + j]),
    n: norm([0, 1, 2].map((j) => (M[j] * m[0] + M[4 + j] * m[1] + M[8 + j] * m[2]) / k)),
    c,
  };
};
// how to stand at a place so that the snout reaches it, the body fits and is seen from the side
function standStill(F, a) {
  const N = snout(F);
  let b = null,
    bs = -1e9;
  for (const y of [-0.15, -0.45, -0.75, 0.2, 3.29, 3.59, 3.89, 2.94])
    for (const p of [-0.5, -0.25, 0, 0.25]) {
      const f = direction(y, p),
        na = -dot(f, a.n);
      if (na < 0.25) continue;
      const s = addScaled(a.p, f, -N),
        o = clearance(...s),
        z = clearance(...addScaled(s, f, -N * 0.8));
      if (o < F.len * 0.42 || z < F.len * 0.25) continue;
      const v =
        Math.abs(f[0]) * 0.9 +
        na * 0.5 -
        Math.abs(p + 0.15) * 0.4 -
        Math.abs(angleOf(y - (F.yaw || 0))) * 0.1 +
        Math.min(1, o / F.len) * 0.3;
      if (v > bs && !occluders(s)) {
        bs = v;
        b = { yaw: y, pit: p, f, s, v };
      }
    }
  return b;
}
// the search runs in pieces, a few tries per step, so that the picture does not stutter because of it
const findBy = {
  *nibble(F) {
    let K;
    if (F.n == 'butterflyfish') {
      K = [];
      const S = CORALS.filter((c) => c.v > 0.5 && CORAL_SURFACE[c.kind] && c.kind != 'sponge' && inImage(c.p));
      for (let i = 0; i < 90 && S.length; i++) {
        const c = S[(rn() * S.length) | 0],
          B = CORAL_SURFACE[c.kind];
        K.push(onCoral(c, B[(rn() * B.length) | 0]));
      }
    } else {
      const S = REEF_DETAILS.filter((a) => Math.abs(a.p[1] - EYE[1]) < 20 && a.O > 0.5 && a.p[2] > -24);
      K = Array.from({ length: S.length ? 90 : 0 }, () => S[(rn() * S.length) | 0]);
    }
    let b = null,
      bs = -1e9;
    for (const a of K) {
      yield;
      const l = dist(a.p, F.p);
      if (
        a.n[2] < 0 ||
        !inImage(a.p) ||
        l > 75 ||
        occluders(addScaled(a.p, a.n, 0.8), a.c) ||
        (ANEMONE.v && dist(a.p, ANEMONE.p) < 13)
      )
        continue;
      const o = standStill(F, a);
      if (!o) continue;
      const s = o.v - l * 0.012 + rn() * 0.4 + a.p[2] * 0.008;
      if (s > bs) {
        bs = s;
        b = { a, ...o };
      }
    }
    return b && { ...b, target: b.s, bites: 6 + Math.floor(rn() * 6), t: 0, P: 1 };
  },
  // a projection of a coral that a fish can pick up speed towards: there has to be some open water in front of it
  *collision(F) {
    const S = CORALS.filter(
      (c) => c.v > 0.55 && FRAGILE[c.kind] && inImage(c.p) && (!ANEMONE.v || dist(c.p, ANEMONE.p) > 15),
    );
    let b = null,
      bs = -1e9;
    for (let i = 0; i < 160 && S.length; i++) {
      yield;
      const c = S[(rn() * S.length) | 0],
        B = CORAL_SURFACE[c.kind],
        a = onCoral(c, B[(rn() * B.length) | 0]);
      if (a.n[2] < -0.1 || !inImage(a.p, 0.7) || dist(a.p, F.p) > 80 || occluders(addScaled(a.p, a.n, 0.8), c))
        continue;
      const o = standStill(F, a);
      if (!o) continue;
      const dr = F.len * 1.6 + 9;
      if ([0.25, 0.5, 0.75, 1].some((t) => clearance(...addScaled(o.s, o.f, -dr * t)) < F.len * 0.4)) continue;
      const s =
        o.v +
        a.n[1] * 0.4 -
        dist(a.p, F.p) * 0.01 +
        rn() * 0.4 +
        (c.kind == 'coral' || c.kind == 'branch' ? 0.5 : 0) -
        ECO.scar.filter((l) => l[0] == c.i).length * 0.8;
      if (s > bs) {
        bs = s;
        b = { a, ...o, target: addScaled(o.s, o.f, -dr), t: 0 };
      }
    }
    return b;
  },
  // a way from the front behind a coral or under an overhang and out on the other side; in the middle the fish disappears from the viewer
  *swimThrough(F) {
    const needed = F.len * 0.52;
    let b = null,
      bs = -1e9;
    const S = COLLISION_FIELD.filter((k) => inImage(k) && k[3] > 3.4);
    if (!S.length) return null;
    for (let i = 0; i < 260; i++) {
      yield;
      const k = S[(rn() * S.length) | 0],
        m = [
          k[0] + (rn() * 2 - 1) * k[3] * 0.6,
          k[1] + (rn() * 1.5 - 0.9) * k[3] * 0.6,
          k[2] - k[3] - needed - rn() * 7,
        ];
      if (clearance(...m) < needed || !occluders(m)) continue;
      for (let j = 0; j < 4; j++) {
        const sm = rn() < 0.5 ? 1 : -1,
          d = k[3] + F.len * (1.5 + rn()),
          A = [m[0] - sm * d, m[1] + (rn() - 0.5) * 7, m[2] + 2 + rn() * 14],
          B = [m[0] + sm * d, m[1] + (rn() - 0.4) * 9, m[2] + 2 + rn() * 14];
        if (!inImage(B, 0.95)) continue;
        const c = m.map((v, q) => 2 * v - (A[q] + B[q]) / 2),
          C = [];
        let ok = true,
          short = 0;
        for (let q = 0; q <= 16 && ok; q++) {
          const t = q / 16,
            p = [0, 1, 2].map((w) => (1 - t) * (1 - t) * A[w] + 2 * t * (1 - t) * c[w] + t * t * B[w]);
          if (clearance(...p) < needed) ok = false;
          C.push(p);
          if (q % 4 == 0) short += occluders(p) ? 1 : 0;
        }
        if (!ok || short > 4 || occluders(A) || occluders(B)) continue;
        const s =
          rn() * 0.5 +
          short * 0.15 -
          dist(A, F.p) * 0.015 -
          Math.abs(angleOf(Math.atan2(m[2] - A[2], m[0] - A[0]) - (F.yaw || 0))) * 0.12;
        if (s > bs) {
          bs = s;
          b = { C, target: A, i: 0 };
        }
      }
    }
    return b;
  },
  *scratching(F) {
    const h = side(F);
    let b = null,
      bs = -1e9;
    const S = REEF_DETAILS.filter(
      (a) =>
        Math.abs(a.p[1] - EYE[1] + 3) < 16 &&
        a.n[1] > 0.45 &&
        a.n[2] > 0.05 &&
        a.O > 0.55 &&
        a.p[2] > -24 &&
        inImage(a.p, 0.7),
    );
    for (let i = 0; i < 240 && S.length; i++) {
      yield;
      const a = S[(rn() * S.length) | 0],
        l = dist(a.p, F.p);
      if (l > 75 || (ANEMONE.v && dist(a.p, ANEMONE.p) < 14)) continue;
      const sx = rn() < 0.5 ? 1 : -1,
        d = dot([sx, 0, 0], a.n),
        f = norm(addScaled([sx, 0, 0], a.n, -d));
      if (Math.abs(f[1]) > 0.42) continue;
      if (
        aroundA(a.p, F.len * 0.8).some((q) => {
          const e = q.p.map((v, k) => v - a.p[k]);
          return dot(e, a.n) > 1.5;
        }) ||
        COLLISION_FIELD.some((k) => dist(addScaled(a.p, a.n, h), k) < k[3] + F.len * 0.8)
      )
        continue;
      const s = addScaled(a.p, a.n, h + 3.4);
      if (clearance(...s) < 1.2 || occluders(addScaled(a.p, a.n, h))) continue;
      const v = rn() * 0.4 - l * 0.012 + a.O * 0.3 + a.p[2] * 0.01;
      if (v > bs) {
        bs = v;
        b = {
          a,
          f,
          h,
          target: s,
          yaw: Math.atan2(f[2], f[0]),
          pit: Math.asin(f[1]),
          lean: -Math.sign(f[0]) * Math.min(0.85, Math.atan2(a.n[1], a.n[2])),
          pullCount: 2 + Math.floor(rn() * 2),
          t: 0,
        };
      }
    }
    return b;
  },
};
// stirred sand, bits of algae and polyps
const DEBRIS = {
  bone: [0.86, 0.82, 0.74],
  algae: [0.27, 0.36, 0.08],
  polyp: [0.95, 0.66, 0.46],
  sand: [0.62, 0.52, 0.36],
};
function crumble(p, n, what, layout, v) {
  for (let i = 0; i < n && CRUMBS.length < 260; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    CRUMBS.push({
      p: addScaled(p, d, layout),
      v: addScaled(v, d, 2.6 + rn() * 2),
      t: 0,
      to: 1.8 + rn() * 2.4,
      r: 0.045 + 0.075 * rn() * rn() + (what == 'sand' ? 0 : 0.02),
      c: DEBRIS[what],
      a: 0.9,
    });
  }
}
// a small cloud of silt: a few large, almost transparent puffs that dissolve
function murk(p, n, v) {
  for (let i = 0; i < n && CRUMBS.length < 260; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    CRUMBS.push({
      p: addScaled(p, d, 1.6),
      v: addScaled(v, d, 2.2),
      t: 0,
      to: 1.6 + rn() * 1.6,
      r: 0.45 + rn() * 0.4,
      growth: 0.75,
      c: DEBRIS.sand,
      a: 0.17,
    });
  }
}
function crumbsUpdate(dt) {
  for (let i = CRUMBS.length - 1; i >= 0; i--) {
    const q = CRUMBS[i];
    q.t += dt;
    if (q.t > q.to) {
      CRUMBS.splice(i, 1);
      continue;
    }
    const u = Math.exp(-dt * 2.4),
      a = currentAt(q.p, T),
      b = currentAt(q.p, T - dt);
    for (let k = 0; k < 3; k++) {
      q.v[k] *= u;
      q.p[k] += q.v[k] * dt + (a[k] - b[k]) * 1.6;
    }
    q.p[1] -= dt * (q.fog ? -0.1 : 0.55);
  }
}
const rockPoints = () => {
  for (const q of CRUMBS)
    addPoint(
      q.p,
      q.r + (q.growth || 0) * (q.fog ? 1.6 * Math.sqrt(q.t) : q.t),
      q.scaleBumps ? q.c.map((v) => v * (0.35 + 0.9 * Math.abs(Math.sin(q.t * 5 + q.scaleBumps)))) : q.c,
      q.fog
        ? 2 + q.a * Math.min(1, q.t * 8) * (1 - ss(0.15, 1, q.t / q.to))
        : q.a * Math.min(1, q.t * 12) * Math.min(1, (q.to - q.t) * 1.2),
    );
};
// exact guidance at the rock: the turning is adjusted smoothly, the position is computed from the snout (N) or from the middle of the body (N=0)
function snuggle(F, point, N, yaw, pit, lean, dt, k) {
  prepareFish(F);
  const A = ACTION;
  A.ramp = Math.min(1, (A.ramp || 0) + dt * 0.9);
  F.om += (clampTo(-1.3, 1.3, angleOf(yaw - F.yaw) * 2.6) - F.om) * (1 - Math.exp(-dt * 5));
  F.yaw = angleOf(F.yaw + F.om * dt);
  F.pit += (pit - F.pit) * (1 - Math.exp(-dt * 3.2));
  F.pr = 0;
  F.vy = F.yaw;
  F.vp = F.pit;
  F.wants = 0;
  F.lean = (F.lean || 0) + (lean - (F.lean || 0)) * (1 - Math.exp(-dt * 9));
  F.f = direction(F.yaw, F.pit);
  F.ot += (0 - F.ot) * (1 - Math.exp(-dt * 4));
  F.dr = [0, 0, 0];
  const c = addScaled(point, F.f, -N),
    l = dist(c, F.p),
    short = Math.min(l * (1 - Math.exp(-dt * k * A.ramp)), (3 + 11 * A.ramp) * dt);
  if (l > 1e-4) F.p = F.p.map((v, i) => v + ((c[i] - v) / l) * short);
  F.v = clampTo(0.3, 8, short / dt);
  return l;
}
const takeShot = (F, am, dt) => {
  F.am = (F.am || 0) + (am - (F.am || 0)) * (1 - Math.exp(-dt * 9));
};
const playSounds = {
  nibble(F, A, dt) {
    A.t += dt;
    const kl = Math.sqrt(F.d.sizeF * F.k),
      N = snout(F),
      x = A.t / A.P;
    // a lunge, a bite with a jerk of the head, a jump back and a moment of looking around
    const lungeOut = ss(0, 0.14, x) * (1 - ss(0.34, 0.58, x)),
      grip = ss(0.12, 0.17, x) * (1 - ss(0.3, 0.38, x)),
      from = (A.stopped ? 1 : 0) * (-0.25 + 2.3 * (1 - lungeOut) + 0.35 * Math.sin(T * 1.7)) * kl,
      jerkTurn = grip * Math.sin(A.t * 38) * 0.13;
    const l = snuggle(
      F,
      addScaled(A.a.p, A.f, -(A.stopped ? from : 3)),
      N,
      A.yaw + jerkTurn,
      A.pit + (A.stopped ? -0.1 * lungeOut : 0),
      0,
      dt,
      A.stopped ? 15 : 2.6,
    );
    takeShot(F, lungeOut > 0.1 && x < 0.2 ? 0.75 : 0.2, dt);
    if (!A.stopped) {
      if ((l < 0.9 && Math.abs(angleOf(A.yaw - F.yaw)) < 0.12) || A.t > 7) {
        A.stopped = true;
        A.t = 0.6;
        A.P = 1;
      }
      return true;
    }
    if (!A.chunk && x > 0.15) {
      A.chunk = true;
      const u = addScaled(F.p, F.f, N);
      crumble(u, A.a.c ? 6 : 9, A.a.c ? 'polyp' : 'algae', 0.7, addScaled([0, 0.5, 1.2], F.f, -2.2));
      if (!A.a.c && rn() < 0.5) {
        crumble(u, 5, 'sand', 1, [0, 0.8, 1]);
        murk(u, 2, [0, 0.4, 0.8]);
      }
    }
    if (x >= 1) {
      A.t = 0;
      A.chunk = false;
      A.P = 0.75 + rn() * 0.9;
      if (--A.bites <= 0) {
        needReduce(F, 'hunger', 0.25);
        if (!A.a.c && !NO_ALGAE.has(F.n)) ecoGraze(F);
        return false;
      }
      if (rn() < 0.45) beside(F, A);
    }
    return true;
  },
  // run-up: eyes elsewhere, tail at full power, and then it is too late to brake. collisionHit() and liveHit() handle the blow itself and what follows
  collision(F, A, dt) {
    A.t += dt;
    A.blind = true;
    const c = norm(addScaled(A.a.p, F.p, -1)),
      e = angleOf(Math.atan2(c[2], c[0]) - F.yaw),
      layout = ss(0.1, 0.9, A.t);
    F.om += (clampTo(-2.4, 2.4, e * 4) - F.om) * (1 - Math.exp(-dt * 7));
    F.yaw = angleOf(F.yaw + F.om * dt);
    F.pit += (clampTo(-0.6, 0.6, Math.asin(c[1])) - F.pit) * (1 - Math.exp(-dt * 5));
    F.vy = F.yaw;
    F.vp = F.pit;
    F.wants = 0;
    F.v += (15.5 * layout * Math.max(0.2, Math.cos(e)) - F.v) * (1 - Math.exp(-dt * 3.4));
    F.pc = [-0.12, 0.09];
    F.pt = 0.3;
    takeShot(F, 1.1, dt);
    finishMove(F, dt);
    return A.t < 4 && !A.finished;
  },
  swimThrough(F, A, dt) {
    A.time = (A.time || 0) + dt;
    while (A.i < 16 && dist(A.C[A.i], F.p) < F.len * 0.75 + 1.5) A.i++;
    if (A.i >= 16 || A.time > 14) return false;
    const d = norm(A.C[A.i].map((v, i) => v - F.p[i]));
    F.vy = Math.atan2(d[2], d[0]);
    F.vp = clampTo(-0.45, 0.45, Math.asin(d[1]));
    F.lookTimer = 1;
    swimTo(F, A.C[A.i], dt, F.rate * 1.15, { toTask: 1 });
    return true;
  },
  scratching(F, A, dt) {
    A.t += dt;
    const D = 2.3,
      t = A.t - (A.stopped ? 0 : 99),
      s = t < 0 ? -3 : t < 0.45 ? -3 : t < 1.05 ? -3 + 6.4 * ss(0.45, 1.05, t) : 3.4 - 6.4 * ss(1.25, D, t),
      lowerPart = ss(0.12, 0.45, t) * (1 - ss(1.0, 1.35, t)),
      c = addScaled(addScaled(A.a.p, A.a.n, A.h * (1 - 0.45 * lowerPart) + 3.2 * (1 - lowerPart)), A.f, s);
    const l = snuggle(F, c, 0, A.yaw, A.pit, A.lean * lowerPart, dt, A.stopped ? 13 : 2.6);
    takeShot(F, lowerPart > 0.4 && t < 1 ? 0.95 : 0.2, dt);
    if (!A.stopped) {
      if ((l < 1 && Math.abs(angleOf(A.yaw - F.yaw)) < 0.15) || A.t > 7) {
        A.stopped = true;
        A.t = 0;
      }
      return true;
    }
    if (lowerPart > 0.8 && t > 0.45 && t < 1.05 && (A.sand = (A.sand || 0) - dt) < 0) {
      A.sand = 0.045;
      crumble(
        addScaled(addScaled(A.a.p, A.f, s - 1), A.a.n, 0.3),
        5,
        'sand',
        2.2,
        addScaled(addScaled([0, 0, 0.8], A.a.n, 2.2), A.f, -1.5),
      );
      murk(addScaled(addScaled(A.a.p, A.f, s - 2), A.a.n, 0.4), 2, addScaled([0, 0.3, 0.6], A.f, -1));
    }
    if (t > D) {
      A.t = 0;
      needReduce(F, 'parasites', 0.12);
      if (--A.pullCount <= 0) return false;
    }
    return true;
  },
};
// another bite a little further on the same surface and from the same stance
function beside(F, A) {
  let K;
  if (A.a.c)
    K = Array.from({ length: 40 }, () =>
      onCoral(A.a.c, CORAL_SURFACE[A.a.c.kind][(rn() * CORAL_SURFACE[A.a.c.kind].length) | 0]),
    );
  else K = aroundA(A.a.p, 3.4);
  const N = snout(F);
  for (const q of K.sort(() => rn() - 0.5)) {
    const l = dist(q.p, A.a.p);
    if (l < 0.8 || l > 3.4 || -dot(A.f, q.n) < 0.15 || clearance(...addScaled(q.p, A.f, -N)) < F.len * 0.38) continue;
    A.a = q;
    return;
  }
}
function rockEnd(wait) {
  const F = ACTION.F;
  F.rockAction = false;
  F.target = null;
  F.lookTimer = 0;
  F.deadline = 0;
  ACTION = null;
  actionT = wait ?? (FORCED_ACTION ? 1.5 : 8 + rn() * 14);
}
// a hungry fish rather nibbles, an itchy one rather scratches, and the one with the greater need goes earlier
const noteOf = (F, k) =>
    k == 'nibble' ? 0.4 + 1.6 * F.needState.hunger : k == 'scratching' ? 0.4 + 1.6 * F.needState.parasites : 1,
  emergency = (F) => Math.max(F.needState.hunger, APPETITE[F.n].scratching ? F.needState.parasites : 0);
// finds a fish and a place for the chosen behaviour; unless given, every fish picks by its own taste and needs
function* rockSearch(what, farther) {
  const V = FISH.filter(
    (F) =>
      freeSlot(F) &&
      !F.shelterSpot &&
      APPETITE[F.n] &&
      (!what || APPETITE[F.n][what]) &&
      Math.abs(F.p[1] - EYE[1]) < farther * 0.6 &&
      dist(F.p, [EYE[0] - 4, EYE[1] - 2, 0]) < farther,
  ).sort((a, b) => (a.rockActionT || 0) - (b.rockActionT || 0) - 60 * (emergency(a) - emergency(b)));
  for (const F of V) {
    let type = what;
    if (!type) {
      const C = APPETITE[F.n];
      let x = 0;
      for (const k in C) x += C[k] * noteOf(F, k);
      x *= rn();
      for (const k in C)
        if ((x -= C[k] * noteOf(F, k)) < 0) {
          type = k;
          break;
        }
      type = type || 'swimThrough';
    }
    const A = yield* findBy[type](F);
    if (A && freeSlot(F) && !F.shelterSpot && !isAfraid(F)) {
      ACTION = { ...A, type, F, filePath: 0 };
      F.rockAction = true;
      F.rockActionT = T + 1;
      F.target = null;
      F.grazing = false;
      return true;
    }
  }
  return false;
}
let SEARCHER = null;
function rockStep(dt, calm) {
  crumbsUpdate(dt);
  for (const F of FISH)
    if (F.lean && !(ACTION && ACTION.F === F && ACTION.arrived)) {
      F.lean *= Math.exp(-dt * 4);
      if (Math.abs(F.lean) < 0.002) F.lean = 0;
    }
  if (ACTION) {
    const F = ACTION.F;
    ACTION.filePath += dt;
    if (
      !calm ||
      isAfraid(F) ||
      F.leaving ||
      F.outside ||
      F.zr ||
      F.clearWay !== undefined ||
      F.chase ||
      FISH.indexOf(F) < 0 ||
      (!ACTION.arrived && ACTION.filePath > 22)
    )
      rockEnd();
  } else if (!calm) SEARCHER = null;
  else if ((actionT -= dt) < 0 && FORCED_ACTION != 'cover') {
    const what = FORCED_ACTION || WANTED;
    SEARCHER = SEARCHER || rockSearch(what, what ? 90 : 60);
    for (let i = 0; i < 4; i++) {
      const r = SEARCHER.next();
      if (r.done) {
        SEARCHER = null;
        if (!r.value) actionT = 3;
        else {
          WANTED = null;
          ACTION.wish = !!what;
        }
        break;
      }
    }
  }
  const h = SCHOOLS.find((h) => !h.deepColor);
  if (!h) return;
  // the shelter ends for every school, but only the first one hides on its own
  for (const g of SCHOOLS)
    if (g.cover && ((g.cover.t += dt) > g.cover.to + 4.5 || !calm)) {
      g.cover = null;
      if (g === h) coverT = FORCED_ACTION ? 6 : 45 + rn() * 60;
    }
  if (h.cover) return;
  if (
    calm &&
    (!FORCED_ACTION || FORCED_ACTION == 'cover') &&
    ((coverT -= dt) < 0 || (CHASE && h.V && coverT < 30 && dist(CHASE.A.p, h.V.p) < 22))
  ) {
    if (!coverStart(h)) coverT = 3;
  }
}
// from the panel: make it happen right away
function rockNow(what) {
  INTRO = false;
  if (what == 'cover') {
    coverT = 0;
    return;
  }
  if (ACTION) rockEnd(0);
  SEARCHER = null;
  WANTED = what;
  actionT = 0;
}
// both run in every frame while the fish swims to the place, so they create no arrays
const freeV = (F, c, t) => clearance(lerp(F.p[0], c[0], t), lerp(F.p[1], c[1], t), lerp(F.p[2], c[2], t)) > F.len * 0.3,
  freePath = (F, c) => freeV(F, c, 0.3) && freeV(F, c, 0.65) && freeV(F, c, 1),
  aimedAt = (F, c) => {
    F.vy = Math.atan2(c[2] - F.p[2], c[0] - F.p[0]);
    F.vp = clampTo(-0.45, 0.45, Math.asin((c[1] - F.p[1]) / (dist(c, F.p) || 1)));
    F.lookTimer = 1;
  };
// leads a fish that has something to do at the rock; returns true while it leads it
function liveRockAction(F, dt) {
  const A = ACTION;
  if (!A || A.F !== F) {
    F.rockAction = false;
    return false;
  }
  if (!A.arrived) {
    const c =
        A.type == 'nibble'
          ? addScaled(A.target, A.f, -F.len * 0.9)
          : A.type == 'scratching'
            ? addScaled(A.target, A.f, -F.len * 0.6)
            : A.target,
      l = dist(c, F.p);
    if (l > (A.type == 'swimThrough' ? F.len * 0.8 : F.len * 0.7 + 1)) {
      // when near and with a free way it heads straight to the place and slows down, otherwise it would circle around it
      const clearWay = l < F.len * 3.2 && freePath(F, c);
      if (clearWay) aimedAt(F, c);
      swimTo(
        F,
        c,
        dt,
        clearWay
          ? 1.3 + l * 0.24 * (1 - 0.6 * Math.min(1, Math.abs(angleOf(F.vy - F.yaw))))
          : clampTo(2.4, F.rate * 1.3, 1.6 + l * 0.35),
        { toTask: 1, tight: 1 },
      );
    } else {
      A.arrived = true;
      A.t = 0;
    }
  } else if (!playSounds[A.type](F, A, dt)) {
    rockEnd();
    newTarget(F);
  }
  drive(F, dt, A.arrived && A.type != 'swimThrough' ? 0.8 : 0);
  return true;
}
// ---- school: something frightens it, it dashes between the branches of the nearest coral and after a while the fish swim out one by one
function coverStart(h) {
  if (!h.V) return false;
  const K = CORALS.filter(
    (c) =>
      c.v > 0.6 &&
      (c.kind == 'coral' || c.kind == 'branch') &&
      c.r * c.v > 4 &&
      inImage(c.p, 0.85) &&
      dist(c.p, h.V.p) < (FORCED_ACTION ? 90 : 42),
  )
    .sort((a, b) => dist(a.p, h.V.p) / a.r - dist(b.p, h.V.p) / b.r)
    .slice(0, 1);
  if (!K.length) return false;
  h.cover = { t: 0, to: 5 + rn() * 3, K };
  ecoEvent('sheltering', 'school', '', K[0].p, 0.45);
  for (const F of h.F) frighten(F, 0.6);
  h.w = addScaled(K[0].p, [-13, 9 + K[0].r * 0.5, 5], 1);
  h.t = 14;
  return true;
}
// distance of a point from the real surface of a coral (positive outside, negative inside)
const coralDist = (c, p) => {
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]) || 1,
    X = p[0] - M[12],
    Y = p[1] - M[13],
    Z = p[2] - M[14],
    kk = 1 / (k * k),
    u = (X * M[0] + Y * M[1] + Z * M[2]) * kk,
    v = (X * M[4] + Y * M[5] + Z * M[6]) * kk,
    w = (X * M[8] + Y * M[9] + Z * M[10]) * kk,
    q = fieldV(coralField(c.kind), u, v, w);
  return q ? q[0] * k : 99;
};
function coverPlace(h, F) {
  const k = h.cover;
  if (!k) return null;
  const z = (F.fz % 1) * 0.35,
    out = k.to + ((F.fz * 2.71) % 1) * 2.4;
  // they swim out of the shelter ahead of time, to be out before the school leaves it
  if (k.t < z || k.t > out - 0.8) return null;
  const i = (h.from || 0) + h.F.indexOf(F),
    c = k.K[0];
  let p = inBranches(k.K, i);
  // instead of a place inside the branches find the nearest free place at the coral where the body fits
  if (!F.grazePoint || F.grazePoint.i !== c.i || !F.grazePoint.p) {
    const r = norm(p.map((x, j) => x - c.p[j])),
      need = F.len * 0.45 + 0.25;
    let b = [...p];
    for (let s = 0; s < 14 && coralDist(c, b) < need; s++) b = addScaled(b, r, 0.45);
    F.grazePoint = { i: c.i, p: b, r };
  }
  const r = F.grazePoint.r,
    v = ss(out - 2.2, out - 0.6, k.t) * 3.8 + Math.max(0, Math.sin(k.t * 1.9 + F.fz * 4)) * 0.5;
  return addScaled(F.grazePoint.p, r, v);
}
