// ---------- collisions: fish are solid bodies. Each has a capsule made from its real outline including fins, the reef is described by the distance from the real meshes.
// What touches stops, bounces or is pushed away; depending on the force of the impact the fish gets scared, shakes itself or breaks a piece off a coral
// ---- distance field: in every grid node the distance from the nearest mesh vertex, negative inside. Only a thin shell around the surface is computed
const FIELD_D = 30, // steps per centimetre
  fieldFrom = (chunks, a, b, h, shell) => {
    const N = a.map((v, i) => Math.ceil((b[i] - v) / h) + 1),
      [nx, ny, nz] = N,
      nearestIdx = new Int32Array(nx * ny * nz).fill(-1),
      farther = new Float32Array(nx * ny * nz).fill(1e9),
      n = chunks.reduce((s, u) => s + new DataView(u.buffer, u.byteOffset).getUint32(0, true), 0),
      V = new Float32Array(n * 6);
    let m = 0,
      fr = [];
    const tryIt = (x, y, z, q) => {
      if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return;
      const i = (z * ny + y) * nx + x,
        o = q * 6,
        d = (a[0] + x * h - V[o]) ** 2 + (a[1] + y * h - V[o + 1]) ** 2 + (a[2] + z * h - V[o + 2]) ** 2;
      if (d >= farther[i]) return;
      if (nearestIdx[i] < 0 || fr.wave !== undefined) fr.push(i);
      farther[i] = d;
      nearestIdx[i] = q;
    };
    for (const u of chunks) {
      const d = new DataView(u.buffer, u.byteOffset),
        k = d.getUint32(0, true),
        scale = d.getFloat32(8, true) / 32767;
      for (let i = 0; i < k; i++, m++) {
        const o = 20 + i * 20,
          w = m * 6;
        let e = d.getInt8(o + 8) / 127,
          f = d.getInt8(o + 9) / 127;
        const z = 1 - Math.abs(e) - Math.abs(f);
        if (z < 0) [e, f] = [(1 - Math.abs(f)) * (e < 0 ? -1 : 1), (1 - Math.abs(e)) * (f < 0 ? -1 : 1)];
        const l = Math.hypot(e, f, z) || 1;
        V[w] = d.getInt16(o, true) * scale;
        V[w + 1] = d.getInt16(o + 2, true) * scale;
        V[w + 2] = d.getInt16(o + 4, true) * scale;
        V[w + 3] = e / l;
        V[w + 4] = f / l;
        V[w + 5] = z / l;
        const X = Math.floor((V[w] - a[0]) / h),
          Y = Math.floor((V[w + 1] - a[1]) / h),
          Z = Math.floor((V[w + 2] - a[2]) / h);
        for (let c = 0; c < 8; c++) tryIt(X + (c & 1), Y + ((c >> 1) & 1), Z + (c >> 2), m);
      }
    }
    // from the surface the nearest vertex is passed on to neighbours
    for (let s = 0; s < shell; s++) {
      const st = fr;
      fr = [];
      fr.wave = s;
      for (const i of st) {
        const x = i % nx,
          y = ((i / nx) | 0) % ny,
          z = (i / (nx * ny)) | 0,
          q = nearestIdx[i];
        tryIt(x + 1, y, z, q);
        tryIt(x - 1, y, z, q);
        tryIt(x, y + 1, z, q);
        tryIt(x, y - 1, z, q);
        tryIt(x, y, z + 1, q);
        tryIt(x, y, z - 1, q);
      }
    }
    const D = new Int8Array(nx * ny * nz).fill(127);
    for (let i = 0; i < D.length; i++) {
      if (nearestIdx[i] < 0) continue;
      const o = nearestIdx[i] * 6,
        x = a[0] + (i % nx) * h - V[o],
        y = a[1] + (((i / nx) | 0) % ny) * h - V[o + 1],
        z = a[2] + ((i / (nx * ny)) | 0) * h - V[o + 2],
        s = x * V[o + 3] + y * V[o + 4] + z * V[o + 5],
        l = Math.sqrt(farther[i]);
      D[i] = clampTo(-126, 126, Math.round((l < h * 0.7 ? s : s < 0 ? -l : l) * FIELD_D));
    }
    return { D, a, h, nx, ny, nz };
  };
// distance and outward direction at a point of the field; returns null with no surface nearby
const PQ = [0, 0, 0, 0],
  fieldV = (P, x, y, z) => {
    x = (x - P.a[0]) / P.h;
    y = (y - P.a[1]) / P.h;
    z = (z - P.a[2]) / P.h;
    if (!(x >= 0 && y >= 0 && z >= 0 && x < P.nx - 1 && y < P.ny - 1 && z < P.nz - 1)) return null;
    const i = x | 0,
      j = y | 0,
      k = z | 0,
      D = P.D,
      o = (k * P.ny + j) * P.nx + i,
      r = P.nx,
      s = P.nx * P.ny;
    x -= i;
    y -= j;
    z -= k;
    const a = D[o],
      b = D[o + 1],
      c = D[o + r],
      d = D[o + r + 1],
      e = D[o + s],
      f = D[o + s + 1],
      g = D[o + s + r],
      h = D[o + s + r + 1];
    if (a == 127 && b == 127 && c == 127 && d == 127 && e == 127 && f == 127 && g == 127 && h == 127) return null;
    const p = a + (b - a) * x,
      q = c + (d - c) * x,
      t = e + (f - e) * x,
      u = g + (h - g) * x,
      v = p + (q - p) * y,
      w = t + (u - t) * y;
    PQ[0] = (v + (w - v) * z) / FIELD_D;
    PQ[1] = ((b - a) * (1 - y) + (d - c) * y) * (1 - z) + ((f - e) * (1 - y) + (h - g) * y) * z;
    PQ[2] = (q - p) * (1 - z) + (u - t) * z;
    PQ[3] = w - v;
    return PQ;
  };
let ROCK_FIELD = null;
const CORAL_FIELDS = {},
  coralField = (kind) =>
    CORAL_FIELDS[kind] ||
    (CORAL_FIELDS[kind] = (() => {
      const u = kind == 'coral' ? DATA.coral : DATA.tv[kind],
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        scale = d.getFloat32(8, true) / 32767,
        a = [1e9, 1e9, 1e9],
        b = [-1e9, -1e9, -1e9];
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++) {
          const v = d.getInt16(20 + i * 20 + j * 2, true) * scale;
          a[j] = Math.min(a[j], v);
          b[j] = Math.max(b[j], v);
        }
      const P = fieldFrom(
        [u],
        a.map((v) => v - 1.6),
        b.map((v) => v + 1.6),
        0.5,
        3,
      );
      P.s = a.map((v, i) => (v + b[i]) / 2);
      P.r = Math.hypot(...a.map((v, i) => (b[i] - v) / 2)) + 1;
      return P;
    })());
// corals with a matrix and bounds in the world; refreshed after growing
let COLLIDERS = null,
  colliderMatrix = '';
const refreshColliders = () => {
  const k = CORALS.length + '/' + DAYS + '/' + CORAL_LOSS;
  if (COLLIDERS && k == colliderMatrix) return;
  colliderMatrix = k;
  ROCK_FIELD = ROCK_FIELD || fieldFrom(DATA.reef, [-46, -176, -46], [50, 56, 40], 1.5, 2);
  COLLIDERS = CORALS.filter((c) => c.v && c.kind != 'anemone').map((c) => {
    const P = coralField(c.kind),
      M = c.M,
      k = Math.hypot(M[0], M[1], M[2]);
    return {
      c,
      P,
      M,
      k,
      s: [0, 1, 2].map((j) => M[j] * P.s[0] + M[4 + j] * P.s[1] + M[8 + j] * P.s[2] + M[12 + j]),
      r: P.r * k,
    };
  });
};
// ---- outline of the species: a flat silhouette with the distance from the edge and thickness, and the points with which a fish brushes against things
const OUT_H = 0.4,
  OUT_X = -11.2,
  OUT_Y = -7,
  OUT_N = 50,
  OUT_M = 36,
  OUTLINES = {},
  outlineR = (n) =>
    OUTLINES[n] ||
    (OUTLINES[n] = (() => {
      const O = DR[n],
        x0 = O.UPPER[0][0],
        x1 = O.UPPER.at(-1)[0],
        poly = (T) => [...T.map((r) => [bx(r[1]), by(r[2])]), ...[...T].reverse().map((r) => [bx(r[3]), by(r[4])])],
        PL = [poly(O.DORSAL), poly(O.ANAL), poly(O.TAIL)],
        uv = (p, x, y) => {
          let c = false;
          for (let i = 0, j = p.length - 1; i < p.length; j = i++)
            if (p[i][1] > y != p[j][1] > y && x < ((p[j][0] - p[i][0]) * (y - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0])
              c = !c;
          return c;
        },
        tl = (X, Y) => {
          const x = 600 - X / BM,
            y = 430 - Y / BM;
          if (x >= x0 && x <= x1) {
            const a = hunger(O.UPPER, x),
              b = hunger(O.LOWER, x),
              t = Math.abs(((a + b) / 2 - y) / ((b - a) / 2));
            if (t < 1) return Math.max(0.12, hunger(O.WIDTHS, x) * Math.pow(1 - t ** 1.85, 0.9) * BM);
          }
          return PL.some((p) => uv(p, X, Y)) ? 0.12 : 0;
        },
        t = new Float32Array(OUT_N * OUT_M),
        d = new Float32Array(OUT_N * OUT_M),
        K = [],
        V = [];
      for (let j = 0; j < OUT_M; j++)
        for (let i = 0; i < OUT_N; i++) t[j * OUT_N + i] = tl(OUT_X + i * OUT_H, OUT_Y + j * OUT_H);
      for (let j = 1; j < OUT_M - 1; j++)
        for (let i = 1; i < OUT_N - 1; i++) {
          const o = j * OUT_N + i;
          for (const s of [1, OUT_N])
            if (t[o] > 0 != t[o + s] > 0) K.push([i + (s == 1 ? 0.5 : 0), j + (s == 1 ? 0 : 0.5)]);
        }
      for (let j = 0; j < OUT_M; j++)
        for (let i = 0; i < OUT_N; i++) {
          let m = 1e9;
          for (const [a, b] of K) m = Math.min(m, (a - i) ** 2 + (b - j) ** 2);
          const o = j * OUT_N + i;
          d[o] = Math.sqrt(m) * OUT_H * (t[o] > 0 ? -1 : 1);
          if (t[o] > 0) V.push([OUT_X + i * OUT_H, OUT_Y + j * OUT_H, Math.min(t[o], 0.15 - d[o])]);
        }
      // points spread as far from each other as possible, starting at the snout; the first of them lie on the outline
      const pickPoints = (m) => {
        const B = [V.reduce((a, b) => (b[0] > a[0] ? b : a))],
          l = V.map(() => 1e9);
        while (B.length < m) {
          const b = B.at(-1);
          let best = 0;
          V.forEach((v, i) => {
            l[i] = Math.min(l[i], (v[0] - b[0]) ** 2 + (v[1] - b[1]) ** 2);
            if (l[i] > l[best]) best = i;
          });
          B.push(V[best]);
        }
        return B;
      };
      return { t, d, B: pickPoints(30), B0: pickPoints(12) };
    })());
const outlineV = (T, x, y) => {
  x = clampTo(0, OUT_N - 1.01, (x - OUT_X) / OUT_H);
  y = clampTo(0, OUT_M - 1.01, (y - OUT_Y) / OUT_H);
  const i = x | 0,
    j = y | 0,
    o = j * OUT_N + i;
  x -= i;
  y -= j;
  return (T[o] * (1 - x) + T[o + 1] * x) * (1 - y) + (T[o + OUT_N] * (1 - x) + T[o + OUT_N + 1] * x) * y;
};
// the capsule in this step: axes of the body and points of the outline relative to the centre
function pocket(F) {
  const O = outlineR(F.n),
    B = F.small ? O.B0 : O.B,
    m = F.MF,
    k = F.d.sizeF * F.k,
    K = F.droplets || (F.droplets = { B: new Float32Array(B.length * 4), n: B.length });
  K.O = O;
  K.k = k;
  K.l = F.len * 1.62;
  for (let i = 0; i < K.n; i++) {
    const [x, y, r] = B[i];
    for (let j = 0; j < 3; j++) K.B[i * 4 + j] = m[j] * x + m[4 + j] * y;
    K.B[i * 4 + 3] = r * k;
  }
}
// the deepest contact of two fish: gap (negative = overlap), direction from B to A and place
const DOT = { m: 0, n: [0, 0, 0], p: [0, 0, 0] };
function touchR(A, B, farther) {
  DOT.m = farther;
  let is = false;
  for (let s = 0; s < 2; s++) {
    const U = s ? B : A,
      V = s ? A : B,
      K = U.droplets,
      Q = V.droplets,
      m = V.MF,
      k = Q.k,
      kk = 1 / (k * k),
      X = U.p[0] - V.p[0],
      Y = U.p[1] - V.p[1],
      Z = U.p[2] - V.p[2],
      st = X * m[8] + Y * m[9] + Z * m[10] < 0 ? -1 : 1; // on which side of a flat fish the other one is
    for (let i = 0; i < K.n; i++) {
      const a = X + K.B[i * 4],
        b = Y + K.B[i * 4 + 1],
        c = Z + K.B[i * 4 + 2],
        x = (a * m[0] + b * m[1] + c * m[2]) * kk,
        y = (a * m[4] + b * m[5] + c * m[6]) * kk;
      if (x < OUT_X || x > 8.8 || y < OUT_Y || y > 7.4) continue;
      const z = (a * m[8] + b * m[9] + c * m[10]) * kk * st,
        r = K.B[i * 4 + 3],
        d = outlineV(Q.O.d, x, y) * k,
        h = z * k - outlineV(Q.O.t, x, y) * k;
      let e,
        gx = 0,
        gy = 0,
        gz = 0;
      if (d > 0 || d > h) {
        // beside the silhouette, or closer to its edge than to its side
        const v = 0.3,
          H_ = d > 0 ? Math.max(h, 0, (-z * k - outlineV(Q.O.t, x, y) * k) * 1) : 0;
        e = Math.hypot(Math.max(d, 0), H_) + Math.min(d, 0) - r;
        if (e >= DOT.m) continue;
        gx = outlineV(Q.O.d, x + v, y) - outlineV(Q.O.d, x - v, y);
        gy = outlineV(Q.O.d, x, y + v) - outlineV(Q.O.d, x, y - v);
        const g = Math.hypot(gx, gy) || 1,
          w = H_ / (Math.max(d, 0) + H_ || 1);
        gx *= (1 - w) / g;
        gy *= (1 - w) / g;
        gz = w * (z < 0 ? -st : st);
      } else {
        e = h - r;
        if (e >= DOT.m) continue;
        gz = st;
      }
      const l = (Math.hypot(gx, gy, gz) || 1) * k * (s ? -1 : 1);
      DOT.m = e;
      for (let j = 0; j < 3; j++) {
        DOT.n[j] = (m[j] * gx + m[4 + j] * gy + m[8 + j] * gz) / l;
        DOT.p[j] = U.p[j] + K.B[i * 4 + j];
      }
      is = true;
    }
  }
  return is;
}
// the deepest contact of a fish with the reef
const REEF_CONTACT = { m: 0, n: [0, 0, 0], p: [0, 0, 0], c: null };
function touchU(F, limbFade) {
  const K = F.droplets,
    sk = MZ(...F.p) < K.l + 3,
    B = K.B,
    nibble = !F.trialRun && ACTION && ACTION.F === F && ACTION.arrived && ACTION.type == 'nibble'; // when nibbling, it touches with its snout on purpose
  let is = false;
  REEF_CONTACT.m = 0;
  const takeIt = (e, i, x, y, z, c) => {
    if (nibble && K.O.B[i][0] > 4) return;
    const l = Math.hypot(x, y, z);
    if (l < 1e-6) return;
    REEF_CONTACT.m = e;
    REEF_CONTACT.n[0] = x / l;
    REEF_CONTACT.n[1] = y / l;
    REEF_CONTACT.n[2] = z / l;
    for (let j = 0; j < 3; j++) REEF_CONTACT.p[j] = F.p[j] + B[i * 4 + j] - REEF_CONTACT.n[j] * B[i * 4 + 3];
    REEF_CONTACT.c = c;
    is = true;
  };
  if (sk)
    for (let i = 0; i < K.n; i++) {
      const q = fieldV(ROCK_FIELD, F.p[0] + B[i * 4], F.p[1] + B[i * 4 + 1], F.p[2] + B[i * 4 + 2]);
      if (q && q[0] - B[i * 4 + 3] - limbFade < REEF_CONTACT.m)
        takeIt(q[0] - B[i * 4 + 3] - limbFade, i, q[1], q[2], q[3], null);
    }
  for (const C of COLLIDERS) {
    const x = F.p[0] - C.s[0],
      y = F.p[1] - C.s[1],
      z = F.p[2] - C.s[2],
      l = C.r + K.l;
    if (x * x + y * y + z * z > l * l) continue;
    const M = C.M,
      kk = 1 / (C.k * C.k),
      X = F.p[0] - M[12],
      Y = F.p[1] - M[13],
      Z = F.p[2] - M[14],
      st = C.c.kind != 'fan' ? 0 : X * M[8] + Y * M[9] + Z * M[10] < 0 ? -1 : 1,
      nu = (X * M[0] + Y * M[1] + Z * M[2]) * kk,
      nv = (X * M[4] + Y * M[5] + Z * M[6]) * kk,
      sv = st && fieldV(C.P, nu, nv, 0),
      above = sv && sv[0] < 0.4;
    for (let i = 0; i < K.n; i++) {
      const a = X + B[i * 4],
        b = Y + B[i * 4 + 1],
        c = Z + B[i * 4 + 2],
        u = (a * M[0] + b * M[1] + c * M[2]) * kk,
        v = (a * M[4] + b * M[5] + c * M[6]) * kk,
        w = (a * M[8] + b * M[9] + c * M[10]) * kk;
      // a sea fan is a thin wall: what decides is on which side the middle of the fish is, otherwise half of the points would pull it through
      if (st) {
        const h = w * st * C.k,
          r = B[i * 4 + 3];
        if (h < -2.6 || h > 2) continue;
        const q = fieldV(C.P, u, v, 0);
        if (!q || q[0] > 0.3) continue;
        if (above) {
          const e = h - 0.35 * C.k - r - limbFade;
          if (e < REEF_CONTACT.m) takeIt(e, i, M[8] * st, M[9] * st, M[10] * st, C.c);
        } else if (Math.abs(h) < r + 0.35 && REEF_CONTACT.m > -0.4) {
          // the middle is beside the fan and the fish hit it over the edge: back along the plane
          const g = nu - u,
            f = nv - v;
          takeIt(-0.4, i, M[0] * g + M[4] * f, M[1] * g + M[5] * f, M[2] * g + M[6] * f, C.c);
        }
        continue;
      }
      const q = fieldV(C.P, u, v, w);
      if (!q) continue;
      const nx = M[0] * q[1] + M[4] * q[2] + M[8] * q[3],
        ny = M[1] * q[1] + M[5] * q[2] + M[9] * q[3],
        nz = M[2] * q[1] + M[6] * q[2] + M[10] * q[3],
        e = q[0] * C.k - B[i * 4 + 3] - limbFade;
      if (e >= REEF_CONTACT.m || brokenOff(C.c, u, v, w)) continue;
      takeIt(e, i, nx, ny, nz, C.c);
    }
  }
  return is;
}
// dry run: the body of the fish at place p with a different orientation, only for touchU()
function bodyV(F, p, yaw, pit = 0) {
  const s = F.d.sizeF * F.k,
    c = Math.cos(yaw),
    z = Math.sin(yaw),
    a = Math.cos(pit),
    b = Math.sin(pit),
    G = {
      n: F.n,
      d: F.d,
      k: F.k,
      len: F.len,
      small: F.small,
      trialRun: true,
      p,
      MF: [-c * a * s, -b * s, -z * a * s, 0, -c * b * s, a * s, -z * b * s],
    };
  pocket(G);
  return G;
}
// how deep it would reach into the real branches and rock there; 0 = it fits
function bodyBlocks(F, p, yaw) {
  refreshColliders();
  return touchU(bodyV(F, p, yaw), 0.1) ? -REEF_CONTACT.m : 0;
}
// ---- response: an impact changes both speed and orientation, the water then damps it quickly
const BODY_HALF = 0.25;
function pushAway(F, n, j, p) {
  // j = change of speed in direction n, p = place of contact
  if (F.small) {
    for (let i = 0; i < 3; i++) F.cv[i] += n[i] * j;
    return;
  }
  const w = [0, 1, 2].map((i) => F.f[i] * F.v + F.collide[i] + n[i] * j),
    v = clampTo(0, F.v, dot(w, F.f));
  for (let i = 0; i < 3; i++) F.collide[i] = w[i] - F.f[i] * v;
  F.v = v;
  if (j < 1.2) return;
  const r = p.map((x, i) => x - F.p[i]),
    t = cross(r, n),
    I = (j * BODY_HALF) / (F.len * F.len * 0.2),
    s = norm(cross(F.f, [0, 1, 0]));
  F.spin[0] = clampTo(-3.5, 3.5, F.spin[0] - t[1] * I);
  F.spin[1] = clampTo(-2, 2, F.spin[1] + dot(t, s) * I);
  F.spin[2] = clampTo(-5, 5, F.spin[2] + dot(t, F.f) * I * 2.5);
  F.oo = clampTo(-1.3, 1.3, (F.oo || 0) + dot(n, s) * Math.min(1, j * 0.09)); // the body bends after a blow
}
const speedV = (F, n) =>
  F.small
    ? dot(F.cv, n)
    : F.v * dot(F.f, n) + dot(F.collide, n) + (F.dr ? dot(F.dr, n) : 0) + (F.from ? dot(F.from, n) : 0);
// the component that pushes into the obstacle simply disappears: sliding along it stays
const stopIt = (F, n) => {
  for (const q of [F.dr, F.from]) {
    const v = q ? dot(q, n) : 0;
    if (v < 0) for (let i = 0; i < 3; i++) q[i] -= n[i] * v;
  }
};
// main step: moves the fish after impacts, finds contacts, pushes them apart and decides who notices what
function spacing(dtTotal) {
  refreshColliders();
  const V = [];
  for (const F of FISH) if (!F.outside && !F.caught && !F.waits && F.stationIndex === undefined) V.push(F);
  for (const h of SCHOOLS) if (schoolAlive(h)) for (const F of h.F) if (!F.outside && !F.caught && !F.waits) V.push(F);
  for (const F of V) {
    const dt = F.time || dtTotal,
      ut = Math.exp(-dt * 2.3),
      ur = Math.exp(-dt * 3.2);
    F.from = F.from || [0, 0, 0];
    F.collide = F.collide || [0, 0, 0];
    if (F.small) F.cv = F.cv || [0, 0, 0]; // a schooling fish that the film led alone was not swimming with the school yet
    F.spin = F.spin || [0, 0, 0];
    F.cl = [0, 0, 0];
    F.slowTo = 0;
    F.ending = Math.max(0, (F.ending || 0) - dt * 0.6);
    const a = currentAt(F.p, T),
      b = currentAt(F.p, T - dt),
      w = (F.small ? 1.7 : 1.15) * (1 + 0.8 * STORM);
    for (let i = 0; i < 3; i++) F.p[i] += (a[i] - b[i]) * w + F.from[i] * dt;
    if (!F.small) {
      prepareFish(F);
      F.yaw = angleOf(F.yaw + F.spin[0] * dt);
      F.pit = clampTo(-0.7, 0.7, F.pit + F.spin[1] * dt);
      F.disc = (F.disc || 0) + F.spin[2] * dt;
      F.spin[2] -= F.disc * 26 * dt;
      for (let i = 0; i < 3; i++) {
        F.p[i] += F.collide[i] * dt;
        F.collide[i] *= ut;
        F.spin[i] *= ur;
      }
    }
    pocket(F);
  }
  const Z = HOST && HOST.who == 'turtle' ? HOST : null;
  if (HOST && HOST.who == 'manta' && HOST.p[0]) {
    for (const F of V) {
      const o = mantaDodge(HOST, F);
      if (!o) continue;
      const h = HOST.isNew ? o.whole : Math.min(o.shapeY, 40 * dtTotal);
      for (let i = 0; i < 3; i++) {
        F.p[i] += o.u[i] * h;
        if (!F.small) F.cl[i] += o.u[i] * Math.min(8, o.wingGap * 1.5);
      }
    }
    HOST.isNew = false;
  }
  for (let a = 0; a < V.length; a++) {
    const A = V[a];
    if (Z) {
      const q = A.p.map((v, i) => v - Z.p[i]),
        d = Math.hypot(...q) || 1,
        m = 16 + A.len;
      if (d < m + 6) {
        const s = (m + 6 - d) * 1.6;
        for (let i = 0; i < 3; i++) A.cl[i] += (q[i] / d) * s;
        if (d < m) for (let i = 0; i < 3; i++) A.p[i] += (q[i] / d) * Math.min((m - d) * 0.2, 14 * dtTotal);
      }
    }
    for (let b = a + 1; b < V.length; b++) {
      const B = V[b],
        x = A.p[0] - B.p[0],
        y = A.p[1] - B.p[1],
        z = A.p[2] - B.p[2],
        l = A.droplets.l + B.droplets.l;
      if (x * x + y * y + z * z > l * l) continue;
      if (huntsNow(A) && huntsNow(B)) continue; // a predator and its prey: the hunt decides about the contact
      if (cleansInFilm(A, B) || cleansInFilm(B, A)) continue; // the pushing apart would not let it into the client's mouth
      const sp = together(A, B),
        both = A.small && B.small,
        cutView = sp ? 0.1 : both ? 0.7 : A.small || B.small ? 1.6 : 1.1,
        limbFade = sp ? 0.05 : 0.2;
      if (!touchR(A, B, cutView + limbFade)) continue;
      const best = limbFade - DOT.m, // positive = the capsules overlap
        n = DOT.n,
        ma = A.len ** 3,
        mb = B.len ** 3,
        ka = mb / (ma + mb),
        kb = 1 - ka,
        s = (best + cutView) * (both ? 3.2 : 4);
      for (let i = 0; i < 3; i++) {
        A.cl[i] += n[i] * s * ka;
        B.cl[i] -= n[i] * s * kb;
      }
      const bl = Math.min(1, (best + cutView) / cutView),
        va = dot(A.f, n),
        vb = dot(B.f, n);
      // whoever sees the other one slows down; in a chase, after a fright and when backing out of an obstacle there is no time for that
      if (va < 0 && !A.chase && !A.knock && !A.slip) A.slowTo = Math.max(A.slowTo, -va * bl);
      if (vb > 0 && !B.chase && !B.knock && !B.slip) B.slowTo = Math.max(B.slowTo, vb * bl);
      if (best <= 0) continue;
      if (best > 0.6 && !sp) {
        // they got locked together while turning: the shortest way out keeps switching, the direction from centre to centre does not
        const l = Math.hypot(x, y, z) || 1,
          c = [x / l, y / l, z / l],
          u = norm(n.map((v, i) => v * 0.6 + c[i]));
        for (let i = 0; i < 3; i++) n[i] = u[i];
      }
      const h = Math.min(best, (both ? 14 : 24 + 14 * best) * dtTotal),
        vn = speedV(A, n) - speedV(B, n);
      for (let i = 0; i < 3; i++) {
        A.p[i] += n[i] * h * ka;
        B.p[i] -= n[i] * h * kb;
      }
      // it leans against the other fish, so it cannot finish turning into it
      for (const F of [A, B])
        if (!F.small) {
          F.om *= 1 - Math.min(0.6, 9 * dtTotal);
          F.spin[0] *= 1 - Math.min(0.6, 6 * dtTotal);
        }
      if (vn < 0) {
        const m = [-n[0], -n[1], -n[2]],
          j = -vn * (vn < -1.5 ? 1.3 : 1),
          p = [...DOT.p];
        stopIt(A, n);
        stopIt(B, m);
        pushAway(A, n, j * ka, p);
        pushAway(B, m, j * kb, p);
        if (!sp && vn < -1.8) {
          collisionHit(A, n, p, -vn * ka * 2, B);
          collisionHit(B, m, p, -vn * kb * 2, A);
        }
      }
    }
  }
  for (const F of V) {
    const dt = F.time || dtTotal,
      m = Math.hypot(...F.cl),
      k = m > 8 ? 8 / m : 1,
      t = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < 3; i++) F.from[i] += (F.cl[i] * k - F.from[i]) * t;
    if (F.slowTo > 0.05) {
      const b = 1 - Math.exp(-dt * 3.5 * F.slowTo);
      if (F.small) for (let i = 0; i < 3; i++) F.cv[i] *= 1 - b * 0.6;
      else F.v *= 1 - b;
    }
    F.waterDepth = 0;
    // a slow fish that touched nothing last time can wait one step
    const waitsFor = SAVING.everyOther > 1 && !F.farther && !F.touched && F.v < 12 && (F.skipContact = !F.skipContact);
    F.touched = false;
    // whoever is scratching touches the rock on purpose
    if (!waitsFor && !(ACTION && ACTION.F === F && ACTION.arrived && ACTION.type == 'scratching'))
      for (let o = 0, zb = 40 * dt; o < 4 && zb > 0 && touchU(F, F.small ? 0.05 : 0.12); o++) {
        F.touched = true;
        F.touchT = T;
        const n = [...REEF_CONTACT.n],
          p = [...REEF_CONTACT.p],
          c = REEF_CONTACT.c,
          h = Math.min(-REEF_CONTACT.m, zb),
          vn = speedV(F, n);
        zb -= h;
        if (o == 3) {
          F.waterDepth = -REEF_CONTACT.m;
          F.headCoral = c && addScaled(c.p, c.u, c.r * c.v * 0.3);
        }
        for (let i = 0; i < 3; i++) F.p[i] += n[i] * h;
        F.ending += dt * 1.6;
        F.endN = n;
        if (vn < 0) {
          stopIt(F, n);
          const w = F.small ? vn : F.v * dot(F.f, n) + dot(F.collide, n);
          if (w < 0) pushAway(F, n, -w * (vn < -2.5 ? 1.25 : 1), p);
          if (vn < -2.2) collisionHit(F, n, p, -vn, null, c);
        }
      }
    // it got stuck between branches and the opposite sides pull at it: out by the shortest way from the centre of the coral or from the rock
    if (F.waterDepth > 0.5) {
      const s = F.headCoral ? norm(addScaled(F.p, F.headCoral, -1)) : grad(...F.p);
      F.p = addScaled(F.p, s, 16 * dt);
    }
    for (let i = 0; i < 3; i++) F.MF[12 + i] = F.p[i];
    // it rubs against the rock and cannot go on: a grazer starts nibbling, stuckMove() in swimming handles the others
    if (F.ending > 0.9 && F.endN) {
      F.ending = 0;
      if (F.grazing && !F.retargetT && !F.rockAction && !F.knock) F.retargetT = 0.01;
    }
  }
}
// ---- what the fish does about it: s = strength (cm/s), who = whom it hit, c = which coral
function collisionHit(F, n, p, s, who, c) {
  if (F.small || huntsNow(F) || (F.knock && F.knock.t < 0.5) || F.sleeps > 0.5 || s < 2.2) return;
  if (who) {
    if (s < 3 && T < (F.disturbanceT || 0)) return;
    F.knock = { t: 0, om: 0, to: 0.5 + Math.min(0.7, s * 0.06), n, s, who };
    F.am = Math.min(1.1, 0.5 + s * 0.06);
    if (s > 6) {
      murk(p, 1, [0, 0.4, 0.4]);
      soundEffect('nudge', p);
    }
  } else {
    if (F.grazing && s < 5) return;
    const hard = s > 6.5;
    if (!hard && (s < 3.2 || T < (F.disturbanceT || 0))) return; // over a tiny tap it just slides
    F.knock = { t: 0, om: hard ? 0.7 + Math.min(0.9, (s - 6) * 0.09) : 0, n, s };
    F.knock.to = F.knock.om + (hard ? 1.5 : 0.7);
    soundEffect(hard ? 'collision' : 'nudge', p);
    crumble(p, Math.round(2 + s), c ? 'polyp' : 'sand', 0.8, addScaled([0, 0.5, 0.8], n, 1.2 + s * 0.22));
    if (s > 4) {
      murk(p, Math.round(Math.min(9, s * 0.6)), addScaled([0, 0.3, 0.5], n, 1 + s * 0.12));
      if (!c) crumble(p, 8, 'algae', 1.4, addScaled([0, 0.6, 0.8], n, 2));
      smallLifeStartle(p);
    }
    if (hard) {
      if (ACTION && ACTION.F === F && ACTION.type == 'collision') ACTION.finished = true;
      // by itself a branch breaks off only now and then, on request from the menu every time
      const wish = ACTION && ACTION.F === F && ACTION.wish;
      if (c && s > 8 && (wish || T > breakT)) breakOff(c, p, n, s, F);
      // a frightened school scatters for a while
      for (const h of SCHOOLS)
        for (const G of h.F) {
          const d = dist(G.p, p);
          if (!G.outside && G.cv && d < 26 && !(G.sleeps > 0.5))
            for (let i = 0; i < 3; i++) G.cv[i] += ((G.p[i] - p[i]) / (d || 1)) * (26 - d) * 0.45;
        }
    }
  }
  F.disturbanceT = T + (who ? 2.5 : 14);
  F.target = null;
  F.zr = null;
}
// leads the fish after an impact: it hangs stunned for a while, shakes itself and only then swims away; returns true while it leads it
function liveHit(F, dt) {
  const Q = F.knock;
  if (!Q) return false;
  if (F.rockAction && !(ACTION && ACTION.F === F && ACTION.finished)) {
    F.knock = null;
    return false;
  }
  prepareFish(F);
  Q.t += dt;
  const from = Math.atan2(Q.n[2], Q.n[0] + 1e-6),
    kl = Math.sqrt(F.d.sizeF);
  F.wants = 0;
  F.brake = 1;
  if (Q.t < Q.om) {
    // stunned: it does not stroke, sinks slowly, rocks and its eyes roll
    F.v *= Math.exp(-dt * 4);
    F.am = (F.am || 0) * Math.exp(-dt * 6);
    F.zb = 0;
    F.om *= Math.exp(-dt * 3);
    F.spin[2] += Math.sin(Q.t * 6.5) * 9 * dt;
    F.p[1] -= dt * 0.9;
    F.pc = [Math.cos(Q.t * 13) * 0.13, Math.sin(Q.t * 13) * 0.13];
    F.pt = 0.4;
  } else {
    const t = Q.t - Q.om,
      tr = Q.who ? 0 : (1 - ss(0.25, 0.75, t)) * (Q.om ? 1 : 0.45);
    // shaking off: quick, small jerks of the head from side to side
    F.yaw = angleOf(F.yaw + Math.cos(t * 34) * tr * 5.5 * dt);
    const e = angleOf(from - F.yaw),
      target = Q.who ? clampTo(-3.2, 3.2, e * 2.4) : clampTo(-2.2, 2.2, e * 1.5) * ss(0.2, 0.6, t);
    F.om += (target - F.om) * (1 - Math.exp(-dt * 7));
    F.yaw = angleOf(F.yaw + F.om * dt);
    F.wants = tr > 0.1 ? 0 : clampTo(-1.4, 1.4, e);
    F.pit += (clampTo(-0.35, 0.35, Q.n[1] * 0.5) - F.pit) * (1 - Math.exp(-dt * 2.5));
    // whoever a lunging predator hits (over 100 cm/s) jumps aside, but does not take over its speed
    const v =
      (Q.who ? 4 + Math.min(Q.s, 20) * 0.7 : 1.5 + 4 * ss(0.4, 1.1, t)) * kl * clampTo(0.15, 1, Math.cos(e) + 0.45);
    F.v += (v - F.v) * (1 - Math.exp(-dt * (Q.who ? 5 : 2.5)));
    takeShot(F, Q.who || t > 0.6 ? 0.85 : 0.25, dt);
    if (Q.who) {
      // looks back at whoever it hit
      const d = Q.who.p.map((x, i) => x - F.p[i]),
        l = Math.hypot(...d) || 1;
      F.pc = [(-dot(d, F.f) / l) * 0.17, (d[1] / l) * 0.12];
      F.pt = 0.3;
    }
  }
  F.vy = F.yaw;
  F.vp = F.pit;
  finishMove(F, dt);
  if (Q.t > Q.to) {
    F.knock = null;
    F.brake = 0;
    if (F.rockAction) rockEnd();
    if (!F.chase && !F.client) {
      newTarget(F);
      F.lookTimer = 0;
    }
  }
  drive(F, dt);
  return true;
}
// ---- a broken-off piece: a white scar stays on the coral, the fragment rolls down. The scar grows over in time
const FRAGMENTS = [],
  FRAGILE = { coral: [1.5, 1.9], branch: [1.4, 1.9], plate: [1.5, 1.1], brain: [1.7, 0.55], mushroom: [1.6, 0.6] }, // radius and depth of the break in cm
  BREAK0 = new Float32Array(8);
let breakT = 0;
// scars of coral c for the shader; the ecosystem remembers them (ECO.scar), so they outlive closing the page and heal with it
const breaks = (c, scar = ECO_VIEW.scar) => {
  const o = { uLo: BREAK0, uLn: BREAK0, uLs: [0, 0] },
    J = scar.filter((q) => q[0] == c.i);
  if (J.length) {
    o.uLo = new Float32Array(8);
    o.uLn = new Float32Array(8);
    J.slice(0, 2).forEach((q, i) => {
      o.uLo.set([q[1], q[2], q[3], q[7]], i * 4);
      o.uLn.set([q[4], q[5], q[6], q[8]], i * 4);
      o.uLs[i] = q[9];
    });
  }
  return o;
};
function brokenOff(c, x, y, z) {
  for (const q of ECO.scar)
    if (q[0] == c.i && q[9] > 0.5) {
      const a = x - q[1],
        b = y - q[2],
        d = z - q[3],
        h = a * q[4] + b * q[5] + d * q[6];
      if (h > 0 && h < q[8] + 0.6 && a * a + b * b + d * d - h * h < (q[7] + 0.3) ** 2) return true;
    }
  return false;
}
function breakOff(c, p, n, s, F) {
  const K = FRAGILE[c.kind];
  if (!K || ECO.scar.filter((l) => l[0] == c.i).length > 1 || ECO.scar.length > 7) return;
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]),
    toLocal = (q) => [0, 4, 8].map((j) => (q[0] * M[j] + q[1] * M[j + 1] + q[2] * M[j + 2]) / (k * k)),
    q = toLocal(p.map((v, i) => v - M[12 + i])),
    m = norm(toLocal(n)),
    branchy = c.kind == 'coral' || c.kind == 'branch',
    u8 = c.kind == 'coral' ? DATA.coral : DATA.tv[c.kind],
    d = new DataView(u8.buffer, u8.byteOffset),
    N = d.getUint32(0, true),
    scale = d.getFloat32(8, true) / 32767,
    V = new Float32Array(N * 3);
  // the projection nearest to the place of impact: the tip on branches, the top of the bump elsewhere
  const os = branchy ? norm(m.map((v, i) => v * 0.7 + (i == 1 ? 0.8 : 0) + q[i] * 0.04)) : m;
  let b = -1,
    bs = -1e9;
  for (let i = 0; i < N; i++) {
    let l = 0,
      h = 0;
    for (let j = 0; j < 3; j++) {
      const v = (V[i * 3 + j] = d.getInt16(20 + i * 20 + j * 2, true) * scale),
        e = v - q[j];
      l += e * e;
      h += e * os[j];
    }
    l = Math.sqrt(l) * k;
    if (l < (branchy ? 3.4 : 1.6) && h * k - l * 0.75 > bs) {
      bs = h * k - l * 0.75;
      b = i;
    }
  }
  if (b < 0) return;
  const r = K[0] / k,
    hl = (K[1] * clampTo(0.8, 1.25, s / 13)) / k,
    sp = [0, 1, 2].map((j) => V[b * 3 + j] - os[j] * hl),
    L_ = { c, s: sp, n: os, r, h: hl * 1.6 },
    A = fragmentMesh(u8, V, L_, c);
  if (!A) return;
  // the blow weakens the coral, the loosened tissue fertilizes the water a little and attracts curious fish
  ECO.scar.push([c.i, ...sp, ...os, r, hl * 1.6, 1]);
  ECO.z = e01(ECO.z + 0.006);
  LURE = LURE || { p: addScaled(addScaled(p, n, 5), [0, 1, 2], 1), t: T + 75 };
  breakT = T + 300;
  const w = [0, 1, 2].map((j) => M[j] * A.s[0] + M[4 + j] * A.s[1] + M[8 + j] * A.s[2] + M[12 + j]),
    R = [0, 1, 2].map((j) => [M[j] / k, M[4 + j] / k, M[8 + j] / k]);
  FRAGMENTS.push({
    mesh: A.mesh,
    k,
    rr: A.r * k,
    p: w,
    v: addScaled(addScaled([0, 1.2, 1.6], n, 2.4 + s * 0.16), F.f, -0.5),
    R,
    w: [rn() * 5 - 2.5, rn() * 4 - 2, rn() * 6 - 3],
    t: 0,
    calm: 0,
    c,
  });
  while (FRAGMENTS.length > 6) releaseIt(FRAGMENTS.shift());
  murk(w, 7, addScaled([0, 0.4, 0.8], n, 1));
  crumble(w, 16, 'bone', 1.2, addScaled([0, 0.8, 1], n, 2.6));
  ECO_VIEW = ecoSnapshot();
  submitDraw(Ld, 0.35);
  ecoSave();
}
// branching corals also reproduce this way: a live fragment that lands on the rock sometimes attaches and starts growing a new coral
function clingTo(u, n) {
  if (
    (u.c.kind != 'branch' && u.c.kind != 'coral') ||
    n[1] < 0.35 ||
    rn() > 0.45 * eS(0.35, 0.8, ECO.k) ||
    CORALS.filter((c) => c.isNew).length >= 8 ||
    CORALS.some((c) => dist(c.p, u.p) < c.r * 0.8 + 2.5)
  )
    return;
  const q = {
    kind: 'branch',
    p: addScaled(u.p, n, -u.rr * 0.5),
    u: norm(addScaled(n, [0, 0.5, 0.1], 1)),
    f: rn() * 6,
    b: u.c.b,
    day: reefDay() + 1,
  };
  addCoral(q);
  ecoEvent('new_coral', q.kind, '', q.p, 0.7);
  growth();
  if (!PREVIEW && !(typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) {
    (ST.fresh = ST.fresh || []).push(q);
    saveState();
  }
}
const releaseIt = (u) => {
  for (const b of u.mesh.bu) gl.deleteBuffer(b);
  gl.deleteVertexArray(u.mesh.va);
};
// cuts what is behind the plane of the break out of the coral mesh and closes the cut with a white face
function fragmentMesh(u8, V, L_, c) {
  const d = new DataView(u8.buffer, u8.byteOffset),
    n = d.getUint32(0, true),
    m = d.getUint32(4, true),
    ib = d.getUint32(12, true),
    o0 = 20 + n * 20,
    ix = (i) => (ib == 2 ? d.getUint16(o0 + i * 2, true) : d.getUint32(o0 + i * 4, true)),
    explanation = (i) =>
      (V[i * 3] - L_.s[0]) * L_.n[0] + (V[i * 3 + 1] - L_.s[1]) * L_.n[1] + (V[i * 3 + 2] - L_.s[2]) * L_.n[2],
    insideCells = new Uint8Array(n);
  let S = [0, 0, 0],
    q = 0;
  for (let i = 0; i < n; i++) {
    const h = explanation(i);
    if (h < -0.6 || h > L_.h) continue;
    const l = (V[i * 3] - L_.s[0]) ** 2 + (V[i * 3 + 1] - L_.s[1]) ** 2 + (V[i * 3 + 2] - L_.s[2]) ** 2 - h * h;
    if (l > L_.r * L_.r) continue;
    insideCells[i] = h > 0 ? 2 : 1;
    if (h > 0) {
      for (let j = 0; j < 3; j++) S[j] += V[i * 3 + j];
      q++;
    }
  }
  if (q < 12) return null;
  S = S.map((v) => v / q);
  const P = [],
    I = [],
    nv = new Map(),
    scan = !c.bar,
    b =
      c.bar ||
      [
        [0.3, 0.15, 0.06],
        [0.45, 0.26, 0.12],
        [0.5, 0.42, 0.62],
      ].map((q) => q.map((v, j) => v * scanShade(c)[j])),
    point = (i) => {
      if (nv.has(i)) return nv.get(i);
      const o = 20 + i * 20,
        h = Math.min(0, explanation(i)),
        E = [0, 2, 4].map((j) => d.getUint16(o + 12 + j, true) / 65535);
      let e = d.getInt8(o + 8) / 127,
        f = d.getInt8(o + 9) / 127;
      const z = 1 - Math.abs(e) - Math.abs(f);
      if (z < 0) [e, f] = [(1 - Math.abs(f)) * (e < 0 ? -1 : 1), (1 - Math.abs(e)) * (f < 0 ? -1 : 1)];
      const x = scan ? 0.4 : E[0],
        y = c.kind == 'coral' ? ss(0.12, 0.85, E[2]) : E[2],
        ba = [0, 1, 2].map((j) => lerp1(lerp1(b[0][j], b[1][j], x), b[2][j], y)),
        r = P.length / 10;
      P.push(...[0, 1, 2].map((j) => V[i * 3 + j] - L_.n[j] * h - S[j]), ...norm([e, f, z]), ...ba, 0);
      nv.set(i, r);
      return r;
    },
    short = new Map();
  for (let i = 0; i < m; i += 3) {
    const T_ = [ix(i), ix(i + 1), ix(i + 2)];
    if (T_.some((v) => !insideCells[v]) || !T_.some((v) => insideCells[v] == 2)) continue;
    const w = T_.map(point);
    I.push(...w);
    for (let j = 0; j < 3; j++) {
      const a = w[j],
        e = w[(j + 1) % 3],
        k = Math.min(a, e) + '_' + Math.max(a, e);
      short.has(k) ? short.delete(k) : short.set(k, [a, e]);
    }
  }
  if (I.length < 24 || P.length > 6e5) return null;
  // closing the cut: a fan from the middle of the edge
  const K = [...short.values()];
  if (K.length) {
    const s = [0, 0, 0];
    for (const [a] of K) for (let j = 0; j < 3; j++) s[j] += P[a * 10 + j] / K.length;
    const st = P.length / 10,
      g = L_.n.map((v) => -v);
    P.push(...s, ...g, 0.8, 0.77, 0.68, 1);
    for (const [a, e] of K) {
      const r = P.length / 10;
      for (const v of [a, e]) P.push(...P.slice(v * 10, v * 10 + 3), ...g, 0.8, 0.77, 0.68, 1);
      I.push(st, r + 1, r);
    }
  }
  let r = 0;
  for (let i = 0; i < P.length; i += 10) r = Math.max(r, Math.hypot(P[i], P[i + 1], P[i + 2]));
  return { mesh: buildMesh(P, I), s: S, r };
}
function fragmentsStep(dt) {
  for (let i = FRAGMENTS.length - 1; i >= 0; i--) {
    const u = FRAGMENTS[i];
    u.t += dt;
    if (u.calm > 45 || u.t > 120 || u.p[1] < -190) {
      releaseIt(u);
      FRAGMENTS.splice(i, 1);
      continue;
    }
    if (u.calm > 0) {
      u.calm += dt;
      continue;
    }
    // limestone in water: heavy, but the water slows and rocks it
    const br = Math.exp(-dt * 1.5);
    u.v[1] -= 15 * dt;
    for (let k = 0; k < 3; k++) {
      u.v[k] *= br;
      u.p[k] += u.v[k] * dt;
    }
    const l = Math.hypot(...u.w) * dt;
    if (l > 1e-5) {
      const o = norm(u.w),
        C = Math.cos(l),
        S = Math.sin(l),
        X = [0, 1, 2].map((s) => u.R.map((r) => r[s])),
        Y = X.map((x) => {
          const e = cross(o, x),
            g = dot(o, x) * (1 - C);
          return x.map((v, j) => v * C + e[j] * S + o[j] * g);
        });
      u.R = [0, 1, 2].map((j) => Y.map((x) => x[j]));
    }
    let best = u.rr * 0.55,
      N = null;
    const trial = (e, x, y, z) => {
        if (e < best) {
          best = e;
          N = norm([x, y, z]);
        }
      },
      q = fieldV(ROCK_FIELD, ...u.p);
    if (q) trial(q[0], q[1], q[2], q[3]);
    if (u.t > 0.5)
      for (const C of COLLIDERS) {
        const M = C.M,
          e = u.p.map((v, i) => v - M[12 + i]);
        if (dist(u.p, C.s) > C.r + 2) continue;
        const g = fieldV(C.P, ...[0, 4, 8].map((j) => (e[0] * M[j] + e[1] * M[j + 1] + e[2] * M[j + 2]) / (C.k * C.k)));
        if (g) trial(g[0] * C.k, ...[0, 1, 2].map((j) => M[j] * g[1] + M[4 + j] * g[2] + M[8 + j] * g[3]));
      }
    if (N) {
      const v = dot(u.v, N);
      u.p = addScaled(u.p, N, Math.min(u.rr * 0.55 - best, 20 * dt));
      if (v < 0) {
        const t = addScaled(u.v, N, -v),
          o = cross(N, t);
        if (v < -1.5) {
          crumble(addScaled(u.p, N, -u.rr * 0.5), 4, 'sand', 0.6, addScaled([0, 0.2, 0.4], N, 1));
          soundEffect('clink', u.p);
        }
        u.v = addScaled(
          t.map((x) => x * 0.86),
          N,
          -v * 0.32,
        );
        u.w = o.map((x) => (x / Math.max(0.4, u.rr)) * 0.8);
      }
      u.dot = (u.dot || 0) + dt;
      if ((Math.hypot(...u.v) < 0.7 && N[1] > 0.4) || u.dot > 5) {
        u.calm = 0.01;
        if (q && best == q[0]) clingTo(u, N);
      }
    }
  }
}
const fragmentsList = () =>
  FRAGMENTS.filter((u) => Math.abs(u.p[1] - EYE[1]) < 44).map((u) => {
    const k = u.k * (1 - 0.98 * ss(40, 45, u.calm)); // in the end it gets lost in the sand
    return OBSTACLE_BODY(8, u.p, u.rr + 0.3, {
      M: new Float32Array([...[0, 1, 2].flatMap((s) => [...u.R.map((r) => r[s] * k), 0]), ...u.p, 1]),
      u,
    });
  });
