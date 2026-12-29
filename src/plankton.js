// ---------- živý plankton: obláčky korýšů, které cukají, a noční světélkování
const tmaVody = () => ss(0.55, 1, L.noc || 0) * (1 - 0.55 * SVIT);
const ROJE = [
  [-30, 8],
  [-14, 20],
  [-36, -14],
  [-20, -32],
  [-34, -48],
  [-12, -58],
  [-30, -70],
  [-20, -82],
  [-36, -90],
  [-10, -96],
  [-28, -106],
  [6, -104],
  [-18, -114],
].map(([x, y], i) => {
  const c = volno([x, y, 6], 9);
  return {
    x: c[0],
    y0: c[1],
    z: c[2],
    y: c[1],
    R: 4.5 + ((i * 0.618) % 1) * 3.5,
    K: Array.from({ length: 44 }, (_, j) => ({
      o: [rn() * 2 - 1, rn() * 2 - 1, rn() * 2 - 1].map((v) => v * Math.abs(v) ** 0.3),
      v: [0, 0, 0],
      c: rn() * 3,
      f: rn(),
      s: 0,
    })),
  };
});
// přes den se drží v hloubce, v noci stoupá k hladině
const rojVys = (r) => {
  const n = ss(0.3, 0.9, L.noc || 0);
  return r.y0 + n * mez(0, 34, -r.y0 * 0.42);
};
for (const r of ROJE) r.y = rojVys(r);
const rojJe = (r, i) => i % ROJE.length < Math.round(ROJE.length * mez(0.45, 1, 0.35 + EKO.p));
const JISK = [];
const jiskra = (p, k = 1, r = 0.1) => {
  if (JISK.length > 900) JISK.splice(0, 60);
  JISK.push({
    p,
    t: 0,
    d: 0.9 + rn() * 1.5,
    k,
    r: r * (0.6 + rn() * 0.8),
    v: [(rn() - 0.5) * 0.9, (rn() - 0.5) * 0.9, (rn() - 0.5) * 0.5],
  });
};
function planktonKrok(dt) {
  const no = tmaVody(),
    ryb = [...RYBY.filter((F) => !F.mimo), ...(HOST && HOST.kdo == 'zelva' ? [HOST] : [])];
  ROJE.forEach((r, i) => {
    r.y += mez(-1.2 * dt, 1.2 * dt, rojVys(r) - r.y);
    r.c = [r.x + Math.sin(T * 0.07 + i) * 4, r.y + Math.sin(T * 0.11 + i * 2) * 2, r.z + Math.cos(T * 0.06 + i) * 2];
    if (Math.abs(r.y - OKO[1]) > pasVidet(32) || !rojJe(r, i)) return;
    const pr = proud(r.c, T),
      pb = proud(r.c, T - dt);
    for (const k of r.K) {
      k.c -= dt;
      k.s -= dt;
      if (k.s > 0) continue;
      if (k.c < 0) {
        k.c = 0.5 + rn() * 3.2;
        const a = rn() * 6.283,
          b = rn() * 2 - 1,
          q = Math.sqrt(1 - b * b),
          m = 9 + rn() * 13;
        k.v = [
          Math.cos(a) * q * m - k.o[0] * 5,
          b * m * 0.8 + 2.5 - k.o[1] * 5,
          Math.sin(a) * q * m * 0.6 - k.o[2] * 5,
        ];
        if (no > 0.2 && rn() < 0.1) jiskra(rojP(r, k), 0.55 * no, 0.07);
      }
      const u = Math.exp(-dt * 7.5);
      for (let j = 0; j < 3; j++) {
        k.v[j] *= u;
        k.o[j] = k.o[j] + (k.v[j] * dt) / r.R;
      }
      k.o[1] -= (dt * 0.35) / r.R;
      const l = Math.hypot(...k.o);
      if (l > 1.5) for (let j = 0; j < 3; j++) k.o[j] -= k.o[j] * dt * 0.6;
    }
    // ryba, která propluje rojem, ho rozežene
    for (const F of ryb) {
      if (daleko(r.c, F.p, r.R + 8)) continue;
      const d = Math.hypot(...r.c.map((v, j) => v - F.p[j]));
      if (d < r.R + 8)
        for (const k of r.K) {
          const q = rojP(r, k).map((v, j) => v - F.p[j]),
            e = Math.hypot(...q) || 1;
          if (e < (F.dl || 16) * 0.7 && k.c > 0.15) {
            k.c = rn() * 0.12;
            for (let j = 0; j < 3; j++) k.v[j] += (q[j] / e) * 9;
          }
        }
    }
  });
  // v noci se voda za každým pohybem rozsvítí
  if (no > 0.05) {
    for (const F of ryb) {
      const v = F.v || 4,
        m = v * (F.dl || 22) * 0.055 * no * dt * 7;
      if (F.usnul || Math.abs(F.p[1] - OKO[1]) > pasVidet(26)) continue;
      for (let n = m + rn(); n >= 1; n--) {
        const u = (rn() * 1.5 - 1.0) * (F.dl || 22) * 0.9,
          h = (rn() - 0.5) * (F.dl || 14) * 0.7;
        jiskra(
          [F.p[0] + F.f[0] * u + (rn() - 0.5), F.p[1] + F.f[1] * u + h, F.p[2] + F.f[2] * u + (rn() - 0.5) * 1.5],
          (0.45 + 0.4 * Math.min(1, v / 7)) * no,
        );
      }
    }
    for (const h of HEJNA)
      if (Math.abs(h.c[1] - OKO[1]) < pasVidet(34))
        for (const F of h.F)
          if (!F.mimo && !F.spi && (F.v || 0) > 2 && rn() < dt * 1.6 * no)
            jiskra([F.p[0] - F.f[0] * F.dl * 0.8, F.p[1], F.p[2] - F.f[2] * F.dl * 0.8], 0.5 * no);
    if (rn() < dt * 3 * no) {
      const p = [OKO[0] - 34 + rn() * 50, OKO[1] - 16 + rn() * 30, -6 + rn() * 30];
      if (odstup(...p) > 1) jiskra(p, 0.35 * no, 0.06);
    }
  }
  for (let i = JISK.length - 1; i >= 0; i--) {
    const j = JISK[i];
    j.t += dt;
    if (j.t > j.d) {
      JISK.splice(i, 1);
      continue;
    }
    for (let k = 0; k < 3; k++) j.p[k] += j.v[k] * dt;
  }
}
const rojP = (r, k) => [r.c[0] + k.o[0] * r.R, r.c[1] + k.o[1] * r.R * 0.75, r.c[2] + k.o[2] * r.R];
// prst zanechá ve tmě jen slabou světelnou stopu; hustota se počítá na dráhu, ne na událost, takže nezáleží na frekvenci myši
let stopaB = null,
  stopaZ = 0;
function svitStopa(x, y) {
  const n = tmaVody();
  if (n < 0.05 || !OKO) return;
  const p = naPlose(x, y, 24);
  if (stopaB) {
    const l = Math.hypot(p[0] - stopaB[0], p[1] - stopaB[1]);
    if (l > 0.35 && l < 30) {
      stopaZ = Math.min(12, stopaZ + l * 1.3);
      for (; stopaZ >= 1; stopaZ--) {
        const u = rn();
        jiskra(
          [
            stopaB[0] + (p[0] - stopaB[0]) * u + (rn() - 0.5) * 1.5,
            stopaB[1] + (p[1] - stopaB[1]) * u + (rn() - 0.5) * 1.5,
            24 + (rn() - 0.5) * 2,
          ],
          (0.3 + rn() * 0.35) * n,
          0.07 + rn() * 0.07,
        );
      }
    } else if (l <= 0.35) return;
  }
  stopaB = p;
}
addEventListener('pointermove', (e) => {
  if (H.has('sporic') || e.isPrimary === false) return;
  svitStopa(e.clientX, e.clientY);
});
addEventListener('pointerup', () => {
  stopaB = null;
});
addEventListener('pointerdown', (e) => {
  stopaB = null;
  const n = tmaVody();
  if (n > 0.05 && OKO && e.target === cv) {
    const p = naPlose(e.clientX, e.clientY, 24);
    for (let i = 0; i < 5; i++)
      jiskra(
        p.map((v) => v + (rn() - 0.5) * 2.6),
        0.55 * n,
        0.1,
      );
  }
});
// nejbližší korýš před rybou z hejna; ten je kořist
function korist(F) {
  let b = null,
    bd = 11;
  ROJE.forEach((r, i) => {
    if (!r.c || !rojJe(r, i) || Math.hypot(...r.c.map((v, j) => v - F.p[j])) > r.R + 11) return;
    for (let n = 0; n < 6; n++) {
      const k = r.K[(rn() * r.K.length) | 0];
      if (k.s > 0) continue;
      const p = rojP(r, k),
        d = Math.hypot(...p.map((v, j) => v - F.p[j])),
        c = dot(norm(p.map((v, j) => v - F.p[j])), F.f);
      if (c > 0.2 && d < bd) {
        bd = d;
        b = {
          r,
          k,
          get p() {
            return rojP(r, k);
          },
          z: 0,
        };
      }
    }
  });
  return b;
}
const rojU = (p) => {
  let b = 0;
  ROJE.forEach((r, i) => {
    if (r.c && rojJe(r, i)) b = Math.max(b, 1 - Math.hypot(...r.c.map((v, j) => v - p[j])) / 18);
  });
  return b;
};
function planktonBody() {
  const no = tmaVody(),
    hu = mez(0.35, 1.25, 0.35 + EKO.p * 1.2) * Math.min(1, NAS.castice);
  ROJE.forEach((r, i) => {
    if (!r.c || Math.abs(r.y - OKO[1]) > pasVidet(30) || !rojJe(r, i)) return;
    for (const k of r.K) {
      if (k.s > 0 || k.f > hu) continue;
      const v = Math.hypot(...k.v),
        p = rojP(r, k);
      bodPridej(p, 0.06 + 0.045 * k.f, [0.95, 0.78, 0.58], 0.42 + 0.45 * Math.min(1, v / 8));
      if (v > 2.5)
        bodPridej(
          p.map((x, j) => x - k.v[j] * 0.012),
          0.045,
          [0.95, 0.8, 0.6],
          0.28,
        );
    }
  });
  for (const j of JISK) {
    const u = j.t / j.d,
      a = j.k * Math.min(1, j.t * 14) * (1 - u) * (1 - u);
    bodPridej(j.p, -j.r * 5.2, [0.1, 0.55, 1], a * 0.95);
  }
}
