// ---------- kareta obrovská: model "Sea Turtle" od vinish.dev (CC BY 4.0, upraveno). Kostra se ohýbá v grafice, záběry a klouzání se plynule střídají
const ZE = (() => {
  const u = b64(DATA.zelva),
    d = new DataView(u.buffer),
    hl = d.getUint32(0, true),
    h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl)));
  let o = 4 + hl;
  const kus = (n) => {
    const r = u.slice(o, o + n);
    o += n;
    return r;
  };
  const vb = kus(h.b * 36),
    ib = new Float32Array(kus(h.kosti * 64).buffer),
    kl = h.D.map(() => new Float32Array(kus(h.FR * h.kosti * 28).buffer)),
    ix = kus(h.i * 2);
  const va = gl.createVertexArray();
  gl.bindVertexArray(va);
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, vb, gl.STATIC_DRAW);
  [
    [3, gl.FLOAT, false, 0],
    [4, gl.BYTE, false, 12],
    [2, gl.FLOAT, false, 16],
    [4, gl.UNSIGNED_BYTE, false, 24],
    [4, gl.UNSIGNED_SHORT, true, 28],
  ].forEach(([n, t, m, p], i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, t, m, 36, p);
  });
  const e = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return {
    ...h,
    ib,
    kl,
    va,
    m: h.i,
    t: gl.UNSIGNED_SHORT,
    KO: new Float32Array(h.kosti * 16),
    G: Array.from({ length: h.kosti }, () => new Float32Array(16)),
  };
})();
let ZT = null;
const zelTex = () => ZT || (ZT = [obr('z0', true), obr('z1'), obr('z2', true), obr('z3'), obr('z4', true)]);
const kv = (a, b, t) => {
    let s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
    const r = [0, 1, 2, 3].map((i) => a[i] + (b[i] * s - a[i]) * t),
      l = Math.hypot(...r);
    return r.map((v) => v / l);
  },
  kn = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
const kq = (y, x) => kn([0, Math.sin(y / 2), 0, Math.cos(y / 2)], [Math.sin(x / 2), 0, 0, Math.cos(x / 2)]);
// póza: záběr (faze 0–1) prolnutý s klouzáním; páteř a hlava navíc míří do zatáčky
function zelPoza(m) {
  const n = ZE.kosti,
    sm = (k, f, j) => {
      const x = (((f % 1) + 1) % 1) * ZE.FR,
        i = x | 0,
        u = x - i,
        A = ZE.kl[k],
        a = (i * n + j) * 7,
        c = (((i + 1) % ZE.FR) * n + j) * 7;
      return [
        kv(A.subarray(a, a + 4), A.subarray(c, c + 4), u),
        [4, 5, 6].map((z) => A[a + z] + (A[c + z] - A[a + z]) * u),
      ];
    };
  for (let j = 0; j < n; j++) {
    const a = sm(0, m.fl / 6.2832, j),
      b = sm(1, m.gl / ZE.D[1], j);
    let q = kv(b[0], a[0], m.zab);
    const t = b[1].map((v, i) => v + (a[1][i] - v) * m.zab),
      J = ZE.jmena[j];
    if (J == 'Head') q = kn(q, kq(m.hy, m.hx));
    else if (J == 'Chest' || J == 'Spine1') q = kn(q, kq(m.hy * 0.12, 0));
    const [x, y, z, w] = q,
      L = [
        1 - 2 * (y * y + z * z),
        2 * (x * y + z * w),
        2 * (x * z - y * w),
        0,
        2 * (x * y - z * w),
        1 - 2 * (x * x + z * z),
        2 * (y * z + x * w),
        0,
        2 * (x * z + y * w),
        2 * (y * z - x * w),
        1 - 2 * (x * x + y * y),
        0,
        ...t,
        1,
      ],
      r = ZE.rodic[j];
    ZE.G[j] = r < 0 ? new Float32Array(L) : mul(ZE.G[r], L);
    ZE.KO.set(mul(ZE.G[j], ZE.ib.subarray(j * 16, j * 16 + 16)), j * 16);
  }
}
const pZel = prog(
  HL +
    `layout(location=0)in vec3 a;
layout(location=1)in vec4 b;
layout(location=2)in vec2 c;
layout(location=3)in vec4 k;
layout(location=4)in vec4 w;
uniform mat4 uVP,uMF;
uniform mat4 uKo[24];
out vec3 P,N;
out vec2 U;
flat out float C;
void main(){
  vec4 v=w/dot(w,vec4(1.));
  mat4 m=uKo[int(k.x)]*v.x+uKo[int(k.y)]*v.y+uKo[int(k.z)]*v.z+uKo[int(k.w)]*v.w;
  m=uMF*m;
  vec4 p=m*vec4(a,1.);
  P=p.xyz;
  N=mat3(m)*b.xyz;
  U=c;
  C=b.w;
  gl_Position=uVP*p;
}`,
  HL +
    VODA +
    STIN +
    FILM +
    `in vec3 P,N;
in vec2 U;
flat in float C;
out vec4 o;
uniform vec2 uPosun,uRoz;
uniform sampler2D uHl,uPa,uT0,uT1,uT2,uT3,uT4;
uniform mat4 uVPc;
void main(){
  vec4 z=uVPc*vec4(P,1.);
  z.xyz=z.xyz/z.w*.5+.5;
  vec2 dx=dFdx(U),dy=dFdy(U);
  vec3 px=dFdx(P),py=dFdy(P);
  vec3 al,m;
  if(C<.5){
    al=textureGrad(uT0,U,dx,dy).rgb;
    m=textureGrad(uT1,U,dx,dy).xyz;
  } else if(C<1.5){
    al=textureGrad(uT2,U,dx,dy).rgb;
    m=textureGrad(uT3,U,dx,dy).xyz;
  } else{
    al=textureGrad(uT4,U,dx,dy).rgb;
    m=vec3(.5,.5,1.);
  }
  if(z.z>textureLod(uHl,z.xy,0.).r+3e-6)discard;
  if(celyMaska(P)>.15)discard;
  vec3 n0=normalize(N),v=normalize(uOko-P);
  m=m*2.-1.;
  vec3 t1=cross(py,n0),t2=cross(n0,px),T=t1*dx.x+t2*dy.x,Bi=-(t1*dx.y+t2*dy.y);
  float s=inversesqrt(max(max(dot(T,T),dot(Bi,Bi)),1e-20));
  vec3 n=normalize(T*s*m.x*1.3+Bi*s*m.y*1.3+n0*m.z);
  if(dot(n,v)<0.)n=normalize(n-v*dot(n,v)*1.05);
  float nl=dot(n,uS),df=max((nl+.22)/1.4884,0.),spod=mix(.60,1.,smoothstep(-.8,.35,n0.y));
  vec3 sl=uSl*stinB(P,n0)*kaust(P,1.3);
  vec3 c=al*(sl*df+okoli(normalize(n+vec3(0.,.08,0.)))*spod*(1.+.4*al));
  vec3 h=normalize(v+uS);
  float nh=max(dot(n,h),0.);
  bool oko=C>1.5;
  c+=sl*max(nl,0.)*(oko?pow(nh,240.)*1.2:pow(nh,26.)*.075+pow(nh,90.)*.05);
  c+=okoli(reflect(-v,n))*(.02+.20*pow(1.-max(dot(n,v),0.),3.5))*spod;
  vec2 q=(gl_FragCoord.xy+uPosun)/uRoz;
  c=mlha(c*ut(P.y),P)+texture(uPa,q).rgb*min(length(P-uOko)*.0008,1.);
  o=vec4(film(c,q),1.);
}`,
  'kareta',
);
function zelKresli(s, F) {
  zelPoza(F);
  const t = zelTex();
  jed(pZel);
  un({ ...s, uMF: F.MF, uKo: ZE.KO, uT0: t[0], uT1: t[1], uT2: t[2], uT3: t[3], uT4: t[4] });
  gl.disable(gl.BLEND);
  kresli(ZE);
}
// tři až pět záběrů ploutvemi, pak dlouhé klouzání; rychlost jde s nimi
function zelPlave(m, dt, k) {
  if (m.zab === undefined) {
    m.zab = 1;
    m.gl = 0;
    m.zt = 5;
    m.hy = m.hx = 0;
    m.jde = true;
  }
  m.zt -= dt;
  if (m.zt < 0) {
    m.jde = !m.jde;
    m.zt = m.jde ? 5 + rn() * 3 : 2.2 + rn() * 1.8;
  }
  const c = m.jde ? 1 : 0;
  m.zab += (c - m.zab) * (1 - Math.exp(-dt * 1.6));
  m.fl += dt * (1.15 + 0.95 * m.zab);
  m.gl += dt;
  m.hy += (mez(-0.5, 0.5, -k * 1.5 + 0.1 * Math.sin(m.gl * 0.5)) - m.hy) * (1 - Math.exp(-dt * 1.3));
  m.hx += (0.06 * Math.sin(m.gl * 0.37) - m.hx) * (1 - Math.exp(-dt));
  return 0.86 + 0.24 * m.zab;
}
