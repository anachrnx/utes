// ---------- pohyb ryb: ryba se několikrát za vteřinu rozhodne, kudy je volno, a pak plynule zatáčí obloukem.
// Nikdy se neposouvá skokem; vyhýbá se skále, korálům i ostatním rybám v prostoru i v tom, jak je vidí divák.
const uhel = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  VEJIR = [0, 0.22, -0.22, 0.45, -0.45, 0.75, -0.75, 1.15, -1.15, 1.7, -1.7, 2.4, -2.4, 3.1];
// ryby odplouvají, když je útes slabý nebo hladový, a vracejí se samy. První žlutý bodlok odplouvá poslední a vrátí se hned, jak někdo nakrmí
// ryby přivolané z menu (F.host = čas, kdy zase odplují) jsou v seznamu vždy až za domácími
const domacich = () => RYBY.findLastIndex((F) => !F.host) + 1,
  zobrazenych = () => Math.max(1, Math.round(domacich() * NAS.ryby));
const odchod = (F, h) =>
  F.hrdina
    ? false
    : F.drav
    ? EKO.zp > 0.5 || EKO.n[DRUHY_D[F.n].e] < (F.druhy ? 0.75 : 0.35) + (F.odch ? 0.1 : 0)
    : F.mlade
      ? !!F.pryc || EKO.h < 0.5
      : F.doma
        ? EKO.zp > 0.72
        : F.cist
          ? EKO.zp > 0.6
          : h
            ? (h.hlub
                ? (0.35 + 0.65 * eS(0.1, 0.5, EKO.p)) * (1 - eS(0.5, 1, EKO.zp))
                : 0.38 * (1 - eS(0.4, 0.9, EKO.zp)) + 0.62 * EKO.h) < F.por
            : F.host
              ? T > F.host
              : RYBY.indexOf(F) == 0
                ? EKO.zp > 0.85 && EKO.pe < 0.1
                : EKO.h <
                  0.36 +
                    (0.52 * RYBY.indexOf(F)) / Math.max(1, RYBY.filter((G) => !G.drav && !G.host).length - 1) -
                    (F.odch ? 0 : 0.05);
const priprav = (F) => {
  if (F.yaw !== undefined) return;
  F.yaw = Math.atan2(F.f[2], F.f[0]);
  F.pit = 0;
  F.om = 0;
  F.pr = 0;
  F.vy = F.yaw;
  F.vp = 0;
  F.roz = rn() * 0.15;
  F.tep = rn() * 9;
};
// ---- jak který druh plave. oc: stálý podíl ocasu, hz: záběry ocasu za sekundu, pr: záběry prsních ploutví, pa: jejich rozmach, kol: kolébání hlavou, sk: jak moc střídá záběr a klouzání
const PLAVE = [
  { oc: 0.2, hz: 1.9, pr: 1.7, pa: 1, kol: 0.26, sk: 0.45 },
  { oc: 0.56, hz: 2.8, pr: 2.7, pa: 0.85, kol: 0.95, sk: 0.25 },
  { oc: 0.22, hz: 1.8, pr: 2.0, pa: 1, kol: 0.2, sk: 0.4 },
  { oc: 0.26, hz: 2.2, pr: 1.7, pa: 0.8, kol: 0.3, sk: 0.5 },
  { oc: 0.16, hz: 4.6, pr: 3.2, pa: 0.7, kol: 0.3, sk: 1 },
  { oc: 0.18, hz: 4.2, pr: 2.8, pa: 0.6, kol: 0.3, sk: 1 },
  { oc: 0.14, hz: 3.2, pr: 3.4, pa: 1.1, kol: 0.45, sk: 0.7 },
  { oc: 0.24, hz: 1.7, pr: 1.6, pa: 0.9, kol: 0.28, sk: 0.45 }, // pomec
  { oc: 0.2, hz: 2, pr: 2.1, pa: 1, kol: 0.22, sk: 0.4 }, // běloprsý
  { oc: 0.12, hz: 1.8, pr: 1.9, pa: 1.2, kol: 0.3, sk: 0.5 }, // ploskozubec
  { oc: 0.2, hz: 1.5, pr: 1.1, pa: 0.9, kol: 0.2, sk: 0.2 }, // kanic
  { oc: 0.12, hz: 1.0, pr: 0.5, pa: 1, kol: 0.12, sk: 0.05 }, // perutýn
  { oc: 0.5, hz: 2.6, pr: 0.2, pa: 0.15, kol: 0.1, sk: 0.3 }, // kranas
  { oc: 0.18, hz: 4.2, pr: 3, pa: 0.7, kol: 0.3, sk: 1 }, // anthias
  { oc: 0.18, hz: 4, pr: 3, pa: 0.7, kol: 0.3, sk: 1 },
];
// záběr ocasem: série kmitů zrychlí, pak tělo ztuhne a klouže. Vrací násobek cílové rychlosti
function zaber(F, dt, vd, e) {
  const q = PLAVE[F.d.cis || 0] || PLAVE[0],
    kl = Math.sqrt(F.d.vel);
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
function plavani(F) {
  const q = PLAVE[F.d.cis || 0] || PLAVE[0],
    ak = Math.min(1, F.v / (6 * Math.sqrt(F.d.vel))),
    am = F.am || 0;
  F.PLV = [
    F.ocas,
    am,
    F.ot,
    q.pa * mez(0.25, 1, (0.45 + 0.6 * ak) * (1 - 0.65 * Math.max(0, am - 0.4))) + (F.brz || 0) * 0.2,
  ];
  F.OH = [F.oh || 0, F.oo || 0, q.kol, 1.45 * (1 - ss(0.15, 0.6, ak))];
}
function volbaSmeru(F, g, opt) {
  const v = Math.max(F.v, 2),
    nut = F.dl * 0.55 + (opt.tesne ? 0.2 : F.doma ? 2.6 : 1.2);
  let nej = -1e9;
  const gy = Math.atan2(g[2], g[0]),
    gp = mez(-0.42, 0.42, Math.asin(mez(-1, 1, g[1])));
  const zkus = (y, p) => {
    const cp = Math.cos(p),
      dx = Math.cos(y) * cp,
      dy = Math.sin(p),
      dz = Math.sin(y) * cp;
    let s =
      1.5 * (dx * g[0] + dy * g[1] + dz * g[2]) -
      0.2 * Math.abs(uhel(y - F.yaw)) -
      0.1 * Math.abs(uhel(y - F.vy)) -
      (opt.kUkolu ? 0 : 0.28 * Math.abs(dz));
    const dal = [F.dl * 0.9, F.dl * 2 + v * 0.4, F.dl * 3 + v * 1.1];
    for (let i = 0; i < 3; i++) {
      const o = odstup(F.p[0] + dx * dal[i], F.p[1] + dy * dal[i], F.p[2] + dz * dal[i]);
      if (o < nut) s -= (1 - o / nut) * [2.6, 1.7, 0.8][i];
      if (o < 0) s -= [2.5, 1.2, 0.4][i];
    }
    for (const G of RYBY) {
      if (G === F || G.mimo || spolu(F, G)) continue;
      const m3 = (F.dl + G.dl) * 1.15;
      for (const t of [0.5, 1.5, 2.8, 4.2]) {
        const x = F.p[0] + dx * v * t,
          yy = F.p[1] + dy * v * t,
          z = F.p[2] + dz * v * t,
          X = G.p[0] + G.f[0] * G.v * t,
          Y = G.p[1] + G.f[1] * G.v * t,
          Z = G.p[2] + G.f[2] * G.v * t,
          d = Math.hypot(x - X, (yy - Y) * 1.25, z - Z);
        if (d < m3) s -= (1 - d / m3) * Math.max(0.3, 1.9 - t * 0.4);
        const a = OKO[2] - z,
          b = OKO[2] - Z;
        if (a > 8 && b > 8 && !opt.zvana) {
          const q = Math.hypot((x - OKO[0]) / a - (X - OKO[0]) / b, ((yy - OKO[1]) / a - (Y - OKO[1]) / b) * 1.45),
            r = (F.dl / a + G.dl / b) * 1.2;
          if (q < r) s -= (1 - q / r) * (2.3 - t * 0.35) * (G.doma && !F.doma ? 1.3 : 1);
        }
      }
    }
    if (!F.maly && !opt.zvana)
      for (const h of HEJNA) {
        if (!h.V || h.hlub || (h.F[0].mimo && h.F.at(-1).mimo)) continue;
        for (const t of [0.8, 2.2]) {
          const X = (F.p[0] + dx * v * t - h.V.p[0] - h.V.f[0] * h.V.v * t) / (h.R[0] + F.dl),
            Y = (F.p[1] + dy * v * t - h.V.p[1]) / (h.R[1] + F.dl),
            Z = (F.p[2] + dz * v * t - h.V.p[2] - h.V.f[2] * h.V.v * t) / (h.R[2] + F.dl),
            d = Math.hypot(X, Y, Z);
          if (d < 1.15) s -= (1.15 - d) * 1.5;
        }
      }
    if (HOST && HOST.kdo == 'zelva' && !F.maly) {
      const t = 1.4,
        d = Math.hypot(
          F.p[0] + dx * v * t - HOST.p[0],
          F.p[1] + dy * v * t - HOST.p[1],
          F.p[2] + dz * v * t - HOST.p[2],
        ),
        m = 25 + F.dl;
      if (d < m) s -= (1 - d / m) * 2.6;
    }
    if (SAS.v && !F.doma && !F.maly && !opt.kUkolu && RYBY.some((G) => G.doma)) {
      const t = 1.8,
        x = F.p[0] + dx * v * t,
        yy = F.p[1] + dy * v * t,
        z = F.p[2] + dz * v * t,
        q = Math.hypot(
          (x - OKO[0]) / (OKO[2] - z) - (SAS.p[0] - OKO[0]) / (OKO[2] - SAS.p[2]),
          (yy - OKO[1]) / (OKO[2] - z) - (SAS.p[1] + 9 - OKO[1]) / (OKO[2] - SAS.p[2]),
        ),
        r = 0.17;
      if (q < r) s -= (1 - q / r) * 1.9;
    }
    if (s > nej) {
      nej = s;
      F.vy = y;
      F.vp = p;
    }
  };
  zkus(gy, gp);
  for (const a of VEJIR) {
    zkus(F.yaw + a, gp);
    if (Math.abs(a) < 1.2) zkus(F.yaw + a, gp > 0.1 ? gp - 0.35 : gp + 0.35);
  }
}
// jeden krok plavání k cíli; vrací vzdálenost
function pluj(F, c, dt, rych, opt = {}) {
  priprav(F);
  const d = c.map((v, i) => v - F.p[i]),
    l = Math.hypot(...d) || 1e-3;
  F.roz -= dt;
  if (F.roz < 0) {
    F.roz = 0.13 + rn() * 0.05;
    volbaSmeru(
      F,
      d.map((v) => v / l),
      opt,
    );
  }
  const mala = Math.sqrt(0.5 / Math.max(0.2, F.d.vel)),
    omM = (opt.kUkolu ? 1.25 : 0.8) * mala,
    e = uhel(F.vy - F.yaw),
    cilO = mez(-omM, omM, e * 1.35);
  F.om += (cilO - F.om) * (1 - Math.exp(-dt * 3));
  F.yaw = uhel(F.yaw + F.om * dt);
  const cp = mez(-0.45, 0.45, (F.vp - F.pit) * 1.3);
  F.pr += (cp - F.pr) * (1 - Math.exp(-dt * 2.8));
  F.pit = mez(-0.45, 0.45, F.pit + F.pr * dt);
  F.tep += dt;
  const dech = 1 + 0.16 * Math.sin(F.tep * 0.9) + 0.1 * Math.sin(F.tep * 0.37 + 2),
    vz = rych * dech * (1 - 0.42 * Math.min(1, Math.abs(e) / 1.6)),
    vd = vz * zaber(F, dt, vz, e);
  F.chce = e;
  F.v += mez(-4.5 * dt, 3.6 * dt, (vd - F.v) * (1 - Math.exp(-dt * (F.zb > 0 ? 2.6 : 0.9))));
  dokonciPohyb(F, dt);
  return l;
}
// stání na místě s jemným pohupováním: poloha se dolaďuje prsními ploutvemi, ne skokem
function visi(F, c, yaw, dt, mx = 3, na = 0) {
  priprav(F);
  const e = uhel(yaw - F.yaw);
  F.om += (mez(-0.7, 0.7, e * 1.1) - F.om) * (1 - Math.exp(-dt * 2.5));
  F.yaw = uhel(F.yaw + F.om * dt);
  F.pr += (mez(-0.3, 0.3, na - F.pit) - F.pr) * (1 - Math.exp(-dt * 2.5));
  F.pit += F.pr * dt;
  F.vy = F.yaw;
  F.v += (0.35 - F.v) * (1 - Math.exp(-dt * 1.6));
  const d = c.map((v, i) => v - F.p[i]),
    l = Math.hypot(...d) || 1,
    v = Math.min(mx, l * 0.8);
  F.dr = F.dr || [0, 0, 0];
  for (let i = 0; i < 3; i++) F.dr[i] += ((d[i] / l) * v - F.dr[i]) * (1 - Math.exp(-dt * 1.6));
  dokonciPohyb(F, dt);
  return l;
}
function dokonciPohyb(F, dt) {
  const cp = Math.cos(F.pit);
  F.f = [Math.cos(F.yaw) * cp, Math.sin(F.pit), Math.sin(F.yaw) * cp];
  F.dr = F.dr || [0, 0, 0];
  const w = [0, 0, 0];
  const o = odstup(...F.p),
    mm = F.dl * 0.45 + 0.5;
  // předem se jen odtlačuje; co se opravdu dotkne, řeší rozestup(). Kdo se řítí naslepo, nevyhýbá se
  const slepa = AKCE && AKCE.F === F && AKCE.slepa;
  if (o < mm && !slepa) {
    const g = grad(...F.p),
      s = Math.min(5, (mm - o) * 2.2);
    for (let i = 0; i < 3; i++) w[i] += g[i] * s;
  }
  for (const G of RYBY)
    if (G !== F && !G.mimo && !slepa && !F.hon && !spolu(F, G)) {
      const q = F.p.map((v, i) => v - G.p[i]),
        d = Math.hypot(...q) || 1,
        m = (F.dl + G.dl) * 0.78;
      if (d < m) for (let i = 0; i < 3; i++) w[i] += (q[i] / d) * Math.min(4, (m - d) * 1.3);
    }
  const vm = Math.hypot(...w),
    k = vm > 5 ? 5 / vm : 1;
  for (let i = 0; i < 3; i++) {
    F.dr[i] += (w[i] * k - F.dr[i]) * (1 - Math.exp(-dt * 3));
    F.p[i] += (F.f[i] * F.v + F.dr[i]) * dt;
  }
  F.ot += (mez(-0.42, 0.42, F.om * 0.3) - F.ot) * (1 - Math.exp(-dt * 4));
}
// další cíl leží přibližně před rybou, stranou od ostatních a s volnou cestou
function novyCil(F) {
  priprav(F);
  const vz = F.vzaber || T < F.pozvan;
  F.vzaber = false;
  F.pase = false;
  if (F.doma) {
    const D = RYBY.filter((G) => G.doma),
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
        r = (1 + rn() * 4) * (1 - 0.4 * BOUR),
        kk =
          (seBoji(F) ? 0.5 : F.po.chce == 'hlad' ? 1.2 : 1) *
          (1 - 0.35 * BOUR) *
          (1 - 0.4 * (L.noc || 0)) *
          (0.42 + 0.58 * eS(0.15, 0.9, EKO.a)),
        p = [
          SAS.p[0] + K[0] * kk + Math.cos(a) * r,
          SAS.p[1] + K[1] * kk + Math.sin(a) * r * 0.5,
          SAS.p[2] + Math.sin(a) * r * 0.7 + 4,
        ];
      let s = -Math.abs(uhel(Math.atan2(p[2] - F.p[2], p[0] - F.p[0]) - F.yaw)) * 0.5 + rn();
      for (const G of RYBY)
        if (G !== F && G.doma && G.cil) s += Math.min(1.5, Math.hypot(...p.map((v, k) => v - G.cil[k])) / 6);
      if (s > bs) {
        bs = s;
        b = p;
      }
    }
    F.cil = b;
    F.lhuta = 7 + rn() * 4;
    return;
  }
  if (T < F.pozvan && !vidiSe(F)) {
    // pozvaná ryba míří nejdřív doprostřed obrazu, tam, kde je před stěnou nejvíc místa
    let bo = -1e9;
    for (let i = 0; i < 16; i++) {
      const p = [OKO[0] + rn() * 8 - 3, OKO[1] - 2.5 + (rn() - 0.5) * 12, rn() * 14],
        o = Math.min(F.dl * 1.5, odstup(...p));
      if (o > bo) {
        bo = o;
        F.cil = p;
      }
    }
    F.lhuta = 12;
    F.jite = 0;
    return;
  }
  let [y0, y1] = F.pasmo;
  // koho trápí paraziti, drží se poblíž čističe, dokud na něj nepřijde řada
  if (F.po.chce == 'paraziti' && !vz && STAN) {
    const p = STAN.p.map((v, i) => v + STAN.n[i] * (F.dl * 1.5 + 9) + (rn() - 0.5) * [26, 14, 12][i]);
    if (odstup(...p) > F.dl * 0.9 && vzdal(p, F.p) > F.dl * 1.6) {
      F.cil = p;
      F.lhuta = 10 + rn() * 6;
      F.jite = 0;
      return;
    }
  }
  y1 = Math.max(y0 + 14, y1 - 26 * BOUR);
  if (LAKA && !vz && !F.pase && rn() < 0.55) {
    const p = LAKA.p.map((v, i) => v + (rn() - 0.5) * [16, 8, 8][i]);
    if (odstup(...p) > F.dl * 0.9 && Math.hypot(...p.map((v, i) => v - F.p[i])) > F.dl * 1.6) {
      F.cil = p;
      F.lhuta = 10 + rn() * 6;
      F.jite = 0;
      return;
    }
  }
  if (vz) {
    y0 = mez(F.pasmo[0] - 20, F.pasmo[1], OKO[1] - 12);
    y1 = mez(y0 + 4, F.pasmo[1] + 6, OKO[1] + 6);
  }
  const pul = mez(12, 27, (cv.width / cv.height) * 20);
  let b = null,
    bs = -1e9,
    bp = false;
  // hladová ryba míří ke skále za potravou skoro pokaždé, sytá jen občas
  const jist = rn() < (F.po.chce == 'hlad' ? 0.9 : F.n == 'klipka' ? 0.2 : 0.1 + 0.35 * (1 - EKO.s)),
    pomer = cv.width / cv.height,
    vObr = (p) => Math.abs(p[1] - OKO[1] + 2.5) < 20 && Math.abs(p[0] - OKO[0] + 1) < 21 * pomer + 5,
    plno =
      !vz &&
      RYBY.filter((G) => G !== F && !G.doma && !G.cist && vObr(G.cil || G.p)).length >=
        Math.round(mez(2, 4, 1.2 + pomer * 1.7)); // v záběru jen tolik velkých ryb, kolik se jich tam pohodlně vejde

  for (let i = 0; i < 34; i++) {
    const p = vz
        ? [OKO[0] - 3 + (rn() * 2 - 1) * pul, y0 + rn() * (y1 - y0), -14 + rn() * 30]
        : [
            -46 + 24 * BOUR + rn() * (66 - 24 * BOUR),
            mez(y0, y1, F.p[1] + (rn() - 0.5) * (plno ? 64 : 30)),
            -24 + rn() * 44,
          ],
      o = odstup(...p),
      pas = jist && i < 20;
    if (pas ? o < F.dl * 0.7 || o > F.dl * 1.15 : o < F.dl + 2.5 || o > 50 - 24 * BOUR) continue;
    const q = p.map((v, k) => v - F.p[k]),
      l = Math.hypot(...q);
    if (l < F.dl * 2.5) continue;
    let s =
      rn() * 0.7 -
      Math.abs(uhel(Math.atan2(q[2], q[0]) - F.yaw)) * 0.42 -
      Math.abs(l - 30) * 0.012 -
      (Math.abs(q[1]) / l) * 0.5 +
      (pas ? 0.8 : 0);
    for (let t = 0.25; t < 0.95; t += 0.23) if (odstup(...F.p.map((v, k) => v + q[k] * t)) < F.dl * 0.8) s -= 0.55;
    for (const G of RYBY)
      if (G !== F) {
        const c = G.cil || G.p,
          a = Math.hypot(p[0] - c[0], (p[1] - c[1]) * 1.2);
        if (a < 24) s -= (1 - a / 24) * 1.1;
      }
    if (plno && vObr(p)) s -= 2.2;
    if (LOV && LOV.misto && vzdal(p, LOV.misto) < 20) s -= 2.5; // lovu se ostatní vyhnou
    if (SAS.v) {
      const a = Math.hypot(p[0] - SAS.p[0], p[1] - SAS.p[1] - 8);
      if (a < 19) s -= 1.6;
    }
    if (s > bs) {
      bs = s;
      b = p;
      bp = pas;
    }
  }
  F.cil = b || [-30, mez(y0, y1, F.p[1]), 8];
  F.pase = bp && !!b;
  F.lhuta = 12 + rn() * 8;
  F.jite = 0;
}
const prstenec = (F, c, i, n, r, dt, rych) => {
  const a = T * 0.24 + (i / n) * 6.283,
    k = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * 0.62, c[2] + Math.sin(a + 1) * r * 0.35],
    k2 = [c[0] + Math.cos(a + 0.42) * r, c[1] + Math.sin(a + 0.42) * r * 0.62, c[2] + Math.sin(a + 1.42) * r * 0.35],
    l = Math.hypot(...k.map((v, j) => v - F.p[j]));
  pluj(F, k2, dt, l > 14 ? rych * 1.9 : mez(1.6, rych * 1.4, r * 0.24 + l * 0.35), { kUkolu: 1 });
};
function zijRyba(F, dt) {
  CIZI = !F.doma;
  if (F.chycen) return;
  const noc = L.noc || 0,
    ti = (1 - 0.5 * noc) * (1 - 0.25 * BOUR) * (0.8 + 0.26 * EKO.s) * slabost(F);
  F.zere = false;
  if (zijZasah(F, dt)) return;
  if (typeof FILM_BEZI != 'undefined' && FILM_BEZI && F.filmCil && !(LOV && LOV.D === F)) {
    const l = vzdal(F.filmCil, F.p);
    if (l > F.dl * 0.6 + 1.2) pluj(F, F.filmCil, dt, F.filmRych || F.rych, { kUkolu: 1, zvana: 1 });
    else visi(F, F.filmCil, F.yaw || 0, dt, 2.5);
    pohon(F, dt);
    return;
  }
  if (UVOD && F == RYBY[0]) {
    const c = [
        OKO[0] - 2 + Math.sin(T * 0.35) * 1.6,
        OKO[1] - 1.8 + Math.sin(T * 0.7) * 0.5,
        mez(20, 34, 20 + (cv.width / cv.height) * 9),
      ],
      l = Math.hypot(...c.map((v, i) => v - F.p[i]));
    if (l > 10) pluj(F, c, dt, 8, { kUkolu: 1 });
    else visi(F, c, 0.42 + Math.sin(T * 0.4) * 0.22, dt);
    pohon(F, dt, 1.6);
    return;
  }
  if (UKAZ && !UVOD && !VOLA && F == RYBY[0] && !ZRNA.length) {
    ukazuj(F, dt);
    return;
  }
  {
    const o = odchod(F);
    if (o != !!F.odch) {
      F.odch = o;
      F.cil = null;
    }
    if (!o && F.mimo && F.n != 'kranas') {
      F.p = [-100, mez(-96, 16, (F.pasmo[0] + F.pasmo[1]) / 2), -40];
      F.yaw = F.vy = 0.3;
    }
    if (o) {
      if (!F.mimo) {
        if (F.p[0] < -94) F.mimo = true;
        else {
          // host je často hluboko mezi korály, tak se nejdřív dostane před stěnu do volné vody
          const ven = F.host && F.p[0] > -45;
          pluj(F, ven ? [-60, mez(-100, 20, F.p[1]), 14] : [-112, mez(-100, 20, F.p[1]), -44], dt, F.rych * 1.35, {
            kUkolu: 1,
          });
          pohon(F, dt);
        }
      }
      return;
    }
    if (F.n != 'kranas') F.mimo = false;
  }
  if (F.drav && zijDravec(F, dt)) return;
  if (F.utek) {
    F.utek.t += dt;
    otoc(F, F.utek.v, dt, 16);
    F.v = 75 * Math.exp(-F.utek.t * 2.4);
    if (odstup(...posun(F.p, F.f, F.dl)) < F.dl * 0.3) F.v *= 0.2;
    F.p = posun(F.p, F.f, F.v * dt);
    if (F.utek.t > 1) F.utek = F.cil = null;
    pohon(F, dt);
    return;
  }
  // potrava: každé zrnko má nejvýš jednoho zájemce, ostatní si najdou jiné nebo se nepletou
  // hladová ji vidí z větší dálky a sní víc, vystrašená na ni nemyslí
  const hlad = F.po.hlad;
  let z = null,
    zd = (F.doma ? 24 : 44 + 30 * (1 - EKO.s)) * (0.7 + 0.6 * hlad);
  for (const q of ZRNA) {
    if (seBoji(F)) break;
    if (q.pryc || (q.kdo && q.kdo !== F && q.kdo.zr === q)) continue;
    const d = Math.hypot(q.p[0] - F.p[0], (q.p[1] - F.p[1]) * 1.2, q.p[2] - F.p[2]) * (q === F.zr ? 0.6 : 1);
    if (d < zd && odstup(...q.p) > F.dl * 0.3) {
      zd = d;
      z = q;
    }
  }
  if (F.zr && F.zr !== z) F.zr = null;
  if (z && (F.syt || 0) < (1.4 + (F.doma ? 0 : 1) + 2.6 * (1 - EKO.s)) * (0.6 + 0.8 * hlad)) {
    z.kdo = F;
    F.zr = z;
    F.zere = true;
    const u = F.p.map((v, i) => v + F.f[i] * F.dl * 0.92),
      d = Math.hypot(...u.map((v, i) => v - z.p[i]));
    pluj(F, z.p, dt, mez(2.2, F.rych * 1.9, 1.8 + zd * 0.32), { kUkolu: 1, tesne: 1 });
    if (d < 1.7 + 0.5 * F.d.vel) {
      z.pryc = true;
      F.zr = null;
      F.syt = (F.syt || 0) + 1;
      potUber(F, 'hlad', 0.15);
      F.cil = null;
    }
    pohon(F, dt);
    return;
  }
  if (VOLA && F.vol !== undefined) {
    prstenec(F, VOLA, F.vol, VOLA.n || 1, F.vr, dt, F.rych);
    F.cil = null;
    pohon(F, dt);
    return;
  }
  F.vol = VOLA ? F.vol : undefined;
  if (zijChovani(F, dt)) return;
  if (!F.cil) novyCil(F);
  const l = Math.hypot(...F.cil.map((v, i) => v - F.p[i]));
  F.lhuta -= dt;
  if (F.pase) {
    const u = F.p.map((v, i) => v + F.f[i] * F.dl),
      o = odstup(...u);
    if (F.jite || o < 1.1 || l < F.dl * 1.1) {
      F.jite += dt;
      F.vp = -0.26 + 0.16 * Math.sin(F.jite * 4.2);
      F.pit += (F.vp - F.pit) * (1 - Math.exp(-dt * 3));
      F.om *= Math.exp(-dt * 4);
      F.v += ((o > 0.9 ? 1.1 : 0.15) - F.v) * (1 - Math.exp(-dt * 3.5));
      dokonciPohyb(F, dt);
      if (F.jite > 2.4 || o < 0.1) {
        if (F.jite > 0.5) {
          potUber(F, 'hlad', 0.16);
          if (!BEZ_RAS.has(F.n)) ekoPase(F);
        }
        novyCil(F);
      }
    } else pluj(F, F.cil, dt, mez(1.8, F.rych * ti, 1.2 + l * 0.32), { tesne: 1 });
  } else {
    const spech = T < F.pozvan && !vidiSe(F); // pozvaná ryba míří do záběru přímo: neobplouvá hejna ani místa, kde by se s jinou rybou jen překryla v obraze
    pluj(F, F.cil, dt, F.rych * ti * (spech ? 1.4 : 1), { kUkolu: spech, zvana: spech });
    if (l < F.dl * 1.5 + 2) novyCil(F);
  }
  if (F.lhuta < 0) novyCil(F);
  pohon(F, dt);
}
// přivolání z menu: nejbližší volná ryba toho druhu připluje do záběru, a když tu žádná není, přijde nová na návštěvu
const NAVSTEVA = 240,
  RYCH = { zluty: 4.6, modry: 6.2, klipka: 3.2, pomec: 4.4, beloprsy: 6, ploskozubec: 5 };
function privolejRybu(n) {
  UVOD = false;
  const V = RYBY.filter((F, i) => F.n == n && !F.odch && !F.mimo && (F.host || i < zobrazenych())),
    dal = (F) => Math.hypot(...F.p.map((v, i) => v - OKO[i]));
  let F = V.filter(volny).sort((a, b) => dal(a) - dal(b))[0];
  if (!F && V.some(vidiSe)) return; // je v záběru a má práci u skály nebo u čističe
  if (!F) RYBY.push((F = nova(n, { host: 1, rych: RYCH[n], p: [-200, 0, 0] })));
  if (F.host) F.host = T + NAVSTEVA;
  F.pozvan = T + 45;
  F.pasmo = [Math.min(F.pasmo[0], OKO[1] - 16), Math.max(F.pasmo[1], OKO[1] + 8)];
  F.ukr = null;
  F.usnul = false;
  if (!vidiSe(F)) {
    // začíná těsně za levým okrajem obrazu, tam, kde je nejvíc volné vody
    CIZI = true;
    let b = null,
      bo = -1e9;
    for (let i = 0; i < 24; i++) {
      const z = 2 + rn() * 14,
        p = [OKO[0] - 1.5 - TGX * (OKO[2] - z) - F.dl * 1.4, OKO[1] - 2.5 + (rn() - 0.5) * 18, z],
        o = Math.min(F.dl * 2, odstup(...p));
      if (o > bo) {
        bo = o;
        b = p;
      }
    }
    priprav(F);
    F.p = b;
    F.yaw = F.vy = F.pit = F.om = F.pr = 0;
    F.f = [1, 0, 0];
    F.dr = [0, 0, 0];
    F.v = F.rych;
  }
  novyCil(F);
}
function hosteOdchod() {
  for (let i = RYBY.length - 1; i >= 0 && RYBY[i].host; i--)
    if (RYBY[i].mimo) {
      RYBY[i].zr = null;
      RYBY.splice(i, 1);
    }
}
function volej() {
  for (const F of RYBY) F.vol = undefined;
  if (!VOLA) return;
  const k = RYBY.filter(
    (F) => !F.cist && !F.drav && !F.mimo && Math.hypot(...VOLA.map((v, i) => v - F.p[i])) < (F.doma ? 30 : 95),
  )
    .sort((a, b) => Math.hypot(...VOLA.map((v, i) => v - a.p[i])) - Math.hypot(...VOLA.map((v, i) => v - b.p[i])))
    .slice(0, cv.width < cv.height ? 4 : 6);
  const r = mez(8, 22, k.reduce((a, F) => a + F.dl * 2.7, 0) / 6.28);
  k.forEach((F, i) => {
    F.vol = i;
    F.vr = r;
  });
  VOLA.n = k.length;
}
// tang plave k novému korálu; když je mimo záběr, čeká na kraji obrazu a dívá se tím směrem
function ukazuj(F, dt) {
  const c = UKAZ,
    k = c.p.map((v, i) => v + c.u[i] * (c.r * c.v + 5) + (i == 2 ? 6 : 0)),
    dy = k[1] - OKO[1] + 2,
    ven = Math.abs(dy) > 15;
  ukazT += dt;
  if (ukazT > 240) return ukazHotovo();
  if (ven) {
    const cil = [mez(OKO[0] - 14, OKO[0] + 8, k[0]), OKO[1] - 2 + Math.sign(dy) * (10.5 + 1.8 * Math.sin(T * 0.8)), 10],
      l = Math.hypot(...cil.map((v, i) => v - F.p[i]));
    if (l > 9) pluj(F, cil, dt, 7, { kUkolu: 1 });
    else visi(F, cil, Math.cos(F.yaw) > 0 ? 0.1 : 3.04, dt);
  } else {
    const l = Math.hypot(...k.map((v, i) => v - F.p[i]));
    if (l < 18 && (c.uk = (c.uk || 0) + dt) > 18) return ukazHotovo();
    prstenec(F, k, 0, 1, 8, dt, 5);
  }
  F.cil = null;
  pohon(F, dt, 1);
}
function pohon(F, dt, x = 0) {
  const q = PLAVE[F.d.cis || 0] || PLAVE[0];
  if (F.tk !== T) {
    F.tk = T;
    if (F.chce === undefined || F.maly) zaber(F, dt, F.v, F.om * 0.6);
  }
  const am = F.am || 0;
  F.ocas += dt * 6.283 * q.hz * (0.3 + 0.7 * Math.min(1, am * 1.7));
  F.fl += dt * 6.283 * q.pr * (0.55 + 0.45 * Math.min(1, F.v / 6) + Math.abs(F.om) * 0.25 + x * 0.06);
  F.cf += dt * 2;
  // hlava jde do zatáčky první, ocas ji dožene
  const c = mez(-1, 1, (F.chce === undefined ? F.om * 0.45 : F.chce * 0.55) + F.om * 0.35),
    k = mez(-1.15, 1.15, F.om * 1.05);
  F.oh = (F.oh || 0) + (c - (F.oh || 0)) * (1 - Math.exp(-dt * 5));
  F.oo = (F.oo || 0) + (k - (F.oo || 0)) * (1 - Math.exp(-dt * 3));
  F.syt = Math.max(0, (F.syt || 0) - dt * 0.035);
  {
    const o = MZ(...F.p),
      h = mez(0, 1, -F.p[1] / 90),
      c = 1 - (0.12 + 0.58 * h) * (1 - mez(0, 1, (o - 2) / 26));
    F.tma = F.tma ? F.tma + (c - F.tma) * Math.min(1, dt * 1.5) : c;
  }
  if (!F.maly) pohledOka(F, dt);
  matice(F);
}
// oči: sledují jídlo a prst, jinak po chvíli přeskočí jinam
function pohledOka(F, dt) {
  F.poh = F.poh || [0, 0];
  F.pc = F.pc || [0, 0];
  let c = F.zr && !F.zr.pryc ? F.zr.p : LOV && LOV.D === F && !LOV.K.snedena ? LOV.K.p : VOLA;
  if (!c) {
    let b = 38;
    for (const z of ZRNA)
      if (!z.pryc) {
        const d = Math.hypot(z.p[0] - F.p[0], z.p[1] - F.p[1], z.p[2] - F.p[2]);
        if (d < b) {
          b = d;
          c = z.p;
        }
      }
  }
  if (c) {
    const d = norm(c.map((v, i) => v - F.p[i] - F.f[i] * F.dl * 0.7)),
      m = F.MF,
      k = F.d.vel * F.k;
    F.pc = [
      (-(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / k) * 0.17,
      ((d[0] * m[4] + d[1] * m[5] + d[2] * m[6]) / k) * 0.17,
    ];
  } else if ((F.pt = (F.pt || 0) - dt) < 0) {
    F.pt = 0.5 + rn() * 2.6;
    F.pc = rn() < 0.4 ? [-0.05, 0] : [(rn() - 0.62) * 0.26, (rn() - 0.5) * 0.2];
  }
  const r = 1 - Math.exp(-dt * 22);
  for (let i = 0; i < 2; i++) F.poh[i] += (F.pc[i] - F.poh[i]) * r;
}
// hejno: vedoucí bod pluje jako velká klidná ryba, ostatní drží svá místa kolem něj a zatáčejí se zpožděním
function zijHejno(h, dt) {
  CIZI = true;
  const noc = L.noc || 0;
  const V = h.V || (h.V = { p: [...h.c], f: [1, 0, 0], v: 3, d: { vel: 1 }, dl: h.R[1] + 1, ot: 0, maly: true });
  h.t -= dt;
  if (typeof FILM_BEZI != 'undefined' && FILM_BEZI && h.filmCil) {
    h.w = h.filmCil;
    h.t = 5;
  }
  const dal = h.w ? Math.hypot(...h.w.map((v, i) => v - V.p[i])) : 0;
  if (!h.w || h.t < 0 || dal < 9) {
    h.t = 16 + rn() * 10;
    const den = h.hlub && noc < 0.5,
      spi = !h.hlub && noc > 0.7;
    if (den) h.w = volno([12, -116, -22], 5);
    else if (spi) h.w = [-20 + rn() * 20, 14 + rn() * 6, -12 + rn() * 8];
    else {
      let bs = -1e9;
      for (let i = 0; i < 24; i++) {
        const v = h.hlub ? h.pasmo[1] + 30 * (1 - SVIT) : h.pasmo[1] - 20 * BOUR,
          p = [-46 + rn() * 52, h.pasmo[0] + rn() * (v - h.pasmo[0]), -28 + rn() * 30],
          q = p.map((x, k) => x - V.p[k]),
          s =
            Math.min(14, odstup(...p)) * 0.12 -
            Math.abs(uhel(Math.atan2(q[2], q[0]) - (V.yaw || 0))) * 0.4 -
            Math.abs(q[2]) * 0.02 +
            rn() * 0.6 +
            Math.min(30, Math.hypot(...q)) * 0.02 +
            (h.hlub ? 0 : rojU(p) * 1.6);
        if (s > bs) {
          bs = s;
          h.w = p;
        }
      }
    }
  }
  let c = h.w,
    ry = h.rych * 0.72 * (1 - 0.5 * noc * (h.hlub ? 0 : 1));
  if (VOLA && Math.hypot(...VOLA.map((v, i) => v - V.p[i])) < 75) {
    c = [VOLA[0] - 8, VOLA[1] + 12, VOLA[2] - 14];
    ry *= 1.6;
  }
  pluj(V, c, dt, Math.hypot(...c.map((v, i) => v - V.p[i])) < 8 ? 1.4 : ry);
  h.c = V.p;
  for (const F of h.F) {
    if (F.chycen) continue;
    priprav(F);
    const pr = odchod(F, h),
      neob = LOV && LOV.K === F && LOV.uspech,
      bezSp = typeof FILM_BEZI != 'undefined' && FILM_BEZI && (h.filmBezSpanku || F.filmCil);
    const hn = !pr && !bezSp && !h.hlub && noc > 0.6 && !VOLA && hnizdo(h, F),
      kr = !pr && !hn && !VOLA && !neob && !F.filmCil && krytMisto(h, F);
    F.spi =
      (F.spi || 0) +
      ((hn && F.p.reduce((s, v, i) => s + (v - hn[i]) ** 2, 0) < 9 ? 1 : 0) - (F.spi || 0)) * (1 - Math.exp(-dt * 0.6));
    if (pr && F.mimo) continue;
    if (!pr) F.mimo = false;
    if (pr && F.p[0] < -92) {
      F.mimo = true;
      continue;
    }
    const chce = F.po.chce,
      sam = chce == 'samota' || chce == 'strach'; // kdo se bojí nebo se ztratil, drží se hejna a za potravou nejde
    let q = null,
      qd = 14 + 16 * F.po.hlad;
    if (!kr && !sam && F.fz % 1 < 0.45 && (F.syt || 0) < 0.6 + F.po.hlad)
      for (const z of ZRNA)
        if (!z.pryc && (!z.kdo || z.kdo.zr !== z)) {
          const e = Math.hypot(...z.p.map((v, i) => v - F.p[i])) * (1 + ((F.fz * z.r * 37) % 1));
          if (e < qd) {
            qd = e;
            q = z;
          }
        }
    const kor = F.kor && LOV && LOV.misto && !F.utek ? LOV.misto : null;
    if (kor) q = null;
    if (sam) F.lov = null;
    if (!q && !kr && !sam && !h.hlub && !pr && noc < 0.5 && !kor) {
      F.lt = (F.lt === undefined ? rn() * 5 : F.lt) - dt;
      if (F.lov) {
        F.lov.z += dt;
        if (F.lov.z > 1.6 || F.lov.k.s > 0) F.lov = null;
      } else if (F.lt < 0) {
        F.lov = korist(F);
        F.lt = chce == 'hlad' ? 1 + rn() * 2 : 4 + rn() * 7;
      }
      if (F.lov) {
        const p = F.lov.p,
          d = Math.hypot(...p.map((v, i) => v - F.p[i] - F.f[i] * F.dl * 0.5));
        if (d < 1.1) {
          F.lov.k.s = 3 + rn() * 5;
          potUber(F, 'hlad', 0.16);
          F.lov = null;
          EKO.p = Math.max(0.05, EKO.p - 2e-6);
        } else {
          q = { p };
          qd = 9;
        }
      }
    }
    const s = (h.hlub ? 1 : 1 - 0.34 * BOUR) * (1 - 0.3 * F.po.strach) * (typeof FILM_BEZI != 'undefined' && FILM_BEZI && h.filmRozptyl ? h.filmRozptyl : 1),
      fc = typeof FILM_BEZI != 'undefined' && FILM_BEZI && !F.utek ? F.filmCil : null,
      t = pr
        ? [-125, V.p[1] + F.of[1], -46]
        : fc
          ? F.filmUkryt && F.filmChveni
            ? [
                fc[0] + Math.sin(T * 26) * 0.14 * F.filmChveni,
                fc[1] + Math.cos(T * 31) * 0.1 * F.filmChveni,
                fc[2] + Math.sin(T * 22) * 0.08 * F.filmChveni,
              ]
            : fc
          : kor
          ? kor.map((v, i) => v + [2.6, 1.6, 1.4][i] * Math.sin(T * (0.7 + i * 0.23) + F.fz * (i + 2)))
          : q
            ? q.p
            : hn || kr
              ? hn || kr
              : [
                  V.p[0] + F.of[0] * s + Math.sin(T * 0.31 + F.fz * 3) * 1.5,
                  V.p[1] + F.of[1] * s + Math.sin(T * 0.43 + F.fz * 5) * 0.9,
                  V.p[2] + F.of[2] * s + Math.cos(T * 0.27 + F.fz * 2) * 1.5,
                ];
    F.cv = F.cv || [0, 0, 0];
    const zp = 0.55 + 0.5 * (F.fz % 1),
      w = t.map((v, i) => V.f[i] * V.v * (q || hn || kr || kor || fc ? 0 : 1) + (v - F.p[i]) * (fc ? (F.filmUkryt ? 3.2 : 1.6) : kr ? 2.4 : q ? 1.1 : 0.42));
    const o = hn || kr ? 9 : odstup(...F.p);
    if (o < 3.2) {
      const g = grad(...F.p);
      for (let i = 0; i < 3; i++) w[i] += g[i] * (3.2 - o) * 2;
    }
    for (const G of RYBY) {
      const e = F.p.map((v, i) => v - G.p[i]),
        d = Math.hypot(...e) || 1,
        m = G.dl + (G.drav ? (LOV && LOV.D === G ? 9 : 6.5) : 4.5);
      if (LOV && LOV.K === F && LOV.D === G) continue;
      if (d < m) for (let i = 0; i < 3; i++) w[i] += (e[i] / d) * (m - d) * 1.5;
    }
    for (const G of h.F)
      if (G !== F) {
        const a = F.p[0] - G.p[0],
          b = F.p[1] - G.p[1],
          e = F.p[2] - G.p[2],
          d = a * a + b * b * 1.6 + e * e;
        if (d < 14 && d > 0.01 && !(hn && F.spi > 0.5) && !kr) {
          const k = ((14 - d) * 0.1) / Math.sqrt(d);
          w[0] += a * k;
          w[1] += b * k;
          w[2] += e * k;
        }
      }
    let mx = h.rych * (kr ? 2.5 : q || chce == 'samota' ? 1.7 : 1.35),
      rz = (kr ? 5 : 1.9) * zp;
    // úlek: strach se hejnem šíří jako vlna, nejbližší ryby vystřelí první
    if (h.strach && !neob) {
      const s = h.strach,
        e = F.p.map((v, i) => v - s.p[i]),
        d = Math.hypot(...e) || 1,
        t = s.t - d * 0.006,
        a = t > 0 ? Math.exp(-t * 2.6) * mez(0, 1, (44 - d) / 26) : 0;
      if (a > 0.03) {
        for (let i = 0; i < 3; i++) w[i] = w[i] * (1 - a) + (e[i] / d + (i == 1 ? 0.15 : 0)) * 62 * a;
        mx = Math.max(mx, 62 * a);
        rz = Math.max(rz, 16 * a);
      }
    }
    if (F.utek) {
      const u = F.utek;
      u.t += dt;
      const s = 92 * Math.exp(-u.t * 2.6);
      if (odstup(...posun(F.p, u.v, 5)) < 2) u.v = norm(posun(u.v, grad(...F.p), 0.6));
      for (let i = 0; i < 3; i++) w[i] = u.v[i] * s;
      mx = 95;
      rz = 34;
      if (u.t > 0.9) F.utek = null;
    }
    const m = Math.hypot(...w),
      k = m > mx ? mx / m : 1;
    for (let i = 0; i < 3; i++) F.cv[i] += (w[i] * k - F.cv[i]) * (1 - Math.exp(-dt * rz));
    const vv = Math.hypot(...F.cv),
      jd = ss(0.8, 2.2, vv),
      hy = Math.atan2(F.cv[2] * jd + V.f[2] * (1 - jd), F.cv[0] * jd + V.f[0] * (1 - jd)),
      e = uhel(hy - F.yaw);
    const rl = vv > 16 ? mez(1, 9, vv / 8) : 1; // v úprku se ryba otočí bleskově
    F.om += (mez(-2 * rl, 2 * rl, e * 2 * rl) - F.om) * (1 - Math.exp(-dt * 3.5 * zp * rl));
    F.yaw = uhel(F.yaw + F.om * dt);
    const ph = mez(-0.4, 0.4, F.cv[1] / Math.max(2.5, vv));
    F.pit += (ph - F.pit) * (1 - Math.exp(-dt * 1.8));
    F.v = vv;
    for (let i = 0; i < 3; i++) F.p[i] += F.cv[i] * dt * (0.93 + 0.22 * (F.am || 0));
    const cp = Math.cos(F.pit);
    F.f = [Math.cos(F.yaw) * cp, Math.sin(F.pit), Math.sin(F.yaw) * cp];
    F.ot += (mez(-0.4, 0.4, F.om * 0.16) - F.ot) * (1 - Math.exp(-dt * 4));
    if (q && !F.lov && qd < 1.8) {
      q.pryc = true;
      potUber(F, 'hlad', 0.25);
      F.syt = (F.syt || 0) + 1;
    }
    pohon(F, dt);
  }
}
