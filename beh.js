'use strict';
const cv=document.getElementById('c'),gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false});
if(!gl.getExtension('EXT_color_buffer_float'))console.error('chybí float buffer');gl.getExtension('OES_texture_float_linear');const AN=gl.getExtension('EXT_texture_filter_anisotropic');
const H=new URLSearchParams(location.hash.slice(1)),cis=(k,d)=>H.has(k)?+H.get(k):d;
const V3=(a,b,c)=>[a,b,c],norm=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],lerp=(a,b,t)=>Array.isArray(a)?a.map((x,i)=>lerp(x,b[i],t)):a+(b-a)*t;
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o};
const pohled=(e,t,u=[0,1,0])=>{const f=norm([e[0]-t[0],e[1]-t[1],e[2]-t[2]]),s=norm(cross(u,f)),v=cross(f,s);return new Float32Array([s[0],v[0],f[0],0,s[1],v[1],f[1],0,s[2],v[2],f[2],0,-dot(s,e),-dot(v,e),-dot(f,e),1])};
const persp=(f,a,n,z)=>{const t=1/Math.tan(f/2);return new Float32Array([t/a,0,0,0,0,t,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0])};
const orto=(r,n,f,ry=r)=>new Float32Array([1/r,0,0,0,0,1/ry,0,0,0,0,-2/(f-n),0,0,0,-(f+n)/(f-n),1]);
// ---------- společný GLSL
const HL=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec3 uOko,uS,uSl,uNah,uHor,uDol,uSig,uZar,uOdr;uniform float uCas,uKau,uZK,uT,uHli,uSvi;
// jedno vlnění pro celý útes: řasy, vějíře, sasanka i drobný život berou pohyb odsud, ryby a částice z proud() níž. z = zpoždění konce za kořenem
vec3 proud(vec3 p,float z){float a=uT*.95-z-p.x*.045-p.y*.03,b=uT*1.63-z*1.5-p.x*.10+p.z*.06,o=(.72+.28*sin(uT*.113+1.)+.22*sin(uT*.071))*mix(.4,1.,smoothstep(-115.,0.,p.y));return vec3(sin(a)*.74+sin(b)*.26,sin(a+1.4)*.12,cos(a*.83+.7)*.34+sin(b*.9+1.)*.12)*o;}
`;
const proud=(p,t,z=0)=>{const a=t*.95-z-p[0]*.045-p[1]*.03,b=t*1.63-z*1.5-p[0]*.10+p[2]*.06,h=Math.max(0,Math.min(1,(p[1]+115)/115)),o=(.72+.28*Math.sin(t*.113+1)+.22*Math.sin(t*.071))*(.4+.6*h*h*(3-2*h));return[(Math.sin(a)*.74+Math.sin(b)*.26)*o,Math.sin(a+1.4)*.12*o,(Math.cos(a*.83+.7)*.34+Math.sin(b*.9+1)*.12)*o]};
const VODA=`
vec3 ut(float y){return exp(vec3(3.0,1.12,.58)*min(y+12.,0.)*.0143);}
vec3 voda(vec3 d){float y=d.y;vec3 c=mix(uDol,uHor,smoothstep(-.75,.12,y));c=mix(c,uNah,smoothstep(-.02,.85,y));float m=max(dot(d,uS),0.);return (c+uZar*(pow(m,3.)*.35+pow(m,14.)*.65))*ut(uOko.y-6.+d.y*150.);}
vec3 okoli(vec3 n){float y=n.y;return mix(mix(uDol,uHor,smoothstep(-1.,.15,y)),uNah,smoothstep(-.25,1.,y))+uZar*.12*max(dot(n,uS)*.6+.4,0.)+uOdr*smoothstep(.55,-.8,y);}
vec3 mlha(vec3 c,vec3 p){vec3 v=p-uOko;float d=length(v);vec3 e=exp(-uSig*d*.01);return c*e+voda(v/d)*(1.-e);}
`;
const STIN=`
uniform float uHr;uniform sampler2DShadow uSB,uSR,uSD;uniform mat4 uMB,uMR,uMD;uniform sampler2D uKT;
const vec2 K[12]=vec2[](vec2(-.326,-.406),vec2(-.84,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.48),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float pcf(sampler2DShadow s,vec3 q,float r){float a=0.;if(uHr>.5){for(int i=0;i<4;i++)a+=texture(s,vec3(q.xy+K[i*3]*r,q.z));return a*.25;}for(int i=0;i<12;i++)a+=texture(s,vec3(q.xy+K[i]*r,q.z));return a/12.;}
float pcf2(sampler2DShadow s,vec3 q,vec2 r){float a=0.;if(uHr>.5){for(int i=0;i<4;i++)a+=texture(s,vec3(q.xy+K[i*3]*r,q.z));return a*.25;}for(int i=0;i<12;i++)a+=texture(s,vec3(q.xy+K[i]*r,q.z));return a/12.;}
float stinB(vec3 p,vec3 n){vec4 q=uMB*vec4(p+n*.12,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;return pcf2(uSB,c-vec3(0,0,.00038),vec2(.0015,.00072));}
float stinR(vec3 p){vec4 q=uMR*vec4(p,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.03)))||any(greaterThan(c.xy,vec2(.97))))return 1.;float a=0.;for(int i=0;i<12;i++)a+=texture(uSR,vec3(c.xy+K[i]*(i%2==0?.0042:.0105),c.z-.003));return a/12.;}
float stinD(vec3 p,vec3 n){vec4 q=uMD*vec4(p+n*2.5,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;return pcf(uSD,c-vec3(0,0,.002),.004);}
// úsporná měkkost pro pohyblivé ryby
float stinM(vec3 p){vec4 q=uMB*vec4(p,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c.xy,vec2(.004)))||any(greaterThan(c.xy,vec2(.996))))return 1.;float a=0.;for(int i=0;i<5;i++)a+=texture(uSB,vec3(c.xy+K[i*2]*vec2(.0013,.00062),c.z-.00038));return a*.2;}
vec2 kuv(vec3 p,vec3 S){return (p.xz-S.xz/S.y*p.y)/74.;}
vec3 kaus(vec3 p,float lod,vec3 S,float sil){vec2 u=kuv(p,S),e=vec2(.0004,.00017);vec3 c=vec3(textureLod(uKT,u+e,lod).r,textureLod(uKT,u,lod).r,textureLod(uKT,u-e,lod).r);float d=textureLod(uKT,vec2(u.x*.83-u.y*.56,u.x*.56+u.y*.83)*1.71+.37,lod+.6).r;c=c*.55+d*.45;return max(mix(vec3(1.),pow(c,vec3(1.25))*.93,sil*(1.+.40*smoothstep(-38.,14.,p.y))*mix(.22,1.,smoothstep(-112.,-34.,p.y))),0.);}
vec3 kaust(vec3 p,float lod){return kaus(p,lod,uS,uKau);}
`;
const VS=HL+`
layout(location=0)in vec3 aP;layout(location=1)in float aO;layout(location=2)in vec4 aN;layout(location=3)in vec4 aE;
uniform mat4 uVP,uM;uniform float uMer,uSh;centroid out vec3 P,N,B,Q;centroid out float O;centroid out vec4 E;
vec3 od(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);return normalize(v);}
void main(){Q=aP*uMer;P=(uM*vec4(Q,1.)).xyz;N=normalize(mat3(uM)*od(aN.xy));B=normalize(mat3(uM)*od(aN.zw));O=aO;E=aE;P+=N*uSh;gl_Position=uVP*vec4(P,1.);}`;
// překlad jen odstartuje, na výsledek se čeká až při prvním použití: shadery se tak překládají souběžně
gl.getExtension('KHR_parallel_shader_compile');
const prog=(v,f,jm)=>{const p=gl.createProgram(),S_=[];for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);S_.push(o);gl.attachShader(p,o)}gl.linkProgram(p);
const hotovo=()=>{if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.error(jm,gl.getProgramInfoLog(p),...S_.map(o=>gl.getShaderInfoLog(o)));
 const U={};const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);let j=0;for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);U[a.name.replace('[0]','')]={l:gl.getUniformLocation(p,a.name),t:a.type,s:-1}}
 gl.useProgram(p);for(const k in U)if([gl.SAMPLER_2D,gl.SAMPLER_2D_SHADOW].includes(U[k].t)){U[k].s=j;gl.uniform1i(U[k].l,j++)}return{p,U}.U};
let U_=null;return{p,get U(){return U_||(U_=hotovo())}}};
// programy pro vzácné věci se dokončí předem, jeden za snímek, až je grafika hotová; první použití pak neškubne
const PKO=gl.getExtension('KHR_parallel_shader_compile'),PREDEM=[],predem=()=>{const p=PREDEM[0];if(p&&(!PKO||gl.getProgramParameter(p.p,PKO.COMPLETION_STATUS_KHR))){PREDEM.shift();p.U}};
let ted=null;const jed=p=>{p.U;ted=p;gl.useProgram(p.p)},un=(o)=>{for(const k in o){const u=ted.U[k];if(!u)continue;const v=o[k];if(u.s>=0){gl.activeTexture(gl.TEXTURE0+u.s);gl.bindTexture(gl.TEXTURE_2D,v)}else if(u.t==gl.FLOAT_MAT4)gl.uniformMatrix4fv(u.l,false,v);else if(u.t==gl.FLOAT_VEC4)gl.uniform4fv(u.l,v);else if(u.t==gl.FLOAT_VEC3)gl.uniform3fv(u.l,v);else if(u.t==gl.FLOAT_VEC2)gl.uniform2fv(u.l,v);else if(u.t==gl.INT)gl.uniform1i(u.l,v);else gl.uniform1f(u.l,v)}};
const tex=(w,h,i,f,t,o={})=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,o.mip?Math.floor(Math.log2(Math.max(w,h)))+1:1,i,w,h);const m=o.near?gl.NEAREST:gl.LINEAR;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,o.mip?gl.LINEAR_MIPMAP_LINEAR:m);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,m);const r=o.opak?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,r);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,r);if(o.stin){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)}if(o.an&&AN)gl.texParameterf(gl.TEXTURE_2D,AN.TEXTURE_MAX_ANISOTROPY_EXT,o.an);return x};
const fbo=(c,d)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);if(c)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,c,0);if(d)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);return f};
// společné hodnoty (světlo, voda, stíny) dostane program jednou za snímek, textury při každém přepnutí
let SNIM=0;const TX=['uSB','uSR','uSD','uKT','uHl','uPa','uDet'],sada=(p,s,o)=>{jed(p);if(p.sn!==SNIM){p.sn=SNIM;un(s)}else for(const k of TX)if(s[k]&&p.U[k]){const u=p.U[k];gl.activeTexture(gl.TEXTURE0+u.s);gl.bindTexture(gl.TEXTURE_2D,s[k])}un(o)};
const prazdne=gl.createVertexArray(),plocha=()=>{gl.bindVertexArray(prazdne);gl.drawArrays(gl.TRIANGLES,0,3)};
const VQ=`#version 300 es
out vec2 q;void main(){q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(q*2.-1.,1.,1.);}`;
const b64=u=>u; // data už rozbalila stránka (balic.mjs)
function sit(u8){const d=new DataView(u8.buffer,u8.byteOffset),n=d.getUint32(0,true),m=d.getUint32(4,true),mer=d.getFloat32(8,true),ib=d.getUint32(12,true);const va=gl.createVertexArray();gl.bindVertexArray(va);const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,u8.subarray(20,20+n*20),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.UNSIGNED_SHORT,true,20,6);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.BYTE,true,20,8);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_SHORT,true,20,12);
 const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,u8.subarray(20+n*20),gl.STATIC_DRAW);gl.bindVertexArray(null);return{va,m,b,cpu:{u8,n,m,ib},vid:d.getUint32(16,true),mer,t:ib==2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT}}
// zjednodušený tvar: vrcholy v jedné buňce se slijí do toho, který je nejblíž jejich středu. Barvu nese obraz, tvar jen určuje, kam patří
function zjednodus(s,bun){const{u8,n,m,ib}=s.cpu,k=u8.slice(20),P=new Int16Array(k.buffer,0,n*10),I=ib==2?new Uint16Array(k.buffer,n*20,m):new Uint32Array(k.buffer,n*20,m),q=s.mer/32767/bun,H=1<<20,hl=new Int32Array(H).fill(-1),dal=[],kl=[],bu=new Int32Array(n),S=[];
 for(let i=0;i<n;i++){const x=P[i*10]*q,y=P[i*10+1]*q,z=P[i*10+2]*q,K=(Math.floor(x)+2048)*16777216+(Math.floor(y)+2048)*4096+Math.floor(z)+2048,h=(Math.imul(Math.floor(x),73856093)^Math.imul(Math.floor(y),19349663)^Math.imul(Math.floor(z),83492791))&H-1;let j=hl[h];while(j>=0&&kl[j]!=K)j=dal[j];if(j<0){j=kl.length;kl.push(K);dal.push(hl[h]);hl[h]=j;S.push(0,0,0,0)}bu[i]=j;S[j*4]+=x;S[j*4+1]+=y;S[j*4+2]+=z;S[j*4+3]++}
 const r=new Int32Array(kl.length),rd=new Float32Array(kl.length).fill(1e9);for(let i=0;i<n;i++){const j=bu[i],c=S[j*4+3],d=Math.hypot(P[i*10]*q-S[j*4]/c,P[i*10+1]*q-S[j*4+1]/c,P[i*10+2]*q-S[j*4+2]/c);if(d<rd[j]){rd[j]=d;r[j]=i}}
 const V=[],I2=[],nv=new Int32Array(kl.length).fill(-1),M=s.vid||m,c=j=>{if(nv[j]<0){nv[j]=V.length/3;V.push(P[r[j]*10],P[r[j]*10+1],P[r[j]*10+2])}return nv[j]};for(let i=0;i<M;i+=3){const a=bu[I[i]],e=bu[I[i+1]],f=bu[I[i+2]];if(a!=e&&e!=f&&a!=f)I2.push(c(a),c(e),c(f))}
 const va=gl.createVertexArray();gl.bindVertexArray(va);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Int16Array(V),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,6,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(I2),gl.STATIC_DRAW);gl.bindVertexArray(null);s.cpu=null;return s.jd={va,m:I2.length,t:gl.UNSIGNED_INT,mer:s.mer}}
const kresliDil=(s,n,i,z)=>{const t=Math.floor(n/3),o=Math.floor(t*i/z)*3,k=Math.floor(t*(i+1)/z)*3;gl.bindVertexArray(s.va);gl.drawElements(gl.TRIANGLES,k-o,s.t,o*(s.t==gl.UNSIGNED_SHORT?2:4))};
const kresli=(s,n)=>{gl.bindVertexArray(s.va);gl.drawElements(gl.TRIANGLES,n||s.m,s.t,0)};
const KORAL=sit(b64(DATA.koral)),UTES=DATA.utes.map((d,i)=>({...sit(b64(d)),y1:i?56-i*38.7+3:80,y0:56-(i+1)*38.7-3})),TV=Object.fromEntries(Object.entries(DATA.tv).map(([k,v])=>[k,sit(b64(v))])),STENA=sit(b64(DATA.stena)),DALKA=sit(b64(DATA.dalka));
const obr=(id,srgb)=>{const im=document.getElementById(id),x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,srgb?gl.SRGB8_ALPHA8:gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(AN)gl.texParameterf(gl.TEXTURE_2D,AN.TEXTURE_MAX_ANISOTROPY_EXT,4);return x};
// ---------- povrchy skály: opakovatelná textura spočítaná při startu
const SUMG=`
uvec3 hh(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 r3(ivec2 i,int p,int s){i=ivec2((i.x%p+p)%p,(i.y%p+p)%p);return vec3(hh(uvec3(i,s))&0xffffffu)/16777215.;}
float gn(vec2 u,int p,int s){vec2 x=u*float(p);ivec2 i=ivec2(floor(x));vec2 f=fract(x),w=f*f*f*(f*(f*6.-15.)+10.);vec4 g;for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);float a=r3(i+o,p,s).x*6.2831853;g[k]=dot(vec2(cos(a),sin(a)),f-vec2(o));}return mix(mix(g.x,g.y,w.x),mix(g.z,g.w,w.x),w.y)*1.5;}
vec3 wo(vec2 u,int p,int s){vec2 x=u*float(p);ivec2 i=ivec2(floor(x));vec2 f=fract(x);float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 r=r3(i+ivec2(z,y),p,s);vec2 d=vec2(z,y)+r.xy-f;float q=dot(d,d);if(q<a){b=a;a=q;id=r.z;}else if(q<b)b=q;}return vec3(sqrt(a),sqrt(b),id);}
float fb(vec2 u,int p,int s,int n){float a=0.,m=.5;for(int i=0;i<n;i++){a+=gn(u,p,s+i)*m;p*=2;m*=.5;}return a;}
`;
const pDet=prog(VQ,HL+SUMG+`in vec2 q;layout(location=0)out vec4 o;uniform int uCo;
float vys(vec2 u){vec2 w=u+vec2(gn(u,6,1),gn(u,6,2))*.03;vec3 a=wo(w,14,3),b=wo(w,41,4),c=wo(w,97,5);float h=(1.-a.x)*.5*smoothstep(.0,.25,a.y-a.x);h+=(1.-b.x)*.3;h+=(1.-c.x)*.13;h+=fb(u,24,20,4)*.55;h-=smoothstep(.16,.0,wo(u,33,9).x)*.45*step(.6,wo(u,33,9).z);return h;}
void main(){if(uCo==0){float e=1./1024.;float h=vys(q),x=vys(q+vec2(e,0)),y=vys(q+vec2(0,e));vec2 n=vec2(h-x,h-y)*6.;o=vec4(n*.5+.5,clamp(h*.6+.2,0.,1.),1.);}
else{vec3 s=wo(q+vec2(gn(q,12,31),gn(q,12,32))*.02,19,33);float f=0.;for(int i=0;i<3;i++){float a=float(i)*2.1+gn(q,5,40)*2.;vec2 d=vec2(cos(a),sin(a));f=max(f,gn(vec2(q.x,q.y),150,50+i)*.5+.5);}
o=vec4(fb(q,5,60,5)*.9+.5,fb(q,40,70,3)*.9+.5,s.z*smoothstep(0.,.12,s.y-s.x),f);}}`,'detail');
const detail=co=>{const x=tex(1024,1024,gl.RGBA8,0,0,{mip:1,opak:1,an:4}),f=fbo(x);gl.viewport(0,0,1024,1024);jed(pDet);un({uCo:co});plocha();gl.bindTexture(gl.TEXTURE_2D,x);gl.generateMipmap(gl.TEXTURE_2D);return x};
gl.disable(gl.DEPTH_TEST);const T_DET=detail(0),T_BAR=detail(1);
// ---------- lom světla na hladině: síť paprsků dopadlých na dno
const KN=512,T_KAU=tex(KN,KN,gl.R16F,0,0,{mip:1,opak:1}),F_KAU=fbo(T_KAU);const KS=220,kau=(()=>{const va=gl.createVertexArray(),e=gl.createBuffer(),I=new Uint32Array(KS*KS*6);let k=0;for(let j=0;j<KS;j++)for(let i=0;i<KS;i++){const a=j*(KS+1)+i;I[k++]=a;I[k++]=a+1;I[k++]=a+KS+1;I[k++]=a+1;I[k++]=a+KS+2;I[k++]=a+KS+1}gl.bindVertexArray(va);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,I,gl.STATIC_DRAW);return{va,m:k,t:gl.UNSIGNED_INT}})();
const VLNY=[];{let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<14;i++){const a=r()*6.283,k=2.2+i*.62;const x=Math.round(Math.cos(a)*k),y=Math.round(Math.sin(a)*k),l=Math.hypot(x,y)||1;VLNY.push(x||1,y,.021/Math.pow(l,1.32),r()*6.283)}}
const pKau=prog(`#version 300 es
precision highp float;uniform float uT;uniform vec4 uV[14];out vec2 o;void main(){vec2 u=vec2(gl_VertexID%${KS+1},gl_VertexID/${KS+1})/${KS}.*1.36-.18;o=u;vec2 g=vec2(0.);for(int i=0;i<14;i++){vec4 v=uV[i];float l=length(v.xy);g+=v.xy*v.z*cos(6.2831853*dot(v.xy,u)+v.w+uT*(.55+.42*sqrt(l))*(i%2==0?1.:-1.));}gl_Position=vec4((u+g)*2.-1.,0.,1.);}`,`#version 300 es
precision highp float;in vec2 o;out vec4 c;void main(){vec2 a=dFdx(o),b=dFdy(o);c=vec4(min(abs(a.x*b.y-a.y*b.x)*${KN*KN}.,14.));}`,'kaustika');
// ---------- povrchy
const pStin=prog(`#version 300 es
layout(location=0)in vec3 aP;uniform mat4 uVP,uM;uniform float uMer;void main(){gl_Position=uVP*(uM*vec4(aP*uMer,1.));}`,`#version 300 es
void main(){}`,'stín');
// řasy podle výšky na stěně a spasená místa; .32 je běžný zdravý útes
const RASF=`uniform vec4 uRs[3],uPas[8];
float ras(vec3 p){float x=clamp((56.-p.y)/19.-.5,0.,10.99);int i=int(x);float r=mix(uRs[i>>2][i&3],uRs[(i+1)>>2][(i+1)&3],fract(x)),b=0.;for(int k=0;k<8;k++){vec4 s=uPas[k];if(s.w>.5)b=max(b,smoothstep(s.w,s.w*.45,distance(p,s.xyz)));}return r*(1.-.92*b);}
`;
const FSH=HL+RASF+`centroid in vec3 P,N,B;centroid in float O;centroid in vec4 E;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;`+VODA+STIN+`
vec3 hlin(vec3 a,vec3 n,float zr){float m=uHli*(.22+.90*smoothstep(-.15,.60,n.y+(zr-.5)*.7));return mix(a,vec3(.34,.135,.055)*(.75+.5*zr),min(m,1.)*.90);}
vec3 gE=vec3(0.);void vydej(vec3 c,vec3 s,float m){vec3 uu=ut(P.y);c=c*uu+gE;s*=uu;vec3 v=P-uOko;float d=length(v);vec3 e=exp(-uSig*d*.01);o0=vec4(max(c*e+voda(v/d)*(1.-e),0.),1.);o1=vec4(max(s*e,0.),m);}`;
const PEC=4096,T_PN=tex(PEC,PEC,gl.RGBA8,0,0,{mip:1,an:4}),T_PA=tex(PEC/2,PEC/2,gl.SRGB8_ALPHA8,0,0,{mip:1,an:4});
{const HV=`#version 300 es
precision highp float;precision highp int;
layout(location=0)in vec3 aP;layout(location=2)in vec4 aN;layout(location=3)in vec4 aE;uniform float uMer;uniform vec2 uPo;out vec3 P,N;out vec4 E;
vec3 od(vec2 e){vec3 v=vec3(e,1.-abs(e.x)-abs(e.y));if(v.z<0.)v.xy=(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.);return normalize(v);}
void main(){P=aP*uMer;N=od(aN.xy);E=aE;gl_Position=vec4(aE.xy*2.-1.+uPo,0.,1.);}`,HF=`#version 300 es
precision highp float;precision highp int;in vec3 P,N;in vec4 E;out vec4 o;uniform sampler2D uKB,uKN;uniform int uCo;
uvec3 hh(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec4 kal(vec3 p){p/=.30;vec3 i=floor(p),f=p-i;float a=9.;vec3 id=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 q=vec3(x,y,z);vec3 r=vec3(hh(uvec3(ivec3(i+q)+512))&0xffffffu)/16777215.;vec3 d=q+.12+r*.76-f;float l=dot(d,d);if(l<a){a=l;id=r;}}float d=sqrt(a);float R=.36+.16*id.x;return vec4(smoothstep(R+.10,R-.10,d)-.95*smoothstep(R*.52,R*.24,d),smoothstep(R*.55,R*.2,d),d,id.y);}
float jem(vec3 p){p/=.085;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float a=0.;for(int k=0;k<8;k++){vec3 o=vec3(k&1,k>>1&1,k>>2);float r=float(hh(uvec3(ivec3(i+o)+900)).x&0xffffu)/65535.;vec3 w=mix(1.-f,f,o);a+=r*w.x*w.y*w.z;}return a;}
float vv(vec3 p,float s){return kal(p).x*mix(.052,.030,s)+jem(p)*.010;}
void main(){vec3 n0=normalize(N);float s=smoothstep(.12,.85,clamp(E.z,0.,1.));
if(uCo==0){vec2 uv=E.xy;vec3 dp=dFdx(P),dq=dFdy(P);vec2 da=dFdx(uv),db=dFdy(uv);vec3 a=cross(dq,n0),b=cross(n0,dp),T=a*da.x+b*db.x,Bt=a*da.y+b*db.y;float im=inversesqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20));vec3 nt=texture(uKN,uv).xyz*2.-1.;nt.xy*=1.25;vec3 n=normalize(mat3(T*im,Bt*im,n0)*nt);if(!(dot(n,n)>.5))n=n0;
float e=.022,h=vv(P,s);vec3 g=vec3(vv(P+vec3(e,0,0),s)-h,vv(P+vec3(0,e,0),s)-h,vv(P+vec3(0,0,e),s)-h)/e;g-=n0*dot(g,n0);n=normalize(n-g*1.15);o=vec4(n*.5+.5,kal(P).y);return;}
vec3 t=texture(uKB,E.xy).rgb;float l=dot(t,vec3(.3,.5,.2)),cer=smoothstep(.05,.18,t.r-max(t.g,t.b)*1.6);vec4 k=kal(P);float j=jem(P);
vec3 c=mix(vec3(.21,.100,.034),vec3(.47,.265,.105),smoothstep(.03,.36,l));c=mix(c,vec3(.62,.46,.34),s*.60);c=mix(c,vec3(.36,.29,.88),smoothstep(.42,.95,s)*.85);
c*=mix(.80,1.16,smoothstep(.03,.45,l));c=mix(c,c*vec3(1.32,1.30,1.22)+.02,clamp(k.x,0.,1.)*.6);c*=1.-k.y*.55;c*=.86+j*.28;
c=mix(c,vec3(.15,.022,.04)*(.5+l*3.),cer);c=mix(c,vec3(.13,.095,.055)*(.55+l+j*.4),smoothstep(3.4,-.8,P.y+l*3.)*.8);o=vec4(sqrt(max(c,0.)),1.);o.rgb=c;}`;
const p=prog(HV,HF,'pečení');gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);const kb=obr('kb',true),kn=obr('kn',false);
for(const[t,n,c]of[[T_PN,PEC,0],[T_PA,PEC/2,1]]){const f=fbo(t);gl.viewport(0,0,n,n);jed(p);un({uKB:kb,uKN:kn,uMer:KORAL.mer,uCo:c});for(const r of[3,1.5,0])for(let k=0;k<(r?8:1);k++){gl.uniform2f(p.U.uPo.l,Math.cos(k*.7854)*r*2/n,Math.sin(k*.7854)*r*2/n);kresli(KORAL)}gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);gl.deleteFramebuffer(f)}gl.deleteTexture(kb);gl.deleteTexture(kn)}
const POLYP=`uniform float uSh,uPo,uHu,uPv;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
vec3 polyp(vec3 q,vec3 n){vec3 g=q*uHu,i=floor(g),f=g-i,b=vec3(9.);float m=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 o=vec3(x,y,z),d=o+.15+.7*h33(i+o)-f;d-=n*dot(d,n);float l=dot(d,d)+.35*abs(dot(o+.5-f,n));if(l<m){m=l;b=d;}}vec3 e=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0)));return vec3(length(b)/uPv,atan(dot(b,e),dot(b,cross(n,e))),0.);}
// uPo: jak vysoko nad povrchem slupka je, 0 kořen, 1 konce chapadel
float slupka(vec3 q,vec3 n){vec3 p=polyp(q,n);float t=uPo;if(t<.6){if(p.x>.15)discard;return .55+.3*t;}float r=mix(.24,.40,(t-.6)/.4);if(p.x>r||p.x<r-.17||cos(p.y*8.)<.25)discard;return .8+.4*t;}
`;
const pKoral=prog(VS,FSH+POLYP+`uniform sampler2D uPN,uPA;uniform mat4 uM;uniform vec3 uC1;uniform float uPat,uBle;centroid in vec3 Q;
void main(){vec3 n0=normalize(N),v=normalize(uOko-P);vec4 q=texture(uPN,E.xy);vec3 n=normalize(normalize(mat3(uM)*(q.xyz*2.-1.))+n0*.02),alb=texture(uPA,E.xy).rgb*uC1;float spi=smoothstep(.12,.85,E.z),ao=pow(clamp(O,0.,1.),1.1)*(1.-.45*q.w)*mix(1.,smoothstep(-3.5,1.5,Q.y)*.75+.25,uPat);{float g=dot(alb,vec3(.3,.5,.2)),ra=smoothstep(.40,.90,ras(P));alb=mix(alb,vec3(.66,.63,.55)*(.55+1.1*g),uBle*.58);alb=mix(alb,vec3(.085,.105,.030)*(.6+2.2*g),ra*.88*smoothstep(-1.+7.*ra,-4.+4.*ra,Q.y+q.w*3.-spi*4.));}
alb=hlin(alb,n0,q.w*.6+.3);float nl=dot(n,uS),w=.22+.30*spi;float dif=max((nl+w)/((1.+w)*(1.+w)),0.);float st=stinB(P,n0);vec3 sl=uSl*st;
vec3 c=alb*okoli(normalize(B+n*.75))*ao*(1.+.6*alb*(1.-ao)),s=alb*sl*dif;
s+=alb*alb*sl*pow(max(dot(-v,uS),0.)*.5+.5,2.)*.35*(spi+.12);
if(uSh>0.){float k=slupka(Q,n0);alb=mix(alb,vec3(.34,.36,.20),.40)*k;c=alb*okoli(normalize(n0+v*.4))*ao;s=alb*sl*.5;vydej(c,s,uPo*.35);return;}
vec3 h=normalize(v+uS);s+=sl*(pow(max(dot(n,h),0.),46.)*.13+pow(max(dot(n,h),0.),9.)*.02)*max(nl,0.);
float fr=pow(1.-max(dot(n,v),0.),3.);c+=okoli(reflect(-v,n))*fr*.16*ao;s+=alb*sl*fr*.10;
c+=vec3(.02,.075,.17)*spi*uNah.b*ao*.12;
vydej(c,s,0.);}`,'korál');
// ostatní koráli: barvy a povrch podle druhu
const pTvor=prog(VS,FSH+POLYP+`uniform sampler2D uDet;uniform vec3 uC1,uC2,uC3,uFlu;uniform float uDe,uPru,uMas,uBle;centroid in vec3 Q;
void main(){vec3 n0=normalize(N),v=normalize(uOko-P);if(dot(n0,v)<0.&&uPru>.5)n0=-n0;vec3 w=pow(abs(n0),vec3(5.));w/=w.x+w.y+w.z;float s2=1./3.1;vec4 x=texture(uDet,P.zy*s2),y=texture(uDet,P.xz*s2),z=texture(uDet,P.xy*s2);vec3 d=vec3(0.,(x.xy-.5).yx)*w.x+vec3(y.x-.5,0.,y.y-.5)*w.y+vec3(z.xy-.5,0.)*w.z;float hv=x.z*w.x+y.z*w.y+z.z*w.z;vec3 n=normalize(n0+(d-n0*dot(d,n0))*uDe*2.);
float ao=pow(clamp(O,0.,1.),1.1)*(smoothstep(-1.2,2.2,Q.y)*.75+.25)*mix(.75,1.1,hv);
vec3 alb=mix(uC1,uC2,clamp(E.x,0.,1.));alb=mix(alb,uC3,clamp(E.z,0.,1.));{float g=dot(alb,vec3(.3,.5,.2));alb=mix(alb,vec3(.68,.65,.57)*(.6+.9*g),uBle*.58);}alb*=.72+.5*hv;{float ra=smoothstep(.40,.90,ras(P));alb=mix(alb,vec3(.085,.105,.030)*(.7+hv),ra*.85*smoothstep(.5+5.*ra,-1.+2.*ra,Q.y+hv*2.));}alb=mix(alb,vec3(.12,.09,.055),smoothstep(1.4,-.6,Q.y+hv*1.2)*.7);
alb=hlin(alb,n0,hv);float nl=dot(n,uS),wr=.25;float dif=max((nl+wr)/((1.+wr)*(1.+wr)),0.);vec3 sl=uSl*stinB(P,n0);
vec3 c=alb*okoli(normalize(B+n*.75))*ao*(1.+.6*alb*(1.-ao)),s=alb*sl*dif;s+=alb*sl*pow(max(dot(-v,uS),0.)*.5+.5,3.)*(.10+.55*uPru);
vec3 h=normalize(v+uS);s+=sl*pow(max(dot(n,h),0.),38.)*.09*max(nl,0.);float fr=pow(1.-max(dot(n,v),0.),3.);c+=okoli(reflect(-v,n))*fr*.13*ao;
if(uSh>0.){float k=slupka(Q,n0);alb=mix(alb,uC3,.30)*k;c=alb*okoli(normalize(n0+v*.4))*ao;s=alb*sl*.5;vydej(c,s,uPo*.5);return;}
gE=uFlu*alb*(.35+.65*clamp(E.x+E.z,0.,1.))*ao*(ut(P.y).b*(uNah.b*.55+uSl.b*.05)+uSvi*smoothstep(-28.,-90.,P.y)*(.25+.75*smoothstep(.35,.8,hv)));
vydej(c,s,E.y*uMas);}`,'tvor');
const pSkala=prog(VS,FSH+`uniform sampler2D uDet,uBar;uniform int uKde;uniform float uDt;
void main(){vec3 n0=normalize(N),v=normalize(uOko-P);vec3 w=pow(abs(n0),vec3(5.));w/=w.x+w.y+w.z;float s1=1./17.,s2=1./4.3;
vec3 d=vec3(0.);float hv=0.,h2=0.;vec4 bb=vec4(0.);
if(uKde==0){vec4 x1=texture(uDet,P.zy*s1),y1=texture(uDet,P.xz*s1),z1=texture(uDet,P.xy*s1),x2=texture(uDet,P.zy*s2+.3),y2=texture(uDet,P.xz*s2+.3),z2=texture(uDet,P.xy*s2+.3);
vec2 a=(x1.xy-.5)*2.+(x2.xy-.5)*1.1,b=(y1.xy-.5)*2.+(y2.xy-.5)*1.1,c=(z1.xy-.5)*2.+(z2.xy-.5)*1.1;d=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;hv=x1.z*w.x+y1.z*w.y+z1.z*w.z;h2=x2.z*w.x+y2.z*w.y+z2.z*w.z;}
float h3=.5;if(uKde==0&&uDt>.5){float s3=1./1.27;vec4 x3=texture(uDet,P.zy*s3+.6),y3=texture(uDet,P.xz*s3+.6),z3=texture(uDet,P.xy*s3+.6);vec2 a=(x3.xy-.5)*.85,b=(y3.xy-.5)*.85,c=(z3.xy-.5)*.85;d+=vec3(0.,a.y,a.x)*w.x+vec3(b.x,0.,b.y)*w.y+vec3(c.x,c.y,0.)*w.z;h3=x3.z*w.x+y3.z*w.y+z3.z*w.z;}
bb=texture(uBar,P.zy/31.)*w.x+texture(uBar,P.xz/31.)*w.y+texture(uBar,P.xy/31.)*w.z;if(uKde>0){hv=bb.x;h2=bb.y;}
vec3 n=normalize(n0+(d-n0*dot(d,n0))*1.75);
float O1=clamp(O,0.,1.);float ao=pow(O1,1.25)*mix(.55,1.12,smoothstep(.18,.62,hv))*mix(.75,1.08,smoothstep(.2,.65,h2));float nah=smoothstep(-.1,.75,n0.y);
float ra=uKde==0?ras(P):.32;float m1=smoothstep(.40,.62,E.x+(bb.x-.5)*.9),m2=smoothstep(.46,.66,E.y+(bb.y-.5)*.8+(h2-.4)*.5+(ra-.32)*1.05),m3=smoothstep(.70,.80,E.z+(bb.x-.5)*.5);
vec3 rus=mix(vec3(.30,.095,.135),vec3(.50,.26,.29),smoothstep(.3,.8,bb.y+h2*.4)),tur=mix(vec3(.050,.046,.020),vec3(.15,.125,.055),bb.y),vap=mix(vec3(.20,.165,.115),vec3(.42,.37,.28),h2);
tur=mix(tur,tur*vec3(.85,1.45,.60),smoothstep(.40,.85,ra));vec3 alb=mix(vap,rus,m1);alb=mix(alb,tur,m2*mix(.55,.95,nah));alb=mix(alb,mix(vec3(.13,.03,.055),vec3(.23,.07,.11),bb.y),m3*(1.-nah)*.9);
float hou=smoothstep(.80,.86,E.w+(bb.y-.5)*.12)*smoothstep(.35,.1,nah)*step(.55,E.z);alb=mix(alb,vec3(.50,.13,.022)*(.6+h2*.8),hou);
alb*=mix(.7,1.2,bb.z*.6+hv*.4);alb=mix(alb,alb*vec3(.52,.55,.6),smoothstep(.55,.15,hv)*.6);
alb*=mix(.72,1.20,smoothstep(.22,.66,h3));ao*=mix(.80,1.05,smoothstep(.15,.5,h3));
if(uKde==0){float pi=smoothstep(.42,.80,n0.y)*smoothstep(.60,.34,hv+(bb.x-.5)*.55+(O1-.6)*.25)*(1.-.75*smoothstep(.45,.8,ra));vec3 pis=mix(vec3(.44,.37,.27),vec3(.74,.66,.52),h3)*(.85+.3*step(.62,fract(h3*13.7)));alb=mix(alb,pis,pi*.85);n=normalize(mix(n,n0,pi*.6));}
if(uKde==0)alb=hlin(alb,n0,h2);float nl=max(dot(n,uS),0.)*smoothstep(-.12,.18,dot(n0,uS));float st=uKde==0?stinB(P,n0):stinD(P,n0);vec3 sl=uSl*st;
vec3 c=alb*okoli(normalize(B+n*.8))*ao*(1.+.5*alb*(1.-ao)),s=alb*sl*nl;
float ft=pow(1.-max(dot(n,v),0.),3.);c+=tur*okoli(n)*ao*1.6*ft*m2;s+=tur*sl*.35*ft*m2; // chloupky řas chytají světlo na hraně
s+=sl*pow(max(dot(n,normalize(v+uS)),0.),22.)*.035*nl;
vydej(c,s,0.);}`,'skála');
const RASY=(()=>{const F0=new Float32Array(b64(DATA.trsy).buffer),PA=Array.from({length:10},()=>[]);for(let i=0;i<F0.length;i+=12)PA[Math.max(0,Math.min(9,Math.floor((56-F0[i+1])/19)))].push(...F0.subarray(i,i+12));return PA.map((p,k)=>({...udel(new Float32Array(p)),y1:56-k*19+4,y0:56-(k+1)*19-4}));function udel(f){const n=f.length/12;const va=gl.createVertexArray();gl.bindVertexArray(va);const S=22,G=4,v=[],I=[];let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647;
for(let i=0;i<S;i++){const a=r()*6.283,k=.15+r()*.85,l=.55+r()*.6,b=v.length/4;for(let j=0;j<=G;j++)for(const w of[-1,1])v.push(a,k,j/G*l,w);for(let j=0;j<G;j++){const q=b+j*2;I.push(q,q+1,q+2,q+1,q+3,q+2)}}
const o=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,o);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,f,gl.STATIC_DRAW);for(let k=0;k<3;k++){gl.enableVertexAttribArray(1+k);gl.vertexAttribPointer(1+k,4,gl.FLOAT,false,48,k*16);gl.vertexAttribDivisor(1+k,1)}
const e=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,e);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);return{va,m:I.length,n}}})();
const pRasy=prog(HL+`layout(location=0)in vec4 a;layout(location=1)in vec4 i1;layout(location=2)in vec4 i2;layout(location=3)in vec4 i3;uniform mat4 uVP;uniform float uTl;`+RASF+`centroid out vec3 P,N;centroid out vec4 E;centroid out float O;
void main(){vec3 n=normalize(i2.xyz+vec3(0,.35,0));vec3 t=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0))),b=cross(n,t);float f=a.x+i3.x,h=a.z,s=i2.w*(.30+1.70*pow(ras(i1.xyz),.78));vec3 r=t*cos(f)+b*sin(f),q0=normalize(cross(r,n));vec3 p=n*h*(1.-.35*h*a.y)+r*(a.y*(.20+h*h*1.05))+q0*(sin(h*3.+f*5.)*.07*h);
float vl=sin(i1.x*.09+i1.y*.05)*.3+sin(i1.z*.11+f)*.35;p+=vec3(.9,.1,.35)*vl*h*h*.22;vec3 q=normalize(cross(r,n));float w=uTl*(1.-h*.72)*.021*(.7+i3.y*.7)*clamp(distance(i1.xyz,uOko)/78.,.8,2.);P=i1.xyz-n*.06+(p*1.05+q*a.w*w)*s;N=normalize(n*.75+r*.55+q*a.w*.35);O=i1.w;E=vec4(h,i3.y,i3.z,i3.w);gl_Position=uVP*vec4(P,1.);}`,FSH.replace('centroid in vec3 P,N,B','centroid in vec3 P,N')+`
void main(){vec3 n=normalize(N),v=normalize(uOko-P);float h=clamp(E.x,0.,1.2);vec3 c0=mix(vec3(.075,.070,.026),vec3(.13,.052,.045),smoothstep(.55,.75,E.y)*(1.-.7*smoothstep(.45,.85,ras(P)))),alb=mix(c0*.55,c0*2.1+vec3(.03,.03,.012),h*h);alb=mix(alb,vec3(.26,.12,.055),uHli*.55);float ao=O*mix(.35,1.,h);float st=stinB(P,vec3(0,1,0)*.6);vec3 sl=uSl*st;
float nl=max(dot(n,uS)*.6+.4,0.);vec3 c=alb*okoli(n)*ao*1.15,s=alb*sl*(nl*.70+pow(max(dot(-v,uS),0.),3.)*.8);vydej(c,s,h);}`,'řasy');
const pPoz=prog(VQ,HL+VODA+`in vec2 q;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform mat4 uIVP;void main(){vec4 a=uIVP*vec4(q*2.-1.,1.,1.);o0=vec4(voda(normalize(a.xyz/a.w-uOko)),1.);o1=vec4(0.);}`,'voda');
// ---------- paprsky v objemu, ostrost, film
const pPap=prog(VQ,HL+STIN+VODA+`in vec2 q;out vec4 o;uniform mat4 uIVP;uniform vec2 uWz;uniform sampler2D uHl;
void main(){vec2 u=(q-.5)*uWz+.5;vec4 a=uIVP*vec4(u*2.-1.,textureLod(uHl,u,0.).r*2.-1.,1.);vec3 v=a.xyz/a.w-uOko;float L=min(length(v),620.);v=normalize(v);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));vec3 s=vec3(0.);const int N=14;float l0=18.;
for(int i=0;i<N;i++){float f=(float(i)+j)/float(N);float t=l0+(L-l0)*f*f,dt=(L-l0)*(2.*f)/float(N);if(L<=l0)break;vec3 x=uOko+v*t;vec4 b=uMB*vec4(x,1.);vec3 c=b.xyz*.5+.5;float st=1.;if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st=texture(uSB,c);vec4 r=uMR*vec4(x,1.);c=r.xyz*.5+.5;if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99))))st*=texture(uSR,c);
float k=textureLod(uKT,kuv(x,uS)*.46,2.4).r;k=pow(k,1.9);s+=exp(-uSig*t*.01)*(k-.55)*st*dt*ut(x.y);}
float m=max(dot(v,uS),0.);o=vec4(max(s,-.5*vec3(L))*.00042*(.25+1.6*m*m)*uZK*uSl*vec3(.30,.8,1.),min(L,190.));}`,'paprsky');
const pRoH=prog(VQ,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec2 uD;void main(){vec4 s=texture(uX,q);vec3 a=s.rgb*.2;float w=.2;for(int i=1;i<5;i++)for(int j=-1;j<2;j+=2){vec4 x=texture(uX,q+uD*float(i*j));float k=exp(-float(i*i)*.11)*.2*exp(-abs(x.a-s.a)/s.a*14.);a+=x.rgb*k;w+=k;}o=vec4(a/w,s.a);}`,'rozmaz s hloubkou');
const pRoz=prog(VQ,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uX;uniform vec2 uD;void main(){vec4 s=texture(uX,q)*.227;s+=(texture(uX,q+uD*1.385)+texture(uX,q-uD*1.385))*.316;s+=(texture(uX,q+uD*3.23)+texture(uX,q-uD*3.23))*.0703;o=s;}`,'rozmaz');
const HLB=`uniform sampler2D uHl;uniform vec2 uNF;uniform float uOs,uBl;float hl(vec2 u){float z=texture(uHl,u).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}float coc(float d){float c=(d-uOs)/d;return clamp(c<0.?max(-c-.14,0.)*2.2:max(c-.16,0.)*1.25,0.,1.)*uBl;}`;
const pMen=prog(VQ,`#version 300 es
precision highp float;in vec2 q;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uX,uY;`+HLB+`void main(){o0=vec4(min(texture(uX,q).rgb,vec3(24.)),coc(hl(q)));o1=min(texture(uY,q),vec4(40.));}`,'půlka');
const pBok=prog(VQ,`#version 300 es
precision highp float;in vec2 q;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uX,uY;uniform vec2 uPx;uniform float uRad;void main(){vec4 s=texture(uX,q);float R=uRad,w=.02;vec3 a=s.rgb*w,b=texture(uY,q).rgb*w;for(int i=0;i<40;i++){float f=float(i)+.5,r=sqrt(f/40.),t=f*2.3999632;vec2 u=q+vec2(cos(t),sin(t))*r*R*uPx;vec4 x=texture(uX,u);float k=smoothstep(max(r-.12,.0),r+.06,x.a)+.0002;a+=x.rgb*k;b+=texture(uY,u).rgb*k;w+=k;}o0=vec4(a/w,1.);o1=vec4(b/w,1.);}`,'neostrost');
const pSla=prog(VQ,`#version 300 es
precision highp float;in vec2 q;layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;uniform sampler2D uX,uY,uBa,uBb,uZa;`+HLB+`void main(){float c=coc(hl(q)),k=smoothstep(.02,.30,c);vec3 a=mix(texture(uX,q).rgb,texture(uBa,q).rgb,k),b=mix(texture(uY,q).rgb,texture(uBb,q).rgb,k);o0=vec4(a*.945+.055*texture(uZa,q).rgb,1.);o1=vec4(b*.945,c);}`,'sloučení');
const pMas=prog(VQ,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uY;uniform vec2 uD;void main(){float a=0.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++)a+=texture(uY,q+vec2(x,y)*uD).a;o=vec4(a/25.*1.6);}`,'maska řas');
const FILM=`uniform float uExp,uSat,uVin;uniform vec3 uWB;
vec3 agx(vec3 v){const mat3 A=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104);const mat3 I=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116);
v=A*max(v,1e-8);v=clamp((log2(v)+12.47393)/16.5,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;v=pow(max(v,0.),vec3(1.28));float l=dot(v,vec3(.2126,.7152,.0722));v=l+(v-l)*uSat;return clamp(I*v,0.,1.);}
vec3 film(vec3 c,vec2 q){vec2 p=q-.5;c*=mix(1.,smoothstep(.95,.25,length(p*vec2(1.,.92))),uVin);return agx(max(c,0.)*uExp*uWB);}
`;
// konečný obraz: hotový útes oživí tančící světlo, stín ryby, proud a paprsky
const HLADINA=`uniform float uDes,uVit;const float HY=74.;
vec2 vlna(vec2 p,float d){float t=uT,a=.13+.17*uVit;vec2 g=vec2(0.);float f=.075,m=1.;for(int i=0;i<6;i++){float w=float(i)*2.4+.5;vec2 k=vec2(cos(w),sin(w))*f;g+=k/f*cos(dot(p,k)+t*sqrt(f)*3.4+float(i)*1.7+sin(dot(p,k.yx)*.7+t*.3)*1.2)*m*exp(-f*d*.0045);f*=1.72;m*=.80;}g*=a;
if(uDes>.01){for(int v=0;v<2;v++){vec2 q=p/(v==0?7.:4.6)+float(v)*3.7,c=floor(q),e=fract(q)-.5;float r=fract(sin(dot(c,vec2(127.1,311.7))+float(v)*9.)*43758.5),k=t*1.15+r*7.,fz=fract(k);float jd=step(fract(r*17.3+floor(k)*.618),uDes*.85);vec2 o=(vec2(fract(r*91.7+floor(k)*.37),fract(r*57.3+floor(k)*.71))-.5)*.3;e-=o;float l=length(e),R=fz*.36;g+=e/(l+.01)*sin((l-R)*46.)*exp(-pow((l-R)*13.,2.))*(1.-fz)*jd*1.1*exp(-d*.006);}}return g;}
vec3 hladina(vec3 d,float t){vec3 s=uOko+d*t;vec2 g=vlna(s.xz,t);vec3 n=normalize(vec3(-g.x,1.,-g.y));float c=dot(d,n);float k=1.-1.777*(1.-c*c);vec3 od=reflect(d,-n);od.y=min(od.y,-.02);
float le=dot(g,normalize(uS.xz+.001));vec3 zr=voda(normalize(od))*.9+uHor*.55+uNah*(.10+.34*smoothstep(-.12,.38,le))+uSl*.016*smoothstep(.10,.5,le);float sv=smoothstep(-.42,.25,k);vec3 lo=normalize(d*1.333+n*(sqrt(max(k,0.))-1.333*c));vec3 ne=uNah*1.15+uZar*.6+uSl*(.05+2.2*pow(max(dot(normalize(lo+n*.4),uS),0.),24.));
vec3 r=mix(zr,ne,sv)+uSl*.035*pow(max(dot(normalize(vec3(g.x,.55,g.y)),uS),0.),5.);return mlha(r,s);}
`;
const fin=dve=>prog(VQ,(dve?HL.replace('#version 300 es','#version 300 es\n#define DVE'):HL)+VODA+STIN+HLADINA+FILM+`in vec2 q;out vec4 o;uniform sampler2D uZ0,uZ1,uHl,uMk,uPa;uniform mat4 uIVP,uVPn;uniform vec3 uA;uniform float uKA,uSi,uMr;uniform vec2 uWz;
#ifdef DVE
uniform sampler2D uW0,uW1,uHa,uHb,uGa,uDet;uniform mat4 uVPa,uVPb;uniform vec3 uB;uniform float uKB,uPr;
float li(float z){return 35200./(2208.-(z*2.-1.)*2192.);}
vec3 kam(mat4 m,sampler2D h,vec3 p){vec4 k=m*vec4(p,1.);vec2 a=k.xy/k.w*.5+.5;float r=pow(max(1.,k.w/70.),1.6),e=(k.w-li(textureLod(h,a,0.).r))/r;vec2 g=smoothstep(vec2(0.),vec2(.012),min(a,1.-a));return vec3(a,k.w<1.?0.:g.x*g.y*(1.-smoothstep(2.6,4.6,e))*mix(1.,.12,smoothstep(3.,9.,-e)));}
#endif
void main(){vec2 u=(q-.5)*uWz+.5,du=vec2(0.);
#ifndef DVE
float mk=texture(uMk,u).r;if(mk>.004){float as=float(textureSize(uPa,0).x)/float(textureSize(uPa,0).y);vec2 w=(q-.5)*vec2(as,1.)*40.+uOko.xy;vec3 pr=proud(vec3(w,0.),.7);u-=vec2(.0062/as*pr.x,.0045*pr.y)*uSi*mk;}
#endif
float z=textureLod(uHl,u,0.).r;vec4 h=uIVP*vec4(u*2.-1.,z*2.-1.,1.);vec3 p=h.xyz/h.w;float d=length(p-uOko);float st=1.,lo=max(1.1,log2(d*.018)),sl=smoothstep(520.,140.,d);vec4 s;vec3 c;
#ifdef DVE
if(z>.99999){c=voda((p-uOko)/d);s=vec4(0.);}else{vec3 a=kam(uVPa,uHa,p),e=kam(uVPb,uHb,p);float mk=texture(uMk,e.xy).r;if(mk>.004){float as=float(textureSize(uPa,0).x)/float(textureSize(uPa,0).y);vec2 w=(q-.5)*vec2(as,1.)*40.+uOko.xy;vec3 pr=proud(vec3(w,0.),.7);du=vec2(.0062/as*pr.x,.0045*pr.y)*uSi*mk;}
float wa=a.z*(1.-uPr)+a.z*.004,wb=e.z*uPr+e.z*.004,w=wa+wb,f=smoothstep(.0008,.004,w);wa/=max(w,1e-6);wb/=max(w,1e-6);
s=(texture(uZ1,a.xy-du)*wa+texture(uW1,e.xy-du)*wb)*f;vec2 em=clamp(e.xy,.03,.97);float ven=smoothstep(.0,.06,length(em-e.xy)),dt=texture(uDet,(p.xy+p.zz*.6)*.035).g*.65+texture(uDet,(p.yx-p.zz*.4)*.11).g*.35;c=f>.999?vec3(0.):mix(mlha(vec3(.085,.075,.07)*(uNah*.42+uHor*1.6+uSl*.012)*(.3+1.4*dt)*ut(p.y),p),texture(uGa,em).rgb*(.35+1.3*dt),.10+.80*ven);if(f<.999){vec4 g=vec4(0.);float asp=float(textureSize(uZ0,0).y)/float(textureSize(uZ0,0).x),j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),dp=length(p-uOko),tl_=2.5*pow(max(1.,dp/70.),1.6);for(int i=0;i<10;i++){float n=(float(i)+j)/10.,an=float(i)*2.39996+j*1.3;vec2 v=vec2(cos(an)*asp,sin(an))*(.006+.13*n*n);for(int k=0;k<2;k++){vec2 x=(k==0?e.xy:a.xy)+v;if(any(lessThan(x,vec2(.01)))||any(greaterThan(x,vec2(.99))))continue;float D=li(k==0?textureLod(uHb,x,0.).r:textureLod(uHa,x,0.).r);float w1=(1.-smoothstep(tl_,tl_*3.,abs(D-dp)))/(.02+n);if(w1>.01){vec3 y=k==0?textureLod(uW0,x,0.).rgb+textureLod(uW1,x,0.).rgb*.45:textureLod(uZ0,x,0.).rgb+textureLod(uZ1,x,0.).rgb*.45;g+=vec4(y,1.)*w1;}}}c=mix(c,g.rgb/max(g.a,1e-4),smoothstep(.3,2.,g.a));}
c=mix(c,texture(uZ0,a.xy-du).rgb*wa+texture(uW0,e.xy-du).rgb*wb,f);}
#else
s=texture(uZ1,u);c=texture(uZ0,u).rgb;
#endif
if(s.r+s.g+s.b>.0008){st=mix(1.,stinR(p),.88)*uMr;c+=s.rgb*kaus(p,lo+s.a*4.2,uA,uKA*sl*(1.-smoothstep(.06,.32,s.a)))*st;}
{vec3 e=(p-uOko)/d;if(e.y>.012){float t=(HY-uOko.y)/e.y;if(t<d&&t<560.)c=mix(c,hladina(e,t),smoothstep(.012,.06,e.y)*smoothstep(0.,130.,d-t)*smoothstep(560.,200.,t));}}
{float t=min(d,190.);vec2 r=vec2(textureSize(uPa,0)),g=q*r-.5,i=floor(g),f=g-i;vec3 a=vec3(0.);float w=1e-5;for(int k=0;k<4;k++){vec2 y=vec2(k&1,k>>1);vec4 x=texelFetch(uPa,clamp(ivec2(i+y),ivec2(0),ivec2(r)-1),0);vec2 b=mix(1.-f,f,y);float v=b.x*b.y*(1e-3+exp(-abs(x.a-t)/t*16.));a+=x.rgb*v;w+=v;}c+=a/w;}
c=film(c*mix(.88,1.,uMr),q);float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;o=vec4(c+n/255.,1.);}`,'konec');
const pFin=fin(false),pFin2=fin(true);
const pVrs=prog(VQ,`#version 300 es
precision highp float;uniform sampler2D uX;uniform vec2 uPosun;out vec4 o;void main(){o=texelFetch(uX,ivec2(gl_FragCoord.xy-uPosun),0);}`,'vrstva ryby');
// ---------- podoby světla
const STAVY=[
 {noc:0,jm:'poledne',S:norm([-.44,.78,.50]),uSl:[9.6,8.5,6.6],uNah:[.20,.88,1.52],uHor:[.012,.135,.40],uDol:[.003,.019,.066],uZar:[.22,.75,.95],uSig:[.62,.17,.105],uKau:.80,uZK:1,uExp:.60,uSat:1.32,uWB:[1.16,1,.96]},
 {noc:0,jm:'zataženo',S:norm([-.22,.93,.30]),uSl:[2.1,2.0,1.9],uNah:[.70,1.15,1.50],uHor:[.040,.165,.29],uDol:[.006,.026,.055],uZar:[.05,.12,.16],uSig:[.62,.24,.18],uKau:.10,uZK:.10,uExp:1.02,uSat:1.22,uWB:[1.24,1,.98]},
 {noc:0,jm:'západ',S:norm([-.80,.40,.26]),uSl:[13.,6.2,2.2],uNah:[.62,.62,.95],uHor:[.20,.27,.50],uDol:[.012,.022,.075],uZar:[3.2,1.35,.42],uSig:[.46,.24,.17],uKau:.75,uZK:1.35,uExp:.66,uSat:1.32,uWB:[1.06,1,1.0]},
 {noc:1,jm:'měsíc',S:norm([-.30,.90,-.18]),uSl:[.52,.78,1.15],uNah:[.045,.12,.26],uHor:[.005,.022,.066],uDol:[.0010,.0045,.016],uZar:[.05,.13,.26],uSig:[.55,.19,.12],uKau:.8,uZK:1.7,uExp:1.9,uSat:1.05,uWB:[1,1,1]},
 {noc:1,jm:'nov',S:norm([-.20,.92,.30]),uSl:[.05,.09,.14],uNah:[.020,.062,.135],uHor:[.0022,.0115,.036],uDol:[.0006,.0024,.0085],uZar:[.004,.012,.03],uSig:[.55,.19,.12],uKau:.3,uZK:.6,uExp:2.5,uSat:1.0,uWB:[1,1,1]}];
let L={...STAVY[cis('stav',0)]},Lz=L,Ld=STAVY[cis('stav',0)],Lt=1,idx=cis('stav',0);
// ---------- plátna
const SB=1536,SBH=3584,SD=1024,mapa=(a,b)=>{const t=tex(a,b,gl.DEPTH_COMPONENT24,0,0,{stin:1});return{t,f:fbo(null,t)}};let SM=mapa(SB,SBH),SM2=mapa(SB,SBH),SV=mapa(SD,SD),SV2=mapa(SD,SD);const SR=1024,T_SR=tex(SR,SR,gl.DEPTH_COMPONENT24,0,0,{stin:1}),F_SR=fbo(null,T_SR);
for(const f of[SM.f,SM2.f,SV.f,SV2.f,F_SR]){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
let W=0,Hh=0,R={},RY={};const T_NIC=tex(1,1,gl.RGBA8);const zrus=o=>{for(const k in o){const x=o[k];if(x===T_NIC)continue;x instanceof WebGLTexture?gl.deleteTexture(x):x instanceof WebGLFramebuffer?gl.deleteFramebuffer(x):x instanceof WebGLRenderbuffer?gl.deleteRenderbuffer(x):x&&x.z0&&zrus(x)}};
const ok=n=>{if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!=gl.FRAMEBUFFER_COMPLETE)console.error('plátno',n)};
const fbo2=(a,b,d)=>{const f=fbo(a,d);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,b,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);ok('dvojité');return f};
const msaa=(w,h,F,N=4)=>{const f=gl.createFramebuffer(),r=[];F.forEach((i,k)=>{const x=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,x);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,N,i,w,h);r.push(x);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,i==gl.DEPTH_COMPONENT24?gl.DEPTH_ATTACHMENT:gl.COLOR_ATTACHMENT0+k,gl.RENDERBUFFER,x)});if(F.length>2)gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);ok('msaa');return{f,r}};
// jedna uložená podoba útesu: s0/s1/d ostré, z0/z1 po neostrosti
const pamet=(w,h,sp)=>{const m={w,h};m.s0=sp.s0;m.s1=sp.s1;m.d=tex(w,h,gl.DEPTH_COMPONENT24,0,0,{near:1});m.fs=fbo2(m.s0,m.s1,m.d);m.z0=tex(w,h,gl.R11F_G11F_B10F);m.z1=tex(w,h,gl.RGBA16F);m.fz=fbo2(m.z0,m.z1);const a=w>>1,b=h>>1;m.a=a;m.b=b;m.c=w>>3;m.e=h>>3;for(const k of['h1','h2']){if(!sp[k+'a']){sp[k+'a']=tex(a,b,gl.RGBA16F);sp[k+'b']=tex(a,b,gl.RGBA16F);sp['f'+k]=fbo2(sp[k+'a'],sp[k+'b'])}for(const j of[k+'a',k+'b','f'+k])m[j]=sp[j]}if(!sp.g2){sp.g2=tex(m.c,m.e,gl.RGBA16F);sp.fg2=fbo(sp.g2)}m.g2=sp.g2;m.fg2=sp.fg2;m.g1=tex(m.c,m.e,gl.RGBA16F);m.fg1=fbo(m.g1);m.w8=0;m.hot=false;m.mk=tex(w>>2,h>>2,gl.R8);m.fm=fbo(m.mk);m.v0=m.z0;m.v1=m.z1;return m};
const NAS0={paprsky:1,odlesky:1,ostrost:1,castice:1,ryby:1,zvuk:0,fps:'0',mer:'0',scena:''},NAS={...NAS0};let MERPEV=0,MERIT=cis('mer',.8);let OBRAZY=[],ZOBR=null;const PRESAH=[.90,.80]; // obraz útesu je o kus větší než okno, hlavně nahoře a dole
function platna(){const w=cv.width,h=cv.height;if(w==W&&h==Hh)return false;W=w;Hh=h;zrus(R);OBRAZY.forEach(zrus);if(R.ms){gl.deleteFramebuffer(R.ms.f);R.ms.r.forEach(x=>gl.deleteRenderbuffer(x))}if(R.mr){gl.deleteFramebuffer(R.mr.f);R.mr.r.forEach(x=>gl.deleteRenderbuffer(x))}R={};
 const bw=Math.ceil(w/PRESAH[0]/2)*2,bh=Math.ceil(h/PRESAH[1]/2)*2,tw=R.tw=bw/2,th=R.th=bh/2;R.ms=msaa(tw,th,[gl.R11F_G11F_B10F,gl.RGBA16F,gl.DEPTH_COMPONENT24]);R.v0=tex(tw,th,gl.R11F_G11F_B10F);R.v1=tex(tw,th,gl.RGBA16F);R.vd=tex(tw,th,gl.DEPTH_COMPONENT24,0,0,{near:1});R.vf=fbo2(R.v0,R.v1,R.vd);const sp={s0:tex(bw,bh,gl.R11F_G11F_B10F),s1:tex(bw,bh,gl.RGBA16F)};OBRAZY=[0,1,2,3].map(()=>pamet(bw,bh,sp));R.pd=tex(w,h,gl.DEPTH_COMPONENT24,0,0,{near:1});R.pf=fbo(null,R.pd);gl.bindFramebuffer(gl.FRAMEBUFFER,R.pf);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
 R.qw=Math.round(w/5);R.qh=Math.round(h/5);for(const k of['p1','p2']){R[k]=tex(R.qw,R.qh,gl.RGBA16F);R['f'+k]=fbo(R[k])}
 R.rw=Math.min(w,1700);R.rh=Math.min(h,1700);R.mr=msaa(R.rw,R.rh,[gl.RGBA8,gl.DEPTH_COMPONENT24],cis('hrany',devicePixelRatio>=2?2:4));R.rt=tex(R.rw,R.rh,gl.RGBA8);R.fr=fbo(R.rt);return true}
// ---------- kamera: hýbe s ní jen dotyk
const kam={x:0,y:0,cx:0,cy:0};{const k=(H.get('kam')||'0,0').split(',').map(Number);kam.x=kam.cx=k[0];kam.y=kam.cy=k[1]}
const NEAR=8,FAR=2200;const NAHORE=36,DOLE=-119;let VP,IVP,OKO,PRES=[1,1],TGY=.255,TGX=.38;function kamera(px=kam.x,py=kam.y){const a=cv.width/cv.height,f=a>1.25?.50:2*Math.atan(Math.tan(.25)*1.25/a);TGY=Math.tan(f/2);TGX=TGY*a;OKO=[-4+px*17,5.5+py,79];const T=[-5.5+px*2.5,3.0+py,0];const v=pohled(OKO,T),p=persp(f,a,NEAR,FAR);if(H.has('lupa')){const[x,y,k]=H.get('lupa').split(',').map(Number);for(const c of[0,4,8,12]){p[c]=(p[c]+x*(c==8?1:0))*k;p[c+1]=(p[c+1]+y*(c==8?1:0))*k}}for(const c of[0,4,8,12]){p[c]*=PRES[0];p[c+1]*=PRES[1]}VP=mul(p,v);IVP=inv(VP)}
// co se vejde do právě kresleného výřezu (VYR v rozsahu -1..1), podle skutečného úhlu záběru
let VYR=[-1,1,-1,1];const videt=(y0,y1,z=0,dz=14,x0=-1e9,x1=1e9)=>{let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const q of[79-z-dz,79-z+dz]){const v=Math.max(9,q),y=OKO[1]-2.5*v/79,h=TGY/PRES[1]*v,x=OKO[0]+(-5.5+(OKO[0]+4)/17*2.5-OKO[0])*v/79,w=TGX/PRES[0]*v;a=Math.min(a,y+VYR[2]*h);b=Math.max(b,y+VYR[3]*h);c=Math.min(c,x+VYR[0]*w);d=Math.max(d,x+VYR[1]*w)}return y1>a-2&&y0<b+2&&x1>c-2&&x0<d+2}; // patro v záběru
function inv(m){const r=new Float32Array(16),a=[...m];const I=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];for(let i=0;i<4;i++){let p=i;for(let j=i+1;j<4;j++)if(Math.abs(a[j+i*4])>Math.abs(a[p+i*4]))p=j;for(let k=0;k<4;k++){[a[i+k*4],a[p+k*4]]=[a[p+k*4],a[i+k*4]];[I[i+k*4],I[p+k*4]]=[I[p+k*4],I[i+k*4]]}const d=a[i+i*4];for(let k=0;k<4;k++){a[i+k*4]/=d;I[i+k*4]/=d}for(let j=0;j<4;j++)if(j!=i){const f=a[j+i*4];for(let k=0;k<4;k++){a[j+k*4]-=f*a[i+k*4];I[j+k*4]-=f*I[i+k*4]}}}r.set(I);return r}
let MB=new Float32Array(16),MD=new Float32Array(16),MR=new Float32Array(16),stinK='',stinD_='';
// ---------- koráli: hlavní sken a místa, která časem zarostou
const JED=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const BARVY={vetev:[[[.42,.27,.09],[.55,.38,.14],[.72,.72,.95]],[[.18,.28,.08],[.30,.42,.12],[.80,.85,.45]],[[.38,.17,.24],[.52,.26,.34],[.95,.72,.82]]],mozek:[[[.075,.11,.045],[.34,.36,.12],[.3,.3,.1]],[[.10,.045,.055],[.42,.20,.14],[.3,.2,.1]],[[.04,.13,.12],[.34,.30,.16],[.2,.2,.1]]],talir:[[[.34,.10,.075],[.46,.17,.10],[.85,.62,.48]],[[.14,.18,.07],[.25,.32,.11],[.75,.80,.52]],[[.18,.10,.30],[.30,.18,.44],[.80,.70,.95]]],houba:[[[.55,.30,.03],[.72,.44,.05],[.80,.56,.12]],[[.30,.06,.16],[.46,.11,.25],[.56,.2,.36]]],klobouk:[[[.10,.065,.03],[.40,.27,.12],[.70,.60,.38]],[[.07,.09,.045],[.24,.32,.13],[.58,.70,.42]],[[.10,.05,.07],[.36,.20,.28],[.72,.52,.62]]],vejir:[[[.48,.035,.03],[.62,.07,.05],[.72,.16,.10]],[[.60,.20,.02],[.74,.32,.05],[.80,.42,.12]],[[.34,.05,.26],[.50,.10,.38],[.62,.2,.5]]],sasanka:[[[.30,.20,.10],[.46,.32,.17],[.62,.30,.52]]]};
const FLUO={vetev:[.12,.75,.30],mozek:[.10,1.1,.32],talir:[1.0,.28,.10],houba:[.25,.10,.02],klobouk:[.2,.6,.25],vejir:[.55,.08,.03],sasanka:[.25,.75,.35]},DETA={vetev:.9,mozek:.7,talir:.8,houba:1.2,klobouk:.3,vejir:.4,sasanka:.15};
const smooth01=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};let DNU=cis('dni',60);
const KOR=[{jm:'koral',p:[0,0,0],u:[0,1,0],k:1,f:0,b:.2,r:11,den:-6,hl:true},...DATA.mista.map((m,i)=>({jm:m[0],p:m.slice(1,4),u:m.slice(4,7),k:m[7],f:m[8],b:m[9],r:m[10],den:Math.round(i<39?1+i*1.12:44+(i-38)*6)}))];KOR.forEach((c,i)=>{c.i=i;c.b0=c.b;c.d0=c.den});
// po dvoustém dni se korály pomalu střídají: každých devět dní se jeden ulomí a na jeho místě začne růst nový, v jiné barvě
const OBM=9,obmena=c=>{c.den=c.d0;c.b=c.b0;if(DNU<200||c.hl||c.jm=='sasanka'||c.novy)return;const n=KOR.filter(q=>!q.novy).length-2,k=Math.floor((DNU-200)/OBM)-(c.i*29%n);if(k<0)return;const m=Math.floor(k/n);c.den=200+(c.i*29%n+m*n)*OBM;c.b=(c.b0+.37*(m+1))%1};
function rust(){for(const c of KOR){obmena(c);const v=DNU-c.den;c.v=v<0?0:c.hl?.70+.30*smooth01(DNU/24):.34+.66*(1-Math.exp(-v/7));if(c.v)c.v*=1+.26*(1-Math.exp(-Math.max(0,v-25)/130));const k=c.k*c.v,y=c.u,q=Math.abs(y[1])<.95?norm(cross([0,1,0],y)):[1,0,0],z=cross(q,y);let C=Math.cos(c.f),S_=Math.sin(c.f);if(c.jm=='vejir'){const a=(c.b-.5)*.9;C=Math.cos(a);S_=Math.sin(a);const g=[0,0,1],e=norm(cross(y,g)),h=cross(e,y);const X=[0,1,2].map(i=>e[i]*C+h[i]*S_),Z=cross(X,y);c.M=new Float32Array([...X.map(v=>v*k),0,...y.map(v=>v*k),0,...Z.map(v=>v*k),0,...c.p.map((v,i)=>v-y[i]*.7*k),1]);continue}
 const X=[0,1,2].map(i=>q[i]*C+z[i]*S_),Z=cross(X,y),d=c.hl?0:c.jm=='koral'?-1.9:.6;c.M=c.hl?new Float32Array([k,0,0,0,0,k,0,0,0,0,k,0,0,-2.2*(1-k),0,1]):new Float32Array([...X.map(v=>v*k),0,...y.map(v=>v*k),0,...Z.map(v=>v*k),0,...c.p.map((v,i)=>v-y[i]*d*k),1])}}
rust();const BK=[[1,1,1],[.72,1.15,.75],[1.15,.78,1.05],[1.1,.95,.7]];
const POLY={mozek:[1.25,.44],talir:[1.35,.34],vetev:[1.75,.24],vejir:[2.0,.22]};
const CELE={k:null,u:null,nc:false};const bled=c=>{const i=Math.max(0,Math.min(11,Math.floor((56-c.p[1])/19))),x=(.80-EKV.k+(c.b-.5)*.16+Math.max(0,EKV.r[i]-.5)*.25)/.36;return Math.max(0,Math.min(1,x),1.5*(EKV.sn[c.i]||0),.9*(EKV.st[c.i]||0))},hliC=c=>EKV.hl*(1-(EKV.oc[c.i]||0)); // každý korál bledne trochu jinak brzy; sežraný hvězdicí nebo zastíněný odpadem i sám za sebe
let CAST=CELE; // kolikátá část korálů a skály se právě kreslí
function koraly(s){let b='',ci=0;for(const c of KOR){ci++;if(c.jm=='sasanka')continue;if(CAST.k&&ci%CAST.k[1]!=CAST.k[0])continue;if(!c.v||!videt(c.p[1]-c.r*1.9-4,c.p[1]+c.r*1.9+4,c.p[2],c.r*1.9,c.p[0]-c.r*1.9-3,c.p[0]+c.r*1.9+3))continue;if(c.jm=='koral'){if(b!='k'){jed(pKoral);un({...s,uMer:KORAL.mer,uPN:T_PN,uPA:T_PA});b='k'}un({uM:c.M,uSh:0,uHli:hliC(c),uBle:bled(c),uC1:c.hl?BK[0]:BK[Math.floor(c.b*4)],uPat:c.hl?0:1});kresli(KORAL);slupky(c,KORAL,s,1.25,.26)}else{if(b!='t'){jed(pTvor);un({...s,uDet:T_DET});b='t'}const q=BARVY[c.jm],a=q[Math.floor(c.b*q.length)],t=TV[c.jm];un({uM:c.M,uHli:hliC(c),uBle:bled(c),uMer:t.mer,uC1:a[0],uC2:a[1],uC3:a[2],uFlu:FLUO[c.jm].map(v=>v*.26),uDe:DETA[c.jm],uPru:c.jm=='klobouk'?.45:0,uSh:0,uMas:c.jm=='klobouk'?2.6:c.jm=='vejir'?.75:0});kresli(t);const h=POLY[c.jm];if(h)slupky(c,t,s,h[0],h[1])}}}
// noc vysouvá polypy, každý korál o kousek dřív nebo později; při tažení se vynechají
function slupky(c,t,s,hu,vy){const o=smooth01(((s.noc||0)-c.b*.35)/.5);if(!s.uDt||o<.12)return;gl.disable(gl.CULL_FACE);for(let i=1;i<=4;i++){un({uSh:vy*o*i/4,uPo:i/4,uHu:hu*c.k*c.v,uPv:.25+.75*o});kresli(t)}un({uSh:0})}
let stinP=null; // rozpracované stíny
function stinyKrok(l){const S=l.S,k=S.map(x=>x.toFixed(4)).join()+DNU;if(k==stinK)return true;
 if(!stinP||stinP.k!=k){const up=Math.abs(S[1])>.95?[0,0,1]:[0,1,0],c=[0,-60,0],e=[-10,-60,-140],ko=KOR.filter(q=>q.v);const kus=[];for(let i=0;i<UTES.length;i+=2)kus.push({u:UTES.slice(i,i+2)});for(let i=0;i<ko.length;i+=9)kus.push({k:ko.slice(i,i+9)});kus.push({d:[STENA,...UTES.slice(0,2)]},{d:UTES.slice(2)});
  stinP={k,kus,i:0,MB:mul(orto(62,1,420,124),pohled([c[0]+S[0]*210,c[1]+S[1]*210,c[2]+S[2]*210],c,up)),MD:mul(orto(290,1,1100),pohled([e[0]+S[0]*550,e[1]+S[1]*550,e[2]+S[2]*550],e,up)),d0:true}}
 const p=stinP,q=p.kus[p.i];jed(pStin);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);un({uM:JED});
 if(q.d){gl.bindFramebuffer(gl.FRAMEBUFFER,SV2.f);gl.viewport(0,0,SD,SD);if(p.d0){gl.clear(gl.DEPTH_BUFFER_BIT);p.d0=false}un({uVP:p.MD});for(const s of q.d){un({uMer:s.mer});kresli(s,s.vid)}}
 else{gl.bindFramebuffer(gl.FRAMEBUFFER,SM2.f);gl.viewport(0,0,SB,SBH);if(!p.i)gl.clear(gl.DEPTH_BUFFER_BIT);un({uVP:p.MB});for(const s of q.u||[]){un({uMer:s.mer});kresli(s)}for(const c of q.k||[]){const t=c.jm=='koral'?KORAL:TV[c.jm];un({uM:c.M,uMer:t.mer});kresli(t)}un({uM:JED})}
 gl.disable(gl.POLYGON_OFFSET_FILL);if(++p.i<p.kus.length)return false;[SM,SM2]=[SM2,SM];[SV,SV2]=[SV2,SV];MB=p.MB;MD=p.MD;stinK=k;stinP=null;return true}
function stinRyby(){const S=L.S,up=Math.abs(S[1])>.95?[0,0,1]:[0,1,0];gl.bindFramebuffer(gl.FRAMEBUFFER,F_SR);gl.viewport(0,0,SR,SR);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);if(window.rybaStin&&!X('ryba0'))MR=rybaStin(S,up)}
const BEZ=(H.get('bez')||'').split(','),X=k=>BEZ.includes(k);let T=cis('t',0),TK=T,posl=0,DUR=3.2;const PEV=H.has('t');
const hlo=()=>Math.max(0,Math.min(1,-OKO[1]/112)),svet=l=>({uRs:EKV.r,uPas:EKV.sp,uOko:OKO,uS:l.S,uSl:l.uSl,uNah:l.uNah,uHor:l.uHor,uDol:l.uDol,uSig:l.uSig,uZar:l.uZar,uOdr:[l.uSl[0]*.040*l.S[1]+l.uNah[0]*.12,l.uSl[1]*.030*l.S[1]+l.uNah[1]*.10,l.uSl[2]*.024*l.S[1]+l.uNah[2]*.08],uKau:l.uKau*NAS.odlesky,uZK:l.uZK*NAS.paprsky,uVP:VP,uIVP:IVP,uSB:SM.t,uSR:T_SR,uSD:SV.t,uMB:MB,uMR:MR,uMD:MD,uHli:EKV.hl,uSvi:(l.noc||0)*.62,uKT:T_KAU,uT:T,uExp:l.uExp*(1+.95*hlo()),uSat:l.uSat,uWB:l.uWB,uVin:.55});
// mraky: na chvíli ztlumí slunce, čím víc je zataženo, tím častěji. V úplném zataženu ani v noci nejsou vidět
let MRAK=1,mrakOd=-99;const mrak=t=>{const u=t-mrakOd;if(u<14&&!(L.noc>.5))return 1-.62*Math.min(1,u/3,(14-u)/4);const c=POC.mraky||0,x=Math.sin(t*.021+1)+Math.sin(t*.0137+4)*.8+Math.sin(t*.047)*.35,h=1.35-1.25*Math.min(1,c),k=Math.max(0,Math.min(1,(x-h)/.45));return 1-.62*k*k*(3-2*k)*(1-(L.noc||0))*(1-Math.max(0,Math.min(1,(c-.7)/.3)))*(H.has('stav')?0:1)};
let post=(f,w,h,p,u)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,w,h);jed(p);un(u);plocha()};
// nakreslí výřez útesu (dx,dy) do pracovního plátna a uloží ho na místo v paměti m
let RPUL=-1; // která polovina řas se kreslí, -1 = všechny
function dilek(m,dx,dy,l,podil,tl,fa=0){const s=svet(l);s.noc=l.noc;s.uDt=1;s.uHr=0;s.uSh=0;VYR=[-1+2*dx/m.w,-1+2*(dx+R.tw)/m.w,-1+2*dy/m.h,-1+2*(dy+R.th)/m.h];gl.bindFramebuffer(gl.FRAMEBUFFER,R.ms.f);gl.viewport(-dx,-dy,m.w,m.h);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);if(fa<2||fa==4){if(!CAST.nc)gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.disable(gl.CULL_FACE);if(!X('koral'))koraly(s);}gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);if(fa!=4&&fa!=5&&fa!=7){jed(pSkala);un({...s,uDet:T_DET,uBar:T_BAR,uM:JED,uKde:0});if(fa!=2&&!X('utes'))for(const u of UTES)if(videt(u.y0,u.y1,-15,45)){un({uMer:u.mer});kresli(u,u.vid)}if(fa!=1){un({uKde:1,uMer:STENA.mer});if(!X('stena'))kresli(STENA,STENA.vid);un({uMer:DALKA.mer});if(!X('stena'))kresli(DALKA)}}gl.disable(gl.CULL_FACE);if(fa==1||fa==2||fa==4||fa==6)return;
 jed(pRasy);un({...s,uTl:tl});if(!X('rasy'))for(const r of RASY)if(r.n&&videt(r.y0,r.y1,-5,35)){gl.bindVertexArray(r.va);if(RPUL<0||RASY.indexOf(r)%2==RPUL)gl.drawElementsInstanced(gl.TRIANGLES,r.m,gl.UNSIGNED_SHORT,0,Math.round(r.n*podil*Math.min(1,.55+1.4*EKV.r[RASY.indexOf(r)])))}if(fa==5)return;gl.depthMask(false);jed(pPoz);un(s);plocha();gl.depthMask(true);gl.disable(gl.DEPTH_TEST);
 const w=Math.min(R.tw,m.w-dx),h=Math.min(R.th,m.h-dy),H0={fs:R.vf};gl.bindFramebuffer(gl.READ_FRAMEBUFFER,R.ms.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,H0.fs);
 gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.NONE]);gl.blitFramebuffer(0,0,R.tw,R.th,0,0,R.tw,R.th,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.readBuffer(gl.COLOR_ATTACHMENT1);gl.drawBuffers([gl.NONE,gl.COLOR_ATTACHMENT1]);gl.blitFramebuffer(0,0,R.tw,R.th,0,0,R.tw,R.th,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 {gl.bindFramebuffer(gl.READ_FRAMEBUFFER,H0.fs);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,m.fs);const bl=(a,c,x)=>{gl.readBuffer(gl.COLOR_ATTACHMENT0+a);gl.drawBuffers(c);gl.blitFramebuffer(0,0,w,h,dx,dy,dx+w,dy+h,x,gl.NEAREST)};bl(0,[gl.COLOR_ATTACHMENT0,gl.NONE],gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);bl(1,[gl.NONE,gl.COLOR_ATTACHMENT1],gl.COLOR_BUFFER_BIT);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])}}
function dokonci(m,l,cast=0){const os={uHl:m.d,uNF:[NEAR,FAR],uOs:77,uBl:1};if(cast<2)post(m.fh1,m.a,m.b,pMen,{uX:m.s0,uY:m.s1,...os});if(!cast||cast==2)post(m.fh2,m.a,m.b,pBok,{uX:m.h1a,uY:m.h1b,uPx:[1/m.a,1/m.b],uRad:m.b*PRESAH[1]*.017*NAS.ostrost});if(cast==1||cast==2)return;
 post(m.fg1,m.c,m.e,pMen2,{uX:m.h1a,uY:m.h1b});for(const k of[1.6,4]){post(m.fg2,m.c,m.e,pRoz,{uX:m.g1,uD:[k/m.c,0]});post(m.fg1,m.c,m.e,pRoz,{uX:m.g2,uD:[0,k/m.e]})}
 post(m.fz,m.w,m.h,pSla,{uX:m.s0,uY:m.s1,uBa:m.h2a,uBb:m.h2b,uZa:m.g1,...os});post(m.fm,m.w>>2,m.h>>2,pMas,{uY:m.h1b,uD:[3.2/m.w,3.2/m.h]});m.S=[...l.S];m.kau=l.uKau;m.VP=VP;m.IVP=IVP;m.OKO=OKO;m.pres=PRES;m.hot=true;m.w8=0}
const pMen2=prog(VQ,`#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform sampler2D uX,uY;void main(){vec2 e=1./vec2(textureSize(uX,0));vec3 a=vec3(0.);for(int i=0;i<4;i++){vec2 u=q+(vec2(i&1,i>>1)*2.-1.)*e;a+=texture(uX,u).rgb+texture(uY,u).rgb;}o=vec4(a*.25,1.);}`,'záře');
// ---------- rozvrh: v klidu se útes nepočítá. Při posouvání se každý snímek nakreslí skutečný tvar útesu (jen hloubka)
// a barvy se na něj promítnou ze dvou nejbližších hotových obrazů v plné kvalitě. Další obraz se po dílech chystá ve směru pohybu
let prace=null,PROL=null,pohyb=false,dtP=1/120,KUSU=1,kusZ=0,kusD=0,kusS=0;
const sPohledem=(p,f)=>{const a=[VP,IVP,OKO];if(!p.pohled){PRES=PRESAH;kamera(...(p.kam||[]));p.pohled=[VP,IVP,OKO]}PRES=PRESAH;[VP,IVP,OKO]=p.pohled;f();PRES=[1,1];[VP,IVP,OKO]=a};
// klid=true: jen se dokresluje místo, kde se kamera zastavila; jinak se změnilo světlo nebo útes a ostatní obrazy už neplatí
const lerp1=(a,b,k)=>a+(b-a)*k,zadej=(l,dur,klid)=>{if(!klid)for(const m of OBRAZY)if(m!=ZOBR&&!(PROL&&PROL.a==m)&&m.w8<.01)m.hot=false;prace={l:{...l,S:[...l.S]},k:0,dur}};
const dal=m=>Math.abs(m.OKO[1]-OKO[1])+Math.abs(m.OKO[0]-OKO[0]),tady=m=>m.hot&&dal(m)<1e-3;
const volnyObraz=()=>{let b=null,bs=-1;for(const m of OBRAZY){if(m==ZOBR||m.w8>.02||PROL&&(PROL.a==m||PROL.b==m))continue;const s=m.hot?dal(m):1e6;if(s>bs){bs=s;b=m}}if(!b)b=OBRAZY.filter(m=>m!=ZOBR).sort((a,c)=>a.w8-c.w8)[0];b.hot=false;b.w8=0;return b};
const DILY=n=>{const K=[];for(let i=0;i<4;i++){const d=(p,fa)=>dilek(p.m,(i&1)*R.tw,(i>>1)*R.th,p.l,1,1,fa);for(let j=0;j<n;j++)K.push(p=>{CAST={k:[j,n],nc:j>0};d(p,4);CAST=CELE});K.push(p=>d(p,6),p=>{RPUL=0;d(p,5);RPUL=-1},p=>{RPUL=1;d(p,7);RPUL=-1})}for(const c of[1,2,3])K.push(p=>dokonci(p.m,p.l,c));return K};
function dil(p){if(!p.K)p.K=DILY((p.l.noc||0)>.3?5:2);sPohledem(p,()=>p.K[p.k](p));return++p.k>=p.K.length}
function pracuj(vse){if(!vse&&PROL&&prace&&prace.k==0)return;while(prace){const p=prace;if(!p.st){if(!stinyKrok(p.l)){if(vse)continue;return}p.st=true;p.m=volnyObraz()}if(dil(p)){prace=null;if(p.po)return;if(ZOBR&&tady(ZOBR)&&p.dur>0)PROL={a:ZOBR,b:p.m,t:0,dur:p.dur};else if(!ZOBR||tady(ZOBR))p.m.w8=1;ZOBR=p.m;return}if(!vse)return}}
const chystej=(x,y)=>{prace={po:true,st:true,k:0,l:{...L,S:[...L.S]},m:volnyObraz(),kam:[mez(-1,1,x),mez(DOLE,NAHORE,y)]}};
// je v okolí (x,y) hotový obraz?
const mame=(x,y,r)=>OBRAZY.some(m=>m.hot&&Math.abs(m.OKO[1]-5.5-y)<r&&Math.abs(m.OKO[0]+4-x*17)<2);
function pracujPohyb(){if(PROL){PROL.a.w8=1-PROL.t;PROL.b.w8=PROL.t;PROL=null}if(prace&&!prace.po)prace=null;kusZ=Math.min(kusZ+KUSU,Math.max(1,KUSU));for(;kusZ>=1;kusZ--){if(!prace){const vx=kam.vx||0,vy=kam.vy||0,t=Math.min(.5,((L.noc||0)>.3?35:23)/KUSU*dtP),x=mez(-1,1,kam.x+vx*t);
  if(Math.abs(vx)*17>Math.abs(vy)){const y=mez(DOLE,NAHORE,kam.y+vy*t);if(mame(x,y,3))return;chystej(x,y)}else{const s=vy<0?-1:1,o=mez(9,Math.max(26,TGY*52),Math.abs(vy)*t*1.7+7),y=mez(DOLE,NAHORE,kam.y+s*o);if(mame(kam.x,y,o*.55))return;chystej(kam.x,y)}}
 if(dil(prace)){prace=null;return}}}
// v klidu se vždy připraví i sousední místa nahoře a dole, aby posunutí mělo z čeho brát hned od prvního snímku
const SOUS=()=>mez(TGY*79*1.05,18,34);
function predchystej(){if(Lt<1||PROL||prace)return;for(const s of[-1,1]){const y=mez(DOLE,NAHORE,kam.y+s*SOUS());if(Math.abs(y-kam.y)>4&&!mame(kam.x,y,5)){chystej(kam.x,y);return}}}
// kam až sahají hotové obrazy: kamera je nikdy nepředběhne, jen se před okrajem plynule přibrzdí
function brzdaX(dx){const h=TGX*79*(1/PRESAH[0]-1)/17,s=dx<0?-1:1;let e=-1e9;for(const m of OBRAZY)if(m.hot&&Math.abs(m.OKO[1]-5.5-kam.y)<8)e=Math.max(e,s*((m.OKO[0]+4)/17-kam.x)+h);return e<-1e8?dx:s*Math.min(Math.abs(dx),Math.max(.002,e*.22))}
function brzda(y0,dy){const h=TGY*79*(1/PRESAH[1]-1)*.92,s=dy<0?-1:1;let e=-1e9;for(const m of OBRAZY)if(m.hot&&Math.abs(m.OKO[0]+4-kam.x*17)<4)e=Math.max(e,s*(m.OKO[1]-5.5-y0)+h);return e<-1e8?dy:s*Math.min(Math.abs(dy),Math.max(.02,e*.22))}
// kolik dílů za snímek: stíhá-li se obnovovací frekvence, přidá se, jinak se ubere. Kvalita se nemění, jen četnost
function kusy(dt){if(!pohyb||!dt)return;const c=(FPS?1/FPS:hz/1000);if(dt>c*1.5)kusS++;if(++kusD<24)return;if(kusS>2)KUSU=KUSU>1?KUSU-1:.5;else if(!kusS)KUSU=KUSU<1?1:Math.min(c>.012?4:1,KUSU+1);kusD=kusS=0}
// váhy obrazů: nejbližší nad a pod kamerou, plynule
function vahy(dt){const H_=OBRAZY.filter(m=>m.hot),E=ZOBR&&tady(ZOBR)?ZOBR:H_.find(tady);let A=null,B=null;if(!E){const bl=H_.filter(m=>Math.abs(m.OKO[0]-OKO[0])<3),V=bl.length?bl:H_;for(const m of V){const d=m.OKO[1]-OKO[1];if(d<=0&&(!A||d>A.OKO[1]-OKO[1]))A=m;if(d>0&&(!B||d<B.OKO[1]-OKO[1]))B=m}}
 const k=1-Math.exp(-dt*(E?16:22)),c=A&&B?(OKO[1]-A.OKO[1])/(B.OKO[1]-A.OKO[1]):A?0:1;for(const m of OBRAZY){const t=m==E?1:E?0:m==A?1-c:m==B?c:0;m.w8=m.hot?m.w8+(t-m.w8)*k:0;if(E&&m.w8<.012)m.w8=0}
 if(E&&!OBRAZY.some(m=>m!=E&&m.w8))E.w8=1;return E}
const JEDN=new Map([[STENA,1.6],[DALKA,4],[KORAL,.28],...UTES.map(u=>[u,.75]),...Object.values(TV).map(t=>[t,.28])]);for(const[s,k]of JEDN)zjednodus(s,k);
// skutečný tvar útesu z místa kamery, jen hloubka
function tvar(){gl.bindFramebuffer(gl.FRAMEBUFFER,R.pf);gl.viewport(0,0,W,Hh);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LEQUAL);gl.clear(gl.DEPTH_BUFFER_BIT);VYR=[-1,1,-1,1];jed(pStin);un({uVP:VP,uM:JED});const k=s=>{const j=s.jd;un({uMer:j.mer});kresli(j)};gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);for(const u of UTES)if(videt(u.y0,u.y1,-15,45))k(u);k(STENA);k(DALKA);gl.disable(gl.CULL_FACE);
 for(const c of KOR){if(c.jm=='sasanka'||!c.v||!videt(c.p[1]-c.r*1.9-4,c.p[1]+c.r*1.9+4,c.p[2],c.r*1.9,c.p[0]-c.r*1.9-3,c.p[0]+c.r*1.9+3))continue;un({uM:c.M});k(c.jm=='koral'?KORAL:TV[c.jm])}gl.disable(gl.DEPTH_TEST)}
// ---------- plocha: jak velké je plátno (w,h) a kolik z něj je okno stránky (vw,vh), v bodech CSS
// Vnější displej iPhonu Duo: Safari dá stránce jen část obrazovky, vpravo a dole má ovládání. Pod něj pustí obsah, jen když je dokument větší než okno, takže plátno přesahuje až k okraji skla.
// Okno se měří přes clientWidth, innerWidth by se přesahem mohlo zvětšit. Poměr stran obrazovky odliší Duo od jiných iPhonů se zvětšenou stránkou; po rozevření je okno širší než screen.width a přesah zmizí
const PL={w:innerWidth,h:innerHeight,vw:innerWidth,vh:innerHeight,duo:false},JE_IPHONE=/iPhone/.test(navigator.userAgent);
function zmerOkno(){const e=document.documentElement,vw=e.clientWidth,vh=e.clientHeight,dx=screen.width-vw,dy=screen.height-vh,duo=JE_IPHONE&&screen.width/screen.height>.6&&screen.width<screen.height&&dx>=40&&dx<=200&&dy>=0&&dy<=200;
 if(duo!=PL.duo){PL.duo=duo;e.classList.toggle('duo',duo);for(const x of[e,document.body])x.style.overflow=duo?'visible':'';if(!duo){cv.style.width=cv.style.height=e.style.backgroundColor=document.body.style.backgroundColor='';scrollTo(0,0)}}
 const w=duo?screen.width:innerWidth,h=duo?screen.height:innerHeight;if(duo&&(w!=PL.w||h!=PL.h||!cv.style.width)){cv.style.width=w+'px';cv.style.height=h+'px'}PL.w=w;PL.h=h;PL.vw=duo?vw:w;PL.vh=duo?vh:h;if(duo)for(const k of['w','h','vw','vh'])if(e.style.getPropertyValue('--'+k)!=PL[k]+'px')e.style.setProperty('--'+k,PL[k]+'px')}
addEventListener('scroll',()=>{if(PL.duo&&(scrollX||scrollY))scrollTo(0,0)});
// pojistka: kam Safari obsah nepustí, tam dá barvu pozadí stránky. Bere se průměr obrazu u pravého okraje okna; čte se přes buffer až příště, ať to nebrzdí
let okB=null,okN=0,okT=0;function okraj(){const t=performance.now();if(!PL.duo||t-okT<(okN?1500:0))return;okT=t;
 if(!okB)okB=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,okB);if(okN){const d=new Uint8Array(okN*4);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,d);const c=[0,0,0];for(let i=0;i<d.length;i++)if(i%4<3)c[i%4]+=d[i]/okN;document.documentElement.style.backgroundColor=document.body.style.backgroundColor=`rgb(${c.map(Math.round)})`}
 okN=Hh;gl.bufferData(gl.PIXEL_PACK_BUFFER,okN*4,gl.STREAM_READ);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(Math.min(W-1,Math.round(W*PL.vw/PL.w)),0,1,Hh,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)}
function snimek(dt=0){zmerOkno();predem();while(KUZE.length)KUZE.shift()();const w=Math.round(PL.w*devicePixelRatio*MERIT),h=Math.round(PL.h*devicePixelRatio*MERIT);if(cv.width!=w||cv.height!=h){cv.width=w;cv.height=h}const nove=platna();kamera();if(nove){ZOBR=PROL=null;prace=null;zadej(Ld,0);pracuj(true);L={...Ld};Lt=1}
 if(Lt<1){const k=Lt*Lt*(3-2*Lt);for(const q in Ld)if(q!='jm')L[q]=lerp(Lz[q],Ld[q],k);L.S=norm(L.S)}
 if(pohyb){dtP+=(Math.min(.05,dt||.008)-dtP)*.1;kusy(dt);pracujPohyb()}else{predchystej();pracuj(false)}
 if(PROL){PROL.t+=dt/PROL.dur*(prace&&!prace.po?6:1);if(PROL.t>=1){for(const m of OBRAZY)m.w8=m==ZOBR?1:0;PROL=null}}
 const E=PROL?PROL.b:vahy(dt),ST_=PROL?null:[...OBRAZY].sort((a,c)=>c.w8-a.w8),DVA=PROL||!E||ST_[1].w8>0;let Z=E||ST_[0];if(!E){tvar();ZOBR=Z}const HL_=E?{d:E.d,VP:E.VP,IVP:E.IVP,pres:E.pres}:{d:R.pd,VP,IVP,pres:[1,1]};
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,F_KAU);gl.viewport(0,0,KN,KN);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);jed(pKau);un({uT:TK});gl.uniform4fv(pKau.U.uV.l,VLNY);kresli(kau);gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,T_KAU);gl.generateMipmap(gl.TEXTURE_2D);
 if(!pohyb||SNIM&1)stinRyby();const s=svet(L);MRAK=mrak(T);s.uSl=s.uSl.map(v=>v*MRAK);s.uZK*=MRAK;s.uMr=MRAK;gl.disable(gl.DEPTH_TEST);
 post(R.fp1,R.qw,R.qh,pPap,{...s,uIVP:HL_.IVP,uWz:HL_.pres,uHl:HL_.d});for(const m of[1,2.4]){post(R.fp2,R.qw,R.qh,pRoH,{uX:R.p1,uD:[m/R.qw,0]});post(R.fp1,R.qw,R.qh,pRoH,{uX:R.p2,uD:[0,m/R.qh]})}
 const u={...s,uIVP:HL_.IVP,uWz:HL_.pres,uHl:HL_.d,uSi:1+1.1*(window.UTES_PROUD||0),uPa:R.p1,uDes:Math.min(1,POC.dest/3),uVit:Math.min(1,POC.vitr/50)};
 if(DVA){let a,b,q;if(PROL){a=PROL.a;b=PROL.b;const k=PROL.t;q=k*k*(3-2*k)}else{b=ST_[0];a=ST_[1].w8>0?ST_[1]:b;if(E){b=E;a=ST_.find(m=>m!=E)}q=a==b?1:b.w8/(a.w8+b.w8)}post(null,W,Hh,pFin2,{...u,uZ0:a.v0,uZ1:a.v1,uVPa:a.VP,uHa:a.d,uA:b.S,uKA:lerp1(a.kau,b.kau,q),uW0:b.v0,uW1:b.v1,uVPb:b.VP,uHb:b.d,uMk:b.mk,uGa:b.g1,uDet:T_DET,uPr:q})}else if(!X('konec'))post(null,W,Hh,pFin,{...u,uZ0:Z.v0,uZ1:Z.v1,uMk:Z.mk,uA:Z.S,uKA:Z.kau});
 SNIM++;if(window.rybaVrstva&&!X('ryba0'))zivotKresli({...s,uVPc:HL_.VP,uHl:HL_.d,uPa:R.p1});okraj()}
