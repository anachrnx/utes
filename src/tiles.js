const BEZ = (H.get('bez') || '').split(','),
  X = (k) => BEZ.includes(k);
let T = cis('t', 0),
  TK = T,
  posl = 0,
  DUR = 3.2;
const PEV = H.has('t');
const hlo = () => Math.max(0, Math.min(1, -OKO[1] / 112)),
  svet = (l) => ({
    uRs: EKV.r,
    uPas: EKV.sp,
    uVek: vekSkaly(),
    uOko: OKO,
    uS: l.S,
    uSl: l.uSl,
    uNah: l.uNah,
    uHor: l.uHor,
    uDol: l.uDol,
    uSig: mlhaCely(l.uSig),
    uZar: l.uZar,
    uOdr: [
      l.uSl[0] * 0.04 * l.S[1] + l.uNah[0] * 0.12,
      l.uSl[1] * 0.03 * l.S[1] + l.uNah[1] * 0.1,
      l.uSl[2] * 0.024 * l.S[1] + l.uNah[2] * 0.08,
    ],
    uKau: l.uKau * NAS.odlesky,
    uZK: l.uZK * NAS.paprsky,
    uVP: VP,
    uIVP: IVP,
    uSB: SM.t,
    uSR: T_SR,
    uSD: SV.t,
    uMB: MB,
    uMR: MR,
    uMD: MD,
    uHli: EKV.hl,
    uSvi: (l.noc || 0) * 0.62,
    uKT: T_KAU,
    uT: T,
    uExp: l.uExp * (1 + 0.95 * hlo()),
    uSat: l.uSat,
    uWB: l.uWB,
    uVin: 0.55,
    uOddal: typeof oddalFaktor == 'function' ? oddalFaktor() : 0,
  });
// mraky: na chvíli ztlumí slunce, čím víc je zataženo, tím častěji. V úplném zataženu ani v noci nejsou vidět
let MRAK = 1,
  mrakOd = -99;
const mrak = (t) => {
  const u = t - mrakOd;
  if (u < 14 && !(L.noc > 0.5)) return 1 - 0.62 * Math.min(1, u / 3, (14 - u) / 4);
  const c = POC.mraky || 0,
    x = Math.sin(t * 0.021 + 1) + Math.sin(t * 0.0137 + 4) * 0.8 + Math.sin(t * 0.047) * 0.35,
    h = 1.35 - 1.25 * Math.min(1, c),
    k = Math.max(0, Math.min(1, (x - h) / 0.45));
  return (
    1 -
    0.62 *
      k *
      k *
      (3 - 2 * k) *
      (1 - (L.noc || 0)) *
      (1 - Math.max(0, Math.min(1, (c - 0.7) / 0.3))) *
      (H.has('stav') ? 0 : 1)
  );
};
let post = (f, w, h, p, u) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.viewport(0, 0, w, h);
  jed(p);
  un(u);
  plocha();
};
// nakreslí výřez útesu (dx,dy) do pracovního plátna a uloží ho na místo v paměti m
let RPUL = -1; // která polovina řas se kreslí, -1 = všechny
function dilek(m, dx, dy, l, podil, tl, fa = 0, jz = JIZVY) {
  const s = svet(l);
  s.noc = l.noc;
  s.uDt = 1;
  s.uHr = 0;
  s.uSh = 0;
  VYR = [-1 + (2 * dx) / m.w, -1 + (2 * (dx + R.tw)) / m.w, -1 + (2 * dy) / m.h, -1 + (2 * (dy + R.th)) / m.h];
  gl.bindFramebuffer(gl.FRAMEBUFFER, R.ms.f);
  gl.viewport(-dx, -dy, m.w, m.h);
  gl.enable(gl.DEPTH_TEST);
  gl.depthMask(true);
  gl.depthFunc(gl.LEQUAL);
  gl.disable(gl.BLEND);
  if (fa < 2 || fa == 4) {
    if (!CAST.nc) gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    if (!X('koral')) koraly(s, jz);
  }
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  if (fa != 4 && fa != 5 && fa != 7) {
    jed(pSkala);
    un({ ...s, uDet: T_DET, uBar: T_BAR, uM: JED, uKde: 0 });
    if (fa != 2 && !X('utes'))
      for (const u of UTES)
        if (videt(u.y0, u.y1, -15, 45)) {
          un({ uMer: u.mer });
          kresli(u, OKO[2] > 85 ? 0 : u.vid);
        }
    if (fa != 1) {
      un({ uKde: 1, uMer: STENA.mer });
      if (!X('stena')) kresli(STENA, OKO[2] > 85 ? 0 : STENA.vid);
      un({ uMer: DALKA.mer });
      if (!X('stena')) kresli(DALKA);
    }
  }
  gl.disable(gl.CULL_FACE);
  if (fa == 1 || fa == 2 || fa == 4 || fa == 6) return;
  jed(pRasy);
  un({ ...s, uTl: tl });
  if (!X('rasy'))
    for (const r of RASY)
      if (r.n && videt(r.y0, r.y1, -5, 35)) {
        gl.bindVertexArray(r.va);
        if (RPUL < 0 || RASY.indexOf(r) % 2 == RPUL)
          gl.drawElementsInstanced(
            gl.TRIANGLES,
            r.m,
            gl.UNSIGNED_SHORT,
            0,
            Math.round(r.n * podil * Math.min(1, 0.55 + 1.4 * EKV.r[RASY.indexOf(r)])),
          );
      }
  if (fa == 5) return;
  gl.depthMask(false);
  jed(pPoz);
  un(s);
  plocha();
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
let OSTRE = 77;
function dokonci(m, l, cast = 0) {
  // volná kamera ostří podle vzdálenosti cíle, při velkém oddálení je ostrý celý útes
  const os = { uHl: m.d, uNF: [NEAR, FAR], ...(OSTRE && OSTRE != 77 && OKO[2] <= 85 ? { uOs: OSTRE, uBl: 1 } : ostrostCely()) };
  if (cast < 2) post(m.fh1, m.a, m.b, pMen, { uX: m.s0, uY: m.s1, ...os });
  if (!cast || cast == 2)
    post(m.fh2, m.a, m.b, pBok, {
      uX: m.h1a,
      uY: m.h1b,
      uPx: [1 / m.a, 1 / m.b],
      uRad: m.b * PRESAH[1] * 0.017 * NAS.ostrost,
    });
  if (cast == 1 || cast == 2) return;
  post(m.fg1, m.c, m.e, pMen2, { uX: m.h1a, uY: m.h1b });
  for (const k of [1.6, 4]) {
    post(m.fg2, m.c, m.e, pRoz, { uX: m.g1, uD: [k / m.c, 0] });
    post(m.fg1, m.c, m.e, pRoz, { uX: m.g2, uD: [0, k / m.e] });
  }
  post(m.fz, m.w, m.h, pSla, { uX: m.s0, uY: m.s1, uBa: m.h2a, uBb: m.h2b, uZa: m.g1, ...os });
  post(m.fm, m.w >> 2, m.h >> 2, pMas, { uY: m.h1b, uD: [3.2 / m.w, 3.2 / m.h] });
  m.S = [...l.S];
  m.kau = l.uKau;
  m.VP = VP;
  m.IVP = IVP;
  m.OKO = OKO;
  m.pres = PRES;
  m.hot = true;
}
const pMen2 = prog(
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
  'záře',
);
