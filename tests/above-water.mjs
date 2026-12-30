// Tests of the view above the surface in Node (without a browser): GLSL -> WGSL translation, logic of the sky, crossing and sound.
// Run: node tests/above-water.mjs
import fs from 'fs';
import vm from 'vm';
import assert from 'assert';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readSaved = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// 1. Translation of the shaders pFinal and pAbove through the real src/glsl-to-wgsl.js
const ctxWgsl = {};
vm.runInNewContext(
  readSaved('src/glsl-to-wgsl.js') + '\nthis.glslToWgsl = glslToWgsl;',
  ctxWgsl,
  { filename: 'glsl-to-wgsl.js' },
);
const { glslToWgsl } = ctxWgsl;

const VQ = `#version 300 es
out vec2 q;
void main(){
  q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(q*2.-1.,1.,1.);
}`;

// Get the GLSL constants from the source files (HL, WATER, SHADOW, SURFACE, FILM, FIN_T, ABOVE_GLSL)
const ctxGlsl = {
  prog: (v, f, kind) => ({ v, f, kind }),
  VQ,
  AHEAD: [],
  SKINS_LATER: [],
  H: new URLSearchParams(''),
  whereTo: { x: 0, y: 0, cx: 0, cy: 0 },
  TOP: 36,
  camera: () => {},
  window: {},
};
// Take only the shader templates from glsl-common, postprocess and above-water
const glslCommon = readSaved('src/glsl-common.js');
const postSrc = readSaved('src/postprocess.js');
const aboveSrc = readSaved('src/above-water.js');
vm.runInNewContext(
  glslCommon +
    '\n' +
    postSrc +
    '\n' +
    aboveSrc +
    '\nthis.SH = { pFinal, pAbove, ABOVE_SURFACE_Y, ABOVE_TEXTS, aboveUniforms, aboveStep, aboveHideLife };',
  ctxGlsl,
  { filename: 'shaders-bundle.js' },
);

const { pFinal, pAbove, ABOVE_SURFACE_Y, ABOVE_TEXTS } = ctxGlsl.SH;
assert.strictEqual(ABOVE_SURFACE_Y, 74, 'ABOVE_SURFACE_Y must be 74');
assert.ok(ABOVE_TEXTS.cs && ABOVE_TEXTS.en, 'Texts must have cs and en');

// Check the translation of both programs to WGSL
const wFin = glslToWgsl(pFinal.v, pFinal.f);
assert.ok(wFin.vs.includes('@vertex') && wFin.fs.includes('@fragment'), 'pFin did not translate to WGSL');

const wAbove = glslToWgsl(pAbove.v, pAbove.f);
assert.ok(wAbove.vs.includes('@vertex') && wAbove.fs.includes('@fragment'), 'pAbove did not translate to WGSL');
for (const u of ['uSunDir', 'uMoonDir', 'uSky', 'uStormy', 'uFilm', 'uLife', 'uBirds', 'uJumpFish', 'uSplash', 'uRings']) {
  assert.ok(
    wAbove.uni.some((x) => x.n === u),
    'missing in the WGSL uniforms of pAbove: ' + u,
  );
  assert.ok(
    !wFin.uni.some((x) => x.n === u),
    'pFinal under water must not contain a new uniform ' + u,
  );
}
console.log(
  `OK    GLSL -> WGSL translation: pFin (${wFin.uni.length} uniforms, ${wFin.tex.length} textures), pAbove (${wAbove.uni.length} uniforms, ${wAbove.tex.length} textures)`,
);

// 2. Test of the sky logic (sunrise, noon, sunset, full moon, new moon, storm by day and night) and of crossing the surface
function createWorld(hashStr) {
  const ctx = {
    window: { matchMedia: () => ({ matches: false }) },
    matchMedia: () => ({ matches: false }),
    location: { hash: '#' + hashStr, search: '', protocol: 'file:' },
    WEB: null,
    H: new URLSearchParams(hashStr),
    numParam: (k, d) => {
      const p = new URLSearchParams(hashStr);
      return p.has(k) ? +p.get(k) : d;
    },
    norm: (v) => {
      const l = Math.hypot(...v) || 1;
      return v.map((x) => x / l);
    },
    lerp: (a, b, t) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t),
    prog: (v, f, kind) => ({ v, f, kind }),
    VQ,
    AHEAD: [],
    SKINS_LATER: [],
    whereTo: { x: 0, y: 0, cx: 0, cy: 0 },
    TOP: 36,
    NEAR: 8,
    FAR: 2200,
    OVERSCAN: [1, 1],
    TGY: 0.255,
    TGX: 0.38,
    EYE: [-4, 41.5, 79],
    VP: new Float32Array(16),
    IVP: new Float32Array(16),
    cv: { width: 960, height: 600 },
    viewDir: () => new Float32Array(16),
    persp: () => new Float32Array(16),
    mul: () => new Float32Array(16),
    inv: () => new Float32Array(16),
    camera: () => {},
    ECO: { turbidity: 0, neglect: 0, p: 0.2, kh: 0 },
    seasonal: () => 0,
    REEF_SETTINGS: {},
    LAB_ADDRESS: false,
    window: { Date },
    submitDraw: () => {},
    SETTINGS: { scene: '' },
    T: 20,
    FIXED_TIME: false,
    AU: null,
    HU: null,
    voiceTarget: 0,
    filmSound: null,
    soundRunning: () => false,
    document: { hidden: false },
    world: () => ({}),
    NOW_LIGHT: { S: [0, 1, 0], uCaustics: 0.8 },
    PICTURES: [{}],
    R: {},
    T_DET: null,
    W: 960,
    Hh: 600,
    gl: {},
    post: () => {},
  };
  const code =
    readSaved('src/glsl-common.js') +
    '\n' +
    readSaved('src/postprocess.js') +
    '\n' +
    readSaved('src/light.js') +
    '\n' +
    readSaved('src/random.js') +
    '\n' +
    readSaved('src/sky.js') +
    '\n' +
    readSaved('src/above-water.js') +
    '\nthis.API = { aboveUniforms, aboveStep, aboveHideLife, aboveSoundStep, aboveJump, ABOVE_TEST, ABOVE_SURFACE_Y, setEye: (y) => { EYE[1] = y; }, setT: (t) => { T = t; }, getEye: () => EYE, camera: () => camera(), setAudio: (au, hu, hl) => { AU = au; HU = hu; voiceTarget = hl; } };';
  vm.runInNewContext(code, ctx, { filename: 'sim-' + hashStr });
  return ctx.API;
}

// Without the parameter #above and under water: aboveStep returns null (no effect under water)
{
  const a = createWorld('t=20&state=0&days=60');
  assert.strictEqual(a.ABOVE_TEST, null, 'without #above ABOVE_TEST must be null');
  assert.strictEqual(a.aboveStep(0.016), null, 'under water (y=41.5) aboveStep must return null');
  assert.strictEqual(a.aboveHideLife(), false, 'life must not be hidden under water');
}

// Parameter #above: above the surface, exactly on it, just below it
{
  const above = createWorld('t=20&state=0&days=60&above=6');
  assert.deepStrictEqual({ ...above.ABOVE_TEST }, { y: 6, sk: -4, film: 0 });
  above.camera();
  assert.strictEqual(above.getEye()[1], 80);
  assert.strictEqual(above.aboveHideLife(), true);

  const cutView = createWorld('t=20&state=0&days=60&above=0');
  assert.deepStrictEqual({ ...cutView.ABOVE_TEST }, { y: 0, sk: 0, film: 0 });
  cutView.camera();
  assert.strictEqual(cutView.getEye()[1], 74);
  assert.strictEqual(cutView.aboveHideLife(), false);

  const under = createWorld('t=20&state=0&days=60&above=-1.8');
  assert.deepStrictEqual({ ...under.ABOVE_TEST }, { y: -1.8, sk: 4, film: 0 });
  under.camera();
  assert.ok(Math.abs(under.getEye()[1] - 72.2) < 1e-6);
  assert.strictEqual(under.aboveHideLife(), false);
}

// All 6 light states from the acceptance criteria
const testCases = [
  ['sunrise', 'time=2026-06-20T03:15:00Z&clouds=.2&wind=8&above=6', (u) => u.uSky[1] > 0.7 && u.uSky[2] === 1 && u.uSunDir[1] > 0],
  ['noon', 'time=2026-06-20T10:30:00Z&clouds=.15&wind=8&above=6', (u) => u.uSky[0] > 0.9 && u.uSunDir[1] > 0.7],
  ['sunset', 'state=2&days=60&above=6', (u) => u.uSky[0] === 0 && u.uSky[1] > 0.8 && u.uSunDir[1] > 0.05 && u.uSunDir[1] < 0.2],
  ['full moon', 'state=3&days=60&above=6', (u) => u.uStormy[0] > 0.9 && u.uStormy[1] === 1 && u.uMoonDir[1] > 0.05],
  ['new', 'state=4&days=60&above=6', (u) => u.uStormy[0] === 0 && u.uStormy[1] === 1],
  [
    'storm at night',
    'time=2027-01-07T23:30:00&clouds=1&rain=5&wind=55&above=6',
    (u) => u.uSky[3] === 1 && u.uStormy[1] === 1 && u.uStormy[2] > 0.1,
  ],
];
for (const [kind, h, ok] of testCases) {
  const a = createWorld(h);
  a.camera();
  const u = a.aboveStep(0.016);
  assert.ok(u, kind + ': aboveStep must return uniforms');
  assert.ok(ok(u), `${kind}: unexpected state ${JSON.stringify(u)}`);
  // check the unit length of directions and finite values
  assert.ok(Math.abs(Math.hypot(...u.uSunDir) - 1) < 1e-5, kind + ': uSlSm is not a unit vector');
  assert.ok(Math.abs(Math.hypot(...u.uMoonDir) - 1) < 1e-5, kind + ': uMeSm is not a unit vector');
  for (const k of ['uSunDir', 'uMoonDir', 'uSky', 'uStormy', 'uFilm'])
    assert.ok(u[k].every(Number.isFinite), kind + ': NaN v ' + k);
}
console.log('OK    all light states: sunrise, noon, sunset, full moon, new moon, storm at night');

// Life above the surface: birds only in light and calm weather, a fish jumps once in every segment and returns to the water
{
  const birdCount = (h) => {
    const a = createWorld(h + '&above=6');
    a.camera();
    const u = a.aboveStep(0.016);
    for (const k of ['uLife', 'uBirds', 'uJumpFish', 'uSplash', 'uRings'])
      assert.ok([...u[k]].every(Number.isFinite), h + ': NaN v ' + k);
    return [0, 1, 2, 3].filter((i) => u.uBirds[i * 16 + 3] > 0.5).length;
  };
  assert.strictEqual(birdCount('state=0&days=60'), 4, 'four birds should fly by day');
  assert.strictEqual(birdCount('state=2&days=60'), 2, 'two birds should fly at sunset');
  assert.strictEqual(birdCount('state=3&days=60'), 0, 'birds do not fly at night');
  assert.strictEqual(birdCount('time=2026-06-20T14:00:00&clouds=1&rain=5&wind=55'), 0, 'birds do not fly in a storm');
  const a = createWorld('state=0&days=60&above=6');
  a.camera();
  let jumpCount = 0,
    lastTime = 0;
  for (let t = 0; t < 320; t += 1 / 30) {
    a.setT(t);
    const u = a.aboveStep(1 / 30),
      nowState = u.uJumpFish[3];
    if (nowState && !lastTime) jumpCount++;
    lastTime = nowState;
  }
  assert.strictEqual(jumpCount, 10, 'a fish should jump ten times in 320 s');
  // the same time and place give the same picture however they were reached
  const s = a.aboveJump(40);
  a.setT(s.t0 + 0.2);
  const x = JSON.stringify(a.aboveStep(0.016));
  a.setT(300);
  a.aboveStep(0.016);
  a.setT(s.t0 + 0.2);
  assert.strictEqual(JSON.stringify(a.aboveStep(0.016)), x, 'life may depend only on time');
}
console.log('OK    life above the surface: birds by light and weather, the fish jump');

// Crossing the surface starts a film of water running down, which gradually fades
{
  const a = createWorld('state=0&days=60');
  a.setEye(70);
  assert.ok(a.aboveStep(0.016), 'just below the surface the shader is ready');
  a.setEye(76);
  const u0 = a.aboveStep(0.016);
  assert.strictEqual(u0.uFilm[0], 1, 'after surfacing the film must start at 1');
  const u1 = a.aboveStep(3);
  assert.ok(u1.uFilm[0] > 0.4 && u1.uFilm[0] < 0.6, 'halfway the film should be running down');
  const u2 = a.aboveStep(3.2);
  assert.strictEqual(u2.uFilm[0], 0, 'after ~6 s the film dries completely');
  // going back under water returns aboveStep to null
  a.setEye(41.5);
  assert.strictEqual(a.aboveStep(0.016), null, 'going back to the deep returns pFin');
}
console.log('OK    crossing the surface, the water film and going back under water');

// Sound in the air: under water it changes nothing, above the surface it mutes the underwater noise and opens the music filter
{
  const a = createWorld('state=0&wind=30&rain=2&days=60');
  const param = (v = 0) => ({
    value: v,
    target: v,
    setTargetAtTime(x) {
      this.target = x;
    },
    setValueAtTime(x) {
      this.target = x;
    },
    exponentialRampToValueAtTime(x) {
      this.target = x;
    },
  });
  const audioNode = () => ({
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
      createBufferSource: audioNode,
      createBiquadFilter: audioNode,
      createGain: audioNode,
    },
    g: audioNode(),
    rumbleG: { gain: param(0.5) },
    waveGain: { gain: param(0.2) },
    deg: { gain: param(0.1) },
  };
  const hu = { hf: { frequency: param(2600) } };
  a.setAudio(au, hu, 0.5);
  // under water: nothing may change
  a.setEye(41.5);
  a.aboveSoundStep(0.016);
  assert.strictEqual(au.rumbleG.gain.target, 0.5, 'under water hlg must not change');
  assert.strictEqual(hu.hf.frequency.target, 2600, 'under water the music filter must not change');
  // above the surface: muting the deep and opening the air + music
  a.setEye(80);
  a.aboveSoundStep(0.016);
  assert.ok(au.rumbleG.gain.target < 0.05, 'above the surface the deep must be muted');
  assert.ok(hu.hf.frequency.target > 8000, 'above the surface the music filter must open');
  // going back under water returns the music filter
  a.setEye(41.5);
  a.aboveSoundStep(0.016);
  assert.strictEqual(hu.hf.frequency.target, 2600, 'going back under water must return the music filter to 2600 Hz');
}
console.log('OK    sound above the surface and going back under water');

