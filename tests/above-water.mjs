// Testy pro pohled nad hladinu v Node (bez prohlížeče): překlad GLSL -> WGSL, logika oblohy, přechodu a zvuku.
// Spuštění: node tests/above-water.mjs
import fs from 'fs';
import vm from 'vm';
import assert from 'assert';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cti = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// 1. Překlad shaderů pFin i pNad přes skutečný src/glsl-to-wgsl.js
const ctxWgsl = {};
vm.runInNewContext(
  cti('src/glsl-to-wgsl.js') + '\nthis.glslNaWgsl = glslNaWgsl;',
  ctxWgsl,
  { filename: 'glsl-to-wgsl.js' },
);
const { glslNaWgsl } = ctxWgsl;

const VQ = `#version 300 es
out vec2 q;
void main(){
  q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(q*2.-1.,1.,1.);
}`;

// Získáme GLSL konstanty ze zdrojových souborů (HL, VODA, STIN, HLADINA, FILM, FIN_T, NAD_GLSL)
const ctxGlsl = {
  prog: (v, f, jm) => ({ v, f, jm }),
  VQ,
  PREDEM: [],
  KUZE_POZDEJI: [],
  H: new URLSearchParams(''),
  kam: { x: 0, y: 0, cx: 0, cy: 0 },
  NAHORE: 36,
  kamera: () => {},
  window: {},
};
// Vytáhneme jen šablony shaderů z glsl-common, postprocess a above-water
const glslCommon = cti('src/glsl-common.js');
const postSrc = cti('src/postprocess.js');
const aboveSrc = cti('src/above-water.js');
vm.runInNewContext(
  glslCommon +
    '\n' +
    postSrc +
    '\n' +
    aboveSrc +
    '\nthis.SH = { pFin, pNad, NAD_HY, NAD_TEXTY, nadUniformy, nadKrok, nadSkryjZivot };',
  ctxGlsl,
  { filename: 'shaders-bundle.js' },
);

const { pFin, pNad, NAD_HY, NAD_TEXTY } = ctxGlsl.SH;
assert.strictEqual(NAD_HY, 74, 'NAD_HY musí být 74');
assert.ok(NAD_TEXTY.cs && NAD_TEXTY.en, 'Texty musí mít cs i en');

// Ověříme překlad obou programů do WGSL
const wFin = glslNaWgsl(pFin.v, pFin.f);
assert.ok(wFin.vs.includes('@vertex') && wFin.fs.includes('@fragment'), 'pFin se nepřeložil do WGSL');

const wNad = glslNaWgsl(pNad.v, pNad.f);
assert.ok(wNad.vs.includes('@vertex') && wNad.fs.includes('@fragment'), 'pNad se nepřeložil do WGSL');
for (const u of ['uSlSm', 'uMeSm', 'uNeb', 'uBou', 'uFilm', 'uZivot', 'uPt', 'uRy', 'uSp', 'uKr']) {
  assert.ok(
    wNad.uni.some((x) => x.n === u),
    'v WGSL uniformech pNad chybí ' + u,
  );
  assert.ok(
    !wFin.uni.some((x) => x.n === u),
    'pFin pod vodou nesmí obsahovat nový uniform ' + u,
  );
}
console.log(
  `OK    překlad GLSL -> WGSL: pFin (${wFin.uni.length} uniformů, ${wFin.tex.length} textur), pNad (${wNad.uni.length} uniformů, ${wNad.tex.length} textur)`,
);

// 2. Test logiky oblohy (východ, poledne, západ, úplněk, nov, bouřka ve dne i v noci) a přechodu přes hladinu
function vytvorSvet(hashStr) {
  const ctx = {
    window: { matchMedia: () => ({ matches: false }) },
    matchMedia: () => ({ matches: false }),
    location: { hash: '#' + hashStr, search: '', protocol: 'file:' },
    WEB: null,
    H: new URLSearchParams(hashStr),
    cis: (k, d) => {
      const p = new URLSearchParams(hashStr);
      return p.has(k) ? +p.get(k) : d;
    },
    norm: (v) => {
      const l = Math.hypot(...v) || 1;
      return v.map((x) => x / l);
    },
    lerp: (a, b, t) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t),
    prog: (v, f, jm) => ({ v, f, jm }),
    VQ,
    PREDEM: [],
    KUZE_POZDEJI: [],
    kam: { x: 0, y: 0, cx: 0, cy: 0 },
    NAHORE: 36,
    NEAR: 8,
    FAR: 2200,
    PRES: [1, 1],
    TGY: 0.255,
    TGX: 0.38,
    OKO: [-4, 41.5, 79],
    VP: new Float32Array(16),
    IVP: new Float32Array(16),
    cv: { width: 960, height: 600 },
    pohled: () => new Float32Array(16),
    persp: () => new Float32Array(16),
    mul: () => new Float32Array(16),
    inv: () => new Float32Array(16),
    kamera: () => {},
    EKO: { kal: 0, zp: 0, p: 0.2, kh: 0 },
    rocni: () => 0,
    UTES_NAST: {},
    LAB_ADRESA: false,
    window: { Date },
    zadej: () => {},
    NAS: { scena: '' },
    T: 20,
    PEV: false,
    AU: null,
    HU: null,
    hlasC: 0,
    filmZvuk: null,
    zvukBezi: () => false,
    document: { hidden: false },
    svet: () => ({}),
    SVL: { S: [0, 1, 0], uKau: 0.8 },
    OBRAZY: [{}],
    R: {},
    T_DET: null,
    W: 960,
    Hh: 600,
    gl: {},
    post: () => {},
  };
  const kod =
    cti('src/glsl-common.js') +
    '\n' +
    cti('src/postprocess.js') +
    '\n' +
    cti('src/light.js') +
    '\n' +
    cti('src/random.js') +
    '\n' +
    cti('src/sky.js') +
    '\n' +
    cti('src/above-water.js') +
    '\nthis.API = { nadUniformy, nadKrok, nadSkryjZivot, nadZvukKrok, nadSkok, NAD_TEST, NAD_HY, setOko: (y) => { OKO[1] = y; }, setT: (t) => { T = t; }, getOko: () => OKO, kamera: () => kamera(), setAudio: (au, hu, hl) => { AU = au; HU = hu; hlasC = hl; } };';
  vm.runInNewContext(kod, ctx, { filename: 'sim-' + hashStr });
  return ctx.API;
}

// Bez parametru #nad a pod vodou: nadKrok vrací null (nulový zásah pod vodou)
{
  const a = vytvorSvet('t=20&stav=0&dni=60');
  assert.strictEqual(a.NAD_TEST, null, 'bez #nad musí být NAD_TEST null');
  assert.strictEqual(a.nadKrok(0.016), null, 'pod vodou (y=41.5) musí nadKrok vrátit null');
  assert.strictEqual(a.nadSkryjZivot(), false, 'pod vodou se život nesmí skrývat');
}

// Parametr #nad: nad hladinou, přesně na hladině, těsně pod hladinou
{
  const nad = vytvorSvet('t=20&stav=0&dni=60&nad=6');
  assert.deepStrictEqual({ ...nad.NAD_TEST }, { y: 6, sk: -4, film: 0 });
  nad.kamera();
  assert.strictEqual(nad.getOko()[1], 80);
  assert.strictEqual(nad.nadSkryjZivot(), true);

  const rez = vytvorSvet('t=20&stav=0&dni=60&nad=0');
  assert.deepStrictEqual({ ...rez.NAD_TEST }, { y: 0, sk: 0, film: 0 });
  rez.kamera();
  assert.strictEqual(rez.getOko()[1], 74);
  assert.strictEqual(rez.nadSkryjZivot(), false);

  const pod = vytvorSvet('t=20&stav=0&dni=60&nad=-1.8');
  assert.deepStrictEqual({ ...pod.NAD_TEST }, { y: -1.8, sk: 4, film: 0 });
  pod.kamera();
  assert.ok(Math.abs(pod.getOko()[1] - 72.2) < 1e-6);
  assert.strictEqual(pod.nadSkryjZivot(), false);
}

// Všech 6 světelných stavů z kritérií přijetí
const pripady = [
  ['východ', 'cas=2026-06-20T03:15:00Z&mraky=.2&vitr=8&nad=6', (u) => u.uNeb[1] > 0.7 && u.uNeb[2] === 1 && u.uSlSm[1] > 0],
  ['poledne', 'cas=2026-06-20T10:30:00Z&mraky=.15&vitr=8&nad=6', (u) => u.uNeb[0] > 0.9 && u.uSlSm[1] > 0.7],
  ['západ', 'stav=2&dni=60&nad=6', (u) => u.uNeb[0] === 0 && u.uNeb[1] > 0.8 && u.uSlSm[1] > 0.05 && u.uSlSm[1] < 0.2],
  ['úplněk', 'stav=3&dni=60&nad=6', (u) => u.uBou[0] > 0.9 && u.uBou[1] === 1 && u.uMeSm[1] > 0.05],
  ['nov', 'stav=4&dni=60&nad=6', (u) => u.uBou[0] === 0 && u.uBou[1] === 1],
  [
    'bouřka v noci',
    'cas=2027-01-07T23:30:00&mraky=1&dest=5&vitr=55&nad=6',
    (u) => u.uNeb[3] === 1 && u.uBou[1] === 1 && u.uBou[2] > 0.1,
  ],
];
for (const [jm, h, ok] of pripady) {
  const a = vytvorSvet(h);
  a.kamera();
  const u = a.nadKrok(0.016);
  assert.ok(u, jm + ': nadKrok musí vrátit uniformy');
  assert.ok(ok(u), `${jm}: neočekávaný stav ${JSON.stringify(u)}`);
  // ověříme jednotkovou délku směrů a konečné hodnoty
  assert.ok(Math.abs(Math.hypot(...u.uSlSm) - 1) < 1e-5, jm + ': uSlSm není jednotkový');
  assert.ok(Math.abs(Math.hypot(...u.uMeSm) - 1) < 1e-5, jm + ': uMeSm není jednotkový');
  for (const k of ['uSlSm', 'uMeSm', 'uNeb', 'uBou', 'uFilm'])
    assert.ok(u[k].every(Number.isFinite), jm + ': NaN v ' + k);
}
console.log('OK    všechny světelné stavy: východ, poledne, západ, úplněk, nov, bouřka v noci');

// Život nad hladinou: ptáci jen za světla a v klidu, ryba skočí v každém úseku jednou a vrátí se do vody
{
  const ptaku = (h) => {
    const a = vytvorSvet(h + '&nad=6');
    a.kamera();
    const u = a.nadKrok(0.016);
    for (const k of ['uZivot', 'uPt', 'uRy', 'uSp', 'uKr'])
      assert.ok([...u[k]].every(Number.isFinite), h + ': NaN v ' + k);
    return [0, 1, 2, 3].filter((i) => u.uPt[i * 16 + 3] > 0.5).length;
  };
  assert.strictEqual(ptaku('stav=0&dni=60'), 4, 've dne mají létat čtyři ptáci');
  assert.strictEqual(ptaku('stav=2&dni=60'), 2, 'při západu mají létat dva ptáci');
  assert.strictEqual(ptaku('stav=3&dni=60'), 0, 'v noci ptáci nelétají');
  assert.strictEqual(ptaku('cas=2026-06-20T14:00:00&mraky=1&dest=5&vitr=55'), 0, 'v bouřce ptáci nelétají');
  const a = vytvorSvet('stav=0&dni=60&nad=6');
  a.kamera();
  let skoku = 0,
    minule = 0;
  for (let t = 0; t < 320; t += 1 / 30) {
    a.setT(t);
    const u = a.nadKrok(1 / 30),
      ted = u.uRy[3];
    if (ted && !minule) skoku++;
    minule = ted;
  }
  assert.strictEqual(skoku, 10, 'za 320 s má ryba skočit desetkrát');
  // stejný čas a místo dají stejný obraz, ať se k nim došlo jakkoli
  const s = a.nadSkok(40);
  a.setT(s.t0 + 0.2);
  const x = JSON.stringify(a.nadKrok(0.016));
  a.setT(300);
  a.nadKrok(0.016);
  a.setT(s.t0 + 0.2);
  assert.strictEqual(JSON.stringify(a.nadKrok(0.016)), x, 'život smí záviset jen na čase');
}
console.log('OK    život nad hladinou: ptáci podle světla a počasí, skok ryby');

// Přechod přes hladinu spustí stékající film vody a ten postupně odezní
{
  const a = vytvorSvet('stav=0&dni=60');
  a.setOko(70);
  assert.ok(a.nadKrok(0.016), 'těsně pod hladinou je shader připraven');
  a.setOko(76);
  const u0 = a.nadKrok(0.016);
  assert.strictEqual(u0.uFilm[0], 1, 'po vynoření musí film začít na 1');
  const u1 = a.nadKrok(3);
  assert.ok(u1.uFilm[0] > 0.4 && u1.uFilm[0] < 0.6, 'v půlce má film stékat');
  const u2 = a.nadKrok(3.2);
  assert.strictEqual(u2.uFilm[0], 0, 'po ~6 s film úplně oschne');
  // návrat pod vodu vrátí nadKrok zpět na null
  a.setOko(41.5);
  assert.strictEqual(a.nadKrok(0.016), null, 'návrat do hloubky vrátí pFin');
}
console.log('OK    přechod přes hladinu, film vody a návrat pod vodu');

// Zvuk na vzduchu: pod vodou nic nemění, nad hladinou tlumí podvodní šum a otevírá filtr hudby
{
  const a = vytvorSvet('stav=0&vitr=30&dest=2&dni=60');
  const param = (v = 0) => ({
    value: v,
    cil: v,
    setTargetAtTime(x) {
      this.cil = x;
    },
    setValueAtTime(x) {
      this.cil = x;
    },
    exponentialRampToValueAtTime(x) {
      this.cil = x;
    },
  });
  const uzel = () => ({
    gain: param(0),
    frequency: param(500),
    Q: param(0.7),
    connect(c) {
      return c;
    },
    start() {},
  });
  const au = {
    a: {
      sampleRate: 44100,
      currentTime: 1,
      createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
      createBufferSource: uzel,
      createBiquadFilter: uzel,
      createGain: uzel,
    },
    g: uzel(),
    hlg: { gain: param(0.5) },
    vlg: { gain: param(0.2) },
    deg: { gain: param(0.1) },
  };
  const hu = { hf: { frequency: param(2600) } };
  a.setAudio(au, hu, 0.5);
  // pod vodou: nic se nesmí změnit
  a.setOko(41.5);
  a.nadZvukKrok(0.016);
  assert.strictEqual(au.hlg.gain.cil, 0.5, 'pod vodou se hlg nesmí měnit');
  assert.strictEqual(hu.hf.frequency.cil, 2600, 'pod vodou se filtr hudby nesmí měnit');
  // nad hladinou: tlumení hlubiny a otevření vzduchu + hudby
  a.setOko(80);
  a.nadZvukKrok(0.016);
  assert.ok(au.hlg.gain.cil < 0.05, 'nad hladinou musí být hlubina ztlumená');
  assert.ok(hu.hf.frequency.cil > 8000, 'nad hladinou se musí otevřít filtr hudby');
  // návrat pod vodu vrátí filtr hudby zpět
  a.setOko(41.5);
  a.nadZvukKrok(0.016);
  assert.strictEqual(hu.hf.frequency.cil, 2600, 'návrat pod vodu musí vrátit filtr hudby na 2600 Hz');
}
console.log('OK    zvuk nad hladinou i návrat pod vodu');

