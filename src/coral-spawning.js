// ---------- coral spawning: a cloud of tiny soft particles. The seeds are in graphics memory and the shader computes the path from time,
// the processor does nothing per frame. Every coral releases eggs in several waves, the current then draws them out into veils.
const SPAWNING_N = 14000,
  SPAWNING_VA = gl.createVertexArray(),
  SPAWNING_VB = gl.createBuffer();
gl.bindVertexArray(SPAWNING_VA);
gl.bindBuffer(gl.ARRAY_BUFFER, SPAWNING_VB);
gl.bufferData(gl.ARRAY_BUFFER, SPAWNING_N * 32, gl.DYNAMIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
gl.enableVertexAttribArray(1);
gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
gl.bindVertexArray(null);
const pSpawning = prog(
  HL +
    `layout(location=0)in vec4 a;
layout(location=1)in vec4 b;
uniform mat4 uVP,uVPc;
uniform vec2 uRes;
uniform float uTc,uStrength;
uniform sampler2D uDepth;
out vec3 P;
flat out vec4 K;
void main(){
  float t=fract(uTc*.021+b.y);
  float u=b.x*6.2832,q=sqrt(fract(b.z*7.3))*a.w*(.55+.9*t);
  vec3 p=a.xyz+vec3(cos(u)*q,t*72.*(.8+.4*b.w),sin(u)*q*.8);
  // eddies: two sizes of waves, stronger with height
  float w=t*(1.4-.4*t);
  p.x+=w*(5.5*sin(p.y*.085+uTc*.23+a.x*.05)+2.2*sin(p.y*.23-uTc*.41+p.z*.19+b.x*2.));
  p.z+=w*(4.*cos(p.y*.074-uTc*.19+a.z*.06)+1.8*sin(p.y*.21+uTc*.33+p.x*.17));
  p.y+=w*1.6*sin(p.x*.18+uTc*.37);
  p.x-=t*t*6.;
  vec4 h=uVP*vec4(p,1.);
  gl_Position=h;
  // out of the plane of focus a particle dissolves into a soft disc and becomes that much more transparent
  // every fourteenth is a large faint veil that joins the clumps into a cloud
  float close=step(.93,b.z);
  float r0=mix(.06+.06*b.w*b.w,1.5+1.2*b.w,close),r1=r0+abs(h.w-77.)*.0035;
  float r=r1*uRes.y/h.w*3.917;
  gl_PointSize=clamp(r,2.,90.);
  P=p;
  float al=uStrength*smoothstep(0.,.05,t)*(1.-smoothstep(.72,1.,t))*(r0*r0)/(r1*r1)*(1.-smoothstep(66.,73.,p.y))*mix(1.,.075,close);
  if(r<2.)al*=r*r*.25;
  K=vec4(mix(vec3(1.,.27,.36),vec3(1.,.50,.36),b.w),al);
  vec4 c=uVPc*vec4(p,1.);
  c.xyz=c.xyz/c.w*.5+.5;
  if(al<.003||c.z>textureLod(uDepth,c.xy,0.).r+2e-5)gl_Position=vec4(2.,2.,2.,1.);
}`,
  HL +
    WATER +
    FILM +
    `in vec3 P;
flat in vec4 K;
out vec4 o;
uniform vec2 uRes;
void main(){
  vec2 q=gl_PointCoord*2.-1.;
  float r=dot(q,q);
  if(r>1.)discard;
  float g=(exp(-r*3.2)-.041)*K.w;
  // the water would swallow the pink; the eggs are translucent and glow a little themselves, otherwise they would turn grey at night
  vec3 c=K.rgb*(vec3(.62)+(uSl*.4+surroundings(vec3(0.,1.,0.)))*.8);
  o=vec4(film(mix(c,fog(c,P),.35),gl_FragCoord.xy/uRes)*g,g*.8);
}`,
  'spawning',
);
let spawningReady = 0;
function spawningCreate() {
  // how many seeds are drawn depends on the camera; its own stream must not change what the fish do
  const nh = rng('corals'),
    K = CORALS.filter(
      (c) => c.v && c.kind != 'anemone' && c.kind != 'sponge' && Math.abs(c.p[1] - EYE[1]) < stripVisible(64),
    ),
    V = K.map((c) => (c.hl ? 6 : c.kind == 'coral' || c.kind == 'branch' ? 2 : 1)),
    sumAll = V.reduce((a, b) => a + b, 0),
    n = Math.round(SPAWNING_N * clampTo(0.35, 1, SETTINGS.particles)),
    D = new Float32Array(SPAWNING_N * 8);
  spawningReady = 0;
  for (let i = 0; i < K.length; i++) {
    const c = K[i],
      m = Math.floor((n * V[i]) / sumAll);
    for (let j = 0; j < m; j++) {
      const wave = ((c.f || 0) * 0.37 + ((j % 3) + (nh() + nh() + nh() - 1.5) * 0.3) / 3 + 1) % 1;
      D.set([c.p[0], c.p[1] + 3.5 * c.k, c.p[2], c.r * 0.8, nh(), wave, nh(), nh()], spawningReady * 8);
      spawningReady++;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, SPAWNING_VB);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, D);
}
let spawningY = 1e9;
function spawningDraw(s, trialRun = false) {
  if (!trialRun) {
    if (SPAWNING < 0.015) {
      spawningY = 1e9;
      return;
    }
    // seeds only for corals around the shot; after a larger move they are dealt again
    if (Math.abs(EYE[1] - spawningY) > 30) {
      spawningY = EYE[1];
      spawningCreate();
    }
    if (!spawningReady) return;
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  identityOf(pSpawning);
  un({ ...s, uRes: [W, Hh], uTc: T, uStrength: trialRun ? 0 : SPAWNING * 0.8 * (0.45 + 0.55 * eS(0.3, 0.72, ECO.k)) });
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.bindVertexArray(SPAWNING_VA);
  gl.drawArrays(gl.POINTS, 0, trialRun ? 1 : spawningReady);
  gl.bindVertexArray(null);
  gl.disable(gl.BLEND);
}
