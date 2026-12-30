// the real shape of the reef from the place of the camera, only depth. They have to be the same meshes the pictures are made from: thin branches would merge on simplified ones.
// When the camera stands still and nothing has grown, the last one stays valid
let shapeK = '';
function resizeAll() {
  const kl = VP.join() + W + 'x' + Hh + CORALS.map((c) => c.v) + SCARS;
  if (kl == shapeK) return;
  const v0 = gl.omitted || 0;
  shapeK = kl;
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
  gl.viewport(0, 0, W, Hh);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  VIEW_RECT = [-1, 1, -1, 1];
  identityOf(pShape);
  un({ uVP: VP, uM: IDENTITY, uSh: 0, ...breaks(CORALS[0], []) });
  const k = (s) => {
    un({ uScale: s.scale });
    draw(s, EYE[2] > 85 ? 0 : s.visibleNow);
  };
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  for (const u of REEF_PARTS_MESH) if (seesAt(u.y0, u.y1, -15, 45)) k(u);
  k(WALL);
  k(FAR_WALL);
  gl.disable(gl.CULL_FACE);
  for (const c of CORALS) {
    if (
      c.kind == 'anemone' ||
      !c.v ||
      !seesAt(
        c.p[1] - c.r * 1.9 - 4,
        c.p[1] + c.r * 1.9 + 4,
        c.p[2],
        c.r * 1.9,
        c.p[0] - c.r * 1.9 - 3,
        c.p[0] + c.r * 1.9 + 3,
      )
    )
      continue;
    un({ uM: c.M, ...breaks(c, SCARS) });
    k(c.kind == 'coral' ? CORAL : TV[c.kind]);
  }
  gl.disable(gl.DEPTH_TEST);
  if ((gl.omitted || 0) != v0) shapeK = '';
}
function measureCanvas() {
  measureWindow();
  const w = Math.round(PL.w * devicePixelRatio * RES_SCALE),
    h = Math.round(PL.h * devicePixelRatio * RES_SCALE);
  if (cv.width != w || cv.height != h) {
    cv.width = w;
    cv.height = h;
  }
}
function renderFrame(dt = 0) {
  measureCanvas();
  ahead();
  for (let n = SKINS.length; n--;) {
    const f = SKINS.shift();
    if (f() === false) SKINS.push(f);
  }
  if (FRAME_NO > 2 && SKINS_LATER.length) {
    const f = SKINS_LATER.shift();
    if (f() === false) SKINS_LATER.push(f);
  }
  const fresh = resizeTargets();
  camera();
  if (fresh) {
    shapeK = '';
    sinceStart();
    const v0 = gl.omitted || 0;
    while (preparing()) if ((gl.omitted || 0) != v0) break;
    L = { ...Ld };
    Lt = 1;
  }
  if (Lt < 1) {
    const k = Lt * Lt * (3 - 2 * Lt);
    for (const q in Ld) if (q != 'kind') L[q] = lerp(Lz[q], Ld[q], k);
    L.S = norm(L.S);
  }
  if (motionActive) workInMotion(dt);
  else doWork();
  if (CROSSFADE) {
    // when the camera or an even newer look is waiting for the new light, it cross-fades faster
    CROSSFADE.t += (dt / CROSSFADE.dur) * (standing ? Math.max(1, CROSSFADE.dur / 0.3) : wanted ? 6 : 1);
    if (CROSSFADE.t >= 1) {
      ISSUE = CROSSFADE.b;
      NOW_LIGHT = CROSSFADE.l;
      CROSSFADE = null;
    }
  }
  resizeAll();
  const HL_ = { d: R.pd, VP, IVP };
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  // in the saving mode the caustics and the fish shadow take turns whether the camera stands or moves; at the start both have to be there right away
  if (!SAVING.halved || FRAME_NO < 2 || !(FRAME_NO & 1)) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, F_CAUSTICS);
    gl.viewport(0, 0, KN, KN);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    identityOf(pCaustics);
    un({ uT: TK });
    gl.uniform4fv(pCaustics.U.uV.l, WAVES);
    draw(causticsPass);
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, T_CAUSTICS);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  if (SAVING.halved ? FRAME_NO < 2 || FRAME_NO & 1 : !motionActive || FRAME_NO & 1) shadowFish();
  const s = world(L);
  CLOUD = cloud(T);
  s.uSl = s.uSl.map((v) => v * CLOUD);
  s.uZK *= CLOUD;
  s.uMr = CLOUD;
  gl.disable(gl.DEPTH_TEST);
  post(R.fp1, R.qw, R.qh, pRays, {
    ...s,
    uIVP: HL_.IVP,
    uDepth: HL_.d,
    uHrl: ss(ABOVE_SURFACE_Y - 30, ABOVE_SURFACE_Y - 8, EYE[1]),
  });
  for (const m of [1, 2.4]) {
    post(R.fp2, R.qw, R.qh, pRoH, { uX: R.p1, uD: [m / R.qw, 0] });
    post(R.fp1, R.qw, R.qh, pRoH, { uX: R.p2, uD: [0, m / R.qh] });
  }
  const u = {
    ...s,
    uIVP: HL_.IVP,
    uDepth: HL_.d,
    uSi: 1 + 1.1 * (window.REEF_CURRENT || 0),
    uPa: R.p1,
    uRain: Math.min(1, WEATHER.rain / 3),
    uWind: Math.min(1, WEATHER.wind / 50),
  };
  const above = aboveStep(dt);
  if (!X('end'))
    layers().forEach(({ a, b, q, al, za = 0 }, i) => {
      if (i) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      post(null, W, Hh, above ? pAbove : pFinal, {
        ...u,
        ...(above || {}),
        uZ0: a.v0,
        uZ1: a.v1,
        uVPa: a.VP,
        uHa: a.d,
        uMk: a.mk,
        uGa: a.g1,
        uOa: a.EYE,
        uW0: b.v0,
        uW1: b.v1,
        uVPb: b.VP,
        uHb: b.d,
        uMl: b.mk,
        uGb: b.g1,
        uOb: b.EYE,
        uA: a.S,
        uKA: a.caustics,
        uDet: T_DET,
        uPr: q,
        uAl: al,
        uZa: za,
      });
      gl.disable(gl.BLEND);
    });
  if (!X('end') && typeof lensDraw == 'function') lensDraw();
  FRAME_NO++;
  if (window.fishLayer && !X('fish0') && !aboveHideLife())
    lifeDraw({ ...s, uVPc: HL_.VP, uIVPc: HL_.IVP, uDepth: HL_.d, uPa: R.p1 });
  aboveTransitionDraw(s);
  margin();
}
