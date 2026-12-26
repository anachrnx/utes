// ---------- žlutý bodlok (Zebrasoma flavescens), obkreslený podle fotek živých ryb; souřadnice obrysu v bodech předlohy
const BM=17/768,bx=p=>(600-p)*BM,by=p=>(430-p)*BM;
const hlad=(T,x)=>{let i=0;while(i<T.length-2&&x>T[i+1][0])i++;const a=T[Math.max(0,i-1)],b=T[i],c=T[i+1],d=T[Math.min(T.length-1,i+2)],h=c[0]-b[0],t=Math.max(0,Math.min(1,(x-b[0])/h));const m0=i?(c[1]-a[1])/(c[0]-a[0]):(c[1]-b[1])/h,m1=i<T.length-2?(d[1]-b[1])/(d[0]-b[0]):(c[1]-b[1])/h,q=t*t,k=q*t;return(2*k-3*q+1)*b[1]+(k-2*q+t)*h*m0+(3*q-2*k)*c[1]+(k-q)*h*m1};
const HOR=[[279,490],[282,481],[290,471],[305,458],[322,440],[337,415],[349,386],[361,360],[376,334],[396,305],[416,281],[440,264],[480,256],[540,255],[600,259],[660,271],[710,291],[760,322],[800,352],[838,383],[866,399],[888,403],[906,401]],
DOL=[[279,494],[283,503],[292,510],[318,515],[345,523],[370,537],[400,558],[430,576],[460,588],[500,599],[560,603],[620,599],[680,586],[740,558],[790,522],[830,490],[860,469],[888,464],[906,467]],
SIR=[[279,3],[284,8.5],[296,12.5],[318,16.5],[345,23],[372,31],[400,39],[440,47],[500,52],[560,50.5],[620,46],[680,39],[740,31],[800,23],[850,15.5],[888,10.5],[906,7]];
// ploutve: pata → okraj, paprsky míří dozadu
const HRB=[[0,428,270,433,257],[.08,462,259,503,211],[.18,505,257,588,198],[.30,560,257,668,188],[.42,615,263,742,186],[.55,675,278,796,225],[.68,732,306,840,284],[.80,785,342,869,337],[.90,828,376,884,376],[1,860,397,879,397]],
RIT=[[0,486,597,498,605],[.12,540,602,590,612],[.25,590,600,656,629],[.40,650,592,740,638],[.55,710,571,812,632],[.70,765,540,863,592],[.82,808,506,887,536],[.92,842,482,894,492],[1,864,468,884,472]],
OCA=[[0,884,404,1040,334],[.06,886,407,1047,343],[.18,889,414,1043,372],[.34,892,424,1036,405],[.5,893,434,1033,434],[.66,892,444,1036,463],[.82,889,454,1043,496],[.94,886,461,1047,525],[1,884,464,1040,534]];
const RV=[],RI=[],PV=[],PI=[]; // tělo a oči; ploutve
const bod=(V,p,n,u,e)=>{V.push(...p,...n,...u,...e);return V.length/12-1};
{const NX=150,NR=64,px=i=>{const t=i/NX;return 279+627*(t*.72+.28*t*t)},base=0;const Q=[];const po=(i,j)=>{const x=px(i),a=hlad(HOR,x),b=hlad(DOL,x),w=hlad(SIR,x),th=j/NR*2*Math.PI,t=Math.sin(th),cz=Math.cos(th);const pr=Math.max(0,Math.min(1,(x-330)/170)),up=t>0;const ex=up?1.75:1.85+.5*pr*(1-Math.max(0,(x-560)/340)),q=up?1.02:.86;const s=Math.pow(Math.max(0,1-Math.pow(Math.abs(t),ex)),q);
 let z=w*s*Math.sign(cz||1);const m=(a+b)/2,h=(b-a)/2,py=m-t*h;const de=Math.hypot(x-382,py-372);if(cz!=0)z+=Math.sign(z)*5.5*Math.exp(-de*de/900)-Math.sign(z)*3.2*Math.exp(-Math.pow((de-31)/6,2));return[x,py,z]};
 const zt=(x,y)=>{const a=hlad(HOR,x),q=hlad(DOL,x),w=hlad(SIR,x),t=Math.max(-.98,Math.min(.98,((a+q)/2-y)/((q-a)/2))),pr=Math.max(0,Math.min(1,(x-330)/170));return w*Math.pow(1-Math.pow(Math.abs(t),t>0?1.75:1.85+.5*pr),t>0?1.02:.86)};
 for(let i=0;i<=NX;i++)for(let j=0;j<NR;j++)Q.push(po(i,j));const N=Q.map(()=>[0,0,0]),tri=[];for(let i=0;i<NX;i++)for(let j=0;j<NR;j++){const a=i*NR+j,b=i*NR+(j+1)%NR,c=a+NR,d=b+NR;tri.push([a,c,b],[b,c,d])}
 const W=Q.map(q=>[bx(q[0]),by(q[1]),q[2]*BM]);for(const[a,b,c]of tri){const u=W[b].map((v,k)=>v-W[a][k]),v=W[c].map((v,k)=>v-W[a][k]),n=cross(u,v);for(const q of[a,b,c])for(let k=0;k<3;k++)N[q][k]+=n[k]}
 let sm=0;W.forEach((w,i)=>sm+=N[i][2]*Math.sign(w[2]||0));const zn=sm>0?1:-1;W.forEach((w,i)=>bod(RV,w,norm(N[i].map(x=>x*zn)),[Q[i][0],Q[i][1]],[0,0,0,Math.abs(Q[i][2])]));
 const c=bod(RV,[bx(277.5),by(492),0],[1,0,0],[279,492],[0,0,0,1]);for(const t of tri)RI.push(...t);for(let j=0;j<NR;j++)RI.push(c,j,(j+1)%NR)
 // oči: klenba nad důlkem
 for(const s of[1,-1]){const K=12,M=36,b=RV.length/12,z0=zt(382,372),gx=(zt(398,372)-zt(368,372))/30,gy=(zt(382,386)-zt(382,358))/28,cz=z0+7.2;for(let k=0;k<=K;k++)for(let m=0;m<M;m++){const r=k/K,a=m/M*2*Math.PI,R=24.5*r,z=cz-3.6+9.4*(Math.sqrt(1-r*r*.86)-Math.sqrt(.14))+(gx*R*Math.cos(a)-gy*R*Math.sin(a))*.92;const n=norm([-Math.cos(a)*r*.62+gx,Math.sin(a)*r*.62+gy,s*Math.sqrt(1-r*r*.4)]);bod(RV,[bx(382+R*Math.cos(a)),by(372-R*Math.sin(a)*1.0),s*z*BM],n,[382+R*Math.cos(a),372-R*Math.sin(a)],[r*Math.cos(a),r*Math.sin(a),1,s])}
  for(let k=0;k<K;k++)for(let m=0;m<M;m++){const a=b+k*M+m,q=b+k*M+(m+1)%M;RI.push(a,a+M,q,q,a+M,q+M)}}}
const list=(T,NT,NH,dr,par)=>{const b=PV.length/12,K=[1,2,3,4].map(k=>T.map(r=>[r[0],r[k]]));for(let i=0;i<=NT;i++)for(let j=0;j<=NH;j++){const t=i/NT,h=j/NH,p=K.map(k=>hlad(k,t));const oh=dr==3?0:h*(1-h)*4;const x=p[0]+(p[2]-p[0])*h-oh*(dr==3?0:5),y=p[1]+(p[3]-p[1])*h;bod(PV,[bx(x),by(y),0],[0,0,1],[x,y],[t,h,dr,par])}
 for(let i=0;i<NT;i++)for(let j=0;j<NH;j++){const a=b+i*(NH+1)+j;PI.push(a,a+NH+1,a+1,a+1,a+NH+1,a+NH+2)}};
list(HRB,150,12,1,28);list(RIT,130,12,2,24);list(OCA,64,18,3,17);
// prsní a břišní ploutve: vějíř kolem kloubu, polohu dopočítá stín
for(const[dr,s]of[[4,1],[4,-1],[5,1],[5,-1]]){const b=PV.length/12,NT=22,NH=14;for(let i=0;i<=NT;i++)for(let j=0;j<=NH;j++){const t=i/NT,h=j/NH;bod(PV,[0,0,s],[0,0,s],[t,h],[t,h,dr,dr==4?15:6])}for(let i=0;i<NT;i++)for(let j=0;j<NH;j++){const a=b+i*(NH+1)+j;PI.push(a,a+NH+1,a+1,a+1,a+NH+1,a+NH+2)}}
const vao=(V,I)=>{const va=gl.createVertexArray();gl.bindVertexArray(va);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW);[[3,0],[3,12],[2,24],[4,32]].forEach(([n,o],i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,48,o)});const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);return{va,m:I.length,t:gl.UNSIGNED_SHORT}};
const TELO=vao(RV,RI),PLOU=vao(PV,PI);if(RV.length/12>65535)console.error('ryba: moc bodů');
// ---------- kůže: barva a jemný reliéf upečené při startu
const T_PROF=(()=>{const d=new Float32Array(1024*4);for(let i=0;i<1024;i++){const x=270+i/1023*640;d.set([hlad(HOR,Math.max(279,x)),hlad(DOL,Math.max(279,x)),hlad(SIR,Math.max(279,x)),0],i*4)}const t=tex(1024,1,gl.RGBA32F);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,1,gl.RGBA,gl.FLOAT,d);return t})();
const TW=2560,TH=1536,T_KU=tex(TW,TH,gl.RGBA8,0,0,{mip:1,an:4}),T_KC=tex(TW,TH,gl.SRGB8_ALPHA8,0,0,{mip:1,an:4});
{const p=prog(VQ,HL+SUMG+`in vec2 q;out vec4 o;uniform int uCo;uniform sampler2D uPr;
vec3 pf(float x){return texture(uPr,vec2((x-270.)/640.,.5)).xyz;}
float us(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float bz(vec2 p,vec2 a,vec2 b,vec2 c){float m=1e9;vec2 l=a;for(int i=1;i<=14;i++){float t=float(i)/14.;vec2 n=mix(mix(a,b,t),mix(b,c,t),t);m=min(m,us(p,l,n));l=n;}return m;}
float skr(vec2 p){return bz(p,vec2(446,388),vec2(462,446),vec2(404,496));}
float vy(vec2 p){vec3 f=pf(p.x);float du=p.y-f.x,dd=f.y-p.y,h=0.;float tl=smoothstep(395.,470.,p.x)*smoothstep(900.,820.,p.x);
 vec2 u=p/vec2(800.,800.);h+=(1.-wo(u*vec2(1.25,1.)+gn(u,9,3)*.01,190,4).x)*.075;h+=fb(u,34,8,3)*.30; // jemné šupinky a zvlnění kůže
 float a=clamp((p.x-428.)/432.,0.,1.);float pa=sin((p.x+du*.55)*.62);h+=(smoothstep(20.,11.,du)*smoothstep(1.,6.,du)*(.30+.13*pa))*tl; // svaly pod hřbetní ploutví
 float pb=sin((p.x+dd*.6)*.60);h+=(smoothstep(19.,10.,dd)*smoothstep(1.,6.,dd)*(.26+.12*pb))*smoothstep(500.,560.,p.x)*smoothstep(880.,820.,p.x);
 float k=skr(p),kt=smoothstep(395.,476.,p.y);h-=1.5*smoothstep(6.5,0.,k)*(.10+.90*kt);h+=2.1*smoothstep(26.,3.,k)*smoothstep(455.,425.,p.x)*smoothstep(385.,425.,p.y);
 h-=.9*smoothstep(7.,0.,bz(p,vec2(414,400),vec2(420,452),vec2(352,486)));
 float ll=abs(p.y-mix(f.x,f.y,.17+.20*smoothstep(560.,860.,p.x)));h+=.5*smoothstep(3.0,0.,ll)*smoothstep(445.,480.,p.x)*smoothstep(850.,810.,p.x)*(.6+.4*sin(p.x*.9));
 {float re=du/(f.y-f.x),pz=smoothstep(.17,.03,abs(re-.50-.03*sin(p.x*.02)))*smoothstep(520.,640.,p.x)*smoothstep(868.,790.,p.x);vec3 z=wo(u*vec2(1.,1.15)+gn(u,40,31)*.006,150,33);h+=pz*(1.-smoothstep(.1,.75,z.x))*.52;}
 h+=fb(u*vec2(1.,.6),9,70,2)*2.6*tl;h+=sin((p.x-(abs(p.y-430.))*.55)*.115+fb(u,7,75,2)*2.)*.42*smoothstep(500.,580.,p.x)*smoothstep(880.,800.,p.x);
 h+=fb(u,60,90,3)*.55*smoothstep(470.,400.,p.x);
 float e=length(p-vec2(382,372)),ea=atan(p.y-372.,p.x-382.);float vr=gn(vec2(ea/6.2832+.5,.3),9,61)*1.6;for(int i=0;i<3;i++)h+=(1.5-.42*float(i))*smoothstep(3.4,0.,abs(e-28.-float(i)*6.2-vr*(1.+float(i)*.6)))*(.65+.35*sin(ea*2.+float(i)*2.1+1.));h-=1.6*smoothstep(3.5,0.,abs(e-23.5));
 h-=2.4*smoothstep(2.6,0.,us(p,vec2(277,495),vec2(295,498)));h+=1.5*smoothstep(8.,2.,abs(length(p-vec2(293,495))-9.))*step(p.x,303.);
 h-=2.*smoothstep(2.6,.8,length((p-vec2(350,391))*vec2(1.,.8)))+1.6*smoothstep(2.2,.6,length(p-vec2(345,399)));
 float o1=us(p,vec2(833,433),vec2(868,434));h+=2.6*smoothstep(5.5,1.5,o1+smoothstep(860.,832.,p.x)*2.5);h-=.35*smoothstep(4.,0.,abs(o1-7.));
 for(int i=0;i<4;i++)h-=.32*smoothstep(8.,0.,abs(p.y-460.-float(i)*17.-(p.x-470.)*.12+gn(u,7,50+i)*9.))*smoothstep(450.,480.,p.x)*smoothstep(640.,540.,p.x);
 return h;}
void main(){vec2 p=vec2(270.,160.)+q*vec2(800.,480.);vec3 f=pf(p.x);
if(uCo==0){float e=.55,h=vy(p);vec2 g=vec2(vy(p+vec2(e,0))-h,vy(p+vec2(0,e))-h)/e;float cav=smoothstep(8.,0.,skr(p))*.55*smoothstep(384.,430.,p.y);cav=max(cav,smoothstep(3.4,.4,us(p,vec2(277,495),vec2(294,498)))*.9);cav=max(cav,smoothstep(3.,.6,length((p-vec2(350,391))*vec2(1.,.8)))*.8);cav=max(cav,smoothstep(3.6,0.,abs(length(p-vec2(382,372))-24.))*.55);cav=max(cav,smoothstep(16.,3.,length((p-vec2(446,484))*vec2(1.,.7)))*.45);o=vec4(clamp(g*.32+.5,0.,1.),cav,1.);return;}
vec2 u=p/800.;float du=p.y-f.x,dd=f.y-p.y,rel=du/(f.y-f.x);
vec3 c=vec3(.86,.640,.006);c=mix(c,vec3(.42,.58,.010),smoothstep(.35,.95,rel+fb(u,5,41,3)*.35)*smoothstep(850.,600.,p.x)*.80);c=mix(c,vec3(.96,.44,.003),smoothstep(.48,.02,rel+fb(u,6,45,3)*.22)*.75);c=mix(c,vec3(.93,.560,.006),smoothstep(60.,6.,du)*.65*smoothstep(400.,470.,p.x));c=mix(c,vec3(.93,.55,.008),smoothstep(34.,4.,dd)*.5*smoothstep(560.,640.,p.x));
c=mix(c,vec3(.80,.72,.10),smoothstep(.70,1.05,rel)*smoothstep(560.,430.,p.x)*.45);c=mix(c,vec3(.92,.55,.01),smoothstep(345.,290.,p.x)*.6);
c*=.94+.20*fb(u,9,80,4)+.10*fb(u,90,90,3);c=mix(c,c*vec3(1.02,.82,.8),smoothstep(.1,.5,fb(u,22,84,3))*.35);c=mix(c,vec3(.93,.50,.01),smoothstep(34.,4.,length((p-vec2(462,488))*vec2(.7,1.)))*.55);
float k=skr(p);float kt=smoothstep(400.,468.,p.y)*smoothstep(500.,484.,p.y);{float ll=abs(p.y-mix(f.x,f.y,.17+.20*smoothstep(560.,860.,p.x)));c*=1.-.14*smoothstep(2.6,.4,ll)*smoothstep(445.,480.,p.x)*smoothstep(850.,810.,p.x);float e=length(p-vec2(382,372));c=mix(c,vec3(.62,.44,.02),smoothstep(44.,25.,e)*.45);};c=mix(c,vec3(.34,.19,.02),smoothstep(mix(2.,6.5,kt),.2,k)*(.03+.50*kt));c=mix(c,vec3(.95,.74,.10),smoothstep(7.,3.,abs(k-6.))*step(p.x,470.)*kt*.18);c=mix(c,vec3(.10,.04,.01),smoothstep(2.4,.2,us(p,vec2(277,495),vec2(293,498)))*.8);c=mix(c,vec3(.08,.05,.01),smoothstep(2.8,1.,length((p-vec2(350,391))*vec2(1.,.8)))*.85);
float o1=us(p,vec2(836,433),vec2(866,434));c=mix(c,vec3(.93,.96,.98),smoothstep(4.6,2.6,o1+smoothstep(858.,834.,p.x)*2.2));
float pas=smoothstep(.10,.02,abs(rel-.52))*smoothstep(455.,520.,p.x)*smoothstep(850.,780.,p.x);
o=vec4(c,pas);}`,'kůže');gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);[[T_KU,0],[T_KC,1]].forEach(([t,c])=>{const f=fbo(t);gl.viewport(0,0,TW,TH);jed(p);un({uCo:c,uPr:T_PROF});plocha();gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);gl.deleteFramebuffer(f)})}
// ---------- pohyb těla
const OHYB=`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aE;uniform mat4 uVP,uMF;uniform vec4 uPl;uniform float uFl,uCF,uStR;
float zz(float x){float s=clamp((7.1-x)/17.,0.,1.2);return (s*s*.95+.02)*uPl.y*sin(uPl.x-x*.30)+uPl.z*(x*x*.0052+ (x<0.?x*x*.0032:0.));}
void tvar(out vec3 p,out vec3 n){p=aP;n=aN;float dr=aE.z,h=aE.y,t=aE.x;
if(dr>3.5&&uStR>.5){p=vec3(0.);n=vec3(0,0,1);}else if(dr>3.5){float s=aP.z;if(dr<4.5){float fa=uFl-h*1.15;float fi=.62+.50*sin(fa)*uPl.w+ .10*(1.-uPl.w);float a=(t-.5)*(.95+.12*cos(fa));vec3 z=vec3((600.-446.)*${BM},(430.-483.)*${BM},s*(47.*.97)*${BM});vec3 d=vec3(-cos(fi),0.,s*sin(fi));vec3 up=normalize(vec3(-.16,1.,s*.30*cos(fa)));float L=(.62+.20*sin(t*3.14159)+.24*t)*3.75*h;a+=.20*h*h;p=z+(d*cos(a)+up*sin(a)*1.1)*L+up*(t-.5)*.50;p.y-=.10*h;n=normalize(cross(d,up))*s;}
else{float a=(t-.5)*.42;vec3 z=vec3((600.-468.)*${BM},(430.-588.)*${BM},s*13.*${BM});float L=(1.15-.55*t)*1.75*h;vec3 d=normalize(vec3(-.97,-.20-.10*sin(uFl*.5+s),s*.16));vec3 up=vec3(.2,.95,0.);p=z+(d*cos(a)+up*sin(a))*L+vec3((.5-t)*.3,0.,0.);n=normalize(vec3(.1,0.,s));}}
else if(dr>.5&&dr<2.5){p.z+=h*h*(.16*sin(uCF*1.7+aP.x*.95+dr)+.10*sin(uCF*1.1-aP.x*.55))+uPl.z*h*.5;}
else if(dr>2.5&&dr<3.5){p.z+=h*h*uPl.y*.45*sin(uPl.x+2.1-.6)+h*(t-.5)*.10*sin(uCF*1.9);}
float e=.05,z0=zz(p.x),dz=(zz(p.x+e)-z0)/e;vec3 T=normalize(vec3(1.,0.,dz)),S=vec3(-T.z,0.,T.x);float zz0=p.z;p=vec3(p.x,p.y,z0)+S*zz0;n=normalize(T*n.x+vec3(0.,n.y,0.)+S*n.z);}
`;
const VR=(st)=>HL+OHYB+(st?`void main(){vec3 p,n;tvar(p,n);gl_Position=uVP*uMF*vec4(p,1.);}`:`centroid out vec3 P,N;centroid out vec2 U;centroid out vec4 E;out mat3 M;void main(){vec3 p,n;tvar(p,n);float dz=(zz(p.x+.05)-zz(p.x))/.05;vec3 T=normalize(vec3(1.,0.,dz));mat3 R=mat3(uMF);M=R*mat3(T,vec3(0,1,0),vec3(-T.z,0.,T.x));vec4 w=uMF*vec4(p,1.);P=w.xyz;N=R*n;U=aU;E=aE;gl_Position=uVP*w;}`);
const FR=HL+`centroid in vec3 P,N;centroid in vec2 U;centroid in vec4 E;in mat3 M;out vec4 o;uniform float uNoc;uniform sampler2D uHl,uPa;uniform vec2 uPosun,uRoz;`+VODA+STIN+FILM+`
vec4 hotovo(vec3 c,float a){vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;vec4 x=texture(uPa,q);float d=length(P-uOko);c=mlha(c*ut(P.y),P)+x.rgb*min(d*.0008,1.);return vec4(film(c,q)*a,a);}
uniform mat4 uVPc;void zakryt(){vec4 c=uVPc*vec4(P,1.);c.xyz=c.xyz/c.w*.5+.5;if(c.z>textureLod(uHl,c.xy,0.).r+3e-6)discard;}
vec3 zare(vec3 p,vec3 n){return uSl*stinB(p,vec3(0.))*kaust(p,1.);}`;
const pTelo=prog(VR(0),FR+`uniform sampler2D uKU,uKC;
void main(){zakryt();vec3 n0=normalize(N),v=normalize(uOko-P);vec3 sl=zare(P,n0);
if(E.z>.5){ // oko: rohovka, pod ní duhovka se zornicí
 float s=E.w;vec3 lv=transpose(M)*v;lv.z*=s;vec2 e=E.xy*vec2(1.,1.);float r0=length(e);vec2 pr=vec2(-lv.x,lv.y)/max(lv.z,.35)*.20*sqrt(max(1.-r0*r0,0.));vec2 d=e-pr;float r=length(d),a=atan(d.y,d.x);
 float vl=sin(a*37.+sin(a*11.)*2.)*.5+sin(a*83.+r*9.)*.3;vec3 c=mix(vec3(.30,.20,.025),vec3(.13,.095,.014),smoothstep(.50,.80,r));c*=.86+.22*vl*smoothstep(.45,.7,r);c=mix(c,vec3(.50,.33,.05),smoothstep(.605,.575,r)*smoothstep(.53,.555,r)*.8);c=mix(c,vec3(.58,.42,.02),smoothstep(.80,.95,r0));
 float zo=smoothstep(.565,.53,r);c=mix(c,vec3(.0015,.002,.0035),zo);float ok=smoothstep(1.0,.86,r0);float nl=max(dot(n0,uS)*.75+.25,0.);vec3 k=c*(sl*nl*.8+okoli(n0)*.95)*mix(.45,1.,ok);
 vec3 nr=normalize(mix(n0,M*normalize(vec3(-E.x*.85,E.y*.85,s)),.7)),rf=reflect(-v,nr);float okn=smoothstep(.58,.80,rf.y);k+=(uNah*1.3+uSl*.22)*okn*.10*ok+uSl*pow(max(dot(rf,uS),0.),220.)*.9*ok+okoli(rf)*.035*ok;o=hotovo(k,1.);return;}
vec2 uv=(U-vec2(270.,160.))/vec2(800.,480.);vec4 ku=texture(uKU,uv),kc=texture(uKC,uv);vec3 g=M*vec3(-(ku.x-.5),-(ku.y-.5),0.)*vec3(1.);g=M*vec3((.5-ku.x),(.5-ku.y),0.)/.32*.80;vec3 n=normalize(n0+(-(g-n0*dot(g,n0)))*1.);
vec3 alb=kc.rgb;float spod=mix(.62,1.,smoothstep(-.75,.35,n.y));alb=mix(alb,mix(alb*vec3(.62,.60,2.)+vec3(.03),vec3(.78,.80,.78),kc.a*.85),uNoc);float ao=1.-ku.z*.8;float sir=E.w;alb*=mix(.78,1.,smoothstep(2.,24.,sir))*.90;float tenk=exp(-sir*.085);
float nl=dot(n,uS);vec3 w=vec3(.30,.18,.04);vec3 dif=max((nl+w)/((1.+w)*(1.+w)),0.);
float sam=1.;{vec4 q=uMR*vec4(P+n0*.55,1.);sam=pcf(uSR,q.xyz*.5+.5-vec3(0,0,.004),.007);}
vec3 c=alb*(sl*dif*mix(1.,sam,.85)*ao+okoli(normalize(n+vec3(0,.1,0)))*ao*spod*(1.+.35*alb));
c+=alb*vec3(1.,.72,.2)*sl*pow(max(dot(-n0,uS)*.6+.4,0.),2.)*tenk*.55; // prosvítání tenkých míst
vec3 h=normalize(v+uS);float nh=max(dot(n,h),0.);c+=sl*sam*max(nl,0.)*(pow(nh,9.)*.060*vec3(1.,.93,.72)+pow(nh,70.)*.10)*ao;
float fr=pow(1.-max(dot(n,v),0.),3.5);c+=okoli(reflect(-v,n))*(.022+.22*fr)*ao+alb*okoli(n)*fr*.35;
o=hotovo(c,1.);}`,'tělo');
const pPlou=prog(VR(0),FR+`
void main(){zakryt();vec3 n0=normalize(N),v=normalize(uOko-P);if(dot(n0,v)<0.)n0=-n0;float t=E.x,h=E.y,dr=E.z,nr=E.w;float hh=h;
float r=t*nr,vet=smoothstep(.45,.75,h);float f1=abs(fract(r)-.5)*2.;float r2=r+.0;float f2=abs(fract(r*2.+.5)-.5)*2.;float aa=max(fwidth(r)*1.6,.02);
float srust=smoothstep(0.,dr>2.5?.42:.22,h);float sir=mix(.60,.46,h);float pap=smoothstep(1.-sir-aa,1.-sir+aa*.6+.12,f1);float pv=smoothstep(.62-aa,.80+aa,f2)*vet;pap=max(pap,pv*.85);pap=mix(pap,.62,clamp(aa*1.3-.35,0.,1.));pap=mix(.95,pap,srust);
float cl=.90+.10*sin(h*(dr>2.5&&dr<3.5?60.:46.)+sin(r*3.))*smoothstep(.25,.5,h);
float kr=.962+.014*f1-.012*sin(r*1.7)-.009*sin(r*4.3+1.);float okr=1.-smoothstep(kr,kr+.016,h);float hr=smoothstep(.0,.06,h);
vec3 alb=mix(dr<1.5?vec3(.95,.44,.003):vec3(.84,.56,.006),vec3(.86,.64,.010),smoothstep(.05,.7,h));float dal=smoothstep(.45,1.,t);
float ne=(dr<2.5)?mix(1.,.72,dal*smoothstep(.05,.7,h)):(dr<3.5?mix(1.,.80,smoothstep(.25,1.,h)):(dr<4.5?.16+.16*(1.-h):.75));float al=mix(ne,dr>3.5&&dr<4.5?.70*(1.-h*.35):.99,pap)*okr;al=mix(1.,al,dr<3.5?hr:1.);
vec3 tt=normalize(M*vec3(.35,1.,0.));vec3 n=normalize(n0+tt*(fract(r)-.5)*(1.-h*.3)*(f1>.3?1.1:.4)*srust);if(dr>3.5&&dr<4.5)alb=mix(vec3(.80,.40,.03),vec3(.80,.62,.12),h);alb*=mix(.80,1.05,pap)*mix(1.,cl,srust);alb=mix(alb,alb*vec3(.62,.60,1.8)+.02,uNoc);
vec3 sl=zare(P,n0);float nl=dot(n,uS);float pred=max(nl,0.),zad=max(-nl,0.)*.8+.18*pow(max(dot(-v,uS),0.),2.);
vec3 pru=pow(alb,vec3(.85))*vec3(1.05,.86,.6);vec3 c=alb*sl*(pred*mix(.98,.74,srust)+.08)+pru*sl*zad*mix(.95,.60,pap);c+=alb*(okoli(n)*.62+okoli(-n)*.42);
vec3 hf=normalize(v+uS);c+=sl*pow(max(dot(n,hf),0.),24.)*.05*max(nl,0.);
if(al<.42&&dr<3.5)discard;o=hotovo(c,clamp(al,0.,1.));}`,'ploutve');
const pRSt=prog(VR(1),`#version 300 es
void main(){}`,'stín ryby');
// ---------- dráha: uzavřená smyčka kolem korálu, poloha je čistá funkce času
const DRAHA=[[-22,5,10],[-8,10,17],[7,15.5,13],[20,15,2],[17,15.5,-12],[3,13.5,-17],[-13,8,-19],[-29,6,-17],[-39,3,-6],[-36,-1,8],[-24,-3,20],[-12,2,27],[-4,9,25],[-10,14,12],[-24,13,0],[-37,8,-2],[-38,4,8]],DN=DRAHA.length;
const dr0=u=>{u=((u%DN)+DN)%DN;const i=Math.floor(u),f=u-i,p=k=>DRAHA[(i+k+DN)%DN];return[0,1,2].map(k=>{const a=p(-1)[k],b=p(0)[k],c=p(1)[k],d=p(2)[k];return.5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)})};
const DS=[0];for(let i=1;i<=DN*40;i++){const a=dr0((i-1)/40),b=dr0(i/40);DS.push(DS[i-1]+Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))}const DL=DS.at(-1);
const naDraze=s=>{s=((s%DL)+DL)%DL;let a=0,b=DS.length-1;while(b-a>1){const m=(a+b)>>1;DS[m]<=s?a=m:b=m}return dr0((a+(s-DS[a])/(DS[b]-DS[a]||1))/40)};
const ujeto=t=>5.6*t+9*Math.sin(t*.21)+3.2*Math.sin(t*.53+1);const RP=H.has('ryba')?H.get('ryba').split(',').map(Number):null; // ryba=x,y,z,otočení ve stupních
let MF=new Float32Array(16),PLV=[0,0,0,1],RPOZ=[0,0,0];
function rybaPoloha(t){let p,sm,v=5,ot=0;if(RP){p=[RP[0],RP[1],RP[2]];const a=RP[3]*Math.PI/180;sm=[Math.cos(a),(RP[4]||0),Math.sin(a)]}else{const s=ujeto(t);p=naDraze(s);const q=[-2.2,-1.1,0,1.1,2.2,3.3].map(k=>naDraze(s+k*1.8+1));sm=norm([q[5][0]-q[0][0],(q[5][1]-q[0][1])*.75,q[5][2]-q[0][2]]);const a=norm([q[2][0]-q[0][0],0,q[2][2]-q[0][2]]),b=norm([q[5][0]-q[3][0],0,q[5][2]-q[3][2]]);ot=a[0]*b[2]-a[2]*b[0];v=ujeto(t+.5)-ujeto(t-.5);p[1]+=.35*Math.sin(t*.8)}
 const f=norm(sm),s0=norm(cross(f,[0,1,0])),kl=-ot*.28,u0=cross(s0,f),up=[0,1,2].map(k=>u0[k]*Math.cos(kl)+s0[k]*Math.sin(kl)),sd=cross(f,up);MF.set([...f,0,...up,0,...sd,0,...p,1]);RPOZ=p;const ak=Math.min(1,v/7);PLV=[ujeto(t)*1.15+t*1.6,.42+.5*ak,ot*1.15,.55+.45*ak]}
window.rybaStin=(S,up)=>{rybaPoloha(T);const c=RPOZ;MR=mul(orto(16,1,130),pohled([c[0]+S[0]*30,c[1]+S[1]*30,c[2]+S[2]*30],c,up));jed(pRSt);un({uStR:1,uVP:MR,uMF:MF,uPl:PLV,uFl:T*9.5,uCF:T*2});gl.disable(gl.CULL_FACE);kresli(TELO);kresli(PLOU);return MR};
const noc=()=>Ld.jm=='měsíc'?Lt*Lt*(3-2*Lt):(Lz.jm=='měsíc'?1-Lt:0);
// ryba má vlastní malé vyhlazené plátno kolem sebe
window.rybaVrstva=s=>{const c=RPOZ,m=VP,t=(x,y,z)=>{const w=m[3]*x+m[7]*y+m[11]*z+m[15];return[((m[0]*x+m[4]*y+m[8]*z+m[12])/w*.5+.5)*W,((m[1]*x+m[5]*y+m[9]*z+m[13])/w*.5+.5)*Hh,w]},o=t(...c);if(o[2]<NEAR)return;const pr=11.5*Math.abs(t(c[0],c[1]+1,c[2])[1]-o[1])+4;let x0=Math.floor(Math.max(0,o[0]-pr)),y0=Math.floor(Math.max(0,o[1]-pr)),x1=Math.ceil(Math.min(W,o[0]+pr)),y1=Math.ceil(Math.min(Hh,o[1]+pr));const w=Math.min(R.rw,x1-x0),h=Math.min(R.rh,y1-y0);if(w<2||h<2)return;
 gl.bindFramebuffer(gl.FRAMEBUFFER,R.mr.f);gl.viewport(-x0,-y0,W,Hh);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,h);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const u={...s,uMF:MF,uPl:PLV,uFl:T*9.5,uCF:T*2,uNoc:noc(),uPosun:[x0,y0],uRoz:[W,Hh],uStR:0};gl.disable(gl.CULL_FACE);jed(pTelo);un({...u,uKU:T_KU,uKC:T_KC});kresli(TELO);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);jed(pPlou);un(u);kresli(PLOU);gl.disable(gl.DEPTH_TEST);
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.mr.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.fr);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,Hh);gl.scissor(x0,y0,w,h);jed(pVrs);un({uX:R.rt,uPosun:[x0,y0]});plocha();gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST)};
