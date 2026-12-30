const WITHOUT = (H.get('without') || '').split(','),
  X = (k) => WITHOUT.includes(k);
let T = numParam('t', 0),
  TK = T,
  latest = 0,
  DURATION = 3.2;
const FIXED_TIME = H.has('t');
const depthRatio = () => Math.max(0, Math.min(1, -EYE[1] / 112)),
  world = (l) => ({
    uRs: ECO_VIEW.r,
    uPatches: ECO_VIEW.sp,
    uAge: rockAge(),
    uEye: EYE,
    uS: l.S,
    uSl: l.uSl,
    uUpColor: l.uUpColor,
    uHorizon: l.uHorizon,
    uDown: l.uDown,
    uSig: fogWhole(l.uSig),
    uGlow: l.uGlow,
    uReflect: [
      l.uSl[0] * 0.04 * l.S[1] + l.uUpColor[0] * 0.12,
      l.uSl[1] * 0.03 * l.S[1] + l.uUpColor[1] * 0.1,
      l.uSl[2] * 0.024 * l.S[1] + l.uUpColor[2] * 0.08,
    ],
    uCaustics: l.uCaustics * SETTINGS.glints,
    uZK: l.uZK * SETTINGS.sunRays,
    uVP: VP,
    uIVP: IVP,
    uSB: SM.t,
    uSR: T_SHADOW_FISH,
    uSD: SV.t,
    uMB: MB,
    uMR: MR,
    uMD: MD,
    uHli: ECO_VIEW.hl,
    uShine: (l.night || 0) * 0.62,
    uKT: T_CAUSTICS,
    uT: T,
    uExp: l.uExp * (1 + 0.95 * depthRatio()),
    uSaturation: l.uSaturation,
    uWB: l.uWB,
    uVignette: 0.55,
    uZoomOut: typeof zoomOutFactor == 'function' ? zoomOutFactor() : 0,
  });
// clouds: they dim the sun for a while, the more overcast the more often. They cannot be seen in full overcast or at night
let CLOUD = 1,
  cloudFrom = -99;
const cloud = (t) => {
  const u = t - cloudFrom;
  if (u < 14 && !(L.night > 0.5)) return 1 - 0.62 * Math.min(1, u / 3, (14 - u) / 4);
  const c = WEATHER.clouds || 0,
    x = Math.sin(t * 0.021 + 1) + Math.sin(t * 0.0137 + 4) * 0.8 + Math.sin(t * 0.047) * 0.35,
    h = 1.35 - 1.25 * Math.min(1, c),
    k = Math.max(0, Math.min(1, (x - h) / 0.45));
  return (
    1 -
    0.62 *
      k *
      k *
      (3 - 2 * k) *
      (1 - (L.night || 0)) *
      (1 - Math.max(0, Math.min(1, (c - 0.7) / 0.3))) *
      (H.has('state') ? 0 : 1)
  );
};
let post = (f, w, h, p, u) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.viewport(0, 0, w, h);
  identityOf(p);
  un(u);
  patchArea();
};
// draws a tile of the reef (dx,dy) into the working canvas and stores it to place m in memory
let ALGAE_HALF = -1; // which half of the algae is drawn, -1 = all
function segmentPart(m, dx, dy, l, ratio, tl, fa = 0, scar = SCARS) {
  const s = world(l);
  s.night = l.night;
  s.uDt = 1;
  s.uHr = 0;
  s.uSh = 0;
  VIEW_RECT = [-1 + (2 * dx) / m.w, -1 + (2 * (dx + R.tw)) / m.w, -1 + (2 * dy) / m.h, -1 + (2 * (dy + R.th)) / m.h];
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms.f);
  gl.viewport(-dx, -dy, m.w, m.h);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.BLEND);
  if (fa < 2 || fa == 4) {
    if (!CAST.nc) gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    if (!X('coral')) corals(s, scar);
  }
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  if (fa != 4 && fa != 5 && fa != 7) {
    identityOf(pRock);
    un({ ...s, uDet: T_DET, uTint: T_BAR, uM: IDENTITY, uWhere: 0 });
    if (fa != 2 && !X('reef'))
      for (const u of REEF_PARTS_MESH)
        if (seesAt(u.y0, u.y1, -15, 45)) {
          un({ uScale: u.scale });
          draw(u, EYE[2] > 85 ? 0 : u.visibleNow);
        }
    if (fa != 1) {
      un({ uWhere: 1, uScale: WALL.scale });
      if (!X('wall')) draw(WALL, EYE[2] > 85 ? 0 : WALL.visibleNow);
      un({ uScale: FAR_WALL.scale });
      if (!X('wall')) draw(FAR_WALL);
    }
  }
  gl.disable(gl.CULL_FACE);
  if (fa == 1 || fa == 2 || fa == 4 || fa == 6) return;
  identityOf(pAlgae);
  un({ ...s, uTl: tl });
  if (!X('algae'))
    for (const r of ALGAE_PATCHES)
      if (r.n && seesAt(r.y0, r.y1, -5, 35)) {
        gl.bindVertexArray(r.va);
        if (ALGAE_HALF < 0 || ALGAE_PATCHES.indexOf(r) % 2 == ALGAE_HALF)
          gl.drawElementsInstanced(
            gl.TRIANGLES,
            r.m,
            gl.UNSIGNED_SHORT,
            0,
            Math.round(r.n * ratio * Math.min(1, 0.55 + 1.4 * ECO_VIEW.r[ALGAE_PATCHES.indexOf(r)])),
          );
      }
  if (fa == 5) return;
  gl.depthMask(false);
  identityOf(pPositions);
  un(s);
  patchArea();
  gl.depthMask(true);
  gl.disable(gl.DEPTH_TEST);
  const w = Math.min(R.tw, m.w - dx),
    h = Math.min(R.th, m.h - dy),
    H0 = { fs: R.vf };
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, R.ms.f);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, H0.fs);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
  gl.blitFramebuffer(0, 0, R.tw, R.th, 0, 0, R.tw, R.th, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
  gl.readBuffer(gl.COLOR_ATTACHMENT1);
  gl.drawBuffers([gl.NONE, gl.COLOR_ATTACHMENT1]);
  gl.blitFramebuffer(0, 0, R.tw, R.th, 0, 0, R.tw, R.th, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.readBuffer(gl.COLOR_ATTACHMENT0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, H0.fs);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, m.fs);
    const bl = (a, c, x) => {
      gl.readBuffer(gl.COLOR_ATTACHMENT0 + a);
      gl.drawBuffers(c);
      gl.blitFramebuffer(0, 0, w, h, dx, dy, dx + w, dy + h, x, gl.NEAREST);
    };
    bl(0, [gl.COLOR_ATTACHMENT0, gl.NONE], gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    bl(1, [gl.NONE, gl.COLOR_ATTACHMENT1], gl.COLOR_BUFFER_BIT);
    gl.readBuffer(gl.COLOR_ATTACHMENT0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }
}
let SHARP_RANGE = 77;
function finish(m, l, cast = 0) {
  // the free camera focuses by the distance of the target, when zoomed far out the whole reef is sharp
  const os = {
    uDepth: m.d,
    uNF: [NEAR, FAR],
    ...(SHARP_RANGE && SHARP_RANGE != 77 && EYE[2] <= 85 ? { uOs: SHARP_RANGE, uBlink: 1 } : sharpnessWhole()),
  };
  if (cast < 2) post(m.fh1, m.a, m.b, pShrink, { uX: m.s0, uY: m.s1, ...os });
  if (!cast || cast == 2)
    post(m.fh2, m.a, m.b, pBlur, {
      uX: m.h1a,
      uY: m.h1b,
      uPx: [1 / m.a, 1 / m.b],
      uRow: m.b * OVERLAP[1] * 0.017 * SETTINGS.sharpness,
    });
  if (cast == 1 || cast == 2) return;
  post(m.fg1, m.c, m.e, pShrink2, { uX: m.h1a, uY: m.h1b });
  for (const k of [1.6, 4]) {
    post(m.fg2, m.c, m.e, pSmear, { uX: m.g1, uD: [k / m.c, 0] });
    post(m.fg1, m.c, m.e, pSmear, { uX: m.g2, uD: [0, k / m.e] });
  }
  post(m.fz, m.w, m.h, pMerge, { uX: m.s0, uY: m.s1, uBa: m.h2a, uBb: m.h2b, uZa: m.g1, ...os });
  post(m.fm, m.w >> 2, m.h >> 2, pMask, { uY: m.h1b, uD: [3.2 / m.w, 3.2 / m.h] });
  m.S = [...l.S];
  m.caustics = l.uCaustics;
  m.VP = VP;
  m.IVP = IVP;
  m.EYE = EYE;
  m.through = OVERSCAN;
  m.hot = true;
}
const pShrink2 = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D uX,uY;
void main(){
  vec2 e=1./vec2(textureSize(uX,0));
  vec3 a=vec3(0.);
  for(int i=0;i<4;i++){
    vec2 u=q+(vec2(i&1,i>>1)*2.-1.)*e;
    a+=texture(uX,u).rgb+texture(uY,u).rgb;
  }
  o=vec4(a*.25,1.);
}`,
  'glow',
);
