// ---------- povrchy
const pStin = prog(
  `#version 300 es
layout(location=0)in vec3 aP;
uniform mat4 uVP,uM;
uniform float uMer;
void main(){
  gl_Position=uVP*(uM*vec4(aP*uMer,1.));
}`,
  `#version 300 es
void main(){}`,
  'stín',
);
// totéž z místa kamery: korálům musí chybět tytéž ulomené výběžky jako v uložených obrazech
const pTvar = prog(
  VS,
  `#version 300 es
void main(){}`,
  'tvar',
);
// řasy podle výšky na stěně a spasená místa; .32 je běžný zdravý útes
const RASF = `uniform vec4 uRs[3],uPas[8];
float ras(vec3 p){
  float x=clamp((56.-p.y)/19.-.5,0.,10.99);
  int i=int(x);
  float r=mix(uRs[i>>2][i&3],uRs[(i+1)>>2][(i+1)&3],fract(x)),b=0.;
  for(int k=0;k<8;k++){
    vec4 s=uPas[k];
    if(s.w>.5)b=max(b,smoothstep(s.w,s.w*.45,distance(p,s.xyz)));
  }
  return r*(1.-.92*b);
}
`;
const FSH =
  HL +
  RASF +
  `centroid in vec3 P,N,B;
centroid in float O;
centroid in vec4 E;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;` +
  VODA +
  STIN +
  `
vec3 hlin(vec3 a,vec3 n,float zr){
  float m=uHli*(.22+.90*smoothstep(-.15,.60,n.y+(zr-.5)*.7));
  return mix(a,vec3(.34,.135,.055)*(.75+.5*zr),min(m,1.)*.90);
}
vec3 gE=vec3(0.);
void vydej(vec3 c,vec3 s,float m){
  vec3 uu=ut(P.y);
  c=c*uu+gE;
  s*=uu;
  vec3 v=P-uOko;
  float d=length(v);
  vec3 e=exp(-uSig*d*.01);
  vec3 r=max(c*e+voda(v/d)*(1.-e),0.);
  float ds=celyMaska(P);
  if(ds>0.){
    float k=min(1.,ds/.45);
    r=mix(r,voda(v/d),k);
    s*=1.-k;
  }
  o0=vec4(r,1.);
  o1=vec4(max(s*e,0.),m);
}`;
const PEC = 4096,
  PECE = PEC * REZ.textury,
  T_PN = tex(PECE, PECE, gl.RGBA8, 0, 0, { mip: 1, an: 4 }),
  T_PA = tex(PECE / 2, PECE / 2, gl.SRGB8_ALPHA8, 0, 0, { mip: 1, an: 4 });
{
  const HV = `#version 300 es
precision highp float;
precision highp int;
layout(location=0)in vec3 aP;
layout(location=2)in vec4 aN;
layout(location=3)in vec4 aE;
uniform float uMer;
uniform vec2 uPo;
out vec3 P,N;
out vec4 E;
vec3 od(vec2 e){
  vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));
  if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);
  return normalize(v);
}
void main(){
  P=aP*uMer;
  N=od(aN.xy);
  E=aE;
  gl_Position=vec4(aE.xy*2.-1.+uPo,0.,1.);
}`,
    HF = `#version 300 es
precision highp float;
precision highp int;
in vec3 P,N;
in vec4 E;
out vec4 o;
uniform sampler2D uKB,uKN;
uniform int uCo;
uvec3 hh(uvec3 v){
  v=v*1664525u+1013904223u;
  v.x+=v.y*v.z;
  v.y+=v.z*v.x;
  v.z+=v.x*v.y;
  v^=v>>16u;
  v.x+=v.y*v.z;
  v.y+=v.z*v.x;
  v.z+=v.x*v.y;
  return v;
}
vec4 kal(vec3 p){
  p/=.30;
  vec3 i=floor(p),f=p-i;
  float a=9.;
  vec3 id=vec3(0.);
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 q=vec3(x,y,z);
    vec3 r=vec3(hh(uvec3(ivec3(i+q)+512))&0xffffffu)/16777215.;
    vec3 d=q+.12+r*.76-f;
    float l=dot(d,d);
    if(l<a){
      a=l;
      id=r;
    }
  }
  float d=sqrt(a);
  float R=.36+.16*id.x;
  return vec4(smoothstep(R+.10,R-.10,d)-.95*smoothstep(R*.52,R*.24,d),smoothstep(R*.55,R*.2,d),d,id.y);
}
float jem(vec3 p){
  p/=.085;
  vec3 i=floor(p),f=p-i;
  f=f*f*(3.-2.*f);
  float a=0.;
  for(int k=0;k<8;k++){
    vec3 o=vec3(k&1,k>>1&1,k>>2);
    float r=float(hh(uvec3(ivec3(i+o)+900)).x&0xffffu)/65535.;
    vec3 w=mix(1.-f,f,o);
    a+=r*w.x*w.y*w.z;
  }
  return a;
}
float vv(vec3 p,float s){
  return kal(p).x*mix(.052,.030,s)+jem(p)*.010;
}
void main(){
  vec3 n0=normalize(N);
  float s=smoothstep(.12,.85,clamp(E.z,0.,1.));
  if(uCo==0){
    vec2 uv=E.xy;
    vec3 dp=dFdx(P),dq=dFdy(P);
    vec2 da=dFdx(uv),db=dFdy(uv);
    vec3 a=cross(dq,n0),b=cross(n0,dp),T=a*da.x+b*db.x,Bt=a*da.y+b*db.y;
    float im=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20));
    vec3 nt=texture(uKN,uv).xyz*2.-1.;
    nt.xy*=1.25;
    vec3 n=normalize(mat3(T*im,Bt*im,n0)*nt);
    if(!(dot(n,n)>.5))n=n0;
    float e=.022,h=vv(P,s);
    vec3 g=vec3(vv(P+vec3(e,0,0),s)-h,vv(P+vec3(0,e,0),s)-h,vv(P+vec3(0,0,e),s)-h)/e;
    g-=n0*dot(g,n0);
    n=normalize(n-g*1.15);
    o=vec4(n*.5+.5,kal(P).y);
    return;
  }
  vec3 t=texture(uKB,E.xy).rgb;
  float l=dot(t,vec3(.3,.5,.2)),cer=smoothstep(.05,.18,t.r-max(t.g,t.b)*1.6);
  vec4 k=kal(P);
  float j=jem(P);
  vec3 c=mix(vec3(.21,.100,.034),vec3(.47,.265,.105),smoothstep(.03,.36,l));
  c=mix(c,vec3(.62,.46,.34),s*.60);
  c=mix(c,vec3(.36,.29,.88),smoothstep(.42,.95,s)*.85);
  c*=mix(.80,1.16,smoothstep(.03,.45,l));
  c=mix(c,c*vec3(1.32,1.30,1.22)+.02,clamp(k.x,0.,1.)*.6);
  c*=1.-k.y*.55;
  c*=.86+j*.28;
  c=mix(c,vec3(.15,.022,.04)*(.5+l*3.),cer);
  c=mix(c,vec3(.13,.095,.055)*(.55+l+j*.4),smoothstep(3.4,-.8,P.y+l*3.)*.8);
  o=vec4(sqrt(max(c,0.)),1.);
  o.rgb=c;
}`;
  const p = prog(HV, HF, 'pečení');
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  const kb = obr('kb', true),
    kn = obr('kn', false),
    cile = [
      [T_PN, PECE, 0],
      [T_PA, PECE / 2, 1],
    ];
  if (gl.zaznamRour && !gl.roury.stare) {
    gl.zaznamRour(true);
    for (const [t, n, c] of cile) {
      const f = fbo(t);
      gl.viewport(0, 0, n, n);
      jed(p);
      un({ uKB: kb, uKN: kn, uMer: KORAL.mer, uCo: c });
      kresli(KORAL);
      gl.deleteFramebuffer(f);
    }
    gl.zaznamRour(false);
    await gl.pripravRoury();
  }
  for (const [t, n, c] of cile) {
    const f = fbo(t);
    gl.viewport(0, 0, n, n);
    jed(p);
    un({ uKB: kb, uKN: kn, uMer: KORAL.mer, uCo: c });
    for (const r of [3, 1.5, 0])
      for (let k = 0; k < (r ? 8 : 1); k++) {
        gl.uniform2f(p.U.uPo.l, (Math.cos(k * 0.7854) * r * 2) / n, (Math.sin(k * 0.7854) * r * 2) / n);
        kresli(KORAL);
      }
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.deleteFramebuffer(f);
  }
  gl.deleteTexture(kb);
  gl.deleteTexture(kn);
}
const POLYP = `uniform float uSh,uPo,uHu,uPv;
vec3 polyp(vec3 q,vec3 n){
  vec3 g=q*uHu,i=floor(g),f=g-i,b=vec3(9.);
  float m=9.;
  for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 o=vec3(x,y,z),d=o+.15+.7*h33(i+o)-f;
    d-=n*dot(d,n);
    float l=dot(d,d)+.35*abs(dot(o+.5-f,n));
    if(l<m){
      m=l;
      b=d;
    }
  }
  vec3 e=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0)));
  return vec3(length(b)/uPv,atan(dot(b,e),dot(b,cross(n,e))),0.);
}
// uPo: jak vysoko nad povrchem slupka je, 0 kořen, 1 konce chapadel
float slupka(vec3 q,vec3 n){
  vec3 p=polyp(q,n);
  float t=uPo;
  if(t<.6){
    if(p.x>.15)discard;
    return .55+.3*t;
  }
  float r=mix(.24,.40,(t-.6)/.4);
  if(p.x>r||p.x<r-.17||cos(p.y*8.)<.25)discard;
  return .8+.4*t;
}
`;
const pKoral = prog(
  VS,
  FSH +
    POLYP +
    `uniform sampler2D uPN,uPA;
uniform mat4 uM;
uniform vec3 uC1;
uniform float uPat,uBle;
centroid in vec3 Q;
centroid in float Z;
void main(){
  vec3 n0=normalize(N),v=normalize(uOko-P);
  vec4 q=texture(uPN,E.xy);
  vec3 n=normalize(normalize(mat3(uM)*(q.xyz*2.-1.))+n0*.02),alb=texture(uPA,E.xy).rgb*uC1;
  float spi=smoothstep(.12,.85,E.z),
    ao=pow(clamp(O,0.,1.),1.1)*(1.-.45*q.w)*mix(1.,smoothstep(-3.5,1.5,Q.y)*.75+.25,uPat);
  {
    float g=dot(alb,vec3(.3,.5,.2)),ra=smoothstep(.40,.90,ras(P));
    alb=mix(alb,vec3(.66,.63,.55)*(.55+1.1*g),uBle*.58);
    alb=mix(alb,vec3(.085,.105,.030)*(.6+2.2*g),ra*.88*smoothstep(-1.+7.*ra,-4.+4.*ra,Q.y+q.w*3.-spi*4.));
  }
  // čerstvý lom je bílý vápenec, za pár dní ho potáhnou řasy a nakonec ho korál přeroste
  alb=mix(alb,mix(vec3(.20,.21,.09),vec3(.80,.77,.69),smoothstep(.70,.95,Z)),smoothstep(.12,.45,Z));
  alb=hlin(alb,n0,q.w*.6+.3);
  float nl=dot(n,uS),w=.22+.30*spi;
  float dif=max((nl+w)/((1.+w)*(1.+w)),0.);
  float st=stinB(P,n0);
  vec3 sl=uSl*st;
  vec3 c=alb*okoli(normalize(B+n*.75))*ao*(1.+.6*alb*(1.-ao)),s=alb*sl*dif;
  s+=alb*alb*sl*pow(max(dot(-v,uS),0.)*.5+.5,2.)*.35*(spi+.12);
  if(uSh>0.){
    float k=slupka(Q,n0);
    alb=mix(alb,vec3(.34,.36,.20),.40)*k;
    c=alb*okoli(normalize(n0+v*.4))*ao;
    s=alb*sl*.5;
    vydej(c,s,uPo*.35);
    return;
  }
  vec3 h=normalize(v+uS);
  s+=sl*(pow(max(dot(n,h),0.),46.)*.13+pow(max(dot(n,h),0.),9.)*.02)*max(nl,0.);
  float fr=pow(1.-max(dot(n,v),0.),3.);
  c+=okoli(reflect(-v,n))*fr*.16*ao;
  s+=alb*sl*fr*.10;
  c+=vec3(.02,.075,.17)*spi*uNah.b*ao*.12;
  vydej(c,s,0.);
}`,
  'korál',
);
// ostatní koráli: barvy a povrch podle druhu
const pTvor = prog(
  VS,
  FSH +
    POLYP +
    `uniform sampler2D uDet;
uniform vec3 uC1,uC2,uC3,uFlu;
uniform float uDe,uPru,uMas,uBle;
centroid in vec3 Q;
centroid in float Z;
void main(){
  vec3 n0=normalize(N),v=normalize(uOko-P);
  if(dot(n0,v)<0.&&uPru>.5)n0=-n0;
  vec3 w=pow(abs(n0),vec3(5.));
  w/=w.x+w.y+w.z;
  float s2=1./3.1;
  vec4 x=texture(uDet,P.zy*s2),y=texture(uDet,P.xz*s2),z=texture(uDet,P.xy*s2);
  vec3 d=vec3(0.,(x.xy-.5).yx)*w.x+vec3(y.x-.5,0.,y.y-.5)*w.y+vec3(z.xy-.5,0.)*w.z;
  float hv=x.z*w.x+y.z*w.y+z.z*w.z;
  vec3 n=normalize(n0+(d-n0*dot(d,n0))*uDe*2.);
  float ao=pow(clamp(O,0.,1.),1.1)*(smoothstep(-1.2,2.2,Q.y)*.75+.25)*mix(.75,1.1,hv);
  vec3 alb=mix(uC1,uC2,clamp(E.x,0.,1.));
  alb=mix(alb,uC3,clamp(E.z,0.,1.));
  {
    float g=dot(alb,vec3(.3,.5,.2));
    alb=mix(alb,vec3(.68,.65,.57)*(.6+.9*g),uBle*.58);
  }
  alb*=.72+.5*hv;
  {
    float ra=smoothstep(.40,.90,ras(P));
    alb=mix(alb,vec3(.085,.105,.030)*(.7+hv),ra*.85*smoothstep(.5+5.*ra,-1.+2.*ra,Q.y+hv*2.));
  }
  alb=mix(alb,vec3(.12,.09,.055),smoothstep(1.4,-.6,Q.y+hv*1.2)*.7);
  // čerstvý lom je bílý vápenec, za pár dní ho potáhnou řasy a nakonec ho korál přeroste
  alb=mix(alb,mix(vec3(.20,.21,.09),vec3(.80,.77,.69),smoothstep(.70,.95,Z)),smoothstep(.12,.45,Z));
  alb=hlin(alb,n0,hv);
  float nl=dot(n,uS),wr=.25;
  float dif=max((nl+wr)/((1.+wr)*(1.+wr)),0.);
  vec3 sl=uSl*stinB(P,n0);
  vec3 c=alb*okoli(normalize(B+n*.75))*ao*(1.+.6*alb*(1.-ao)),s=alb*sl*dif;
  s+=alb*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*(.10+.55*uPru);
  vec3 h=normalize(v+uS);
  s+=sl*pow(max(dot(n,h),0.),38.)*.09*max(nl,0.);
  float fr=pow(1.-max(dot(n,v),0.),3.);
  c+=okoli(reflect(-v,n))*fr*.13*ao;
  if(uSh>0.){
    float k=slupka(Q,n0);
    alb=mix(alb,uC3,.30)*k;
    c=alb*okoli(normalize(n0+v*.4))*ao;
    s=alb*sl*.5;
    vydej(c,s,uPo*.5);
    return;
  }
  gE=uFlu*alb*(.35+.65*clamp(E.x+E.z,0.,1.))*ao*
    (ut(P.y).b*(uNah.b*.55+uSl.b*.05)+uSvi*smoothstep(-28.,-90.,P.y)*(.25+.75*smoothstep(.35,.8,hv)));
  vydej(c,s,E.y*uMas);
}`,
  'tvor',
);
const pSkala = prog(
  VS,
  FSH +
    `uniform sampler2D uDet,uBar;
uniform int uKde;
uniform float uDt,uVek;
void main(){
  vec3 n0=normalize(N),v=normalize(uOko-P);
  vec3 w=pow(abs(n0),vec3(5.));
  w/=w.x+w.y+w.z;
  float s1=1./17.,s2=1./4.3;
  vec3 d=vec3(0.);
  float hv=0.,h2=0.;
  vec4 bb=vec4(0.);
  if(uKde==0){
    vec4 x1=texture(uDet,P.zy*s1),y1=texture(uDet,P.xz*s1),z1=texture(uDet,P.xy*s1),
      x2=texture(uDet,P.zy*s2+.3),y2=texture(uDet,P.xz*s2+.3),z2=texture(uDet,P.xy*s2+.3);
    vec2 a=(x1.xy-.5)*2.+(x2.xy-.5)*1.1,b=(y1.xy-.5)*2.+(y2.xy-.5)*1.1,c=(z1.xy-.5)*2.+(z2.xy-.5)*1.1;
    d=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;
    hv=x1.z*w.x+y1.z*w.y+z1.z*w.z;
    h2=x2.z*w.x+y2.z*w.y+z2.z*w.z;
  }
  float h3=.5;
  if(uKde==0&&uDt>.5){
    float s3=1./1.27;
    vec4 x3=texture(uDet,P.zy*s3+.6),y3=texture(uDet,P.xz*s3+.6),z3=texture(uDet,P.xy*s3+.6);
    vec2 a=(x3.xy-.5)*.85,b=(y3.xy-.5)*.85,c=(z3.xy-.5)*.85;
    d+=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;
    h3=x3.z*w.x+y3.z*w.y+z3.z*w.z;
  }
  bb=texture(uBar,P.zy/31.)*w.x+texture(uBar,P.xz/31.)*w.y+texture(uBar,P.xy/31.)*w.z;
  // povlaky: druhé, jemnější vzorkování téže textury, posunuté, aby se skvrny nekryly s ostatními
  vec4 bp=texture(uBar,P.zy/11.7+.37)*w.x+texture(uBar,P.xz/11.7+.37)*w.y+texture(uBar,P.xy/11.7+.37)*w.z;
  if(uKde>0){
    hv=bb.x;
    h2=bb.y;
  }
  vec3 n=normalize(n0+(d-n0*dot(d,n0))*1.75);
  float O1=clamp(O,0.,1.);
  float ao=pow(O1,1.25)*mix(.55,1.12,smoothstep(.18,.62,hv))*mix(.75,1.08,smoothstep(.2,.65,h2));
  float nah=smoothstep(-.1,.75,n0.y);
  float ra=uKde==0?ras(P):.32;
  float mlada=1.-clamp(uVek/.42,0.,1.),stara=clamp((uVek-.42)/.50,0.,1.);
  float m1=smoothstep(.40,.62,E.x+(bb.x-.5)*.9-mlada*.30+stara*.24),
    m2=smoothstep(.46,.66,E.y+(bb.y-.5)*.8+(h2-.4)*.5+(ra-.32)*1.05-mlada*.26-stara*.05),m3=smoothstep(.70,.80,E.z+(bb.x-.5)*.5);
  vec3 rus=mix(vec3(.30,.095,.135),vec3(.50,.26,.29),smoothstep(.3,.8,bb.y+h2*.4)),
    tur=mix(vec3(.050,.046,.020),vec3(.15,.125,.055),bb.y),vap=mix(vec3(.20,.165,.115),vec3(.42,.37,.28),h2);
  tur=mix(tur,tur*vec3(.85,1.45,.60),smoothstep(.40,.65,ra));
  vec3 alb=mix(vap,rus,m1);
  alb=mix(alb,tur,m2*mix(.55,.95,nah));
  alb=mix(alb,mix(vec3(.13,.03,.055),vec3(.23,.07,.11),bb.y),m3*(1.-nah)*.9);
  float hou=smoothstep(.80,.86,E.w+(bb.y-.5)*.12)*smoothstep(.35,.1,nah)*step(.55,E.z);
  alb=mix(alb,vec3(.50,.13,.022)*(.6+h2*.8),hou);
  // pestré povlaky hub, zoantů a korálů: každá skvrna má jednu barvu a světlejší rostoucí okraj
  float pk=bp.x+(bb.y-.5)*.30+(h2-.5)*.06-(.68-.15*stara),po=smoothstep(0.,.018,pk)*stara*(1.-smoothstep(.44,.62,ra));
  float vb=.5+.5*sin(P.x*.13+P.y*.19+2.2*sin(P.z*.10+P.y*.06)+bb.x*2.);
  vec3 pc=mix(vec3(.40,.105,.030),vec3(.40,.27,.045),smoothstep(.20,.24,vb));
  pc=mix(pc,vec3(.050,.20,.165),smoothstep(.45,.49,vb));
  pc=mix(pc,vec3(.29,.085,.26),smoothstep(.72,.76,vb));
  alb=mix(alb,pc*(.55+.75*h2)*(1.+.7*smoothstep(.030,.010,pk)),po*(uKde==0?.85:.45));
  alb=mix(alb,vec3(.46,.42,.33)*(.55+.75*h2),mlada*.42);
  // bez okusování skálu potáhne souvislý zelený povlak; zdravý útes (.32) se nemění
  alb=mix(alb,mix(vec3(.050,.085,.022),vec3(.125,.180,.050),bb.y),smoothstep(.40,.62,ra)*(.45+.40*nah));
  alb*=mix(.7,1.2,bb.z*.6+hv*.4);
  alb=mix(alb,alb*vec3(.52,.55,.6),smoothstep(.55,.15,hv)*.6);
  alb*=mix(.72,1.20,smoothstep(.22,.66,h3));
  ao*=mix(.80,1.05,smoothstep(.15,.5,h3));
  if(uKde==0){
    float pi=smoothstep(.42,.80,n0.y)*smoothstep(.60,.34,hv+(bb.x-.5)*.55+(O1-.6)*.25)*
      (1.-.75*smoothstep(.45,.8,ra))*(1.-.55*stara);
    vec3 pis=mix(vec3(.44,.37,.27),vec3(.74,.66,.52),h3)*(.85+.3*step(.62,fract(h3*13.7)));
    alb=mix(alb,pis,pi*.85);
    n=normalize(mix(n,n0,pi*.6));
  }
  if(uKde==0)alb=hlin(alb,n0,h2);
  float nl=max(dot(n,uS),0.)*smoothstep(-.12,.18,dot(n0,uS));
  float st=uKde==0?stinB(P,n0):stinD(P,n0);
  vec3 sl=uSl*st;
  vec3 c=alb*okoli(normalize(B+n*.8))*ao*(1.+.5*alb*(1.-ao)),s=alb*sl*nl;
  float ft=pow(1.-max(dot(n,v),0.),3.);
  c+=tur*okoli(n)*ao*1.6*ft*m2;
  s+=tur*sl*.35*ft*m2; // chloupky řas chytají světlo na hraně
  s+=sl*pow(max(dot(n,normalize(v+uS)),0.),22.)*.035*nl;
  vydej(c,s,0.);
}`,
  'skála',
);
const RASY = (() => {
  const F0 = new Float32Array(b64(DATA.trsy).buffer),
    PA = Array.from({ length: 10 }, () => []);
  for (let i = 0; i < F0.length; i += 12)
    PA[Math.max(0, Math.min(9, Math.floor((56 - F0[i + 1]) / 19)))].push(...F0.subarray(i, i + 12));
  return PA.map((p, k) => ({ ...udel(new Float32Array(p)), y1: 56 - k * 19 + 4, y0: 56 - (k + 1) * 19 - 4 }));
  function udel(f) {
    const n = f.length / 12;
    const va = gl.createVertexArray();
    gl.bindVertexArray(va);
    const S = 22,
      G = 4,
      v = [],
      I = [];
    let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < S; i++) {
      const a = r() * 6.283,
        k = 0.15 + r() * 0.85,
        l = 0.55 + r() * 0.6,
        b = v.length / 4;
      for (let j = 0; j <= G; j++) for (const w of [-1, 1]) v.push(a, k, (j / G) * l, w);
      for (let j = 0; j < G; j++) {
        const q = b + j * 2;
        I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    }
    const o = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, o);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    const q = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, q);
    gl.bufferData(gl.ARRAY_BUFFER, f, gl.STATIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(1 + k);
      gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 48, k * 16);
      gl.vertexAttribDivisor(1 + k, 1);
    }
    const e = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(I), gl.STATIC_DRAW);
    return { va, m: I.length, n };
  }
})();
const pRasy = prog(
  HL +
    `layout(location=0)in vec4 a;
layout(location=1)in vec4 i1;
layout(location=2)in vec4 i2;
layout(location=3)in vec4 i3;
uniform mat4 uVP;
uniform float uTl;` +
    RASF +
    `centroid out vec3 P,N;
centroid out vec4 E;
centroid out float O;
void main(){
  vec3 n=normalize(i2.xyz+vec3(0,.35,0));
  vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(n,t);
  float f=a.x+i3.x,h=a.z,rs=ras(i1.xyz),s=i2.w*(.30+1.70*pow(rs,.78))*(1.+.7*smoothstep(.40,.62,rs));
  vec3 r=t*cos(f)+b*sin(f),q0=normalize(cross(r,n));
  vec3 p=n*h*(1.-.35*h*a.y)+r*(a.y*(.20+h*h*1.05))+q0*(sin(h*3.+f*5.)*.07*h);
  float vl=sin(i1.x*.09+i1.y*.05)*.3+sin(i1.z*.11+f)*.35;
  p+=vec3(.9,.1,.35)*vl*h*h*.22;
  vec3 q=normalize(cross(r,n));
  float w=uTl*(1.-h*.72)*.021*(.7+i3.y*.7)*clamp(distance(i1.xyz,uOko)/78.,.8,2.);
  P=i1.xyz-n*.06+(p*1.05+q*a.w*w)*s;
  N=normalize(n*.75+r*.55+q*a.w*.35);
  O=i1.w;
  E=vec4(h,i3.y,i3.z,i3.w);
  gl_Position=uVP*vec4(P,1.);
}`,
  FSH.replace('centroid in vec3 P,N,B', 'centroid in vec3 P,N') +
    `
void main(){
  vec3 n=normalize(N),v=normalize(uOko-P);
  float h=clamp(E.x,0.,1.2);
  vec3 c0=mix(vec3(.075,.070,.026),vec3(.13,.052,.045),smoothstep(.55,.75,E.y)*(1.-.7*smoothstep(.45,.85,ras(P)))),
    alb=mix(c0*.55,c0*2.1+vec3(.03,.03,.012),h*h);
  alb=mix(alb,vec3(.26,.12,.055),uHli*.55);
  float ao=O*mix(.35,1.,h);
  float st=stinB(P,vec3(0,1,0)*.6);
  vec3 sl=uSl*st;
  float nl=max(dot(n,uS)*.6+.4,0.);
  vec3 c=alb*okoli(n)*ao*1.15,s=alb*sl*(nl*.70+pow(max(dot(-v,uS),0.),3.)*.8);
  vydej(c,s,h);
}`,
  'řasy',
);
const pPoz = prog(
  VQ,
  HL +
    VODA +
    `in vec2 q;
layout(location=0)out vec4 o0;
layout(location=1)out vec4 o1;
uniform mat4 uIVP;
void main(){
  vec4 a=uIVP*vec4(q*2.-1.,1.,1.);
  o0=vec4(voda(normalize(a.xyz/a.w-uOko)),1.);
  o1=vec4(0.);
}`,
  'voda',
);
