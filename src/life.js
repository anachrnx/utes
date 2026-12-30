// ---------- život útesu: chování ryb, gesta, krmení, růst a vzácné chvíle
const MZ = (() => {
  const u = b64(DATA.mriz),
    a = new Int8Array(u.buffer),
    nx = 36,
    ny = 59,
    nz = 30;
  return (x, y, z) => {
    x = Math.max(0, Math.min(nx - 1.01, (x + 72) / 4));
    y = Math.max(0, Math.min(ny - 1.01, (y + 176) / 4));
    z = Math.max(0, Math.min(nz - 1.01, (z + 72) / 4));
    const i = x | 0,
      j = y | 0,
      k = z | 0;
    x -= i;
    y -= j;
    z -= k;
    const g = (p, q, r) => a[((k + r) * ny + j + q) * nx + i + p] / 4;
    const l = (a, b, t) => a + (b - a) * t;
    return l(
      l(l(g(0, 0, 0), g(1, 0, 0), x), l(g(0, 1, 0), g(1, 1, 0), x), y),
      l(l(g(0, 0, 1), g(1, 0, 1), x), l(g(0, 1, 1), g(1, 1, 1), x), y),
      z,
    );
  };
})();
// odstup od skály i korálů
const KOUL = () =>
  KOR.filter((c) => c.v && c.jm != 'sasanka').map((c) =>
    c.hl
      ? [0, 4.5, 0, 9.5]
      : [...c.p.map((v, i) => v + c.u[i] * c.k * c.v * (c.jm == 'vejir' ? 9 : 4)), c.r * c.v * (c.jm == 'talir' || c.jm == 'klobouk' ? 1 : 0.9)],
  );
let KUL = KOUL();
let CIZI = false; // sasanka je překážka pro všechny kromě klaunů, kteří v ní bydlí
const odstup = (x, y, z) => {
  let d = MZ(x, y, z);
  if (CIZI && SAS.v) {
    const e =
      Math.hypot(x - SAS.p[0] - SAS.u[0] * 4, y - SAS.p[1] - SAS.u[1] * 4, z - SAS.p[2] - SAS.u[2] * 4) -
      SAS.r * SAS.v * 1.25;
    if (e < d) d = e;
  }
  for (const k of KUL) {
    // bez odmocniny pozná koule, které blíž než d být nemohou
    const m = d + k[3];
    if (Math.abs(x - k[0]) > m || Math.abs(y - k[1]) > m || Math.abs(z - k[2]) > m) continue;
    const e = Math.hypot(x - k[0], (y - k[1]) * 1.15, z - k[2]) - k[3];
    if (e < d) d = e;
  }
  return d;
};
const grad = (x, y, z) => {
  const e = 1.5;
  return norm([
    odstup(x + e, y, z) - odstup(x - e, y, z),
    odstup(x, y + e, z) - odstup(x, y - e, z),
    odstup(x, y, z + e) - odstup(x, y, z - e),
  ]);
};
let sR = SEMENO0; // src/random.js
const rn = () => (sR = (sR * 16807) % 2147483647) / 2147483647,
  mez = (a, b, x) => Math.max(a, Math.min(b, x));
// ---- uložený stav
const NAHLED = H.has('dni') || H.has('t') || H.has('mereni');
const SLUZBA = location.protocol == 'http:';
let ST = { dny: 0, den: '', prvni: true };
if (!NAHLED) {
  const cti = (s) => {
      try {
        const o = JSON.parse(s || '{}');
        return o && typeof o == 'object' ? o : {};
      } catch (e) {
        return {};
      }
    },
    a = cti(localStorage.getItem('utes')),
    b = window.UTES_STAV || {};
  ST = { ...ST, ...((a.dny || 0) > (b.dny || 0) ? a : { ...a, ...b }) };
} // platí to, co je dál
const denTed = () => {
    const d = TED();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  },
  posliST = () =>
    fetch('/stav', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ST),
      keepalive: true,
    }).catch(() => {}),
  ulozST = () => {
    if (NAHLED || (typeof osaProhlizi == 'function' && osaProhlizi()) || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
    localStorage.setItem('utes', JSON.stringify(ST));
    if (SLUZBA) posliST();
  };
ekoNacti();
if (SLUZBA) {
  if (!NAHLED && ST.dny > ((window.UTES_STAV || {}).dny || 0)) posliST();
  setInterval(() => fetch('/zije').catch(() => {}), 20000);
}
if (!H.has('dni')) {
  DNU = ST.dny - (ST.den == denTed() ? 1 : 0);
  DNU = Math.max(0, DNU);
  ekoRustKoralu();
} // co dnes přibylo, je vidět až při dalším otevření
// skutečný věk uloženého útesu; posuvník Stáří a zrychlený čas mění DNU jen na obrazovce a nesmí se dostat do uložených dat
const denUtesu = () => (NAHLED ? DNU : Math.min(DNU, ST.dny));
// Posune věk útesu na obrazovce dopředu (zrychlený čas, tlačítka Posunout). Korály dorostou, noví obyvatelé připlují.
let vekZbytek = 0;
function utesZestarne(dny) {
  vekZbytek += dny;
  const d = Math.floor(vekZbytek + 1e-9);
  if (d < 1) return;
  vekZbytek -= d;
  const pred = DNU;
  DNU = Math.min(OSA_MAX_DEN, DNU + d);
  if (DNU != pred) osaPribyli(pred, DNU);
}
const UVOD0 = H.has('uvod') || (!NAHLED && ST.prvni);
let UVOD = UVOD0;
// ---- ryby
const HOTOVE = {},
  druhR = (n) => HOTOVE[n] || (HOTOVE[n] = druh(DR[n])),
  SAS = KOR.find((c) => c.jm == 'sasanka');
let rybCislo = 0; // pořadí, v jakém ryby vznikly: se stejným semenem má stejná ryba vždy stejné (#sleduj=)
// Druhy, které na útesu zatím nejsou (vzácní hosté, útes z prvních dnů, film): na WebGPU se jejich roury kůže přeloží
// už při načítání. Jinak by se překládaly až s příchodem ryby a ta by do té doby nebyla vidět.
{
  const ukol = () => {};
  ukol.zaznam = () => {
    const chybi = Object.keys(DR).filter((n) => !HOTOVE[n]);
    if (!chybi.length) return;
    const prof = tex(1, 1, gl.RGBA32F),
      cile = [gl.RGBA8, gl.SRGB8_ALPHA8].map((f) => tex(1, 1, f)),
      ramce = cile.map((t) => fbo(t));
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, 1, 1);
    for (const n of chybi) {
      jed(kuzePrg(DR[n]));
      ramce.forEach((f, c) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        un({ uCo: c, uPr: prof });
        plocha();
      });
    }
    ramce.forEach((f) => gl.deleteFramebuffer(f));
    [prof, ...cile].forEach((t) => gl.deleteTexture(t));
  };
  KUZE_POZDEJI.push(ukol);
}
const nova = (n, o) => {
  const d = druhR(n),
    F = {
      cislo: ++rybCislo,
      n,
      d,
      k: 1,
      p: [0, 0, 0],
      f: [1, 0, 0],
      v: 3,
      fl: rn() * 6,
      cf: rn() * 20,
      ocas: rn() * 6,
      ot: 0,
      MF: new Float32Array(16),
      PLV: [0, 0, 0, 1],
      OH: [0, 0, 0.3, 0],
      cil: null,
      cekej: 0,
      rych: 4.6,
      pasmo: [-40, 26],
      po: potNove(),
      ...o,
    };
  F.dl = 6.6 * d.vel * F.k;
  return F;
};
const RYBY = [],
  HEJNA = [];
// nová rybka v hejnu: dostane své místo kolem vedoucího bodu, dost daleko od ostatních
const hejnuNova = (h, j) => {
  const o = h,
    F = nova(j, { mimo: false, maly: true, hejno: h, k: 0.85 + rn() * 0.3, rych: h.rych });
  const a = rn() * 6.283,
    q = Math.cbrt(rn()),
    y = rn() * 2 - 1,
    s = Math.sqrt(1 - y * y);
  F.of = [Math.cos(a) * s * q * o.R[0], y * q * o.R[1], Math.sin(a) * s * q * o.R[2]];
  for (
    let u = 0;
    u < 30 && h.F.some((G) => Math.hypot(...G.of.map((v, k) => (v - F.of[k]) * (k == 1 ? 1.4 : 1))) < 4.2);
    u++
  ) {
    const a = rn() * 6.283,
      q = Math.cbrt(rn()),
      y = rn() * 2 - 1,
      s = Math.sqrt(1 - y * y);
    F.of = [Math.cos(a) * s * q * o.R[0], y * q * o.R[1], Math.sin(a) * s * q * o.R[2]];
  }
  F.fz = rn() * 6.283;
  F.p = h.c.map((v, k) => v + F.of[k]);
  for (let u = 0; u < 20 && MZ(...F.p) < 3; u++) F.p = F.p.map((v, k) => v + (h.c[k] - v) * 0.2);
  return F;
};
const volno = (c, m) => {
  let b = c,
    bo = -99;
  for (let i = 0; i < 120; i++) {
    const p = i ? [c[0] + (rn() - 0.5) * 50, c[1] + (rn() - 0.5) * 24, c[2] + (rn() - 0.5) * 30] : c,
      o = Math.min(m, odstup(...p)) - vzdal(p, c) * 0.05;
    if (o > bo) {
      bo = o;
      b = p;
    }
  }
  return b;
};
function osazeni() {
  // útes se zaplňuje celých 800 dní (rozsah posuvníku Stáří): zpočátku ryb přibývá rychleji, pak čím dál pomaleji
  const n = DNU,
    kusu = (od, a, b) => Math.round(a + (b - a) * Math.sqrt(mez(0, 1, (n - od) / (800 - od))));
  const pr = (j, o) => RYBY.push(nova(j, o));
  pr('zluty', { pasmo: [-46, 26], p: [-26, 6, 12] });
  if (n >= 3) pr('modry', { pasmo: [-78, 18], rych: 6.2, p: [-34, -20, 6] });
  if (n >= 6) {
    pr('klaun', { doma: 1, rych: 4.4 });
    pr('klaun', { doma: 1, k: 0.8, rych: 4.8 });
  }
  if (n >= 10) pr('klipka', { pasmo: [-100, -8], rych: 3.2, p: [-20, -60, 12] });
  if (n >= 120) pr('zluty', { pasmo: [-70, 10], k: 0.86, p: [-30, -34, 10] });
  if (n >= 200) pr('klipka', { pasmo: [-110, -30], rych: 3.1, k: 0.92, p: [-16, -70, 12] });
  if (n >= 300) pr('modry', { pasmo: [-90, 6], k: 0.85, rych: 6.4, p: [-36, -50, 6] });
  if (n >= 160) pr('klaun', { doma: 1, k: 0.42 + 0.3 * ss(160, 260, n), rych: 5 });
  if (n >= 420) pr('klaun', { doma: 1, k: 0.4 + 0.3 * ss(420, 520, n), rych: 5.2 }); // mláďata pomalu dorůstají
  if (n >= 18 && STAN) pr('cistic', { cist: 1, rych: 5, pasmo: [-40, 10], p: STAN.p.map((v, i) => v + STAN.n[i] * 6) });
  for (const F of RYBY)
    if (F.doma) {
      F.p = [SAS.p[0] + rn() * 4 - 2, SAS.p[1] + 9 + rn() * 3, SAS.p[2] + 4];
    }
  const he = (j, m, o) => {
    o.c = volno(o.c, o.R[1] + 3);
    const h = { j, M: m, c: [...o.c], w: null, t: 0, ...o, F: [] };
    for (let i = 0; i < Math.round(m * 1.35); i++) h.F.push(hejnuNova(h, j == 'anthias' && !i ? 'anthiasM' : j));
    for (const F of h.F) F.por = (F.fz * 7.31) % 1;
    HEJNA.push(h);
  };
  if (n >= 2)
    he('drobna', kusu(2, 8, 22), {
      c: [-30, 14, -14],
      R: [15, 7, 9],
      rych: 6.5,
      pasmo: [-14, 26],
    });
  if (n >= 8)
    he('anthias', kusu(8, 4, 11), {
      c: [-14, -6, 4],
      R: [11, 6, 7],
      rych: 6,
      pasmo: [-46, 8],
      od: 60,
    });
  if (n >= 14)
    he('bleskova', kusu(14, 6, 16), {
      c: [-10, -104, -6],
      R: [17, 8, 10],
      rych: 6,
      pasmo: [-128, -92],
      hlub: true,
    });
  if (dravciHotovo) dravciOsad();
}
const ZRNA = [];
let VOLA = null,
  DOTEK = null; // zrnka potravy, přivolání
const naPlose = (sx, sy, z) => {
  const a = (X, Y, Z) => {
      const m = IVP,
        w = m[3] * X + m[7] * Y + m[11] * Z + m[15];
      return [0, 1, 2].map((i) => (m[i] * X + m[4 + i] * Y + m[8 + i] * Z + m[12 + i]) / w);
    },
    q = a((sx / PL.w) * 2 - 1, 1 - (sy / PL.h) * 2, 0.9),
    d = norm(q.map((v, i) => v - OKO[i])),
    t = (z - OKO[2]) / d[2];
  return OKO.map((v, i) => v + d[i] * t);
};
const predStenou = (sx, sy) => {
  for (let z = 14; z > -44; z -= 2) {
    const p = naPlose(sx, sy, z);
    if (odstup(...p) < 5.5) {
      return naPlose(sx, sy, Math.min(22, z + 4));
    }
    if (z < -6) return naPlose(sx, sy, 4);
  }
  return naPlose(sx, sy, 4);
};
function krm(sx, sy) {
  if (neporTuk(sx, sy)) return;
  const c = predStenou(sx, sy);
  drobLekni(c);
  zvukJev('krm', c);
  ekoUdalost('krmeni', 'clovek', '', c, 0.35);
  for (let i = 0; i < 9; i++)
    ZRNA.push({
      p: [c[0] + (rn() - 0.5) * 13, c[1] + (rn() - 0.5) * 6, c[2] + (rn() - 0.5) * 7],
      t: 0,
      f: rn() * 6.28,
      r: 0.13 + rn() * 0.09,
      v: 2.0 + rn() * 1.3,
    });
  while (ZRNA.length > 70) {
    if (!ZRNA[0].pryc) ekoZbytek();
    ZRNA.shift();
  }
  ekoPece(0.3);
  UVOD = false;
  if (ST.prvni) {
    ST.prvni = false;
    ulozST();
  }
  if (ST.den != denTed()) {
    ST.rd = (ST.rd || 0) + (ST.dny < 4 ? 1 : 0.25 + 0.75 * eS(0.4, 0.68, EKO.k));
    if (ST.rd >= 1 - 1e-6) {
      ST.dny++;
      ST.rd -= 1;
    }
    ST.den = denTed();
    ulozST();
  }
}
let BOUR = 0; // 0 klid, 1 bouřka: ryby jdou níž, ke skále a drží se u sebe
function matice(F) {
  const f = F.f,
    s0 = norm(cross(f, [0, 1, 0])),
    kl = mez(-0.4, 0.4, -F.ot * 0.8) + (F.nak || 0) + (F.kot || 0),
    u0 = cross(s0, f),
    up = [0, 1, 2].map((k) => u0[k] * Math.cos(kl) + s0[k] * Math.sin(kl)),
    sd = cross(f, up),
    k = F.d.vel * F.k;
  F.MF.set([...f.map((v) => v * k), 0, ...up.map((v) => v * k), 0, ...sd.map((v) => v * k), 0, ...F.p, 1]);
  plavani(F);
}
// ---- body: potrava, sníh ve vodě, světélka, tření korálů
const NB = 4200,
  BD = new Float32Array(NB * 8);
let nb = 0;
const B_VA = gl.createVertexArray(),
  B_VB = gl.createBuffer();
gl.bindVertexArray(B_VA);
gl.bindBuffer(gl.ARRAY_BUFFER, B_VB);
gl.bufferData(gl.ARRAY_BUFFER, BD.byteLength, gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
gl.bindVertexArray(null);
const pBod = prog(
  HL +
    `layout(location=0)in vec4 a;
layout(location=1)in vec4 b;
uniform mat4 uVP,uVPc;
uniform vec2 uRoz;
uniform sampler2D uHl;
out vec3 P;
flat out vec4 K;
void main(){
  vec4 p=uVP*vec4(a.xyz,1.);
  gl_Position=p;
  float r=abs(a.w)*uRoz.y/p.w*3.917;
  gl_PointSize=clamp(r,1.6,160.);
  P=a.xyz;
  K=b;
  K.w=a.w<0.?-b.w:b.w;
  K*=1.;
  if(r<1.6)K.w*=r*r/2.56;
  vec4 c=uVPc*vec4(a.xyz,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(c.z>textureLod(uHl,c.xy,0.).r+2e-5)gl_Position=vec4(2.,2.,2.,1.);
}`,
  HL +
    VODA +
    FILM +
    `in vec3 P;
flat in vec4 K;
out vec4 o;
uniform vec2 uRoz;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=length(q);
  if(r>1.)discard;
  vec2 s=gl_FragCoord.xy/uRoz;
  if(K.w<0.){
    float g=exp(-r*r*7.)*.55+exp(-r*r*70.);
    o=vec4(K.rgb*g*-K.w*(1.-r),0.);
    return;
  }
  if(K.w>1.5){ // měkký oblak bez ostrého okraje
    vec2 w=q+.35*sin(q.yx*3.1+P.xy*5.);
    float c=.5+.5*sin(w.x*4.3+P.z*7.+2.*sin(w.y*3.7+P.x*3.)); // cáry
    float g=(exp(-r*r*2.6)-.074)*1.08*(K.w-2.)*(.35+.75*c*c);
    o=vec4(film(mlha(K.rgb*(uSl*.35+okoli(vec3(0.,1.,0.)))*ut(P.y),P),s)*g,g);
    return;
  }
  float z=sqrt(1.-r*r);
  vec3 n=vec3(q.x,-q.y,z);
  vec3 c=K.rgb*(uSl*max(dot(n,uS)*.7+.3,0.)*.55+okoli(n));
  float a=smoothstep(1.,.72,r)*K.w;
  o=vec4(film(mlha(c*ut(P.y),P),s)*a,a);
}`,
  'body',
);
const bodPridej = (p, r, c, a) => {
  if (nb >= NB || (p[1] > 73.5 && OKO[1] > 60)) return;
  BD.set([p[0], p[1], p[2], r, c[0], c[1], c[2], a], nb * 8);
  nb++;
};
const SNIH = Array.from({ length: 460 }, () => [rn(), rn(), rn(), rn()]);
let TRENI = 0;
// tření korálů: jediná noc v roce, ta s nejplnějším měsícem kolem přelomu května a června
const nocTreni = (r) => {
  let b = 0,
    bo = -1;
  for (let i = 0; i < 30; i++) {
    const t = new Date(r, 4, 18 + i, 23, 30),
      f = mesic(t).faze;
    if (f > bo) {
      bo = f;
      b = t;
    }
  }
  return b;
};
const jeTreni = () => {
  if (H.has('treni')) return true;
  const t = TED();
  if (DNU < 10 || t.getMonth() < 4 || t.getMonth() > 5) return false;
  const n = nocTreni(t.getFullYear()),
    h = (t - n) / 36e5;
  return h > -2 && h < 4.5;
}; // 21:30 až 4:00
var UKAZ;
let ukazT = 0,
  prazdno = 0;
function ukazPriprav() {
  if (NAHLED && !H.has('ukaz')) return;
  if (ST.videno === undefined) ST.videno = 0;
  const n = KOR.filter((c) => !c.hl && c.v && c.den <= DNU && c.den > (H.has('ukaz') ? DNU - 1.5 : ST.videno));
  if (n.length) UKAZ = n.at(-1);
  else if (!NAHLED && DNU > ST.videno) {
    ST.videno = DNU;
    ulozST();
  }
}
function ukazHotovo() {
  UKAZ = null;
  if (!NAHLED) {
    ST.videno = DNU;
    ulozST();
  }
}
const vidiSe = (F) => {
  const m = VP,
    c = F.p,
    w = m[3] * c[0] + m[7] * c[1] + m[11] * c[2] + m[15];
  return (
    w > 10 &&
    Math.abs((m[0] * c[0] + m[4] * c[1] + m[8] * c[2] + m[12]) / w) < 0.85 &&
    Math.abs((m[1] * c[0] + m[5] * c[1] + m[9] * c[2] + m[13]) / w) < 0.9
  );
};
function dohled(dt) {
  if (RYBY.some(vidiSe)) {
    prazdno = 0;
    return;
  }
  if ((prazdno += dt) < 1.2) return;
  prazdno = -4;
  let b = null,
    bd = 1e9;
  for (const F of RYBY) {
    if (
      F.doma ||
      F.cist ||
      F.drav ||
      F.klient ||
      F.usk ||
      F.ukr ||
      F.odch ||
      OKO[1] < F.pasmo[0] - 14 ||
      OKO[1] > F.pasmo[1] + 14
    )
      continue;
    const d = Math.abs(F.p[1] - OKO[1]) + Math.abs(F.p[0] + 8);
    if (d < bd) {
      bd = d;
      b = F;
    }
  }
  if (b) {
    b.vzaber = true;
    b.stoji = false;
    novyCil(b);
  }
}
// ---- zvířata mimo záběr: na telefonu žijí jen jednou za REZ.dalKrok kroků, zato s nasčítaným časem, takže všechno stihnou stejně.
// Rozhoduje jen poloha zvířete a kamery. Kdo něco dělá s jinou rybou, s jídlem nebo s prstem, žije vždy naplno
const daleko = (a, b, m) =>
    Math.abs(a[0] - b[0]) >= m || Math.abs(a[1] - b[1]) >= m || Math.abs(a[2] - b[2]) >= m, // jistě dál než m: levnější než počítat vzdálenost
  mimoObraz = (p, r) => {
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15],
      o = r + 4;
    return (
      w > NEAR &&
      (Math.abs(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) > w + o / TGX ||
        Math.abs(m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) > w + o / TGY)
    );
  },
  // stín ryby padá od světla dolů a dozadu na stěnu; projde se po krocích, ať do záběru neskočí
  mimoZaber = (p, r) => {
    if (!mimoObraz(p, r)) return false;
    if (REZ.dalStin && L.S)
      for (let t = 10; t <= 100; t += 10)
        if (!mimoObraz([p[0] - L.S[0] * t, p[1] - L.S[1] * t, p[2] - L.S[2] * t], r + 6)) return false;
    return true;
  },
  zamestnana = (F) =>
    VOLA ||
    F.utek ||
    seBoji(F) ||
    F.zas ||
    F.hon ||
    F.klient ||
    F.usk ||
    F.zr ||
    F.kor ||
    F.host ||
    F.n == 'kranas' ||
    F.stat !== undefined ||
    T < F.pozvan ||
    tedLovi(F) ||
    (F.cist && KLI) ||
    (F.hejno && F.hejno.strach) ||
    (F === RYBY[0] && (UVOD || UKAZ));
let krokN = 0;
// kolik času má zvíře v tomhle kroku prožít; 0 = počká a čas se mu přičte příště
function casZvirete(F, i, dt) {
  F.dal = REZ.dalKrok > 1 && !zamestnana(F) && mimoZaber(F.p, F.dl);
  const t = (F.dluh || 0) + dt;
  F.ceka = F.dal && (krokN + i) % REZ.dalKrok != 0;
  F.dluh = F.ceka ? t : 0;
  return (F.cas = F.ceka ? 0 : t);
}
// muréna v díře mimo záběr jen dýchá
let murDluh = 0;
function casMureny(dt) {
  murDluh += dt;
  if (
    REZ.dalKrok > 1 &&
    MUR &&
    MUR.stav == 'dira' &&
    !LOV &&
    krokN % REZ.dalKrok &&
    mimoZaber(MUR.hl, 25)
  )
    return 0;
  const t = murDluh;
  murDluh = 0;
  return t;
}
// hejno daleko od kamery stojí. Rozhoduje vůdce i každá rybka: opozdilec u kamery by jinak ztuhl na místě
const hejnoZije = (h) =>
  Math.abs(h.c[1] - OKO[1]) < 75 ||
  !!VOLA ||
  (typeof FILM_BEZI != 'undefined' && FILM_BEZI) ||
  h.F.some((F) => !F.mimo && Math.abs(F.p[1] - OKO[1]) < 60);
function krokZivota(dt) {
  krokN++;
  potrebyKrok(dt);
  chovani(dt);
  lovKrok(dt);
  murKrok(casMureny(dt));
  RYBY.forEach((F, i) => {
    const t = casZvirete(F, i, dt);
    if (t) zijRyba(F, t);
  });
  hosteOdchod();
  for (const h of HEJNA) if (hejnoZije(h)) zijHejno(h, dt);
  rozestup(dt);
  drobKrok(dt);
  ulomkyKrok(dt);
  for (let i = ZRNA.length - 1; i >= 0; i--) {
    const z = ZRNA[i];
    z.t += dt;
    if (z.pryc || z.t > 60) {
      z.pryc ? (ekoSnez(), zvukJev('snez', z.p)) : ekoZbytek();
      ZRNA.splice(i, 1);
      continue;
    }
    if (MZ(...z.p) > 0.5) {
      z.p[1] -= z.v * dt * Math.min(1, z.t * 1.5 + 0.3);
      const a = proud(z.p, T),
        b = proud(z.p, T - dt);
      z.p[0] += (a[0] - b[0]) * 1.8 + Math.sin(T * 1.3 + z.f) * 0.2 * dt;
      z.p[2] += (a[2] - b[2]) * 1.8 + Math.cos(T * 1.1 + z.f) * 0.2 * dt;
    }
  }
  window.UTES_PROUD = BOUR;
  planktonKrok(dt);
  medKrok(dt);
  neporKrok(dt);
  ekoTik(dt);
  hostKrok(dt);
  BOUR +=
    (Math.max(ss(0.12, 1, Math.max(0, POC.vitr - 14) / 45 + POC.dest / 6), typeof zasahBoure == 'function' ? zasahBoure() : 0) -
      BOUR) *
    (1 - Math.exp(-dt * 0.4));
  if (!(typeof FILM_BEZI != 'undefined' && FILM_BEZI)) dohled(dt);
  vzacKrok(dt);
}
// první kreslení každé vzácné věci trvá déle, proto se po startu jednou nakreslí neviditelně malá
let NACV = null,
  nacvT = 0;
function nacvik(s) {
  if (!NACV) NACV = [4, 5, 6, 7, 1, 2, 3, 'manta', 'zelva'];
  if (!NACV.length || ++nacvT < 8 || nacvT % 3) return;
  const t = NACV.shift(),
    p = [OKO[0], OKO[1], 10],
    M = matD(p, [0, 1, 0], 0, 1e-4);
  if (typeof t == 'string') {
    if (t == 'zelva' && HOST) return;
    const F = { manta: true, kdo: t, p, rr: 0.6, fl: 0, MF: M, t: 0 };
    if (t == 'zelva') zelPlave(F, 0.01, 0);
    rybaVrstva(s, [F]);
  } else
    rybaVrstva(s, [
      OBD(t, p, 0.6, {
        M,
        f: 0,
        ...(t == 7
          ? { l: { e: 1, b: LILC[0] } }
          : t > 3
            ? { N: { typ: { 4: 'hvezda', 5: 'lahev', 6: 'sit' }[t], p, obr: 0 } }
            : {}),
      }),
    ]);
}
function zivotKresli(s) {
  if (X('ryba0')) return;
  nacvik(s);
  const MANTA_F = HOST && HOST.kdo == 'manta' && HOST.draha ? HOST : null; // ve filmu pluje i mezi rybami, ve hře vždy daleko za nimi
  if (HOST && HOST.kdo == 'manta' && !MANTA_F) rybaVrstva(s, [HOST]);
  const ZEL = HOST && HOST.kdo == 'zelva' ? HOST : null,
    hlo_ = (F) => vzdal(F.p, OKO);
  let zelva = ZEL;
  // ryba v tlamě murény se kreslí s ní do jednoho plátna, jinak by ji čelisti a hrdlo nikdy nezakryly
  const sousto = LOV && LOV.D.had && LOV.K.chycen && !LOV.K.snedena ? LOV.K : null;
  const hej = [];
  for (const h of HEJNA) {
    const v = h.F.slice(0, Math.round(h.F.length * NAS.ryby)).filter((F) => !F.mimo && F !== sousto && Math.abs(F.p[1] - OKO[1]) < 34);
    v.sort((a, b) => a.p[0] - b.p[0]);
    for (let i = 0; i < v.length; i += 7) hej.push(v.slice(i, i + 7));
  }
  const G = [
      ...(MANTA_F ? [[MANTA_F]] : []),
      ...hej,
      ...drobSeznam().map((F) => [F]),
      ...hadSeznam().map((F) => (sousto && F.had ? [F, sousto] : [F])),
      ...(() => {
        const sf = sasPriprav(),
          D = [],
          V = [];
        for (const F of RYBY.filter((F, i) => F.host || i < zobrazenych()))
          if (!F.mimo && F !== sousto) (sf && vzdal(F.p, sf.p) < sf.rr + F.dl ? D : V).push(F);
        return [...V.map((F) => [F]), ...(sf ? [[sf, ...D]] : [])];
      })(),
    ]
      .map(rybaObal)
      .filter(Boolean),
    pl = (b) => (b[2] - b[0]) * (b[3] - b[1]);
  for (let z = true; z;) {
    z = false;
    for (let i = 0; i < G.length && !z; i++)
      for (let j = i + 1; j < G.length; j++) {
        const a = G[i].b,
          c = G[j].b,
          u = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[2]), Math.max(a[3], c[3])];
        // co se kryje na obraze i do hloubky, musí sdílet plátno, jinak by vzdálenější zvíře vyšlo před bližší. Ostatní jen když se tím ušetří
        if (
          (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3] && G[i].z < G[j].y + 5 && G[j].z < G[i].y + 5) ||
          (u[2] - u[0] <= R.rw && u[3] - u[1] <= R.rh && pl(u) < 1.02 * (pl(a) + pl(c)))
        ) {
          G[i] = { sk: [...G[i].sk, ...G[j].sk], b: u, z: Math.min(G[i].z, G[j].z), y: Math.max(G[i].y, G[j].y) };
          G.splice(j, 1);
          z = true;
          break;
        }
      }
  } // překrývající se ryby sdílejí plátno
  const med = medVrstvy(s);
  for (const g of G.sort((a, b) => b.z - a.z)) {
    if (zelva && g.z < hlo_(zelva)) {
      med(hlo_(zelva));
      rybaVrstva(s, [zelva]);
      zelva = null;
    }
    med((g.z + g.y) / 2);
    rybaVrstva(s, g.sk);
  }
  if (zelva) {
    med(hlo_(zelva));
    rybaVrstva(s, [zelva]);
  }
  med(0);
  nb = 0;
  const PRO = proud(OKO, T, 1.2),
    bh = ut_(OKO[1]);
  for (
    let iq = 0, nq = Math.round(SNIH.length * Math.min(1, (NAS.castice / 2) * (0.45 + 1.35 * EKO.p + 0.9 * EKO.kal)));
    iq < nq;
    iq++
  ) {
    const q = SNIH[iq];
    const w = 90,
      h = 66,
      g = 75,
      m = (a, b) => ((a % b) + b) % b,
      x = OKO[0] - w / 2 + m(q[0] * w + T * 0.35 * (q[3] - 0.3) + PRO[0] * 2.1 * (0.75 + 0.5 * q[1]) - OKO[0], w),
      y = OKO[1] - h / 2 + m(q[1] * h - T * (0.25 + 0.4 * q[3]) - OKO[1], h),
      z = -30 + q[2] * g;
    bodPridej([x, y, z], 0.028 + 0.05 * q[3] * q[3], [0.75, 0.8, 0.75], 0.3 + 0.3 * q[3]);
  }
  for (const z of ZRNA) bodPridej(z.p, z.r, [0.62, 0.3, 0.1], Math.min(1, z.t * 4) * Math.min(1, (60 - z.t) / 4));
  vzacBody();
  planktonBody();
  medBody();
  neporBody();
  uskalyBody();
  if (nb) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    gl.bindBuffer(gl.ARRAY_BUFFER, B_VB);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, BD.subarray(0, nb * 8));
    jed(pBod);
    un({ ...s, uRoz: [W, Hh] });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(B_VA);
    gl.drawArrays(gl.POINTS, 0, nb);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
  treniKresli(s);
}
let SVIT = 0;
const mesNoc = () => {
  const m = mesic(TED());
  return m.faze * ss(-3, 18, m.alt) * (1 - 0.6 * POC.mraky);
}; // kolik měsíčního světla opravdu dopadá
const ut_ = (y) => Math.exp(1.12 * Math.min(y + 12, 0) * 0.0143);
// ---- gesta: tažení, klepnutí, podržení
const PODRZENI = 480; // za kolik ms se z dotyku stane podržení
const podrzeno = (x) => {
  if (!x) return; // volná voda
  creatureCardInit();
  creatureOpen(x);
};
let dr = null,
  setr = [0, 0],
  posVst = performance.now();
const vstup = () => {
  posVst = performance.now();
  if (H.has('sporic') && performance.now() > 1500) window.close();
};
addEventListener('pointerdown', (e) => {
  if (e.isPrimary === false || (typeof FILM_BEZI != 'undefined' && FILM_BEZI)) return;
  vstup();
  setr = [0, 0];
  kam.cx = kam.x;
  kam.cy = kam.y;
  dr = {
    x: e.clientX,
    y: e.clientY,
    a: kam.cx,
    b: kam.cy,
    m: 0,
    px: e.clientX,
    py: e.clientY,
    t: performance.now(),
    od: e.timeStamp,
    lt: performance.now(),
    vx: 0,
    vy: 0,
    cil: najdiPodPrstem(e.clientX, e.clientY),
  };
  dr.c = setTimeout(() => {
    if (dr && dr.m <= 12) {
      dr.vola = true;
      podrzeno(dr.cil);
    }
  }, PODRZENI);
});
addEventListener('pointermove', (e) => {
  if (H.has('sporic') && Math.hypot(e.movementX, e.movementY) > 3) vstup();
  if (!dr || e.isPrimary === false) return;
  const n = performance.now(),
    x = e.clientX - dr.x,
    y = e.clientY - dr.y,
    d = Math.max(4, n - dr.lt);
  dr.vx = dr.vx * 0.6 + (0.4 * (e.clientX - dr.px)) / d;
  dr.vy = dr.vy * 0.6 + (0.4 * (e.clientY - dr.py)) / d;
  dr.px = e.clientX;
  dr.py = e.clientY;
  dr.lt = n;
  dr.m = Math.max(dr.m, Math.hypot(x, y));
  if (dr.vola) return;
  if (dr.m > 12) {
    const xx = Math.sign(x) * Math.max(0, Math.abs(x) - Math.max(20, Math.abs(y) * 0.4));
    kam.cx = mez(-1, 1, dr.a - (xx / PL.w) * 2.2);
    kam.cy = mez(DOLE, NAHORE, dr.b + (y / PL.h) * 2 * TGY * 74);
  }
});
const pust = (e) => {
  if (!dr) return;
  clearTimeout(dr.c);
  if (dr.vola) {
    // Karta zůstane otevřená; pohyb po otevření ji nesmí změnit na tažení kamery.
  } else if (dr.m <= 12 && e.type == 'pointerup') {
    // při zaseknutém snímku předběhne puštění časovač, o podržení proto rozhoduje skutečná doba dotyku
    if (e.timeStamp - dr.od >= PODRZENI) podrzeno(dr.cil);
    else tukni(dr.x, dr.y) || krm(dr.x, dr.y);
  }
  else if (performance.now() - dr.lt < 70)
    setr = [
      Math.abs(dr.vx) < Math.abs(dr.vy) * 0.7 ? 0 : mez(-3, 3, ((-dr.vx * 1000) / PL.w) * 2.2),
      mez(-150, 150, ((dr.vy * 1000) / PL.h) * 2 * TGY * 74),
    ];
  kam.cx = mez(-1, 1, kam.cx + setr[0] / 2.6);
  setr[0] = 0;
  dr = null;
};
addEventListener('pointerup', pust);
addEventListener('pointercancel', pust);
addEventListener(
  'wheel',
  (e) => {
    if (typeof FILM_BEZI != 'undefined' && FILM_BEZI) return;
    vstup();
    setr = [0, 0];
    kam.cy = mez(DOLE, NAHORE, kam.cy - e.deltaY * 0.045 * (e.deltaMode ? 18 : 1));
  },
  { passive: true },
);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (typeof FILM_BEZI != 'undefined' && FILM_BEZI) return;
  vstup();
  if (e.ctrlKey || e.metaKey || e.altKey) return; // zkratky prohlížeče (Ctrl+F, Alt+←) patří prohlížeči
  if (e.key == 'f')
    document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.key == 'm') zvukPrepni();
  const k = { ArrowDown: -14, ArrowUp: 14, PageDown: -40, PageUp: 40 }[e.key];
  if (k) kam.cy = mez(DOLE, NAHORE, kam.cy + k);
  if (e.key == 'ArrowLeft') kam.cx = mez(-1, 1, kam.cx - 0.5);
  if (e.key == 'ArrowRight') kam.cx = mez(-1, 1, kam.cx + 0.5);
});
// ---- nastavení z příkazu utes: soubor vedle stránky se čte každé dvě vteřiny
let UTES_NAST = {},
  FPS = cis('fps', 0),
  HLAS = 0,
  HHUD = 0;
const nactiNast = () => {
  if (WEB || H.has('t') || H.has('stav') || H.has('mereni')) return;
  const s = document.createElement('script');
  s.src = 'nastaveni.js?' + Date.now();
  s.onload = s.onerror = () => {
    s.remove();
    const n = window.UTES;
    if (!n) return;
    UTES_NAST = n;
    if (n.misto && (!MISTO_JE || n.misto[0] != MISTO[0] || n.misto[1] != MISTO[1])) {
      MISTO = n.misto;
      MISTO_JE = true;
      pocasi().then(() => noveSvetlo(4));
    }
    FPS = PANEL && +NAS.fps ? +NAS.fps : n.fps || 0;
    if ((n.zvuk || 0) !== HLAS) {
      HLAS = n.zvuk || 0;
      zvukHlas(HLAS);
    }
    if ((n.hudba || 0) !== HHUD) {
      HHUD = n.hudba || 0;
      hudbaHlas(HHUD);
    }
  };
  document.head.append(s);
};
// ---- plynulost: když stroj nestíhá, ubere se z rozlišení vody a pozadí, nikdy z plynulosti
let merI = 0,
  merD = '',
  spatne = 0, // kolik špatných oken přišlo po sobě
  ustal = 0, // kolik oken po sobě se stupeň neměnil
  okno = [],
  klid = 0,
  hz = 16.7,
  hzR = [],
  dobre = 0,
  cekani = REZIM.cekani,
  zkous = false; // po půl minutě klidu zkusí o stupeň ostřejší obraz
// Obnovovací frekvence se bere z průměru, ne z nejkratších snímků: Safari hlásí na 60 Hz střídavě 14 a 25 ms a vyšlo by 71 Hz.
// Vynechaný snímek průměr jen prodlouží, takže platí nejrychlejší úsek a nejméně 60 Hz
const USEK = 24,
  POMALY = 1.6, // kolikrát delší než obnovení displeje je vynechaný snímek; 25 ms na 60 Hz je ještě kolísání
  prumer = (a) => a.reduce((x, y) => x + y, 0) / a.length;
// Pro každý režim a displej (Duo má dva, různě velké) se pamatuje stupeň, na kterém se to naposledy ustálilo
const merDispl = () => REZIM.jm + (PL.vw >= 600 ? '-velky' : '-maly'),
  merPamet = () => {
    try {
      return JSON.parse(localStorage.getItem('utes-ostrost')) || {};
    } catch (e) {
      return {};
    }
  },
  merUloz = () => {
    const p = merPamet();
    if (!REZIM.pamatuj || (p[merD] | 0) === merI) return;
    try {
      localStorage.setItem('utes-ostrost', JSON.stringify({ ...p, [merD]: merI }));
    } catch (e) {}
  },
  merZapomen = () => {
    try {
      localStorage.removeItem('utes-ostrost');
    } catch (e) {}
  },
  merNa = (i) => {
    merI = i;
    REZ = REZIM.S[i];
    MERIT = stupen(i);
  },
  merZacni = (novy = true) => {
    merD = merDispl();
    merNa(REZIM.pamatuj ? mez(0, REZIM.S.length - 1, merPamet()[merD] | 0) : 0);
    if (!novy) return;
    okno = [];
    klid = dobre = spatne = ustal = 0;
    cekani = REZIM.cekani;
    zkous = false;
  };
if (!H.has('mer')) merZacni();
// nikdo se obrazu nedotýká a nic se nechystá: úsporný režim zpomalí snímky, aby telefon nehřál. Měření (?vykon) by to zkreslilo
const MERENI = new URLSearchParams(location.search).has('vykon'),
  necinny = (n) => REZ.klidFps && !MERENI && !dr && !pohyb && !prace && !chci && n - posVst > REZ.klidPo * 1000;
let necin = false;
const hlidej = (d) => {
  pocitej(d);
  if (document.hidden) return;
  // rychlejší obrazovka (120/144 Hz) se pozná za pár desetin vteřiny, i při posouvání nebo pevném měřítku
  hzR.push(d);
  if (hzR.length >= USEK) {
    const p = prumer(hzR);
    if (p < hz - 1.5) hz = Math.max(4, p);
    hzR = [];
  }
  if (H.has('mer') || MERPEV) return;
  if (REZIM.pamatuj && merD != merDispl()) return merZacni();
  // chystání obrazů snímky zdrží, ale není to důvod ubírat rozlišení
  if (pohyb || dr || prace || (REZIM.pamatuj && KUZE_POZDEJI.length)) {
    okno = [];
    return;
  }
  okno.push(d);
  if (okno.length < REZ.okno) return;
  const s = okno,
    useky = [];
  okno = [];
  for (let i = 0; i + USEK <= s.length; i += USEK) useky.push(prumer(s.slice(i, i + USEK)));
  hz = Math.min(hz < 8 ? hz : 16.7, Math.max(4, Math.min(...useky)));
  const cilf = necin ? 1000 / REZ.klidFps : FPS ? 1000 / FPS : Math.max(hz, REZ.cil, 1000 / 144),
    pom = s.filter((x) => x > cilf * POMALY).length;
  if (klid > 0) {
    klid--;
    return;
  }
  spatne = pom > REZ.pomalych ? spatne + 1 : 0;
  if (spatne) ustal = 0;
  if (spatne >= REZ.vRade && merI < REZIM.S.length - 1) {
    const o = !zkous && pom > s.length / 2 ? REZ.skok : 1; // když se jen nepovedl pokus o ostřejší obraz, stačí se vrátit
    if (zkous) cekani = Math.min(1200, cekani * 3);
    zkous = false;
    // nové rozlišení znamená nachystat útes znovu, proto se při velkém zpoždění jde o dva stupně naráz
    merNa(Math.min(REZIM.S.length - 1, merI + o));
    klid = REZ.vRade > 1 ? 1 : 2;
    dobre = spatne = ustal = 0;
  } else {
    if (necin) return; // zpomalené snímky neříkají, jestli by stroj stíhal ostřejší obraz
    dobre = pom < 4 ? dobre + 1 : 0;
    if (!spatne && ++ustal == 6) merUloz();
    if (zkous && dobre > 12) {
      zkous = false;
      cekani = REZIM.cekani;
    }
    if (merI && dobre >= cekani && !pohyb && !dr) {
      merNa(merI - 1);
      klid = 2;
      dobre = ustal = 0;
      zkous = true;
    }
  }
};
// ---- hlavní smyčka
let svT = 0,
  poT = 0,
  naT = 0,
  posK = 0;
function smycka(n) {
  requestAnimationFrame(smycka);
  const ne = !!necinny(n),
    strop = ne ? Math.min(FPS || 1e3, REZ.klidFps) : FPS;
  if (strop && n - posK < 1000 / strop - 2.2) return;
  if (ne != necin) {
    necin = ne;
    okno = [];
  }
  hlidej(n - posK);
  posK = n;
  const dt = Math.min(0.05, (n - posl) / 1000 || 0);
  posl = n;
  krok(dt);
}
function krok(dt) {
  const film = typeof FILM_BEZI != 'undefined' && FILM_BEZI;
  const casMer = film && typeof filmKrok == 'function' ? filmKrok(dt) : 1;
  if (film && casMer === 0) {
    snimek(0);
    zvukKrok(0);
    return;
  }
  const sdt = dt * casMer;
  if (!PEV) {
    T += sdt;
    TK += sdt * (0.75 + Math.min(1.1, POC.vitr / 38));
  }
  Lt = Math.min(1, Lt + sdt / DUR);
  // pod desetinu bodu za snímek setrvačnost končí: poloha by se už neměnila viditelně, jen by se mihotaly hrany
  if (!film && !dr && (Math.abs(setr[0]) > 0.002 || Math.abs(setr[1]) > 0.8)) {
    kam.cx = mez(-1, 1, kam.cx + setr[0] * dt);
    kam.cy = mez(DOLE, NAHORE, kam.cy + setr[1] * dt);
    const u = Math.exp(-dt * 2.6);
    setr = [setr[0] * u, setr[1] * u];
  }
  // do strany se kamera po puštění usadí na nejbližší sloupec: tam obraz drží jedna svislá řada a při posouvání nahoru a dolů se nemusí skládat
  if (!film && !dr && Math.abs(setr[0]) <= 0.002)
    kam.cx = SLOUPY.reduce((a, b) => (Math.abs(b - kam.cx) < Math.abs(a - kam.cx) ? b : a));
  if (Math.abs(kam.cx - kam.x) < 0.0008 && OKO) kam.x = kam.cx;
  const k = 1 - Math.exp(-dt * (dr ? 18 : 9)),
    dx = kam.cx - kam.x,
    dy = kam.cy - kam.y;
  pohyb = !film && Math.abs(dx) + Math.abs(dy) * 0.05 > 0.0008;
  if (pohyb) {
    stoji = false;
    const kx = brzda(SLOUPY, kam.x, dx * k, (x) => smiNa(x, kam.y)),
      ky = brzda(RADY, kam.y, dy * k, (y) => smiNa(kam.x + kx, y));
    kam.x += kx;
    kam.y += ky;
    kam.vx = kx / Math.max(dt, 0.001);
    kam.vy = ky / Math.max(dt, 0.001);
  } else kam.vx = kam.vy = 0;
  if (OKO) {
    let r = sdt;
    while (r > 1e-4) {
      const d = Math.min(r, 1 / 60);
      krokZivota(d);
      r -= d;
    }
  }
  if (!film && !H.has('stav') && NAS.scena === '') {
    svT -= dt;
    if (svT < 0) {
      svT = 20;
      noveSvetlo(9);
      SVIT = mesNoc();
      hostNaplanuj();
      neporNaplanuj();
      vzacNaplanuj();
    }
    poT -= dt;
    if (poT < 0) {
      poT = 1200;
      pocasi().then(() => noveSvetlo(12));
    }
  }
  naT -= dt;
  if (naT < 0) {
    naT = 2;
    nactiNast();
  }
  if (!film && hostKdy > 1e8 && !HOST && H.has('stav') && (H.has('zelva') || H.has('manta'))) hostNaplanuj();
  if (H.has('stav') && (H.has('vzac') || H.has('treni'))) vzacNaplanuj();
  osaKrok(dt);
  snimek(sdt);
  cockyKrok(dt);
  if (typeof vyzkumKrok == 'function') vyzkumKrok(dt);
  zvukKrok(sdt);
}
if (!H.has('stav')) {
  Ld = podobaTed();
  L = { ...Ld };
  Lz = L;
  SVIT = mesNoc();
}
