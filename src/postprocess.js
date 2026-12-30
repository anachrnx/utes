// ---------- rays in the volume, sharpness, film
const pRays = prog(
  VQ,
  HL +
    SHADOW +
    WATER +
    `in vec2 q;
out vec4 o;
uniform mat4 uIVP;
uniform sampler2D uDepth;
uniform float uHrl; // 1 just below the surface, 0 in the deep
void main(){
  vec2 u=q;
  vec4 a=uIVP*vec4(u*2.-1.,textureLod(uDepth,u,0.).r*2.-1.,1.);
  vec3 v=a.xyz/a.w-uEye;
  float L=min(length(v),620.);
  v=normalize(v);
  if(uHrl>0.){
    // the reef reaches above the water and dissolves in it near the surface: rays must not end on it there, otherwise its jagged edge would be visible
    L=mix(L,620.,uHrl*smoothstep(56.,73.,a.y/a.w));
  }
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 s=vec3(0.);
  const int N=14;
  float l0=18.;
  for(int i=0;i<N;i++){
    float f=(float(i)+j)/float(N);
    float t=l0+(L-l0)*f*f,dt=(L-l0)*(2.*f)/float(N);
    if(L<=l0)break;
    vec3 x=uEye+v*t;
    vec4 b=uMB*vec4(x,1.);
    vec3 c=b.xyz*.5+.5;
    float st=1.;
    if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st=texture(uSB,c);
    vec4 r=uMR*vec4(x,1.);
    c=r.xyz*.5+.5;
    if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st*=texture(uSR,c);
    float k=textureLod(uKT,causticUv(x,uS)*.46,2.4).r;
    k=pow(k,1.9);
    s+=exp(-uSig*t*.01)*(k-.55)*st*dt*ut(x.y);
  }
  float m=max(dot(v,uS),0.);
  o=vec4(max(s,-.5*vec3(L))*.00042*(.25+1.6*m*m)*uZK*uSl*vec3(.30,.8,1.),min(L,190.));
}`,
  'sunRays',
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
  'smear with depth',
);
const pSmear = prog(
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
  'smear',
);
const DEPTH_GLSL = `uniform sampler2D uDepth;
uniform vec2 uNF;
uniform float uOs,uBlink;
float hl(vec2 u){
  float z=texture(uDepth,u).r*2.-1.;
  return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));
}
float coc(float d){
  float c=(d-uOs)/d;
  return clamp(c<0.?max(-c-.14,0.)*2.2:max(c-.16,0.)*1.25,0.,1.)*uBlink;
}`;
const pShrink = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY;` +
    DEPTH_GLSL +
    `void main(){o0=vec4(min(texture(uX,q).rgb,vec3(24.)),coc(hl(q)));o1=min(texture(uY,q),vec4(40.));}`,
  'half',
);
const pBlur = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY;
uniform vec2 uPx;
uniform float uRow;
void main(){
  vec4 s=texture(uX,q);
  float R=uRow,w=.02;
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
  'blurring',
);
const pMerge = prog(
  VQ,
  `#version 300 es
precision highp float;
in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform sampler2D uX,uY,uBa,uBb,uZa;` +
    DEPTH_GLSL +
    `void main(){
  float c=coc(hl(q)),k=smoothstep(.02,.30,c);
  vec3 a=mix(texture(uX,q).rgb,texture(uBa,q).rgb,k),b=mix(texture(uY,q).rgb,texture(uBb,q).rgb,k);
  o0=vec4(a*.945+.055*texture(uZa,q).rgb,1.);
  o1=vec4(b*.945,c);
}`,
  'merging',
);
const pMask = prog(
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
  'mask of the algae',
);
const FILM = `uniform float uExp,uSaturation,uVignette;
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
  v=l+(v-l)*uSaturation;
  return clamp(I*v,0.,1.);
}
vec3 film(vec3 c,vec2 q){
  vec2 p=q-.5;
  c*=mix(1.,smoothstep(.95,.25,length(p*vec2(1.,.92))),uVignette);
  return agx(max(c,0.)*uExp*uWB);
}
`;
// the final picture: the finished reef is brought to life by dancing light, the shadow of fish, the current and rays
const SURFACE = `uniform float uRain,uWind;
const float HY=74.;
vec2 wave(vec2 p,float d){
  float t=uT,a=.13+.17*uWind;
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
  if(uRain>.01){
    for(int v=0;v<2;v++){
      vec2 q=p/(v==0?7.:4.6)+float(v)*3.7,c=floor(q),e=fract(q)-.5;
      float r=fract(sin(dot(c,vec2(127.1,311.7))+float(v)*9.)*43758.5),k=t*1.15+r*7.,fz=fract(k);
      float jd=step(fract(r*17.3+floor(k)*.618),uRain*.85);
      vec2 o=(vec2(fract(r*91.7+floor(k)*.37),fract(r*57.3+floor(k)*.71))-.5)*.3;
      e-=o;
      float l=length(e),R=fz*.36;
      g+=e/(l+.01)*sin((l-R)*46.)*exp(-pow((l-R)*13.,2.))*(1.-fz)*jd*1.1*exp(-d*.006);
    }
  }
  return g;
}
vec3 surface(vec3 d,float t){
  vec3 s=uEye+d*t;
  vec2 g=wave(s.xz,t);
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float c=dot(d,n);
  float k=1.-1.777*(1.-c*c);
  vec3 from=reflect(d,-n);
  from.y=min(from.y,-.02);
  float le=dot(g,normalize(uS.xz+.001));
  vec3 zr=water(normalize(from))*.9+uHorizon*.55+uUpColor*(.10+.34*smoothstep(-.12,.38,le))+uSl*.016*
    smoothstep(.10,.5,le);
  float sv=smoothstep(-.42,.25,k);
  vec3 lo=normalize(d*1.333+n*(sqrt(max(k,0.))-1.333*c));
  vec3 ne=uUpColor*1.15+uGlow*.6+uSl*(.05+2.2*pow(max(dot(normalize(lo+n*.4),uS),0.),24.));
  vec3 r=mix(zr,ne,sv)+uSl*.035*pow(max(dot(normalize(vec3(g.x,.55,g.y)),uS),0.),5.);
  return fog(r,s);
}
`;
// the reef is put together from two pictures, the row below the camera (a) and above it (b); uPr = where between them the camera is
// uBack = 1: b is a backup, it shows only where a does not reach (the whole reef from far away under the picture of the free camera)
const FIN_T = `in vec2 q;
out vec4 o;
uniform sampler2D uZ0,uZ1,uDepth,uMk,uPa;
uniform mat4 uIVP,uVPn;
uniform vec3 uA;
uniform float uKA,uSi,uMr;
uniform sampler2D uW0,uW1,uHa,uHb,uGa,uGb,uMl,uDet;
uniform mat4 uVPa,uVPb;
uniform vec3 uOa,uOb;
uniform float uPr,uAl,uZa;
float li(float z){
  return 35200./(2208.-(z*2.-1.)*2192.);
}
// the nearest depth within r pixels: at the edge of a near object the colour holds a bit of it too and an outline of it would stay on the background. It is taken only when there is nothing better
float nearest(sampler2D h,vec2 a,float r){
  vec2 t=r/vec2(textureSize(h,0)),y=vec2(t.x,-t.y);
  return min(textureLod(h,a,0.).r,min(min(textureLod(h,a+t,0.).r,textureLod(h,a-t,0.).r),min(textureLod(h,a+y,0.).r,textureLod(h,a-y,0.).r)));
}
// where the point p is in the saved picture and whether it could be seen from there. From close up the picture matches the view whatever the depth is (algae are not in it), hence l
vec3 at(mat4 m,sampler2D h,vec3 p,float l){
  vec4 k=m*vec4(p,1.);
  vec2 a=k.xy/k.w*.5+.5;
  float r=pow(max(1.,k.w/70.),1.6),e=(k.w-li(textureLod(h,a,0.).r))/r*l,j=(k.w-li(nearest(h,a,1.5)))/r*l;
  vec2 g=smoothstep(vec2(0.),vec2(.012),min(a,1.-a));
  return vec3(a,k.w<1.?0.:g.x*g.y*(1.-smoothstep(.6,1.4,e))*(1.-.97*smoothstep(2.6,4.6,j*.6))*(1.-smoothstep(1.5,4.,-e)));
}
const float FARTHER=220.;
float emptyWater(sampler2D h,vec2 a){
  vec2 g=smoothstep(vec2(0.),vec2(.012),min(a,1.-a));
  return g.x*g.y*smoothstep(110.,150.,li(nearest(h,a,2.)));
}
vec2 ripple(float mk){
  if(mk<.004)return vec2(0.);
  float as=float(textureSize(uPa,0).x)/float(textureSize(uPa,0).y);
  vec2 w=(q-.5)*vec2(as,1.)*40.+uEye.xy;
  vec3 pr=currentAt(vec3(w,0.),.7);
  return vec2(.0062/as*pr.x,.0045*pr.y)*uSi*mk;
}
// the normal of the surface in the point p from the depth of the neighbouring points; the nearer one of each pair is taken so that it does not count across an edge.
// The step is exactly one point of the depth, otherwise the depth is rounded to the neighbour and the light is grainy.
vec3 pointAt(vec2 u){
  vec4 h=uIVP*vec4(u*2.-1.,textureLod(uDepth,u,0.).r*2.-1.,1.);
  return h.xyz/h.w;
}
vec3 normalAt(vec2 u,vec3 p){
  vec2 t=1./vec2(textureSize(uDepth,0));
  vec3 a=pointAt(u+vec2(t.x,0.))-p,b=p-pointAt(u-vec2(t.x,0.)),c=pointAt(u+vec2(0.,t.y))-p,d=p-pointAt(u-vec2(0.,t.y));
  return normalize(cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d)+vec3(0.,0.,1e-5));
}
// The backup is the whole reef from far away, so it holds much more water than the view from close up and a dark rock would turn blue in it.
// The water between the backup and the point p is taken away and the water that really is in front of the point is added. From far away almost no red is left,
// so the shade is kept within the limits that rock and corals have. Sharp pictures are not affected.
vec3 closer(vec3 c,vec3 p){
  if(uZa<.5)return c;
  vec3 v=p-uOb;
  float d=length(v);
  vec3 e=exp(-uSig*d*.01);
  c=max(max(c-water(v/d)*(1.-e),0.)/max(e,.15),(uHorizon+uUpColor)*.03); // not even a crevice in the shade is completely black
  return fog(vec3(clamp(c.r,c.g*.8,c.g*1.8),c.g,min(c.b,c.g*1.1)),p);
}
void main(){
  vec2 u=q,du;
  float z=textureLod(uDepth,u,0.).r;
  vec4 h=uIVP*vec4(u*2.-1.,z*2.-1.,1.);
  vec3 p=h.xyz/h.w;
  float d=length(p-uEye);
  float st=1.,lo=max(1.1,log2(d*.018)),sl=smoothstep(520.,140.,d);
  vec4 s;
  vec3 c;
  if(z>.99999){
    // water: the blurred edge of a distant rock reaches over it too, it is taken from the pictures where nothing near is around
    vec3 v=(p-uEye)/d,x=uEye+v*FARTHER;
    vec4 a=uVPa*vec4(x,1.),e=uVPb*vec4(x,1.);
    a.xy=a.xy/a.w*.5+.5;
    e.xy=e.xy/e.w*.5+.5;
    float k=smoothstep(0.,1.,uPr),wa=emptyWater(uHa,a.xy)*(1.-k),wb=emptyWater(uHb,e.xy)*k;
    c=water(v)*(1.-wa-wb)+texture(uZ0,a.xy).rgb*wa+texture(uW0,e.xy).rgb*wb;
    s=vec4(0.);
  } else{
    vec3 a=at(uVPa,uHa,p,min(distance(uEye,uOa)/8.,1.)),e=at(uVPb,uHb,p,min(distance(uEye,uOb)/8.,1.));
    // ra, rb: in the place of one picture there must be no trace of the other, because that is where it is exchanged for the next one
    float ra=smoothstep(0.,.12,1.-uPr),rb=max(uZa,smoothstep(0.,.12,uPr)),k=smoothstep(0.,1.,uPr);
    // kz: where a does not reach, the backup decides about the colour of the surroundings
    vec2 am=clamp(a.xy,.03,.97),em=clamp(e.xy,.03,.97);
    float kz=max(k,uZa*smoothstep(0.,.03,length(am-a.xy)));
    du=ripple(mix(texture(uMk,a.xy).r,texture(uMl,e.xy).r,kz));
    float wa=a.z*(1.-k+.004*ra),wb=e.z*(k+.004*rb),w=wa+wb,f=smoothstep(.0008,.004,w);
    wa/=max(w,1e-6);
    wb/=max(w,1e-6);
    s=(texture(uZ1,a.xy-du)*wa+texture(uW1,e.xy-du)*wb)*f;
    float outward=smoothstep(.0,.06,mix(length(am-a.xy),length(em-e.xy),kz)),
      dt=texture(uDet,(p.xy+p.zz*.6)*.035).g*.65+texture(uDet,(p.yx-p.zz*.4)*.11).g*.35;
    c=f>.999?vec3(0.):mix(fog(vec3(.085,.075,.07)*(uUpColor*.42+uHorizon*1.6+uSl*.012)*(.3+1.4*dt)*ut(p.y),p),mix(texture(uGa,am).rgb,texture(uGb,em).rgb,kz)*(.35+1.3*dt),.10+.80*outward);
    if(f<.999){
      // A place that no picture has seen (the side of a coral in a turn) takes the colour of the rock around. Near the hole the sharp picture is taken,
      // farther its blurred form: a few samples are enough for it, so the area is not grainy. The nearer the depth, the bigger the weight; another depth
      // is not left out though, otherwise nothing would be left in a big hole and it would stay brown. Behind the edge of the picture its mirror continues.
      // The shape comes from the light on the real surface, sides turned away and in the shade are darker and cooler; without it a coral would be
      // a flat spot and a dark crevice at the moray a light one. With the shadow of the reef the program reads 16 textures, WebGL and WebGPU do not guarantee more.
      vec4 g=vec4(0.);
      float asp=float(textureSize(uZ0,0).y)/float(textureSize(uZ0,0).x),dp=length(p-uEye),
        vignette=2.5*pow(max(1.,dp/70.),1.6),dv=0.;
      for(int i=0;i<28;i++){
        float n=(float(i)+.5)/28.,an=float(i)*2.39996,ro=smoothstep(.06,.25,n);
        vec2 v=vec2(cos(an)*asp,sin(an))*(.004+.16*n*n);
        for(int k=0;k<2;k++){
          vec2 x=clamp(1.-abs(1.-abs((k==0?e.xy:a.xy)+v)),.015,.985);
          float D=li(k==0?textureLod(uHb,x,0.).r:textureLod(uHa,x,0.).r);
          float od=(D-dp)/(vignette*2.),w1=1./(1.+od*od)/(.02+n)*(k==0?rb:ra);
          if(w1>.002){
            vec3 y=k==0?textureLod(uW0,x,0.).rgb+textureLod(uW1,x,0.).rgb*.45:textureLod(uZ0,x,0.).rgb+
              textureLod(uZ1,x,0.).rgb*.45;
            y=mix(y,(k==0?textureLod(uGb,x,0.).rgb:textureLod(uGa,x,0.).rgb)*(.55+.9*dt),ro);
            g+=vec4(y,1.)*w1;
            dv+=D*w1;
          }
        }
      }
      g.rgb/=max(g.a,1e-4);
      // the colour of a nearer rock on a distant one: the rest of the way is water
      g.rgb=fog(g.rgb,uEye+(p-uEye)/dp*max(dp-dv/max(g.a,1e-4),0.));
      // the light changes only the rock, not the water in front of it, otherwise the sides turned away would get dark in the distance
      vec3 vo=fog(vec3(0.),p),kn=normalAt(u,p);
      c=vo+max(mix(c,g.rgb,smoothstep(.02,.3,g.a))-vo,0.)*mix(vec3(.36,.47,.49),vec3(1.3,1.26,1.2),max(dot(kn,uS),0.)*shadowM(p+kn*.3));
    }
    vec3 zb=closer(texture(uW0,e.xy-du).rgb,p);
    c=mix(c,texture(uZ0,a.xy-du).rgb*wa+zb.rgb*wb,f);
  }
  if(s.r+s.g+s.b>.0008){
    st=mix(1.,shadowR(p),.88)*uMr;
    c+=s.rgb*causticsAt(p,lo+s.a*4.2,uA,uKA*sl*(1.-smoothstep(.06,.32,s.a)))*st;
  }
  {
    vec3 e=(p-uEye)/d;
    if(e.y>.012){
      float t=(HY-uEye.y)/e.y;
      if(t<d&&t<560.)c=mix(c,surface(e,t),smoothstep(.012,.06,e.y)*smoothstep(0.,130.,d-t)*smoothstep(560.,200.,t));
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
  o=vec4(c+n/255.,uAl);
}`;
const pFinal = prog(VQ, HL + WATER + SHADOW + SURFACE + FILM + FIN_T, 'end');
const pVrs = prog(
  VQ,
  `#version 300 es
precision highp float;
uniform sampler2D uX;
uniform vec2 uShift;
out vec4 o;
void main(){
  o=texelFetch(uX,ivec2(gl_FragCoord.xy-uShift),0);
}`,
  'layer fishes',
);
