// ---------- muréna (Gymnothorax meleagris): hadovité tělo podél křivky, skutečně otvírací čelisti, bílá tlama. Bydlí v dírách skály
// Vrcholy jsou v rozvinutém těle: x = vzdálenost od čenichu v cm, y = nahoru, z = do strany. Shader je ohne podle 24 bodů páteře.
const MUL = 62,
  MUB = 24,
  MUK = [5.1, -0.22]; // čelistní kloub
const MUSIT = (() => {
  const V = [],
    I = [];
  // [vzdálenost, hřbet, břicho, půlka šířky]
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
        t = mez(0, 1, (s - a[0]) / (b[0] - a[0])),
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
    pas = (A, B) => {
      for (let j = 0; j < A.length - 1; j++) I.push(A[j], B[j], A[j + 1], A[j + 1], B[j], B[j + 1]);
    };
  // trup a horní čelist: vpředu je zespodu plochá, tam začíná patro
  const S = [];
  for (let s = 0; s < 8; s += 0.28) S.push(s);
  for (let s = 8; s < 56; s += 0.8) S.push(s);
  for (let s = 56; s <= 62.01; s += 0.5) S.push(Math.min(62, s));
  const M = 26;
  let pred = null;
  for (const s of S) {
    const [h, b, w] = pr(s),
      A = [],
      c = s < 5.4 ? b : (h + b) / 2,
      kr = [];
    for (let j = 0; j <= M; j++) {
      const a = (j / M) * 6.28319,
        x = Math.sin(a),
        y = Math.cos(a),
        q = Math.pow(Math.abs(y), 0.9) * Math.sign(y);
      kr.push([s, y > 0 ? c + (h - c) * q : c + (c - b) * q, w * Math.sign(x) * Math.pow(Math.abs(x), 0.86)]);
    }
    const e = 0.15,
      [h1, b1, w1] = pr(Math.min(62, s + e)),
      kl = [(h1 - h) / e, (b - b1) / e, (w1 - w) / e];
    kr.forEach((p, j) => {
      const a = (j / M) * 6.28319,
        ny = Math.cos(a) / Math.max(0.05, y1(Math.cos(a) > 0 ? h - c : c - b)),
        nz = Math.sin(a) / Math.max(0.05, w),
        n = norm([-(Math.cos(a) > 0 ? kl[0] : kl[1]) * Math.abs(ny) - kl[2] * Math.abs(nz), ny, nz]);
      A.push(v(p, n, [s < 5.4 && Math.cos(a) < -0.05 ? 1 : 0, j / M, w, 0]));
    });
    if (pred) pas(pred, A);
    pred = A;
  }
  function y1(x) {
    return Math.max(0.12, x);
  }
  // spodní čelist: koryto s bílým vnitřkem, vzadu zapuštěné do hrdla
  pred = null;
  let pr2 = null;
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
    if (pred) {
      pas(pred, A);
      pas(pr2, B);
    }
    pred = A;
    pr2 = B;
  }
  // zuby: dozadu zahnuté jehly, největší vpředu
  const zub = (s, y, z, l, typ) => {
    const sm = typ == 4 ? -1 : 1,
      r = 0.055 + l * 0.07,
      sp = v([s + l * 0.35, y + sm * l, z * 0.93], [0, sm, 0], [typ, 1, 0, 0]),
      K = [0, 1, 2, 3].map((k) => {
        const a = (k / 4) * 6.283;
        return v(
          [s + Math.cos(a) * r, y - sm * 0.06, z + Math.sin(a) * r],
          [Math.cos(a), 0, Math.sin(a)],
          [typ, 0, 0, 0],
        );
      });
    for (let k = 0; k < 4; k++) I.push(K[k], K[(k + 1) % 4], sp);
  };
  for (let i = 0; i < 13; i++) {
    const s = 0.4 + i * 0.32,
      w = pr(s)[2] * 0.84;
    for (const z of [-1, 1]) zub(s, pr(s)[1] + 0.02, z * w, (i % 3 ? 0.17 : 0.3) * (1 - i * 0.03), 4);
    const t = (s + 0.1) / 6.28;
    if (i < 12)
      for (const z of [-1, 1])
        zub(
          s + 0.16,
          -0.22,
          z * (0.34 + 1.02 * Math.pow(t, 0.6)) * 0.86,
          (i % 3 == 1 ? 0.28 : 0.16) * (1 - i * 0.03),
          5,
        );
  }
  for (const s of [0.9, 1.7]) zub(s, -0.1, 0, 0.42, 4);
  // oči a trubičky nozder
  const kou = (c, r, typ, os) => {
    let P = null;
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * 3.14159,
        A = [];
      for (let j = 0; j <= 14; j++) {
        const b = (j / 14) * 6.28319,
          n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a) * os];
        A.push(v([c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r], n, [typ, Math.sin(a) + (a > 1.6 ? 2 : 0), 0, 0]));
      }
      if (P) pas(P, A);
      P = A;
    }
  };
  for (const z of [-1, 1]) {
    kou([2.3, 0.78, z * 0.84], 0.34, 6, z);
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
      if (P) pas(P, A);
      P = A;
    }
  }
  // souvislý ploutevní lem: hřbetní od týla, řitní od půlky těla, vzadu splývají
  for (const [od, sm] of [
    [8, 1],
    [31, -1],
  ]) {
    let P = null;
    for (let s = od; s <= 62; s += 0.6) {
      const [h, b] = pr(s),
        y = sm > 0 ? h : b,
        vy = (sm > 0 ? 0.95 : 0.6) * ss(od, od + 7, s) * (1 - 0.55 * ss(50, 62, s)),
        A = [0, 0.5, 1].map((k) =>
          v([s + k * vy * 0.4, y - sm * 0.12 + sm * k * (vy + 0.12), 0], [0, 0, 1], [7, k, 0, 0]),
        );
      if (P) pas(P, A);
      P = A;
    }
  }
  return sitD(V, I);
})();
const MUVR = (st) =>
  HL +
  `layout(location=0)in vec3 aP;
layout(location=1)in vec3 aN;
layout(location=2)in vec4 aE;
uniform mat4 uVP;
uniform vec4 uBo[24];
uniform vec4 uNa[24];
uniform vec4 uMu; // rozevření čelistí, kde je sousto, jak je velké, dech
${st ? '' : 'out vec3 P,N,Q;\nout vec4 E;'}
void main(){
  vec3 p=aP,n=aN;
  float ty=aE.x,s0=aP.x;
  // čelisti: spodní se sklopí kolem kloubu, horní část hlavy se o kousek zvedne
  bool dol=ty>1.5&&ty<3.5||ty>4.5&&ty<5.5;
  if(s0<7.){
    float a=dol?uMu.x:-uMu.x*.28*smoothstep(6.5,3.5,s0);
    vec2 q=p.xy-vec2(5.1,-.22);
    p.xy=vec2(5.1,-.22)+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
    n.xy=vec2(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a));
  }
  float b=(p.x-uMu.y)/2.6;
  float sir=1.+uMu.z*exp(-b*b)+uMu.w*exp(-pow((s0-9.5)/2.4,2.));
  if(!dol)p.yz*=sir;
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
// obrys díry: jak daleko od osy je v daném úhlu okraj
const OBRYS = `
float obrys(float r,float a){
  float f=uDn.w*2.7,ven=smoothstep(2.6,5.5,r);
  return 1.+(.07+.05*ven)*sin(a*2.+f)+(.035+.05*ven)*sin(a*3.+f*1.9)+.03*sin(a*7.+f*3.1);
}
`;
// je bod uvnitř díry vidět skrz ústí? v = směr k oku
const USTIM = `
bool ustim(vec3 p,vec3 v){
  float c=dot(v,uDn.xyz);
  if(c<.05)return false;
  vec3 u=p-uDi.xyz;
  u+=v*max(0.,1.-dot(u,uDn.xyz))/c;
  u-=uDn.xyz*dot(u,uDn.xyz);
  vec3 e=normalize(cross(abs(uDn.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),uDn.xyz));
  return length(u)<3.55*obrys(3.55,atan(dot(u,cross(uDn.xyz,e)),dot(u,e)))*uDi.w/2.9;
}
`;
const pMur = prog(
  MUVR(0),
  HL +
    `in vec3 P,N,Q;
in vec4 E;
out vec4 o;
uniform sampler2D uHl,uPa;
uniform vec2 uPosun,uRoz;
uniform vec4 uDi,uDn;
uniform mat4 uVPc,uIVPc;` +
    VODA +
    STIN +
    FILM +
    OBRYS +
    USTIM +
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
  // v ústí díry hrbolky skály tělo nezakrývají, tam rozhoduje tvar díry; co z ní vyčnívá výš, zakrývá dál
  float hh=textureLod(uHl,z.xy,0.).r;
  if(z.z>hh+8e-6){
    vec3 kd=P-uDi.xyz;
    float vd=dot(kd,uDn.xyz);
    if(uDi.w<=0.||vd>4.5||length(kd-uDn.xyz*vd)>uDi.w*1.35||dot(N,uOko-P)<0.||vd<1.&&!ustim(P,normalize(uOko-P)))discard;
    vec4 w=uIVPc*vec4(vec3(z.xy,hh)*2.-1.,1.);
    if(dot(w.xyz/w.w-uDi.xyz,uDn.xyz)>2.6)discard;
  }
  if(celyMaska(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uOko-P);
  if(dot(n,v)<0.)n=-n;
  vec3 a=vec3(.5);
  float ao=1.,le=.10,pru=0.;
  // rozvinutá kůže: podél těla a kolem něj od hřbetu dolů
  float kol=(E.y>.5?1.-E.y:E.y)*2.;
  if(E.x>1.5&&E.x<2.5)kol=1.-.5*sin(E.y*3.14159);
  vec2 u=vec2(Q.x,kol*E.z*3.9+(Q.z>0.?17.:0.));
  if(E.x<.5||E.x>1.5&&E.x<2.5||E.x>6.5&&E.x<7.5){
    if(E.x>6.5)u=vec2(Q.x,Q.y*1.3+31.);
    float hu=2.9-1.05*smoothstep(2.,14.,Q.x)+.7*smoothstep(38.,60.,Q.x);
    vec2 m=mb((u+.18*vec2(mh(u*2.),mh(u*2.+7.)))*hu),m2=mb(u*hu*2.3+5.);
    vec3 zak=mix(vec3(.105,.050,.020),vec3(.19,.098,.042),mh(u*vec2(.5,.9)));
    zak*=.72+.42*mh(u*9.);
    zak=mix(zak,zak*vec3(1.35,1.25,1.05),smoothstep(.45,1.,kol)*.6);
    a=mix(zak,vec3(.030,.016,.010),smoothstep(.40,.27,m.x)*.75);
    a=mix(a,mix(vec3(.80,.74,.58),vec3(.62,.52,.34),m.y),smoothstep(.215,.155,m.x)*(.75+.25*m.y));
    a=mix(a,vec3(.60,.50,.34),smoothstep(.17,.10,m2.x)*step(.35,m.x)*.35);
    // žaberní otvor v tmavé skvrně, vrásky hrdla, světlá špička ocasu
    float g=length((vec2(Q.x-11.2,Q.y+.35))*vec2(.9,1.25));
    if(E.x<.5){
      a=mix(a,vec3(.016,.010,.008),smoothstep(1.05,.6,g)*.92);
      float vr=abs(sin(kol*34.+sin(Q.x*1.3)))*smoothstep(4.8,7.,Q.x)*smoothstep(13.,9.,Q.x)*smoothstep(.45,.75,kol);
      ao*=1.-.35*smoothstep(.55,.0,vr)*smoothstep(4.8,7.,Q.x)*smoothstep(13.,9.,Q.x)*smoothstep(.45,.75,kol);
    }
    a=mix(a,vec3(.72,.68,.55),smoothstep(59.5,61.5,Q.x));
    if(E.x>6.5){
      a=mix(a*.85,vec3(.50,.44,.30),smoothstep(.75,1.,E.y)*.6);
      pru=.35;
    }
    if(E.x<2.5)ao*=mix(1.,.72,smoothstep(.72,1.,kol));
    le=.16;
  } else if(E.x<1.5||E.x<3.5){
    // vnitřek tlamy je skutečně bílý, k hrdlu tmavne
    float hl=smoothstep(2.6,5.4,Q.x);
    a=mix(vec3(.86,.80,.74),vec3(.40,.17,.14),hl*.8);
    a*=.86+.14*sin(Q.x*9.+abs(Q.z)*4.);
    ao=mix(.95,.10,hl)*mix(.35,1.,smoothstep(.02,.3,uMuF));
    if(E.x<1.5&&Q.x>4.9)ao*=.4;
    pru=.25;
    le=.22;
  } else if(E.x<5.5){
    a=mix(vec3(.74,.70,.60),vec3(.92,.91,.86),E.y);
    pru=.5;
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
  // u díry je šero a kus těla v ní leží ve stínu skály
  if(uDi.w>0.)ao*=mix(.10,1.,smoothstep(-1.5,4.2,dot(P-uDi.xyz,uDn.xyz)));
  float nl=dot(n,uS);
  vec3 sl=uSl*stinM(P+n*.15)*kaust(P,1.2);
  vec3 c=a*(sl*max((nl+.18)/1.39,0.)*mix(.35,1.,ao)+okoli(n)*ao)+a*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*pru*ao;
  vec3 h=normalize(v+uS);
  c+=(sl*(pow(max(dot(n,h),0.),34.)+(E.x>5.5&&E.x<6.5?9.*pow(max(dot(n,h),0.),260.):0.))+okoli(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.8)*le*ao;
  c*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  o=vec4(film(mlha(c,P)+texture(uPa,q).rgb*min(length(P-uOko)*.0008,1.),q),1.);
}`
      .replace('uniform vec4 uDi,uDn;', 'uniform vec4 uDi,uDn;')
      .replace('void main(){', 'uniform float uMuF;\nvoid main(){'),
  'muréna',
);
const pMuSt = prog(
  MUVR(1),
  `#version 300 es
void main(){}`,
  'stín murény',
);
// Díra ve skále: skalní okraj, který se svažuje do okolního povrchu, a uvnitř chodba do tmy. Je to skutečný tvar,
// takže okraj zakryje tělo murény a otvor má hloubku z každého úhlu. Vrchol: x = poloměr, y = výška nad skálou, z = úhel;
// normála nese směr profilu, aE.x je místo na profilu (0 vnější úpatí, 1 konec chodby).
const DIRA_PROFIL = [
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
    OBRYS +
    `vec3 bod(vec2 p,float a){
  float f=uDn.w*2.7,r=p.x*obrys(p.x,a);
  float h=p.y+smoothstep(-2.,.6,p.y)*(.42*sin(a*2.+f*1.3)+.26*sin(a*5.+f*.7)+.12*sin(a*11.+f));
  return vec3(cos(a)*r,sin(a)*r,h)*vec3(uDi.w/2.9,uDi.w/2.9,1.);
}
void main(){
  vec3 q=normalize(cross(abs(uDn.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),uDn.xyz)),r=cross(uDn.xyz,q);
  vec3 b=bod(aP.xy,aP.z),t=bod(aP.xy,aP.z+.03)-b,u=bod(aP.xy+aN.xy*.05,aP.z)-b,n=normalize(cross(u,t));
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
uniform sampler2D uHl,uPa;
uniform vec2 uPosun,uRoz;
uniform mat4 uVPc,uIVPc;
uniform vec4 uDi,uDn;` +
    VODA +
    STIN +
    FILM +
    OBRYS +
    USTIM +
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
float hrb(vec3 p){
  return ds(p*.9)*.55+ds(p*2.1)*.28+ds(p*5.3)*.12+ds(p*12.)*.05;
}
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  float hh=textureLod(uHl,z.xy,0.).r;
  vec4 w=uIVPc*vec4(vec3(z.xy,hh)*2.-1.,1.);
  vec3 v=normalize(uOko-P);
  float skala=length(w.xyz/w.w-uOko),l=length(P-uOko),a;
  if(J>.5){
    // chodba: je vidět skrz skálu, jen pokud před ústím nic nestojí
    if(!ustim(P,v))discard;
    float k=max(0.,1.-Q.z)/dot(v,uDn.xyz);
    a=smoothstep(-3.,-2.2,skala-(l-min(k,l-1.)));
  } else a=smoothstep(-.1,.8,skala-l); // úpatí se vpíjí do skály
  if(a<.01)discard;
  vec3 n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec3 X=P+uDn.w*3.;
  float e=.12,b0=hrb(X);
  vec3 g=vec3(hrb(X+vec3(e,0.,0.)),hrb(X+vec3(0.,e,0.)),hrb(X+vec3(0.,0.,e)))-b0;
  n=normalize(n-(g-n*dot(g,n))/e*.75);
  // skála porostlá růžovou řasou, v prohlubních tmavší, místy zelený povlak
  float m=ds(X*.55+4.);
  vec3 c=mix(vec3(.20,.17,.15),vec3(.36,.25,.27),smoothstep(.35,.65,m));
  c=mix(c,vec3(.17,.21,.12),smoothstep(.55,.75,ds(X*.8+11.))*.6);
  c*=.55+.95*b0;
  c=mix(c,vec3(.44,.36,.36),smoothstep(.55,.8,ds(X*3.1+7.))*.25);
  float hl=smoothstep(.9,-3.6,Q.z)*step(.45,J),ao=mix(1.,.0,pow(hl,.55));
  ao*=mix(1.,.55,smoothstep(.62,.25,b0));
  float nl=dot(n,uS);
  vec3 sl=uSl*stinM(P+n*.15)*kaust(P,1.2);
  vec3 s=c*(sl*max((nl+.12)/1.25,0.)*ao*ao+okoli(n)*ao);
  s*=ut(P.y);
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  o=vec4(film(mlha(s,P)*mix(1.,.35+.65*ao,hl),q)*a,a);
}`,
  'díra',
);
const DSIT = (() => {
  const V = [],
    I = [],
    n = 56,
    H = [];
  // zjemnění profilu, ať je okraj oblý
  for (let i = 0; i < DIRA_PROFIL.length - 1; i++)
    for (let k = 0; k < 3; k++) {
      const g = (j, c) => DIRA_PROFIL[mez(0, DIRA_PROFIL.length - 1, j)][c],
        t = k / 3,
        kr = (c) => {
          const [a, b, d, e] = [g(i - 1, c), g(i, c), g(i + 1, c), g(i + 2, c)];
          return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3);
        };
      H.push([kr(0), kr(1), (i + t) / (DIRA_PROFIL.length - 1)]);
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
  return sitD(V, I);
})();
PREDEM.push(pMur, pDir);
let MUR = null,
  LOV = null; // právě probíhající lov
const murNova = (i) => ({
  had: true,
  i,
  d: { vel: 1 },
  k: 1,
  dl: 12,
  p: [...DIRY[i].p],
  f: [...DIRY[i].g],
  v: 0,
  rr: 10,
  po: potNove(),
  stav: 'dira',
  zas: 0,
  ven: 14,
  mu: 0.1,
  sou: 0,
  sous: 0,
  vl: 0,
  faz: 0,
  mt: 60,
  hl: [...posun(posun(DIRY[i].p, DIRY[i].n, 6), DIRY[i].g, 9)],
  ST: [],
  B: new Float32Array(MUB * 4),
  N: new Float32Array(MUB * 4),
});
// klidové místo hlavy před dírou: ven kolmo a pak do volné strany, pomalu se kývá
const murKlid = (m, D) =>
  posun(posun(D.p, D.n, 5.2 + 0.5 * Math.sin(T * 0.31)), D.g, 8 + 1.6 * Math.sin(T * 0.23 + 1)).map(
    (v, i) => v + [0.4, 0.9, 0.5][i] * Math.sin(T * (0.42 + i * 0.13) + i),
  );
// stopa: od čenichu dozadu. V díře je to oblouk z otvoru k hlavě, vzadu pokračuje rovně do skály
function murOblouk(m, D) {
  const h = m.hl,
    l = vzdal(h, D.p),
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
  for (let i = 1; i < S.length; i++) d += vzdal(S[i], S[i - 1]);
  m.venku = d;
  for (let i = 1; i < 60; i++) S.push(posun(D.p, D.n, -i * 1.6));
  return S;
}
// rozloží tělo podle stopy: 24 stejně vzdálených bodů a směr nahoru, který se podél páteře přenáší
function murTelo(m, S, od) {
  const kr = MUL / (MUB - 1),
    P = [];
  let j = 0,
    d = 0,
    l = vzdal(S[0], S[1]);
  for (let i = 0; i < MUB; i++) {
    const c = od + i * kr;
    while (d + l < c && j < S.length - 2) {
      d += l;
      j++;
      l = vzdal(S[j], S[j + 1]);
    }
    P.push(lerp(S[j], S[j + 1], l > 1e-6 ? (c - d) / l : 0));
  }
  let up = [0, 1, 0];
  const Q = P.map((p, i) => {
    const t = norm(P[Math.min(MUB - 1, i + 1)].map((v, k) => v - P[Math.max(0, i - 1)][k]));
    up = [0, 1, 2].map((k) => up[k] + (k == 1 ? 0.12 : 0));
    up = norm(posun(up, t, -dot(up, t)));
    const z = cross(up, t),
      s = i / (MUB - 1),
      a = m.vl * (0.25 + 2.5 * s) * (1 - 0.3 * s) * Math.sin(m.faz - s * 13);
    m.N.set([...up, 0], i * 4);
    return posun(p, z, a);
  });
  Q.forEach((p, i) => m.B.set([...p, 0], i * 4));
  m.p = [...Q[0]];
  // obálka viditelné části
  const n = m.stav == 'dira' ? Math.max(1, Math.ceil((m.venku - m.zas) / kr) + 1) : MUB;
  const V = Q.slice(0, Math.min(MUB, n)),
    c = [0, 1, 2].map((k) => (Math.min(...V.map((p) => p[k])) + Math.max(...V.map((p) => p[k]))) / 2);
  m.st = c;
  m.rr = Math.max(...V.map((p) => vzdal(p, c))) + 4.2;
  m.skryta = m.stav == 'dira' && m.zas > m.venku - 0.5;
}
const murHlava = (m) => {
  const a = [...m.B.slice(0, 3)],
    b = [...m.B.slice(4, 7)];
  return { p: a, f: norm(a.map((v, i) => v - b[i])) };
};
const murUni = (m) => ({
  uBo: m.B,
  uNa: m.N,
  uMu: [m.mu, m.sous, m.sou, 0.05 * Math.sin((m.de || 0) + 1)],
  uMuF: m.mu,
});
function hadStin(vp) {
  if (!MUR || EKO.n.mur < 0.3 || MUR.skryta || !MUR.st) return;
  jed(pMuSt);
  un({ uVP: vp, ...murUni(MUR) });
  kresli(MUSIT);
}
const hadSeznam = () => {
  const o = [];
  if (!MUR || EKO.n.mur < 0.3) return o;
  DIRY.forEach((D, i) => {
    if (Math.abs(D.p[1] - OKO[1]) < pasVidet(32) && !(MUR.i == i && !MUR.skryta && MUR.stav == 'dira'))
      o.push({ dira: D, p: posun(D.p, D.n, -1), rr: 9.5, dl: 3, d: { vel: 1 }, k: 1 });
  });
  if (!MUR.skryta && MUR.st && Math.abs(MUR.st[1] - OKO[1]) < pasVidet(32) + MUR.rr)
    o.push({
      had: MUR,
      dira: MUR.stav == 'dira' ? DIRY[MUR.i] : null,
      p: MUR.st,
      rr: MUR.rr + (MUR.stav == 'dira' ? 6 : 0),
      dl: 9,
      d: { vel: 1 },
      k: 1,
    });
  return o;
};
function hadKresli(s, F, pl) {
  const D = F.dira;
  if (D) {
    gl.enable(gl.BLEND);
    sada(pDir, s, pl);
    un({ uDi: [...D.p, D.r], uDn: [...D.n, D.f] });
    kresli(DSIT);
    gl.disable(gl.BLEND);
  }
  if (!F.had) return;
  gl.disable(gl.BLEND);
  sada(pMur, s, pl);
  un({ ...murUni(F.had), uDi: D ? [...D.p, D.r] : [0, 0, 0, 0], uDn: D ? [...D.n, D.f] : [0, 0, 1, 0] });
  kresli(MUSIT);
}
// ---- život murény: hledí z díry a dýchá otevřenou tlamou, občas propluje podél skály do jiné díry. Lov řídí predators.js
function murStopa(m) {
  if (!m.ST.length || vzdal(m.ST[0], m.hl) > 0.7) m.ST.unshift([...m.hl]);
  if (m.ST.length > 130) m.ST.length = 130;
}
function murKrok(dt) {
  const m = MUR;
  if (!m || !dt) return;
  const D = DIRY[m.i],
    lov = LOV && LOV.D === m;
  m.de = (m.de || 0) + dt * 2.5;
  m.vl += ((m.stav == 'plave' ? 1 : 0) - m.vl) * (1 - Math.exp(-dt * 2.2));
  if (m.sou > 0) {
    m.sous += dt * 2.6;
    if (m.sous > 24) m.sou = Math.max(0, m.sou - dt * 0.12);
  }
  const dych = 0.13 + 0.1 * Math.sin(m.de) + 0.25 * Math.max(0, Math.sin(T * 0.11 + 2) - 0.93) * 10;
  if (!lov || LOV.faze == 'plizi') m.mu += (dych - m.mu) * (1 - Math.exp(-dt * 5));
  if (m.stav == 'dira') {
    if (!lov || LOV.faze == 'plizi') {
      const c = murKlid(m, D);
      let g = norm([D.g[0], D.g[1] + 0.15 * Math.sin(T * 0.37), D.g[2] + 0.25 * Math.sin(T * 0.19)]);
      const K = lov ? LOV.K : null;
      if (K) {
        const k = norm(K.p.map((v, i) => v - m.hl[i]));
        if (dot(k, D.g) > -0.1) g = norm(lerp(g, k, 0.75));
      }
      for (let i = 0; i < 3; i++) m.hl[i] += (c[i] - m.hl[i]) * (1 - Math.exp(-dt * 1.6));
      m.f = norm(lerp(m.f, g, 1 - Math.exp(-dt * 1.8)));
      // film murénu schová, dokud ji sám nepředstaví, a po lovu ji zase pošle dovnitř
      if (m.filmSkryta) m.zas = Math.min((m.venku || 0) + 3, m.zas + dt * 1.9);
      else m.zas = Math.max(0, m.zas - dt * (m.zas > 6 ? 5 : 2.2));
      if (!lov && !LOV && !m.filmSkryta && (m.mt -= dt) < 0) murVypluj(m);
    }
    m.ST = murOblouk(m, D);
    murTelo(m, m.ST, m.zas);
    murDrzi(m, dt);
    return;
  }
  // volné plavání: hlava si hledá cestu těsně u skály, tělo jde přesně za ní
  m.faz += dt * 7.2;
  const C = DIRY[m.cil],
    vst = posun(C.p, C.n, 7);
  let c = m.uvnitr ? posun(C.p, C.n, -80) : m.blizko ? posun(C.p, C.n, -4) : vst;
  if (!m.uvnitr && m.blizko && vzdal(m.hl, C.p) < 2.2) m.uvnitr = true;
  if (!m.blizko && vzdal(m.hl, vst) < 4) m.blizko = true;
  let d = norm(c.map((v, i) => v - m.hl[i]));
  if (!m.blizko) {
    const o = odstup(...m.hl),
      g = grad(...m.hl);
    if (m.start < 9) d = norm(posun(d, DIRY[m.i].n, 1.6));
    else {
      d = norm(posun(d, g, o < 4.5 ? (4.5 - o) * 0.55 : 0));
      if (o > 9) d[2] -= 0.35;
    }
    d[0] += 0.2 * Math.sin(T * 0.9);
  }
  // ježek má kolem sebe trny, do kterých se muréna nesmí zapíchnout: hlava se mu obloukem vyhne a tělo jde za ní
  if (!m.uvnitr)
    for (const J of JEZCI) {
      if (DNU < J.den) continue;
      const q = naCeste(J.C, J.u),
        o = m.hl.map((v, i) => v - q.p[i] - q.n[i] * J.k * 0.55),
        l = Math.hypot(...o),
        R = J.k * 5.9 + 11;
      if (l < R) d = norm(posun(d, norm(o), (1 - l / R) * 3));
    }
  m.f = norm(lerp(m.f, norm(d), 1 - Math.exp(-dt * (m.blizko ? 5 : 2.4))));
  m.v += ((m.uvnitr ? 17 : 12.5) - m.v) * (1 - Math.exp(-dt * 1.5));
  m.hl = posun(m.hl, m.f, m.v * dt);
  m.start += m.v * dt;
  murStopa(m);
  murTelo(m, [m.hl, ...m.ST], 0);
  if ((m.uvnitr && dot(posun(m.hl, C.p, -1), C.n) < -MUL) || m.start > 420) {
    m.i = m.cil;
    m.stav = 'dira';
    m.hl = murKlid(m, C);
    m.f = [...C.g];
    m.ST = murOblouk(m, C);
    m.zas = m.venku + 9;
    m.v = 0;
    m.mt = 150 + rn() * 160;
    murTelo(m, m.ST, m.zas);
  }
}
function murVypluj(m, kam_) {
  const K = DIRY.map((_, i) => i).filter((i) => i != m.i);
  if (!K.length) return;
  // sousední díra, raději ta blíž k divákovi
  K.sort(
    (a, b) =>
      Math.abs(DIRY[a].p[1] - OKO[1]) +
      vzdal(DIRY[a].p, m.hl) * 0.7 -
      Math.abs(DIRY[b].p[1] - OKO[1]) -
      vzdal(DIRY[b].p, m.hl) * 0.7,
  );
  m.cil = kam_ ?? K[0];
  m.stav = 'plave';
  m.start = 0;
  m.blizko = m.uvnitr = false;
  m.v = 4;
  m.ST = m.ST.filter((_, i) => i);
}
