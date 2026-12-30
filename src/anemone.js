// ---------- live anemone: tentacles bend in the current from root to tip and give way to fish that swim among them
const pAnemone = prog(
  HL +
    `
layout(location=0)in vec3 aP;
layout(location=1)in float aO;
layout(location=2)in vec4 aN;
layout(location=3)in vec4 aE;
uniform mat4 uVP,uM;
uniform float uScale,uSi,uZa;
uniform vec4 uKl[4];
centroid out vec3 P,N,B,Q,P0;
centroid out float O;
centroid out vec4 E;
vec3 fromV(vec2 e){
  vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));
  if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);
  return normalize(v);
}
void main(){
  Q=aP*uScale;
  {
    float t=aE.y,z=1.-uZa;
    Q.xz*=1.-z*(.25+.55*t);
    Q.y*=1.-z*.62*t;
  }
  P0=(uM*vec4(Q,1.)).xyz;
  N=normalize(mat3(uM)*fromV(aN.xy));
  B=normalize(mat3(uM)*fromV(aN.zw));
  O=aO;
  E=aE;
  float k=length(uM[0].xyz),t=aE.y,f=aE.x*6.2832*step(.001,t),L=3.6*k*(.35+.65*uZa);
  vec3 d=(currentAt(P0,t*1.15)+vec3(.10,0.,0.))*uSi; // shared current
  d+=vec3(sin(uT*(.52+.31*aE.x)+f*3.-t*1.4),.35*sin(uT*.71+f*5.),cos(uT*(.44+.27*aE.x)+f*7.-t*1.2))*.27; // every tentacle a little in its own way
  d*=L*.30*pow(t,1.55);
  for(int i=0;i<4;i++)if(uKl[i].w>0.){
    vec3 r=P0+d-uKl[i].xyz;
    float m=length(r)+.001;
    d+=r/m*max(0.,uKl[i].w-m)*.75*smoothstep(.05,.7,t);
  }
  float o=length(d),mx=L*.62*t+.0001;
  d*=min(1.,mx/max(o,.0001));
  vec3 u=normalize(uM[1].xyz);
  P=P0+d-u*dot(d,d)/(2.2*L*max(t,.15));
  N=normalize(N-u*dot(N,d)/L*1.1);
  gl_Position=uVP*vec4(P,1.);
}`,
  HL +
    `centroid in vec3 P,N,B,Q,P0;
centroid in float O;
centroid in vec4 E;
out vec4 o;
uniform vec3 uC1,uC2,uC3,uFluo;
uniform float uZb;
uniform sampler2D uDepth,uPa,uDet;
uniform vec2 uShift,uRes;
uniform mat4 uVPc;` +
    WATER +
    SHADOW +
    FILM +
    `
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  if(z.z>textureLod(uDepth,z.xy,0.).r+3e-6)discard;
  if(wholeMask(P)>.15)discard;
  vec3 n=normalize(N),v=normalize(uEye-P);
  if(dot(n,v)<0.)n=-n;
  float hv=texture(uDet,Q.xy/3.1).z;
  float ao=pow(clamp(O,0.,1.),1.1)*(smoothstep(-1.2,2.2,Q.y)*.75+.25)*mix(.75,1.1,hv);
  vec3 alb=mix(uC1,uC2,clamp(E.x,0.,1.));
  alb=mix(alb,uC3,clamp(E.z,0.,1.));
  alb=mix(alb,vec3(.62,.58,.52)*(.6+dot(alb,vec3(.4))),(1.-uZb)*.55);
  alb*=.72+.5*hv;
  alb=mix(alb,vec3(.12,.09,.055),smoothstep(1.4,-.6,Q.y+hv*1.2)*.7);
  float nl=dot(n,uS),dif=max((nl+.25)/1.5625,0.);
  vec3 sl=uSl*shadowM(P0+n*.45)*causticAmount(P,1.2);
  vec3 c=alb*surroundings(normalize(B+n*.75))*ao*(1.+.6*alb*(1.-ao))+alb*sl*dif+alb*sl*
    pow(max(dot(-v,uS),0.)*.5+.5,3.)*.65;
  vec3 h=normalize(v+uS);
  c+=sl*pow(max(dot(n,h),0.),38.)*.09*max(nl,0.);
  c+=surroundings(reflect(-v,n))*pow(1.-max(dot(n,v),0.),3.)*.13*ao;
  vec3 ub=ut(P.y);
  c=c*ub+uFluo*alb*(.35+.65*clamp(E.x+E.z,0.,1.))*ao*ub.b*(uUpColor.b*.55+uSl.b*.05);
  vec2 q=(gl_FragCoord.xy+uShift)/uRes;
  o=vec4(film(fog(c,P)+texture(uPa,q).rgb*min(length(P-uEye)*.0008,1.),q),1.);
}`,
  'anemone',
);
const ANEMONE_BODY = { homeAnemone: true, p: [0, 0, 0], rr: 9, d: { sizeF: 1 }, k: 1 };
const anemonePrepare = () => {
  if (!ANEMONE || !ANEMONE.v) return null;
  const k = ANEMONE.k * ANEMONE.v;
  ANEMONE_BODY.p = ANEMONE.p.map((v, i) => v + ANEMONE.u[i] * 3.6 * k);
  ANEMONE_BODY.rr = 8.6 * k;
  return ANEMONE_BODY;
};
function anemoneDraw(s) {
  const k = ANEMONE.k * ANEMONE.v,
    a = COLORS.anemone[0],
    t = TV.anemone,
    K = new Float32Array(16);
  FISH.filter((F) => Math.hypot(...F.p.map((v, i) => v - ANEMONE_BODY.p[i])) < 13 * k + F.len)
    .slice(0, 4)
    .forEach((F, i) => K.set([...F.p, F.len * 0.62], i * 4));
  identityOf(pAnemone);
  gl.disable(gl.BLEND);
  un({
    ...s,
    uM: ANEMONE.M,
    uScale: t.scale,
    uDet: T_DET,
    uC1: a[0],
    uC2: a[1],
    uC3: a[2],
    uFluo: FLUO.anemone.map((v) => v * 0.26),
    uSi: 1 + STORM * 1.3,
    uZa: eS(0.1, 0.95, ECO.a) * (1 - 0.35 * STORM),
    uZb: eS(0.3, 0.9, ECO.k),
    uKl: K,
  });
  draw(t);
}
