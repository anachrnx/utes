// ---------- paprsky v objemu, ostrost, film
const pPap = prog(
  VQ,
  HL +
    STIN +
    VODA +
    `in vec2 q;
out vec4 o;
uniform mat4 uIVP;
uniform vec2 uWz;
uniform sampler2D uHl;
void main(){
  vec2 u=(q-.5)*uWz+.5;
  vec4 a=uIVP*vec4(u*2.-1.,textureLod(uHl,u,0.).r*2.-1.,1.);
  vec3 v=a.xyz/a.w-uOko;
  float L=min(length(v),620.);
  v=normalize(v);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 s=vec3(0.);
  const int N=14;
  float l0=18.;
  for(int i=0;i<N;i++){
    float f=(float(i)+j)/float(N);
    float t=l0+(L-l0)*f*f,dt=(L-l0)*(2.*f)/float(N);
    if(L<=l0)break;
    vec3 x=uOko+v*t;
    vec4 b=uMB*vec4(x,1.);
    vec3 c=b.xyz*.5+.5;
    float st=1.;
    if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st=texture(uSB,c);
    vec4 r=uMR*vec4(x,1.);
    c=r.xyz*.5+.5;
    if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st*=texture(uSR,c);
    float k=textureLod(uKT,kuv(x,uS)*.46,2.4).r;
    k=pow(k,1.9);
    s+=exp(-uSig*t*.01)*(k-.55)*st*dt*ut(x.y);
  }
  float m=max(dot(v,uS),0.);
  o=vec4(max(s,-.5*vec3(L))*.00042*(.25+1.6*m*m)*uZK*uSl*vec3(.30,.8,1.),min(L,190.));
}`,
  'paprsky',
);
const pRoH = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D uX;
uniform vec2 uD;
void main(){
  vec4 s=texture(uX,q);
  vec3 a=s.rgb*.2;
  float w=.2;
  for(int i=1;i<5;i++)for(int j=-1;j<2;j+=2){
    vec4 x=texture(uX,q+uD*float(i*j));
    float k=exp(-float(i*i)*.11)*.2*exp(-abs(x.a-s.a)/s.a*14.);
    a+=x.rgb*k;
    w+=k;
  }
  o=vec4(a/w,s.a);
}`,
  'rozmaz s hloubkou',
);
const pRoz = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D uX;
uniform vec2 uD;
void main(){
  vec4 s=texture(uX,q)*.227;
  s+=(texture(uX,q+uD*1.385)+texture(uX,q-uD*1.385))*.316;
  s+=(texture(uX,q+uD*3.23)+texture(uX,q-uD*3.23))*.0703;
  o=s;
}`,
  'rozmaz',
);
const HLB = `uniform sampler2D uHl;
uniform vec2 uNF;
uniform float uOs,uBl;
float hl(vec2 u){
  float z=texture(uHl,u).r*2.-1.;
  return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));
}
float coc(float d){
  float c=(d-uOs)/d;
  return clamp(c<0.?max(-c-.14,0.)*2.2:max(c-.16,0.)*1.25,0.,1.)*uBl;
}`;
const pMen = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY;` +
    HLB +
    `void main(){o0=vec4(min(texture(uX,q).rgb,vec3(24.)),coc(hl(q)));o1=min(texture(uY,q),vec4(40.));}`,
  'půlka',
);
const pBok = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY;
uniform vec2 uPx;
uniform float uRad;
void main(){
  vec4 s=texture(uX,q);
  float R=uRad,w=.02;
  vec3 a=s.rgb*w,b=texture(uY,q).rgb*w;
  for(int i=0;i<40;i++){
    float f=float(i)+.5,r=sqrt(f/40.),t=f*2.3999632;
    vec2 u=q+vec2(cos(t),sin(t))*r*R*uPx;
    vec4 x=texture(uX,u);
    float k=smoothstep(max(r-.12,.0),r+.06,x.a)+.0002;
    a+=x.rgb*k;
    b+=texture(uY,u).rgb*k;
    w+=k;
  }
  o0=vec4(a/w,1.);
  o1=vec4(b/w,1.);
}`,
  'neostrost',
);
const pSla = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY,uBa,uBb,uZa;` +
    HLB +
    `void main(){
  float c=coc(hl(q)),k=smoothstep(.02,.30,c);
  vec3 a=mix(texture(uX,q).rgb,texture(uBa,q).rgb,k),b=mix(texture(uY,q).rgb,texture(uBb,q).rgb,k);
  o0=vec4(a*.945+.055*texture(uZa,q).rgb,1.);
  o1=vec4(b*.945,c);
}`,
  'sloučení',
);
const pMas = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D uY;
uniform vec2 uD;
void main(){
  float a=0.;
  for(int y=-2;y<3;y++)for(int x=-2;x<3;x++)a+=texture(uY,q+vec2(x,y)*uD).a;
  o=vec4(a/25.*1.6);
}`,
  'maska řas',
);
const FILM = `uniform float uExp,uSat,uVin;
uniform vec3 uWB;
vec3 agx(vec3 v){
  const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);
  const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
  v=A*max(v,1e-8);
  v=clamp((log2(v)+12.47393)/16.5,0.,1.);
  vec3 a=v*v,b=a*a;
  v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
  v=pow(max(v,0.),vec3(1.28));
  float l=dot(v,vec3(.2126,.7152,.0722));
  v=l+(v-l)*uSat;
  return clamp(I*v,0.,1.);
}
vec3 film(vec3 c,vec2 q){
  vec2 p=q-.5;
  c*=mix(1.,smoothstep(.95,.25,length(p*vec2(1.,.92))),uVin);
  return agx(max(c,0.)*uExp*uWB);
}
`;
// konečný obraz: hotový útes oživí tančící světlo, stín ryby, proud a paprsky
const HLADINA = `uniform float uDes,uVit;
const float HY=74.;
vec2 vlna(vec2 p,float d){
  float t=uT,a=.13+.17*uVit;
  vec2 g=vec2(0.);
  float f=.075,m=1.;
  for(int i=0;i<6;i++){
    float w=float(i)*2.4+.5;
    vec2 k=vec2(cos(w),sin(w))*f;
    g+=k/f*cos(dot(p,k)+t*sqrt(f)*3.4+float(i)*1.7+sin(dot(p,k.yx)*.7+t*.3)*1.2)*m*exp(-f*d*.0045);
    f*=1.72;
    m*=.80;
  }
  g*=a;
  if(uDes>.01){
    for(int v=0;v<2;v++){
      vec2 q=p/(v==0?7.:4.6)+float(v)*3.7,c=floor(q),e=fract(q)-.5;
      float r=fract(sin(dot(c,vec2(127.1,311.7))+float(v)*9.)*43758.5),k=t*1.15+r*7.,fz=fract(k);
      float jd=step(fract(r*17.3+floor(k)*.618),uDes*.85);
      vec2 o=(vec2(fract(r*91.7+floor(k)*.37),fract(r*57.3+floor(k)*.71))-.5)*.3;
      e-=o;
      float l=length(e),R=fz*.36;
      g+=e/(l+.01)*sin((l-R)*46.)*exp(-pow((l-R)*13.,2.))*(1.-fz)*jd*1.1*exp(-d*.006);
    }
  }
  return g;
}
vec3 hladina(vec3 d,float t){
  vec3 s=uOko+d*t;
  vec2 g=vlna(s.xz,t);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float c=dot(d,n);
  float k=1.-1.777*(1.-c*c);
  vec3 od=reflect(d,-n);
  od.y=min(od.y,-.02);
  float le=dot(g,normalize(uS.xz+.001));
  vec3 zr=voda(normalize(od))*.9+uHor*.55+uNah*(.10+.34*smoothstep(-.12,.38,le))+uSl*.016*
    smoothstep(.10,.5,le);
  float sv=smoothstep(-.42,.25,k);
  vec3 lo=normalize(d*1.333+n*(sqrt(max(k,0.))-1.333*c));
  vec3 ne=uNah*1.15+uZar*.6+uSl*(.05+2.2*pow(max(dot(normalize(lo+n*.4),uS),0.),24.));
  vec3 r=mix(zr,ne,sv)+uSl*.035*pow(max(dot(normalize(vec3(g.x,.55,g.y)),uS),0.),5.);
  return mlha(r,s);
}
`;
const fin = (dve) =>
  prog(
    VQ,
    (dve ? HL.replace('#version 300 es', '#version 300 es\n#define DVE') : HL) +
      VODA +
      STIN +
      HLADINA +
      FILM +
      `in vec2 q;
out vec4 o;
uniform sampler2D uZ0,uZ1,uHl,uMk,uPa;
uniform mat4 uIVP,uVPn;
uniform vec3 uA;
uniform float uKA,uSi,uMr;
uniform vec2 uWz;
#ifdef DVE
uniform sampler2D uW0,uW1,uHa,uHb,uGa,uDet;
uniform mat4 uVPa,uVPb;
uniform vec3 uB;
uniform float uKB,uPr;
float li(float z){
  return 35200./(2208.-(z*2.-1.)*2192.);
}
vec3 kam(mat4 m,sampler2D h,vec3 p){
  vec4 k=m*vec4(p,1.);
  vec2 a=k.xy/k.w*.5+.5;
  float r=pow(max(1.,k.w/70.),1.6),e=(k.w-li(textureLod(h,a,0.).r))/r;
  vec2 g=smoothstep(vec2(0.),vec2(.012),min(a,1.-a));
  return vec3(a,k.w<1.?0.:g.x*g.y*(1.-smoothstep(2.6,4.6,e))*mix(1.,.12,smoothstep(3.,9.,-e)));
}
#endif
void main(){
  vec2 u=(q-.5)*uWz+.5,du=vec2(0.);
#ifndef DVE
  float mk=texture(uMk,u).r;
  if(mk>.004){
    float as=float(textureSize(uPa,0).x)/float(textureSize(uPa,0).y);
    vec2 w=(q-.5)*vec2(as,1.)*40.+uOko.xy;
    vec3 pr=proud(vec3(w,0.),.7);
    u-=vec2(.0062/as*pr.x,.0045*pr.y)*uSi*mk;
  }
#endif
  float z=textureLod(uHl,u,0.).r;
  vec4 h=uIVP*vec4(u*2.-1.,z*2.-1.,1.);
  vec3 p=h.xyz/h.w;
  float d=length(p-uOko);
  float st=1.,lo=max(1.1,log2(d*.018)),sl=smoothstep(520.,140.,d);
  vec4 s;
  vec3 c;
#ifdef DVE
  if(z>.99999){
    c=voda((p-uOko)/d);
    s=vec4(0.);
  } else{
    vec3 a=kam(uVPa,uHa,p),e=kam(uVPb,uHb,p);
    float mk=texture(uMk,e.xy).r;
    if(mk>.004){
      float as=float(textureSize(uPa,0).x)/float(textureSize(uPa,0).y);
      vec2 w=(q-.5)*vec2(as,1.)*40.+uOko.xy;
      vec3 pr=proud(vec3(w,0.),.7);
      du=vec2(.0062/as*pr.x,.0045*pr.y)*uSi*mk;
    }
    float wa=a.z*(1.-uPr)+a.z*.004,wb=e.z*uPr+e.z*.004,w=wa+wb,f=smoothstep(.0008,.004,w);
    wa/=max(w,1e-6);
    wb/=max(w,1e-6);
    s=(texture(uZ1,a.xy-du)*wa+texture(uW1,e.xy-du)*wb)*f;
    vec2 em=clamp(e.xy,.03,.97);
    float ven=smoothstep(.0,.06,length(em-e.xy)),
      dt=texture(uDet,(p.xy+p.zz*.6)*.035).g*.65+texture(uDet,(p.yx-p.zz*.4)*.11).g*.35;
    c=f>.999?vec3(0.):mix(mlha(vec3(.085,.075,.07)*(uNah*.42+uHor*1.6+uSl*.012)*(.3+1.4*dt)*ut(p.y),p),texture(uGa,em).rgb*(.35+1.3*dt),.10+.80*ven);
    if(f<.999){
      vec4 g=vec4(0.);
      float asp=float(textureSize(uZ0,0).y)/float(textureSize(uZ0,0).x),
        j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dp=length(p-uOko),
        tl_=2.5*pow(max(1.,dp/70.),1.6);
      for(int i=0;i<10;i++){
        float n=(float(i)+j)/10.,an=float(i)*2.39996+j*1.3;
        vec2 v=vec2(cos(an)*asp,sin(an))*(.006+.13*n*n);
        for(int k=0;k<2;k++){
          vec2 x=(k==0?e.xy:a.xy)+v;
          if(any(lessThan(x,vec2(.01)))||any(greaterThan(x,vec2(.99))))continue;
          float D=li(k==0?textureLod(uHb,x,0.).r:textureLod(uHa,x,0.).r);
          float w1=(1.-smoothstep(tl_,tl_*3.,abs(D-dp)))/(.02+n);
          if(w1>.01){
            vec3 y=k==0?textureLod(uW0,x,0.).rgb+textureLod(uW1,x,0.).rgb*.45:textureLod(uZ0,x,0.).rgb+
              textureLod(uZ1,x,0.).rgb*.45;
            g+=vec4(y,1.)*w1;
          }
        }
      }
      c=mix(c,g.rgb/max(g.a,1e-4),smoothstep(.3,2.,g.a));
    }
    c=mix(c,texture(uZ0,a.xy-du).rgb*wa+texture(uW0,e.xy-du).rgb*wb,f);
  }
#else
  s=texture(uZ1,u);
  c=texture(uZ0,u).rgb;
#endif
  if(s.r+s.g+s.b>.0008){
    st=mix(1.,stinR(p),.88)*uMr;
    c+=s.rgb*kaus(p,lo+s.a*4.2,uA,uKA*sl*(1.-smoothstep(.06,.32,s.a)))*st;
  }
  {
    vec3 e=(p-uOko)/d;
    if(e.y>.012){
      float t=(HY-uOko.y)/e.y;
      if(t<d&&t<560.)c=mix(c,hladina(e,t),smoothstep(.012,.06,e.y)*smoothstep(0.,130.,d-t)*smoothstep(560.,200.,t));
    }
  }
  {
    float t=min(d,190.);
    vec2 r=vec2(textureSize(uPa,0)),g=q*r-.5,i=floor(g),f=g-i;
    vec3 a=vec3(0.);
    float w=1e-5;
    for(int k=0;k<4;k++){
      vec2 y=vec2(k&1,k>>1);
      vec4 x=texelFetch(uPa,clamp(ivec2(i+y),ivec2(0),ivec2(r)-1),0);
      vec2 b=mix(1.-f,f,y);
      float v=b.x*b.y*(1e-3+exp(-abs(x.a-t)/t*16.));
      a+=x.rgb*v;
      w+=v;
    }
    c+=a/w;
  }
  c=film(c*mix(.88,1.,uMr),q);
  float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  o=vec4(c+n/255.,1.);
}`,
    'konec',
  );
const pFin = fin(false),
  pFin2 = fin(true);
const pVrs = prog(
  VQ,
  `#version 300 es
precision highp float;
uniform sampler2D uX;
uniform vec2 uPosun;
out vec4 o;
void main(){
  o=texelFetch(uX,ivec2(gl_FragCoord.xy-uPosun),0);
}`,
  'vrstva ryby',
);
