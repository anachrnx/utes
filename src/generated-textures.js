// ---------- rock surfaces: a repeatable texture computed at start
const NOISE_GLSL = `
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
vec3 r3(ivec2 i,int p,int s){
  i=ivec2((i.x%p+p)%p,(i.y%p+p)%p);
  return vec3(hh(uvec3(i,s))&0xffffffu)/16777215.;
}
float gn(vec2 u,int p,int s){
  vec2 x=u*float(p);
  ivec2 i=ivec2(floor(x));
  vec2 f=fract(x),w=f*f*f*(f*(f*6.-15.)+10.);
  vec4 g;
  for(int k=0;k<4;k++){
    ivec2 o=ivec2(k&1,k>>1);
    float a=r3(i+o,p,s).x*6.2831853;
    g[k]=dot(vec2(cos(a),sin(a)),f-vec2(o));
  }
  return mix(mix(g.x,g.y,w.x),mix(g.z,g.w,w.x),w.y)*1.5;
}
vec3 wo(vec2 u,int p,int s){
  vec2 x=u*float(p);
  ivec2 i=ivec2(floor(x));
  vec2 f=fract(x);
  float a=9.,b=9.,id=0.;
  for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){
    vec3 r=r3(i+ivec2(z,y),p,s);
    vec2 d=vec2(z,y)+r.xy-f;
    float q=dot(d,d);
    if(q<a){
      b=a;
      a=q;
      id=r.z;
    } else if(q<b)b=q;
  }
  return vec3(sqrt(a),sqrt(b),id);
}
float fb(vec2 u,int p,int s,int n){
  float a=0.,m=.5;
  for(int i=0;i<n;i++){
    a+=gn(u,p,s+i)*m;
    p*=2;
    m*=.5;
  }
  return a;
}
`;
const pDet = prog(
  VQ,
  HL +
    NOISE_GLSL +
    `in vec2 q;
layout(location=0)out vec4 o;
uniform int uCo;
float explanation(vec2 u){
  vec2 w=u+vec2(gn(u,6,1),gn(u,6,2))*.03;
  vec3 a=wo(w,14,3),b=wo(w,41,4),c=wo(w,97,5);
  float h=(1.-a.x)*.5*smoothstep(.0,.25,a.y-a.x);
  h+=(1.-b.x)*.3;
  h+=(1.-c.x)*.13;
  h+=fb(u,24,20,4)*.55;
  h-=smoothstep(.16,.0,wo(u,33,9).x)*.45*step(.6,wo(u,33,9).z);
  return h;
}
void main(){
  if(uCo==0){
    float e=1./1024.;
    float h=explanation(q),x=explanation(q+vec2(e,0)),y=explanation(q+vec2(0,e));
    vec2 n=vec2(h-x,h-y)*6.;
    o=vec4(n*.5+.5,clamp(h*.6+.2,0.,1.),1.);
  } else{
    vec3 s=wo(q+vec2(gn(q,12,31),gn(q,12,32))*.02,19,33);
    float f=0.;
    for(int i=0;i<3;i++){
      float a=float(i)*2.1+gn(q,5,40)*2.;
      vec2 d=vec2(cos(a),sin(a));
      f=max(f,gn(vec2(q.x,q.y),150,50+i)*.5+.5);
    }
    o=vec4(fb(q,5,60,5)*.9+.5,fb(q,40,70,3)*.9+.5,s.z*smoothstep(0.,.12,s.y-s.x),f);
  }
}`,
  'detail',
);
const detail = async (what) => {
  const x = tex(1024, 1024, gl.RGBA8, 0, 0, { mip: 1, repeatTex: 1, an: 4 }),
    f = fbo(x);
  gl.viewport(0, 0, 1024, 1024);
  identityOf(pDet);
  un({ uCo: what });
  if (gl.pipelineRecord && !gl.pipelines.old && !pDet.p.cache.size) {
    gl.pipelineRecord(true);
    patchArea();
    gl.pipelineRecord(false);
    await gl.preparePipelines();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, 1024, 1024);
    identityOf(pDet);
    un({ uCo: what });
  }
  patchArea();
  gl.bindTexture(gl.TEXTURE_2D, x);
  gl.generateMipmap(gl.TEXTURE_2D);
  return x;
};
gl.disable(gl.DEPTH_TEST);
const T_DET = await detail(0),
  T_BAR = await detail(1);
// ---------- refraction of light on the surface: a grid of rays that fell to the bottom
const KN = 512,
  T_CAUSTICS = tex(KN, KN, gl.R16F, 0, 0, { mip: 1, repeatTex: 1 }),
  F_CAUSTICS = fbo(T_CAUSTICS);
const KS = 220,
  causticsPass = (() => {
    const va = gl.createVertexArray(),
      e = gl.createBuffer(),
      I = new Uint32Array(KS * KS * 6);
    let k = 0;
    for (let j = 0; j < KS; j++)
      for (let i = 0; i < KS; i++) {
        const a = j * (KS + 1) + i;
        I[k++] = a;
        I[k++] = a + 1;
        I[k++] = a + KS + 1;
        I[k++] = a + 1;
        I[k++] = a + KS + 2;
        I[k++] = a + KS + 1;
      }
    gl.bindVertexArray(va);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    return { va, m: k, t: gl.UNSIGNED_INT };
  })();
const WAVES = [];
{
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.283,
      k = 2.2 + i * 0.62;
    const x = Math.round(Math.cos(a) * k),
      y = Math.round(Math.sin(a) * k),
      l = Math.hypot(x, y) || 1;
    WAVES.push(x || 1, y, 0.021 / Math.pow(l, 1.32), r() * 6.283);
  }
}
const pCaustics = prog(
  `#version 300 es
precision highp float;
uniform float uT;
uniform vec4 uV[14];
out vec2 o;
void main(){
  vec2 u=vec2(gl_VertexID%${KS + 1},gl_VertexID/${KS + 1})/${KS}.*1.36-.18;
  o=u;
  vec2 g=vec2(0.);
  for(int i=0;i<14;i++){
    vec4 v=uV[i];
    float l=length(v.xy);
    g+=v.xy*v.z*cos(6.2831853*dot(v.xy,u)+v.w+uT*(.55+.42*sqrt(l))*(i%2==0?1.:-1.));
  }
  gl_Position=vec4((u+g)*2.-1.,0.,1.);
}`,
  `#version 300 es
precision highp float;
in vec2 o;
out vec4 c;
void main(){
  vec2 a=dFdx(o),b=dFdy(o);
  c=vec4(min(abs(a.x*b.y-a.y*b.x)*${KN * KN}.,14.));
}`,
  'caustics',
);
