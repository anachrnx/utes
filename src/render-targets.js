// ---------- plátna
const SB = 1536,
  SBH = 3584,
  SD = 1024,
  mapa = (a, b) => {
    const t = tex(a, b, gl.DEPTH_COMPONENT24, 0, 0, { stin: 1 });
    return { t, f: fbo(null, t) };
  };
let SM = mapa(SB, SBH),
  SM2 = mapa(SB, SBH),
  SV = mapa(SD, SD),
  SV2 = mapa(SD, SD);
const SR = 1024,
  T_SR = tex(SR, SR, gl.DEPTH_COMPONENT24, 0, 0, { stin: 1 }),
  F_SR = fbo(null, T_SR);
for (const f of [SM.f, SM2.f, SV.f, SV2.f, F_SR]) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
}
let W = 0,
  Hh = 0,
  R = {},
  RY = {};
const T_NIC = tex(1, 1, gl.RGBA8);
const zrus = (o) => {
  for (const k in o) {
    const x = o[k];
    if (x === T_NIC) continue;
    x instanceof (gl.Textura || WebGLTexture)
      ? gl.deleteTexture(x)
      : x instanceof (gl.Ramec || WebGLFramebuffer)
        ? gl.deleteFramebuffer(x)
        : x instanceof WebGLRenderbuffer
          ? gl.deleteRenderbuffer(x)
          : x && x.z0 && zrus(x);
  }
};
const ok = (n) => {
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) != gl.FRAMEBUFFER_COMPLETE) console.error('plátno', n);
};
const fbo2 = (a, b, d) => {
  const f = fbo(a, d);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, b, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  ok('dvojité');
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
// jedna uložená podoba útesu: s0/s1/d ostré, z0/z1 po neostrosti
const pamet = (w, h, sp) => {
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
const NAS0 = {
    paprsky: 1,
    odlesky: 1,
    ostrost: 1,
    castice: 1,
    ryby: 1,
    krev: 0,
    zvuk: 0,
    hudba: 0,
    vypravec: 1,
    fps: '0',
    mer: '0',
    uspora: '',
    scena: '',
    rezim: 'utes',
  },
  NAS = { ...NAS0 };
let MERPEV = 0,
  MERIT = cis('mer', stupen(0));
let OBRAZY = [];
const PRESAH = [0.9, 0.8]; // obraz útesu je o kus větší než okno, hlavně nahoře a dole
function platna() {
  const w = cv.width,
    h = cv.height;
  if (w == W && h == Hh) return false;
  W = w;
  Hh = h;
  zrus(R);
  OBRAZY.forEach(zrus);
  if (R.ms) {
    gl.deleteFramebuffer(R.ms.f);
    R.ms.r.forEach((x) => gl.deleteRenderbuffer(x));
  }
  if (R.mr) {
    gl.deleteFramebuffer(R.mr.f);
    R.mr.r.forEach((x) => gl.deleteRenderbuffer(x));
  }
  R = {};
  const bw = Math.ceil(w / PRESAH[0] / 2) * 2,
    bh = Math.ceil(h / PRESAH[1] / 2) * 2,
    tw = (R.tw = bw / 2),
    th = (R.th = bh / 2);
  R.ms = msaa(tw, th, [gl.R11F_G11F_B10F, gl.RGBA16F, gl.DEPTH_COMPONENT24]);
  R.v0 = tex(tw, th, gl.R11F_G11F_B10F);
  R.v1 = tex(tw, th, gl.RGBA16F);
  R.vd = tex(tw, th, gl.DEPTH_COMPONENT24, 0, 0, { near: 1 });
  R.vf = fbo2(R.v0, R.v1, R.vd);
  const sp = { s0: tex(bw, bh, gl.R11F_G11F_B10F), s1: tex(bw, bh, gl.RGBA16F) };
  OBRAZY = [0, 1, 2, 3].map(() => pamet(bw, bh, sp));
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
  R.mr = msaa(R.rw, R.rh, [gl.RGBA8, gl.DEPTH_COMPONENT24], cis('hrany', devicePixelRatio >= 2 ? 2 : 4));
  R.rt = tex(R.rw, R.rh, gl.RGBA8);
  R.fr = fbo(R.rt);
  return true;
}
