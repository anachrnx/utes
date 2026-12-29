// ---------- tření korálů: mrak drobných měkkých částic. Zárodky leží v paměti grafiky a dráhu počítá shader z času,
// procesor za snímek nedělá nic. Každý korál pouští vajíčka v několika vlnách, proud je pak rozvleče do závojů.
const TRENI_N = 14000,
  TRENI_VA = gl.createVertexArray(),
  TRENI_VB = gl.createBuffer();
gl.bindVertexArray(TRENI_VA);
gl.bindBuffer(gl.ARRAY_BUFFER, TRENI_VB);
gl.bufferData(gl.ARRAY_BUFFER, TRENI_N * 32, gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
gl.bindVertexArray(null);
const pTreni = prog(
  HL +
    `layout(location=0)in vec4 a;
layout(location=1)in vec4 b;
uniform mat4 uVP,uVPc;
uniform vec2 uRoz;
uniform float uTc,uSila;
uniform sampler2D uHl;
out vec3 P;
flat out vec4 K;
void main(){
  float t=fract(uTc*.021+b.y);
  float u=b.x*6.2832,q=sqrt(fract(b.z*7.3))*a.w*(.55+.9*t);
  vec3 p=a.xyz+vec3(cos(u)*q,t*72.*(.8+.4*b.w),sin(u)*q*.8);
  // víry: dvě velikosti vln, s výškou sílí
  float w=t*(1.4-.4*t);
  p.x+=w*(5.5*sin(p.y*.085+uTc*.23+a.x*.05)+2.2*sin(p.y*.23-uTc*.41+p.z*.19+b.x*2.));
  p.z+=w*(4.*cos(p.y*.074-uTc*.19+a.z*.06)+1.8*sin(p.y*.21+uTc*.33+p.x*.17));
  p.y+=w*1.6*sin(p.x*.18+uTc*.37);
  p.x-=t*t*6.;
  vec4 h=uVP*vec4(p,1.);
  gl_Position=h;
  // mimo rovinu ostrosti se částice rozplyne do měkkého kotouče a o to víc zprůhlední
  // každá čtrnáctá je velký slabý závoj, který shluky spojuje do oblaku
  float zav=step(.93,b.z);
  float r0=mix(.06+.06*b.w*b.w,1.5+1.2*b.w,zav),r1=r0+abs(h.w-77.)*.0035;
  float r=r1*uRoz.y/h.w*3.917;
  gl_PointSize=clamp(r,2.,90.);
  P=p;
  float al=uSila*smoothstep(0.,.05,t)*(1.-smoothstep(.72,1.,t))*(r0*r0)/(r1*r1)*(1.-smoothstep(66.,73.,p.y))*mix(1.,.075,zav);
  if(r<2.)al*=r*r*.25;
  K=vec4(mix(vec3(1.,.27,.36),vec3(1.,.50,.36),b.w),al);
  vec4 c=uVPc*vec4(p,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(al<.003||c.z>textureLod(uHl,c.xy,0.).r+2e-5)gl_Position=vec4(2.,2.,2.,1.);
}`,
  HL +
    VODA +
    FILM +
    `in vec3 P;
flat in vec4 K;
out vec4 o;
uniform vec2 uRoz;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=dot(q,q);
  if(r>1.)discard;
  float g=(exp(-r*3.2)-.041)*K.w;
  // voda by růžovou pohltila; vajíčka jsou průsvitná a sama trochu září, jinak by v noci zešedla
  vec3 c=K.rgb*(vec3(.62)+(uSl*.4+okoli(vec3(0.,1.,0.)))*.8);
  o=vec4(film(mix(c,mlha(c,P),.35),gl_FragCoord.xy/uRoz)*g,g*.8);
}`,
  'treni',
);
let treniMa = 0;
function treniZaloz() {
  // kolik zárodků se vylosuje, záleží na kameře; vlastní řada nesmí změnit, co dělají ryby
  const nh = rng('korali'),
    K = KOR.filter((c) => c.v && c.jm != 'sasanka' && c.jm != 'houba' && Math.abs(c.p[1] - OKO[1]) < pasVidet(64)),
    V = K.map((c) => (c.hl ? 6 : c.jm == 'koral' || c.jm == 'vetev' ? 2 : 1)),
    suma = V.reduce((a, b) => a + b, 0),
    n = Math.round(TRENI_N * mez(0.35, 1, NAS.castice)),
    D = new Float32Array(TRENI_N * 8);
  treniMa = 0;
  for (let i = 0; i < K.length; i++) {
    const c = K[i],
      m = Math.floor((n * V[i]) / suma);
    for (let j = 0; j < m; j++) {
      const vlna = ((c.f || 0) * 0.37 + ((j % 3) + (nh() + nh() + nh() - 1.5) * 0.3) / 3 + 1) % 1;
      D.set([c.p[0], c.p[1] + 3.5 * c.k, c.p[2], c.r * 0.8, nh(), vlna, nh(), nh()], treniMa * 8);
      treniMa++;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, TRENI_VB);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
}
let treniY = 1e9;
function treniKresli(s, zkouska = false) {
  if (!zkouska) {
    if (TRENI < 0.015) {
      treniY = 1e9;
      return;
    }
    // zárodky jen pro korály kolem záběru; po větším posunu se rozdají znovu
    if (Math.abs(OKO[1] - treniY) > 30) {
      treniY = OKO[1];
      treniZaloz();
    }
    if (!treniMa) return;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  jed(pTreni);
  un({ ...s, uRoz: [W, Hh], uTc: T, uSila: zkouska ? 0 : TRENI * 0.8 * (0.45 + 0.55 * eS(0.3, 0.72, EKO.k)) });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.bindVertexArray(TRENI_VA);
  gl.drawArrays(gl.POINTS, 0, zkouska ? 1 : treniMa);
  gl.bindVertexArray(null);
  gl.disable(gl.BLEND);
}
