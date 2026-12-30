// ---------- moon jellyfish (Aurelia): the bell contracts, pushes out water, the body leaps up, then the bell opens elastically and fills again
// Nothing here has a prescribed path. The muscle changes the shape of the bell, the drag of the water comes from the speed of its walls and only that moves the jellyfish.
// The unit of shape is the length of the bell from the top to the rim, in the scene it is multiplied by the size m.k (centimetres).
const MN = 20,
  MS = 9,
  PULL = 5.5; // segments of a cut through the bell, nodes of the trail, how much more effective a stroke is than drag (the vortex under the bell pushes back into the palm)
// a cut through the bell: C contraction at the top, M contraction of the rim (comes later), O back bend of the soft hem. Returns the radius, height and angle of the wall
function jellyShape(q, C, M, O) {
  let r = 0,
    y = 0;
  for (let i = 0; i <= MN; i++) {
    const s = i / MN,
      c = C + (M - C) * s * s,
      t = (0.1 * s + 0.98 * s ** 1.7) * (1 - c) + 2.02 * s ** 1.25 * c - O * ss(0.72, 1, s);
    if (i) {
      const a = (t + q[i * 4 - 2]) / 2;
      r += Math.cos(a) / MN;
      y -= Math.sin(a) / MN;
    }
    q[i * 4] = r;
    q[i * 4 + 1] = y;
    q[i * 4 + 2] = t;
    q[i * 4 + 3] = 0;
  }
  // heights are taken relative to the centre of mass, so that stretching the bell alone does not move the jellyfish
  let S = 0,
    Y = 0;
  for (let i = 1; i <= MN; i++) {
    const w = q[i * 4] * (1.15 - i / MN);
    S += w;
    Y += w * q[i * 4 + 1];
  }
  Y /= S;
  for (let i = 0; i <= MN; i++) q[i * 4 + 1] -= Y;
  return q;
}
// force of the water along the axis: every ring of the wall pushes against the water by how fast it moves perpendicular to itself, plus the current pushed out of the mouth of the bell
function jellyPower(a, b, dt, v) {
  let F = 0,
    V0 = 0,
    V1 = 0;
  for (let i = 1; i <= MN; i++) {
    const j = i * 4,
      t = (a[j + 2] + b[j + 2]) / 2,
      r = (a[j] + b[j]) / 2,
      n = Math.cos(t),
      w = ((b[j] - a[j]) / dt) * Math.sin(t) + ((b[j + 1] - a[j + 1]) / dt + v) * n;
    const f = (-w * Math.abs(w) * n * r) / MN;
    F += f > 0 ? f * PULL : f;
    V0 += a[j] ** 2 * (a[j - 3] - a[j + 1]);
    V1 += b[j] ** 2 * (b[j - 3] - b[j + 1]);
  }
  const Q = (V0 - V1) / dt;
  return F * 2.6 + (Math.sign(Q) * Q * Q * (Q > 0 ? 18 : 2)) / Math.max(0.2, b[MN * 4] ** 2);
}
// ---- swarms: each has its own water and slowly rolls with it. Jellyfish do not follow each other like fish, the current and the changes of rising and sinking keep them together
const newJelly = (h, i) => {
  const a = rn() * 6.283,
    b = rn() * 2 - 1,
    q = Math.cbrt(rn()),
    s = Math.sqrt(1 - b * b),
    k = (i % 7 == 0 ? 1.3 : 1) * (1.9 + 2.1 * rn() * rn() + 0.5 * rn()),
    m = {
      h,
      k,
      o: i,
      p: [Math.cos(a) * s * q, b * q, Math.sin(a) * s * q].map((v, j) => h.c[j] + v * h.R[j]),
      n: norm([(rn() - 0.5) * 1.3, 0.5 + rn(), (rn() - 0.5) * 0.9]),
      X: [1, 0, 0],
      w: [0, 0, 0],
      u: [0, 0, 0],
      P: (0.8 + 0.2 * k) * (0.88 + rn() * 0.24),
      f: rn(),
      C0: 0,
      C: 0,
      M: 0,
      O: 0,
      power: 1,
      calm: 0,
      scared: 0,
      upward: rn() < 0.62,
      ot: rn() * 6.283,
      al: 0,
      color: rn(),
      v: 0,
      as: [0, 0],
      q: new Float32Array(MN * 4 + 4),
      q0: new Float32Array(MN * 4 + 4),
      S: new Float32Array(MS * 4),
      d: [0, 1, 0],
    };
  for (let u = 0; u < 30 && clearance(...m.p) < k + 2; u++)
    m.p = m.p.map((v, j) => v + (h.c[j] - v) * 0.12 + (rn() - 0.5) * 3);
  jellyShape(m.q, 0, 0, 0);
  m.X = norm(cross(m.n, [0.3, 0.2, 1]));
  for (let i = 0; i < MS; i++) {
    for (let j = 0; j < 3; j++) m.S[i * 4 + j] = m.p[j] - m.n[j] * k * (0.1 + i * 0.19);
    m.S[i * 4 + 3] = 1;
  }
  return m;
};
// only a few in open water far beyond the edge of the reef, where fish do not swim (those stay in front of z = -28)
const JELLY_GROUPS = [
  { c: [-47, 2, -57], R: [13, 12, 9], n: 6 },
  { c: [-56, -50, -52], R: [11, 13, 9], n: 4 },
  { c: [-55, -100, -52], R: [11, 13, 9], n: 4 },
].map((h, i) => {
  h.c = freeSpace(h.c, 14);
  h.c0 = [...h.c];
  h.uh = [0, 0, 0];
  h.f = i * 2.1;
  h.M = Array.from({ length: h.n }, (_, j) => newJelly(h, j));
  return h;
});
// is the swarm at least partly in the shot? In portrait much more water above and below is visible in the distance
const jellyVisible = (h) => {
  const d = EYE[2] - h.c[2];
  return Math.abs(h.c[1] - EYE[1] + (2.5 * d) / 79) < TGY * d + h.R[1] + 12;
};
// fish have priority: where they swim in the picture, the swarm of jellyfish slowly floats away. Computed in angles from the eye, returns the shift in centimetres
function jellyDodge(h) {
  const d = EYE[2] - h.c[2],
    o = [0, 0],
    tryIt = (p, rx, ry) => {
      const e = EYE[2] - p[2];
      if (e < 8) return;
      const a = ((h.c[0] - EYE[0]) / d - (p[0] - EYE[0]) / e) / (h.R[0] / d + rx / e),
        b = ((h.c[1] - EYE[1]) / d - (p[1] - EYE[1]) / e) / (h.R[1] / d + ry / e),
        l = Math.hypot(a, b) || 1;
      if (l < 1) {
        o[0] += (a / l) * (1 - l);
        o[1] += (b / l) * (1 - l);
      }
    };
  for (const F of FISH) if (!F.outside && !F.atHome && !F.cleaned) tryIt(F.p, F.len, F.len);
  for (const g of SCHOOLS) if (g.V && !g.F[0].outside) tryIt(g.V.p, g.R[0], g.R[1]);
  const l = Math.hypot(...o);
  return o.map((v) => (v * 16) / Math.max(1, l));
}
const VORTICES = []; // crumbs carried by the ring vortex that the jellyfish throws below itself with every contraction
let jellyDebt = 0;
function jellyStep(dtTotal) {
  jellyDebt += dtTotal;
  if (stepN % SAVING.everyOther) return;
  const dt = jellyDebt;
  jellyDebt = 0;
  const calm = ss(0.75, 0.35, STORM),
    densityAt = clampTo(0.35, 1, 0.3 + ECO.p * 1.7);
  for (const h of JELLY_GROUPS) {
    const no = (L.night || 0) * (h.c0[1] < -20 ? 9 : 2),
      uh = jellyVisible(h) ? jellyDodge(h) : [0, 0];
    for (let j = 0; j < 2; j++) h.uh[j] += (uh[j] - h.uh[j]) * (1 - Math.exp(-dt * 0.25));
    for (let j = 0; j < 3; j++) {
      const c =
        h.c0[j] +
        h.uh[j] +
        (j == 1 ? no - 14 * STORM : 0) +
        Math.sin(T * [0.031, 0.023, 0.027][j] + h.f * (j + 1)) * [3, 3, 5][j];
      h.c[j] += clampTo(-1.2 * dt, 1.2 * dt, c - h.c[j]);
    }
    if (!jellyVisible(h)) continue;
    for (const m of h.M) {
      m.al += (((m.o + 0.5) / h.n < densityAt ? 1 : 0) * calm - m.al) * (1 - Math.exp(-dt * (m.t ? 0.35 : 60)));
      m.t = (m.t || 0) + dt;
      if (m.al > 0.01) jellySwim(m, dt);
    }
    // contact of two bells: they push each other away and both turn aside
    for (let a = 0; a < h.M.length; a++)
      for (let b = a + 1; b < h.M.length; b++) {
        const A = h.M[a],
          B = h.M[b],
          l = (A.k + B.k) * 1.05,
          x = A.p[0] - B.p[0],
          y = A.p[1] - B.p[1],
          z = A.p[2] - B.p[2],
          d = Math.hypot(x, y, z) || 1;
        if (d > l || A.al < 0.05 || B.al < 0.05) continue;
        const s = ((l - d) / d) * 1.5 * dt;
        [x, y, z].forEach((v, j) => {
          A.onceFired = B.onceFired = 1;
          A.u[j] += v * s;
          B.u[j] -= v * s;
          A.w[j] += (A.n[(j + 1) % 3] * [x, y, z][(j + 2) % 3] - A.n[(j + 2) % 3] * [x, y, z][(j + 1) % 3]) * s * 0.12;
          B.w[j] -= (B.n[(j + 1) % 3] * [x, y, z][(j + 2) % 3] - B.n[(j + 2) % 3] * [x, y, z][(j + 1) % 3]) * s * 0.12;
        });
      }
  }
  for (let i = VORTICES.length - 1; i >= 0; i--) {
    const q = VORTICES[i];
    q.t += dt;
    if (q.t > q.d) {
      VORTICES.splice(i, 1);
      continue;
    }
    const u = Math.exp(-q.t * 1.5),
      a = q.t * 2.6 * u; // the ring sinks, widens and rolls inwards meanwhile
    for (let j = 0; j < 3; j++)
      q.p[j] +=
        (q.n[j] * (-q.v * u * (1 + 0.7 * Math.cos(q.f + a * 3))) +
          q.e[j] * q.v * u * (0.3 + 0.7 * Math.sin(q.f + a * 3))) *
        dt;
  }
}
// where the jellyfish wants to go: it looks around at the start of every contraction, between contractions it only drifts
function jellyDir(m) {
  const h = m.h,
    x = m.p.map((v, j) => (v - h.c[j]) / h.R[j]);
  if (m.upward && x[1] > 0.55 + 0.35 * Math.sin(m.ot)) m.upward = false;
  else if (!m.upward && x[1] < -0.55 - 0.3 * Math.sin(m.ot * 2)) m.upward = true;
  m.ot += (rn() - 0.5) * 0.9;
  const d = [
    Math.cos(m.ot) * 0.42 - x[0] * Math.abs(x[0]) * 1.7,
    (m.upward ? 0.95 : -0.3 + 0.35 * Math.sin(m.ot * 1.7)) - x[1] * Math.abs(x[1]) * 0.8,
    Math.sin(m.ot) * 0.38 - x[2] * Math.abs(x[2]) * 1.7,
  ];
  for (const G of h.M)
    if (G !== m && G.al > 0.05) {
      const e = m.p.map((v, j) => v - G.p[j]),
        l = Math.hypot(...e) || 1,
        r = (m.k + G.k) * 2.4;
      if (l < r) for (let j = 0; j < 3; j++) d[j] += (e[j] / l) * (1 - l / r) * 1.5;
    }
  const o = clearance(...m.p),
    r = m.k * 2 + 5;
  if (o < r) {
    const g = grad(...m.p);
    for (let j = 0; j < 3; j++) d[j] += g[j] * (1 - o / r) * 3;
  }
  m.d = norm(d);
  m.calm = m.upward ? (rn() < 0.08 ? 1 + rn() * 1.4 : rn() * 0.12) : rn() < 0.3 ? 1.2 + rn() * 1.8 : 0.15 + rn() * 0.45;
  m.power = (m.upward ? 0.98 : 0.78) + rn() * 0.14;
  m.leaving = 0.92 + rn() * 0.16;
}
function jellySwim(m, dt) {
  const k = m.k;
  // a fish or turtle that brushes against it frightens the jellyfish: quick short contractions
  for (const F of [...FISH, ...(HOST ? [HOST] : [])]) {
    if (F.outside) continue;
    const r = k + (F.len || 18) * 0.62;
    if (farAway(m.p, F.p, r)) continue;
    const q = m.p.map((v, j) => v - F.p[j]),
      l = Math.hypot(...q) || 1;
    if (l < r) {
      m.scared = 1.6;
      m.onceFired = 1;
      for (let j = 0; j < 3; j++) {
        m.u[j] += (q[j] / l) * (r - l) * 3 * dt;
        if (F.from) F.from[j] -= (q[j] / l) * (r - l) * 4 * dt;
      }
    }
  }
  m.scared = Math.max(0, m.scared - dt);
  // bioluminescence: irritation lights up the whole rim, an ordinary contraction only now and then. A wave of light runs around the hem and dies out
  if (m.onceFired && !(m.sv > 0.25)) {
    m.sv = 1;
    m.sf = rn() * 6.283;
  }
  m.onceFired = 0;
  m.sv = (m.sv || 0) * Math.exp(-dt * 0.95);
  // muscle: a short contraction, a longer elastic opening, then rest
  const P = m.P * (m.leaving || 1) * (m.scared > 0 ? 0.62 : 1);
  if (m.f < 1) m.f += dt / P;
  else if ((m.calm -= dt) < 0 || m.scared > 0) {
    m.f = 0;
    jellyDir(m);
    m.vortex = true;
    if (rn() < 0.22) m.onceFired = 1;
  }
  const A = m.f < 0.26 ? m.power : 0,
    s = A > m.C0 ? 0.085 * P : 0.17 * P;
  m.C0 += (A - m.C0) * (1 - Math.exp(-dt / s));
  const cp = m.C,
    mp = m.M;
  m.C += (m.C0 - m.C) * (1 - Math.exp(-dt / (0.055 * P)));
  m.M += (m.C - m.M) * (1 - Math.exp(-dt / (0.065 * P)));
  m.O += (clampTo(-0.32, 0.62, ((m.M - mp) / dt) * 0.2 * P) - m.O) * (1 - Math.exp(-dt * 14));
  [m.q0, m.q] = [m.q, m.q0];
  jellyShape(m.q, m.C, m.M, m.O);
  if (m.f < dt / P && m.t < 0.1) m.q0.set(m.q);
  // movement along the axis from the pressure of the water on the bell; across the axis the water stops the jellyfish quickly
  const n = m.n,
    va = dot(m.u, n) / k,
    F = jellyPower(m.q0, m.q, dt, va);
  m.v = va;
  for (let j = 0; j < 3; j++) {
    const ax = n[j] * va * k;
    m.u[j] = ax + (m.u[j] - ax) * Math.exp(-dt * 1.5) + n[j] * clampTo(-3, 3, F) * 4.2 * k * dt;
  }
  m.u[1] -= 0.22 * dt;
  // it turns only during a contraction: the side away from the target strokes harder
  const st = Math.max(0, (m.C - cp) / dt) * P,
    t = cross(n, m.d),
    pr = m.X,
    zz = cross(pr, n);
  for (let j = 0; j < 3; j++) m.w[j] = (m.w[j] + ((t[j] * st * 0.36) / P) * dt * 2.2) * Math.exp(-dt * 1.35);
  const na = [dot(m.d, pr), dot(m.d, zz)],
    ku = st > 0.2 ? 1 : 0;
  for (let j = 0; j < 2; j++)
    m.as[j] += ((ku ? clampTo(-1, 1, na[j]) : 0) - m.as[j]) * (1 - Math.exp(-dt * (ku ? 7 : 2.2)));
  const dn = cross(m.w, n);
  m.n = norm(n.map((v, j) => v + dn[j] * dt));
  const x = dot(m.X, m.n);
  m.X = norm(m.X.map((v, j) => v - m.n[j] * x));
  const o = clearance(...m.p);
  if (o < k * 1.1 + 1.5) {
    const g = grad(...m.p);
    for (let j = 0; j < 3; j++) m.u[j] += g[j] * (k * 1.1 + 1.5 - o) * 2.2 * dt;
  }
  const a = currentAt(m.p, T),
    b = currentAt(m.p, T - dt),
    w = a.map((v, j) => (v - b[j]) * (1.9 + 1.6 * STORM));
  for (let j = 0; j < 3; j++) m.p[j] += m.u[j] * dt + w[j];
  // trailing: the bell pulls the arms and threads behind it, the water holds them, so they draw an arc in a turn
  const S = m.S,
    l = k * 0.19;
  for (let j = 0; j < 3; j++) S[j] = m.p[j] + m.n[j] * k * (m.q[1] - 0.2);
  S[3] += (m.q[MN * 4] / 0.88 - S[3]) * (1 - Math.exp(-dt * 30));
  for (let i = 1; i < MS; i++) {
    const e = i * 4,
      z = e - 4;
    for (let j = 0; j < 3; j++) S[e + j] += w[j] * (1 + 0.05 * i) + (j == 1 ? -0.55 * dt : 0);
    let q = [0, 1, 2].map((j) => S[e + j] - S[z + j]),
      d = Math.hypot(...q) || 1e-3;
    const pr = i < 2 ? m.n.map((v) => -v) : norm([0, 1, 2].map((j) => S[z + j] - S[z - 4 + j])),
      tu = 1 - Math.exp(-dt * (i < 2 ? 16 : 2.6));
    q = q.map((v, j) => v + (pr[j] * l - v) * tu);
    d = Math.hypot(...q) || 1e-3;
    const c = clampTo(l * 0.72, l, d) / d;
    for (let j = 0; j < 3; j++) S[e + j] = S[z + j] + q[j] * c;
    S[e + 3] += (S[z + 3] - S[e + 3]) * (1 - Math.exp(-dt * 9));
  }
  // a ring thrown off
  if (m.vortex && m.C > 0.5) {
    m.vortex = false;
    const v = (2.2 + k * 0.5) * m.power,
      no = waterDark();
    if (EYE[2] - m.p[2] < 105 && VORTICES.length < 360)
      for (let i = 0; i < 9; i++) {
        const a = rn() * 6.283,
          e = m.X.map((v, j) => v * Math.cos(a) + zz[j] * Math.sin(a)),
          r = m.q[MN * 4] * (0.75 + rn() * 0.4);
        VORTICES.push({
          p: m.p.map((v, j) => v + e[j] * r * k + m.n[j] * k * (m.q[MN * 4 + 1] - rn() * 0.25)),
          n: m.n,
          e,
          v: v * (0.6 + rn() * 0.6),
          f: rn() * 6.283,
          t: 0,
          d: 1.6 + rn() * 1.8,
          r: 0.022 + 0.03 * rn(),
        });
      }
    if (no > 0.2 && m.scared > 0)
      for (let i = 0; i < 7; i++) {
        const a = rn() * 6.283;
        spark(
          m.p.map((v, j) => v + (m.X[j] * Math.cos(a) + zz[j] * Math.sin(a)) * k * 0.7 + m.n[j] * k * m.q[MN * 4 + 1]),
          0.5 * no,
          0.07,
        );
      }
  }
}
function medBody() {
  for (const q of VORTICES) addPoint(q.p, q.r, [0.78, 0.82, 0.78], 0.5 * Math.min(1, q.t * 5) * (1 - q.t / q.d));
}
// ---- mesh: the outer and inner face of the bell, four frilled arms around the mouth, tentacles along the rim. aP.x position along, aP.y angle, aP.z across, aP.w kind
const JELLY_MESH = (() => {
  const V = [],
    I = [],
    R = [],
    AZ = 56,
    cast = (f) => {
      const a = I.length;
      f();
      R.push([a, I.length - a]);
    };
  cast(() => {
    for (const d of [0, 1]) {
      const b = V.length / 4;
      for (let i = 0; i <= MN; i++) for (let j = 0; j <= AZ; j++) V.push(i / MN, j / AZ, 0, d);
      for (let i = 0; i < MN; i++)
        for (let j = 0; j < AZ; j++) {
          const a = b + i * (AZ + 1) + j,
            c = a + AZ + 1;
          d ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c);
        }
    }
  });
  cast(() => {
    const n = 104,
      g = 8;
    for (let k = 0; k < n; k++) {
      const b = V.length / 4;
      for (let i = 0; i <= g; i++) for (const w of [-1, 1]) V.push(i / g, (k + 0.5) / n, w, 3);
      for (let i = 0; i < g; i++) {
        const q = b + i * 2;
        I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
  });
  cast(() => {
    const n = 104,
      g = 8;
    for (let k = 0; k < 4; k++) {
      const b = V.length / 4;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= g; j++) V.push(i / n, k / 4, (j / g) * 2 - 1, 2);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < g; j++) {
          const q = b + i * (g + 1) + j;
          I.push(q, q + 1, q + g + 1, q + 1, q + g + 2, q + g + 1);
        }
    }
  });
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { va, bell: R[0], shakes: R[1], arms: R[2] };
})();
const pJelly = prog(
  HL +
    `layout(location=0)in vec4 a;uniform mat4 uVP;uniform vec3 uMp,uMx,uMn,uMz;uniform vec4 uTv[${MN + 1}],uWave[${MS}],uMs;uniform vec2 uAspect;uniform float uPx;out vec3 P,N;out vec4 E;out float Al;
// uMs: size, contraction, contraction of the rim, personal number
vec4 vl(float t){t=clamp(t,0.,.9999)*${MS - 1}.;int i=int(t);float f=t-float(i);vec4 A=uWave[max(i-1,0)],B=uWave[i],C=uWave[min(i+1,${MS - 1})],D=uWave[min(i+2,${MS - 1})];return B+.5*f*(C-A+f*(2.*A-5.*B+4.*C-D+f*(3.*(B-C)+D-A)));}
vec3 sv(vec3 p){return uMx*p.x+uMn*p.y+uMz*p.z;}
// a point of the bell: the hem has eight lobes, it frills during a contraction and the side that strokes harder goes lower
vec3 bell(int i,float s,float an,out vec2 e){e=vec2(cos(an),sin(an));vec4 q=uTv[i];float s4=s*s*s*s,l=abs(cos(an*4.));float r=q.x*(1.-.045*s4*s4*(1.-smoothstep(.0,.35,l))+s4*.035*uMs.z*cos(an*16.)+s*s*.02*sin(an*2.+uMs.w*9.));return vec3(e.x*r,q.y-s*s*.17*dot(e,uAspect)*(.3+uMs.z)+s4*.02*sin(an*3.+uMs.w*20.),e.y*r);}
void main(){float s=a.x,an=a.y*6.2831853,K=uMs.x;vec2 e;E=vec4(a.xyz,a.w);Al=1.;
if(a.w<1.5){int i=int(s*${MN}.+.5);vec3 p=bell(i,s,an,e);float t=uTv[i].z+s*s*.25*dot(e,uAspect);vec3 n=vec3(e.x*sin(t),cos(t),e.y*sin(t));n=normalize(n+vec3(-e.y,0.,e.x)*s*s*s*.45*uMs.z*sin(an*16.));
 if(a.w>.5){float th=.19*(1.-s*s)*(1.+.35*uMs.y)+.010;p-=n*th;n=normalize(vec3(-n.x,-n.y,-n.z));}P=uMp+sv(p)*K;N=sv(n);}
else if(a.w<2.5){ // an arm: a bent leaf whose edge is longer than its middle, and so it frills
 an+=.12*sin(uMs.w*31.);e=vec2(cos(an),sin(an));vec2 g=vec2(-e.y,e.x);float u=a.z,w=.135*pow(sin(min(s*.92+.08,1.)*3.0),.6)*(1.-.35*s),le=.80+.18*fract(uMs.w*7.+a.y*3.),A=abs(u);vec4 o=vl(s*le);
 float v=s*21.+sin(s*8.+a.y*40.)*1.2+a.y*21.+uMs.w*9.,ra=A*A*w*.60,q=sin(v+u*1.3)*.80+sin(v*1.7+u*2.1)*.25;vec2 h=e*(.045+.20*pow(s,.8)*o.w+A*w*.55+q*ra)+g*(u*w+cos(v*.9+u)*ra*.5);
 vec2 lenV=vec2(sin(uT*.7+s*3.+a.y*19.),cos(uT*.6+s*2.6+a.y*31.))*.045*s;h+=lenV;P=o.xyz+(uMx*h.x+uMz*h.y+uMn*cos(v*1.3+u*2.)*ra*.5)*K;
 vec3 n=vec3(e*(1.-.4*A)-g*sign(u)*.5+g*cos(v+u*1.7)*A*.9,0.);N=normalize(uMx*n.x+uMz*n.y+uMn*sin(v)*A*.5);}
else{ // a tentacle: hangs from the rim, trails along the same arc as the arms, and the radius of the rim reaches it with a delay
 vec3 r=bell(${MN},1.,an,e);float h=fract(sin(a.y*917.+uMs.w*77.)*4375.5),le=(.20+.24*h)*(1.+.18*uMs.z);vec4 o0=vl(0.),o=vl(s*le),o1=vl(min(s*le+.04,1.));float sz=mix(1.,o.w/max(uWave[0].w,.2),s)*(1.-.10*s);
 vec3 p=vec3(r.x*sz,r.y,r.z*sz);p.xz+=vec2(sin(uT*.9+s*4.+h*20.),cos(uT*.8+s*3.6+h*31.))*.035*s;P=uMp+sv(p)*K+o.xyz-o0.xyz;vec3 t=normalize(o1.xyz-o.xyz+uMx*1e-4),vv=uEye-P;float si=(.0060-.004*s)*K,mi=uPx*length(vv)*.75;Al=min(1.,si/mi);P+=normalize(cross(t,vv))*a.z*max(si,mi);N=normalize(vv);}
gl_Position=uVP*vec4(P,1.);}`,
  HL +
    WATER +
    SHADOW +
    FILM +
    `in vec3 P,N;in vec4 E;in float Al;out vec4 o;uniform vec4 uMs;uniform vec3 uBa;uniform float uAl,uNo,uPx;uniform vec2 uSv;uniform sampler2D uDepth;uniform mat4 uVPc;uniform vec2 uRes;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
float lineV(float x,float w,float f){return smoothstep(w+f,w*.4,x)*min(1.,w/f*1.4);}
void main(){vec4 z=uVPc*vec4(P,1.);z.xyz=z.xyz/z.w*.5+.5;if(z.z>textureLod(uDepth,z.xy,0.).r+8e-6)discard;
vec3 V=uEye-P;float D=length(V),px=uPx*D/uMs.x;V/=D;vec3 n=normalize(N);float nv=dot(n,V),f=abs(nv);
// the jelly mostly lets light through and scatters it forward: against the sun it lights up, from the side it is almost invisible
vec3 sl=uSl*causticAmount(P,1.2)*shadowM(P);float mu=dot(-V,uS),fp=.10+.34*pow(mu*.5+.5,3.)+.55*pow(max(mu,0.),7.);vec3 sv=surroundings(n)*.55+surroundings(-n)*.30+sl*fp;float a;vec3 c;
if(E.w<1.5){float s=E.x,an=E.y*6.2831853;vec2 q=s*vec2(cos(an),sin(an));bool innerPart=E.w>.5;
 float tl=mix(.150,.060,s)*(1.+.8*uMs.y),t=tl/max(f,.09);t*=smoothstep(0.,.05+px*2.,f);t+=smoothstep(.90,.985,s)*.10;vec3 al=vec3(.80,.90,1.);float hm=t;vec3 bar=al*t;
 if(innerPart){ // four horseshoes of gonads, open towards the middle
  vec2 k=abs(abs(q.x)>abs(q.y)?q.xy:q.yx);vec2 g=abs(q);float dd=dot(g,vec2(.70711)),ee=dot(g,vec2(-.70711,.70711));vec2 w=vec2(dd-.335,ee*.92);float l=length(w),u=atan(w.y,w.x),pr=.118+.010*sin(u*7.+uMs.w*40.),sr=.036*(1.-smoothstep(1.7,2.65,abs(u))*.9)*(.85+.25*sin(u*19.+l*60.));float go=smoothstep(sr+px*1.2+.008,sr*.35,abs(l-pr));
  float vp=smoothstep(pr+.01,pr-.05,l)*.10;bar+=uBa*(go*1.25+vp*1.6);hm+=go*.95+vp*1.4;
  // digestive canals: they branch from the stomach to the rim
  float x=E.y*16.,m1=abs(fract(x)-.5)/16.*6.2832*s,ro=smoothstep(.55,.78,s)*.25,m2=min(abs(fract(x)-.5-ro),abs(fract(x)-.5+ro))/16.*6.2832*s;float ka=max(lineV(m1,.0045,px),lineV(m2,.0035,px)*step(.55,s)*step(.5,fract(x*.5)))*smoothstep(.30,.42,s);
  float pk=lineV(abs(s-.965),.007,px);ka=max(ka,pk);bar+=mix(vec3(.9,.95,1.),uBa,.35)*ka*.20;hm+=ka*.16;
  float muscle=(.5+.5*sin(s*230.))*smoothstep(.45,.6,s)*smoothstep(.96,.85,s)*smoothstep(.02,.006,px)*(.25+uMs.y);bar+=al*muscle*.028;hm+=muscle*.02;
  float fallback=smoothstep(.27,.0,s);bar+=al*fallback*.05;hm+=fallback*.05;}
 else{ // warts on the surface
  vec2 g=vec2(E.y*floor(20.+s*90.),s*26.),i=floor(g),e=fract(g)-.5;float r=h1(i+floor(s*26.)*7.),b=smoothstep(.22,.05,length(e-(vec2(r,h1(i+9.))-.5)*.5))*step(.35,r)*smoothstep(.02,.006,px);bar+=al*b*.05;hm+=b*.04;
  // eight sensory bodies on the hem
  float oc=smoothstep(.030+px,.012,length(vec2(abs(fract(E.y*8.+.5)-.5)/8.*6.2832,s-.965)));bar+=vec3(1.,.75,.55)*oc*.4;hm+=oc*.4;}
 a=1.-exp(-hm);c=sv*bar*(a/max(hm,1e-3))*1.45;a*=.82;
 float fr=pow(1.-f,4.);if(!innerPart&&nv>0.){vec3 h=normalize(V+uS);c+=surroundings(reflect(-V,n))*(.02+.30*fr)*.45*smoothstep(0.,.10+px*2.,f)+sl*(pow(max(dot(n,h),0.),220.)*.55+pow(max(dot(n,h),0.),24.)*.035);}
 float ks=smoothstep(1.,1.-max(.03,px*1.5),s);a*=ks;c*=ks;// blue-green light: dots of organs along the rim, a fainter breath of the canals and gonads
 if(uNo>.01){float ob=.5+.5*cos(an-uSv.y-(1.-uSv.x)*9.),b=uSv.x*(.35+.65*ob*ob)+.05+.05*uMs.z,te=smoothstep(.34,.08,abs(fract(E.y*56.)-.5))*smoothstep(.93,.965,s)*ks,li=smoothstep(.80,.97,s)*ks;float g=uNo*b*(te*1.1+li*.34+(innerPart?hm*.30*uSv.x:0.)+fr*.05);c+=mix(vec3(.03,.42,.95),vec3(.10,1.,.72),te*.6)*g*1.5;a=max(a,1.-exp(-g*1.6));}}
else if(E.w<2.5){float A=abs(E.z),shortV=smoothstep(.55,1.,A),t=(.10+.26*shortV+.12*smoothstep(.16,.0,A))*(1.-.45*E.x);t/=max(f,.32);t*=smoothstep(1.,.93,E.x);t*=mix(1.,smoothstep(1.,.90,A),.6);a=1.-exp(-t);c=sv*mix(vec3(.88,.92,.98),uBa,.30+.35*shortV)*a*1.35;a*=.85;}
else{a=.34*(1.-.8*E.x)*Al;c=sv*vec3(.88,.93,1.)*a*1.35; float g=uNo*(uSv.x*.8+.05)*smoothstep(.55,0.,E.x)*Al;c+=vec3(.03,.55,.95)*g*.5;a=max(a,g*.4);}
vec2 q=gl_FragCoord.xy/uRes;if(a<.002)discard;vec3 m=fog(vec3(0.),P),e=exp(-uSig*D*.01);o=vec4(film(c/a*ut(P.y)*e+m,q)*a,a)*uAl;}`,
  'jellyfish',
);
AHEAD.push(pJelly);
// drawing interleaved with fish by depth: returns a function that draws all jellyfish further than w
function jellyLayers(s) {
  const v = VP,
    X_ = [];
  for (const h of JELLY_GROUPS)
    if (jellyVisible(h))
      for (const m of h.M) {
        if (m.al < 0.02) continue;
        const p = m.p,
          w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
        if (w < NEAR + 10) continue;
        const r = (m.k * 2.6 * Math.hypot(v[1], v[5], v[9])) / w,
          x = (v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12]) / w,
          y = (v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13]) / w;
        if (Math.abs(x) < 1 + r && Math.abs(y) < 1 + r) X_.push({ m, w });
      }
  X_.sort((a, b) => a.w - b.w);
  const px = 2 / (Hh * Math.hypot(v[1], v[5], v[9]));
  return (w) => {
    if (!X_.length || X_.at(-1).w < w) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    setOf(pJelly, s, { uRes: [W, Hh], uNo: waterDark(), uPx: px, uVP: VP, uVPc: s.uVPc });
    gl.bindVertexArray(JELLY_MESH.va);
    const chunk = ([a, n]) => gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, a * 2);
    while (X_.length && X_.at(-1).w >= w) {
      const { m } = X_.pop(),
        b = m.color;
      un({
        uMp: m.p,
        uMx: m.X,
        uMn: m.n,
        uMz: cross(m.X, m.n),
        uMs: [m.k, m.C, m.M, m.color],
        uTv: m.q,
        uWave: m.S,
        uAspect: m.as,
        uSv: [m.sv || 0, m.sf || 0],
        uAl: m.al,
        uBa: b < 0.55 ? [0.92, 0.62, 0.86] : b < 0.8 ? [0.7, 0.66, 1] : [1, 0.8, 0.66],
      });
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
      chunk(JELLY_MESH.bell);
      gl.disable(gl.CULL_FACE);
      chunk(JELLY_MESH.shakes);
      chunk(JELLY_MESH.arms);
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
      chunk(JELLY_MESH.bell);
    }
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  };
}
