// ---------- manta útesová: jedno tělo s klenutým hřbetem, bílým břichem, ústy, žaberními štěrbinami, hlavovými ploutvemi a ocasem.
// Tvar i míry podle Mobula alfredi (rozpětí asi 2,2násobek délky těla), křídla se vlní od ramen ke špičkám
// obrys křídla od středu (0) ke špičce (1): přední a zadní okraj a polovina tloušťky. Podle něj se kreslí i uhýbají ryby
const MANTA_PR = [
  [0, 0.335],
  [0.08, 0.345],
  [0.135, 0.335],
  [0.19, 0.275],
  [0.3, 0.205],
  [0.45, 0.12],
  [0.62, 0.01],
  [0.78, -0.105],
  [0.9, -0.205],
  [1, -0.3],
];
const MANTA_ZA = [
  [0, -0.47],
  [0.05, -0.455],
  [0.1, -0.395],
  [0.18, -0.315],
  [0.3, -0.235],
  [0.45, -0.19],
  [0.62, -0.18],
  [0.78, -0.205],
  [0.9, -0.258],
  [1, -0.312],
];
const MANTA_K = 52,
  mantaTl = (a) => 0.004 + 0.086 * Math.exp(-Math.pow(a / 0.185, 2)) + 0.034 * Math.pow(1 - a, 1.7);
const MANTA = (() => {
  const V = [],
    I = [],
    krv = (P, x) => {
      let i = 0;
      while (i < P.length - 2 && P[i + 1][0] < x) i++;
      const g = (k) => P[mez(0, P.length - 1, k)],
        a = g(i - 1),
        b = g(i),
        c = g(i + 1),
        d = g(i + 2),
        t = (x - b[0]) / (c[0] - b[0]),
        m0 = ((c[1] - a[1]) / (c[0] - a[0] || 1)) * (c[0] - b[0]),
        m1 = ((d[1] - b[1]) / (d[0] - b[0] || 1)) * (c[0] - b[0]),
        t2 = t * t,
        t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m1;
    };
  const na = (v) => 2.969 * Math.sqrt(v) - 1.26 * v - 3.516 * v * v + 2.843 * v ** 3 - 1.036 * v ** 4;
  const n = 88,
    m = 26,
    pt = (i, j) => {
      const u = (i / n) * 2 - 1,
        a = Math.min(1, Math.abs(u)),
        o = j / (2 * m),
        s = o <= 0.5 ? 1 : -1,
        w = o <= 0.5 ? 1 - o * 2 : o * 2 - 1,
        v = (1 - Math.cos(w * Math.PI)) / 2,
        xf = krv(MANTA_PR, a),
        xz = krv(MANTA_ZA, a),
        t = mantaTl(a); // obvod: od ocasu po hřbetě k ústům a po břiše zpátky
      let y = s * t * na(v) * (s > 0 ? 1.0 : 0.66);
      if (s > 0) y += 0.022 * Math.exp(-Math.pow((a - 0.0) / 0.1, 2)) * Math.exp(-Math.pow((v - 0.3) / 0.24, 2));
      else y += 0.03 * Math.exp(-Math.pow(a / 0.12, 2)) * Math.exp(-Math.pow((v - 0.015) / 0.05, 2));
      y += 0.03 * a * a - 0.055 * Math.pow(a, 4);
      return [xf + (xz - xf) * v, y, u, v, s];
    };
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= 2 * m; j++) {
      const p = pt(i, j),
        d = (A, B) => A.slice(0, 3).map((x, k) => x - B[k]),
        e = d(pt(Math.min(n, i + 1), j), pt(Math.max(0, i - 1), j)),
        f = d(pt(i, Math.min(2 * m, j + 1)), pt(i, Math.max(0, j - 1)));
      let N = cross(e, f);
      if (Math.hypot(...N) < 1e-9) N = [0, p[4], 0];
      N = norm(N);
      if (j > 0 && j < 2 * m && j != m && N[1] * p[4] < 0) N = N.map((x) => -x);
      V.push(p[0], p[1], p[2], ...N, p[3], p[4], 0, 0);
    }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 2 * m; j++) {
      const a = i * (2 * m + 1) + j,
        b = a + 2 * m + 1;
      I.push(a, b, a + 1, a + 1, b, b + 1);
    }
  // trubice podél dráhy: [bod], poloměry a zploštění
  const tr = (C, ra, typ, k = 10) => {
    const b = V.length / 10;
    C.forEach((c, i) => {
      const t = norm(C[Math.min(C.length - 1, i + 1)].map((v, q) => v - C[Math.max(0, i - 1)][q])),
        r = ra(i / (C.length - 1)),
        s = norm(cross(r[2] || [0, 1, 0], t)),
        u = cross(t, s);
      for (let j = 0; j <= k; j++) {
        const a = (j / k) * 6.28319,
          x = Math.cos(a),
          y = Math.sin(a);
        V.push(
          ...c.map((v, q) => v + s[q] * x * r[0] + u[q] * y * r[1]),
          ...norm(s.map((v, q) => v * x * r[1] + u[q] * y * r[0])),
          i / (C.length - 1),
          y,
          a,
          typ,
        );
      }
    });
    for (let i = 0; i < C.length - 1; i++)
      for (let j = 0; j < k; j++) {
        const a = b + i * (k + 1) + j;
        I.push(a, a + k + 1, a + 1, a + 1, a + k + 1, a + k + 2);
      }
  };
  tr(
    Array.from({ length: 20 }, (_, i) => [-0.44 - (i / 19) * 0.86, 0.012 - (0.02 * i) / 19, 0]),
    (t) => [0.0125 * (1 - t * 0.86), 0.0125 * (1 - t * 0.86)],
    1,
  );
  for (const z of [-1, 1])
    tr(
      Array.from({ length: 14 }, (_, i) => {
        const t = i / 13;
        return [0.285 + t * 0.215, -0.004 - 0.052 * t * t, z * (0.137 - 0.01 * t - 0.03 * t * t)];
      }),
      (t) => [0.0085 * (1 - t * 0.55), 0.05 * Math.sqrt(Math.max(0.02, 1 - t ** 2.6)) * (0.8 + 0.35 * t), [0, 1, 0]],
      2,
      12,
    );
  for (const z of [-1, 1])
    tr(
      [
        [0.262, 0.03, z * 0.1555],
        [0.27, 0.031, z * 0.1625],
        [0.274, 0.0315, z * 0.1665],
      ],
      (t) => [0.0135 * Math.sqrt(1.02 - t * t), 0.0135 * Math.sqrt(1.02 - t * t)],
      3,
      12,
    );
  {
    const b = V.length / 10,
      q = [
        [-0.335, 0.03],
        [-0.4, 0.024],
        [-0.452, 0.066],
        [-0.462, 0.022],
      ];
    for (const [x, y] of q) for (const z of [-1, 1]) V.push(x, y, z * 0.004, 0, 0, z, 0, 1, 0, 4);
    for (const [a, c, e] of [
      [0, 1, 2],
      [1, 3, 2],
    ])
      for (const s of [0, 1]) I.push(b + a * 2 + s, b + c * 2 + s, b + e * 2 + s);
  }
  return sitD(V, I);
})();
const pMa2 = prog(
  HL +
    `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP,uMF;
uniform float uF,uZb;
out vec3 P,N,Q;
out vec4 E;
float hh_(vec2 p){
  float a=abs(p.y),b=smoothstep(.06,1.,a);
  float f=uF-b*1.55+p.x*.9;
  return (sin(f)*.36+.05)*pow(b,1.35)*uZb+.045*b*(1.-uZb)-sin(uF)*.020*uZb*(1.-b);
}
void main(){
  vec3 p=aP,n=aN;
  E=aE;
  Q=aP;
  float e=.012;
  float h=hh_(p.xz),hx=(hh_(p.xz+vec2(e,0.))-h)/e,hz=(hh_(p.xz+vec2(0.,e))-h)/e;
  if(aE.w>.5&&aE.w<1.5){
    float t=aE.x;
    p.y+=sin(uF*.8-t*2.2)*.045*t*t;
    p.z+=sin(uT*.6-t*2.5)*.05*t*t;
    h=-sin(uF)*.02*uZb;
    hx=hz=0.;
  }
  p.y+=h;
  p.z*=1.-.10*abs(sin(uF-1.))*smoothstep(.2,1.,abs(p.z))*uZb;
  n=vec3(n.x-hx*n.y,n.y,n.z-hz*n.y);
  vec4 w=uMF*vec4(p,1.);
  P=w.xyz;
  N=mat3(uMF)*n;
  gl_Position=uVP*w;
}`,
  HL +
    VODA +
    STIN +
    FILM +
    `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform vec2 uPosun,uRoz;
uniform sampler2D uHl,uPa;
uniform mat4 uVPc;
float hs(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  vec4 r=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+vec2(1,1),vec2(127.1,311.7))))*43758.5);
  return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
}
float fb(vec2 p){
  return hs(p)*.5+hs(p*2.1+3.)*.3+hs(p*4.3+7.)*.2;
}
void main(){
  vec4 c4=uVPc*vec4(P,1.);
  c4.xyz=c4.xyz/c4.w*.5+.5;
  if(c4.z>textureLod(uHl,c4.xy,0.).r+3e-6)discard;
  if(celyMaska(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uOko-P);
  if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.02);
  float a=abs(Q.z),br=smoothstep(.35,-.35,E.y),zr=fb(Q.xz*26.),w1=fb(Q.xz*7.+3.);
  vec3 tm=mix(vec3(.008,.010,.015),vec3(.022,.025,.032),zr),bi=mix(vec3(.60,.62,.62),vec3(.78,.79,.77),zr),al;
  float le=.06,ao=1.;
  if(E.w<.5){
    float pr=.335-.60*pow(max(a-.13,0.)/.87,.92); // jak daleko za náběžnou hranou bod leží
    float d=pr-Q.x+(w1-.5)*.05;
    float ra=smoothstep(.030,.075,d)*smoothstep(.215-a*.10,.120-a*.06,d)*smoothstep(.055,.115,a)*
      smoothstep(.52,.30,a+w1*.08);
    vec3 hr=mix(tm,vec3(.40,.43,.45),ra*.80);
    float ok=smoothstep(.62,.88,a+(w1-.5)*.16),za=smoothstep(.66,.94,E.x+(w1-.5)*.10)*smoothstep(.12,.30,a);
    vec3 bv=mix(bi,vec3(.085,.09,.10),max(ok*.9,za*.8));
    // skvrny na břiše: podle nich se manty poznají
    vec2 g=Q.xz*vec2(24.,20.);
    vec2 i=floor(g),f=fract(g)-.5;
    float r=fract(sin(dot(i,vec2(91.7,37.3)))*43758.5);
    bv=mix(bv,vec3(.05,.052,.06),smoothstep(.10+.24*r,.04+.18*r,length(f+(r-.5)*.3))*step(.60,r)*smoothstep(.10,.02,abs(Q.x+.08)-.07)*smoothstep(.24,.12,a));
    // pět párů žaberních štěrbin
    float z=0.;
    for(int k=0;k<5;k++){
      float kf=float(k),xx=.150-kf*.045,c=xx-(a-.075)*(a-.075)*7.-.012*kf*a;
      z=max(z,smoothstep(.0085,.0025,abs(Q.x-c))*smoothstep(.030+.004*kf,.042+.004*kf,a)*smoothstep(.140-.012*kf,.118-.012*kf,a));
    }
    bv=mix(bv,vec3(.16,.10,.10),z*.88);
    al=mix(hr,bv,br);
    float us=smoothstep(.030,.004,E.x)*smoothstep(.118,.098,a);
    al=mix(al,vec3(.012,.012,.016),us);
    ao=1.-us*.7;
    le=mix(.034,.02,br);
  } else if(E.w<1.5)al=tm*.8;
  else if(E.w<2.5){
    al=mix(tm,bi*.75,smoothstep(.2,-.5,E.y)*smoothstep(.75,.35,E.x));
  } else if(E.w<3.5){
    al=vec3(.006);
    le=.7;
  } else al=tm;
  float nl=dot(n,uS);
  vec3 sl=uSl*mix(kaust(P,1.7),vec3(1.),.25);
  vec3 c=al*(sl*max((nl+.18)/1.39,0.)+okoli(n)*(1.+.45*br))*ao;
  vec3 h=normalize(v+uS);
  c+=sl*(pow(max(dot(n,h),0.),18.)*le+pow(max(dot(n,h),0.),110.)*le*1.5)*max(nl+.1,0.);
  c+=okoli(reflect(-v,n))*(.012+.13*pow(1.-max(dot(n,v),0.),4.));
  {
    vec3 blz=uOko+(P-uOko)*.72;
    c=mlha(c*ut(P.y),blz);
  }
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  o=vec4(film(c+texture(uPa,q).rgb*.3,q),1.);
}`,
  'manta',
);
PREDEM.push(pMa2, pZel);
function mantaKresli(s, F) {
  jed(pMa2);
  // na dráze z filmu pluje i daleko od útesu, kde maska oddáleného pohledu jinak zvířata schovává
  un({ ...s, uMF: F.MF, uF: F.fl, uZb: F.zb === undefined ? 1 : F.zb, ...(F.draha && { uOddal: 0 }) });
  gl.disable(gl.BLEND);
  kresli(MANTA);
}
// proluje kolem útesu obloukem; střídá několik záběrů s dlouhým klouzáním a ukáže hřbet i břicho
const ZDRM = [
  [-196, 2, -170],
  [-142, 0, -146],
  [-96, 0, -116],
  [-62, 2, -88],
  [-40, 6, -72],
  [-46, 13, -88],
  [-92, 19, -124],
  [-186, 24, -176],
];
function mantaPlave(m, dt) {
  const dr = m.draha || ZDRM,
    n = dr.length - 1,
    bod = (t) => {
      const x = mez(0, 0.9999, t) * n,
        i = x | 0,
        f = x - i,
        g = (k) => dr[mez(0, n, k)];
      const p = [0, 1, 2].map((k) => {
        const a = g(i - 1)[k],
          b = g(i)[k],
          c = g(i + 1)[k],
          d = g(i + 2)[k];
        return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
      });
      if (!m.draha) {
        p[1] += mez(-96, 18, m.y - 13);
        p[0] += 20 * (1 - mez(0, 1, (cv.width / cv.height - 0.45) / 0.9));
      }
      return p;
    };
  m.zt = (m.zt === undefined ? 6 : m.zt) - dt;
  if (m.zt < 0) {
    m.jde = !(m.jde ?? true);
    m.zt = m.jde ? 6 + rn() * 4 : 3 + rn() * 2.5;
  }
  const c = (m.jde ?? true) ? 1 : 0.12;
  m.zb = (m.zb ?? 1) + (c - (m.zb ?? 1)) * (1 - Math.exp(-dt * 1.1));
  m.fl += dt * (0.75 + 0.95 * m.zb);
  // po dráze z filmu pluje rovnoměrně, aby v záběru vždycky vyšla stejně
  m.u = (m.u || 0) + (dt / (m.doba || 34)) * (m.draha ? 1 : 0.86 + 0.22 * m.zb);
  if (m.u >= 1) return true;
  const p = bod(m.u),
    a = bod(m.u + 0.02),
    b = bod(Math.max(0, m.u - 0.02)),
    f = norm(a.map((v, i) => v - b[i])),
    e = norm(bod(Math.min(1, m.u + 0.09)).map((v, i) => v - p[i])),
    zat = mez(-0.62, 0.62, (f[2] * e[0] - f[0] * e[2]) * 2.1);
  m.r = (m.r || 0) + (zat - (m.r || 0)) * (1 - Math.exp(-dt * 1.1));
  m.f = m.f ? norm(m.f.map((v, i) => v + (f[i] - v) * (1 - Math.exp(-dt * 1.6)))) : f;
  m.p = p;
  m.ry = (Math.hypot(...a.map((v, i) => v - b[i])) / 0.04) * (m.draha ? 1 / (m.doba || 34) : 0.03); // jak rychle pluje
  mantaMatice(m);
  return false;
}
function mantaMatice(m) {
  const F_ = m.f,
    sd = norm(cross(F_, [0, 1, 0])),
    r = m.r + 0.1,
    u0 = cross(sd, F_),
    u = [0, 1, 2].map((i) => u0[i] * Math.cos(r) + sd[i] * Math.sin(r)),
    q = cross(F_, u),
    K = MANTA_K;
  m.MF.set([...F_.map((v) => v * K), 0, ...u.map((v) => v * K), 0, ...q.map((v) => v * K), 0, ...m.p, 1]);
}
// Kam má ryba mantě uhnout: nad ni, nebo pod ni. mek je, kolik jí k tomu chybí s předstihem a s celým rozmachem křídel,
// tvr kolik chybí, aby se křídla právě teď nedotkla. null = manta je jinde.
const mantaLin = (P, x) => {
  let i = 0;
  while (i < P.length - 2 && P[i + 1][0] < x) i++;
  return P[i][1] + ((P[i + 1][1] - P[i][1]) * (x - P[i][0])) / (P[i + 1][0] - P[i][0]);
};
function mantaUhni(m, F) {
  const M = m.MF,
    K = MANTA_K,
    dx = F.p[0] - M[12],
    dy = F.p[1] - M[13],
    dz = F.p[2] - M[14],
    r = (F.dl * 0.5 + 1) / K,
    pre = ((m.ry || 0) * 1.6) / K; // o kolik připluje za 1,6 s
  if (Math.hypot(dx, dy, dz) > (1.3 + r + pre) * K) return null;
  const x = (dx * M[0] + dy * M[1] + dz * M[2]) / K / K,
    y = (dx * M[4] + dy * M[5] + dz * M[6]) / K / K,
    z = (dx * M[8] + dy * M[9] + dz * M[10]) / K / K,
    a = Math.min(1, Math.abs(z)),
    pred = x - mantaLin(MANTA_PR, a),
    zad = mantaLin(MANTA_ZA, a) - x;
  const bok = Math.abs(z) - 1,
    vedle = Math.max(zad, bok) - r; // vedle špiček a za mantou se uhýbá o něco dřív, než je ryba pod křídlem
  if (vedle > 0.16 || pred > r + pre + 0.1) return null;
  // stejné mávání jako ve vertexovém shaderu
  const b = ss(0.06, 1, a),
    q = b ** 1.35,
    zb = m.zb ?? 1,
    st = 0.03 * a * a - 0.055 * a ** 4,
    h =
      st +
      (Math.sin(m.fl - b * 1.55 + x * 0.9) * 0.36 + 0.05) * q * zb +
      0.045 * b * (1 - zb) -
      Math.sin(m.fl) * 0.02 * zb * (1 - b),
    t = mantaTl(a),
    pod = pred < r && vedle < 0; // je nad křídlem nebo pod ním, ne až před mantou
  // jednou zvolené straně se drží, i když křídlo mávne kolem ní
  if (F.maT === undefined || T - F.maT > 0.5) F.maS = y >= (pod ? h : st) ? 1 : -1;
  F.maT = T;
  const s = F.maS,
    sam = !!F.filmCil, // rybu vedenou scénářem odsune jen skutečný dotyk
    kraj = s > 0 ? st + 0.41 * q + t : st - 0.31 * q - t,
    mek = sam ? 0 : ((kraj - y) * s + r) * K + 2,
    tvr = pod ? ((h - y) * s + t + r * (F.maly ? 0.6 : 0.9)) * K : 0;
  if (mek <= 0 && tvr <= 0) return null;
  const k = Math.max(0, mek) * (1 - Math.max(0, pred - r) / (pre + 0.1)) * (1 - Math.max(0, vedle) / 0.16);
  return {
    u: [M[4] / K, M[5] / K, M[6] / K].map((v) => v * s),
    mek: k,
    cele: Math.max(mek, tvr),
    tvr: Math.max(0, tvr),
  };
}
