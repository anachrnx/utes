// ---------- výběr pod prstem: co je zrovna pod dotykem na obrazovce
// Vrátí { druh, objekt, x, y } pro živočicha, korál, sasanku nebo drobného tvora, jinak null.
// x a y jsou souřadnice nalezeného místa na obrazovce v CSS bodech. Počítá se jen při zavolání, ne každý snímek.
const PRST = 22; // jak velký kus obrazovky prst zakryje (CSS body)
function najdiPodPrstem(px, py) {
  const m = VP;
  let nej = null,
    nejDruh = '',
    nejH = Infinity,
    nejX = 0,
    nejY = 0;
  // promítne světový bod na obrazovku pomocí stejného mapování jako naObr(): [x, y, hloubka, měřítko]
  const proj = (p) => {
    const q = naObr(p);
    if (!q) return null;
    return [q[0], q[1], m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], q[2]];
  };
  const vObraze = (x, y) => x >= 0 && x <= PL.vw && y >= 0 && y <= PL.vh;
  const usecka = (x1, y1, x2, y2) => {
    const dx = x2 - x1,
      dy = y2 - y1,
      l = dx * dx + dy * dy;
    let t = l ? ((px - x1) * dx + (py - y1) * dy) / l : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
  };
  const vezmi = (druh, objekt, q) => {
    if (q[2] >= nejH) return;
    nejH = q[2];
    nej = objekt;
    nejDruh = druh;
    nejX = q[0];
    nejY = q[1];
  };
  // místo s kruhovým dosahem: korály, sasanka, drobní tvorové, medúzy
  const zkus = (druh, objekt, p, polomer, kryt) => {
    const q = proj(p);
    if (!q || !vObraze(q[0], q[1])) return;
    const r = Math.max(PRST, polomer * q[3]),
      dx = q[0] - px,
      dy = q[1] - py;
    if (dx * dx + dy * dy > r * r) return;
    if (kryt && zakryte(p)) return;
    vezmi(druh, objekt, q);
  };
  // ryba je delší než široká: kolem středu se měří oválem podle směru těla, k němu se připočte prst
  const zkusRybu = (druh, objekt, F, kryt) => {
    const p = F.p,
      q = proj(p);
    if (!q || !vObraze(q[0], q[1])) return;
    const f = F.f,
      l = F.dl * 1.05,
      h = F.dl * 0.56;
    let up = null;
    if (F.MF && F.d) {
      const k = F.d.vel * F.k;
      if (k > 0 && (F.MF[4] || F.MF[5] || F.MF[6]))
        up = [F.MF[4] / k, F.MF[5] / k, F.MF[6] / k];
    }
    if (!up) up = norm(cross(norm(cross(f, [0, 1, 0])), f));
    const a = proj([p[0] + f[0] * l, p[1] + f[1] * l, p[2] + f[2] * l]),
      b = proj([p[0] - f[0] * l, p[1] - f[1] * l, p[2] - f[2] * l]),
      c = proj([p[0] + up[0] * h, p[1] + up[1] * h, p[2] + up[2] * h]),
      d = proj([p[0] - up[0] * h, p[1] - up[1] * h, p[2] - up[2] * h]);
    let trefa = false;
    if (a && b && c && d) {
      const ax = [(a[0] - b[0]) / 2, (a[1] - b[1]) / 2],
        ay = [(c[0] - d[0]) / 2, (c[1] - d[1]) / 2],
        la = Math.hypot(ax[0], ax[1]),
        lb = Math.hypot(ay[0], ay[1]);
      if (la > 1e-3 && lb > 1e-3) {
        const ra = 1 + PRST / la,
          rb = 1 + PRST / lb;
        (ax[0] *= ra), (ax[1] *= ra), (ay[0] *= rb), (ay[1] *= rb);
        const det = ax[0] * ay[1] - ax[1] * ay[0],
          cx = (a[0] + b[0]) / 2,
          cy = (a[1] + b[1]) / 2;
        if (Math.abs(det) > 1e-3) {
          const dx = px - cx,
            dy = py - cy,
            u = (dx * ay[1] - dy * ay[0]) / det,
            v = (ax[0] * dy - ax[1] * dx) / det;
          trefa = u * u + v * v <= 1;
        }
      }
    } else {
      const dx = q[0] - px,
        dy = q[1] - py,
        r = Math.max(PRST, h * q[3]);
      trefa = dx * dx + dy * dy <= r * r;
    }
    if (!trefa) return;
    if (kryt && zakryte(p)) return;
    vezmi(druh, objekt, q);
  };
  // ryby včetně těch v hejnech
  const zobr = zobrazenych();
  for (let i = 0; i < RYBY.length; i++) {
    const F = RYBY[i];
    if (F.mimo || (F.d && F.d.kuze === false) || (!F.host && i >= zobr)) continue;
    zkusRybu('zvire', F, F, true);
  }
  for (const h of HEJNA) {
    const n = Math.round(h.F.length * NAS.ryby);
    for (let i = 0; i < n; i++) {
      const F = h.F[i];
      if (F.mimo || (F.d && F.d.kuze === false) || Math.abs(F.p[1] - OKO[1]) >= 34) continue;
      zkusRybu('zvire', F, F, true);
    }
  }
  // muréna: měří se k její páteři viditelné části
  if (MUR && EKO.n.mur > 0.3 && !MUR.skryta && MUR.st && Math.abs(MUR.st[1] - OKO[1]) < 32 + MUR.rr) {
    const q = proj(MUR.st);
    if (q && vObraze(q[0], q[1]) && (MUR.stav == 'dira' || !zakryte(MUR.st))) {
      const r = Math.max(PRST, 2 * q[3]),
        krok = MUL / (MUB - 1),
        n = Math.min(MUB, Math.max(1, Math.ceil((MUR.venku - MUR.zas) / krok) + 1));
      let pos = null,
        d = Infinity;
      for (let i = 0; i < n; i++) {
        const t = proj([MUR.B[i * 4], MUR.B[i * 4 + 1], MUR.B[i * 4 + 2]]);
        if (!t) continue;
        d = Math.min(d, pos ? usecka(pos[0], pos[1], t[0], t[1]) : Math.hypot(t[0] - px, t[1] - py));
        pos = t;
      }
      if (d <= r) vezmi('zvire', MUR, q);
    }
  }
  // vzácní hosté a medúzy
  if (HOST && HOST.kdo && HOST.p) zkus('zvire', HOST, HOST.p, HOST.rr * 0.85, false);
  for (const h of SMECKY) {
    if (!medVidet(h)) continue;
    for (const med of h.M) if (med.al > 0.02) zkus('zvire', med, med.p, med.k * 1.3, false);
  }
  // korály a sasanka
  for (const c of KOR) {
    if (!c.v || c.hl || c.jm == 'sasanka') continue;
    const k = c.r * c.v;
    zkus(
      'koral',
      c,
      [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4],
      k * 0.85,
      false,
    );
  }
  const sf = sasPriprav();
  if (sf) zkus('sasanka', SAS, sf.p, sf.rr * 0.8, false);
  // ježci, plži, krevety, červi, lilijice a trnová koruna
  for (const g of CERVI) {
    if (!g.je || Math.abs(g.p[1] - OKO[1]) >= 24 + g.rr) continue;
    for (const w of g.w) zkus('drobek', w, w.p, 1.6 * w.k, true);
  }
  for (const J of JEZCI)
    if (DNU >= J.den) {
      const q = naCeste(J.C, J.u),
        p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
      if (Math.abs(p[1] - OKO[1]) < 30) zkus('drobek', J, p, J.k * 5.9, true);
    }
  for (const P of PLZI)
    if (DNU >= P.den && Math.abs(P.p[1] - OKO[1]) < 26) zkus('drobek', P, P.p, 1.7 * P.k + 0.3, true);
  if (DNU >= 15)
    for (const K of KREV)
      if (Math.abs(K.a.p[1] - OKO[1]) < 28)
        zkus('drobek', K, K.a.p.map((v, i) => v + K.a.n[i] * 0.5), 4.4 * K.k, true);
  for (const l of LILIE)
    if (l && DNU >= l.den && Math.abs(l.a.p[1] - OKO[1]) < 28)
      zkus('drobek', l, [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k], 3.6 * l.k, true);
  if (NEPO && NEPO.typ == 'hvezda' && NEPO.st != 'pryc' && NEPO.M && Math.abs(NEPO.p[1] - OKO[1]) < 44)
    zkus('drobek', NEPO, NEPO.p, NEPO.rr, true);
  return nej ? { druh: nejDruh, objekt: nej, x: nejX, y: nejY } : null;
}
