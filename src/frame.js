const JEDN = new Map([
  [STENA, 1.6],
  [DALKA, 4],
  [KORAL, 0.28],
  ...UTES.map((u) => [u, 0.75]),
  ...Object.values(TV).map((t) => [t, 0.28]),
]);
for (const [s, k] of JEDN) zjednodus(s, k);
// skutečný tvar útesu z místa kamery, jen hloubka
function tvar() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
  gl.viewport(0, 0, W, Hh);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  VYR = [-1, 1, -1, 1];
  jed(pStin);
  un({ uVP: VP, uM: JED });
  const k = (s) => {
    const j = s.jd;
    un({ uMer: j.mer });
    kresli(j);
  };
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  for (const u of UTES) if (videt(u.y0, u.y1, -15, 45)) k(u);
  k(STENA);
  k(DALKA);
  gl.disable(gl.CULL_FACE);
  for (const c of KOR) {
    if (
      c.jm == 'sasanka' ||
      !c.v ||
      !videt(
        c.p[1] - c.r * 1.9 - 4,
        c.p[1] + c.r * 1.9 + 4,
        c.p[2],
        c.r * 1.9,
        c.p[0] - c.r * 1.9 - 3,
        c.p[0] + c.r * 1.9 + 3,
      )
    )
      continue;
    un({ uM: c.M });
    k(c.jm == 'koral' ? KORAL : TV[c.jm]);
  }
  gl.disable(gl.DEPTH_TEST);
}
function zmerPlatno() {
  zmerOkno();
  const w = Math.round(PL.w * devicePixelRatio * MERIT),
    h = Math.round(PL.h * devicePixelRatio * MERIT);
  if (cv.width != w || cv.height != h) {
    cv.width = w;
    cv.height = h;
  }
}
function snimek(dt = 0) {
  zmerPlatno();
  predem();
  while (KUZE.length) KUZE.shift()();
  if (SNIM > 2 && KUZE_POZDEJI.length) KUZE_POZDEJI.shift()();
  const nove = platna();
  kamera();
  if (nove) {
    ZOBR = PROL = null;
    prace = null;
    zadej(Ld, 0);
    pracuj(true);
    L = { ...Ld };
    Lt = 1;
  }
  if (Lt < 1) {
    const k = Lt * Lt * (3 - 2 * Lt);
    for (const q in Ld) if (q != 'jm') L[q] = lerp(Lz[q], Ld[q], k);
    L.S = norm(L.S);
  }
  if (pohyb) {
    dtP += (Math.min(0.05, dt || 0.008) - dtP) * 0.1;
    kusy(dt);
    pracujPohyb();
  } else {
    predchystej();
    pracuj(false);
  }
  if (PROL) {
    PROL.t += (dt / PROL.dur) * (prace && !prace.po ? 6 : 1);
    if (PROL.t >= 1) {
      for (const m of OBRAZY) m.w8 = m == ZOBR ? 1 : 0;
      PROL = null;
    }
  }
  const E = PROL ? PROL.b : vahy(dt),
    ST_ = PROL ? null : [...OBRAZY].sort((a, c) => c.w8 - a.w8),
    DVA = PROL || !E || ST_[1].w8 > 0;
  let Z = E || ST_[0];
  if (!E) {
    tvar();
    ZOBR = Z;
  }
  const HL_ = E ? { d: E.d, VP: E.VP, IVP: E.IVP, pres: E.pres } : { d: R.pd, VP, IVP, pres: [1, 1] };
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, F_KAU);
  gl.viewport(0, 0, KN, KN);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  jed(pKau);
  un({ uT: TK });
  gl.uniform4fv(pKau.U.uV.l, VLNY);
  kresli(kau);
  gl.disable(gl.BLEND);
  gl.bindTexture(gl.TEXTURE_2D, T_KAU);
  gl.generateMipmap(gl.TEXTURE_2D);
  if (!pohyb || SNIM & 1) stinRyby();
  const s = svet(L);
  MRAK = mrak(T);
  s.uSl = s.uSl.map((v) => v * MRAK);
  s.uZK *= MRAK;
  s.uMr = MRAK;
  gl.disable(gl.DEPTH_TEST);
  post(R.fp1, R.qw, R.qh, pPap, { ...s, uIVP: HL_.IVP, uWz: HL_.pres, uHl: HL_.d });
  for (const m of [1, 2.4]) {
    post(R.fp2, R.qw, R.qh, pRoH, { uX: R.p1, uD: [m / R.qw, 0] });
    post(R.fp1, R.qw, R.qh, pRoH, { uX: R.p2, uD: [0, m / R.qh] });
  }
  const u = {
    ...s,
    uIVP: HL_.IVP,
    uWz: HL_.pres,
    uHl: HL_.d,
    uSi: 1 + 1.1 * (window.UTES_PROUD || 0),
    uPa: R.p1,
    uDes: Math.min(1, POC.dest / 3),
    uVit: Math.min(1, POC.vitr / 50),
  };
  if (DVA) {
    let a, b, q;
    if (PROL) {
      a = PROL.a;
      b = PROL.b;
      const k = PROL.t;
      q = k * k * (3 - 2 * k);
    } else {
      b = ST_[0];
      a = ST_[1].w8 > 0 ? ST_[1] : b;
      if (E) {
        b = E;
        a = ST_.find((m) => m != E);
      }
      q = a == b ? 1 : b.w8 / (a.w8 + b.w8);
    }
    post(null, W, Hh, pFin2, {
      ...u,
      uZ0: a.v0,
      uZ1: a.v1,
      uVPa: a.VP,
      uHa: a.d,
      uA: b.S,
      uKA: lerp1(a.kau, b.kau, q),
      uW0: b.v0,
      uW1: b.v1,
      uVPb: b.VP,
      uHb: b.d,
      uMk: b.mk,
      uGa: b.g1,
      uDet: T_DET,
      uPr: q,
    });
  } else if (!X('konec')) post(null, W, Hh, pFin, { ...u, uZ0: Z.v0, uZ1: Z.v1, uMk: Z.mk, uA: Z.S, uKA: Z.kau });
  SNIM++;
  if (window.rybaVrstva && !X('ryba0')) zivotKresli({ ...s, uVPc: HL_.VP, uIVPc: HL_.IVP, uHl: HL_.d, uPa: R.p1 });
  okraj();
}
