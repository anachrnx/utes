// ---------- canvases
const SB = 1536,
  SHADOW_H = 3584,
  SD = 1024,
  shadowMap = (a, b) => {
    const t = tex(a, b, gl.DEPTH_COMPONENT24, 0, 0, { shadowAt: 1 });
    return { t, f: fbo(null, t) };
  };
let SM = shadowMap(SB, SHADOW_H),
  SM2 = shadowMap(SB, SHADOW_H),
  SV = shadowMap(SD, SD),
  SV2 = shadowMap(SD, SD);
const SR = 1024,
  T_SHADOW_FISH = tex(SR, SR, gl.DEPTH_COMPONENT24, 0, 0, { shadowAt: 1 }),
  F_SHADOW_FISH = fbo(null, T_SHADOW_FISH);
for (const f of [SM.f, SM2.f, SV.f, SV2.f, F_SHADOW_FISH]) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
}
let W = 0,
  Hh = 0,
  R = {},
  RY = {};
const T_NONE = tex(1, 1, gl.RGBA8);
const disposeOf = (o) => {
  for (const k in o) {
    const x = o[k];
    if (x === T_NONE) continue;
    x instanceof (gl.GpuTexture || WebGLTexture)
      ? gl.deleteTexture(x)
      : x instanceof (gl.GpuFramebuffer || WebGLFramebuffer)
        ? gl.deleteFramebuffer(x)
        : x instanceof WebGLRenderbuffer
          ? gl.deleteRenderbuffer(x)
          : x && x.z0 && disposeOf(x);
  }
};
const ok = (n) => {
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE) console.error('canvas', n);
};
const fbo2 = (a, b, d) => {
  const f = fbo(a, d);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  ok('double');
  return f;
};
const msaa = (w, h, F, N = 4) => {
  const f = gl.createFramebuffer(),
    r = [];
  F.forEach((i, k) => {
    const x = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, x);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, N, i, w, h);
    r.push(x);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(
      gl.FRAMEBUFFER,
      i == gl.DEPTH_COMPONENT24 ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0 + k,
      gl.RENDERBUFFER,
      x,
    );
  });
  if (F.length > 2) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  ok('msaa');
  return { f, r };
};
// one stored look of the reef: s0/s1/d sharp, z0/z1 after the blur
const storedMemory = (w, h, sp) => {
  const m = { w, h };
  m.s0 = sp.s0;
  m.s1 = sp.s1;
  m.d = tex(w, h, gl.DEPTH_COMPONENT24, 0, 0, { near: 1 });
  m.fs = fbo2(m.s0, m.s1, m.d);
  m.z0 = tex(w, h, gl.R11F_G11F_B10F);
  m.z1 = tex(w, h, gl.RGBA16F);
  m.fz = fbo2(m.z0, m.z1);
  const a = w >> 1,
    b = h >> 1;
  m.a = a;
  m.b = b;
  m.c = w >> 3;
  m.e = h >> 3;
  for (const k of ['h1', 'h2']) {
    if (!sp[k + 'a']) {
      sp[k + 'a'] = tex(a, b, gl.RGBA16F);
      sp[k + 'b'] = tex(a, b, gl.RGBA16F);
      sp['f' + k] = fbo2(sp[k + 'a'], sp[k + 'b']);
    }
    for (const j of [k + 'a', k + 'b', 'f' + k]) m[j] = sp[j];
  }
  if (!sp.g2) {
    sp.g2 = tex(m.c, m.e, gl.RGBA16F);
    sp.fg2 = fbo(sp.g2);
  }
  m.g2 = sp.g2;
  m.fg2 = sp.fg2;
  m.g1 = tex(m.c, m.e, gl.RGBA16F);
  m.fg1 = fbo(m.g1);
  m.hot = false;
  m.mk = tex(w >> 2, h >> 2, gl.R8);
  m.fm = fbo(m.mk);
  m.v0 = m.z0;
  m.v1 = m.z1;
  return m;
};
const SETTINGS0 = {
    sunRays: 1,
    glints: 1,
    sharpness: 1,
    particles: 1,
    fishes: 1,
    blood: 0,
    sound: 0,
    music: 0,
    narratorOn: 1,
    fps: '0',
    scale: '0',
    saving: '',
    scene: '',
    mode: 'reef',
  },
  SETTINGS = { ...SETTINGS0 };
let RESOLUTION_FIXED = 0,
  RES_SCALE = numParam('scale', resolutionLevel(0));
let PICTURES = [];
const OVERLAP = [0.9, 0.8]; // the picture of the reef is somewhat larger than the window, mainly at the top and bottom
function resizeTargets() {
  const w = cv.width,
    h = cv.height;
  if (w == W && h == Hh) return false;
  W = w;
  Hh = h;
  disposeOf(R);
  PICTURES.forEach(disposeOf);
  if (R.ms) {
    gl.deleteFramebuffer(R.ms.f);
    R.ms.r.forEach((x) => gl.deleteRenderbuffer(x));
  }
  if (R.mr) {
    gl.deleteFramebuffer(R.mr.f);
    R.mr.r.forEach((x) => gl.deleteRenderbuffer(x));
  }
  R = {};
  const bw = Math.ceil(w / OVERLAP[0] / 2) * 2,
    bh = Math.ceil(h / OVERLAP[1] / 2) * 2,
    tw = (R.tw = bw / 2),
    th = (R.th = bh / 2);
  R.ms = msaa(tw, th, [gl.R11F_G11F_B10F, gl.RGBA16F, gl.DEPTH_COMPONENT24]);
  R.v0 = tex(tw, th, gl.R11F_G11F_B10F);
  R.v1 = tex(tw, th, gl.RGBA16F);
  R.vd = tex(tw, th, gl.DEPTH_COMPONENT24, 0, 0, { near: 1 });
  R.vf = fbo2(R.v0, R.v1, R.vd);
  const sp = { s0: tex(bw, bh, gl.R11F_G11F_B10F), s1: tex(bw, bh, gl.RGBA16F) };
  PICTURES = [0, 1, 2, 3].map(() => storedMemory(bw, bh, sp));
  R.pd = tex(w, h, gl.DEPTH_COMPONENT24, 0, 0, { near: 1 });
  R.pf = fbo(null, R.pd);
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.pf);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  R.qw = Math.round(w / 5);
  R.qh = Math.round(h / 5);
  for (const k of ['p1', 'p2']) {
    R[k] = tex(R.qw, R.qh, gl.RGBA16F);
    R['f' + k] = fbo(R[k]);
  }
  R.rw = Math.min(w, 1700);
  R.rh = Math.min(h, 1700);
  R.mr = msaa(R.rw, R.rh, [gl.RGBA8, gl.DEPTH_COMPONENT24], numParam('edges', devicePixelRatio >= 2 ? 2 : 4));
  R.rt = tex(R.rw, R.rh, gl.RGBA8);
  R.fr = fbo(R.rt);
  return true;
}
