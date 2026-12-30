// ---------- what troubles the reef: a crown-of-thorns starfish, a bottle, a fishing net and mud after rain. Never more than one thing at a time, and nothing points it out
var TROUBLE = null;
let LURE = null;
// ---- shapes
{
  const V = [],
    I = [],
    R = 15,
    n = 126,
    m = 9,
    ob = (a) => 1.15 + 1.3 * Math.pow(0.5 + 0.5 * Math.cos(a * R), 0.85),
    vy = (a, t) => {
      const r = ob(a);
      return 0.46 * Math.pow(1 - Math.pow(t, 2.2), 0.7) * (1 - 0.25 * t) + 0.1 * (1 - t);
    };
  for (let i = 0; i <= m; i++)
    for (let j = 0; j <= n; j++) {
      const t = i / m,
        a = (j / n) * 6.28319,
        f = (p) => {
          const [x, y] = p,
            r = ob(y) * x;
          return [Math.cos(y) * r, vy(y, x), Math.sin(y) * r];
        },
        p = f([t, a]),
        e = 0.02,
        u = f([Math.min(1, t + e), a]),
        w = f([Math.max(0, t - e), a]),
        q = f([t, a + e]),
        s = f([t, a - e]);
      let N = cross(
        q.map((v, k) => v - s[k]),
        u.map((v, k) => v - w[k]),
      );
      if (Math.hypot(...N) < 1e-6) N = [0, 1, 0];
      N = norm(N);
      if (N[1] < 0) N = N.map((v) => -v);
      V.push(...p, ...N, t, j / n, 0, 0);
    }
  for (let i = 0; i < m; i++)
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  let k = 0;
  for (let i = 0; i < 620; i++) {
    const a = i * 2.39996,
      t = Math.sqrt((i + 0.5) / 620),
      r = ob(a) * t;
    if (t > 0.93) continue;
    const p = [Math.cos(a) * r, vy(a, t), Math.sin(a) * r],
      d = norm([
        Math.cos(a) * t * 0.75 + Math.sin(i * 7.1) * 0.25,
        0.95,
        Math.sin(a) * t * 0.75 + Math.cos(i * 5.3) * 0.25,
      ]),
      b = V.length / 10;
    for (let j = 0; j < 3; j++) for (const w of [-1, 1]) V.push(...p, ...d, j / 2, w, (i * 0.618) % 1, 1);
    for (let j = 0; j < 2; j++) {
      const q = b + j * 2;
      I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  MESH.starfish = buildMesh(V, I);
}
{
  const V = [],
    I = []; // the bottle lies along the y axis, length 2
  lathe(
    V,
    I,
    [
      [0.001, -1.0],
      [0.2, -1.02],
      [0.285, -0.96],
      [0.3, -0.86],
      [0.292, -0.6],
      [0.3, -0.58],
      [0.292, -0.4],
      [0.3, -0.38],
      [0.292, -0.18],
      [0.3, -0.14],
      [0.3, 0.14],
      [0.292, 0.18],
      [0.3, 0.3],
      [0.285, 0.42],
      [0.235, 0.58],
      [0.165, 0.72],
      [0.118, 0.8],
      [0.112, 0.88],
    ],
    30,
    0,
  );
  lathe(
    V,
    I,
    [
      [0.15, 0.8],
      [0.15, 0.84],
      [0.118, 0.85],
    ],
    24,
    2,
  );
  lathe(
    V,
    I,
    [
      [0.134, 0.865],
      [0.138, 0.99],
      [0.12, 1.01],
      [0.001, 1.012],
    ],
    24,
    1,
  );
  lathe(
    V,
    I,
    [
      [0.3045, -0.12],
      [0.3045, 0.12],
    ],
    30,
    3,
  );
  MESH.bottle = buildMesh(V, I);
}
{
  const V = [],
    I = [],
    n = 46;
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= n; j++) V.push((i / n) * 2 - 1, 0, (j / n) * 2 - 1, 0, 1, 0, i / n, j / n, 0, 0);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
    }
  MESH.net = buildMesh(V, I);
}
{
  const V = [],
    I = [];
  for (let k = 0; k < 22; k++) {
    const b = V.length / 10,
      n = 18;
    for (let i = 0; i <= n; i++)
      for (const w of [-1, 1]) V.push((k / 22) * 6.283, 0, i / n, 0, 1, 0, i / n, w, (k * 0.618) % 1, 1);
    for (let i = 0; i < n; i++) {
      const q = b + i * 2;
      I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  lathe(
    V,
    I,
    [
      [0.28, -0.35],
      [0.22, -0.1],
      [0.26, 0.08],
      [0.001, 0.16],
    ],
    12,
    0,
  );
  MESH.crinoid = buildMesh(V, I);
}
const pTrouble = prog(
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
  if(uKind==4){
    float r=length(aP.xz),a=atan(aP.z,aP.x);
    float oh=smoothstep(1.,2.45,r);
    p.y+=oh*(.10*sin(uT*.8+a*3.)+.07*sin(uT*1.3+a*7.))-oh*.10;
    p.y-=uA.x*oh*oh*1.1;
    p.xz*=1.-uA.x*oh*.38;
    if(aE.w>.5){
      vec3 d=normalize(aN+.10*sin(uT*vec3(.6,.4,.5)+aE.z*vec3(41.,67.,23.)));
      vec3 w=(uMF*vec4(p+d*aE.x*(.42+.24*aE.z),1.)).xyz,q=normalize(cross(normalize(mat3(uMF)*d),uEye-w));
      P=w+q*aE.y*k*.034*(1.-.85*aE.x);
      N=normalize(uEye-w+q*aE.y);
      gl_Position=uVP*vec4(P,1.);
      return;
    }
  } else if(uKind==6){
    float ro=length(aP.xz),s=1.+.16*sin(aP.x*3.+2.)+.12*sin(aP.z*4.+1.);
    vec2 g=aP.xz*(1.05+.10*sin(aP.zx*5.+vec2(1.,3.)));
    float h=.80*sqrt(max(0.,1.-min(ro*ro,1.)*.92))-max(ro-1.,0.)*.95;
    p=vec3(g.x,h*s*.92,g.y);
    p.y+=.055*sin(aP.x*17.+aP.z*6.)+.045*sin(aP.z*21.-aP.x*4.);
    float vl=smoothstep(.55,1.35,ro);
    p+=pr*(.22+.9*vl)*vec3(1.,.5,1.);
    p.y+=vl*.12*sin(uT*.9+aP.x*4.)+uA.x*(.25+.45*(1.-vl));
    p.xz*=1.-uA.x*.45;
  } else if(uKind==7&&aE.w>.5){
    float t=aE.x,e=uA.x,a=aP.x+.10*sin(uT*.5+aE.z*17.),L=3.1*(.8+.4*aE.z)*mix(.45,1.,e);
    vec3 r=vec3(cos(a),0.,sin(a));
    float o=mix(.25,1.15+.35*sin(aE.z*31.),e);
    vec3 q0=r*sin(t*o*1.25)*L*.85+vec3(0.,1.,0.)*(t*L*cos(t*o*.95)*.92+.1);
    q0+=t*t*(pr*1.3+.12*vec3(sin(uT*.7+aE.z*19.),0.,cos(uT*.6+aE.z*11.)));
    vec3 w=(uMF*vec4(q0,1.)).xyz,T_=normalize(mat3(uMF)*(r*cos(t*o*1.25)+vec3(0.,.9,0.))),
      q=normalize(cross(T_,uEye-w));
    P=w+q*aE.y*k*.34*mix(.35,1.,e)*sqrt(max(0.,1.-t*t*.9))*smoothstep(0.,.12,t);
    N=normalize(uEye-w+vec3(0.,.5,0.));
    gl_Position=uVP*vec4(P,1.);
    return;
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
float hs(vec3 p){
  vec3 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  float a=0.;
  for(int k=0;k<8;k++){
    vec3 q=vec3(k&1,k>>1&1,k>>2);
    vec3 w=mix(1.-f,f,q);
    a+=fract(sin(dot(i+q,vec3(127.1,311.7,74.7)))*43758.5)*w.x*w.y*w.z;
  }
  return a;
}
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  if(z.z>textureLod(uDepth,z.xy,0.).r+(uKind==6?1.2e-5:8e-6))discard;
  if(wholeMask(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uEye-P);
  if(uKind==6)n=normalize(cross(dFdx(P),dFdy(P)));
  if(dot(n,v)<0.)n=-n;
  vec3 a=vec3(.5),pl=vec3(0.);
  float al=1.,ao=1.,le=.05,translucency=0.,s1=hs(Q*7.)*.6+hs(Q*17.)*.4;
  if(uKind==4){
    if(E.w>.5){
      a=mix(vec3(.30,.07,.06),vec3(.80,.25,.10),E.x);
      a=mix(a,vec3(.88,.62,.35),smoothstep(.75,1.,E.x)*.6);
      ao=.45+.55*E.x;
      le=.12;
    } else{
      float r=length(Q.xz);
      a=mix(vec3(.16,.17,.20),vec3(.30,.20,.24),s1);
      a=mix(a,vec3(.34,.10,.09),smoothstep(.45,.75,hs(Q*4.+9.)));
      a*=.7+.6*hs(Q*26.);
      ao=mix(.55,1.,smoothstep(0.,.25,Q.y))*mix(.75,1.,smoothstep(.3,1.,r));
    }
  } else if(uKind==5){
    float ob=uA.x,f=1.-abs(dot(n,v)),
      ra=smoothstep(.62-ob*.55,.74-ob*.42,s1*.75+.25*hs(Q*3.+4.)+.12*(P.y-uA.y)*.5);
    vec3 knock=mix(vec3(.10,.115,.045),vec3(.22,.17,.075),hs(Q*23.));
    if(E.w<.5){
      a=vec3(.62,.74,.76);
      al=.13+.60*f*f+.06*abs(sin(Q.y*21.));
      a=mix(a,knock,ra);
      al=mix(al,.94,ra);
      le=mix(.65,.03,ra);
    } else if(E.w<1.5){
      a=mix(vec3(.16,.33,.50),vec3(.40,.47,.50),.45+.3*s1);
      a=mix(a,knock,ra*.8);
      a*=.86+.14*sin(E.y*180.);
    } else if(E.w<2.5){
      a=vec3(.55,.62,.64);
      al=.6;
    } else{
      float tr=smoothstep(.40,.48,hs(Q*5.+2.));
      if(tr<.5)discard;
      a=mix(vec3(.66,.63,.56),vec3(.50,.30,.26),step(.35,abs(E.x-.5)));
      a=mix(a,knock,max(ra,.25));
      al=.9;
    }
  } else if(uKind==6){
    vec2 g=E.xy*30.;
    g+=.35*vec2(sin(g.y*1.3+2.),sin(g.x*1.1));
    g=mat2(.7071,.7071,-.7071,.7071)*g;
    vec2 w=fwidth(g),h=abs(fract(g)-.5);
    float d=min(h.x/max(w.x,.01),h.y/max(w.y,.01)),thickness=.055/max(min(w.x,w.y),.01);
    float li=max(smoothstep(thickness+.9,max(thickness-.2,0.),d),smoothstep(.17,.11,length(h)));
    float dir=smoothstep(.71,.76,hs(vec3(E.xy*5.,3.)));
    float ro=length(Q.xz);
    float shortV=smoothstep(1.28,1.18,ro+.14*hs(vec3(Q.xz*5.,1.)));
    float la=smoothstep(.03,.015,abs(ro-1.12+.05*sin(atan(Q.z,Q.x)*5.)));
    al=max(li*(1.-dir),la)*shortV;
    if(al<.03)discard;
    a=mix(vec3(.05,.21,.18),vec3(.12,.27,.21),s1);
    a=mix(a,vec3(.16,.14,.06),smoothstep(.45,.62,hs(vec3(E.xy*13.,5.)))*uA.y);
    a=mix(a,vec3(.28,.33,.27),la);
    le=.08;
    translucency=.3;
  } else if(uKind==8){
    a=E.xyz*mix(.75+.5*s1,.9+.2*s1,E.w);
  } else{
    if(E.w>.5){
      float t=E.x,p=abs(fract(t*30.-abs(E.y)*1.3)-.5)*2.;
      if(abs(E.y)>.13&&p>mix(.62,.40,abs(E.y)))discard;
      a=mix(uC1,uC2,smoothstep(.15,.95,t+abs(E.y)*.25));
      a=mix(a,uC2,step(.5,fract(t*6.))*.35);
      ao=mix(.4,1.,smoothstep(0.,.4,t));
      translucency=.7;
      pl=a*uShine*.10;
    } else a=uC1*.5;
  }
  float nl=dot(n,uS);
  vec3 sl=uSl*shadowM(P+n*.2)*causticAmount(P,1.2);
  vec3 c=a*(sl*max((nl+.25)/1.56,0.)+surroundings(n))*ao+a*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*translucency+
    pl/max(ut(P.y).b,.2);
  vec3 h=normalize(v+uS);
  vec3 fromV=(sl*pow(max(dot(n,h),0.),uKind==5?120.:40.)*(uKind==5?2.5:1.)+surroundings(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.8)*
    le;
  if(uKind==4||uKind==5)c=mix(c,vec3(.30,.135,.062)*(sl*max(nl,0.)+surroundings(n)),uHli*.4*smoothstep(.2,.9,n.y));
  c=(c*al+fromV)*ut(P.y);
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  al=clamp(al+dot(fromV,vec3(.25)),0.,1.);
  c=fog(c/max(al,.02),P)+texture(uPa,q).rgb*min(length(P-uEye)*.0008,1.);
  o=vec4(film(c,q)*al,al);
}`,
  'pollution',
);
// ---- feather stars: at night they spread their arms into the current and catch plankton
const CRINOID_COLORS = [
  [
    [0.3, 0.17, 0.02],
    [0.85, 0.62, 0.1],
  ],
  [
    [0.1, 0.02, 0.025],
    [0.72, 0.14, 0.08],
  ],
  [
    [0.05, 0.1, 0.05],
    [0.55, 0.7, 0.35],
  ],
  [
    [0.12, 0.05, 0.14],
    [0.75, 0.55, 0.8],
  ],
];
const CRINOIDS = [
  [-26, -62],
  [-4, -74],
  [-30, -84],
  [-10, -90],
  [8, -98],
  [-26, -104],
  [-4, -116],
  [-16, -40],
]
  .map(([x, y], i) => {
    const o = aroundA([x, y, 4], 13, (a) => a.O > 0.6 && a.n[1] > -0.1 && a.p[2] > -14 && uncovered(a)).sort(
      (a, b) => b.O + b.n[1] * 0.4 - a.O - a.n[1] * 0.4,
    );
    if (!o.length) return null;
    const a = o[0];
    return {
      a,
      day: 12 + i * 6,
      e: 0,
      k: 1.35 + ((i * 0.37) % 1) * 0.7,
      b: CRINOID_COLORS[i % 4],
      f: i,
      M: matD(
        a.p.map((v, j) => v + a.n[j] * 0.3),
        norm(a.n.map((v, j) => v + [0, 0.9, 0.5][j])),
        i * 1.3,
        1.35 + ((i * 0.37) % 1) * 0.7,
      ),
    };
  })
  .filter(Boolean);
function troubleList() {
  const o = [];
  for (const l of CRINOIDS)
    if (DAYS >= l.day && Math.abs(l.a.p[1] - EYE[1]) < stripVisible(28))
      o.push(
        OBSTACLE_BODY(
          7,
          l.a.p.map((v, i) => v + [0, 1.6, 0.6][i] * l.k),
          3.6 * l.k,
          { M: l.M, l },
        ),
      );
  const N = TROUBLE;
  if (N && N.M && Math.abs(N.p[1] - EYE[1]) < stripVisible(44))
    o.push(OBSTACLE_BODY({ starfish: 4, bottle: 5, net: 6 }[N.type], [...N.p], N.rr, { M: N.M, N }));
  if (N && N.type == 'bottle' && N.st == 'lie' && N.image > 0.55)
    o.push(OBSTACLE_BODY(3, N.short, 1.9, { M: matD(N.short, [0, 1, 0], 0.5 + Math.sin(T * 0.2) * 0.3, 0.42), f: 3 }));
  return [...o, ...fragmentsList()];
}
function troubleDraw(s, F, pl) {
  setOf(pTrouble, s, pl);
  const l = F.l,
    N = F.N;
  if (F.u) {
    gl.disable(gl.BLEND);
    un({ uKind: 8, uMF: F.M, uA: [0, 0, 0, 0] });
    draw(F.u.mesh);
    return;
  }
  gl.enable(gl.BLEND);
  un({
    uKind: F.smallLife,
    uMF: F.M,
    uA: l
      ? [l.e, 0, 0, 0]
      : N.type == 'starfish'
        ? [N.sv || 0, 0, 0, 0]
        : [N.type == 'bottle' ? N.image : N.zv || 0, N.type == 'bottle' ? N.p[1] : N.image, 0, 0],
    uC1: l ? l.b[0] : [0, 0, 0],
    uC2: l ? l.b[1] : [0, 0, 0],
  });
  if (F.smallLife == 5) {
    gl.enable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    draw(MESH.bottle);
    gl.cullFace(gl.BACK);
    draw(MESH.bottle);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
  } else draw({ 4: MESH.starfish, 6: MESH.net, 7: MESH.crinoid }[F.smallLife]);
  gl.disable(gl.BLEND);
}
// ---- where the thing falls
const takes = (p) =>
  Math.abs(p[1] - EYE[1] + 1) < 13 && Math.abs(p[0] - EYE[0] - 1) < 17 * clampTo(0.45, 1.3, cv.width / cv.height);
function bottlePlace() {
  let b = null,
    bs = -1e9;
  for (let i = 0; i < 1400; i++) {
    const a = REEF_DETAILS[(rn() * REEF_DETAILS.length) | 0];
    if (a.p[2] < -8 || a.n[1] < 0.45 || a.O < 0.55 || a.p[1] > 30) continue;
    const p = a.p.map((v, j) => v + a.n[j] * 1.9);
    let c = -1,
      cd = 1e9;
    for (const k of CORALS)
      if (k.v && k.kind != 'anemone') {
        const d = Math.hypot(...p.map((v, j) => v - k.p[j] - k.u[j] * k.r * 0.3)) - k.r * k.v * 0.8;
        if (d < cd) {
          cd = d;
          c = k.i;
        }
      }
    if (cd < 1.2) continue;
    const s = (takes(p) ? 3 : 0) - Math.abs(cd - 3) * 0.18 + a.n[1] + a.p[2] * 0.03 + rn() * 0.6;
    if (s <= bs || (a.visibleNow ??= uncovered(a)) === false) continue;
    bs = s;
    b = { a, p, c };
  }
  return b;
}
function coralSpot(ty, f) {
  let b = null,
    bs = -1e9;
  for (const c of CORALS) {
    if (!c.v || !ty.includes(c.kind) || c.v < 0.6) continue;
    const s = (takes(c.p) ? 3 : 0) + c.p[2] * 0.04 + rn() * 1.2 - Math.abs(c.p[1] - EYE[1]) * 0.01 + (f ? f(c) : 0);
    if (s > bs) {
      bs = s;
      b = c;
    }
  }
  return b;
}
// a place on the surface of a coral that can be seen: a step from the centre towards the viewer until it hits the edge
const onCorals = (c, sm) => {
  const n = norm(c.u.map((v, i) => v * 0.9 + sm[i])),
    r = c.r * c.v * ({ brain: 0.86, mushroom: 0.78, plate: 0.62 }[c.kind] || 0.8);
  return { p: c.p.map((v, i) => v + c.u[i] * c.r * c.v * 0.18 + n[i] * r), n };
};
function troubleNew(type, saved) {
  if (TROUBLE && !saved) TROUBLE = null;
  if (type == 'bottle') {
    const m = bottlePlace();
    if (!m) return;
    const h = norm(cross(m.a.n, [Math.sin(m.a.p[0]), 0.2, Math.cos(m.a.p[1])])),
      os = norm(h.map((v, i) => v + m.a.n[i] * 0.18 + (i == 2 ? 0.25 : 0)));
    TROUBLE = { type, c: m.c, target: m.p, os, rr: 7.4, k: 5.4, image: saved ? saved.image : 0.05 };
    TROUBLE.short = m.p.map((v, i) => v + os[i] * 7.0 + (i == 1 ? -0.4 : i == 2 ? 1 : 0));
  } else if (type == 'net') {
    const c = coralSpot(['coral', 'branch', 'mushroom'], (c) => (c.hl ? -1.2 : 0));
    if (!c) return;
    TROUBLE = {
      type,
      c: c.i,
      target: c.p.map((v, i) => v + c.u[i] * c.r * c.v * 0.28),
      os: norm(c.u.map((v, i) => v + [0, 0.5, 0.35][i])),
      rr: c.r * c.v * 2.0,
      k: c.r * c.v * 1.12,
      image: saved ? saved.image : 0.1,
    };
  } else {
    const c = coralSpot(['brain', 'mushroom']);
    if (!c) return;
    const q = onCorals(c, [-0.15, 0.2, 0.9]);
    TROUBLE = { type: 'starfish', c: c.i, target: q.p, os: q.n, rr: 6.2, k: 2.15, image: 0 };
    const o = aroundA(c.p, c.r * c.v + 13, (a) => a.n[2] > 0.1 && a.O > 0.4 && dist(a.p, c.p) > c.r * c.v + 2);
    TROUBLE.from = o.length ? o[(rn() * o.length) | 0] : { p: q.p, n: q.n };
  }
  Object.assign(TROUBLE, { st: saved ? 'lie' : 'fall', t: 0, ot: rn() * 6, p: [...TROUBLE.target] });
  if (!saved && type != 'starfish') TROUBLE.y0 = Math.min(60, EYE[1] + 27);
  troublePosition(0);
}
const blendDir = (a, b, t) => norm(a.map((v, i) => v + (b[i] - v) * t));
function troublePosition(dt) {
  const N = TROUBLE;
  if (N.type == 'starfish') {
    if (N.st == 'fall') {
      const u = smooth01(N.t / 16);
      N.p = lerp(N.from.p, N.target, u);
      N.n = blendDir(N.from.n, N.os, u);
      if (N.t > 16) {
        N.st = 'lie';
        ecoEvent('starfish', 'starfish', '', N.target, 0.6);
      }
    } else if (N.st == 'lie') {
      N.p = N.target;
      N.n = N.os;
    } else {
      const u = Math.min(1, N.t / 2.2);
      N.sv = smooth01(u);
      N.v = N.v || [0, 0, 0];
      const c = N.t < 1.2 ? [N.n[0] * 2, N.n[1] * 2 + 1, 3 + N.n[2] * 2] : [-2.4, -6.5, 2.2];
      for (let i = 0; i < 3; i++) {
        N.v[i] += (c[i] - N.v[i]) * (1 - Math.exp(-dt * 1.4));
        N.p[i] += N.v[i] * dt;
      }
      N.n = norm([N.n[0] + Math.sin(N.t * 0.9) * dt * 0.5, N.n[1] - dt * 0.12, N.n[2] + dt * 0.25]);
    }
    N.ot += dt * (N.st == 'gone' ? 0.5 : 0.012);
    N.M = matD(
      N.p.map((v, i) => v + N.n[i] * 0.12),
      N.n,
      N.ot,
      N.k,
    );
    return;
  }
  const D = N.type == 'bottle' ? 15 : 19;
  if (N.st == 'fall') {
    const u = Math.min(1, N.t / D),
      s = 1 - u;
    N.p = [
      N.target[0] + Math.sin(N.t * 0.75 + N.ot) * 5 * s - s * 3,
      N.target[1] + (N.y0 - N.target[1]) * Math.pow(s, 1.15),
      N.target[2] + Math.cos(N.t * 0.6) * 3 * s + s * 5,
    ];
    const vl = [Math.sin(N.t * 0.8 + 1) * 0.9, 0.8 + Math.cos(N.t * 0.6) * 0.5, Math.cos(N.t * 0.9) * 0.5];
    N.n = blendDir(N.type == 'bottle' ? vl : norm([vl[0] * 0.4, 1, vl[2] * 0.4]), N.os, smooth01((u - 0.72) / 0.28));
    if (u >= 1) {
      N.st = 'lie';
      soundEffect(N.type, N.target);
      ecoEvent('litter', N.type, '', N.target, 0.55);
      for (let i = 0; i < 14; i++)
        DUST.push({
          p: N.target.map((v) => v + (rn() - 0.5) * 4),
          v: [(rn() - 0.5) * 3, rn() * 1.8, (rn() - 0.5) * 2 + 1],
          t: 0,
          d: 2 + rn() * 1.5,
          r: 0.35 + rn() * 0.5,
        });
    }
    N.zv = 0.55 * (1 - smooth01((u - 0.55) / 0.45));
  } else if (N.st == 'gone') {
    N.vy = Math.min(9, (N.vy || 0) + dt * (N.type == 'bottle' ? 3.4 : 2.0));
    N.p = [N.p[0] + Math.sin(N.t * 1.1) * dt * 1.5 - dt * 0.6, N.p[1] + N.vy * dt, N.p[2] + dt * (N.t < 2 ? 3 : 0.4)];
    N.n = blendDir(
      N.os,
      N.type == 'bottle' ? norm([Math.sin(N.t * 1.3) * 0.35, 1, 0.2]) : [0, 1, 0],
      smooth01(N.t / 3),
    );
    N.zv = Math.min(1, N.t / 3.5);
    if (rn() < dt * 9)
      (soundEffect('bubble', N.p),
        BUBBLE_LIST.push({ p: N.p.map((v) => v + (rn() - 0.5) * 2.4), t: 0, r: 0.1 + rn() * 0.16, f: rn() * 6 }));
  } else {
    N.p = N.target;
    N.n = N.os;
    N.zv = 0;
  }
  N.M = matD(N.p, N.n, N.type == 'net' ? N.ot : N.ot * 0.2, N.k);
}
const DUST = [],
  BUBBLE_LIST = [];
AHEAD.push(pJelly, pTrouble);
let nepH = H.get('trouble');
function troubleStep(dt) {
  troubleRestore();
  if (nepH) {
    const t = nepH;
    nepH = null;
    if (t == 'silt') {
      ECO.kh = 0.5;
      ECO.hl = 0.85;
      ECO_VIEW = ecoSnapshot();
      newLight(0.4);
      submitDraw(Ld, 0.3);
    } else troubleNew(t, H.has('pad') ? null : { image: numParam('image', 0.25) });
  }
  for (const l of CRINOIDS)
    l.e += (ss(0.35, 0.8, L.night || 0) * 0.85 + 0.15 - l.e) * (1 - Math.exp(-dt * (0.12 + l.f * 0.02)));
  for (let i = DUST.length - 1; i >= 0; i--) {
    const p = DUST[i];
    p.t += dt;
    if (p.t > p.d) {
      DUST.splice(i, 1);
      continue;
    }
    const u = Math.exp(-dt * 1.6);
    for (let k = 0; k < 3; k++) {
      p.v[k] *= u;
      p.p[k] += p.v[k] * dt;
    }
    p.p[0] += dt * 0.8;
  }
  for (let i = BUBBLE_LIST.length - 1; i >= 0; i--) {
    const p = BUBBLE_LIST[i];
    p.t += dt;
    p.p[1] += dt * 11;
    p.p[0] += Math.sin(p.t * 7 + p.f) * dt * 2.4;
    if (p.t > 5 || p.p[1] > 60) BUBBLE_LIST.splice(i, 1);
  }
  if (LURE && T > LURE.t) LURE = null;
  const N = TROUBLE;
  if (!N) return;
  N.t += dt;
  troublePosition(dt);
  const dn = (dt / 86400) * ecoSpeed;
  if (N.st == 'lie') {
    N.image = Math.min(1, N.image + dn / 24);
    if (N.type == 'starfish') {
      if (atNight() || N.tl) {
        ECO.sn[N.c] = e01((ECO.sn[N.c] || 0) + dn / 4);
      }
      if (!N.identityOf && N.t > 18) {
        N.identityOf = true;
        ECO.sn[N.c] = Math.max(ECO.sn[N.c] || 0, 0.42);
        ecoT = 0;
      }
    }
  }
  if (N.st == 'gone' && (N.t > 14 || N.p[1] > EYE[1] + 34 || N.p[1] < EYE[1] - 40)) TROUBLE = null;
}
function troublePoints() {
  for (const p of DUST) {
    const u = p.t / p.d;
    addPoint(p.p, p.r * (1 + u * 1.6), p.c || [0.42, 0.3, 0.2], 0.3 * Math.min(1, p.t * 6) * (1 - u));
  }
  for (const b of BUBBLE_LIST) addPoint(b.p, b.r, [1.5, 1.7, 1.8], 0.42 * Math.min(1, b.t * 6) * (1 - b.t / 5));
}
// ---- a tap: the thing floats away, mud is blown off a coral; elsewhere you still feed
const toImage = (p) => {
  const m = VP,
    w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return w < 8
    ? null
    : [
        (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w) * 0.5 + 0.5) * PL.w,
        (0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5) * PL.h,
        (Math.hypot(m[1], m[5], m[9]) / w) * 0.5 * PL.h,
      ];
};
function troubleTap(x, y) {
  if (INTRO) return false;
  const N = TROUBLE;
  if (N && N.st != 'gone') {
    const q = toImage(N.p);
    if (q && Math.hypot(q[0] - x, q[1] - y) < Math.max(34, N.rr * 0.72 * q[2])) {
      troubleGone();
      return true;
    }
  }
  if (ECO.hl > 0.1) {
    let b = null,
      bd = 1e9;
    for (const c of CORALS) {
      if (!c.v || (ECO.oc[c.i] || 0) > 0.6) continue;
      const p = c.p.map((v, i) => v + c.u[i] * c.r * c.v * 0.4),
        q = toImage(p);
      if (!q) continue;
      const d = Math.hypot(q[0] - x, q[1] - y) / Math.max(30, c.r * c.v * 0.95 * q[2]);
      if (d < 1 && d + -p[2] * 0.01 < bd) {
        bd = d - p[2] * 0.01;
        b = c;
      }
    }
    if (b) {
      blowAway(b);
      return true;
    }
  }
  return false;
}
function blowAway(c) {
  soundEffect('puff', c.p);
  ecoEvent('cleaning', 'human', c.kind, c.p, 0.45);
  ECO.oc[c.i] = 1;
  ecoCare(0.08);
  smallLifeStartle(c.p);
  const n = Math.round(30 + c.r * 4);
  for (let i = 0; i < n; i++) {
    const a = rn() * 6.283,
      r = Math.sqrt(rn()) * c.r * c.v * 0.8,
      h = rn();
    DUST.push({
      p: [
        c.p[0] + Math.cos(a) * r + c.u[0] * c.r * h * 0.7,
        c.p[1] + c.u[1] * c.r * (0.2 + h * 0.6),
        c.p[2] + Math.sin(a) * r + c.u[2] * c.r * h * 0.7 + 1.5,
      ],
      v: [2 + rn() * 7, 1 + rn() * 4, 1 + rn() * 4],
      t: -0,
      d: 2.2 + rn() * 2.4,
      r: 0.3 + rn() * 0.75,
      c: [0.52, 0.25, 0.12],
    });
  }
  ECO_VIEW = ecoSnapshot();
  submitDraw(Ld, 0.7);
  if (CORALS.filter((q) => q.v).every((q) => (ECO.oc[q.i] || 0) > 0.6)) ECO.hl = 0;
  ecoSave();
}
function troubleGone() {
  const N = TROUBLE;
  if (!N) return;
  ecoEvent(N.type == 'starfish' ? 'starfish_gone' : 'litter_removed', 'human', N.type, N.target, 0.75);
  N.st = 'gone';
  N.t = 0;
  soundEffect('puff', N.target);
  N.p = [...N.p];
  ecoCare(0.4);
  LURE = { p: N.target.map((v, i) => v + [0, 5, 7][i]), t: T + 90 };
  for (const F of FISH) if (!F.atHome && !F.cleaned && F.deadline) F.deadline = Math.min(F.deadline, 3 + rn() * 6);
  if (N.type == 'starfish')
    for (let i = 0; i < 10; i++)
      DUST.push({
        p: N.target.map((v) => v + (rn() - 0.5) * 4),
        v: [(rn() - 0.5) * 4, rn() * 2, 2],
        t: 0,
        d: 2 + rn() * 1.5,
        r: 0.3 + rn() * 0.4,
      });
  else newCoral(N);
  if (typeof disturbanceRemoved == 'function') disturbanceRemoved(N.type);
  if (!PREVIEW && !(typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) {
    ST.trouble = { day: dayNumber() + 14 + Math.floor(rn() * 8) };
    ST.rd = (ST.rd || 0) + 0.34;
    ecoSave();
  }
}
// a reward without words: where the thing lay, a new coral grows in time
const addCoral = (q) => {
  const c = {
    kind: q.kind,
    p: q.p,
    u: q.u,
    k: q.kind == 'branch' ? 0.62 : 0.7,
    f: q.f,
    b: q.b,
    b0: q.b,
    r: 4.9,
    day: q.day,
    d0: q.day,
    isNew: true,
    i: CORALS.length,
  };
  CORALS.push(c);
};
function newCoral(N) {
  if (CORALS.filter((c) => c.isNew).length >= 8) return;
  const p = N.type == 'bottle' ? N.target : N.target.map((v, i) => v + [-6, -2, 5][i]),
    o = aroundA(
      p,
      9,
      (a) => a.n[2] > 0 && a.O > 0.5 && CORALS.every((c) => dist(a.p, c.p) > c.r * 1.1 + 3) && uncovered(a),
    ).sort((a, b) => dist(a.p, p) - dist(b.p, p));
  if (!o.length) return;
  const a = o[0],
    q = {
      kind: rn() < 0.6 ? 'branch' : 'mushroom',
      p: a.p,
      u: norm(a.n.map((v, i) => v + [0, 0.5, 0.1][i])),
      f: rn() * 6,
      b: rn(),
      day: reefDay() + 1,
    };
  addCoral(q);
  ecoEvent('new_coral', q.kind, '', q.p, 0.7);
  growth();
  if (!PREVIEW && !(typeof FILM_RUNNING != 'undefined' && FILM_RUNNING)) {
    (ST.fresh = ST.fresh || []).push(q);
    saveState();
  }
}
// ---- when something happens: at most once in two to three weeks and only when somebody is watching
function troubleSchedule() {
  if (
    PREVIEW ||
    (typeof FILM_RUNNING != 'undefined' && FILM_RUNNING) ||
    troubleLoad ||
    TROUBLE ||
    DAYS < 8 ||
    INTRO ||
    SHOWCASE ||
    HOST ||
    RARE
  )
    return;
  const n = dayNumber();
  if (!ST.trouble || ST.trouble.day > n + 40) {
    ST.trouble = { day: n + 5 + Math.floor(rn() * 8) };
    saveState();
    return;
  }
  if (n < ST.trouble.day - (STORM > 0.6 ? 5 : 0)) return;
  const r = rn(),
    type =
      atNight() && DAYS >= 20 && r < 0.6 ? 'starfish' : DAYS >= 30 && r > 0.85 ? 'net' : atNight() ? null : 'bottle';
  if (!type) return;
  if (!EYE) camera();
  troubleNew(type);
  if (TROUBLE) {
    ST.trouble = { day: n, v: { type, from: +NOW() } };
    saveState();
  }
}
if (!PREVIEW) {
  for (const q of Array.isArray(ST.fresh) ? ST.fresh.slice(0, 8) : [])
    try {
      addCoral(q);
    } catch (e) {}
  if (CORALS.some((c) => c.isNew)) {
    growth();
    COLLISION_FIELD = GET_COLLISION_FIELD();
  }
}
let troubleLoad = !PREVIEW && ST.trouble && ST.trouble.v;
function troubleRestore() {
  if (!troubleLoad) return;
  const v = troubleLoad;
  troubleLoad = null;
  camera();
  troubleNew(v.type, { image: e01((NOW() - v.from) / 864e5 / 24) });
}
