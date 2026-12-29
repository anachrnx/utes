// ---------- ryby a útes: občas si některá vybere místo na skále nebo korálu a něco tam dělá.
// okus = okusuje řasy nebo polypy, proplav = propluje zakrytým místem za korálem, drbani = otře se bokem o skálu, kryt = hejno se vrhne mezi větve a zase vykoukne,
// naraz = ryba se rozplave, zapomene se dívat před sebe a vrazí do korálu
const USKALY = ['okus', 'proplav', 'drbani', 'kryt', 'naraz'],
  CHUT = {
    zluty: { okus: 0.56, proplav: 0.18, drbani: 0.2, naraz: 0.06 },
    klipka: { okus: 0.66, proplav: 0.3, naraz: 0.04 },
    modry: { proplav: 0.46, drbani: 0.46, naraz: 0.08 },
    pomec: { okus: 0.46, proplav: 0.5, naraz: 0.04 },
    beloprsy: { okus: 0.56, proplav: 0.18, drbani: 0.2, naraz: 0.06 },
    ploskozubec: { okus: 0.76, proplav: 0.2, naraz: 0.04 },
  },
  BEZ_RAS = new Set(['klipka', 'pomec']); // u skály hledají drobné živočichy, řasy nechají být
const STALE = USKALY.includes(H.get('uskaly')) ? H.get('uskaly') : null; // #uskaly=okus: jedno chování pořád dokola, pro ukázku
let AKCE = null,
  CHCI = null,
  akceT = STALE ? 1 : 12,
  krytT = STALE ? 1 : 35,
  DROBKY = [];
const cenich = (F) => 7.1 * F.d.vel * F.k,
  bok = (F) => 1.2 * F.d.vel * F.k,
  smer = (y, p) => [Math.cos(y) * Math.cos(p), Math.sin(p), Math.sin(y) * Math.cos(p)];
const vObraze = (p, m = 0.8) => {
  const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  return (
    w > 10 &&
    Math.abs((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w) < m &&
    Math.abs((VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w) < m
  );
};
// zakrývá místo p před divákem skála nebo korál? bez = korál, který se nepočítá
const zakryte = (p, bez) => {
  const d = norm(OKO.map((v, i) => v - p[i]));
  for (let t = 2; t < 46; t += 1.6) {
    const q = posun(p, d, t);
    if (MZ(...q) < -0.2) return true;
    for (const c of KOR)
      if (c.v && c !== bez && c.jm != 'sasanka') {
        const s = c.hl ? [0, 5, 0] : posun(c.p, c.u, c.r * c.v * 0.5);
        if (vzdal(q, s) < c.r * c.v * 0.72) return true;
      }
  }
  return false;
};
// vzorek skutečného povrchu každého druhu korálu: kam se dá kousnout
const POVRCH = Object.fromEntries(
  [['koral', DATA.koral], ...Object.entries(DATA.tv)]
    .filter(([k]) => k != 'sasanka')
    .map(([k, x]) => {
      const u = b64(x),
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        mer = d.getFloat32(8, true),
        B = [],
        kr = Math.max(1, Math.floor(n / 700));
      for (let i = 0; i < n; i += kr) {
        const o = 20 + i * 20;
        let a = d.getInt8(o + 8) / 127,
          b = d.getInt8(o + 9) / 127;
        const z = 1 - Math.abs(a) - Math.abs(b);
        if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
        B.push([[0, 2, 4].map((j) => (d.getInt16(o + j, true) / 32767) * mer), norm([a, b, z])]);
      }
      return [k, B];
    }),
);
const naKorale = (c, [q, m]) => {
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]) || 1;
  return {
    p: [0, 1, 2].map((j) => M[j] * q[0] + M[4 + j] * q[1] + M[8 + j] * q[2] + M[12 + j]),
    n: norm([0, 1, 2].map((j) => (M[j] * m[0] + M[4 + j] * m[1] + M[8 + j] * m[2]) / k)),
    c,
  };
};
// jak se k místu postavit, aby čenich dosáhl, tělo se vešlo a bylo vidět z boku
function postoj(F, a) {
  const N = cenich(F);
  let b = null,
    bs = -1e9;
  for (const y of [-0.15, -0.45, -0.75, 0.2, 3.29, 3.59, 3.89, 2.94])
    for (const p of [-0.5, -0.25, 0, 0.25]) {
      const f = smer(y, p),
        na = -dot(f, a.n);
      if (na < 0.25) continue;
      const s = posun(a.p, f, -N),
        o = odstup(...s),
        z = odstup(...posun(s, f, -N * 0.8));
      if (o < F.dl * 0.42 || z < F.dl * 0.25) continue;
      const v =
        Math.abs(f[0]) * 0.9 +
        na * 0.5 -
        Math.abs(p + 0.15) * 0.4 -
        Math.abs(uhel(y - (F.yaw || 0))) * 0.1 +
        Math.min(1, o / F.dl) * 0.3;
      if (v > bs && !zakryte(s)) {
        bs = v;
        b = { yaw: y, pit: p, f, s, v };
      }
    }
  return b;
}
// hledání běží po kouscích, pár pokusů za krok, aby se kvůli němu nezadrhl obraz
const najdi = {
  *okus(F) {
    let K;
    if (F.n == 'klipka') {
      K = [];
      const S = KOR.filter((c) => c.v > 0.5 && POVRCH[c.jm] && c.jm != 'houba' && vObraze(c.p));
      for (let i = 0; i < 90 && S.length; i++) {
        const c = S[(rn() * S.length) | 0],
          B = POVRCH[c.jm];
        K.push(naKorale(c, B[(rn() * B.length) | 0]));
      }
    } else {
      const S = ANK.filter((a) => Math.abs(a.p[1] - OKO[1]) < 20 && a.O > 0.5 && a.p[2] > -24);
      K = Array.from({ length: S.length ? 90 : 0 }, () => S[(rn() * S.length) | 0]);
    }
    let b = null,
      bs = -1e9;
    for (const a of K) {
      yield;
      const l = vzdal(a.p, F.p);
      if (
        a.n[2] < 0 ||
        !vObraze(a.p) ||
        l > 75 ||
        zakryte(posun(a.p, a.n, 0.8), a.c) ||
        (SAS.v && vzdal(a.p, SAS.p) < 13)
      )
        continue;
      const o = postoj(F, a);
      if (!o) continue;
      const s = o.v - l * 0.012 + rn() * 0.4 + a.p[2] * 0.008;
      if (s > bs) {
        bs = s;
        b = { a, ...o };
      }
    }
    return b && { ...b, cil: b.s, kousu: 6 + Math.floor(rn() * 6), t: 0, P: 1 };
  },
  // výběžek korálu, na který se dá nabrat rychlost: před ním musí být kus volné vody
  *naraz(F) {
    const S = KOR.filter((c) => c.v > 0.55 && KREHKE[c.jm] && vObraze(c.p) && (!SAS.v || vzdal(c.p, SAS.p) > 15));
    let b = null,
      bs = -1e9;
    for (let i = 0; i < 160 && S.length; i++) {
      yield;
      const c = S[(rn() * S.length) | 0],
        B = POVRCH[c.jm],
        a = naKorale(c, B[(rn() * B.length) | 0]);
      if (a.n[2] < -0.1 || !vObraze(a.p, 0.7) || vzdal(a.p, F.p) > 80 || zakryte(posun(a.p, a.n, 0.8), c)) continue;
      const o = postoj(F, a);
      if (!o) continue;
      const dr = F.dl * 1.6 + 9;
      if ([0.25, 0.5, 0.75, 1].some((t) => odstup(...posun(o.s, o.f, -dr * t)) < F.dl * 0.4)) continue;
      const s =
        o.v +
        a.n[1] * 0.4 -
        vzdal(a.p, F.p) * 0.01 +
        rn() * 0.4 +
        (c.jm == 'koral' || c.jm == 'vetev' ? 0.5 : 0) -
        EKO.jz.filter((l) => l[0] == c.i).length * 0.8;
      if (s > bs) {
        bs = s;
        b = { a, ...o, cil: posun(o.s, o.f, -dr), t: 0 };
      }
    }
    return b;
  },
  // cesta zepředu za korál nebo pod převis a ven na druhé straně; uprostřed ryba divákovi zmizí
  *proplav(F) {
    const nut = F.dl * 0.52;
    let b = null,
      bs = -1e9;
    const S = KUL.filter((k) => vObraze(k) && k[3] > 3.4);
    if (!S.length) return null;
    for (let i = 0; i < 260; i++) {
      yield;
      const k = S[(rn() * S.length) | 0],
        m = [k[0] + (rn() * 2 - 1) * k[3] * 0.6, k[1] + (rn() * 1.5 - 0.9) * k[3] * 0.6, k[2] - k[3] - nut - rn() * 7];
      if (odstup(...m) < nut || !zakryte(m)) continue;
      for (let j = 0; j < 4; j++) {
        const sm = rn() < 0.5 ? 1 : -1,
          d = k[3] + F.dl * (1.5 + rn()),
          A = [m[0] - sm * d, m[1] + (rn() - 0.5) * 7, m[2] + 2 + rn() * 14],
          B = [m[0] + sm * d, m[1] + (rn() - 0.4) * 9, m[2] + 2 + rn() * 14];
        if (!vObraze(B, 0.95)) continue;
        const c = m.map((v, q) => 2 * v - (A[q] + B[q]) / 2),
          C = [];
        let ok = true,
          kr = 0;
        for (let q = 0; q <= 16 && ok; q++) {
          const t = q / 16,
            p = [0, 1, 2].map((w) => (1 - t) * (1 - t) * A[w] + 2 * t * (1 - t) * c[w] + t * t * B[w]);
          if (odstup(...p) < nut) ok = false;
          C.push(p);
          if (q % 4 == 0) kr += zakryte(p) ? 1 : 0;
        }
        if (!ok || kr > 4 || zakryte(A) || zakryte(B)) continue;
        const s =
          rn() * 0.5 +
          kr * 0.15 -
          vzdal(A, F.p) * 0.015 -
          Math.abs(uhel(Math.atan2(m[2] - A[2], m[0] - A[0]) - (F.yaw || 0))) * 0.12;
        if (s > bs) {
          bs = s;
          b = { C, cil: A, i: 0 };
        }
      }
    }
    return b;
  },
  *drbani(F) {
    const h = bok(F);
    let b = null,
      bs = -1e9;
    const S = ANK.filter(
      (a) =>
        Math.abs(a.p[1] - OKO[1] + 3) < 16 &&
        a.n[1] > 0.45 &&
        a.n[2] > 0.05 &&
        a.O > 0.55 &&
        a.p[2] > -24 &&
        vObraze(a.p, 0.7),
    );
    for (let i = 0; i < 240 && S.length; i++) {
      yield;
      const a = S[(rn() * S.length) | 0],
        l = vzdal(a.p, F.p);
      if (l > 75 || (SAS.v && vzdal(a.p, SAS.p) < 14)) continue;
      const sx = rn() < 0.5 ? 1 : -1,
        d = dot([sx, 0, 0], a.n),
        f = norm(posun([sx, 0, 0], a.n, -d));
      if (Math.abs(f[1]) > 0.42) continue;
      if (
        okolA(a.p, F.dl * 0.8).some((q) => {
          const e = q.p.map((v, k) => v - a.p[k]);
          return dot(e, a.n) > 1.5;
        }) ||
        KUL.some((k) => vzdal(posun(a.p, a.n, h), k) < k[3] + F.dl * 0.8)
      )
        continue;
      const s = posun(a.p, a.n, h + 3.4);
      if (odstup(...s) < 1.2 || zakryte(posun(a.p, a.n, h))) continue;
      const v = rn() * 0.4 - l * 0.012 + a.O * 0.3 + a.p[2] * 0.01;
      if (v > bs) {
        bs = v;
        b = {
          a,
          f,
          h,
          cil: s,
          yaw: Math.atan2(f[2], f[0]),
          pit: Math.asin(f[1]),
          nak: -Math.sign(f[0]) * Math.min(0.85, Math.atan2(a.n[1], a.n[2])),
          tahu: 2 + Math.floor(rn() * 2),
          t: 0,
        };
      }
    }
    return b;
  },
};
// zvířený písek, úlomky řas a polypů
const BARD = {
  kost: [0.86, 0.82, 0.74],
  rasy: [0.27, 0.36, 0.08],
  polyp: [0.95, 0.66, 0.46],
  pisek: [0.62, 0.52, 0.36],
};
function drobit(p, n, co, roz, v) {
  for (let i = 0; i < n && DROBKY.length < 260; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    DROBKY.push({
      p: posun(p, d, roz),
      v: posun(v, d, 2.6 + rn() * 2),
      t: 0,
      do: 1.8 + rn() * 2.4,
      r: 0.045 + 0.075 * rn() * rn() + (co == 'pisek' ? 0 : 0.02),
      c: BARD[co],
      a: 0.9,
    });
  }
}
// obláček kalu: pár velkých, skoro průhledných chomáčů, které se rozplynou
function zakal(p, n, v) {
  for (let i = 0; i < n && DROBKY.length < 260; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    DROBKY.push({
      p: posun(p, d, 1.6),
      v: posun(v, d, 2.2),
      t: 0,
      do: 1.6 + rn() * 1.6,
      r: 0.45 + rn() * 0.4,
      rust: 0.75,
      c: BARD.pisek,
      a: 0.17,
    });
  }
}
function drobkyKrok(dt) {
  for (let i = DROBKY.length - 1; i >= 0; i--) {
    const q = DROBKY[i];
    q.t += dt;
    if (q.t > q.do) {
      DROBKY.splice(i, 1);
      continue;
    }
    const u = Math.exp(-dt * 2.4),
      a = proud(q.p, T),
      b = proud(q.p, T - dt);
    for (let k = 0; k < 3; k++) {
      q.v[k] *= u;
      q.p[k] += q.v[k] * dt + (a[k] - b[k]) * 1.6;
    }
    q.p[1] -= dt * (q.mlha ? -0.1 : 0.55);
  }
}
const uskalyBody = () => {
  for (const q of DROBKY)
    bodPridej(
      q.p,
      q.r + (q.rust || 0) * (q.mlha ? 1.6 * Math.sqrt(q.t) : q.t),
      q.sup ? q.c.map((v) => v * (0.35 + 0.9 * Math.abs(Math.sin(q.t * 5 + q.sup)))) : q.c,
      q.mlha
        ? 2 + q.a * Math.min(1, q.t * 8) * (1 - ss(0.15, 1, q.t / q.do))
        : q.a * Math.min(1, q.t * 12) * Math.min(1, (q.do - q.t) * 1.2),
    );
};
// přesné vedení u skály: natočení se dolaďuje plynule, poloha se dopočítá od čenichu (N) nebo od středu těla (N=0)
function primkni(F, bod, N, yaw, pit, nak, dt, k) {
  priprav(F);
  const A = AKCE;
  A.nab = Math.min(1, (A.nab || 0) + dt * 0.9);
  F.om += (mez(-1.3, 1.3, uhel(yaw - F.yaw) * 2.6) - F.om) * (1 - Math.exp(-dt * 5));
  F.yaw = uhel(F.yaw + F.om * dt);
  F.pit += (pit - F.pit) * (1 - Math.exp(-dt * 3.2));
  F.pr = 0;
  F.vy = F.yaw;
  F.vp = F.pit;
  F.chce = 0;
  F.nak = (F.nak || 0) + (nak - (F.nak || 0)) * (1 - Math.exp(-dt * 9));
  F.f = smer(F.yaw, F.pit);
  F.ot += (0 - F.ot) * (1 - Math.exp(-dt * 4));
  F.dr = [0, 0, 0];
  const c = posun(bod, F.f, -N),
    l = vzdal(c, F.p),
    kr = Math.min(l * (1 - Math.exp(-dt * k * A.nab)), (3 + 11 * A.nab) * dt);
  if (l > 1e-4) F.p = F.p.map((v, i) => v + ((c[i] - v) / l) * kr);
  F.v = mez(0.3, 8, kr / dt);
  return l;
}
const zabirej = (F, am, dt) => {
  F.am = (F.am || 0) + (am - (F.am || 0)) * (1 - Math.exp(-dt * 9));
};
const hraj = {
  okus(F, A, dt) {
    A.t += dt;
    const kl = Math.sqrt(F.d.vel * F.k),
      N = cenich(F),
      x = A.t / A.P;
    // výpad, skousnutí s trhnutím hlavou, odskok a chvilka rozhlížení
    const vyp = ss(0, 0.14, x) * (1 - ss(0.34, 0.58, x)),
      drz = ss(0.12, 0.17, x) * (1 - ss(0.3, 0.38, x)),
      od = (A.ust ? 1 : 0) * (-0.25 + 2.3 * (1 - vyp) + 0.35 * Math.sin(T * 1.7)) * kl,
      trh = drz * Math.sin(A.t * 38) * 0.13;
    const l = primkni(
      F,
      posun(A.a.p, A.f, -(A.ust ? od : 3)),
      N,
      A.yaw + trh,
      A.pit + (A.ust ? -0.1 * vyp : 0),
      0,
      dt,
      A.ust ? 15 : 2.6,
    );
    zabirej(F, vyp > 0.1 && x < 0.2 ? 0.75 : 0.2, dt);
    if (!A.ust) {
      if ((l < 0.9 && Math.abs(uhel(A.yaw - F.yaw)) < 0.12) || A.t > 7) {
        A.ust = true;
        A.t = 0.6;
        A.P = 1;
      }
      return true;
    }
    if (!A.kus && x > 0.15) {
      A.kus = true;
      const u = posun(F.p, F.f, N);
      drobit(u, A.a.c ? 6 : 9, A.a.c ? 'polyp' : 'rasy', 0.7, posun([0, 0.5, 1.2], F.f, -2.2));
      if (!A.a.c && rn() < 0.5) {
        drobit(u, 5, 'pisek', 1, [0, 0.8, 1]);
        zakal(u, 2, [0, 0.4, 0.8]);
      }
    }
    if (x >= 1) {
      A.t = 0;
      A.kus = false;
      A.P = 0.75 + rn() * 0.9;
      if (--A.kousu <= 0) {
        potUber(F, 'hlad', 0.25);
        if (!A.a.c && !BEZ_RAS.has(F.n)) ekoPase(F);
        return false;
      }
      if (rn() < 0.45) vedle(F, A);
    }
    return true;
  },
  // rozjezd: oči někde jinde, ocas naplno, a pak už to nejde ubrzdit. Vlastní ránu i to po ní řeší srazka() a zijZasah()
  naraz(F, A, dt) {
    A.t += dt;
    A.slepa = true;
    const c = norm(posun(A.a.p, F.p, -1)),
      e = uhel(Math.atan2(c[2], c[0]) - F.yaw),
      roz = ss(0.1, 0.9, A.t);
    F.om += (mez(-2.4, 2.4, e * 4) - F.om) * (1 - Math.exp(-dt * 7));
    F.yaw = uhel(F.yaw + F.om * dt);
    F.pit += (mez(-0.6, 0.6, Math.asin(c[1])) - F.pit) * (1 - Math.exp(-dt * 5));
    F.vy = F.yaw;
    F.vp = F.pit;
    F.chce = 0;
    F.v += (15.5 * roz * Math.max(0.2, Math.cos(e)) - F.v) * (1 - Math.exp(-dt * 3.4));
    F.pc = [-0.12, 0.09];
    F.pt = 0.3;
    zabirej(F, 1.1, dt);
    dokonciPohyb(F, dt);
    return A.t < 4 && !A.hotovo;
  },
  proplav(F, A, dt) {
    A.cas = (A.cas || 0) + dt;
    while (A.i < 16 && vzdal(A.C[A.i], F.p) < F.dl * 0.75 + 1.5) A.i++;
    if (A.i >= 16 || A.cas > 14) return false;
    const d = norm(A.C[A.i].map((v, i) => v - F.p[i]));
    F.vy = Math.atan2(d[2], d[0]);
    F.vp = mez(-0.45, 0.45, Math.asin(d[1]));
    F.roz = 1;
    pluj(F, A.C[A.i], dt, F.rych * 1.15, { kUkolu: 1 });
    return true;
  },
  drbani(F, A, dt) {
    A.t += dt;
    const D = 2.3,
      t = A.t - (A.ust ? 0 : 99),
      s = t < 0 ? -3 : t < 0.45 ? -3 : t < 1.05 ? -3 + 6.4 * ss(0.45, 1.05, t) : 3.4 - 6.4 * ss(1.25, D, t),
      dol = ss(0.12, 0.45, t) * (1 - ss(1.0, 1.35, t)),
      c = posun(posun(A.a.p, A.a.n, A.h * (1 - 0.45 * dol) + 3.2 * (1 - dol)), A.f, s);
    const l = primkni(F, c, 0, A.yaw, A.pit, A.nak * dol, dt, A.ust ? 13 : 2.6);
    zabirej(F, dol > 0.4 && t < 1 ? 0.95 : 0.2, dt);
    if (!A.ust) {
      if ((l < 1 && Math.abs(uhel(A.yaw - F.yaw)) < 0.15) || A.t > 7) {
        A.ust = true;
        A.t = 0;
      }
      return true;
    }
    if (dol > 0.8 && t > 0.45 && t < 1.05 && (A.pis = (A.pis || 0) - dt) < 0) {
      A.pis = 0.045;
      drobit(
        posun(posun(A.a.p, A.f, s - 1), A.a.n, 0.3),
        5,
        'pisek',
        2.2,
        posun(posun([0, 0, 0.8], A.a.n, 2.2), A.f, -1.5),
      );
      zakal(posun(posun(A.a.p, A.f, s - 2), A.a.n, 0.4), 2, posun([0, 0.3, 0.6], A.f, -1));
    }
    if (t > D) {
      A.t = 0;
      potUber(F, 'paraziti', 0.12);
      if (--A.tahu <= 0) return false;
    }
    return true;
  },
};
// další sousto o kousek vedle, na stejném povrchu a ze stejného postoje
function vedle(F, A) {
  let K;
  if (A.a.c)
    K = Array.from({ length: 40 }, () => naKorale(A.a.c, POVRCH[A.a.c.jm][(rn() * POVRCH[A.a.c.jm].length) | 0]));
  else K = okolA(A.a.p, 3.4);
  const N = cenich(F);
  for (const q of K.sort(() => rn() - 0.5)) {
    const l = vzdal(q.p, A.a.p);
    if (l < 0.8 || l > 3.4 || -dot(A.f, q.n) < 0.15 || odstup(...posun(q.p, A.f, -N)) < F.dl * 0.38) continue;
    A.a = q;
    return;
  }
}
function uskalyKonec(cekat) {
  const F = AKCE.F;
  F.usk = false;
  F.cil = null;
  F.roz = 0;
  F.lhuta = 0;
  AKCE = null;
  akceT = cekat ?? (STALE ? 1.5 : 8 + rn() * 14);
}
// hladová ryba spíš okusuje, svědivá se spíš drbe, a kdo má větší potřebu, jde dřív
const nutka = (F, k) => (k == 'okus' ? 0.4 + 1.6 * F.po.hlad : k == 'drbani' ? 0.4 + 1.6 * F.po.paraziti : 1),
  nouze = (F) => Math.max(F.po.hlad, CHUT[F.n].drbani ? F.po.paraziti : 0);
// najde rybu a místo pro vybrané chování; bez určení si každá ryba vybere podle své chuti a potřeb
function* uskalyHledej(co, dal) {
  const V = RYBY.filter(
    (F) =>
      volny(F) &&
      !F.ukr &&
      CHUT[F.n] &&
      (!co || CHUT[F.n][co]) &&
      Math.abs(F.p[1] - OKO[1]) < dal * 0.6 &&
      vzdal(F.p, [OKO[0] - 4, OKO[1] - 2, 0]) < dal,
  ).sort((a, b) => (a.uskT || 0) - (b.uskT || 0) - 60 * (nouze(a) - nouze(b)));
  for (const F of V) {
    let typ = co;
    if (!typ) {
      const C = CHUT[F.n];
      let x = 0;
      for (const k in C) x += C[k] * nutka(F, k);
      x *= rn();
      for (const k in C)
        if ((x -= C[k] * nutka(F, k)) < 0) {
          typ = k;
          break;
        }
      typ = typ || 'proplav';
    }
    const A = yield* najdi[typ](F);
    if (A && volny(F) && !F.ukr && !seBoji(F)) {
      AKCE = { ...A, typ, F, cesta: 0 };
      F.usk = true;
      F.uskT = T + 1;
      F.cil = null;
      F.pase = false;
      return true;
    }
  }
  return false;
}
let HLEDA = null;
function uskalyKrok(dt, klid) {
  drobkyKrok(dt);
  for (const F of RYBY)
    if (F.nak && !(AKCE && AKCE.F === F && AKCE.tam)) {
      F.nak *= Math.exp(-dt * 4);
      if (Math.abs(F.nak) < 0.002) F.nak = 0;
    }
  if (AKCE) {
    const F = AKCE.F;
    AKCE.cesta += dt;
    if (
      !klid ||
      seBoji(F) ||
      F.odch ||
      F.mimo ||
      F.zr ||
      F.vol !== undefined ||
      F.hon ||
      RYBY.indexOf(F) < 0 ||
      (!AKCE.tam && AKCE.cesta > 22)
    )
      uskalyKonec();
  } else if (!klid) HLEDA = null;
  else if ((akceT -= dt) < 0 && STALE != 'kryt') {
    const co = STALE || CHCI;
    HLEDA = HLEDA || uskalyHledej(co, co ? 90 : 60);
    for (let i = 0; i < 4; i++) {
      const r = HLEDA.next();
      if (r.done) {
        HLEDA = null;
        if (!r.value) akceT = 3;
        else {
          CHCI = null;
          AKCE.prani = !!co;
        }
        break;
      }
    }
  }
  const h = HEJNA.find((h) => !h.hlub);
  if (!h) return;
  // úkryt končí každému hejnu, sám od sebe se ale schovává jen to první
  for (const g of HEJNA)
    if (g.kryt && ((g.kryt.t += dt) > g.kryt.do + 4.5 || !klid)) {
      g.kryt = null;
      if (g === h) krytT = STALE ? 6 : 45 + rn() * 60;
    }
  if (h.kryt) return;
  if (
    klid &&
    (!STALE || STALE == 'kryt') &&
    ((krytT -= dt) < 0 || (HON && h.V && krytT < 30 && vzdal(HON.A.p, h.V.p) < 22))
  ) {
    if (!krytZacni(h)) krytT = 3;
  }
}
// z panelu: ať se to stane hned
function uskalyHned(co) {
  UVOD = false;
  if (co == 'kryt') {
    krytT = 0;
    return;
  }
  if (AKCE) uskalyKonec(0);
  HLEDA = null;
  CHCI = co;
  akceT = 0;
}
// obě běží každý snímek, dokud ryba k místu pluje, proto nezakládají žádná pole
const volnoV = (F, c, t) => odstup(lerp(F.p[0], c[0], t), lerp(F.p[1], c[1], t), lerp(F.p[2], c[2], t)) > F.dl * 0.3,
  volnaCesta = (F, c) => volnoV(F, c, 0.3) && volnoV(F, c, 0.65) && volnoV(F, c, 1),
  mirNa = (F, c) => {
    F.vy = Math.atan2(c[2] - F.p[2], c[0] - F.p[0]);
    F.vp = mez(-0.45, 0.45, Math.asin((c[1] - F.p[1]) / (vzdal(c, F.p) || 1)));
    F.roz = 1;
  };
// vede rybu, která má právě u skály práci; vrací true, dokud ji vede
function zijUskaly(F, dt) {
  const A = AKCE;
  if (!A || A.F !== F) {
    F.usk = false;
    return false;
  }
  if (!A.tam) {
    const c =
        A.typ == 'okus' ? posun(A.cil, A.f, -F.dl * 0.9) : A.typ == 'drbani' ? posun(A.cil, A.f, -F.dl * 0.6) : A.cil,
      l = vzdal(c, F.p);
    if (l > (A.typ == 'proplav' ? F.dl * 0.8 : F.dl * 0.7 + 1)) {
      // nablízku a s volnou cestou míří rovnou k místu a zpomalí, jinak by kolem něj kroužila
      const vol = l < F.dl * 3.2 && volnaCesta(F, c);
      if (vol) mirNa(F, c);
      pluj(
        F,
        c,
        dt,
        vol
          ? 1.3 + l * 0.24 * (1 - 0.6 * Math.min(1, Math.abs(uhel(F.vy - F.yaw))))
          : mez(2.4, F.rych * 1.3, 1.6 + l * 0.35),
        { kUkolu: 1, tesne: 1 },
      );
    } else {
      A.tam = true;
      A.t = 0;
    }
  } else if (!hraj[A.typ](F, A, dt)) {
    uskalyKonec();
    novyCil(F);
  }
  pohon(F, dt, A.tam && A.typ != 'proplav' ? 0.8 : 0);
  return true;
}
// ---- hejno: něco ho vyleká, vrhne se mezi větve nejbližšího korálu a po chvíli rybky jedna po druhé vyplouvají
function krytZacni(h) {
  if (!h.V) return false;
  const K = KOR.filter(
    (c) =>
      c.v > 0.6 &&
      (c.jm == 'koral' || c.jm == 'vetev') &&
      c.r * c.v > 4 &&
      vObraze(c.p, 0.85) &&
      vzdal(c.p, h.V.p) < (STALE ? 90 : 42),
  )
    .sort((a, b) => vzdal(a.p, h.V.p) / a.r - vzdal(b.p, h.V.p) / b.r)
    .slice(0, 1);
  if (!K.length) return false;
  h.kryt = { t: 0, do: 5 + rn() * 3, K };
  ekoUdalost('ukryti', 'hejno', '', K[0].p, 0.45);
  for (const F of h.F) vystras(F, 0.6);
  h.w = posun(K[0].p, [-13, 9 + K[0].r * 0.5, 5], 1);
  h.t = 14;
  return true;
}
// vzdálenost bodu od skutečného povrchu korálu (kladná ven, záporná uvnitř)
const vzdalKoralu = (c, p) => {
  const M = c.M,
    k = Math.hypot(M[0], M[1], M[2]) || 1,
    X = p[0] - M[12],
    Y = p[1] - M[13],
    Z = p[2] - M[14],
    kk = 1 / (k * k),
    u = (X * M[0] + Y * M[1] + Z * M[2]) * kk,
    v = (X * M[4] + Y * M[5] + Z * M[6]) * kk,
    w = (X * M[8] + Y * M[9] + Z * M[10]) * kk,
    q = poleV(poleKoralu(c.jm), u, v, w);
  return q ? q[0] * k : 99;
};
function krytMisto(h, F) {
  const k = h.kryt;
  if (!k) return null;
  const z = (F.fz % 1) * 0.35,
    ven = k.do + ((F.fz * 2.71) % 1) * 2.4;
  // z úkrytu vyplouvají s předstihem, aby byly venku dřív, než hejno úkryt opustí
  if (k.t < z || k.t > ven - 0.8) return null;
  const i = (h.od || 0) + h.F.indexOf(F),
    c = k.K[0];
  let p = vVetvich(k.K, i);
  // místo uvnitř větví najdi nejbližší volné místo u korálu, kde se tělo vejde
  if (!F.krB || F.krB.i !== c.i || !F.krB.p) {
    const r = norm(p.map((x, j) => x - c.p[j])),
      need = F.dl * 0.45 + 0.25;
    let b = [...p];
    for (let s = 0; s < 14 && vzdalKoralu(c, b) < need; s++) b = posun(b, r, 0.45);
    F.krB = { i: c.i, p: b, r };
  }
  const r = F.krB.r,
    v = ss(ven - 2.2, ven - 0.6, k.t) * 3.8 + Math.max(0, Math.sin(k.t * 1.9 + F.fz * 4)) * 0.5;
  return posun(F.krB.p, r, v);
}
