// skutečný tvar útesu z místa kamery, jen hloubka. Musí to být tytéž sítě, ze kterých jsou obrazy: na zjednodušených by se tenké větve slily.
// Když kamera stojí a nic nevyrostlo, platí minulý
let tvarK = '';
function tvar() {
  const kl = VP.join() + W + 'x' + Hh + KOR.map((c) => c.v) + JIZVY;
  if (kl == tvarK) return;
  const v0 = gl.vynechane || 0;
  tvarK = kl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
  gl.viewport(0, 0, W, Hh);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  VYR = [-1, 1, -1, 1];
  jed(pTvar);
  un({ uVP: VP, uM: JED, uSh: 0, ...lomy(KOR[0], []) });
  const k = (s) => {
    un({ uMer: s.mer });
    kresli(s, OKO[2] > 85 ? 0 : s.vid);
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
    un({ uM: c.M, ...lomy(c, JIZVY) });
    k(c.jm == 'koral' ? KORAL : TV[c.jm]);
  }
  gl.disable(gl.DEPTH_TEST);
  if ((gl.vynechane || 0) != v0) tvarK = '';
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
  for (let n = KUZE.length; n--; ) {
    const f = KUZE.shift();
    if (f() === false) KUZE.push(f);
  }
  if (SNIM > 2 && KUZE_POZDEJI.length) {
    const f = KUZE_POZDEJI.shift();
    if (f() === false) KUZE_POZDEJI.push(f);
  }
  const nove = platna();
  kamera();
  if (nove) {
    tvarK = '';
    odZacatku();
    const v0 = gl.vynechane || 0;
    while (pripravuj()) if ((gl.vynechane || 0) != v0) break;
    L = { ...Ld };
    Lt = 1;
  }
  if (Lt < 1) {
    const k = Lt * Lt * (3 - 2 * Lt);
    for (const q in Ld) if (q != 'jm') L[q] = lerp(Lz[q], Ld[q], k);
    L.S = norm(L.S);
  }
  if (pohyb) pracujPohyb(dt);
  else pracuj();
  if (PROL) {
    // když na nové světlo čeká kamera nebo ještě novější podoba, prolne se rychleji
    PROL.t += (dt / PROL.dur) * (stoji ? Math.max(1, PROL.dur / 0.3) : chci ? 6 : 1);
    if (PROL.t >= 1) {
      VYD = PROL.b;
      SVL = PROL.l;
      PROL = null;
    }
  }
  tvar();
  const HL_ = { d: R.pd, VP, IVP };
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  // v úsporném režimu se kaustika a stín ryb střídají, ať kamera stojí nebo jede; na začátku musí být hned obojí
  if (!REZ.napul || SNIM < 2 || !(SNIM & 1)) {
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
  }
  if (REZ.napul ? SNIM < 2 || SNIM & 1 : !pohyb || SNIM & 1) stinRyby();
  const s = svet(L);
  MRAK = mrak(T);
  s.uSl = s.uSl.map((v) => v * MRAK);
  s.uZK *= MRAK;
  s.uMr = MRAK;
  gl.disable(gl.DEPTH_TEST);
  post(R.fp1, R.qw, R.qh, pPap, {
    ...s,
    uIVP: HL_.IVP,
    uHl: HL_.d,
    uHrl: ss(NAD_HY - 30, NAD_HY - 8, OKO[1]),
  });
  for (const m of [1, 2.4]) {
    post(R.fp2, R.qw, R.qh, pRoH, { uX: R.p1, uD: [m / R.qw, 0] });
    post(R.fp1, R.qw, R.qh, pRoH, { uX: R.p2, uD: [0, m / R.qh] });
  }
  const u = {
    ...s,
    uIVP: HL_.IVP,
    uHl: HL_.d,
    uSi: 1 + 1.1 * (window.UTES_PROUD || 0),
    uPa: R.p1,
    uDes: Math.min(1, POC.dest / 3),
    uVit: Math.min(1, POC.vitr / 50),
  };
  const nad = nadKrok(dt);
  if (!X('konec'))
    vrstvy().forEach(({ a, b, q, al, za = 0 }, i) => {
      if (i) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      post(null, W, Hh, nad ? pNad : pFin, {
        ...u,
        ...(nad || {}),
        uZ0: a.v0,
        uZ1: a.v1,
        uVPa: a.VP,
        uHa: a.d,
        uMk: a.mk,
        uGa: a.g1,
        uOa: a.OKO,
        uW0: b.v0,
        uW1: b.v1,
        uVPb: b.VP,
        uHb: b.d,
        uMl: b.mk,
        uGb: b.g1,
        uOb: b.OKO,
        uA: a.S,
        uKA: a.kau,
        uDet: T_DET,
        uPr: q,
        uAl: al,
        uZa: za,
      });
      gl.disable(gl.BLEND);
    });
  if (!X('konec') && typeof cockyKresli == 'function') cockyKresli();
  SNIM++;
  if (window.rybaVrstva && !X('ryba0') && !nadSkryjZivot())
    zivotKresli({ ...s, uVPc: HL_.VP, uIVPc: HL_.IVP, uHl: HL_.d, uPa: R.p1 });
  nadPrechodKresli(s);
  okraj();
}
