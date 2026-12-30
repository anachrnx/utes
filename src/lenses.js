// ---------- lenses (Research mode): a layer over the picture without touching the rendering or shaders.
// Step 1 (#59): the "Who eats whom" lens with lines of real live relations (HUNT, CALM, CHASE, needsOf(F)).
// The registry LENS_REGISTRY is ready for adding the Health and Algae lenses later without changing the switch.
const LENS_TEXTS = {
  cs: {
    group: 'Čočky',
    none: 'Bez čočky',
    relations: 'Kdo koho',
    health: 'Zdraví',
    algae: 'Řasy',
    noneText: 'Vypnout čočku',
    relationsText: 'Kdo koho, čáry mezi zvířaty ukazují, co spolu právě dělají',
    healthText: 'Zdraví, obarví útes podle zdraví korálů',
    algaeText: 'Řasy, obarví útes podle množství řas',
    legend: 'Co spolu zvířata dělají',
    legendHealth: 'Zdraví korálů',
    legendAlgae: 'Množství řas',
    weakened: 'Slabé',
    healthy: 'Zdravé',
    littleAlgae: 'Málo řas',
    muchAlgae: 'Přerostlé',
    grazing: 'Spásá řasy',
    hunt: 'Loví',
    cleaning: 'Čistí',
    shelter: 'Schovává se',
    spores: 'Hájí řasy',
    nothing: 'Teď se mezi zvířaty nic neděje',
  },
  en: {
    group: 'Lenses',
    none: 'Off',
    relations: 'Interactions',
    health: 'Health',
    algae: 'Algae',
    noneText: 'Turn the lens off',
    relationsText: 'Interactions, lines between animals show what they are doing to each other',
    healthText: 'Health, colours the reef by coral health',
    algaeText: 'Algae, colours the reef by how much algae there is',
    legend: 'What the animals are doing',
    legendHealth: 'Coral health',
    legendAlgae: 'Amount of algae',
    weakened: 'Weak',
    healthy: 'Healthy',
    littleAlgae: 'Few algae',
    muchAlgae: 'Overgrown',
    grazing: 'Grazes',
    hunt: 'Hunts',
    cleaning: 'Cleans',
    shelter: 'Hides from',
    spores: 'Guards algae',
    nothing: 'Nothing is going on right now',
  },
};
const lensLang = () => (typeof LANG == 'string' && LENS_TEXTS[LANG] ? LANG : 'cs'),
  lensT = (k) => LENS_TEXTS[lensLang()][k];

// =====================================================================
// COLOURS AND STRENGTH OF THE LENSES: the only place to tune the look of the coloured lenses.
// colours: stops of the ramp from 0 (weakest / fewest algae) to 1 (healthy / overgrown).
// Health goes from orange through sand to blue, algae from purple through turquoise to yellow. Both pairs differ on the
// blue–yellow axis, which people with impaired perception of red and green can tell apart too.
// power: how much of the colour covers the picture. The shading of the corals carries over into the colour, so the structure stays visible.
// =====================================================================
const LENS_LOOK = {
  health: {
    power: 0.62,
    colors: ['#e2571e', '#f0954a', '#ecd6a2', '#86bfd6', '#3f8fd0'],
  },
  algae: {
    power: 0.62,
    colors: ['#7a5cc4', '#4a86cc', '#3fb3a0', '#a6cc48', '#f2e23a'],
  },
};
const LENS_MAX_CORALS = 66; // CORALS.length including the main scan (data/coral-sites.json + 1)
const lensColorRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
function lensRampGlsl(name, colors) {
  const b = colors.map(lensColorRgb),
    f = (x) => x.toFixed(4);
  let s = `vec3 ${name}(float t){t=clamp(t,0.,1.)*${f(b.length - 1)};vec3 c=vec3(${b[0].map(f).join(',')});`;
  for (let i = 1; i < b.length; i++)
    s += `c=mix(c,vec3(${b[i].map(f).join(',')}),clamp(t-${f(i - 1)},0.,1.));`;
  return s + 'return c;}';
}

// ---------- values for the coloured lenses: health of every coral and algae cover at a place of the reef.
// Pure functions: they only read the real state of the ecosystem e (ECO/ECO_VIEW) and the coral c, they change and invent nothing.
function lensCoralHealth(c, e = ECO) {
  if (!c || !e) return 0;
  const i = c.i,
    basis = c.kind == 'anemone' ? e.a : e.k;
  if (!(basis > 0)) return 0;
  const sn = (e.sn && e.sn[i]) || 0,
    st = (e.st && e.st[i]) || 0,
    oc = (e.oc && e.oc[i]) || 0,
    hl = e.hl || 0,
    scar = e.scar || [];
  let scarSum = 0;
  for (let k = 0; k < scar.length; k++) if (scar[k][0] == i) scarSum += scar[k][9] || 0;
  const breakShare = Math.min(1, 0.4 * scarSum),
    bleach = Math.min(1, ((e.bleach || 0) * (1.42 + ((c.b || 0) - 0.5) * 0.28))),
    silt = Math.min(1, hl * (1 - Math.min(1, oc)));
  let h = basis;
  h *= 1 - 0.6 * breakShare;
  h *= 1 - 0.6 * Math.min(1, sn);
  h *= 1 - 0.5 * Math.min(1, st);
  h *= 1 - 0.4 * silt;
  h *= 1 - 0.45 * bleach;
  return e01(h);
}
function lensAlgaePlaces(y, e = ECO, p = null) {
  if (!e || !e.r || !e.r.length) return 0;
  const n = e.r.length,
    x = e01((56 - y) / 19 - 0.5, 0, n - 1.001),
    i = Math.floor(x),
    fr = x - i;
  let r = e.r[i] * (1 - fr) + e.r[Math.min(n - 1, i + 1)] * fr;
  if (p && e.sp && e.sp.length) {
    let b = 0;
    for (let k = 0; k < e.sp.length; k++) {
      const s = e.sp[k];
      if (!s || !(s[3] > 0.5)) continue;
      const d = Math.hypot(s[0] - p[0], s[1] - p[1], s[2] - p[2]),
        q = e01((d - s[3]) / (s[3] * 0.45 - s[3])),
        v = q * q * (3 - 2 * q);
      if (v > b) b = v;
    }
    r *= 1 - 0.92 * b;
  }
  return e01(r);
}

// ---------- density of algae: the tufts the reef really draws (REEF_DETAILS), added up in a grid in the plane of the wall x–y.
// The level of algae by depth is multiplied by it: almost nothing on bare stone and under overhangs, most where the tufts are dense.
const LENS_DENS = { x: -44, y: -124, w: 54, h: 87, k: 2 };
function lensDensity(tufts = REEF_DETAILS) {
  const { x, y, w, h, k } = LENS_DENS,
    m = new Float32Array(w * h);
  for (const t of tufts) {
    const a = (t.p[0] - x) / k - 0.5,
      b = (t.p[1] - y) / k - 0.5;
    for (let j = Math.floor(b) - 1; j <= Math.floor(b) + 2; j++)
      for (let i = Math.floor(a) - 1; i <= Math.floor(a) + 2; i++)
        if (i >= 0 && j >= 0 && i < w && j < h) m[j * w + i] += Math.exp(-((i - a) ** 2 + (j - b) ** 2) / 1.1);
  }
  const filled = [...m].filter((v) => v > 0.05).sort((a, b) => a - b),
    ceiling = filled[Math.floor(filled.length * 0.92)] || 1;
  return m.map((v) => Math.min(1, v / ceiling));
}
// ---------- shapes of corals: distance fields from collisions (collisions.js) one after another in one texture, four nodes per texel.
// By them the lens tells a coral from the rock it grows on.
const LENS_SHAPE_W = 512,
  lensShapes = { from: {}, n: 0 };
for (const kind of ['coral', ...Object.keys(DATA.tv)]) {
  if (kind == 'anemone') continue; // the anemone is not a coral and is drawn only after the lens
  lensShapes.from[kind] = lensShapes.n;
  lensShapes.n += Math.ceil(coralField(kind).D.length / 4);
}
const LENS_SHAPE_H = Math.ceil(lensShapes.n / LENS_SHAPE_W),
  lensTShape = tex(LENS_SHAPE_W, LENS_SHAPE_H, gl.RGBA32F, gl.RGBA, gl.FLOAT, { near: 1 });
function lensUploadShapes() {
  const d = new Float32Array(LENS_SHAPE_W * LENS_SHAPE_H * 4);
  for (const kind in lensShapes.from) {
    const D = coralField(kind).D,
      o = lensShapes.from[kind] * 4;
    for (let i = 0; i < D.length; i++) d[o + i] = D[i] / FIELD_D;
  }
  gl.bindTexture(gl.TEXTURE_2D, lensTShape);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LENS_SHAPE_W, LENS_SHAPE_H, gl.RGBA, gl.FLOAT, d);
}
const lensTDens = tex(LENS_DENS.w, LENS_DENS.h, gl.RGBA32F, gl.RGBA, gl.FLOAT, { near: 1 });
// both are uploaded only when a coloured lens is first switched on
let lensUploaded = false;
function lensUpload() {
  if (lensUploaded) return;
  lensUploaded = true;
  lensUploadShapes();
  const m = lensDensity(),
    d = new Float32Array(m.length * 4);
  m.forEach((v, i) => (d[i * 4] = v));
  gl.bindTexture(gl.TEXTURE_2D, lensTDens);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LENS_DENS.w, LENS_DENS.h, gl.RGBA, gl.FLOAT, d);
}

// ---------- the layer of a coloured lens: it only colours the finished picture by depth and world position, it does not draw the reef again.
// It takes light and shadow from the stored pictures of the reef (uZ0, uW0), so that the structure stays visible under the colour.
const lensOverlayFs =
  HL +
  `in vec2 q;
out vec4 o;
uniform sampler2D uDepth,uHa,uHb,uZ0,uW0,uBumps,uCoral,uShape;
uniform mat4 uIVP,uVPa,uVPb;
uniform vec4 uRs[3],uPatches[8];
uniform float uLens,uStrength,uPr,uOs,uCount;
${lensRampGlsl('lensColorHealth', LENS_LOOK.health.colors)}
${lensRampGlsl('lensColorAlgae', LENS_LOOK.algae.colors)}
float lensAlgae(vec3 p){
  float x=clamp((56.-p.y)/19.-.5,0.,10.99);
  int i=int(x);
  float r=mix(uRs[i>>2][i&3],uRs[(i+1)>>2][(i+1)&3],fract(x)),b=0.;
  for(int k=0;k<8;k++){
    vec4 s=uPatches[k];
    if(s.w>.5)b=max(b,smoothstep(s.w,s.w*.45,distance(p,s.xyz)));
  }
  return clamp(r*(1.-.92*b),0.,1.);
}
float lensCell(ivec2 i){
  return texelFetch(uBumps,clamp(i,ivec2(0),ivec2(${LENS_DENS.w - 1},${LENS_DENS.h - 1})),0).r;
}
float lensDens(vec2 p){
  vec2 g=(p-vec2(${LENS_DENS.x}.,${LENS_DENS.y}.))/${LENS_DENS.k}.-.5,i=floor(g),f=g-i;
  ivec2 a=ivec2(i);
  return mix(mix(lensCell(a),lensCell(a+ivec2(1,0)),f.x),mix(lensCell(a+ivec2(0,1)),lensCell(a+ivec2(1,1)),f.x),f.y);
}
// distance of point x (in grid steps) from the surface of a coral; n = dimensions of the field, from = where it starts in the texture
float lensNode(ivec3 i,ivec3 n,int fromV){
  int k=(i.z*n.y+i.y)*n.x+i.x;
  return texelFetch(uShape,ivec2((fromV+k/4)%${LENS_SHAPE_W},(fromV+k/4)/${LENS_SHAPE_W}),0)[k%4];
}
float lensFrom(vec3 x,ivec3 n,int fromV){
  ivec3 i=ivec3(floor(x));
  if(i.x<0||i.y<0||i.z<0||i.x>=n.x-1||i.y>=n.y-1||i.z>=n.z-1)return 9.;
  vec3 f=x-vec3(i);
  float s=0.;
  for(int k=0;k<8;k++){
    ivec3 e=ivec3(k&1,(k>>1)&1,k>>2);
    vec3 w=mix(1.-f,f,vec3(e));
    s+=w.x*w.y*w.z*lensNode(i+e,n,fromV);
  }
  return s;
}
// is the point really visible in the stored picture of the reef? Where not, water is drawn instead and the colour does not belong there
float lensSee(sampler2D h,vec4 k,vec2 a){
  vec2 g=smoothstep(vec2(0.),vec2(.03),min(a,1.-a));
  float z=35200./(2208.-(textureLod(h,a,0.).r*2.-1.)*2192.);
  return k.w<1.?0.:g.x*g.y*(1.-smoothstep(.05,.12,abs(k.w-z)/k.w));
}
float lensBrightness(vec2 a,vec2 b,float k){
  vec3 c=mix(textureLod(uZ0,a,0.).rgb,textureLod(uW0,b,0.).rgb,k);
  return sqrt(max(dot(c,vec3(.3,.55,.15)),0.));
}
void main(){
  float z=textureLod(uDepth,q,0.).r;
  if(z>=.99999){o=vec4(0.);return;}
  vec4 h=uIVP*vec4(q*2.-1.,z*2.-1.,1.);
  vec3 p=h.xyz/h.w;
  float zd=0.,naK=0.;
  int howMany=int(uCount+.5);
  for(int i=0;i<${LENS_MAX_CORALS};i++){
    if(i>=howMany)break;
    vec4 k=texelFetch(uCoral,ivec2(3,i),0);
    if(distance(p,k.xyz)>k.w)continue;
    vec4 w=vec4(p,1.),e=texelFetch(uCoral,ivec2(4,i),0);
    float l=lensFrom(vec3(dot(texelFetch(uCoral,ivec2(0,i),0),w),dot(texelFetch(uCoral,ivec2(1,i),0),w),dot(texelFetch(uCoral,ivec2(2,i),0),w)),
      ivec3(int(e.y),int(e.z),int(e.w)),int(texelFetch(uCoral,ivec2(5,i),0).x));
    float m=1.-smoothstep(.35,.95,l);
    if(m>naK){naK=m;zd=e.x;}
  }
  float a=naK;
  vec3 c=lensColorHealth(zd);
  if(uLens>1.5){
    float r=lensAlgae(p),
      sk=clamp(r*(.12+1.35*lensDens(p.xy)),0.,1.),
      ko=smoothstep(.40,.90,r)*.8+r*.12; // a living coral does not let algae in, it gets overgrown only at a large excess
    a=1.;
    c=lensColorAlgae(mix(sk,ko,naK));
  }
  // the distant background disappears in the water together with the colour
  a*=(1.-smoothstep(1.35,2.1,distance(p,uEye)/uOs))*smoothstep(-52.,-28.,p.z);
  vec4 A=uVPa*vec4(p,1.),B=uVPb*vec4(p,1.);
  vec2 ua=A.xy/A.w*.5+.5,ub=B.xy/B.w*.5+.5;
  a*=1.-min(1.,wholeMask(p)/.45);
  a*=max(lensSee(uHa,A,ua),lensSee(uHb,B,ub));
  float k=smoothstep(0.,1.,uPr),j=lensBrightness(ua,ub,k),s=0.;
  for(int i=0;i<8;i++){
    float f=float(i)*.7854;
    vec2 v=vec2(cos(f),sin(f)*1.2)*(i%2==0?.018:.04);
    s+=lensBrightness(ua+v,ub+v,k)*.125;
  }
  float st=clamp(mix(1.,j/max(s,.02),.85),.35,1.5)*mix(.45,1.,smoothstep(.04,.45,s));
  o=vec4(min(c*st,vec3(1.)),a*uStrength);
}`;
const pLens = prog(VQ, lensOverlayFs, 'lens');
AHEAD.push(pLens);

// One coral = 24 numbers: three rows of the conversion from the world to the grid of its shape, the centre with the radius, the health with the grid dimensions
// and the start of the shape in the texture. Only corals in the shot are sent.
const lensCoralArray = new Float32Array(LENS_MAX_CORALS * 24),
  lensTCoral = tex(6, LENS_MAX_CORALS, gl.RGBA32F, gl.RGBA, gl.FLOAT, { near: 1 }),
  lensAlgaeArray = new Float32Array(12),
  lensPatchArray = new Float32Array(32);
let lensHowMany = 0;
const lensInShot = (s, r) => {
  const w = VP[3] * s[0] + VP[7] * s[1] + VP[11] * s[2] + VP[15];
  if (w < -r) return false;
  for (const i of [0, 1]) {
    const v = VP[i] * s[0] + VP[4 + i] * s[1] + VP[8 + i] * s[2] + VP[12 + i];
    if (Math.abs(v) > w + r * (1 + Math.hypot(VP[i], VP[4 + i], VP[8 + i]))) return false;
  }
  return true;
};
function lensFillArray(id, e = ECO) {
  refreshColliders();
  lensHowMany = 0;
  for (const { c, P, M, k, s, r } of COLLIDERS) {
    if (lensHowMany >= LENS_MAX_CORALS) break;
    if (!lensInShot(s, r)) continue;
    const o = lensHowMany++ * 24,
      f = 1 / (k * k * P.h);
    for (let j = 0; j < 3; j++) {
      const m = M.slice(j * 4, j * 4 + 3);
      for (let i = 0; i < 3; i++) lensCoralArray[o + j * 4 + i] = m[i] * f;
      lensCoralArray[o + j * 4 + 3] = -(m[0] * M[12] + m[1] * M[13] + m[2] * M[14]) * f - P.a[j] / P.h;
    }
    lensCoralArray.set([...s, r, lensCoralHealth(c, e), P.nx, P.ny, P.nz, lensShapes.from[c.kind]], o + 12);
  }
  if (id == 'algae') {
    for (let i = 0; i < 12; i++) lensAlgaeArray[i] = e.r ? e.r[i] || 0 : 0;
    lensPatchArray.fill(0);
    const sp = e.sp || [];
    for (let i = 0; i < 8 && i < sp.length; i++) {
      const s = sp[i];
      if (!s) continue;
      lensPatchArray[i * 4] = s[0];
      lensPatchArray[i * 4 + 1] = s[1];
      lensPatchArray[i * 4 + 2] = s[2];
      lensPatchArray[i * 4 + 3] = s[3];
    }
  }
}
function lensLayer(id) {
  lensFillArray(id);
  gl.bindTexture(gl.TEXTURE_2D, lensTCoral);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 6, LENS_MAX_CORALS, gl.RGBA, gl.FLOAT, lensCoralArray);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const V = layers(),
    v = V[V.length - 1];
  post(null, W, Hh, pLens, {
    uDepth: R.pd,
    uIVP: IVP,
    uEye: EYE,
    uZoomOut: zoomOutFactor(),
    uHa: v ? v.a.d : R.pd,
    uHb: v ? v.b.d : R.pd,
    uZ0: v ? v.a.v0 : T_NONE,
    uW0: v ? v.b.v0 : T_NONE,
    uVPa: v ? v.a.VP : VP,
    uVPb: v ? v.b.VP : VP,
    uPr: v ? v.q : 0,
    uOs: SHARP_RANGE != 77 ? Math.max(SHARP_RANGE, 40) : sharpnessWhole().uOs,
    uBumps: lensTDens,
    uCoral: lensTCoral,
    uShape: lensTShape,
    uCount: lensHowMany,
    uRs: lensAlgaeArray,
    uPatches: lensPatchArray,
    uLens: id == 'health' ? 1 : 2,
    uStrength: LENS_LOOK[id].power,
  });
  gl.disable(gl.BLEND);
}
// the layer is drawn only while a coloured lens is on; without a lens nothing happens
function lensDraw() {
  const id = lensActive;
  if (id != 'health' && id != 'algae') return false;
  if (!W || !Hh || !R || !R.pd) return false;
  lensUpload();
  lensLayer(id);
  return true;
}
// the program is warmed up like pAbove: on WebGPU the pipeline is recorded during loading and is not created at run time
{
  const noTask = () => {};
  noTask.recording = () => lensLayer('health');
  SKINS_LATER.push(noTask);
}

// The patterns of lines and end marks can be told apart even without colours (different dashes, widths and shapes).
const LENS_STYLES = {
  hunt: { color: '#ff8c42', tl: 3, samplerFor: '', mark: 'arrow' },
  cleaning: { color: '#5fe3d0', tl: 2.5, samplerFor: '9 6', mark: 'circle' },
  shelter: { color: '#ffd84d', tl: 2.2, samplerFor: '10 4 2 4', mark: 'crossbar' },
  spores: { color: '#d4bfff', tl: 2.4, samplerFor: '2.5 5.5', mark: 'triple' },
};
const LENS_ORDER = ['hunt', 'cleaning', 'shelter', 'spores'];
const LENS_MAX_LINES = 5, // at most a handful of lines at once
  LENS_MAX_CAND = 24,
  LENS_SVG_NS = 'http://www.w3.org/2000/svg';

// Arrays prepared in advance: nothing new is allocated while drawing a frame.
const lensNewItem = () => ({ type: '', pr: 0, from: null, at: null, op: 1, active: false, source: '' });
const lensCand = Array.from({ length: LENS_MAX_CAND }, lensNewItem);
const lensPick = Array.from({ length: LENS_MAX_LINES }, () => ({
  type: '',
  ax: 0,
  ay: 0,
  bx: 0,
  by: 0,
  op: 1,
}));
const lensSchool = [null, null, null, null, null, null];
const lensPatch = [0, 0],
  lensPb = [0, 0];
const lensStateEmpty = { hunt: false, cleaning: false, shelter: false, spores: false };
const lensActiveTypes = { hunt: false, cleaning: false, shelter: false, spores: false };
const lensWrite = (plan, type, pr, from, whereTo, op, active, source) => {
  plan.type = type;
  plan.pr = pr;
  plan.from = from;
  plan.at = whereTo;
  plan.op = op;
  plan.active = active;
  plan.source = source;
};

// World position of a creature (a fish or the moray); null if it does not exist right now or has been eaten.
function lensPosition(creature) {
  if (!creature || creature.eaten) return null;
  if (creature.eel) return creature.hl || creature.p || null;
  return creature.p || null;
}

// Real visibility of an animal: it must not be off the reef, hidden by the slider or eaten.
function lensVisible(creature) {
  if (!creature || creature.eaten || creature.outside || creature.leaving) return false;
  if (creature.eel) return typeof ECO == 'undefined' || !ECO.n || ECO.n.morays >= 0.3;
  return typeof concealed != 'function' || !concealed(creature);
}

// Projection of a world point to CSS pixels on the canvas (PL.w × PL.h).
function lensProject(p, out) {
  if (!p || !VP) return false;
  const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  if (w <= 1) return false;
  const nx = (VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w;
  const ny = (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w;
  out[0] = (nx * 0.5 + 0.5) * PL.w;
  out[1] = (0.5 - ny * 0.5) * PL.h;
  return true;
}

// Finds the nearest real threat for a frightened fish (needsOf(F).reason == 'predator').
function lensThreatFor(F) {
  const fp = lensPosition(F);
  if (!fp) return null;
  if (HUNT && HUNT.D && HUNT.phase != 'outside' && HUNT.phase != 'swallows' && lensVisible(HUNT.D)) {
    const dp = lensPosition(HUNT.D);
    if (dp && dist(dp, fp) < 55) return HUNT.D;
  }
  let best = null,
    nd = 35;
  for (let i = 0; i < FISH.length; i++) {
    const G = FISH[i];
    if (!G.predatory || G === F || !lensVisible(G)) continue;
    const d = dist(G.p, fp);
    if (d < nd) {
      nd = d;
      best = G;
    }
  }
  if (MORAY && !MORAY.isHidden && MORAY !== F && lensVisible(MORAY)) {
    const d = dist(MORAY.hl, fp);
    if (d < nd) best = MORAY;
  }
  return best;
}

const lensHasPair = (target, n, a, b) => {
  for (let i = 0; i < n; i++) {
    const x = target[i];
    if ((x.from === a && x.at === b) || (x.from === b && x.at === a)) return true;
  }
  return false;
};

// Builds the list of live relations that really exist (without DOM and allocations), sorted by importance.
function lensRelationsCollect(target = lensCand, max = LENS_MAX_CAND) {
  let n = 0;
  const add = (type, pr, from, whereTo, op, active, source) => {
    if (n >= max || !from || !whereTo || from === whereTo || lensHasPair(target, n, from, whereTo)) return;
    lensWrite(target[n++], type, pr, from, whereTo, op, active, source);
  };

  // 1) HUNT: a predator hunting a particular prey right now
  if (HUNT && HUNT.D && HUNT.K && HUNT.phase != 'outside' && !HUNT.K.eaten && !HUNT.K.outside) {
    const okD = HUNT.D.eel ? lensVisible(HUNT.D) && (!HUNT.D.isHidden || HUNT.phase == 'back') : lensVisible(HUNT.D);
    if (okD) {
      const active = HUNT.phase == 'strike' || HUNT.phase == 'press' || HUNT.phase == 'swallows' || HUNT.phase == 'back';
      add('hunt', active ? 105 : 100, HUNT.D, HUNT.K, active ? 1 : 0.9, active, 'HUNT');
    }
  }

  // 2) CALM: the cleaner wrasse and the fish at the cleaning station (or on its way to it)
  if (CALM && CALM.F && typeof CLEANER == 'function') {
    const C = CLEANER();
    if (C && lensVisible(C) && lensVisible(CALM.F))
      add('cleaning', CALM.arrived ? 95 : 85, C, CALM.F, CALM.arrived ? 1 : 0.72, !!CALM.arrived, 'CALM');
  }

  // 3) CHASE + needsOf(F): defending algae between neighbours (one fish chases another away)
  if (
    CHASE &&
    CHASE.A &&
    CHASE.G &&
    CHASE.A.chase == 'hunting' &&
    CHASE.G.chase == 'flee' &&
    lensVisible(CHASE.A) &&
    lensVisible(CHASE.G)
  ) {
    add('spores', 72, CHASE.A, CHASE.G, 0.92, true, 'needs');
  }

  // 4) needsOf(F): single fish that hide or flee from a predator
  if (typeof needsOf == 'function') {
    for (let i = 0; i < FISH.length && n < max; i++) {
      const F = FISH[i];
      if (F.predatory || !lensVisible(F) || (HUNT && HUNT.K === F)) continue;
      const pf = needsOf(F);
      if (!pf || pf.reason != 'predator' || (pf.state != 'flee' && pf.state != 'cover')) continue;
      const H_ = lensThreatFor(F);
      if (!H_) continue;
      add(
        'shelter',
        (pf.state == 'flee' ? 60 : 50) + (pf.needs.fear || 0) * 5,
        F,
        H_,
        pf.state == 'flee' ? 0.95 : 0.85,
        true,
        'needs',
      );
    }

    // At most one most threatened member of every school, so that the picture is not flooded with lines.
    for (let j = 0; j < SCHOOLS.length && n < max; j++) {
      const h = SCHOOLS[j];
      if (j < lensSchool.length) lensSchool[j] = null;
      let bestF = null,
        bestH = null,
        bestS = -1,
        bestState = '';
      for (let i = 0; i < h.F.length; i++) {
        const F = h.F[i];
        if (F.outside || F.gone || F.eaten || (HUNT && HUNT.K === F)) continue;
        const pf = needsOf(F);
        if (!pf || pf.reason != 'predator' || (pf.state != 'flee' && pf.state != 'cover' && pf.state != 'school')) continue;
        const H_ = lensThreatFor(F);
        if (!H_) continue;
        const d = dist(lensPosition(H_), F.p);
        const s = (pf.needs.fear || 0) * 10 - d * 0.1;
        if (s > bestS) {
          bestS = s;
          bestF = F;
          bestH = H_;
          bestState = pf.state;
        }
      }
      if (bestF && bestH) {
        if (j < lensSchool.length) lensSchool[j] = bestF;
        add('shelter', (bestState == 'flee' ? 58 : 48) + Math.max(0, bestS) * 0.3, bestF, bestH, 0.88, true, 'needs');
      }
    }
  }

  // Sorting in place by importance (without creating a new array).
  for (let i = 1; i < n; i++) {
    const tmp = target[i];
    let k = i - 1;
    while (k >= 0 && target[k].pr < tmp.pr) {
      target[k + 1] = target[k];
      k--;
    }
    target[k + 1] = tmp;
  }
  return n;
}

// ---------- styles and the overlay layer (created only when first switched on or attached to #research-panel)
const LENS_CSS = `
#lens-layer{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:7;overflow:hidden}
.duo #lens-layer{position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}
#lens-ui{position:fixed;inset:0;pointer-events:none;z-index:9;color:#eef8fa;font:13px/18px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.duo #lens-ui{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#lens-ui[hidden],#lens-layer[hidden],#lens-ui [hidden],#lens-legend[hidden],#lens-legend [hidden]{display:none!important}
.lens-box{position:absolute;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));display:grid;gap:8px;max-width:min(240px,calc(100% - 24px));pointer-events:none}
.lens-box.lens-low{top:auto;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 146px);max-width:min(230px,calc(100% - 24px))}
@media(max-height:480px){.lens-box.lens-low{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 130px)}}
.lens-prep{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:18px;pointer-events:auto;background:rgba(7,34,48,.76);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(214,242,248,.18),0 6px 20px rgba(0,12,24,.28)}
.lens-prep button{font:inherit;font-size:12.5px;line-height:1;font-weight:500;min-height:44px;min-width:44px;padding:0 12px;border:0;border-radius:16px;background:none;color:rgba(226,243,247,.84);cursor:pointer;touch-action:manipulation;transition:background-color .16s,color .16s}
.lens-prep button[aria-checked=true]{background:#eef8fa;color:#07344a;font-weight:600}
.lens-prep button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#lens-legend{display:grid;gap:5px;padding:10px 12px;border-radius:16px;pointer-events:none;background:rgba(7,34,48,.76);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(214,242,248,.18),0 6px 20px rgba(0,12,24,.28)}
#lens-legend .c-above{font-size:11.5px;line-height:14px;font-weight:600;letter-spacing:.02em;color:rgba(226,243,247,.76);margin-bottom:1px}
#lens-legend ul{list-style:none;margin:0;padding:0;display:grid;gap:4px}
#lens-legend li{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:16px;opacity:.62;transition:opacity .18s}
#lens-legend li[data-is="1"]{opacity:1;font-weight:600}
#lens-legend svg{width:34px;height:14px;flex:none;overflow:visible}
#lens-legend .c-colored{display:grid;gap:4px}
#lens-legend .c-band{height:12px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(214,242,248,.22)}
#lens-legend .c-ends{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;line-height:15px;color:rgba(226,243,247,.82)}
#lens-empty{font-size:11.5px;line-height:15px;color:rgba(226,243,247,.72);margin-top:2px}
.lens-label{font:600 11px/1 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-anchor:middle;dominant-baseline:central}
#research-panel .lens-prep{display:flex;width:100%;box-sizing:border-box;justify-content:flex-start}
#research-panel #lens-legend{order:2;width:100%;box-sizing:border-box;flex:none;padding:0 2px;background:none;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:none;border:0}
#research-panel #lens-legend ul{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px}
#lens-legend .c-grazing{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:16px}
#lens-legend .c-grazing svg{width:16px;height:16px}
#research-panel .lens-prep button{flex:1 1 auto;text-align:center}
@media(max-width:420px){#lens-legend{padding:8px 10px;gap:3px}#lens-legend li{font-size:12px}}
@media(prefers-reduced-motion:reduce){#lens-ui *,#lens-layer *{transition-duration:.01s!important;animation:none!important}}
@media(prefers-reduced-transparency:reduce){.lens-prep,#lens-legend{background:#092a3b;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.4)}}
`;

let lensCss = null,
  lensSvg = null,
  lensUi = null,
  lensBox = null,
  lensLegend = null,
  lensLegendTitle = null,
  lensLegendUl = null,
  lensColored = null,
  lensColoredStripe = null,
  lensColoredL = null,
  lensColoredR = null,
  lensLegendGrazing = null,
  lensGrazingSlots = [],
  lensEmpty = null,
  lensSwitch = null,
  lensHost = null,
  lensSlots = [],
  lensLegendRows = {},
  lensActive = '',
  lensLastV = 0,
  lensLastH = 0,
  lensWasEmpty = null;

function lensElSvg(tag, attrMap = {}) {
  const el = document.createElementNS(LENS_SVG_NS, tag);
  for (const k in attrMap) el.setAttribute(k, attrMap[k]);
  return el;
}

function lensEnsureCss() {
  if (lensCss) return;
  lensCss = document.createElement('style');
  lensCss.id = 'lens-css';
  lensCss.textContent = LENS_CSS;
  document.head.append(lensCss);
}

function lensEnsureUi() {
  lensEnsureCss();
  if (!lensUi) {
    lensUi = document.createElement('div');
    lensUi.id = 'lens-ui';
    lensUi.hidden = true;
    lensBox = document.createElement('div');
    lensBox.className = 'lens-box';
    lensUi.append(lensBox);
    document.body.append(lensUi);
  }
  if (!lensSvg) {
    lensSvg = lensElSvg('svg', { id: 'lens-layer', 'aria-hidden': 'true' });
    lensSvg.setAttribute('hidden', '');
    lensSlots = [];
    for (let i = 0; i < LENS_MAX_LINES; i++) {
      const g = lensElSvg('g');
      g.setAttribute('display', 'none');
      const rim = lensElSvg('path', { fill: 'none', stroke: 'rgba(3,18,28,.76)', 'stroke-linecap': 'round' });
      const line = lensElSvg('path', { fill: 'none', 'stroke-linecap': 'round' });
      const source = lensElSvg('circle', { r: '4', stroke: 'rgba(3,18,28,.85)', 'stroke-width': '1.8' });
      const mark = lensElSvg('path', { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      const labelG = lensElSvg('g', { display: 'none' });
      const labelR = lensElSvg('rect', { rx: '8', ry: '8', fill: 'rgba(3,18,28,.82)', stroke: 'rgba(226,243,247,.25)', 'stroke-width': '1' });
      const labelTxt = lensElSvg('text', { class: 'lens-label', fill: '#eef8fa' });
      labelG.append(labelR, labelTxt);
      g.append(rim, line, source, mark, labelG);
      lensSvg.append(g);
      lensSlots.push({
        g,
        rim,
        line,
        source,
        mark,
        labelG,
        labelR,
        labelTxt,
        labelW: 56,
        type: '',
        visibleNow: false,
        ax: -1e5,
        ay: -1e5,
        bx: -1e5,
        by: -1e5,
        op: -1,
        labelVisible: false,
      });
    }
    for (let i = 0; i < 3; i++) {
      const g = lensElSvg('g', { display: 'none' }),
        txt = lensT('grazing'),
        w = Math.round(txt.length * 7 + 16),
        labelTxt = lensElSvg('text', { class: 'lens-label', fill: '#eef8fa', y: '31' });
      labelTxt.textContent = txt;
      g.append(
        lensElSvg('circle', { r: '17', fill: 'none', stroke: 'rgba(3,18,28,.7)', 'stroke-width': '5' }),
        lensElSvg('circle', { r: '17', fill: 'none', stroke: '#fff', 'stroke-width': '2.4' }),
        lensElSvg('rect', { rx: '8', ry: '8', x: String(-w / 2), y: '21.5', width: String(w), height: '19', fill: 'rgba(3,18,28,.82)' }),
        labelTxt,
      );
      lensSvg.append(g);
      lensGrazingSlots.push(g);
    }
    document.body.append(lensSvg);
  }
  if (!lensLegend) {
    lensLegend = document.createElement('div');
    lensLegend.id = 'lens-legend';
    lensLegend.setAttribute('role', 'region');
    lensLegend.setAttribute('aria-label', lensT('legend'));
    lensLegend.hidden = true;
    const above = document.createElement('div');
    above.className = 'c-above';
    above.textContent = lensT('legend');
    lensLegendTitle = above;
    const ul = document.createElement('ul');
    lensLegendUl = ul;
    lensLegendRows = {};
    for (const k of LENS_ORDER) {
      const s = LENS_STYLES[k];
      const li = document.createElement('li');
      li.dataset.is = '0';
      const sw = lensElSvg('svg', { viewBox: '0 0 34 14', 'aria-hidden': 'true' });
      const itemOutline = lensElSvg('line', {
        x1: '2',
        y1: '7',
        x2: '24',
        y2: '7',
        stroke: 'rgba(3,18,28,.8)',
        'stroke-width': String(s.tl + 2),
        'stroke-linecap': 'round',
      });
      const itemLine = lensElSvg('line', {
        x1: '2',
        y1: '7',
        x2: '24',
        y2: '7',
        stroke: s.color,
        'stroke-width': String(s.tl),
        'stroke-linecap': 'round',
      });
      if (s.samplerFor) itemLine.setAttribute('stroke-dasharray', s.samplerFor);
      sw.append(itemOutline, itemLine);
      if (s.mark == 'arrow')
        sw.append(
          lensElSvg('path', {
            d: 'M21 2.5 L31 7 L21 11.5 Z',
            fill: s.color,
            stroke: 'rgba(3,18,28,.85)',
            'stroke-width': '1.2',
            'stroke-linejoin': 'round',
          }),
        );
      else if (s.mark == 'circle')
        sw.append(
          lensElSvg('circle', {
            cx: '27',
            cy: '7',
            r: '4',
            fill: 'rgba(7,34,48,.85)',
            stroke: s.color,
            'stroke-width': '2.2',
          }),
        );
      else if (s.mark == 'crossbar')
        sw.append(
          lensElSvg('path', {
            d: 'M28 2 L28 12 M24 3.5 L20 7 L24 10.5',
            fill: 'none',
            stroke: s.color,
            'stroke-width': '2.2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        );
      else
        sw.append(
          lensElSvg('path', {
            d: 'M21 2.5 L31 7 L21 11.5 Z',
            fill: 'rgba(7,34,48,.85)',
            stroke: s.color,
            'stroke-width': '2',
            'stroke-linejoin': 'round',
          }),
        );
      const sp = document.createElement('span');
      sp.textContent = lensT(k);
      li.append(sw, sp);
      ul.append(li);
      lensLegendRows[k] = li;
    }
    lensColored = document.createElement('div');
    lensColored.className = 'c-colored';
    lensColored.hidden = true;
    lensColoredStripe = document.createElement('div');
    lensColoredStripe.className = 'c-band';
    const ends = document.createElement('div');
    ends.className = 'c-ends';
    lensColoredL = document.createElement('span');
    lensColoredR = document.createElement('span');
    ends.append(lensColoredL, lensColoredR);
    lensLegendGrazing = document.createElement('div');
    lensLegendGrazing.className = 'c-grazing';
    const smallRing = lensElSvg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' });
    smallRing.append(
      lensElSvg('circle', { cx: '8', cy: '8', r: '6', fill: 'none', stroke: 'rgba(3,18,28,.8)', 'stroke-width': '4' }),
      lensElSvg('circle', { cx: '8', cy: '8', r: '6', fill: 'none', stroke: '#fff', 'stroke-width': '2' }),
    );
    const grazeT = document.createElement('span');
    grazeT.textContent = lensT('grazing');
    lensLegendGrazing.append(smallRing, grazeT);
    lensColored.append(lensColoredStripe, ends, lensLegendGrazing);
    lensEmpty = document.createElement('div');
    lensEmpty.id = 'lens-empty';
    lensEmpty.setAttribute('aria-live', 'polite');
    lensEmpty.textContent = lensT('nothing');
    lensEmpty.hidden = true;
    lensLegend.append(above, ul, lensColored, lensEmpty);
    lensBox.append(lensLegend);
  }
}

function lensEnsureSwitch() {
  lensEnsureUi();
  if (lensSwitch) return lensSwitch;
  lensSwitch = document.createElement('div');
  lensSwitch.className = 'lens-prep';
  lensSwitch.setAttribute('role', 'radiogroup');
  lensSwitch.setAttribute('aria-label', lensT('group'));
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel'])
    lensSwitch.addEventListener(e, (x) => x.stopPropagation());
  lensSwitch.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k == 'Escape') return;
    e.stopPropagation();
    const buttons = [...lensSwitch.querySelectorAll('button[data-lens]')];
    if (!buttons.length) return;
    const i = buttons.indexOf(document.activeElement);
    let j = -1;
    if (k == 'ArrowRight' || k == 'ArrowDown') j = (i + 1) % buttons.length;
    else if (k == 'ArrowLeft' || k == 'ArrowUp') j = (i - 1 + buttons.length) % buttons.length;
    else if (k == 'Home') j = 0;
    else if (k == 'End') j = buttons.length - 1;
    if (j >= 0) {
      e.preventDefault();
      buttons[j].focus();
      lensSet(buttons[j].dataset.lens);
    }
  });
  lensRebuildSwitch();
  return lensSwitch;
}

function lensRebuildSwitch() {
  if (!lensSwitch) return;
  lensSwitch.innerHTML = '';
  const activeId = lensActive || 'none';
  for (const def of LENS_REGISTRY) {
    if (!def.available) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.lens = def.id;
    const is = def.id == activeId;
    b.setAttribute('aria-checked', is ? 'true' : 'false');
    b.tabIndex = is ? 0 : -1;
    b.textContent = lensT(def.title);
    b.setAttribute('aria-label', lensT(def.description || def.title));
    b.onclick = () => lensSet(def.id);
    lensSwitch.append(b);
  }
}

function lensSyncSwitch() {
  if (!lensSwitch) return;
  const activeId = lensActive || 'none';
  const buttons = lensSwitch.querySelectorAll('button[data-lens]');
  for (let i = 0; i < buttons.length; i++) {
    const b = buttons[i],
      is = b.dataset.lens == activeId;
    b.setAttribute('aria-checked', is ? 'true' : 'false');
    b.tabIndex = is ? 0 : -1;
  }
}

const lensFindPanel = () => {
  const el = document.getElementById('research-panel');
  return el && el.id == 'research-panel' ? el : null;
};

// Attaches the switch to the element #research-panel (created by task #56), or to #lenses-ui when testing with #relations.
function lensAttach(el) {
  const target = el || lensFindPanel();
  let ok = false;
  if (target && target.append) {
    lensHost = target;
    const prep = lensEnsureSwitch();
    if (prep.parentNode !== target) target.append(prep);
    ok = true;
  } else {
    if (lensHost && !lensHost.isConnected) lensHost = null;
    if (LENS_HASH && lensBox) {
      const prep = lensEnsureSwitch();
      if (prep.parentNode !== lensBox) lensBox.insertBefore(prep, lensBox.firstChild);
      ok = true;
    }
  }
  if (lensUi) lensUi.hidden = !(lensActive || (lensSwitch && lensSwitch.parentNode === lensBox));
  lensPlaceLegend();
  return ok;
}

// The legend belongs to the lens buttons in the panel. When the panel is closed, it stays visible at the bottom above the Tools button,
// at the top left it would cover the values.
function lensPlaceLegend() {
  if (!lensLegend || !lensBox) return;
  const p = lensHost && lensHost.isConnected ? lensHost : null,
    inPanel = !!p && !p.hidden && !document.documentElement.classList.contains('side-hidden'),
    target = inPanel ? p : lensBox;
  lensBox.classList.toggle('lens-low', !!p);
  if (lensLegend.parentNode === target) return;
  if (inPanel && lensSwitch && lensSwitch.parentNode === p) lensSwitch.after(lensLegend);
  else target.append(lensLegend);
}

function lensShowLegends(id) {
  if (!lensLegend) return;
  lensPlaceLegend();
  const colored = id == 'health' || id == 'algae';
  lensLegend.hidden = false;
  if (lensLegendTitle) lensLegendTitle.textContent = lensT(id == 'health' ? 'legendHealth' : id == 'algae' ? 'legendAlgae' : 'legend');
  if (lensLegendUl) lensLegendUl.hidden = colored;
  if (lensColored) lensColored.hidden = !colored;
  if (lensEmpty) lensEmpty.hidden = colored;
  if (colored) {
    const v = LENS_LOOK[id];
    if (lensLegendGrazing) lensLegendGrazing.hidden = id != 'algae';
    if (lensColoredStripe) lensColoredStripe.style.background = `linear-gradient(90deg, ${v.colors.join(', ')})`;
    if (lensColoredL) lensColoredL.textContent = lensT(id == 'health' ? 'weakened' : 'littleAlgae');
    if (lensColoredR) lensColoredR.textContent = lensT(id == 'health' ? 'healthy' : 'muchAlgae');
  }
}

// a fish that is nibbling algae on the rock right now (the same behaviour in ecosystem.js takes from ECO and makes a grazed place)
const lensNibbles = (F) =>
  !NO_ALGAE.has(F.n) &&
  lensVisible(F) &&
  ((!!F.grazing && F.retargetT > 0) || (!!ACTION && ACTION.F === F && ACTION.type == 'nibble' && !!ACTION.a && !ACTION.a.c));
function lensAlgaeStep() {
  if (!lensSvg) return;
  if (PL.w != lensLastV || PL.h != lensLastH) {
    lensLastV = PL.w;
    lensLastH = PL.h;
    lensSvg.setAttribute('viewBox', `0 0 ${PL.w} ${PL.h}`);
  }
  let m = 0;
  for (let i = 0; i < FISH.length && m < lensGrazingSlots.length; i++) {
    const F = FISH[i];
    if (!lensNibbles(F)) continue;
    // the ring belongs to the mouth, that is the place where the algae disappear
    if (!lensProject([0, 1, 2].map((j) => F.p[j] + F.f[j] * F.len), lensPatch)) continue;
    if (lensPatch[0] < 0 || lensPatch[0] > PL.w || lensPatch[1] < 0 || lensPatch[1] > PL.h) continue;
    const g = lensGrazingSlots[m++];
    g.setAttribute('transform', `translate(${lensPatch[0].toFixed(1)} ${lensPatch[1].toFixed(1)})`);
    g.setAttribute('display', '');
  }
  for (; m < lensGrazingSlots.length; m++) lensGrazingSlots[m].setAttribute('display', 'none');
}
function lensColoredOn() {
  lensEnsureUi();
  if (lensActive == 'algae') {
    lensSvg.removeAttribute('hidden');
    lensAlgaeStep();
  } else lensSvg.setAttribute('hidden', '');
  if (lensUi) lensUi.hidden = false;
  lensShowLegends(lensActive);
}

function lensColoredOff() {
  if (lensSvg) lensSvg.setAttribute('hidden', '');
  for (const g of lensGrazingSlots) g.setAttribute('display', 'none');
  if (lensLegend) lensLegend.hidden = true;
  if (lensEmpty) lensEmpty.hidden = true;
  if (lensUi) lensUi.hidden = !(lensSwitch && lensSwitch.parentNode === lensBox);
}

// ---------- drawing the line slots for the "Who eats whom" lens
function lensRelationsOn() {
  lensEnsureUi();
  lensSvg.removeAttribute('hidden');
  lensUi.hidden = false;
  lensShowLegends('relations');
  lensWasEmpty = null;
  lensLastV = lensLastH = 0;
  for (let i = 0; i < lensSlots.length; i++) lensSlots[i].op = -1;
  lensRelationsStep(0);
}

function lensRelationsOff() {
  if (lensSvg) lensSvg.setAttribute('hidden', '');
  if (lensLegend) lensLegend.hidden = true;
  if (lensUi) lensUi.hidden = !(lensSwitch && lensSwitch.parentNode === lensBox);
  for (let i = 0; i < lensSlots.length; i++) {
    const s = lensSlots[i];
    if (s.visibleNow) {
      s.g.setAttribute('display', 'none');
      s.visibleNow = false;
    }
  }
}

function lensSetMark(sl, type, s, bx, by, ux, uy) {
  const nx = -uy,
    ny = ux;
  if (s.mark == 'arrow' || s.mark == 'triple') {
    const lx = bx - ux * 11,
      ly = by - uy * 11;
    sl.mark.setAttribute(
      'd',
      `M${(lx + nx * 5.2).toFixed(1)} ${(ly + ny * 5.2).toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}L${(lx - nx * 5.2).toFixed(1)} ${(ly - ny * 5.2).toFixed(1)}Z`,
    );
  } else if (s.mark == 'circle') {
    const r = 4.6;
    sl.mark.setAttribute(
      'd',
      `M${(bx - r).toFixed(1)} ${by.toFixed(1)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`,
    );
  } else {
    // a bar + an arrow back away from the threat ("hides from")
    const p1x = bx + nx * 6,
      p1y = by + ny * 6,
      p2x = bx - nx * 6,
      p2y = by - ny * 6,
      kx = bx - ux * 8.5,
      ky = by - uy * 8.5,
      cx = bx - ux * 4.5,
      cy = by - uy * 4.5;
    sl.mark.setAttribute(
      'd',
      `M${p1x.toFixed(1)} ${p1y.toFixed(1)}L${p2x.toFixed(1)} ${p2y.toFixed(1)}M${(kx + nx * 4.2).toFixed(1)} ${(ky + ny * 4.2).toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}L${(kx - nx * 4.2).toFixed(1)} ${(ky - ny * 4.2).toFixed(1)}`,
    );
  }
}

function lensRelationsStep() {
  if (!lensSvg) return;
  if (PL.w != lensLastV || PL.h != lensLastH) {
    lensLastV = PL.w;
    lensLastH = PL.h;
    lensSvg.setAttribute('viewBox', `0 0 ${PL.w} ${PL.h}`);
  }
  const count = lensRelationsCollect(lensCand, LENS_MAX_CAND);
  for (let k in lensActiveTypes) lensActiveTypes[k] = false;

  let m = 0;
  for (let i = 0; i < count && m < LENS_MAX_LINES; i++) {
    const r = lensCand[i];
    if (!lensProject(lensPosition(r.from), lensPatch) || !lensProject(lensPosition(r.at), lensPb)) continue;
    const ax = lensPatch[0],
      ay = lensPatch[1],
      bx = lensPb[0],
      by = lensPb[1];
    const margin = 48;
    const aV = ax >= -margin && ax <= PL.w + margin && ay >= -margin && ay <= PL.h + margin;
    const bV = bx >= -margin && bx <= PL.w + margin && by >= -margin && by <= PL.h + margin;
    if (!aV && !bV) continue;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 12) continue;
    const v = lensPick[m++];
    v.type = r.type;
    v.ax = ax;
    v.ay = ay;
    v.bx = bx;
    v.by = by;
    v.op = r.op;
    lensActiveTypes[r.type] = true;
  }

  for (let i = 0; i < LENS_MAX_LINES; i++) {
    const sl = lensSlots[i];
    if (i >= m) {
      if (sl.visibleNow) {
        sl.g.setAttribute('display', 'none');
        sl.visibleNow = false;
      }
      continue;
    }
    const v = lensPick[i],
      s = LENS_STYLES[v.type];
    if (!sl.visibleNow) {
      sl.g.setAttribute('display', '');
      sl.visibleNow = true;
    }
    if (sl.type != v.type) {
      sl.type = v.type;
      sl.rim.setAttribute('stroke-width', String(s.tl + 2.4));
      sl.line.setAttribute('stroke', s.color);
      sl.line.setAttribute('stroke-width', String(s.tl));
      if (s.samplerFor) sl.line.setAttribute('stroke-dasharray', s.samplerFor);
      else sl.line.removeAttribute('stroke-dasharray');
      sl.source.setAttribute('fill', s.color);
      if (s.mark == 'arrow') {
        sl.mark.setAttribute('fill', s.color);
        sl.mark.setAttribute('stroke', 'rgba(3,18,28,.88)');
        sl.mark.setAttribute('stroke-width', '1.4');
      } else if (s.mark == 'crossbar') {
        sl.mark.setAttribute('fill', 'none');
        sl.mark.setAttribute('stroke', s.color);
        sl.mark.setAttribute('stroke-width', '2.5');
      } else {
        sl.mark.setAttribute('fill', 'rgba(7,34,48,.86)');
        sl.mark.setAttribute('stroke', s.color);
        sl.mark.setAttribute('stroke-width', '2.2');
      }
      const txt = lensT(v.type);
      sl.labelTxt.textContent = txt;
      const w = Math.max(46, Math.round(txt.length * 7 + 16));
      sl.labelW = w;
      sl.labelR.setAttribute('width', String(w));
      sl.labelR.setAttribute('height', '19');
      sl.labelR.setAttribute('x', String(-w / 2));
      sl.labelR.setAttribute('y', '-9.5');
    }
    if (Math.abs(sl.op - v.op) > 0.02) {
      sl.op = v.op;
      sl.g.setAttribute('opacity', String(v.op));
    }
    if (
      Math.abs(sl.ax - v.ax) > 0.4 ||
      Math.abs(sl.ay - v.ay) > 0.4 ||
      Math.abs(sl.bx - v.bx) > 0.4 ||
      Math.abs(sl.by - v.by) > 0.4
    ) {
      sl.ax = v.ax;
      sl.ay = v.ay;
      sl.bx = v.bx;
      sl.by = v.by;
      const dx = v.bx - v.ax,
        dy = v.by - v.ay,
        len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len,
        ny = dx / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const bend = Math.min(30, len * 0.14);
      const cx = (v.ax + v.bx) * 0.5 + nx * bend,
        cy = (v.ay + v.by) * 0.5 + ny * bend;
      const padA = Math.min(10, len * 0.16),
        padB = Math.min(12, len * 0.18);
      const saX = cx - v.ax,
        saY = cy - v.ay,
        saL = Math.hypot(saX, saY) || 1;
      const sbX = v.bx - cx,
        sbY = v.by - cy,
        sbL = Math.hypot(sbX, sbY) || 1;
      const x1 = v.ax + (saX / saL) * padA,
        y1 = v.ay + (saY / saL) * padA,
        x2 = v.bx - (sbX / sbL) * padB,
        y2 = v.by - (sbY / sbL) * padB;
      const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      sl.rim.setAttribute('d', d);
      sl.line.setAttribute('d', d);
      sl.source.setAttribute('cx', x1.toFixed(1));
      sl.source.setAttribute('cy', y1.toFixed(1));
      lensSetMark(sl, v.type, s, x2, y2, sbX / sbL, sbY / sbL);
      const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2,
        my = 0.25 * y1 + 0.5 * cy + 0.25 * y2 - 11;
      const vw = PL.vw || PL.w,
        vh = PL.vh || PL.h,
        hw = sl.labelW * 0.5 + 8;
      const showLabel = len >= 104 && mx >= -40 && mx <= vw + 40 && my >= -20 && my <= vh + 20;
      if (showLabel) {
        if (!sl.labelVisible) {
          sl.labelG.setAttribute('display', '');
          sl.labelVisible = true;
        }
        const cmx = Math.max(hw, Math.min(vw - hw, mx)),
          cmy = Math.max(18, Math.min(vh - 18, my));
        sl.labelG.setAttribute('transform', `translate(${cmx.toFixed(1)} ${cmy.toFixed(1)})`);
      } else if (sl.labelVisible) {
        sl.labelG.setAttribute('display', 'none');
        sl.labelVisible = false;
      }
    }
  }

  for (let i = 0; i < LENS_ORDER.length; i++) {
    const k = LENS_ORDER[i],
      is = lensActiveTypes[k];
    if (lensStateEmpty[k] !== is) {
      lensStateEmpty[k] = is;
      lensLegendRows[k].dataset.is = is ? '1' : '0';
    }
  }
  const empty = m === 0;
  if (lensWasEmpty !== empty) {
    lensWasEmpty = empty;
    lensEmpty.hidden = !empty;
  }
}

// ---------- registry of lenses
const LENS_REGISTRY = [
  { id: 'none', title: 'none', description: 'noneText', available: true },
  {
    id: 'relations',
    title: 'relations',
    description: 'relationsText',
    available: true,
    turnOn: lensRelationsOn,
    turnOff: lensRelationsOff,
    step: lensRelationsStep,
  },
  {
    id: 'health',
    title: 'health',
    description: 'healthText',
    available: true,
    turnOn: lensColoredOn,
    turnOff: lensColoredOff,
  },
  {
    id: 'algae',
    title: 'algae',
    description: 'algaeText',
    available: true,
    turnOn: lensColoredOn,
    turnOff: lensColoredOff,
    step: lensAlgaeStep,
  },
];

const lensFind = (id) => {
  for (let i = 0; i < LENS_REGISTRY.length; i++) if (LENS_REGISTRY[i].id == id) return LENS_REGISTRY[i];
  return null;
};

// Public entry for future lenses (e.g. Health, Algae) and their connection to the panel.
function lensRegister(def) {
  const oldPose = lensFind(def.id);
  if (oldPose) Object.assign(oldPose, def);
  else LENS_REGISTRY.push(def);
  lensRebuildSwitch();
}

function lensSet(id) {
  const c = !id || id == 'none' ? null : lensFind(id);
  if (c && !c.available) return false;
  const isNew = c ? c.id : '';
  if (isNew == lensActive) return true;
  if (lensActive) {
    const front = lensFind(lensActive);
    if (front && front.turnOff) front.turnOff();
  }
  lensActive = isNew;
  if (c && c.turnOn) c.turnOn();
  lensSyncSwitch();
  return true;
}

const lensState = () => lensActive || 'none';

function lensStep(dt) {
  if (!lensActive) return;
  const c = lensFind(lensActive);
  if (c && c.step) c.step(dt);
}

window.reefLensLegend = lensPlaceLegend;
// ---------- switching on by #relations / #health / #algae or attaching to #research-panel
const LENS_HASH_ID = ['relations', 'health', 'algae'].find((k) => H.has(k)) || '',
  LENS_HASH = !!LENS_HASH_ID;
if (lensAttach() && LENS_HASH) lensSet(LENS_HASH_ID);
else if (LENS_HASH) {
  lensSet(LENS_HASH_ID);
  lensAttach();
}
if (typeof MutationObserver == 'function' && document.body) {
  new MutationObserver(() => {
    const el = lensFindPanel();
    if (el && el !== lensHost) lensAttach(el);
    else if (!el && lensHost) lensAttach(null);
  }).observe(document.body, { childList: true, subtree: true });
}
if (typeof addEventListener == 'function')
  addEventListener('utes-mode', (e) => {
    if (e && e.detail && e.detail.mode != 'research' && lensActive) lensSet('none');
  });
