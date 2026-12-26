// ---------- rozvrh: v klidu se útes nepočítá. Při posouvání se každý snímek nakreslí skutečný tvar útesu (jen hloubka)
// a barvy se na něj promítnou ze dvou nejbližších hotových obrazů v plné kvalitě. Další obraz se po dílech chystá ve směru pohybu
let prace = null,
  PROL = null,
  pohyb = false,
  dtP = 1 / 120,
  KUSU = 1,
  kusZ = 0,
  kusD = 0,
  kusS = 0;
const sPohledem = (p, f) => {
  const a = [VP, IVP, OKO];
  if (!p.pohled) {
    PRES = PRESAH;
    kamera(...(p.kam || []));
    p.pohled = [VP, IVP, OKO];
  }
  PRES = PRESAH;
  [VP, IVP, OKO] = p.pohled;
  f();
  PRES = [1, 1];
  [VP, IVP, OKO] = a;
};
// klid=true: jen se dokresluje místo, kde se kamera zastavila; jinak se změnilo světlo nebo útes a ostatní obrazy už neplatí
const lerp1 = (a, b, k) => a + (b - a) * k,
  zadej = (l, dur, klid) => {
    if (!klid) for (const m of OBRAZY) if (m != ZOBR && !(PROL && PROL.a == m) && m.w8 < 0.01) m.hot = false;
    prace = { l: { ...l, S: [...l.S] }, k: 0, dur };
  };
const dal = (m) => Math.abs(m.OKO[1] - OKO[1]) + Math.abs(m.OKO[0] - OKO[0]),
  tady = (m) => m.hot && dal(m) < 1e-3;
const volnyObraz = () => {
  let b = null,
    bs = -1;
  for (const m of OBRAZY) {
    if (m == ZOBR || m.w8 > 0.02 || (PROL && (PROL.a == m || PROL.b == m))) continue;
    const s = m.hot ? dal(m) : 1e6;
    if (s > bs) {
      bs = s;
      b = m;
    }
  }
  if (!b) b = OBRAZY.filter((m) => m != ZOBR).sort((a, c) => a.w8 - c.w8)[0];
  b.hot = false;
  b.w8 = 0;
  return b;
};
const DILY = (n) => {
  const K = [];
  for (let i = 0; i < 4; i++) {
    const d = (p, fa) => dilek(p.m, (i & 1) * R.tw, (i >> 1) * R.th, p.l, 1, 1, fa);
    for (let j = 0; j < n; j++)
      K.push((p) => {
        CAST = { k: [j, n], nc: j > 0 };
        d(p, 4);
        CAST = CELE;
      });
    K.push(
      (p) => d(p, 6),
      (p) => {
        RPUL = 0;
        d(p, 5);
        RPUL = -1;
      },
      (p) => {
        RPUL = 1;
        d(p, 7);
        RPUL = -1;
      },
    );
  }
  for (const c of [1, 2, 3]) K.push((p) => dokonci(p.m, p.l, c));
  return K;
};
function dil(p) {
  if (!p.K) p.K = DILY((p.l.noc || 0) > 0.3 ? 5 : 2);
  sPohledem(p, () => p.K[p.k](p));
  return ++p.k >= p.K.length;
}
function pracuj(vse) {
  if (!vse && PROL && prace && prace.k == 0) return;
  while (prace) {
    const p = prace;
    if (!p.st) {
      if (!stinyKrok(p.l)) {
        if (vse) continue;
        return;
      }
      p.st = true;
      p.m = volnyObraz();
    }
    if (dil(p)) {
      prace = null;
      if (p.po) return;
      if (ZOBR && tady(ZOBR) && p.dur > 0) PROL = { a: ZOBR, b: p.m, t: 0, dur: p.dur };
      else if (!ZOBR || tady(ZOBR)) p.m.w8 = 1;
      ZOBR = p.m;
      return;
    }
    if (!vse) return;
  }
}
const chystej = (x, y) => {
  prace = {
    po: true,
    st: true,
    k: 0,
    l: { ...L, S: [...L.S] },
    m: volnyObraz(),
    kam: [mez(-1, 1, x), mez(DOLE, NAHORE, y)],
  };
};
// je v okolí (x,y) hotový obraz?
const mame = (x, y, r) =>
  OBRAZY.some((m) => m.hot && Math.abs(m.OKO[1] - 5.5 - y) < r && Math.abs(m.OKO[0] + 4 - x * 17) < 2);
function pracujPohyb() {
  if (PROL) {
    PROL.a.w8 = 1 - PROL.t;
    PROL.b.w8 = PROL.t;
    PROL = null;
  }
  if (prace && !prace.po) prace = null;
  kusZ = Math.min(kusZ + KUSU, Math.max(1, KUSU));
  for (; kusZ >= 1; kusZ--) {
    if (!prace) {
      const vx = kam.vx || 0,
        vy = kam.vy || 0,
        t = Math.min(0.5, (((L.noc || 0) > 0.3 ? 35 : 23) / KUSU) * dtP),
        x = mez(-1, 1, kam.x + vx * t);
      if (Math.abs(vx) * 17 > Math.abs(vy)) {
        const y = mez(DOLE, NAHORE, kam.y + vy * t);
        if (mame(x, y, 3)) return;
        chystej(x, y);
      } else {
        const s = vy < 0 ? -1 : 1,
          o = mez(9, Math.max(26, TGY * 52), Math.abs(vy) * t * 1.7 + 7),
          y = mez(DOLE, NAHORE, kam.y + s * o);
        if (mame(kam.x, y, o * 0.55)) return;
        chystej(kam.x, y);
      }
    }
    if (dil(prace)) {
      prace = null;
      return;
    }
  }
}
// v klidu se vždy připraví i sousední místa nahoře a dole, aby posunutí mělo z čeho brát hned od prvního snímku
const SOUS = () => mez(TGY * 79 * 1.05, 18, 34);
function predchystej() {
  if (Lt < 1 || PROL || prace) return;
  for (const s of [-1, 1]) {
    const y = mez(DOLE, NAHORE, kam.y + s * SOUS());
    if (Math.abs(y - kam.y) > 4 && !mame(kam.x, y, 5)) {
      chystej(kam.x, y);
      return;
    }
  }
}
// kam až sahají hotové obrazy: kamera je nikdy nepředběhne, jen se před okrajem plynule přibrzdí
function brzdaX(dx) {
  const h = (TGX * 79 * (1 / PRESAH[0] - 1)) / 17,
    s = dx < 0 ? -1 : 1;
  let e = -1e9;
  for (const m of OBRAZY)
    if (m.hot && Math.abs(m.OKO[1] - 5.5 - kam.y) < 8) e = Math.max(e, s * ((m.OKO[0] + 4) / 17 - kam.x) + h);
  return e < -1e8 ? dx : s * Math.min(Math.abs(dx), Math.max(0.002, e * 0.22));
}
function brzda(y0, dy) {
  const h = TGY * 79 * (1 / PRESAH[1] - 1) * 0.92,
    s = dy < 0 ? -1 : 1;
  let e = -1e9;
  for (const m of OBRAZY)
    if (m.hot && Math.abs(m.OKO[0] + 4 - kam.x * 17) < 4) e = Math.max(e, s * (m.OKO[1] - 5.5 - y0) + h);
  return e < -1e8 ? dy : s * Math.min(Math.abs(dy), Math.max(0.02, e * 0.22));
}
// kolik dílů za snímek: stíhá-li se obnovovací frekvence, přidá se, jinak se ubere. Kvalita se nemění, jen četnost
function kusy(dt) {
  if (!pohyb || !dt) return;
  const c = FPS ? 1 / FPS : hz / 1000;
  if (dt > c * 1.5) kusS++;
  if (++kusD < 24) return;
  if (kusS > 2) KUSU = KUSU > 1 ? KUSU - 1 : 0.5;
  else if (!kusS) KUSU = KUSU < 1 ? 1 : Math.min(c > 0.012 ? 4 : 1, KUSU + 1);
  kusD = kusS = 0;
}
// váhy obrazů: nejbližší nad a pod kamerou, plynule
function vahy(dt) {
  const H_ = OBRAZY.filter((m) => m.hot),
    E = ZOBR && tady(ZOBR) ? ZOBR : H_.find(tady);
  let A = null,
    B = null;
  if (!E) {
    const bl = H_.filter((m) => Math.abs(m.OKO[0] - OKO[0]) < 3),
      V = bl.length ? bl : H_;
    for (const m of V) {
      const d = m.OKO[1] - OKO[1];
      if (d <= 0 && (!A || d > A.OKO[1] - OKO[1])) A = m;
      if (d > 0 && (!B || d < B.OKO[1] - OKO[1])) B = m;
    }
  }
  const k = 1 - Math.exp(-dt * (E ? 16 : 22)),
    c = A && B ? (OKO[1] - A.OKO[1]) / (B.OKO[1] - A.OKO[1]) : A ? 0 : 1;
  for (const m of OBRAZY) {
    const t = m == E ? 1 : E ? 0 : m == A ? 1 - c : m == B ? c : 0;
    m.w8 = m.hot ? m.w8 + (t - m.w8) * k : 0;
    if (E && m.w8 < 0.012) m.w8 = 0;
  }
  if (E && !OBRAZY.some((m) => m != E && m.w8)) E.w8 = 1;
  return E;
}
