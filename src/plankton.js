// ---------- živý plankton: obláčky korýšů, které cukají, průhledné medúzky a noční světélkování
const tmaVody = () => ss(0.55, 1, L.noc || 0) * (1 - 0.55 * SVIT);
const ROJE = [
  [-30, 8],
  [-14, 20],
  [-36, -14],
  [-20, -32],
  [-34, -48],
  [-12, -58],
  [-30, -70],
  [-20, -82],
  [-36, -90],
  [-10, -96],
  [-28, -106],
  [6, -104],
  [-18, -114],
].map(([x, y], i) => {
  const c = volno([x, y, 6], 9);
  return {
    x: c[0],
    y0: c[1],
    z: c[2],
    y: c[1],
    R: 4.5 + ((i * 0.618) % 1) * 3.5,
    K: Array.from({ length: 44 }, (_, j) => ({
      o: [rn() * 2 - 1, rn() * 2 - 1, rn() * 2 - 1].map((v) => v * Math.abs(v) ** 0.3),
      v: [0, 0, 0],
      c: rn() * 3,
      f: rn(),
      s: 0,
    })),
  };
});
// přes den se drží v hloubce, v noci stoupá k hladině
const rojVys = (r) => {
  const n = ss(0.3, 0.9, L.noc || 0);
  return r.y0 + n * mez(0, 34, -r.y0 * 0.42);
};
for (const r of ROJE) r.y = rojVys(r);
const rojJe = (r, i) => i % ROJE.length < Math.round(ROJE.length * mez(0.45, 1, 0.35 + EKO.p));
const JISK = [];
const jiskra = (p, k = 1, r = 0.1) => {
  if (JISK.length > 900) JISK.splice(0, 60);
  JISK.push({
    p,
    t: 0,
    d: 0.9 + rn() * 1.5,
    k,
    r: r * (0.6 + rn() * 0.8),
    v: [(rn() - 0.5) * 0.9, (rn() - 0.5) * 0.9, (rn() - 0.5) * 0.5],
  });
};
function planktonKrok(dt) {
  const no = tmaVody(),
    ryb = [...RYBY.filter((F) => !F.mimo), ...(HOST && HOST.kdo == 'zelva' ? [HOST] : [])];
  ROJE.forEach((r, i) => {
    r.y += mez(-1.2 * dt, 1.2 * dt, rojVys(r) - r.y);
    r.c = [r.x + Math.sin(T * 0.07 + i) * 4, r.y + Math.sin(T * 0.11 + i * 2) * 2, r.z + Math.cos(T * 0.06 + i) * 2];
    if (Math.abs(r.y - OKO[1]) > 32 || !rojJe(r, i)) return;
    const pr = proud(r.c, T),
      pb = proud(r.c, T - dt);
    for (const k of r.K) {
      k.c -= dt;
      k.s -= dt;
      if (k.s > 0) continue;
      if (k.c < 0) {
        k.c = 0.5 + rn() * 3.2;
        const a = rn() * 6.283,
          b = rn() * 2 - 1,
          q = Math.sqrt(1 - b * b),
          m = 9 + rn() * 13;
        k.v = [
          Math.cos(a) * q * m - k.o[0] * 5,
          b * m * 0.8 + 2.5 - k.o[1] * 5,
          Math.sin(a) * q * m * 0.6 - k.o[2] * 5,
        ];
        if (no > 0.2 && rn() < 0.1) jiskra(rojP(r, k), 0.55 * no, 0.07);
      }
      const u = Math.exp(-dt * 7.5);
      for (let j = 0; j < 3; j++) {
        k.v[j] *= u;
        k.o[j] = k.o[j] + (k.v[j] * dt) / r.R;
      }
      k.o[1] -= (dt * 0.35) / r.R;
      const l = Math.hypot(...k.o);
      if (l > 1.5) for (let j = 0; j < 3; j++) k.o[j] -= k.o[j] * dt * 0.6;
    }
    // ryba, která propluje rojem, ho rozežene
    for (const F of ryb) {
      const d = Math.hypot(...r.c.map((v, j) => v - F.p[j]));
      if (d < r.R + 8)
        for (const k of r.K) {
          const q = rojP(r, k).map((v, j) => v - F.p[j]),
            e = Math.hypot(...q) || 1;
          if (e < (F.dl || 16) * 0.7 && k.c > 0.15) {
            k.c = rn() * 0.12;
            for (let j = 0; j < 3; j++) k.v[j] += (q[j] / e) * 9;
          }
        }
    }
  });
  // v noci se voda za každým pohybem rozsvítí
  if (no > 0.05) {
    for (const F of ryb) {
      const v = F.v || 4,
        m = v * (F.dl || 22) * 0.055 * no * dt * 7;
      if (F.usnul || Math.abs(F.p[1] - OKO[1]) > 26) continue;
      for (let n = m + rn(); n >= 1; n--) {
        const u = (rn() * 1.5 - 1.0) * (F.dl || 22) * 0.9,
          h = (rn() - 0.5) * (F.dl || 14) * 0.7;
        jiskra(
          [F.p[0] + F.f[0] * u + (rn() - 0.5), F.p[1] + F.f[1] * u + h, F.p[2] + F.f[2] * u + (rn() - 0.5) * 1.5],
          (0.45 + 0.4 * Math.min(1, v / 7)) * no,
        );
      }
    }
    for (const h of HEJNA)
      if (Math.abs(h.c[1] - OKO[1]) < 34)
        for (const F of h.F)
          if (!F.mimo && !F.spi && (F.v || 0) > 2 && rn() < dt * 1.6 * no)
            jiskra([F.p[0] - F.f[0] * F.dl * 0.8, F.p[1], F.p[2] - F.f[2] * F.dl * 0.8], 0.5 * no);
    if (rn() < dt * 3 * no) {
      const p = [OKO[0] - 34 + rn() * 50, OKO[1] - 16 + rn() * 30, -6 + rn() * 30];
      if (odstup(...p) > 1) jiskra(p, 0.35 * no, 0.06);
    }
  }
  for (let i = JISK.length - 1; i >= 0; i--) {
    const j = JISK[i];
    j.t += dt;
    if (j.t > j.d) {
      JISK.splice(i, 1);
      continue;
    }
    for (let k = 0; k < 3; k++) j.p[k] += j.v[k] * dt;
  }
  medKrok(dt);
}
const rojP = (r, k) => [r.c[0] + k.o[0] * r.R, r.c[1] + k.o[1] * r.R * 0.75, r.c[2] + k.o[2] * r.R];
// prst zanechá ve tmě světelnou stopu
let stopaB = null;
function svitStopa(x, y) {
  const n = tmaVody();
  if (n < 0.05 || !OKO) return;
  const p = naPlose(x, y, 24);
  if (stopaB) {
    const l = Math.hypot(p[0] - stopaB[0], p[1] - stopaB[1]);
    if (l > 0.35 && l < 30) {
      const m = Math.min(46, Math.ceil(l * 4.5));
      for (let i = 0; i < m; i++) {
        const u = rn();
        jiskra(
          [
            stopaB[0] + (p[0] - stopaB[0]) * u + (rn() - 0.5) * 1.5,
            stopaB[1] + (p[1] - stopaB[1]) * u + (rn() - 0.5) * 1.5,
            24 + (rn() - 0.5) * 2,
          ],
          (0.45 + rn() * 0.65) * n,
          0.09 + rn() * 0.09,
        );
      }
    } else if (l <= 0.35) return;
  }
  stopaB = p;
}
addEventListener('pointermove', (e) => {
  if (H.has('sporic') || e.isPrimary === false) return;
  svitStopa(e.clientX, e.clientY);
});
addEventListener('pointerup', () => {
  stopaB = null;
});
addEventListener('pointerdown', (e) => {
  stopaB = null;
  const n = tmaVody();
  if (n > 0.05 && OKO && e.target === cv) {
    const p = naPlose(e.clientX, e.clientY, 24);
    for (let i = 0; i < 16; i++)
      jiskra(
        p.map((v) => v + (rn() - 0.5) * 2.6),
        0.9 * n,
        0.13,
      );
  }
});
// nejbližší korýš před rybou z hejna; ten je kořist
function korist(F) {
  let b = null,
    bd = 11;
  ROJE.forEach((r, i) => {
    if (!r.c || !rojJe(r, i) || Math.hypot(...r.c.map((v, j) => v - F.p[j])) > r.R + 11) return;
    for (let n = 0; n < 6; n++) {
      const k = r.K[(rn() * r.K.length) | 0];
      if (k.s > 0) continue;
      const p = rojP(r, k),
        d = Math.hypot(...p.map((v, j) => v - F.p[j])),
        c = dot(norm(p.map((v, j) => v - F.p[j])), F.f);
      if (c > 0.2 && d < bd) {
        bd = d;
        b = {
          r,
          k,
          get p() {
            return rojP(r, k);
          },
          z: 0,
        };
      }
    }
  });
  return b;
}
const rojU = (p) => {
  let b = 0;
  ROJE.forEach((r, i) => {
    if (r.c && rojJe(r, i)) b = Math.max(b, 1 - Math.hypot(...r.c.map((v, j) => v - p[j])) / 18);
  });
  return b;
};
function planktonBody() {
  const no = tmaVody(),
    hu = mez(0.35, 1.25, 0.35 + EKO.p * 1.2) * Math.min(1, NAS.castice);
  ROJE.forEach((r, i) => {
    if (!r.c || Math.abs(r.y - OKO[1]) > 30 || !rojJe(r, i)) return;
    for (const k of r.K) {
      if (k.s > 0 || k.f > hu) continue;
      const v = Math.hypot(...k.v),
        p = rojP(r, k);
      bodPridej(p, 0.06 + 0.045 * k.f, [0.95, 0.78, 0.58], 0.42 + 0.45 * Math.min(1, v / 8));
      if (v > 2.5)
        bodPridej(
          p.map((x, j) => x - k.v[j] * 0.012),
          0.045,
          [0.95, 0.8, 0.6],
          0.28,
        );
    }
  });
  for (const j of JISK) {
    const u = j.t / j.d,
      a = j.k * Math.min(1, j.t * 14) * (1 - u) * (1 - u);
    bodPridej(j.p, -j.r * 5.2, [0.1, 0.55, 1], a * 0.95);
  }
}
// ---- žebernatka a medúzka
const MEDS = (() => {
  const S = [];
  for (const typ of [0, 1]) {
    const V = [],
      I = [];
    const P = typ
      ? Array.from({ length: 15 }, (_, i) => {
          const t = i / 14;
          return [Math.sin(t * 1.75) * 1.0 * (t > 0.9 ? 0.97 : 1), 0.72 * Math.cos(t * 1.72)];
        })
      : Array.from({ length: 19 }, (_, i) => {
          const t = i / 18,
            a = -1.42 + t * 2.9;
          return [Math.max(0.02, Math.cos(a) * (0.62 + 0.1 * Math.sin(a))), Math.sin(a) * 1.05];
        });
    soustruh(V, I, P, 40, 0);
    if (typ)
      for (let k = 0; k < 8; k++) {
        const a = k * 0.7854,
          b = V.length / 10,
          n = 16;
        for (let i = 0; i <= n; i++)
          for (const w of [-1, 1])
            V.push(
              Math.cos(a) * 0.94,
              -0.12 - (i / n) * 2.9,
              Math.sin(a) * 0.94,
              Math.cos(a),
              0,
              Math.sin(a),
              i / n,
              w,
              k / 8,
              1,
            );
        for (let i = 0; i < n; i++) {
          const q = b + i * 2;
          I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
    else
      for (let k = 0; k < 2; k++) {
        const s = k * 2 - 1,
          b = V.length / 10,
          n = 20;
        for (let i = 0; i <= n; i++)
          for (const w of [-1, 1])
            V.push(s * (0.35 + (i / n) * 0.35), -0.7 - (i / n) * 3.6, 0, s, 0, 0, i / n, w, k, 1);
        for (let i = 0; i < n; i++) {
          const q = b + i * 2;
          I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
        }
      }
    S.push(sitD(V, I));
  }
  return S;
})();
const pMed = prog(
  HL +
    `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP,uMF;
uniform int uTyp;
uniform float uF;
out vec3 P,N,Q;
out vec4 E;
void main(){
  vec3 p=aP,n=aN;
  E=aE;
  Q=aP;
  if(uTyp==1){
    float s=sin(uF);
    if(aE.w<.5){
      float o=smoothstep(.7,-.1,p.y);
      p.xz*=1.-.20*o*(s*.5+.5);
      p.y+=.10*s*(1.-o);
    } else p.xz=p.xz*(1.-.20*(s*.5+.5)*(1.-aE.x))+aE.x*vec2(sin(uT*1.1+aE.x*4.+aE.z*9.),
      cos(uT*.9+aE.x*3.5+aE.z*17.))*.22;
  } else if(aE.w>.5)p.xz+=aE.x*vec2(sin(uT*.6+aE.x*5.+aE.z*3.),cos(uT*.5+aE.x*4.))*.5;
  if(aE.w>.5){
    vec3 w=(uMF*vec4(p,1.)).xyz,q=normalize(cross(mat3(uMF)*vec3(0,1,0),uOko-w));
    P=w+q*aE.y*length(uMF[0].xyz)*(uTyp==1?.030:.022)*(1.-.7*aE.x);
    N=normalize(uOko-w);
  } else{
    P=(uMF*vec4(p,1.)).xyz;
    N=normalize(mat3(uMF)*n);
  }
  gl_Position=uVP*vec4(P,1.);
}`,
  HL +
    VODA +
    STIN +
    FILM +
    `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform int uTyp;
uniform float uF,uAl,uNo;
uniform sampler2D uHl;
uniform mat4 uVPc;
uniform vec2 uRoz;
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  if(z.z>textureLod(uHl,z.xy,0.).r+8e-6)discard;
  vec3 n=normalize(N),v=normalize(uOko-P);
  float f=1.-abs(dot(n,v));
  vec3 sl=uSl*kaust(P,1.4),am=okoli(n);
  float a;
  vec3 c;
  if(E.w>.5){
    a=.30*(1.-E.x);
    c=vec3(.75,.80,.85)*(am+sl*.25)*a;
  } else{
    float e2=f*f;
    a=.10+.50*e2*e2+.10*f;
    if(uTyp==0){
      float zl=smoothstep(.16,.02,length(Q.xz)*(.8+.4*step(0.,Q.y)))*.0+
        smoothstep(.30,.0,length(vec2(length(Q.xz)-.34,(Q.y+.2)*.45)))*.10;
      a+=zl;
    }
    c=vec3(.80,.88,.95)*(am*1.15+sl*.26)*a+sl*pow(max(dot(n,normalize(v+uS)),0.),90.)*.35;
    if(uTyp==0){
      float h=abs(fract(E.y*8.)-.5)*2.,
        r=smoothstep(.22,.05,h)*(.55+.45*sin(E.x*150.))*smoothstep(.06,.2,E.x)*smoothstep(.97,.8,E.x),
        k=.55+.45*sin(E.x*150.);
      vec3 d=.5+.5*cos(6.283*(E.x*2.2-uT*.9+E.y)+vec3(0.,2.1,4.2));
      c+=r*k*(d*d*(sl*.34+am*.9)+vec3(.05,.55,1.)*uNo*.10*(.4+.6*d.g));
      a+=r*.10;
    } else{
      float r=smoothstep(.12,.0,abs(E.x-.99)),g=smoothstep(.20,.10,abs(length(Q.xz)-.30))*step(.25,Q.y);
      c+=vec3(.90,.50,.62)*(am+sl*.25)*g*.30;
      a+=g*.25+r*.25;
      c+=vec3(.9,.8,.8)*(am+sl*.2)*r*.25+vec3(.06,.45,1.)*uNo*.05*(r+f*f);
    }
  }
  vec2 q=gl_FragCoord.xy/uRoz;
  vec3 m=mlha(vec3(0.),P);
  o=vec4(film(c*ut(P.y)/max(a,.02)+m,q)*a,a)*uAl;
}`,
  'medúzka',
);
const MED = [0, 1].map((i) => ({ typ: i, p: null, f: rn() * 6, al: 0, ot: rn() * 6, k: i ? 1.35 : 1.25 }));
function medKrok(dt) {
  for (const m of MED) {
    m.f += dt * (m.typ ? 2.3 : 1);
    const cil = EKO.p > 0.22 && BOUR < 0.7;
    if (!m.p || (m.al < 0.01 && (Math.abs(m.p[1] - OKO[1]) > 24 || Math.abs(m.p[0] - OKO[0]) > 46))) {
      const s = mez(0.45, 1, cv.width / cv.height / 1.5),
        p = [OKO[0] - (6 + rn() * 20) * s, OKO[1] - 11 + rn() * 20, 8 + rn() * 18];
      if (odstup(...p) < 6) continue;
      m.p = p;
      m.v = [0.4 + rn() * 0.5, m.typ ? 0.35 : 0.12, 0];
    }
    const o = odstup(...m.p),
      da = Math.abs(m.p[1] - OKO[1]) < 22 && Math.abs(m.p[0] - OKO[0]) < 44 && o > 2 && cil;
    m.al += ((da ? 1 : 0) - m.al) * (1 - Math.exp(-dt * (da ? 0.35 : 1.4)));
    if (o < 8) {
      const g = grad(...m.p);
      for (let i = 0; i < 3; i++) m.p[i] += g[i] * (8 - o) * 0.15 * dt;
    }
    const a = proud(m.p, T),
      b = proud(m.p, T - dt),
      t = m.typ ? Math.max(0, -Math.cos(m.f)) * 1.6 : 0.0;
    m.p = m.p.map(
      (v, i) =>
        v +
        (a[i] - b[i]) * 2.0 +
        (m.v[i] * (i ? 1 : Math.sin(T * 0.05 + m.ot)) + (i == 1 ? t - (m.typ ? 0.45 : 0) : 0)) * dt,
    );
  }
}
function medKresli(s) {
  const V = MED.filter((m) => m.p && m.al > 0.02 && m.p[2] < OKO[2] - 14);
  if (!V.length) return;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  jed(pMed);
  un({ ...s, uRoz: [W, Hh], uNo: tmaVody() });
  for (const m of V) {
    const n = norm([Math.sin(T * 0.21 + m.ot) * 0.5, m.typ ? 1 : 0.75, Math.cos(T * 0.17 + m.ot) * 0.25]);
    un({ uTyp: m.typ, uF: m.f, uAl: m.al, uMF: matD(m.p, n, m.ot + T * 0.1, m.k) });
    kresli(MEDS[m.typ]);
  }
  gl.disable(gl.BLEND);
}
