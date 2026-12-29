// ---------- společný GLSL
const HL = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
uniform vec3 uOko,uS,uSl,uNah,uHor,uDol,uSig,uZar,uOdr;
uniform float uCas,uKau,uZK,uT,uHli,uSvi,uOddal;
vec3 h33(vec3 p){
  p=fract(p*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
float celySum(vec3 p){
  vec3 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  float a=0.;
  for(int k=0;k<8;k++){
    vec3 o=vec3(k&1,k>>1&1,k>>2),w=mix(1.-f,f,o);
    a+=h33(i+o).x*w.x*w.y*w.z;
  }
  return a;
}
// Při oddálení rozpouští do barvy vody pravý okraj útesu a stěnu daleko vzadu, podle šumu ve světové poloze.
// Levá strana se neřeže: stěna tam ustupuje do dálky sama a z boku by v ní zela díra. Šum se mění i do hloubky,
// jinak by se z boku roztáhl do vodorovných špiček.
float celyMaska(vec3 p){
  if(uOddal<=0.)return 0.;
  float n=celySum(vec3(p.y*.075,p.z*.060+3.7,p.x*.040+8.3))*.74+
    celySum(vec3(p.y*.170,p.z*.140+9.1,p.x*.100+2.6))*.20+
    celySum(vec3(p.y*.370,p.z*.310+1.3,p.x*.220+5.9))*.06,
    wig=clamp((n-.5)*2.6,-.5,.5),
    r=(p.x-42.)/22.+wig,
    b=(-p.z-190.)/90.+wig;
  return clamp(max(r,b)*uOddal,0.,1.);
}
// jedno vlnění pro celý útes: řasy, vějíře, sasanka i drobný život berou pohyb odsud, ryby a částice z proud() níž. z = zpoždění konce za kořenem
vec3 proud(vec3 p,float z){
  float a=uT*.95-z-p.x*.045-p.y*.03,b=uT*1.63-z*1.5-p.x*.10+p.z*.06,
    o=(.72+.28*sin(uT*.113+1.)+.22*sin(uT*.071))*mix(.4,1.,smoothstep(-115.,0.,p.y));
  return vec3(sin(a)*.74+sin(b)*.26,sin(a+1.4)*.12,cos(a*.83+.7)*.34+sin(b*.9+1.)*.12)*o;
}
`;
const proud = (p, t, z = 0) => {
  const a = t * 0.95 - z - p[0] * 0.045 - p[1] * 0.03,
    b = t * 1.63 - z * 1.5 - p[0] * 0.1 + p[2] * 0.06,
    h = Math.max(0, Math.min(1, (p[1] + 115) / 115)),
    o = (0.72 + 0.28 * Math.sin(t * 0.113 + 1) + 0.22 * Math.sin(t * 0.071)) * (0.4 + 0.6 * h * h * (3 - 2 * h));
  return [
    (Math.sin(a) * 0.74 + Math.sin(b) * 0.26) * o,
    Math.sin(a + 1.4) * 0.12 * o,
    (Math.cos(a * 0.83 + 0.7) * 0.34 + Math.sin(b * 0.9 + 1) * 0.12) * o,
  ];
};
const VODA = `
vec3 ut(float y){
  return exp(vec3(3.0,1.12,.58)*min(y+12.,0.)*.0143);
}
vec3 voda(vec3 d){
  float y=d.y;
  vec3 c=mix(uDol,uHor,smoothstep(-.75,.12,y));
  c=mix(c,uNah,smoothstep(-.02,.85,y));
  float m=max(dot(d,uS),0.);
  return (c+uZar*(pow(m,3.)*.35+pow(m,14.)*.65))*ut(uOko.y-6.+d.y*150.);
}
vec3 okoli(vec3 n){
  float y=n.y;
  return mix(mix(uDol,uHor,smoothstep(-1.,.15,y)),uNah,smoothstep(-.25,1.,y))+uZar*.12*
    max(dot(n,uS)*.6+.4,0.)+uOdr*smoothstep(.55,-.8,y);
}
vec3 mlha(vec3 c,vec3 p){
  vec3 v=p-uOko;
  float d=length(v);
  vec3 e=exp(-uSig*d*.01);
  return c*e+voda(v/d)*(1.-e);
}
`;
const STIN = `
uniform float uHr;
uniform sampler2DShadow uSB,uSR,uSD;
uniform mat4 uMB,uMR,uMD;
uniform sampler2D uKT;
const vec2 K[12]=vec2[](vec2(-.326,-.406),vec2(-.84,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.48),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float pcf(sampler2DShadow s,vec3 q,float r){
  float a=0.;
  if(uHr>.5){
    for(int i=0;i<4;i++)a+=texture(s,vec3(q.xy+K[i*3]*r,q.z));
    return a*.25;
  }
  for(int i=0;i<12;i++)a+=texture(s,vec3(q.xy+K[i]*r,q.z));
  return a/12.;
}
float pcf2(sampler2DShadow s,vec3 q,vec2 r){
  float a=0.;
  if(uHr>.5){
    for(int i=0;i<4;i++)a+=texture(s,vec3(q.xy+K[i*3]*r,q.z));
    return a*.25;
  }
  for(int i=0;i<12;i++)a+=texture(s,vec3(q.xy+K[i]*r,q.z));
  return a/12.;
}
float stinB(vec3 p,vec3 n){
  vec4 q=uMB*vec4(p+n*.12,1.);
  vec3 c=q.xyz*.5+.5;
  if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;
  return pcf2(uSB,c-vec3(0,0,.00038),vec2(.0015,.00072));
}
float stinR(vec3 p){
  vec4 q=uMR*vec4(p,1.);
  vec3 c=q.xyz*.5+.5;
  if(any(lessThan(c.xy,vec2(.03)))||any(greaterThan(c.xy,vec2(.97))))return 1.;
  float a=0.;
  for(int i=0;i<12;i++)a+=texture(uSR,vec3(c.xy+K[i]*(i%2==0?.0042:.0105),c.z-.003));
  return a/12.;
}
float stinD(vec3 p,vec3 n){
  vec4 q=uMD*vec4(p+n*2.5,1.);
  vec3 c=q.xyz*.5+.5;
  if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;
  return pcf(uSD,c-vec3(0,0,.002),.004);
}
// úsporná měkkost pro pohyblivé ryby
float stinM(vec3 p){
  vec4 q=uMB*vec4(p,1.);
  vec3 c=q.xyz*.5+.5;
  if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;
  float a=0.;
  for(int i=0;i<5;i++)a+=texture(uSB,vec3(c.xy+K[i*2]*vec2(.0013,.00062),c.z-.00038));
  return a*.2;
}
vec2 kuv(vec3 p,vec3 S){
  return (p.xz-S.xz/S.y*p.y)/74.;
}
vec3 kaus(vec3 p,float lod,vec3 S,float sil){
  vec2 u=kuv(p,S),e=vec2(.0004,.00017);
  vec3 c=vec3(textureLod(uKT,u+e,lod).r,textureLod(uKT,u,lod).r,textureLod(uKT,u-e,lod).r);
  float d=textureLod(uKT,vec2(u.x*.83-u.y*.56,u.x*.56+u.y*.83)*1.71+.37,lod+.6).r;
  c=c*.55+d*.45;
  return max(mix(vec3(1.),pow(c,vec3(1.25))*.93,sil*(1.+.40*smoothstep(-38.,14.,p.y))*mix(.22,1.,smoothstep(-112.,-34.,p.y))),0.);
}
vec3 kaust(vec3 p,float lod){
  return kaus(p,lod,uS,uKau);
}
`;
const VS =
  HL +
  `
layout(location=0)in vec3 aP;
layout(location=1)in float aO;
layout(location=2)in vec4 aN;
layout(location=3)in vec4 aE;
uniform mat4 uVP,uM;
uniform float uMer,uSh;
uniform vec4 uLo[2],uLn[2]; // ulomené výběžky korálu: střed a poloměr lomu, směr a výška toho, co chybí
uniform vec2 uLs; // jak čerstvý lom je, 1 právě teď, 0 dorostlý
centroid out vec3 P,N,B,Q;
centroid out float O,Z;
centroid out vec4 E;
vec3 od(vec2 e){
  vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));
  if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);
  return normalize(v);
}
void main(){
  Q=aP*uMer;
  vec3 n=od(aN.xy),b=od(aN.zw);
  Z=0.;
  for(int k=0;k<2;k++){
    vec4 l=uLo[k],m=uLn[k];
    vec3 d=Q-l.xyz;
    float h=dot(d,m.xyz);
    if(l.w>0.&&h>-.6&&h<m.w&&length(d-m.xyz*h)<l.w){
      float s=k==0?uLs.x:uLs.y;
      if(h<=0.){
        // těsně pod lomem se živá tkáň odloupla taky
        Z=max(Z,s*(1.+h/.6));
        continue;
      }
      Q-=m.xyz*(h-.05*sin(Q.x*21.+Q.z*17.))*s;
      n=normalize(mix(n,m.xyz+n*.25,s));
      b=n;
      Z=s;
    }
  }
  P=(uM*vec4(Q,1.)).xyz;
  N=normalize(mat3(uM)*n);
  B=normalize(mat3(uM)*b);
  O=aO;
  E=aE;
  P+=N*uSh;
  gl_Position=uVP*vec4(P,1.);
}`;
