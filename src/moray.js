// ---------- moray (Gymnothorax meleagris): a snake-like body along a curve, jaws that really open, a white mouth. It lives in holes of the rock
// The vertices are in the unrolled body: x = distance from the snout in cm, y = up, z = to the side. The shader bends them along 24 points of the spine.
const MORAY_LENGTH = 62,
  MORAY_POINTS = 24,
  MORAY_JAW = [5.1, -0.22]; // jaw joint
const MORAY_MESH = (() => {
  const V = [],
    I = [];
  // [distance, back, belly, half of the width]
  const PR = [
      [0, 0.34, -0.05, 0.22],
      [0.25, 0.66, -0.1, 0.56],
      [0.8, 0.94, -0.12, 0.8],
      [1.7, 1.2, -0.14, 0.98],
      [2.7, 1.42, -0.17, 1.14],
      [3.7, 1.72, -0.2, 1.3],
      [4.7, 2.0, -0.22, 1.44],
      [5.4, 2.16, -0.95, 1.52],
      [6.6, 2.34, -1.75, 1.56],
      [8.5, 2.36, -2.05, 1.52],
      [11, 2.1, -1.95, 1.42],
      [16, 1.95, -1.8, 1.36],
      [24, 1.8, -1.68, 1.28],
      [33, 1.6, -1.5, 1.12],
      [42, 1.32, -1.2, 0.88],
      [50, 0.98, -0.88, 0.58],
      [57, 0.56, -0.5, 0.28],
      [61, 0.2, -0.18, 0.09],
      [62, 0.03, -0.03, 0.02],
    ],
    pr = (s) => {
      let i = 0;
      while (i < PR.length - 2 && PR[i + 1][0] < s) i++;
      const a = PR[i],
        b = PR[i + 1],
        t = clampTo(0, 1, (s - a[0]) / (b[0] - a[0])),
        g = (k) => {
          const p = PR[Math.max(0, i - 1)],
            q = PR[Math.min(PR.length - 1, i + 2)],
            m0 = ((b[k] - p[k]) / (b[0] - p[0] || 1)) * (b[0] - a[0]),
            m1 = ((q[k] - a[k]) / (q[0] - a[0] || 1)) * (b[0] - a[0]);
          return (
            (2 * t ** 3 - 3 * t * t + 1) * a[k] +
            (t ** 3 - 2 * t * t + t) * m0 +
            (3 * t * t - 2 * t ** 3) * b[k] +
            (t ** 3 - t * t) * m1
          );
        };
      return [g(1), g(2), g(3)];
    };
  const v = (p, n, e) => (V.push(...p, ...n, ...e), V.length / 10 - 1),
    band = (A, B) => {
      for (let j = 0; j < A.length - 1; j++) I.push(A[j], B[j], A[j + 1], A[j + 1], B[j], B[j + 1]);
    };
  // trunk and upper jaw: at the front it is flat from below, the palate starts there
  const S = [];
  for (let s = 0; s < 8; s += 0.28) S.push(s);
  for (let s = 8; s < 56; s += 0.8) S.push(s);
  for (let s = 56; s <= 62.01; s += 0.5) S.push(Math.min(62, s));
  const M = 26;
  let front = null;
  for (const s of S) {
    const [h, b, w] = pr(s),
      A = [],
      c = s < 5.4 ? b : (h + b) / 2,
      short = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * 6.28319,
        x = Math.sin(a),
        y = Math.cos(a),
        q = Math.pow(Math.abs(y), 0.9) * Math.sign(y);
      short.push([s, y > 0 ? c + (h - c) * q : c + (c - b) * q, w * Math.sign(x) * Math.pow(Math.abs(x), 0.86)]);
    }
    const e = 0.15,
      [h1, b1, w1] = pr(Math.min(62, s + e)),
      kl = [(h1 - h) / e, (b - b1) / e, (w1 - w) / e];
    short.forEach((p, j) => {
      const a = (j / M) * 6.28319,
        ny = Math.cos(a) / Math.max(0.05, y1(Math.cos(a) > 0 ? h - c : c - b)),
        nz = Math.sin(a) / Math.max(0.05, w),
        n = norm([-(Math.cos(a) > 0 ? kl[0] : kl[1]) * Math.abs(ny) - kl[2] * Math.abs(nz), ny, nz]);
      A.push(v(p, n, [s < 5.4 && Math.cos(a) < -0.05 ? 1 : 0, j / M, w, 0]));
    });
    if (front) band(front, A);
    front = A;
  }
  function y1(x) {
    return Math.max(0.12, x);
  }
  // lower jaw: a trough with a white inside, at the back sunk into the throat
  front = null;
  let previousState = null;
  for (let s = 0.32; s <= 6.6; s += 0.24) {
    const t = (s - 0.32) / 6.28,
      w = (0.34 + 1.02 * Math.pow(t, 0.6)) * (s < 0.6 ? 0.75 : 1),
      hl = 0.5 + 1.05 * Math.pow(t, 0.8),
      yh = -0.2,
      A = [],
      B = [];
    for (let j = 0; j <= 14; j++) {
      const a = (j / 14) * Math.PI;
      A.push(
        v([s, yh - Math.sin(a) * hl, Math.cos(a) * w], norm([-0.25, -Math.sin(a) / hl, Math.cos(a) / w]), [
          2,
          j / 14,
          w,
          0,
        ]),
      );
    }
    for (let j = 0; j <= 10; j++) {
      const a = (j / 10) * Math.PI;
      B.push(
        v([s, yh - Math.sin(a) * hl * 0.42, Math.cos(a) * w * 0.96], norm([0, Math.sin(a) + 0.4, -Math.cos(a)]), [
          3,
          j / 10,
          w,
          0,
        ]),
      );
    }
    if (front) {
      band(front, A);
      band(previousState, B);
    }
    front = A;
    previousState = B;
  }
  // teeth: needles bent backwards, the largest at the front
  const tooth = (s, y, z, l, type) => {
    const sm = type == 4 ? -1 : 1,
      r = 0.055 + l * 0.07,
      sp = v([s + l * 0.35, y + sm * l, z * 0.93], [0, sm, 0], [type, 1, 0, 0]),
      K = [0, 1, 2, 3].map((k) => {
        const a = (k / 4) * 6.283;
        return v(
          [s + Math.cos(a) * r, y - sm * 0.06, z + Math.sin(a) * r],
          [Math.cos(a), 0, Math.sin(a)],
          [type, 0, 0, 0],
        );
      });
    for (let k = 0; k < 4; k++) I.push(K[k], K[(k + 1) % 4], sp);
  };
  for (let i = 0; i < 13; i++) {
    const s = 0.4 + i * 0.32,
      w = pr(s)[2] * 0.84;
    for (const z of [-1, 1]) tooth(s, pr(s)[1] + 0.02, z * w, (i % 3 ? 0.17 : 0.3) * (1 - i * 0.03), 4);
    const t = (s + 0.1) / 6.28;
    if (i < 12)
      for (const z of [-1, 1])
        tooth(
          s + 0.16,
          -0.22,
          z * (0.34 + 1.02 * Math.pow(t, 0.6)) * 0.86,
          (i % 3 == 1 ? 0.28 : 0.16) * (1 - i * 0.03),
          5,
        );
  }
  for (const s of [0.9, 1.7]) tooth(s, -0.1, 0, 0.42, 4);
  // eyes and the tubes of the nostrils
  const sphereOf = (c, r, type, os) => {
    let P = null;
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * 3.14159,
        A = [];
      for (let j = 0; j <= 14; j++) {
        const b = (j / 14) * 6.28319,
          n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a) * os];
        A.push(v([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n, [type, Math.sin(a) + (a > 1.6 ? 2 : 0), 0, 0]));
      }
      if (P) band(P, A);
      P = A;
    }
  };
  for (const z of [-1, 1]) {
    sphereOf([2.3, 0.78, z * 0.84], 0.34, 6, z);
    let P = null;
    for (const [d, r] of [
      [0, 0.075],
      [0.3, 0.07],
      [0.36, 0.05],
    ]) {
      const A = [];
      for (let j = 0; j <= 8; j++) {
        const a = (j / 8) * 6.283;
        A.push(
          v(
            [0.2 - d * 0.75, 0.42 + d * 0.55 + Math.sin(a) * r, z * (0.17 + d * 0.3) + Math.cos(a) * r],
            [0, Math.sin(a), Math.cos(a)],
            [8, d * 2.7, 0, 0],
          ),
        );
      }
      if (P) band(P, A);
      P = A;
    }
  }
  // a continuous fin hem: dorsal from the nape, anal from the middle of the body, they merge at the back
  for (const [from, sm] of [
    [8, 1],
    [31, -1],
  ]) {
    let P = null;
    for (let s = from; s <= 62; s += 0.6) {
      const [h, b] = pr(s),
        y = sm > 0 ? h : b,
        vy = (sm > 0 ? 0.95 : 0.6) * ss(from, from + 7, s) * (1 - 0.55 * ss(50, 62, s)),
        A = [0, 0.5, 1].map((k) =>
          v([s + k * vy * 0.4, y - sm * 0.12 + sm * k * (vy + 0.12), 0], [0, 0, 1], [7, k, 0, 0]),
        );
      if (P) band(P, A);
      P = A;
    }
  }
  return buildMesh(V, I);
})();
const MORAY_VERTICES = (st) =>
  HL +
  `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP;
uniform vec4 uBo[24];
uniform vec4 uNa[24];
uniform vec4 uMu; // opening of the jaws, where the morsel is, how large it is, breath
${st ? '' : 'out vec3 P,N,Q;\nout vec4 E;'}
void main(){
  vec3 p=aP,n=aN;
  float ty=aE.x,s0=aP.x;
  // jaws: the lower one tilts around the joint, the upper part of the head lifts a little
  bool lowerPart=ty>1.5&&ty<3.5||ty>4.5&&ty<5.5;
  if(s0<7.){
    float a=lowerPart?uMu.x:-uMu.x*.28*smoothstep(6.5,3.5,s0);
    vec2 q=p.xy-vec2(5.1,-.22);
    p.xy=vec2(5.1,-.22)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
    n.xy=vec2(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a));
  }
  float b=(p.x-uMu.y)/2.6;
  float thickness=1.+uMu.z*exp(-b*b)+uMu.w*exp(-pow((s0-9.5)/2.4,2.));
  if(!lowerPart)p.yz*=thickness;
  float f=clamp(p.x/62.,0.,.99999)*23.;
  int i=int(floor(f));
  float t=f-float(i);
  int i0=max(i-1,0),i2=min(i+1,23),i3=min(i+2,23);
  vec3 A=uBo[i0].xyz,B=uBo[i].xyz,C=uBo[i2].xyz,D=uBo[i3].xyz;
  vec3 m0=(C-A)*(i==0?1.:.5),m1=(D-B)*(i3==i2?1.:.5);
  float t2=t*t,t3=t2*t;
  vec3 X=B*(2.*t3-3.*t2+1.)+m0*(t3-2.*t2+t)+C*(3.*t2-2.*t3)+m1*(t3-t2);
  vec3 T=normalize(B*(6.*t2-6.*t)+m0*(3.*t2-4.*t+1.)+C*(6.*t-6.*t2)+m1*(3.*t2-2.*t));
  if(p.x<0.)X+=T*p.x;
  vec3 U=mix(uNa[i].xyz,uNa[i2].xyz,t);
  U=normalize(U-T*dot(U,T));
  vec3 Z=cross(U,T);
  vec3 w=X+U*p.y+Z*p.z;
  ${st ? '' : 'P=w;N=normalize(T*n.x+U*n.y+Z*n.z);Q=aP;E=aE;'}
  gl_Position=uVP*vec4(w,1.);
}`;
// outline of the hole: how far from the axis the edge is at a given angle
const OUTLINE = `
float outlineV(float r,float a){
  float f=uDn.w*2.7,outward=smoothstep(2.6,5.5,r);
  return 1.+(.07+.05*outward)*sin(a*2.+f)+(.035+.05*outward)*sin(a*3.+f*1.9)+.03*sin(a*7.+f*3.1);
}
`;
// is a point inside the hole visible through its mouth? v = direction to the eye
const THROUGH_MOUTH = `
bool throughMouth(vec3 p,vec3 v){
  float c=dot(v,uDn.xyz);
  if(c<.05)return false;
  vec3 u=p-uDi.xyz;
  u+=v*max(0.,1.-dot(u,uDn.xyz))/c;
  u-=uDn.xyz*dot(u,uDn.xyz);
  vec3 e=normalize(cross(abs(uDn.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),uDn.xyz));
  return length(u)<3.55*outlineV(3.55,atan(dot(u,cross(uDn.xyz,e)),dot(u,e)))*uDi.w/2.9;
}
`;
const pMoray = prog(
  MORAY_VERTICES(0),
  HL +
    `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform sampler2D uDepth,uPa;
uniform vec2 uShift,uRes;
uniform vec4 uDi,uDn;
uniform mat4 uVPc,uIVPc;` +
    WATER +
    SHADOW +
    FILM +
    OUTLINE +
    THROUGH_MOUTH +
    `
vec2 mb(vec2 p){
  vec2 i=floor(p);
  float a=9.,k=0.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){
    vec2 c=i+vec2(float(x),float(y));
    vec2 r=fract(sin(vec2(dot(c,vec2(127.1,311.7)),dot(c,vec2(269.5,183.3))))*43758.5453);
    float d=length(c+.2+.6*r-p)-.16*r.x;
    if(d<a){a=d;k=r.y;}
  }
  return vec2(a,k);
}
float mh(vec2 p){
  vec2 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  float a=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5),b=fract(sin(dot(i+vec2(1.,0.),vec2(127.1,311.7)))*43758.5),
    c=fract(sin(dot(i+vec2(0.,1.),vec2(127.1,311.7)))*43758.5),d=fract(sin(dot(i+vec2(1.,1.),vec2(127.1,311.7)))*43758.5);
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  // in the mouth of the hole bumps of the rock do not hide the body, there the shape of the hole decides; what sticks out higher still hides it
  float hh=textureLod(uDepth,z.xy,0.).r;
  if(z.z>hh+8e-6){
    vec3 kd=P-uDi.xyz;
    float vd=dot(kd,uDn.xyz);
    if(uDi.w<=0.||vd>4.5||length(kd-uDn.xyz*vd)>uDi.w*1.35||dot(N,uEye-P)<0.||vd<1.&&!throughMouth(P,normalize(uEye-P)))discard;
    vec4 w=uIVPc*vec4(vec3(z.xy,hh)*2.-1.,1.);
    if(dot(w.xyz/w.w-uDi.xyz,uDn.xyz)>2.6)discard;
  }
  if(wholeMask(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uEye-P);
  if(dot(n,v)<0.)n=-n;
  vec3 a=vec3(.5);
  float ao=1.,le=.10,translucency=0.;
  // unrolled skin: along the body and around it from the back down
  float around=(E.y>.5?1.-E.y:E.y)*2.;
  if(E.x>1.5&&E.x<2.5)around=1.-.5*sin(E.y*3.14159);
  vec2 u=vec2(Q.x,around*E.z*3.9+(Q.z>0.?17.:0.));
  if(E.x<.5||E.x>1.5&&E.x<2.5||E.x>6.5&&E.x<7.5){
    if(E.x>6.5)u=vec2(Q.x,Q.y*1.3+31.);
    float hu=2.9-1.05*smoothstep(2.,14.,Q.x)+.7*smoothstep(38.,60.,Q.x);
    vec2 m=mb((u+.18*vec2(mh(u*2.),mh(u*2.+7.)))*hu),m2=mb(u*hu*2.3+5.);
    vec3 basePass=mix(vec3(.105,.050,.020),vec3(.19,.098,.042),mh(u*vec2(.5,.9)));
    basePass*=.72+.42*mh(u*9.);
    basePass=mix(basePass,basePass*vec3(1.35,1.25,1.05),smoothstep(.45,1.,around)*.6);
    a=mix(basePass,vec3(.030,.016,.010),smoothstep(.40,.27,m.x)*.75);
    a=mix(a,mix(vec3(.80,.74,.58),vec3(.62,.52,.34),m.y),smoothstep(.215,.155,m.x)*(.75+.25*m.y));
    a=mix(a,vec3(.60,.50,.34),smoothstep(.17,.10,m2.x)*step(.35,m.x)*.35);
    // gill opening in a dark spot, wrinkles of the throat, a light tip of the tail
    float g=length((vec2(Q.x-11.2,Q.y+.35))*vec2(.9,1.25));
    if(E.x<.5){
      a=mix(a,vec3(.016,.010,.008),smoothstep(1.05,.6,g)*.92);
      float vr=abs(sin(around*34.+sin(Q.x*1.3)))*smoothstep(4.8,7.,Q.x)*smoothstep(13.,9.,Q.x)*smoothstep(.45,.75,around);
      ao*=1.-.35*smoothstep(.55,.0,vr)*smoothstep(4.8,7.,Q.x)*smoothstep(13.,9.,Q.x)*smoothstep(.45,.75,around);
    }
    a=mix(a,vec3(.72,.68,.55),smoothstep(59.5,61.5,Q.x));
    if(E.x>6.5){
      a=mix(a*.85,vec3(.50,.44,.30),smoothstep(.75,1.,E.y)*.6);
      translucency=.35;
    }
    if(E.x<2.5)ao*=mix(1.,.72,smoothstep(.72,1.,around));
    le=.16;
  } else if(E.x<1.5||E.x<3.5){
    // the inside of the mouth is really white, darkening towards the throat
    float hl=smoothstep(2.6,5.4,Q.x);
    a=mix(vec3(.86,.80,.74),vec3(.40,.17,.14),hl*.8);
    a*=.86+.14*sin(Q.x*9.+abs(Q.z)*4.);
    ao=mix(.95,.10,hl)*mix(.35,1.,smoothstep(.02,.3,uMuF));
    if(E.x<1.5&&Q.x>4.9)ao*=.4;
    translucency=.25;
    le=.22;
  } else if(E.x<5.5){
    a=mix(vec3(.74,.70,.60),vec3(.92,.91,.86),E.y);
    translucency=.5;
    le=.3;
  } else if(E.x<6.5){
    float r=E.y;
    a=vec3(.012,.014,.02);
    if(r<2.){
      a=mix(vec3(.004),vec3(.70,.50,.20),smoothstep(.50,.56,r));
      a=mix(a,vec3(.86,.80,.62),smoothstep(.72,.60,r)*smoothstep(.50,.56,r)*.7);
      a=mix(a,vec3(.08,.045,.02),smoothstep(.80,.93,r));
    }
    le=.7;
  } else a=mix(vec3(.13,.065,.03),vec3(.75,.62,.30),smoothstep(.4,1.,E.y));
  // it is dim at the hole and a part of the body inside lies in the shadow of the rock
  if(uDi.w>0.)ao*=mix(.10,1.,smoothstep(-1.5,4.2,dot(P-uDi.xyz,uDn.xyz)));
  float nl=dot(n,uS);
  vec3 sl=uSl*shadowM(P+n*.15)*causticAmount(P,1.2);
  vec3 c=a*(sl*max((nl+.18)/1.39,0.)*mix(.35,1.,ao)+surroundings(n)*ao)+a*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*translucency*ao;
  vec3 h=normalize(v+uS);
  c+=(sl*(pow(max(dot(n,h),0.),34.)+(E.x>5.5&&E.x<6.5?9.*pow(max(dot(n,h),0.),260.):0.))+surroundings(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.8)*le*ao;
  c*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  o=vec4(film(fog(c,P)+texture(uPa,q).rgb*min(length(P-uEye)*.0008,1.),q),1.);
}`
      .replace('uniform vec4 uDi,uDn;', 'uniform vec4 uDi,uDn;')
      .replace('void main(){', 'uniform float uMuF;\nvoid main(){'),
  'moray',
);
const pMorayShadow = prog(
  MORAY_VERTICES(1),
  `#version 300 es
void main(){}`,
  'shadow of the moray',
);
// A hole in the rock: a rocky rim that slopes into the surrounding surface, and inside a tunnel into the dark. It is a real shape,
// so the rim covers the body of the moray and the opening has depth from every angle. Vertex: x = radius, y = height above the rock, z = angle;
// the normal carries the direction of the profile, aE.x is the place on the profile (0 outer foot, 1 end of the tunnel).
const HOLE_PROFILE = [
  [8.4, -6.5],
  [7.4, -3.4],
  [6.3, -1.3],
  [5.3, 0.1],
  [4.5, 0.95],
  [3.85, 1.25],
  [3.3, 1.0],
  [2.98, 0.35],
  [2.9, -0.8],
  [3.0, -2.6],
  [2.85, -5],
  [2.3, -8],
  [0.02, -9.5],
];
const pDir = prog(
  HL +
    `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP;
uniform vec4 uDi,uDn;
out vec3 P,N,Q;
out float J;` +
    OUTLINE +
    `vec3 point(vec2 p,float a){
  float f=uDn.w*2.7,r=p.x*outlineV(p.x,a);
  float h=p.y+smoothstep(-2.,.6,p.y)*(.42*sin(a*2.+f*1.3)+.26*sin(a*5.+f*.7)+.12*sin(a*11.+f));
  return vec3(cos(a)*r,sin(a)*r,h)*vec3(uDi.w/2.9,uDi.w/2.9,1.);
}
void main(){
  vec3 q=normalize(cross(abs(uDn.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),uDn.xyz)),r=cross(uDn.xyz,q);
  vec3 b=point(aP.xy,aP.z),t=point(aP.xy,aP.z+.03)-b,u=point(aP.xy+aN.xy*.05,aP.z)-b,n=normalize(cross(u,t));
  Q=b;
  J=aE.x;
  P=uDi.xyz+q*b.x+r*b.y+uDn.xyz*b.z;
  N=q*n.x+r*n.y+uDn.xyz*n.z;
  gl_Position=uVP*vec4(P,1.);
}`,
  HL +
    `in vec3 P,N,Q;
in float J;
out vec4 o;
uniform sampler2D uDepth,uPa;
uniform vec2 uShift,uRes;
uniform mat4 uVPc,uIVPc;
uniform vec4 uDi,uDn;` +
    WATER +
    SHADOW +
    FILM +
    OUTLINE +
    THROUGH_MOUTH +
    `
float dh(vec3 p){
  return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);
}
float ds(vec3 p){
  vec3 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  vec2 e=vec2(1.,0.);
  return mix(mix(mix(dh(i),dh(i+e.xyy),f.x),mix(dh(i+e.yxy),dh(i+e.xxy),f.x),f.y),
    mix(mix(dh(i+e.yyx),dh(i+e.xyx),f.x),mix(dh(i+e.yxx),dh(i+e.xxx),f.x),f.y),f.z);
}
float dorsal(vec3 p){
  return ds(p*.9)*.55+ds(p*2.1)*.28+ds(p*5.3)*.12+ds(p*12.)*.05;
}
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  float hh=textureLod(uDepth,z.xy,0.).r;
  vec4 w=uIVPc*vec4(vec3(z.xy,hh)*2.-1.,1.);
  vec3 v=normalize(uEye-P);
  float rock=length(w.xyz/w.w-uEye),l=length(P-uEye),a;
  if(J>.5){
    // tunnel: visible through the rock only if nothing stands in front of the mouth
    if(!throughMouth(P,v))discard;
    float k=max(0.,1.-Q.z)/dot(v,uDn.xyz);
    a=smoothstep(-3.,-2.2,rock-(l-min(k,l-1.)));
  } else a=smoothstep(-.1,.8,rock-l); // the foot blends into the rock
  if(a<.01)discard;
  vec3 n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec3 X=P+uDn.w*3.;
  float e=.12,b0=dorsal(X);
  vec3 g=vec3(dorsal(X+vec3(e,0.,0.)),dorsal(X+vec3(0.,e,0.)),dorsal(X+vec3(0.,0.,e)))-b0;
  n=normalize(n-(g-n*dot(g,n))/e*.75);
  // rock overgrown with pink algae, darker in hollows, a green film in places
  float m=ds(X*.55+4.);
  vec3 c=mix(vec3(.20,.17,.15),vec3(.36,.25,.27),smoothstep(.35,.65,m));
  c=mix(c,vec3(.17,.21,.12),smoothstep(.55,.75,ds(X*.8+11.))*.6);
  c*=.55+.95*b0;
  c=mix(c,vec3(.44,.36,.36),smoothstep(.55,.8,ds(X*3.1+7.))*.25);
  float hl=smoothstep(.9,-3.6,Q.z)*step(.45,J),ao=mix(1.,.0,pow(hl,.55));
  ao*=mix(1.,.55,smoothstep(.62,.25,b0));
  float nl=dot(n,uS);
  vec3 sl=uSl*shadowM(P+n*.15)*causticAmount(P,1.2);
  vec3 s=c*(sl*max((nl+.12)/1.25,0.)*ao*ao+surroundings(n)*ao);
  s*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  o=vec4(film(fog(s,P)*mix(1.,.35+.65*ao,hl),q)*a,a);
}`,
  'hole',
);
const HOLE_MESH = (() => {
  const V = [],
    I = [],
    n = 56,
    H = [];
  // smoothing the profile so that the rim is round
  for (let i = 0; i < HOLE_PROFILE.length - 1; i++)
    for (let k = 0; k < 3; k++) {
      const g = (j, c) => HOLE_PROFILE[clampTo(0, HOLE_PROFILE.length - 1, j)][c],
        t = k / 3,
        short = (c) => {
          const [a, b, d, e] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)];
          return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3);
        };
      H.push([short(0), short(1), (i + t) / (HOLE_PROFILE.length - 1)]);
    }
  H.push([0.02, -9.5, 1]);
  H.forEach(([r, h, s], i) => {
    const a = H[Math.max(0, i - 1)],
      b = H[Math.min(H.length - 1, i + 1)],
      t = norm([b[0] - a[0], b[1] - a[1], 0]);
    for (let j = 0; j <= n; j++) V.push(r, h, (j / n) * 6.28319, ...t, s, 0, 0, 0);
    if (i) for (let j = 0; j < n; j++) {
      const p = (i - 1) * (n + 1) + j,
        q = i * (n + 1) + j;
      I.push(p, q, p + 1, p + 1, q, q + 1);
    }
  });
  return buildMesh(V, I);
})();
AHEAD.push(pMoray, pDir);
let MORAY = null,
  HUNT = null; // the hunt in progress
const morayNew = (i) => ({
  eel: true,
  i,
  d: { sizeF: 1 },
  k: 1,
  len: 12,
  p: [...HOLES[i].p],
  f: [...HOLES[i].g],
  v: 0,
  rr: 10,
  needState: needsNew(),
  state: 'hole',
  knock: 0,
  out: 14,
  mu: 0.1,
  sunUp: 0,
  neighbors: 0,
  vl: 0,
  moonPhase: 0,
  mt: 60,
  hl: [...addScaled(addScaled(HOLES[i].p, HOLES[i].n, 6), HOLES[i].g, 9)],
  ST: [],
  B: new Float32Array(MORAY_POINTS * 4),
  N: new Float32Array(MORAY_POINTS * 4),
});
// resting place of the head in front of the hole: out perpendicularly and then to the free side, swaying slowly
const morayCalm = (m, D) =>
  addScaled(addScaled(D.p, D.n, 5.2 + 0.5 * Math.sin(T * 0.31)), D.g, 8 + 1.6 * Math.sin(T * 0.23 + 1)).map(
    (v, i) => v + [0.4, 0.9, 0.5][i] * Math.sin(T * (0.42 + i * 0.13) + i),
  );
// trail: from the snout back. In a hole it is an arc from the opening to the head, at the back it goes on straight into the rock
function morayArc(m, D) {
  const h = m.hl,
    l = dist(h, D.p),
    a = m.f.map((v) => -v * l * 1.05),
    b = D.n.map((v) => -v * l * 1.05),
    S = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26,
      t2 = t * t,
      t3 = t2 * t;
    S.push(
      [0, 1, 2].map(
        (k) => h[k] * (2 * t3 - 3 * t2 + 1) + a[k] * (t3 - 2 * t2 + t) + D.p[k] * (3 * t2 - 2 * t3) + b[k] * (t3 - t2),
      ),
    );
  }
  let d = 0;
  for (let i = 1; i < S.length; i++) d += dist(S[i], S[i - 1]);
  m.emerged = d;
  for (let i = 1; i < 60; i++) S.push(addScaled(D.p, D.n, -i * 1.6));
  return S;
}
// lays the body along the trail: 24 evenly spaced points and an up direction carried along the spine
function morayBody(m, S, from) {
  const short = MORAY_LENGTH / (MORAY_POINTS - 1),
    P = [];
  let j = 0,
    d = 0,
    l = dist(S[0], S[1]);
  for (let i = 0; i < MORAY_POINTS; i++) {
    const c = from + i * short;
    while (d + l < c && j < S.length - 2) {
      d += l;
      j++;
      l = dist(S[j], S[j + 1]);
    }
    P.push(lerp(S[j], S[j + 1], l > 1e-6 ? (c - d) / l : 0));
  }
  let up = [0, 1, 0];
  const Q = P.map((p, i) => {
    const t = norm(P[Math.min(MORAY_POINTS - 1, i + 1)].map((v, k) => v - P[Math.max(0, i - 1)][k]));
    up = [0, 1, 2].map((k) => up[k] + (k == 1 ? 0.12 : 0));
    up = norm(addScaled(up, t, -dot(up, t)));
    const z = cross(up, t),
      s = i / (MORAY_POINTS - 1),
      a = m.vl * (0.25 + 2.5 * s) * (1 - 0.3 * s) * Math.sin(m.moonPhase - s * 13);
    m.N.set([...up, 0], i * 4);
    return addScaled(p, z, a);
  });
  Q.forEach((p, i) => m.B.set([...p, 0], i * 4));
  m.p = [...Q[0]];
  // bounds of the visible part
  const n = m.state == 'hole' ? Math.max(1, Math.ceil((m.emerged - m.knock) / short) + 1) : MORAY_POINTS;
  const V = Q.slice(0, Math.min(MORAY_POINTS, n)),
    c = [0, 1, 2].map((k) => (Math.min(...V.map((p) => p[k])) + Math.max(...V.map((p) => p[k]))) / 2);
  m.st = c;
  m.rr = Math.max(...V.map((p) => dist(p, c))) + 4.2;
  m.isHidden = m.state == 'hole' && m.knock > m.emerged - 0.5;
}
const morayHead = (m) => {
  const a = [...m.B.slice(0, 3)],
    b = [...m.B.slice(4, 7)];
  return { p: a, f: norm(a.map((v, i) => v - b[i])) };
};
const morayUniforms = (m) => ({
  uBo: m.B,
  uNa: m.N,
  uMu: [m.mu, m.neighbors, m.sunUp, 0.05 * Math.sin((m.de || 0) + 1)],
  uMuF: m.mu,
});
function morayShadow(vp) {
  if (!MORAY || ECO.n.morays < 0.3 || MORAY.isHidden || !MORAY.st) return;
  identityOf(pMorayShadow);
  un({ uVP: vp, ...morayUniforms(MORAY) });
  draw(MORAY_MESH);
}
const morayList = () => {
  const o = [];
  if (!MORAY || ECO.n.morays < 0.3) return o;
  HOLES.forEach((D, i) => {
    if (Math.abs(D.p[1] - EYE[1]) < stripVisible(32) && !(MORAY.i == i && !MORAY.isHidden && MORAY.state == 'hole'))
      o.push({ hole: D, p: addScaled(D.p, D.n, -1), rr: 9.5, len: 3, d: { sizeF: 1 }, k: 1 });
  });
  if (!MORAY.isHidden && MORAY.st && Math.abs(MORAY.st[1] - EYE[1]) < stripVisible(32) + MORAY.rr)
    o.push({
      eel: MORAY,
      hole: MORAY.state == 'hole' ? HOLES[MORAY.i] : null,
      p: MORAY.st,
      rr: MORAY.rr + (MORAY.state == 'hole' ? 6 : 0),
      len: 9,
      d: { sizeF: 1 },
      k: 1,
    });
  return o;
};
function morayDraw(s, F, pl) {
  const D = F.hole;
  if (D) {
    gl.enable(gl.BLEND);
    setOf(pDir, s, pl);
    un({ uDi: [...D.p, D.r], uDn: [...D.n, D.f] });
    draw(HOLE_MESH);
    gl.disable(gl.BLEND);
  }
  if (!F.eel) return;
  gl.disable(gl.BLEND);
  setOf(pMoray, s, pl);
  un({ ...morayUniforms(F.eel), uDi: D ? [...D.p, D.r] : [0, 0, 0, 0], uDn: D ? [...D.n, D.f] : [0, 0, 1, 0] });
  draw(MORAY_MESH);
}
// ---- life of the moray: it looks out of the hole and breathes with its mouth open, sometimes it swims along the rock to another hole. predators.js controls the hunt
function morayTrail(m) {
  if (!m.ST.length || dist(m.ST[0], m.hl) > 0.7) m.ST.unshift([...m.hl]);
  if (m.ST.length > 130) m.ST.length = 130;
}
function morayStep(dt) {
  const m = MORAY;
  if (!m || !dt) return;
  const D = HOLES[m.i],
    hunt = HUNT && HUNT.D === m;
  m.de = (m.de || 0) + dt * 2.5;
  m.vl += ((m.state == 'swim' ? 1 : 0) - m.vl) * (1 - Math.exp(-dt * 2.2));
  if (m.sunUp > 0) {
    m.neighbors += dt * 2.6;
    if (m.neighbors > 24) m.sunUp = Math.max(0, m.sunUp - dt * 0.12);
  }
  const breathing = 0.13 + 0.1 * Math.sin(m.de) + 0.25 * Math.max(0, Math.sin(T * 0.11 + 2) - 0.93) * 10;
  if (!hunt || HUNT.phase == 'stalks') m.mu += (breathing - m.mu) * (1 - Math.exp(-dt * 5));
  if (m.state == 'hole') {
    if (!hunt || HUNT.phase == 'stalks') {
      const c = morayCalm(m, D);
      let g = norm([D.g[0], D.g[1] + 0.15 * Math.sin(T * 0.37), D.g[2] + 0.25 * Math.sin(T * 0.19)]);
      const K = hunt ? HUNT.K : null;
      if (K) {
        const k = norm(K.p.map((v, i) => v - m.hl[i]));
        if (dot(k, D.g) > -0.1) g = norm(lerp(g, k, 0.75));
      }
      for (let i = 0; i < 3; i++) m.hl[i] += (c[i] - m.hl[i]) * (1 - Math.exp(-dt * 1.6));
      m.f = norm(lerp(m.f, g, 1 - Math.exp(-dt * 1.8)));
      // the film hides the moray until it introduces it itself, and sends it back in after the hunt
      if (m.filmHidden) m.knock = Math.min((m.emerged || 0) + 3, m.knock + dt * 1.9);
      else m.knock = Math.max(0, m.knock - dt * (m.knock > 6 ? 5 : 2.2));
      if (!hunt && !HUNT && !m.filmHidden && (m.mt -= dt) < 0) morayEmerge(m);
    }
    m.ST = morayArc(m, D);
    morayBody(m, m.ST, m.knock);
    morayHolds(m, dt);
    return;
  }
  // free swimming: the head looks for a way close to the rock, the body goes exactly behind it
  m.moonPhase += dt * 7.2;
  const C = HOLES[m.target],
    entry = addScaled(C.p, C.n, 7);
  let c = m.inside ? addScaled(C.p, C.n, -80) : m.close ? addScaled(C.p, C.n, -4) : entry;
  if (!m.inside && m.close && dist(m.hl, C.p) < 2.2) m.inside = true;
  if (!m.close && dist(m.hl, entry) < 4) m.close = true;
  let d = norm(c.map((v, i) => v - m.hl[i]));
  if (!m.close) {
    const o = clearance(...m.hl),
      g = grad(...m.hl);
    if (m.start < 9) d = norm(addScaled(d, HOLES[m.i].n, 1.6));
    else {
      d = norm(addScaled(d, g, o < 4.5 ? (4.5 - o) * 0.55 : 0));
      if (o > 9) d[2] -= 0.35;
    }
    d[0] += 0.2 * Math.sin(T * 0.9);
  }
  // an urchin has spines around it that the moray must not run into: the head avoids it in an arc and the body follows
  if (!m.inside)
    for (const J of URCHINS) {
      if (DAYS < J.day) continue;
      const q = onTheWay(J.C, J.u),
        o = m.hl.map((v, i) => v - q.p[i] - q.n[i] * J.k * 0.55),
        l = Math.hypot(...o),
        R = J.k * 5.9 + 11;
      if (l < R) d = norm(addScaled(d, norm(o), (1 - l / R) * 3));
    }
  m.f = norm(lerp(m.f, norm(d), 1 - Math.exp(-dt * (m.close ? 5 : 2.4))));
  m.v += ((m.inside ? 17 : 12.5) - m.v) * (1 - Math.exp(-dt * 1.5));
  m.hl = addScaled(m.hl, m.f, m.v * dt);
  m.start += m.v * dt;
  morayTrail(m);
  morayBody(m, [m.hl, ...m.ST], 0);
  if ((m.inside && dot(addScaled(m.hl, C.p, -1), C.n) < -MORAY_LENGTH) || m.start > 420) {
    m.i = m.target;
    m.state = 'hole';
    m.hl = morayCalm(m, C);
    m.f = [...C.g];
    m.ST = morayArc(m, C);
    m.knock = m.emerged + 9;
    m.v = 0;
    m.mt = 150 + rn() * 160;
    morayBody(m, m.ST, m.knock);
  }
}
function morayEmerge(m, whereTo) {
  const K = HOLES.map((_, i) => i).filter((i) => i != m.i);
  if (!K.length) return;
  // a neighbouring hole, preferably the one nearer to the viewer
  K.sort(
    (a, b) =>
      Math.abs(HOLES[a].p[1] - EYE[1]) +
      dist(HOLES[a].p, m.hl) * 0.7 -
      Math.abs(HOLES[b].p[1] - EYE[1]) -
      dist(HOLES[b].p, m.hl) * 0.7,
  );
  m.target = whereTo ?? K[0];
  m.state = 'swim';
  m.start = 0;
  m.close = m.inside = false;
  m.v = 4;
  m.ST = m.ST.filter((_, i) => i);
}
