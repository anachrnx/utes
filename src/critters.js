// ---------- small life: Christmas tree worms, urchins, slugs, shrimps and the station of the cleaner wrasse
const REEF_DETAILS = (() => {
  const f = new Float32Array(b64(DATA.tufts).buffer),
    A = [];
  for (let i = 0; i < f.length; i += 12)
    A.push({ p: [f[i], f[i + 1], f[i + 2]], O: f[i + 3], n: norm([f[i + 4], f[i + 5], f[i + 6]]) });
  return A;
})();
let sD = 77;
const dn = () => (sD = (sD * 16807) % 2147483647) / 2147483647; // its own randomness: the small inhabitants live in the same place every time
const aroundA = (p, r, f = () => true) =>
  REEF_DETAILS.filter(
    (a) => Math.abs(a.p[1] - p[1]) < r && Math.hypot(a.p[0] - p[0], a.p[1] - p[1], a.p[2] - p[2]) < r && f(a),
  );
// a place the viewer really sees: neither rock nor any coral hides it, not even once it has grown
const uncovered = (a) => {
  const o = [-4, a.p[1] + 2, 79],
    d = norm(o.map((v, i) => v - a.p[i]));
  for (const t of [1.5, 3, 5, 8, 12, 18, 26]) {
    const q = a.p.map((v, i) => v + a.n[i] * 0.8 + d[i] * t);
    if (MZ(...q) < 0.3) return false;
    for (const c of CORALS)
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
const buildMesh = (V, I) => {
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
// solid of revolution from a profile [radius, height]
const lathe = (V, I, P, m, e) => {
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
const MESH = {};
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
  lathe(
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
  MESH.worm = buildMesh(V, I);
}
{
  const V = [],
    I = [];
  lathe(
    V,
    I,
    Array.from({ length: 11 }, (_, i) => {
      const a = -1.35 + (i / 10) * 2.92;
      return [Math.max(0.001, Math.cos(a)), Math.sin(a) * 0.72];
    }),
    20,
    0,
  ); // the anal sac on top
  lathe(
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
  // fivefold symmetry: rows of long spines in five wide bands, only short ones in five narrow bands; a bare strip with a blue line stays in the middle of a narrow band
  const spineAt = (th, y, z) => {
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
        spineAt(st + u + Math.sin(n * 12.9) * 0.05, y + Math.sin(n * 7.3) * 0.04, (n * 0.618) % 1);
      }
    });
    for (const u of [-0.11, 0.11])
      for (let h = 0; h < 9; h++) {
        const n = m * 18 + (u > 0 ? 9 : 0) + h;
        spineAt(st + 0.62832 + u, -0.52 + h * 0.17, -1.1 + 0.35 * ((n * 0.618) % 1));
      }
  }
  MESH.urchin = buildMesh(V, I);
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
  lathe(V, I, P, 24, 0);
  lathe(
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
  MESH.snail = buildMesh(V, I);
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
  const stationTask = (A, type, s, w) => {
    const b = V.length / 10;
    A.forEach((p, i) => {
      for (const z of [-1, 1]) V.push(...p, 0, 1, 0, i / (A.length - 1), z * w, s, type);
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
    stationTask(A, 1, k * 0.37, 0.022);
  }
  for (let k = 0; k < 10; k++) {
    const z = k % 2 ? 1 : -1,
      x = 1.0 - (k >> 1) * 0.26;
    stationTask(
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
    stationTask(
      [
        [-1.42, 0.2, z * 0.05],
        [-1.75, 0.1, z * 0.18],
        [-1.98, 0.08, z * 0.26],
      ],
      3,
      z,
      0.13,
    );
  MESH.shrimp = buildMesh(V, I);
}
const pSmall = prog(
  HL +
    `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP,uMF;
uniform int uKind;
uniform vec4 uA;
out vec3 P,N,Q;
out vec4 E;
void main(){
  vec3 p=aP,n=aN;
  E=aE;
  Q=aP;
  float k=length(uMF[1].xyz);
  vec3 c=uMF[3].xyz,pr=transpose(mat3(uMF))*currentAt(c,.4)/(k*k);
  if(uKind==0&&aE.w>.5){
    float e=uA.x;
    p.xz=vec2(aE.z*.52,0.)*mix(.3,1.,e)+(p.xz-vec2(aE.z*.52,0.))*mix(.12,1.,e);
    p.y=mix(-.35,p.y,e);
    p+=pr*vec3(1.,0.,1.)*.16*aE.x*e;
  }
  if(uKind==1&&aE.w>.5){
    vec3 d=normalize(aP+.13*sin(uT*vec3(.7,.5,.6)+aE.z*vec3(41.,67.,23.))+pr*.10);
    float L=(2.7+1.9*aE.z)*mix(.55,1.,smoothstep(-.3,.5,aP.y))*uA.x;
    vec3 w=(uMF*vec4(d*(.8+aE.x*L),1.)).xyz,wd=normalize(mat3(uMF)*d),q=normalize(cross(wd,uEye-w));
    P=w+q*aE.y*k*.052*(1.-.82*aE.x);
    N=normalize(cross(q,wd));
    gl_Position=uVP*vec4(P,1.);
    return;
  }
  if(uKind==3){
    p.y+=.05*sin(uT*1.1+uA.y);
    if(aE.w>.5&&aE.w<1.5){
      float t=aE.x;
      p+=t*t*vec3(.15*sin(uT*1.3+aE.z*9.+uA.y),.42*sin(uT*.9+aE.z*17.+uA.y),.40*sin(uT*1.1+aE.z*23.))+pr*t*t*.5;
    }
    if(aE.w>.5){
      vec3 w=(uMF*vec4(p,1.)).xyz,
        q=normalize(cross(normalize(mat3(uMF)*(aE.w<1.5?vec3(1.,.3,aP.z):vec3(-.2,1.,.3))),uEye-w));
      P=w+q*aE.y*k;
      N=normalize(uEye-w);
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
uniform int uKind;
uniform vec4 uA;
uniform vec3 uC1,uC2;
uniform sampler2D uDepth,uPa;
uniform vec2 uShift,uRes;
uniform mat4 uVPc;` +
    WATER +
    SHADOW +
    FILM +
    `
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  if(z.z>textureLod(uDepth,z.xy,0.).r+(uKind==1?2e-5:8e-6))discard;
  if(wholeMask(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uEye-P);
  if(dot(n,v)<0.)n=-n;
  vec3 a=vec3(.5);
  float ao=1.,translucency=0.,le=.05;
  if(uKind==0){
    if(E.w>.5){
      float f=abs(fract(E.x*4.6*17.)-.5)*2.;
      if(E.y>.42&&f<.34*smoothstep(.42,1.,E.y))discard;
      a=mix(uC1,uC2,smoothstep(.25,.95,E.y));
      a=mix(a,vec3(.85,.86,.82),smoothstep(.62,.72,E.y)*smoothstep(.86,.76,E.y)*.55);
      ao=mix(.45,1.,E.y)*mix(.6,1.,E.x);
      translucency=.6;
    } else a=vec3(.42,.36,.30);
  } else if(uKind==1){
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
  } else if(uKind==2){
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
      translucency=.35;
      le=.14;
    } else if(E.w<1.5){
      a=vec3(.86,.86,.84);
      translucency=.4;
    } else if(E.w<2.5)a=vec3(.72,.46,.28);
    else{
      a=mix(vec3(.66,.05,.03),vec3(.88),step(.55,E.x));
    }
  }
  float nl=dot(n,uS);
  vec3 sl=uSl*shadowM(P+n*.12)*causticAmount(P,1.2);
  vec3 c=a*(sl*max((nl+.25)/1.56,0.)+surroundings(n))*ao+a*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*translucency;
  vec3 h=normalize(v+uS);
  c+=(sl*pow(max(dot(n,h),0.),40.)+surroundings(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.8)*le;
  c*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  o=vec4(film(fog(c,P)+texture(uPa,q).rgb*min(length(P-uEye)*.0008,1.),q),1.);
}`,
  'small life',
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
// ---- who lives where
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
const WORMS = (() => {
  const u = b64(DATA.tv.brain),
    d = new DataView(u.buffer),
    n = d.getUint32(0, true),
    scale = d.getFloat32(8, true),
    B = [];
  for (let k = 0; k < n; k += 3) {
    const o = 20 + k * 20,
      p = [0, 2, 4].map((i) => (d.getInt16(o + i, true) / 32767) * scale);
    let a = d.getInt8(o + 8) / 127,
      b = d.getInt8(o + 9) / 127;
    const z = 1 - Math.abs(a) - Math.abs(b);
    if (z < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
    B.push([p, norm([a, b, z])]);
  }
  const G = [];
  for (const c of CORALS)
    if (c.kind == 'brain') {
      const w = [];
      for (let i = 0; i < 900 && w.length < 7; i++) {
        const [q, m] = B[(dn() * B.length) | 0],
          M = c.M || [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
          k = Math.hypot(M[0], M[1], M[2]) || 1,
          N = [0, 1, 2].map((j) => (M[j] * m[0] + M[4 + j] * m[1] + M[8 + j] * m[2]) / k);
        if (N[2] < 0.3 || N[1] < -0.25 || w.some((x) => Math.hypot(...x.q.map((v, j) => v - q[j])) < 2.3)) continue;
        w.push({ q, m, ot: dn() * 6.28, k: 0.76 + dn() * 0.46, b: CB[(dn() * CB.length) | 0], e: 1, s: 0, f: dn() });
      }
      G.push({ c, w, day: c.day + 5 });
    }
  for (const [x, y] of [
    [-15, -12],
    [2, -22],
    [-22, -46],
    [8, -50],
    [-8, -92],
  ]) {
    const o = aroundA([x, y, 4], 11, (a) => a.O > 0.72 && a.n[2] > 0.45 && a.p[2] > -12 && uncovered(a));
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
    if (w.length) G.push({ w, day: 7 + G.length * 3 });
  }
  return G;
})();
let wormDay = -1;
const placeWorm = () => {
  wormDay = DAYS;
  for (const g of WORMS) {
    g.is = DAYS >= g.day && (!g.c || g.c.v);
    if (!g.is) continue;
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
const filePath = (a, target, step, n, f = () => true) => {
  const C = [a];
  for (let i = 0; i < n; i++) {
    const t = C.at(-1),
      o = aroundA(t.p, step, (b) => !C.includes(b) && dot(b.n, t.n) > 0.2 && f(b));
    let b = null,
      bs = -1e9;
    for (const q of o) {
      const s = target(q, a) - Math.hypot(...q.p.map((v, j) => v - t.p[j])) * 0.03;
      if (s > bs) {
        bs = s;
        b = q;
      }
    }
    if (!b || bs <= target(t, a)) break;
    C.push(b);
  }
  return C;
};
const onTheWay = (C, u) => {
  const D = [0];
  for (let i = 1; i < C.length; i++) D.push(D[i - 1] + Math.hypot(...C[i].p.map((v, j) => v - C[i - 1].p[j])));
  const s = u * D.at(-1);
  let i = 1;
  while (i < C.length - 1 && D[i] < s) i++;
  if (C.length < 2) return C[0];
  const t = ss(0, 1, (s - D[i - 1]) / (D[i] - D[i - 1] || 1));
  return { p: lerp(C[i - 1].p, C[i].p, t), n: norm(lerp(C[i - 1].n, C[i].n, t)), d: D.at(-1) };
};
// an urchin has long spines around it: their whole reach has to stay outside the corals, grown ones too, along its whole path. It is measured to the vertices of the real shapes
const SPINES = (() => {
  const d0 = DAYS,
    M = {},
    O = [];
  DAYS = 199;
  growth();
  for (const c of CORALS) {
    if (c.hl || c.kind == 'anemone') {
      O.push({ p: c.hl ? [0, 4.5, 0] : c.p, r: c.r, B: [c.hl ? [0, 4.5, 0] : c.p], t: c.r });
      continue;
    }
    if (!M[c.kind]) {
      const u = b64(c.kind == 'coral' ? DATA.coral : DATA.tv[c.kind]),
        d = new DataView(u.buffer),
        n = d.getUint32(0, true),
        scale = d.getFloat32(8, true);
      M[c.kind] = [];
      for (let k = 0; k < n; k += 12)
        M[c.kind].push([0, 2, 4].map((i) => (d.getInt16(20 + k * 20 + i, true) / 32767) * scale));
    }
    const m = c.M,
      B = M[c.kind].map((q) => [0, 1, 2].map((j) => m[j] * q[0] + m[4 + j] * q[1] + m[8 + j] * q[2] + m[12 + j])),
      p = [0, 1, 2].map((j) => m[12 + j]);
    O.push({ p, r: Math.max(...B.map((q) => Math.hypot(...q.map((v, j) => v - p[j])))), B, t: 0 });
  }
  DAYS = d0;
  growth();
  return O;
})();
const awayFromCorals = (a, k) => {
  const q = a.p.map((v, i) => v + a.n[i] * k * 0.55),
    R = k * 5;
  return SPINES.every(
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
// cleaning station: a raised, clearly visible place where fish come to be cleaned
const STATIONS = (() => {
  let b = null,
    bs = -1e9;
  for (const a of REEF_DETAILS) {
    const [x, y, z] = a.p;
    if (y > -4 || y < -26 || x < -22 || x > 6 || z < -6 || a.n[2] < 0.2 || a.n[1] < 0.2) continue;
    const q = a.p.map((v, i) => v + a.n[i] * 9 + (i == 2 ? 3 : 0)),
      s =
        a.O +
        a.n[1] * 0.5 +
        z * 0.02 +
        Math.min(8, clearance(...q)) * 0.12 +
        Math.min(16, Math.hypot(...a.p.map((v, i) => v - ANEMONE.p[i]))) * 0.06;
    if (s > bs) {
      bs = s;
      b = a;
    }
  }
  return b;
})();
// where the moray (moray.js) has its holes: dark corners with thick rock behind, open water in front and a good view for the viewer
const HOLES = (() => {
  const K = [];
  for (const a of REEF_DETAILS) {
    if (a.O > 0.64 || a.n[2] < 0.2 || a.p[2] < -20 || a.p[1] > 4 || a.p[1] < -104 || a.p[0] < -16 || a.p[0] > 15)
      continue;
    if (
      MZ(...addScaled(a.p, a.n, -9)) > -3 ||
      (STATIONS && dist(a.p, STATIONS.p) < 10) ||
      dist(a.p, ANEMONE.p) < 13 ||
      !uncovered(a)
    )
      continue;
    let b = null;
    for (const s of [-1, 1]) {
      const g = norm([s, 0.12, 0.42]),
        v = Math.min(...[6, 12, 18].map((t) => MZ(...addScaled(addScaled(a.p, a.n, 3.5), g, t))));
      if (a.p[0] + s * 21 < -26 || a.p[0] + s * 21 > 22) continue; // the whole lunge has to stay in the picture
      if (!b || v > b.v) b = { g, v };
    }
    if (b && b.v > 2) K.push({ ...a, ...b, sk: Math.min(6, b.v) * 0.12 - a.O + a.n[2] * 0.3 });
  }
  const D = [];
  for (const a of K.sort((a, b) => b.sk - a.sk)) if (D.length < 5 && D.every((b) => dist(a.p, b.p) > 17)) D.push(a);
  return D.sort((a, b) => b.p[1] - a.p[1]).map((d, i) => ({ ...d, r: 2.9, f: i * 1.7 }));
})();
const URCHIN_GAP = 16; // no urchin sits or walks in front of a hole where the moray looks out
// six places on the wall: as close to the intended one as possible, but with free surroundings and so that the urchin can be seen
const URCHINS = [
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
      free = (a) => awayFromCorals(a, k) && HOLES.every((d) => dist(a.p, d.p) > URCHIN_GAP);
    const o = REEF_DETAILS.filter(
      (a) =>
        Math.abs(a.p[1] - y) < 14 &&
        Math.abs(a.p[0] - x) < 18 &&
        a.p[2] > -12 &&
        a.n[2] > 0.05 &&
        a.O < 0.6 &&
        free(a) &&
        uncovered(a),
    )
      .sort((a, b) => a.O - b.O)
      .slice(0, 12);
    if (!o.length) return null;
    const a = o[(r * o.length) | 0];
    return {
      C: filePath(
        a,
        (q, z) =>
          q.O * 1.2 + q.n[1] * 0.5 + q.n[2] * 0.3 + Math.min(12, Math.hypot(...q.p.map((v, j) => v - z.p[j]))) * 0.09,
        4.2,
        7,
        free,
      ),
      u: 0,
      k,
      ot,
      day: 8 + i * 5,
    };
  })
  .filter(Boolean);
const SNAILS = [
  [-12, 2],
  [4, -10],
  [-18, -28],
  [10, -42],
  [-10, -58],
  [2, -78],
  [-16, -96],
]
  .map(([x, y], i) => {
    const o = aroundA([x, y, 4], 12, (a) => a.O > 0.6 && a.n[2] > 0.1 && a.p[2] > -12 && uncovered(a));
    if (!o.length) return null;
    const a = o[(dn() * o.length) | 0];
    return {
      a,
      b: a,
      t: 1,
      L: 1,
      sm: [dn() - 0.5, dn() - 0.5, dn() - 0.5],
      k: 0.62 + dn() * 0.4,
      day: 4 + i * 4,
      p: a.p,
      n: a.n,
      ot: 0,
    };
  })
  .filter(Boolean);
const SHRIMPS = STATIONS
  ? (() => {
      const o = aroundA(
        STATIONS.p,
        17,
        (a) => a.n[1] > 0.25 && a.n[2] > 0.05 && a.O > 0.5 && a.p[2] > -8 && uncovered(a),
      ).sort(
        (a, b) =>
          Math.hypot(...a.p.map((v, i) => v - STATIONS.p[i])) - Math.hypot(...b.p.map((v, i) => v - STATIONS.p[i])),
      );
      const b = o[0] && o.find((a) => Math.hypot(...a.p.map((v, i) => v - o[0].p[i])) > 5);
      return [o[0], b].filter(Boolean);
    })().map((a, i) => ({ a, ot: i * 2.6 + 0.4, k: 0.8 - 0.12 * i, f: i * 3 }))
  : [];
// ---- what they do
let scares = null;
const smallLifeStartle = (c) => {
  scares = c;
};
function crumbsStep(dt) {
  if (wormDay != DAYS) placeWorm();
  const night = L.night || 0,
    R_ = [...FISH.filter((F) => !F.outside), ...(HOST && HOST.p ? [HOST] : [])];
  for (const g of WORMS)
    if (g.is && Math.abs(g.p[1] - EYE[1]) < stripVisible(45)) {
      const bl = R_.filter((F) => {
        const m = g.rr + (F.len || 18) + 6;
        return !farAway(F.p, g.p, m) && Math.hypot(...F.p.map((v, i) => v - g.p[i])) < m;
      });
      for (const w of g.w) {
        w.s -= dt;
        let scared = scares && Math.hypot(...scares.map((v, i) => v - w.p[i])) < 13;
        if (!scared)
          for (const F of bl) {
            const d = Math.hypot(...w.p.map((v, i) => v - F.p[i] - F.f[i] * (F.len || 0) * 0.4));
            if (d < (F.len || 16) * 0.62 + 2.6) {
              scared = true;
              break;
            }
          }
        if (scared) w.s = 2.5 + w.f * 5;
        const c = w.s > 0 ? 0 : 1;
        w.e += (c - w.e) * (1 - Math.exp(-dt * (c ? 0.75 + w.f * 0.5 : 26)));
      }
    }
  scares = null;
  for (const J of URCHINS) {
    const c = ss(0.4, 0.8, night);
    if (J.d === undefined) {
      J.u = c;
      J.d = 1;
    }
    J.u += (clampTo(-1, 1, (c - J.u) * 40) * dt) / 45;
  }
  for (const P of SNAILS) {
    P.t += (dt * (0.05 + 0.06 * night)) / Math.max(0.4, P.L);
    if (P.t >= 1) {
      P.a = P.b;
      P.p = P.a.p;
      let b = null,
        bs = -1e9;
      for (const q of aroundA(
        P.a.p,
        3.6,
        (q) => q !== P.a && q.n[2] > -0.1 && dot(q.n, P.a.n) > 0.35 && (q.visibleNow ??= uncovered(q)),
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
const OBSTACLE_BODY = (type, p, rr, k) => ({ smallLife: type, p, rr, d: { sizeF: 1 }, k: 1, ...k });
function smallLifeList() {
  const o = [],
    v = (p, r) => Math.abs(p[1] - EYE[1]) < stripVisible(24) + r;
  for (const g of WORMS) if (g.is && v(g.p, g.rr)) o.push(OBSTACLE_BODY(0, g.p, g.rr, { g }));
  for (const J of URCHINS)
    if (DAYS >= J.day) {
      const q = onTheWay(J.C, J.u),
        p = q.p.map((x, i) => x + q.n[i] * J.k * 0.55);
      if (v(p, 6)) o.push(OBSTACLE_BODY(1, p, J.k * 5.9, { M: matD(p, q.n, J.ot, J.k) }));
    }
  for (const P of SNAILS)
    if (DAYS >= P.day && v(P.p, 2))
      o.push(
        OBSTACLE_BODY(2, P.p, 1.7 * P.k + 0.3, {
          M: matD(
            P.p.map((x, i) => x - P.n[i] * 0.05),
            P.n,
            1 + P.day,
            P.k,
          ),
        }),
      );
  if (DAYS >= 15)
    for (const K of SHRIMPS)
      if (v(K.a.p, 4))
        o.push(
          OBSTACLE_BODY(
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
  return [...o, ...troubleList()];
}
function crumbsDraw(s, F, pl) {
  if (F.smallLife > 3) return troubleDraw(s, F, pl);
  gl.disable(gl.BLEND);
  setOf(pSmall, s, pl);
  un({ uKind: F.smallLife });
  if (F.smallLife == 0) {
    for (const w of F.g.w) {
      un({ uMF: w.M, uA: [w.e, 0, 0, 0], uC1: w.b[0], uC2: w.b[1] });
      draw(MESH.worm);
    }
    return;
  }
  un({ uMF: F.M, uA: [1, F.f || 0, 0, 0] });
  draw([0, MESH.urchin, MESH.snail, MESH.shrimp][F.smallLife]);
}
// ---------- real behaviour: cleaning stations, defending algae and night shelters
let CALM = null,
  calmT = 9,
  CHASE = null,
  chaseT = 16;
const CLEANER = () => FISH.find((F) => F.cleaned),
  freeSlot = (F) =>
    !F.atHome &&
    !F.juvenile &&
    !(F.predatory && (F.n != 'grouper' || huntsNow(F))) &&
    !F.cleaned &&
    !F.leaving &&
    !F.outside &&
    !F.zr &&
    F.clearWay === undefined &&
    !F.client &&
    !F.chase &&
    !F.rockAction;
const together = (F, G) =>
  (HUNT && ((HUNT.D === F && HUNT.K === G) || (HUNT.D === G && HUNT.K === F))) ||
  (CALM && ((F.cleaned && CALM.F === G) || (G.cleaned && CALM.F === F)));
const atNight = () => (L.night || 0) > 0.6;
const startCleaning = (F, period = 20) => {
  if (!F || !STATIONS) return false;
  if (CALM) {
    CALM.F.client = false;
    CALM = null;
  }
  F.client = true;
  F.shelterSpot = null;
  F.fellAsleep = false;
  CALM = { F, t: 0, to: period, arrived: false, yaw: Math.cos(F.yaw || 0) > 0 ? 0.18 : 2.96 };
  return true;
};
// Film: the script decides what the cleaner does at the client. 'side' = runs along its side from tail to head, 'mouth' = swims into its mouth
// and out again, 'dance' = waits for it at the station. The place is given by time, so it is the same in every screening.
const cleaningFilm = (where) => {
  if (!CALM) return;
  CALM.film = where;
  CALM.ft = 0;
  const C = CLEANER();
  if (C && CALM.arrived && where != 'dance') Object.assign(C, { p: cleanerPlace(CALM, C), dr: [0, 0, 0], v: 0 });
};
const cleansInFilm = (C, G) => !!(C.cleaned && CALM && CALM.F === G && CALM.film && CALM.film != 'dance');
// how far the client's mouth is open: the cleaner is left in peace inside, it closes once the cleaner is out
const clientMouth = (t) => ss(1.2, 2.6, t) * ss(12.2, 11, t);
function cleanerPlace(K, C) {
  const G = K.F,
    m = G.MF,
    k = G.d.sizeF * G.k,
    timeline = (j) => [m[j] / k, m[j + 1] / k, m[j + 2] / k],
    side = Math.sign(m[10] || 1),
    f = timeline(0),
    u = timeline(4),
    z = timeline(8).map((v) => v * side),
    t = K.ft,
    point = (a, b, c) => G.p.map((v, i) => v + f[i] * a + u[i] * b + z[i] * c);
  if (K.film == 'mouth') {
    const out = 1 - ss(2.6, 5, t) + ss(9.4, 11.4, t); // 1 = in front of the mouth, 0 = inside
    return point(
      snout(G) + C.len * lerp(-0.12, 1.3, out),
      -0.07 * G.len + 0.12 * Math.sin(t * 2.1) - 0.3 * out,
      C.len * 0.45 * out,
    );
  }
  const s = clampTo(0, 1, t / 10.5) + 0.035 * Math.sin(t * 1.9);
  return point(
    lerp(-0.3, 0.42, s) * G.len,
    (0.05 * Math.sin(s * 9) + 0.17) * G.len,
    1.05 * G.d.sizeF + 0.75 + 0.9 * Math.sin(Math.PI * clampTo(0, 1, s * 0.9 + 0.1)) + 0.14 * Math.sin(t * 5.2),
  );
}
function filmCleaner(F, dt) {
  const G = CALM.F,
    c = cleanerPlace(CALM, F),
    k = 1 - Math.exp(-dt * 5),
    tl = CALM.film == 'mouth',
    // into the mouth head first and backs out; along the side it swims forward and turns slightly towards the client
    y = tl ? G.yaw + Math.PI : G.yaw - 0.32 * Math.sign(G.MF[10] || 1);
  prepareFish(F);
  F.v = Math.min(6, (dist(c, F.p) / Math.max(dt, 1e-3)) * k) + 1.2;
  F.p = F.p.map((v, i) => v + (c[i] - v) * k);
  F.yaw = angleOf(F.yaw + angleOf(y - F.yaw) * (1 - Math.exp(-dt * 4)));
  F.vy = F.yaw;
  F.om = 0;
  F.pit = F.vp = (F.pit || 0) + ((tl ? 0 : 0.1 * Math.sin(CALM.ft * 1.4)) - (F.pit || 0)) * (1 - Math.exp(-dt * 3));
  F.f = [Math.cos(F.yaw) * Math.cos(F.pit), Math.sin(F.pit), Math.sin(F.yaw) * Math.cos(F.pit)];
}
function behavior(dt) {
  const C = CLEANER(),
    film = typeof FILM_RUNNING != 'undefined' && FILM_RUNNING,
    calm = !INTRO && !SHOWCASE && !CALLER && !atNight() && STORM < 0.5;
  if (!film) rockStep(dt, calm);
  if (CALM) {
    CALM.t += dt;
    if (CALM.film) CALM.ft += dt;
    if (
      !calm ||
      isAfraid(CALM.F) ||
      CALM.F.leaving ||
      CALM.F.zr ||
      FISH.indexOf(CALM.F) < 0 ||
      CALM.t > CALM.to ||
      (!CALM.arrived && CALM.t > 18)
    ) {
      CALM.F.client = false;
      CALM.F.target = null;
      CALM = null;
      calmT = 28 + rn() * 45;
    }
  } else if (!film && C && STATIONS && calm && (calmT -= dt) < 0) {
    // next is the one troubled most by parasites; a clean fish has no reason to come
    const k = FISH.filter(
      (F) =>
        freeSlot(F) &&
        !F.shelterSpot &&
        F.needState.parasites > 0.3 &&
        Math.hypot(...F.p.map((v, i) => v - STATIONS.p[i])) < 70,
    ).sort((a, b) => b.needState.parasites - a.needState.parasites)[0];
    if (k) {
      k.client = true;
      CALM = { F: k, t: 0, to: 40, arrived: false, yaw: Math.cos(k.yaw || 0) > 0 ? 0.18 : 2.96 };
    } else calmT = 6;
  }
  if (CHASE) {
    CHASE.t -= dt;
    if (CHASE.t < 0 || !calm || CHASE.A.zr || CHASE.G.zr || isAfraid(CHASE.A) || isAfraid(CHASE.G)) {
      CHASE.A.chase = CHASE.G.chase = null;
      CHASE.A.target = CHASE.G.target = null;
      CHASE = null;
      chaseT = 28 + rn() * 40;
    }
  } else if (!film && calm && (chaseT -= dt) < 0) {
    chaseT = 1;
    for (const A of FISH)
      if (A.n == 'yellowTang' && freeSlot(A) && !A.shelterSpot) {
        const G = FISH.find(
          (G) =>
            G !== A &&
            (G.n == 'yellowTang' || G.n == 'blueTang') &&
            freeSlot(G) &&
            !G.shelterSpot &&
            Math.hypot(...G.p.map((v, i) => v - A.p[i])) < 27,
        );
        if (G) {
          CHASE = { A, G, t: 2.4 + rn() * 1.4 };
          A.chase = 'hunting';
          G.chase = 'flee';
          break;
        }
      }
  }
}
const toStation = (F) => STATIONS.p.map((v, i) => v + STATIONS.n[i] * (F.len * 0.95 + 3.5) + [0, 1.5, 4][i]);
// returns true when one of these behaviours is leading the fish
function liveBehavior(F, dt) {
  if (F.cleaned) return (liveCleaner(F, dt), true);
  if (F.client && CALM) {
    const c = toStation(F),
      l = Math.hypot(...c.map((v, i) => v - F.p[i]));
    if (!CALM.arrived && l > 4) swimTo(F, c, dt, clampTo(2, F.rate * 1.15, 1.5 + l * 0.4), { toTask: 1 });
    else {
      if (!CALM.arrived) {
        CALM.arrived = true;
        CALM.t = 0;
        if (!CALM.film) CALM.to = 11 + rn() * 7;
        if (typeof creatureCleaning == 'function') creatureCleaning(CALM.F, CLEANER());
      }
      hover(F, c, CALM.yaw, dt, 3, CALM.film ? 0.08 : 0.3);
      if (CALM.film == 'mouth') F.mouth = Math.max(F.mouth || 0, clientMouth(CALM.ft));
    }
    drive(F, dt, 1);
    return true;
  }
  if (F.chase && CHASE) {
    const A = CHASE.A,
      G = CHASE.G,
      d = norm(G.p.map((v, i) => v - A.p[i]));
    if (F === A)
      swimTo(
        F,
        G.p.map((v, i) => v + G.f[i] * 2),
        dt,
        F.rate * 2.1,
        { toTask: 1 },
      );
    else
      swimTo(
        F,
        F.p.map((v, i) => v + d[i] * 24 * (i == 1 ? 0.5 : 1) + (i == 0 ? -4 : 0)),
        dt,
        F.rate * 2.0,
        { toTask: 1 },
      );
    drive(F, dt);
    return true;
  }
  if (F.rockAction && liveRockAction(F, dt)) return true;
  F.sleeps = (F.sleeps || 0) + ((F.shelterSpot && F.fellAsleep ? 1 : 0) - (F.sleeps || 0)) * (1 - Math.exp(-dt * 0.25));
  const whereTo = toShelter(F);
  if (!whereTo) {
    F.shelterSpot = null;
    F.fellAsleep = false;
    return false;
  }
  if (!F.shelterSpot) F.shelterSpot = shelter(F);
  const c = F.shelterSpot.p,
    l = dist(c, F.p);
  F.target = c;
  F.grazing = false;
  F.deadline = 20;
  if (l > F.len * 0.45 + (F.fellAsleep || F.shelterSpot.arrived ? 5 : 2)) {
    F.fellAsleep = F.shelterSpot.arrived = false;
    // when near and with a free way it heads straight in, otherwise it would circle around the crevice; where it cannot get, it gives up
    if (l < F.len * 3.2 && freePath(F, c)) aimedAt(F, c);
    if ((F.shelterSpot.t = (F.shelterSpot.t || 0) + dt) > 20) F.shelterSpot = null;
    swimTo(F, c, dt, clampTo(1.2, F.rate * (whereTo == 2 ? 1.6 : 0.75), 1 + l * 0.3), { tight: 1 });
  } else {
    F.shelterSpot.arrived = true;
    F.fellAsleep = whereTo == 1;
    hover(F, c, F.shelterSpot.yaw, dt, 1.6, 0.06);
  }
  drive(F, dt, 0.2);
  return true;
}
// a crevice the fish fits into; preferably near and in the shadow of the rock
function shelter(F) {
  let b = null,
    bs = -1e9;
  const visibleNow =
    FISH.filter((G) => G !== F && G.shelterSpot && Math.abs(G.shelterSpot.p[1] - EYE[1]) < 14).length < 2;
  for (let i = 0; i < 420; i++) {
    const a = REEF_DETAILS[(rn() * REEF_DETAILS.length) | 0];
    if (a.p[2] < -22 || a.p[1] < F.bandRange[0] - 6 || a.p[1] > F.bandRange[1] + 4 || a.n[2] < -0.1) continue;
    const p = a.p.map((v, k) => v + a.n[k] * F.len * 0.62),
      o = clearance(...p);
    if (o < F.len * 0.5 || o > F.len * 0.95) continue;
    if (ANEMONE.v && Math.hypot(...p.map((v, k) => v - ANEMONE.p[k])) < 13 + F.len) continue;
    if (
      FISH.some(
        (G) =>
          G !== F && G.shelterSpot && Math.hypot(...p.map((v, k) => v - G.shelterSpot.p[k])) < (F.len + G.len) * 1.4,
      )
    )
      continue;
    const cover = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
    ].reduce((s, d) => s + (clearance(...p.map((v, k) => v + d[k] * F.len * 1.3)) < F.len * 0.7 ? 1 : 0), 0);
    const s =
      cover * 0.5 -
      a.O * 0.8 -
      Math.hypot(...p.map((v, k) => v - F.p[k])) * (atNight() ? 0.014 : 0.045) + // by day it hides near the place where it is
      (visibleNow &&
      Math.abs(p[1] - EYE[1] + 2) < 13 &&
      Math.abs(p[0] - EYE[0]) < 13 * Math.min(1.6, cv.width / cv.height)
        ? 0.9
        : 0);
    if (s > bs) {
      bs = s;
      b = p;
    }
  }
  return { p: b || [...F.p], yaw: Math.cos(F.yaw || 0) > 0 ? 0.25 + rn() * 0.3 : 2.6 + rn() * 0.3 };
}
// when the reef is opened at night, the fish are already asleep in their places
function putToSleep() {
  for (const F of FISH)
    if (!F.atHome && !F.cleaned && !F.predatory) {
      F.shelterSpot = shelter(F);
      F.p = [...F.shelterSpot.p];
      prepareFish(F);
      F.yaw = F.vy = F.shelterSpot.yaw;
      F.v = 0.3;
      F.fellAsleep = true;
      F.sleeps = 1;
      F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
    }
  for (const h of SCHOOLS)
    if (!h.deepColor)
      for (const F of h.F) {
        const p = nest(h, F);
        if (p) {
          F.p = [...p];
          F.sleeps = 1;
        }
      }
}
// the school sleeps between the branches of corals, every fish has its place
function nest(h, F) {
  if (F.hn !== undefined && F.nestDay == DAYS) return F.hn;
  F.nestDay = DAYS;
  const K = CORALS.filter(
    (c) => c.v > 0.5 && (c.kind == 'coral' || c.kind == 'branch') && c.p[1] > -34 && c.p[2] > -22,
  );
  if (!K.length) return (F.hn = null);
  return (F.hn = inBranches(K, (h.from || 0) + h.F.indexOf(F)));
}
// the i-th place between the branches of corals K, shared out by their size
function inBranches(K, i) {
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
function liveCleaner(F, dt) {
  if (!STATIONS) return;
  const dom = STATIONS.p.map((v, i) => v + STATIONS.n[i] * 4.5 + (i == 2 ? 2 : 0));
  if (atNight()) {
    hover(
      F,
      STATIONS.p.map((v, i) => v + STATIONS.n[i] * 1.9),
      0.3,
      dt,
      1.5,
    );
    drive(F, dt, 0.1);
    return;
  }
  if (CALM && CALM.arrived && CALM.film && CALM.film != 'dance') filmCleaner(F, dt);
  else if (CALM && CALM.arrived && !CALM.film) {
    const G = CALM.F;
    F.ct = (F.ct || 0) - dt;
    if (F.ct < 0 || !F.cm) {
      F.ct = 2.2 + rn() * 2.2;
      F.cm = [(rn() * 1.7 - 0.75) * G.len * 0.85, (rn() * 1.2 - 0.45) * G.len * 0.42, rn() < 0.75 ? 1 : -1];
    }
    const m = G.MF,
      k = G.d.sizeF * G.k,
      r = 1.25 * G.d.sizeF + 0.95,
      c = [0, 1, 2].map(
        (i) => G.p[i] + (m[i] * F.cm[0] + m[4 + i] * F.cm[1] + m[8 + i] * F.cm[2] * r * Math.sign(m[10] || 1)) / k,
      ),
      l = Math.hypot(...c.map((v, i) => v - F.p[i]));
    if (l > 2.2) swimTo(F, c, dt, clampTo(3, 11, 2.5 + l * 1.3), { toTask: 1, tight: 1 });
    else hover(F, c, G.yaw + (F.cm[0] > 0 ? 2.7 : 0.4) + Math.sin(T * 5) * 0.12, dt, 5);
  } else {
    const z = CALM ? 1.5 : 1,
      c = [
        dom[0] + Math.sin(T * 0.55) * 5.5,
        dom[1] + 2 + Math.sin(T * 2.5) * 1.3 * z,
        dom[2] + Math.cos(T * 0.42) * 2.5,
      ];
    swimTo(F, c, dt, clampTo(1.4, 8, Math.hypot(...c.map((v, i) => v - F.p[i])) * 1.1), { toTask: 1, tight: 1 });
  }
  drive(F, dt, 0.6);
}
settling();
if (atNight()) {
  camera();
  putToSleep();
}
if (ECO.neglect > 0.1) {
  for (const F of FISH) if (shouldLeave(F)) F.leaving = F.outside = true;
  for (const h of SCHOOLS) for (const F of h.F) if (shouldLeave(F, h)) F.outside = true;
}
showPrepare();
if (H.has('tour')) {
  const n = H.get('tour').split(',');
  FISH.length = 0;
  SCHOOLS.length = 0;
  n.forEach((j, i) => {
    const F = addFish(j, {});
    F.p = [EYE ? 0 : 0, 0, 0];
    F.stationIndex = i;
    FISH.push(F);
  });
  liveFish = (F, dt) => {
    const i = F.stationIndex;
    F.p = [-14 + (i % 2) * 20, whereTo.y + 10 - (i >> 1) * 11, 30];
    prepareFish(F);
    F.f = norm([1, 0, 0.12]);
    F.v = 4;
    drive(F, dt);
  };
}
