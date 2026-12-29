// ---------- drobný život: vánoční červi, ježci, plži, krevety a stanice pyskouna čističe
const ANK = (() => {
  const f = new Float32Array(b64(DATA.trsy).buffer),
    A = [];
  for (let i = 0; i < f.length; i += 12)
    A.push({ p: [f[i], f[i + 1], f[i + 2]], O: f[i + 3], n: norm([f[i + 4], f[i + 5], f[i + 6]]) });
  return A;
})();
let sD = 77;
const dn = () => (sD = (sD * 16807) % 2147483647) / 2147483647; // vlastní náhoda: drobní obyvatelé bydlí pokaždé na stejném místě
const okolA = (p, r, f = () => true) =>
  ANK.filter((a) => Math.abs(a.p[1] - p[1]) < r && Math.hypot(a.p[0] - p[0], a.p[1] - p[1], a.p[2] - p[2]) < r && f(a));
// místo, na které divák opravdu vidí: nezakrývá ho skála ani žádný korál, ani až doroste
const odkryte = (a) => {
  const o = [-4, a.p[1] + 2, 79],
    d = norm(o.map((v, i) => v - a.p[i]));
  for (const t of [1.5, 3, 5, 8, 12, 18, 26]) {
    const q = a.p.map((v, i) => v + a.n[i] * 0.8 + d[i] * t);
    if (MZ(...q) < 0.3) return false;
    for (const c of KOR)
      if (
        Math.hypot(
          q[0] - c.p[0] - c.u[0] * c.r * 0.4,
          q[1] - c.p[1] - c.u[1] * c.r * 0.4,
          q[2] - c.p[2] - c.u[2] * c.r * 0.4,
        ) <
        c.r * (c.hl ? 1.05 : 0.95)
      )
        return false;
  }
  return true;
};
const sitD = (V, I) => {
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);
  [
    [3, 0],
    [3, 12],
    [4, 24],
  ].forEach(([n, o], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o);
  });
  const e = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return { va, m: I.length, t: gl.UNSIGNED_SHORT, bu: [b, e] };
};
// rotační těleso z profilu [poloměr, výška]
const soustruh = (V, I, P, m, e) => {
  const b = V.length / 10;
  P.forEach(([r, y], i) => {
    const q = P[Math.max(0, i - 1)],
      w = P[Math.min(P.length - 1, i + 1)],
      n = norm([w[1] - q[1], -(w[0] - q[0]), 0]);
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * 6.28319;
      V.push(
        Math.cos(a) * r,
        y,
        Math.sin(a) * r,
        Math.cos(a) * n[0],
        n[1],
        Math.sin(a) * n[0],
        i / (P.length - 1),
        j / m,
        0,
        e,
      );
    }
  });
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const a = b + i * (m + 1) + j;
      I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
    }
};
const SIT = {};
{
  const V = [],
    I = [];
  for (const s of [-1, 1]) {
    const n = 120,
      b = V.length / 10,
      ot = 4.6;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        a = t * ot * 6.283 * s,
        R = 0.66 * (1 - t * 0.86);
      for (let h = 0; h < 3; h++) {
        const r = 0.05 + ((R - 0.05) * h) / 2;
        V.push(
          Math.cos(a) * r + s * 0.52,
          0.25 + t * 1.55 + h * 0.035,
          Math.sin(a) * r,
          Math.cos(a) * 0.35,
          0.9,
          Math.sin(a) * 0.35,
          t,
          h / 2,
          s,
          1,
        );
      }
    }
    for (let i = 0; i < n; i++)
      for (let h = 0; h < 2; h++) {
        const q = b + i * 3 + h;
        I.push(q, q + 3, q + 1, q + 1, q + 3, q + 4);
      }
  }
  soustruh(
    V,
    I,
    [
      [0.42, -0.5],
      [0.36, -0.1],
      [0.3, 0.14],
      [0.2, 0.16],
    ],
    10,
    0,
  );
  SIT.cerv = sitD(V, I);
}
{
  const V = [],
    I = [];
  soustruh(
    V,
    I,
    Array.from({ length: 11 }, (_, i) => {
      const a = -1.35 + (i / 10) * 2.92;
      return [Math.max(0.001, Math.cos(a)), Math.sin(a) * 0.72];
    }),
    20,
    0,
  ); // řitní váček nahoře
  soustruh(
    V,
    I,
    [
      [0.15, 0.69],
      [0.135, 0.79],
      [0.085, 0.86],
      [0.001, 0.885],
    ],
    14,
    0,
  );
  // pětičetná souměrnost: v pěti širokých pásech řady dlouhých trnů, v pěti úzkých jen krátké; uprostřed úzkého pásu zůstává holý pruh s modrou linkou
  const trn = (th, y, z) => {
    const r = Math.sqrt(1 - y * y),
      d = [Math.cos(th) * r, y, Math.sin(th) * r],
      b = V.length / 10;
    for (let j = 0; j < 4; j++) for (const w of [-1, 1]) V.push(...d, ...d, j / 3, w, z, 1);
    for (let j = 0; j < 3; j++) {
      const q = b + j * 2;
      I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  };
  for (let m = 0; m < 5; m++) {
    const st = m * 1.25664;
    [-0.4, -0.14, 0.14, 0.4].forEach((u, c) => {
      for (let h = 0; h < 8; h++) {
        const n = m * 32 + c * 8 + h,
          y = -0.4 + (h + (c % 2) * 0.5) * 0.17;
        trn(st + u + Math.sin(n * 12.9) * 0.05, y + Math.sin(n * 7.3) * 0.04, (n * 0.618) % 1);
      }
    });
    for (const u of [-0.11, 0.11])
      for (let h = 0; h < 9; h++) {
        const n = m * 18 + (u > 0 ? 9 : 0) + h;
        trn(st + 0.62832 + u, -0.52 + h * 0.17, -1.1 + 0.35 * ((n * 0.618) % 1));
      }
  }
  SIT.jezek = sitD(V, I);
}
{
  const V = [],
    I = [],
    P = [
      [0.001, 1.22],
      [0.09, 1.12],
    ];
  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    P.push([0.09 + t * 0.72 + 0.03 * Math.abs(Math.sin(t * 15.7)), 1.12 - t * 1.02]);
  }
  P.push([0.62, 0.03], [0.001, 0.02]);
  soustruh(V, I, P, 24, 0);
  soustruh(
    V,
    I,
    [
      [0.001, 0.1],
      [0.5, 0.08],
      [0.78, 0.02],
      [0.7, -0.05],
      [0.001, -0.06],
    ],
    16,
    1,
  );
  SIT.plz = sitD(V, I);
}
{
  const V = [],
    I = [],
    n = 26,
    m = 10;
  const os = (t) => {
      const a = t < 0.45 ? 0 : (t - 0.45) * 2.3;
      return [
        1.55 - t * 3.0 + (t > 0.45 ? (t - 0.45) * (t - 0.45) * 1.2 : 0),
        0.62 + 0.16 * Math.sin(t * 3.1) - Math.pow(Math.max(0, t - 0.45), 2) * 1.7,
      ];
    },
    R = (t) => (t < 0.1 ? 0.05 + t * 2.0 : 0.25 + 0.07 * Math.sin(t * 5) - 0.2 * Math.pow(t, 2.6));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      c = os(t),
      q = os(Math.min(1, t + 0.02)),
      w = os(Math.max(0, t - 0.02)),
      T_ = norm([q[0] - w[0], q[1] - w[1], 0]),
      u = [T_[1], -T_[0], 0].map((x) => -x),
      r = Math.max(0.02, R(t)) * (1 + 0.05 * Math.sin(t * 44) * (t > 0.4 ? 1 : 0));
    for (let j = 0; j <= m; j++) {
      const a = (j / m) * 6.283,
        cx = Math.cos(a),
        sx = Math.sin(a),
        s = u[1] < 0 ? -1 : 1,
        N = [u[0] * cx * s, u[1] * cx * s, sx];
      V.push(c[0] + N[0] * r, c[1] + N[1] * r * 1.1, N[2] * r * 0.8, ...N, t, cx, 0, 0);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      const a = i * (m + 1) + j;
      I.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2);
    }
  const stu = (A, typ, s, w) => {
    const b = V.length / 10;
    A.forEach((p, i) => {
      for (const z of [-1, 1]) V.push(...p, 0, 1, 0, i / (A.length - 1), z * w, s, typ);
    });
    for (let i = 0; i < A.length - 1; i++) {
      const q = b + i * 2;
      I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  };
  for (let k = 0; k < 6; k++) {
    const z = k % 2 ? 1 : -1,
      q = k >> 1,
      A = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      A.push([
        1.5 + t * (2.6 - q * 1.3),
        0.72 + t * (1.1 + q * 0.5) - t * t * (0.9 + q * 0.2),
        z * (0.08 + t * (0.7 + q * 0.8)),
      ]);
    }
    stu(A, 1, k * 0.37, 0.022);
  }
  for (let k = 0; k < 10; k++) {
    const z = k % 2 ? 1 : -1,
      x = 1.0 - (k >> 1) * 0.26;
    stu(
      [
        [x, 0.5, z * 0.1],
        [x + 0.12, 0.52, z * 0.42],
        [x + 0.05, 0.02, z * 0.56],
      ],
      2,
      k * 0.31,
      0.03,
    );
  }
  for (const z of [-1, 0, 1])
    stu(
      [
        [-1.42, 0.2, z * 0.05],
        [-1.75, 0.1, z * 0.18],
        [-1.98, 0.08, z * 0.26],
      ],
      3,
      z,
      0.13,
    );
  SIT.kreveta = sitD(V, I);
}
const pDro = prog(
  HL +
    `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP,uMF;
uniform int uTyp;
uniform vec4 uA;
out vec3 P,N,Q;
out vec4 E;
void main(){
  vec3 p=aP,n=aN;
  E=aE;
  Q=aP;
  float k=length(uMF[1].xyz);
  vec3 c=uMF[3].xyz,pr=transpose(mat3(uMF))*proud(c,.4)/(k*k);
  if(uTyp==0&&aE.w>.5){
    float e=uA.x;
    p.xz=vec2(aE.z*.52,0.)*mix(.3,1.,e)+(p.xz-vec2(aE.z*.52,0.))*mix(.12,1.,e);
    p.y=mix(-.35,p.y,e);
    p+=pr*vec3(1.,0.,1.)*.16*aE.x*e;
  }
  if(uTyp==1&&aE.w>.5){
    vec3 d=normalize(aP+.13*sin(uT*vec3(.7,.5,.6)+aE.z*vec3(41.,67.,23.))+pr*.10);
    float L=(2.7+1.9*aE.z)*mix(.55,1.,smoothstep(-.3,.5,aP.y))*uA.x;
    vec3 w=(uMF*vec4(d*(.8+aE.x*L),1.)).xyz,wd=normalize(mat3(uMF)*d),q=normalize(cross(wd,uOko-w));
    P=w+q*aE.y*k*.052*(1.-.82*aE.x);
    N=normalize(cross(q,wd));
    gl_Position=uVP*vec4(P,1.);
    return;
  }
  if(uTyp==3){
    p.y+=.05*sin(uT*1.1+uA.y);
    if(aE.w>.5&&aE.w<1.5){
      float t=aE.x;
      p+=t*t*vec3(.15*sin(uT*1.3+aE.z*9.+uA.y),.42*sin(uT*.9+aE.z*17.+uA.y),.40*sin(uT*1.1+aE.z*23.))+pr*t*t*.5;
    }
    if(aE.w>.5){
      vec3 w=(uMF*vec4(p,1.)).xyz,
        q=normalize(cross(normalize(mat3(uMF)*(aE.w<1.5?vec3(1.,.3,aP.z):vec3(-.2,1.,.3))),uOko-w));
      P=w+q*aE.y*k;
      N=normalize(uOko-w);
      gl_Position=uVP*vec4(P,1.);
      return;
    }
  }
  vec4 w=uMF*vec4(p,1.);
  P=w.xyz;
  N=normalize(mat3(uMF)*n);
  gl_Position=uVP*w;
}`,
  HL +
    `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform int uTyp;
uniform vec4 uA;
uniform vec3 uC1,uC2;
uniform sampler2D uHl,uPa;
uniform vec2 uPosun,uRoz;
uniform mat4 uVPc;` +
    VODA +
    STIN +
    FILM +
    `
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  if(z.z>textureLod(uHl,z.xy,0.).r+(uTyp==1?2e-5:8e-6))discard;
  if(celyMaska(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uOko-P);
  if(dot(n,v)<0.)n=-n;
  vec3 a=vec3(.5);
  float ao=1.,pru=0.,le=.05;
  if(uTyp==0){
    if(E.w>.5){
      float f=abs(fract(E.x*4.6*17.)-.5)*2.;
      if(E.y>.42&&f<.34*smoothstep(.42,1.,E.y))discard;
      a=mix(uC1,uC2,smoothstep(.25,.95,E.y));
      a=mix(a,vec3(.85,.86,.82),smoothstep(.62,.72,E.y)*smoothstep(.86,.76,E.y)*.55);
      ao=mix(.45,1.,E.y)*mix(.6,1.,E.x);
      pru=.6;
    } else a=vec3(.42,.36,.30);
  } else if(uTyp==1){
    if(E.w>.5){
      a=mix(vec3(.010,.008,.014),vec3(.035,.026,.05),step(.5,fract(E.x*7.))*.5);
      le=.16;
    } else{
      a=vec3(.012,.010,.016);
      float r=length(Q.xz),an=atan(Q.z,Q.x)/6.2832*5.;
      a=mix(a,vec3(.75,.30,.03),smoothstep(.05,.02,abs(r-.17))*step(0.,Q.y));
      a=mix(a,vec3(.10,.35,.95),smoothstep(.10,.03,abs(fract(an)-.5))*smoothstep(.25,.4,r)*step(0.,Q.y));
      a=mix(a,vec3(.85),smoothstep(.075,.05,length(vec2((fract(an+.5)-.5)*1.1*r,r-.50)))*step(0.,Q.y));
    }
  } else if(uTyp==2){
    if(E.w<.5){
      float p=E.y*11.+E.x*2.6;
      a=mix(vec3(.62,.55,.45),vec3(.34,.075,.055),smoothstep(.35,.5,abs(fract(p)-.5)+.12*sin(E.x*60.)));
      a=mix(a,vec3(.16,.13,.07),.45*smoothstep(.2,1.,sin(E.x*9.+E.y*20.)*.5+.5));
      ao=.65+.35*abs(sin(E.x*15.7));
    } else a=vec3(.15,.13,.10);
  } else{
    if(E.w<.5){
      float h=E.y;
      a=mix(vec3(.62,.42,.22),vec3(.70,.035,.02),smoothstep(-.05,.35,h));
      a=mix(a,vec3(.88,.86,.82),smoothstep(.86,.93,h));
      a*=.82+.18*sin(E.x*50.)*step(.4,E.x)+.05;
      if(E.x>.07&&E.x<.115&&abs(h-.35)<.22)a=vec3(.01);
      pru=.35;
      le=.14;
    } else if(E.w<1.5){
      a=vec3(.86,.86,.84);
      pru=.4;
    } else if(E.w<2.5)a=vec3(.72,.46,.28);
    else{
      a=mix(vec3(.66,.05,.03),vec3(.88),step(.55,E.x));
    }
  }
  float nl=dot(n,uS);
  vec3 sl=uSl*stinM(P+n*.12)*kaust(P,1.2);
  vec3 c=a*(sl*max((nl+.25)/1.56,0.)+okoli(n))*ao+a*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*pru;
  vec3 h=normalize(v+uS);
  c+=(sl*pow(max(dot(n,h),0.),40.)+okoli(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.8)*le;
  c*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  o=vec4(film(mlha(c,P)+texture(uPa,q).rgb*min(length(P-uOko)*.0008,1.),q),1.);
}`,
  'drobný život',
);
const matD = (p, n, ot, k) => {
  const q = Math.abs(n[1]) < 0.95 ? norm(cross([0, 1, 0], n)) : [1, 0, 0],
    z = cross(q, n),
    C = Math.cos(ot),
    S = Math.sin(ot),
    X = q.map((v, i) => v * C + z[i] * S),
    Z = cross(X, n);
  return new Float32Array([...X.map((v) => v * k), 0, ...n.map((v) => v * k), 0, ...Z.map((v) => v * k), 0, ...p, 1]);
};
// ---- kde kdo bydlí
const CB = [
  [
    [0.05, 0.12, 0.62],
    [0.12, 0.42, 0.95],
  ],
  [
    [0.8, 0.46, 0.02],
    [0.95, 0.72, 0.1],
  ],
  [
    [0.62, 0.06, 0.05],
    [0.9, 0.22, 0.1],
  ],
  [
    [0.72, 0.72, 0.7],
    [0.9, 0.88, 0.84],
  ],
  [
    [0.3, 0.06, 0.42],
    [0.62, 0.3, 0.85],
  ],
];
const CERVI = (() => {
  const u = b64(DATA.tv.mozek),
    d = new DataView(u.buffer),
    n = d.getUint32(0, true),
    mer = d.getFloat32(8, true),
    B = [];
  for (let k = 0; k < n; k += 3) {
    const o = 20 + k * 20,
      p = [0, 2, 4].map((i) => (d.getInt16(o + i, true) / 32767) * mer);
    let a = d.getInt8(o + 8) / 127,
      b = d.getInt8(o + 9) / 127;
    const z = 1 - Math.abs(a) - Math.abs(b);
    if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
    B.push([p, norm([a, b, z])]);
  }
  const G = [];
  for (const c of KOR)
    if (c.jm == 'mozek') {
      const w = [];
      for (let i = 0; i < 900 && w.length < 7; i++) {
        const [q, m] = B[(dn() * B.length) | 0],
          M = c.M || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
          k = Math.hypot(M[0], M[1], M[2]) || 1,
          N = [0, 1, 2].map((j) => (M[j] * m[0] + M[4 + j] * m[1] + M[8 + j] * m[2]) / k);
        if (N[2] < 0.3 || N[1] < -0.25 || w.some((x) => Math.hypot(...x.q.map((v, j) => v - q[j])) < 2.3)) continue;
        w.push({ q, m, ot: dn() * 6.28, k: 0.76 + dn() * 0.46, b: CB[(dn() * CB.length) | 0], e: 1, s: 0, f: dn() });
      }
      G.push({ c, w, den: c.den + 5 });
    }
  for (const [x, y] of [
    [-15, -12],
    [2, -22],
    [-22, -46],
    [8, -50],
    [-8, -92],
  ]) {
    const o = okolA([x, y, 4], 11, (a) => a.O > 0.72 && a.n[2] > 0.45 && a.p[2] > -12 && odkryte(a));
    const w = [];
    for (let i = 0; i < 80 && w.length < 4 && o.length; i++) {
      const a = o[(dn() * o.length) | 0];
      if (w.some((q) => Math.hypot(...q.p.map((v, j) => v - a.p[j])) < 2.4)) continue;
      w.push({
        p: a.p,
        n: a.n,
        ot: dn() * 6.28,
        k: 0.74 + dn() * 0.42,
        b: CB[(dn() * CB.length) | 0],
        e: 1,
        s: 0,
        f: dn(),
      });
    }
    if (w.length) G.push({ w, den: 7 + G.length * 3 });
  }
  return G;
})();
let cervDen = -1;
const cervUmisti = () => {
  cervDen = DNU;
  for (const g of CERVI) {
    g.je = DNU >= g.den && (!g.c || g.c.v);
    if (!g.je) continue;
    if (g.c) {
      const M = g.c.M,
        k = Math.hypot(M[0], M[1], M[2]);
      for (const w of g.w) {
        w.p = [0, 1, 2].map((j) => M[j] * w.q[0] + M[4 + j] * w.q[1] + M[8 + j] * w.q[2] + M[12 + j]);
        w.n = norm([0, 1, 2].map((j) => (M[j] * w.m[0] + M[4 + j] * w.m[1] + M[8 + j] * w.m[2]) / k));
      }
    }
    for (const w of g.w) w.M = matD(w.p, norm(w.n.map((v, i) => v + [0, 0.25, 0.35][i])), w.ot, w.k);
    g.p = [0, 1, 2].map((j) => g.w.reduce((a, w) => a + w.p[j], 0) / g.w.length);
    g.rr = Math.max(...g.w.map((w) => Math.hypot(...w.p.map((v, j) => v - g.p[j])))) + 2;
  }
};
const cesta = (a, cil, krok, n, f = () => true) => {
  const C = [a];
  for (let i = 0; i < n; i++) {
    const t = C.at(-1),
      o = okolA(t.p, krok, (b) => !C.includes(b) && dot(b.n, t.n) > 0.2 && f(b));
    let b = null,
      bs = -1e9;
    for (const q of o) {
      const s = cil(q, a) - Math.hypot(...q.p.map((v, j) => v - t.p[j])) * 0.03;
      if (s > bs) {
        bs = s;
        b = q;
      }
    }
    if (!b || bs <= cil(t, a)) break;
    C.push(b);
  }
  return C;
};
const naCeste = (C, u) => {
  const D = [0];
  for (let i = 1; i < C.length; i++) D.push(D[i - 1] + Math.hypot(...C[i].p.map((v, j) => v - C[i - 1].p[j])));
  const s = u * D.at(-1);
  let i = 1;
  while (i < C.length - 1 && D[i] < s) i++;
  if (C.length < 2) return C[0];
  const t = ss(0, 1, (s - D[i - 1]) / (D[i] - D[i - 1] || 1));
  return { p: lerp(C[i - 1].p, C[i].p, t), n: norm(lerp(C[i - 1].n, C[i].n, t)), d: D.at(-1) };
};
// ježek má kolem sebe dlouhé trny: celý jejich dosah musí zůstat mimo korály, i dorostlé, a to po celé cestě. Měří se k vrcholům skutečných tvarů
const TRNY = (() => {
  const d0 = DNU,
    M = {},
    O = [];
  DNU = 199;
  rust();
  for (const c of KOR) {
    if (c.hl || c.jm == 'sasanka') {
      O.push({ p: c.hl ? [0, 4.5, 0] : c.p, r: c.r, B: [c.hl ? [0, 4.5, 0] : c.p], t: c.r });
      continue;
    }
    if (!M[c.jm]) {
      const u = b64(c.jm == 'koral' ? DATA.koral : DATA.tv[c.jm]),
        d = new DataView(u.buffer),
        n = d.getUint32(0, true),
        mer = d.getFloat32(8, true);
      M[c.jm] = [];
      for (let k = 0; k < n; k += 12)
        M[c.jm].push([0, 2, 4].map((i) => (d.getInt16(20 + k * 20 + i, true) / 32767) * mer));
    }
    const m = c.M,
      B = M[c.jm].map((q) => [0, 1, 2].map((j) => m[j] * q[0] + m[4 + j] * q[1] + m[8 + j] * q[2] + m[12 + j])),
      p = [0, 1, 2].map((j) => m[12 + j]);
    O.push({ p, r: Math.max(...B.map((q) => Math.hypot(...q.map((v, j) => v - p[j])))), B, t: 0 });
  }
  DNU = d0;
  rust();
  return O;
})();
const mimoKoraly = (a, k) => {
  const q = a.p.map((v, i) => v + a.n[i] * k * 0.55),
    R = k * 5;
  return TRNY.every(
    (c) =>
      Math.hypot(q[0] - c.p[0], q[1] - c.p[1], q[2] - c.p[2]) > c.r + R ||
      c.B.every((b) => {
        const x = b[0] - q[0],
          y = b[1] - q[1],
          z = b[2] - q[2];
        return Math.hypot(x, y, z) > R + c.t || x * a.n[0] + y * a.n[1] + z * a.n[2] < -1.2;
      }),
  );
};
// stanice čističe: vyvýšené, dobře viditelné místo, kam si ryby chodí pro očištění
const STAN = (() => {
  let b = null,
    bs = -1e9;
  for (const a of ANK) {
    const [x, y, z] = a.p;
    if (y > -4 || y < -26 || x < -22 || x > 6 || z < -6 || a.n[2] < 0.2 || a.n[1] < 0.2) continue;
    const q = a.p.map((v, i) => v + a.n[i] * 9 + (i == 2 ? 3 : 0)),
      s =
        a.O +
        a.n[1] * 0.5 +
        z * 0.02 +
        Math.min(8, odstup(...q)) * 0.12 +
        Math.min(16, Math.hypot(...a.p.map((v, i) => v - SAS.p[i]))) * 0.06;
    if (s > bs) {
      bs = s;
      b = a;
    }
  }
  return b;
})();
// kde má díry muréna (moray.js): tmavé kouty s tlustou skálou za sebou, volnou vodou před sebou a dobrým výhledem pro diváka
const DIRY = (() => {
  const K = [];
  for (const a of ANK) {
    if (a.O > 0.64 || a.n[2] < 0.2 || a.p[2] < -20 || a.p[1] > 4 || a.p[1] < -104 || a.p[0] < -16 || a.p[0] > 15)
      continue;
    if (MZ(...posun(a.p, a.n, -9)) > -3 || (STAN && vzdal(a.p, STAN.p) < 10) || vzdal(a.p, SAS.p) < 13 || !odkryte(a))
      continue;
    let b = null;
    for (const s of [-1, 1]) {
      const g = norm([s, 0.12, 0.42]),
        v = Math.min(...[6, 12, 18].map((t) => MZ(...posun(posun(a.p, a.n, 3.5), g, t))));
      if (a.p[0] + s * 21 < -26 || a.p[0] + s * 21 > 22) continue; // celý výpad musí zůstat v obraze
      if (!b || v > b.v) b = { g, v };
    }
    if (b && b.v > 2) K.push({ ...a, ...b, sk: Math.min(6, b.v) * 0.12 - a.O + a.n[2] * 0.3 });
  }
  const D = [];
  for (const a of K.sort((a, b) => b.sk - a.sk)) if (D.length < 5 && D.every((b) => vzdal(a.p, b.p) > 17)) D.push(a);
  return D.sort((a, b) => b.p[1] - a.p[1]).map((d, i) => ({ ...d, r: 2.9, f: i * 1.7 }));
})();
const JEZ_ODSTUP = 16; // před dírou, kde muréna vyhlíží, ježek nesedí ani tudy nechodí
// šest míst po stěně: co nejblíž zamýšlenému, ale s volným okolím a tak, aby bylo ježka vidět
const JEZCI = [
  [-14, -8],
  [8, -24],
  [-24, -38],
  [-6, -62],
  [6, -88],
  [-20, -108],
]
  .map(([x, y], i) => {
    const r = dn(),
      k = 0.9 + dn() * 0.2,
      ot = dn() * 6,
      volne = (a) => mimoKoraly(a, k) && DIRY.every((d) => vzdal(a.p, d.p) > JEZ_ODSTUP);
    const o = ANK.filter(
      (a) =>
        Math.abs(a.p[1] - y) < 14 &&
        Math.abs(a.p[0] - x) < 18 &&
        a.p[2] > -12 &&
        a.n[2] > 0.05 &&
        a.O < 0.6 &&
        volne(a) &&
        odkryte(a),
    )
      .sort((a, b) => a.O - b.O)
      .slice(0, 12);
    if (!o.length) return null;
    const a = o[(r * o.length) | 0];
    return {
      C: cesta(
        a,
        (q, z) =>
          q.O * 1.2 + q.n[1] * 0.5 + q.n[2] * 0.3 + Math.min(12, Math.hypot(...q.p.map((v, j) => v - z.p[j]))) * 0.09,
        4.2,
        7,
        volne,
      ),
      u: 0,
      k,
      ot,
      den: 8 + i * 5,
    };
  })
  .filter(Boolean);
const PLZI = [
  [-12, 2],
  [4, -10],
  [-18, -28],
  [10, -42],
  [-10, -58],
  [2, -78],
  [-16, -96],
]
  .map(([x, y], i) => {
    const o = okolA([x, y, 4], 12, (a) => a.O > 0.6 && a.n[2] > 0.1 && a.p[2] > -12 && odkryte(a));
    if (!o.length) return null;
    const a = o[(dn() * o.length) | 0];
    return {
      a,
      b: a,
      t: 1,
      L: 1,
      sm: [dn() - 0.5, dn() - 0.5, dn() - 0.5],
      k: 0.62 + dn() * 0.4,
      den: 4 + i * 4,
      p: a.p,
      n: a.n,
      ot: 0,
    };
  })
  .filter(Boolean);
const KREV = STAN
  ? (() => {
      const o = okolA(STAN.p, 17, (a) => a.n[1] > 0.25 && a.n[2] > 0.05 && a.O > 0.5 && a.p[2] > -8 && odkryte(a)).sort(
        (a, b) => Math.hypot(...a.p.map((v, i) => v - STAN.p[i])) - Math.hypot(...b.p.map((v, i) => v - STAN.p[i])),
      );
      const b = o[0] && o.find((a) => Math.hypot(...a.p.map((v, i) => v - o[0].p[i])) > 5);
      return [o[0], b].filter(Boolean);
    })().map((a, i) => ({ a, ot: i * 2.6 + 0.4, k: 0.8 - 0.12 * i, f: i * 3 }))
  : [];
// ---- co dělají
let plasi = null;
const drobLekni = (c) => {
  plasi = c;
};
function drobKrok(dt) {
  if (cervDen != DNU) cervUmisti();
  const noc = L.noc || 0,
    R_ = [...RYBY.filter((F) => !F.mimo), ...(HOST && HOST.p ? [HOST] : [])];
  for (const g of CERVI)
    if (g.je && Math.abs(g.p[1] - OKO[1]) < pasVidet(45)) {
      const bl = R_.filter((F) => {
        const m = g.rr + (F.dl || 18) + 6;
        return !daleko(F.p, g.p, m) && Math.hypot(...F.p.map((v, i) => v - g.p[i])) < m;
      });
      for (const w of g.w) {
        w.s -= dt;
        let lek = plasi && Math.hypot(...plasi.map((v, i) => v - w.p[i])) < 13;
        if (!lek)
          for (const F of bl) {
            const d = Math.hypot(...w.p.map((v, i) => v - F.p[i] - F.f[i] * (F.dl || 0) * 0.4));
            if (d < (F.dl || 16) * 0.62 + 2.6) {
              lek = true;
              break;
            }
          }
        if (lek) w.s = 2.5 + w.f * 5;
        const c = w.s > 0 ? 0 : 1;
        w.e += (c - w.e) * (1 - Math.exp(-dt * (c ? 0.75 + w.f * 0.5 : 26)));
      }
    }
  plasi = null;
  for (const J of JEZCI) {
    const c = ss(0.4, 0.8, noc);
    if (J.d === undefined) {
      J.u = c;
      J.d = 1;
    }
    J.u += (mez(-1, 1, (c - J.u) * 40) * dt) / 45;
  }
  for (const P of PLZI) {
    P.t += (dt * (0.05 + 0.06 * noc)) / Math.max(0.4, P.L);
    if (P.t >= 1) {
      P.a = P.b;
      P.p = P.a.p;
      let b = null,
        bs = -1e9;
      for (const q of okolA(
        P.a.p,
        3.6,
        (q) => q !== P.a && q.n[2] > -0.1 && dot(q.n, P.a.n) > 0.35 && (q.vid ??= odkryte(q)),
      )) {
        const d = q.p.map((v, i) => v - P.a.p[i]),
          l = Math.hypot(...d);
        if (l < 0.6) continue;
        const s = dot(d, P.sm) / l + q.O * 0.4 + rn() * 0.3;
        if (s > bs) {
          bs = s;
          b = q;
        }
      }
      if (b) {
        P.b = b;
        P.L = Math.hypot(...b.p.map((v, i) => v - P.a.p[i]));
        P.t = 0;
        P.sm = norm(
          P.sm.map(
            (v, i) =>
              v * 0.8 +
              ((b.p[i] - P.a.p[i]) / P.L) * 0.4 +
              (rn() - 0.5) * 0.5 -
              (P.a.p[i] - [-6, P.a.p[1], 0][i]) * 0.012,
          ),
        );
      } else {
        P.t = 0.2;
        P.L = 1;
        P.sm = norm(P.sm.map((v) => -v + (rn() - 0.5)));
      }
    } else {
      P.p = lerp(P.a.p, P.b.p, P.t);
      P.n = norm(lerp(P.a.n, P.b.n, P.t));
    }
  }
}
const OBD = (typ, p, rr, k) => ({ dro: typ, p, rr, d: { vel: 1 }, k: 1, ...k });
function drobSeznam() {
  const o = [],
    v = (p, r) => Math.abs(p[1] - OKO[1]) < pasVidet(24) + r;
  for (const g of CERVI) if (g.je && v(g.p, g.rr)) o.push(OBD(0, g.p, g.rr, { g }));
  for (const J of JEZCI)
    if (DNU >= J.den) {
      const q = naCeste(J.C, J.u),
        p = q.p.map((x, i) => x + q.n[i] * J.k * 0.55);
      if (v(p, 6)) o.push(OBD(1, p, J.k * 5.9, { M: matD(p, q.n, J.ot, J.k) }));
    }
  for (const P of PLZI)
    if (DNU >= P.den && v(P.p, 2))
      o.push(
        OBD(2, P.p, 1.7 * P.k + 0.3, {
          M: matD(
            P.p.map((x, i) => x - P.n[i] * 0.05),
            P.n,
            1 + P.den,
            P.k,
          ),
        }),
      );
  if (DNU >= 15)
    for (const K of KREV)
      if (v(K.a.p, 4))
        o.push(
          OBD(
            3,
            K.a.p.map((x, i) => x + K.a.n[i] * 0.5),
            4.4 * K.k,
            {
              M: matD(
                K.a.p.map((x, i) => x + K.a.n[i] * 0.3),
                norm(K.a.n.map((v, i) => v + [0, 0.9, 0.1][i])),
                K.ot + Math.sin(T * 0.13 + K.f) * 0.35,
                K.k,
              ),
              f: K.f,
            },
          ),
        );
  return [...o, ...neporSeznam()];
}
function drobKresli(s, F, pl) {
  if (F.dro > 3) return neporKresli(s, F, pl);
  gl.disable(gl.BLEND);
  sada(pDro, s, pl);
  un({ uTyp: F.dro });
  if (F.dro == 0) {
    for (const w of F.g.w) {
      un({ uMF: w.M, uA: [w.e, 0, 0, 0], uC1: w.b[0], uC2: w.b[1] });
      kresli(SIT.cerv);
    }
    return;
  }
  un({ uMF: F.M, uA: [1, F.f || 0, 0, 0] });
  kresli([0, SIT.jezek, SIT.plz, SIT.kreveta][F.dro]);
}
// ---------- skutečné chování: čistící stanice, hájení řas a noční úkryty
let KLI = null,
  kliT = 9,
  HON = null,
  honT = 16;
const CIST = () => RYBY.find((F) => F.cist),
  volny = (F) =>
    !F.doma &&
    !F.mlade &&
    !(F.drav && (F.n != 'kanic' || tedLovi(F))) &&
    !F.cist &&
    !F.odch &&
    !F.mimo &&
    !F.zr &&
    F.vol === undefined &&
    !F.klient &&
    !F.hon &&
    !F.usk;
const spolu = (F, G) =>
  (LOV && ((LOV.D === F && LOV.K === G) || (LOV.D === G && LOV.K === F))) ||
  (KLI && ((F.cist && KLI.F === G) || (G.cist && KLI.F === F)));
const vNoci = () => (L.noc || 0) > 0.6;
const cisteniZacni = (F, doba = 20) => {
  if (!F || !STAN) return false;
  if (KLI) {
    KLI.F.klient = false;
    KLI = null;
  }
  F.klient = true;
  F.ukr = null;
  F.usnul = false;
  KLI = { F, t: 0, do: doba, tam: false, yaw: Math.cos(F.yaw || 0) > 0 ? 0.18 : 2.96 };
  return true;
};
// Film: co čistič u klienta dělá, určuje scénář. 'bok' = projede mu po boku od ocasu k hlavě, 'tlama' = vpluje mu do tlamy
// a zase ven, 'tanec' = čeká na něj u stanice. Místo je dané časem, takže je v každém promítání stejné.
const cisteniFilm = (kde) => {
  if (!KLI) return;
  KLI.film = kde;
  KLI.ft = 0;
  const C = CIST();
  if (C && KLI.tam && kde != 'tanec') Object.assign(C, { p: mistoCistice(KLI, C), dr: [0, 0, 0], v: 0 });
};
const veFilmuCisti = (C, G) => !!(C.cist && KLI && KLI.F === G && KLI.film && KLI.film != 'tanec');
// kolik je klientova tlama otevřená: čistič má uvnitř klid, zavře se, až je venku
const tlamaKlienta = (t) => ss(1.2, 2.6, t) * ss(12.2, 11, t);
function mistoCistice(K, C) {
  const G = K.F,
    m = G.MF,
    k = G.d.vel * G.k,
    osa = (j) => [m[j] / k, m[j + 1] / k, m[j + 2] / k],
    strana = Math.sign(m[10] || 1),
    f = osa(0),
    u = osa(4),
    z = osa(8).map((v) => v * strana),
    t = K.ft,
    bod = (a, b, c) => G.p.map((v, i) => v + f[i] * a + u[i] * b + z[i] * c);
  if (K.film == 'tlama') {
    const ven = 1 - ss(2.6, 5, t) + ss(9.4, 11.4, t); // 1 = před tlamou, 0 = uvnitř
    return bod(
      cenich(G) + C.dl * lerp(-0.12, 1.3, ven),
      -0.07 * G.dl + 0.12 * Math.sin(t * 2.1) - 0.3 * ven,
      C.dl * 0.45 * ven,
    );
  }
  const s = mez(0, 1, t / 10.5) + 0.035 * Math.sin(t * 1.9);
  return bod(
    lerp(-0.3, 0.42, s) * G.dl,
    (0.05 * Math.sin(s * 9) + 0.17) * G.dl,
    1.05 * G.d.vel + 0.75 + 0.9 * Math.sin(Math.PI * mez(0, 1, s * 0.9 + 0.1)) + 0.14 * Math.sin(t * 5.2),
  );
}
function filmCistic(F, dt) {
  const G = KLI.F,
    c = mistoCistice(KLI, F),
    k = 1 - Math.exp(-dt * 5),
    tl = KLI.film == 'tlama',
    // do tlamy hlavou napřed a couvá ven; po boku pluje dopředu a mírně se ke klientovi natáčí
    y = tl ? G.yaw + Math.PI : G.yaw - 0.32 * Math.sign(G.MF[10] || 1);
  priprav(F);
  F.v = Math.min(6, (vzdal(c, F.p) / Math.max(dt, 1e-3)) * k) + 1.2;
  F.p = F.p.map((v, i) => v + (c[i] - v) * k);
  F.yaw = uhel(F.yaw + uhel(y - F.yaw) * (1 - Math.exp(-dt * 4)));
  F.vy = F.yaw;
  F.om = 0;
  F.pit = F.vp = (F.pit || 0) + ((tl ? 0 : 0.1 * Math.sin(KLI.ft * 1.4)) - (F.pit || 0)) * (1 - Math.exp(-dt * 3));
  F.f = [Math.cos(F.yaw) * Math.cos(F.pit), Math.sin(F.pit), Math.sin(F.yaw) * Math.cos(F.pit)];
}
function chovani(dt) {
  const C = CIST(),
    film = typeof FILM_BEZI != 'undefined' && FILM_BEZI,
    klid = !UVOD && !UKAZ && !VOLA && !vNoci() && BOUR < 0.5;
  if (!film) uskalyKrok(dt, klid);
  if (KLI) {
    KLI.t += dt;
    if (KLI.film) KLI.ft += dt;
    if (
      !klid ||
      seBoji(KLI.F) ||
      KLI.F.odch ||
      KLI.F.zr ||
      RYBY.indexOf(KLI.F) < 0 ||
      KLI.t > KLI.do ||
      (!KLI.tam && KLI.t > 18)
    ) {
      KLI.F.klient = false;
      KLI.F.cil = null;
      KLI = null;
      kliT = 28 + rn() * 45;
    }
  } else if (!film && C && STAN && klid && (kliT -= dt) < 0) {
    // na řadu jde ten, koho paraziti trápí nejvíc; čistá ryba nemá proč přijít
    const k = RYBY.filter(
      (F) => volny(F) && !F.ukr && F.po.paraziti > 0.3 && Math.hypot(...F.p.map((v, i) => v - STAN.p[i])) < 70,
    ).sort((a, b) => b.po.paraziti - a.po.paraziti)[0];
    if (k) {
      k.klient = true;
      KLI = { F: k, t: 0, do: 40, tam: false, yaw: Math.cos(k.yaw || 0) > 0 ? 0.18 : 2.96 };
    } else kliT = 6;
  }
  if (HON) {
    HON.t -= dt;
    if (HON.t < 0 || !klid || HON.A.zr || HON.G.zr || seBoji(HON.A) || seBoji(HON.G)) {
      HON.A.hon = HON.G.hon = null;
      HON.A.cil = HON.G.cil = null;
      HON = null;
      honT = 28 + rn() * 40;
    }
  } else if (!film && klid && (honT -= dt) < 0) {
    honT = 1;
    for (const A of RYBY)
      if (A.n == 'zluty' && volny(A) && !A.ukr) {
        const G = RYBY.find(
          (G) =>
            G !== A &&
            (G.n == 'zluty' || G.n == 'modry') &&
            volny(G) &&
            !G.ukr &&
            Math.hypot(...G.p.map((v, i) => v - A.p[i])) < 27,
        );
        if (G) {
          HON = { A, G, t: 2.4 + rn() * 1.4 };
          A.hon = 'lovi';
          G.hon = 'prcha';
          break;
        }
      }
  }
}
const kStanici = (F) => STAN.p.map((v, i) => v + STAN.n[i] * (F.dl * 0.95 + 3.5) + [0, 1.5, 4][i]);
// vrací true, když rybu právě vede některé z těchto chování
function zijChovani(F, dt) {
  if (F.cist) return (zijCistic(F, dt), true);
  if (F.klient && KLI) {
    const c = kStanici(F),
      l = Math.hypot(...c.map((v, i) => v - F.p[i]));
    if (!KLI.tam && l > 4) pluj(F, c, dt, mez(2, F.rych * 1.15, 1.5 + l * 0.4), { kUkolu: 1 });
    else {
      if (!KLI.tam) {
        KLI.tam = true;
        KLI.t = 0;
        if (!KLI.film) KLI.do = 11 + rn() * 7;
        if (typeof creatureCisteni == 'function') creatureCisteni(KLI.F, CIST());
      }
      visi(F, c, KLI.yaw, dt, 3, KLI.film ? 0.08 : 0.3);
      if (KLI.film == 'tlama') F.tlama = Math.max(F.tlama || 0, tlamaKlienta(KLI.ft));
    }
    pohon(F, dt, 1);
    return true;
  }
  if (F.hon && HON) {
    const A = HON.A,
      G = HON.G,
      d = norm(G.p.map((v, i) => v - A.p[i]));
    if (F === A)
      pluj(
        F,
        G.p.map((v, i) => v + G.f[i] * 2),
        dt,
        F.rych * 2.1,
        { kUkolu: 1 },
      );
    else
      pluj(
        F,
        F.p.map((v, i) => v + d[i] * 24 * (i == 1 ? 0.5 : 1) + (i == 0 ? -4 : 0)),
        dt,
        F.rych * 2.0,
        { kUkolu: 1 },
      );
    pohon(F, dt);
    return true;
  }
  if (F.usk && zijUskaly(F, dt)) return true;
  F.spi = (F.spi || 0) + ((F.ukr && F.usnul ? 1 : 0) - (F.spi || 0)) * (1 - Math.exp(-dt * 0.25));
  const kam = kUkrytu(F);
  if (!kam) {
    F.ukr = null;
    F.usnul = false;
    return false;
  }
  if (!F.ukr) F.ukr = ukryt(F);
  const c = F.ukr.p,
    l = vzdal(c, F.p);
  F.cil = c;
  F.pase = false;
  F.lhuta = 20;
  if (l > F.dl * 0.45 + (F.usnul || F.ukr.tam ? 5 : 2)) {
    F.usnul = F.ukr.tam = false;
    // nablízku a s volnou cestou míří rovnou dovnitř, jinak by kolem štěrbiny kroužila; kam se nedostane, tam to vzdá
    if (l < F.dl * 3.2 && volnaCesta(F, c)) mirNa(F, c);
    if ((F.ukr.t = (F.ukr.t || 0) + dt) > 20) F.ukr = null;
    pluj(F, c, dt, mez(1.2, F.rych * (kam == 2 ? 1.6 : 0.75), 1 + l * 0.3), { tesne: 1 });
  } else {
    F.ukr.tam = true;
    F.usnul = kam == 1;
    visi(F, c, F.ukr.yaw, dt, 1.6, 0.06);
  }
  pohon(F, dt, 0.2);
  return true;
}
// štěrbina, do které se ryba vejde; nejraději blízko a ve stínu skály
function ukryt(F) {
  let b = null,
    bs = -1e9;
  const vid = RYBY.filter((G) => G !== F && G.ukr && Math.abs(G.ukr.p[1] - OKO[1]) < 14).length < 2;
  for (let i = 0; i < 420; i++) {
    const a = ANK[(rn() * ANK.length) | 0];
    if (a.p[2] < -22 || a.p[1] < F.pasmo[0] - 6 || a.p[1] > F.pasmo[1] + 4 || a.n[2] < -0.1) continue;
    const p = a.p.map((v, k) => v + a.n[k] * F.dl * 0.62),
      o = odstup(...p);
    if (o < F.dl * 0.5 || o > F.dl * 0.95) continue;
    if (SAS.v && Math.hypot(...p.map((v, k) => v - SAS.p[k])) < 13 + F.dl) continue;
    if (RYBY.some((G) => G !== F && G.ukr && Math.hypot(...p.map((v, k) => v - G.ukr.p[k])) < (F.dl + G.dl) * 1.4))
      continue;
    const kryt = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
    ].reduce((s, d) => s + (odstup(...p.map((v, k) => v + d[k] * F.dl * 1.3)) < F.dl * 0.7 ? 1 : 0), 0);
    const s =
      kryt * 0.5 -
      a.O * 0.8 -
      Math.hypot(...p.map((v, k) => v - F.p[k])) * (vNoci() ? 0.014 : 0.045) + // ve dne se schová kousek od místa, kde je
      (vid && Math.abs(p[1] - OKO[1] + 2) < 13 && Math.abs(p[0] - OKO[0]) < 13 * Math.min(1.6, cv.width / cv.height)
        ? 0.9
        : 0);
    if (s > bs) {
      bs = s;
      b = p;
    }
  }
  return { p: b || [...F.p], yaw: Math.cos(F.yaw || 0) > 0 ? 0.25 + rn() * 0.3 : 2.6 + rn() * 0.3 };
}
// když se útes otevře v noci, ryby už spí na svých místech
function uspi() {
  for (const F of RYBY)
    if (!F.doma && !F.cist && !F.drav) {
      F.ukr = ukryt(F);
      F.p = [...F.ukr.p];
      priprav(F);
      F.yaw = F.vy = F.ukr.yaw;
      F.v = 0.3;
      F.usnul = true;
      F.spi = 1;
      F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
    }
  for (const h of HEJNA)
    if (!h.hlub)
      for (const F of h.F) {
        const p = hnizdo(h, F);
        if (p) {
          F.p = [...p];
          F.spi = 1;
        }
      }
}
// hejno spí mezi větvemi korálů, každá rybka má své místo
function hnizdo(h, F) {
  if (F.hn !== undefined && F.hnD == DNU) return F.hn;
  F.hnD = DNU;
  const K = KOR.filter((c) => c.v > 0.5 && (c.jm == 'koral' || c.jm == 'vetev') && c.p[1] > -34 && c.p[2] > -22);
  if (!K.length) return (F.hn = null);
  return (F.hn = vVetvich(K, (h.od || 0) + h.F.indexOf(F)));
}
// i-té místo mezi větvemi korálů K, rozdělené podle jejich velikosti
function vVetvich(K, i) {
  const v = K.map((c) => c.r * c.v * (c.hl ? 1.6 : 1)),
    S = v.reduce((a, b) => a + b, 0);
  let x = ((i * 0.618034) % 1) * S,
    j = 0;
  while (x > v[j] && j < K.length - 1) x -= v[j++];
  const c = K[j],
    a = i * 2.4,
    r = Math.sqrt((i * 0.755) % 1) * c.r * c.v * (c.hl ? 0.78 : 0.62),
    y = c.hl ? 6.2 + ((i * 0.37) % 1) * 3.2 : c.r * c.v * (0.62 + 0.3 * ((i * 0.37) % 1)),
    q = Math.abs(c.u[1]) < 0.95 ? norm(cross([0, 1, 0], c.u)) : [1, 0, 0],
    z = cross(q, c.u);
  return c.p.map((v, k) => v + c.u[k] * y + (q[k] * Math.cos(a) + z[k] * Math.sin(a)) * r);
}
function zijCistic(F, dt) {
  if (!STAN) return;
  const dom = STAN.p.map((v, i) => v + STAN.n[i] * 4.5 + (i == 2 ? 2 : 0));
  if (vNoci()) {
    visi(
      F,
      STAN.p.map((v, i) => v + STAN.n[i] * 1.9),
      0.3,
      dt,
      1.5,
    );
    pohon(F, dt, 0.1);
    return;
  }
  if (KLI && KLI.tam && KLI.film && KLI.film != 'tanec') filmCistic(F, dt);
  else if (KLI && KLI.tam && !KLI.film) {
    const G = KLI.F;
    F.ct = (F.ct || 0) - dt;
    if (F.ct < 0 || !F.cm) {
      F.ct = 2.2 + rn() * 2.2;
      F.cm = [(rn() * 1.7 - 0.75) * G.dl * 0.85, (rn() * 1.2 - 0.45) * G.dl * 0.42, rn() < 0.75 ? 1 : -1];
    }
    const m = G.MF,
      k = G.d.vel * G.k,
      r = 1.25 * G.d.vel + 0.95,
      c = [0, 1, 2].map(
        (i) => G.p[i] + (m[i] * F.cm[0] + m[4 + i] * F.cm[1] + m[8 + i] * F.cm[2] * r * Math.sign(m[10] || 1)) / k,
      ),
      l = Math.hypot(...c.map((v, i) => v - F.p[i]));
    if (l > 2.2) pluj(F, c, dt, mez(3, 11, 2.5 + l * 1.3), { kUkolu: 1, tesne: 1 });
    else visi(F, c, G.yaw + (F.cm[0] > 0 ? 2.7 : 0.4) + Math.sin(T * 5) * 0.12, dt, 5);
  } else {
    const z = KLI ? 1.5 : 1,
      c = [
        dom[0] + Math.sin(T * 0.55) * 5.5,
        dom[1] + 2 + Math.sin(T * 2.5) * 1.3 * z,
        dom[2] + Math.cos(T * 0.42) * 2.5,
      ];
    pluj(F, c, dt, mez(1.4, 8, Math.hypot(...c.map((v, i) => v - F.p[i])) * 1.1), { kUkolu: 1, tesne: 1 });
  }
  pohon(F, dt, 0.6);
}
osazeni();
if (vNoci()) {
  kamera();
  uspi();
}
if (EKO.zp > 0.1) {
  for (const F of RYBY) if (odchod(F)) F.odch = F.mimo = true;
  for (const h of HEJNA) for (const F of h.F) if (odchod(F, h)) F.mimo = true;
}
ukazPriprav();
if (H.has('prehlidka')) {
  const n = H.get('prehlidka').split(',');
  RYBY.length = 0;
  HEJNA.length = 0;
  n.forEach((j, i) => {
    const F = nova(j, {});
    F.p = [OKO ? 0 : 0, 0, 0];
    F.stat = i;
    RYBY.push(F);
  });
  zijRyba = (F, dt) => {
    const i = F.stat;
    F.p = [-14 + (i % 2) * 20, kam.y + 10 - (i >> 1) * 11, 30];
    priprav(F);
    F.f = norm([1, 0, 0.12]);
    F.v = 4;
    pohon(F, dt);
  };
}
