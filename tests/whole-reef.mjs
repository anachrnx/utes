// Test of the logic of the zoomed-out view of the whole reef (#53) without a browser: node tests/whole-reef.mjs
import assert from 'assert';
import fs from 'fs';
import vm from 'vm';

const src = fs.readFileSync('src/whole-reef.js', 'utf8');

function load(hash) {
  const ctx = {
    H: new URLSearchParams(hash),
    EYE: [-4, 5.5, 79],
    TGY: 0.46,
    lerp: (a, b, t) => a + (b - a) * t,
  };
  vm.createContext(ctx);
  vm.runInContext(src, ctx, { filename: 'src/whole-reef.js' });
  return ctx;
}

// 1. The default view must not change by a hair
{
  const c = load('time=2026-12-26T11:30:00&clouds=0&days=60');
  const sig = [0.62, 0.17, 0.105];
  for (const tgy of [0.255, 0.319, 0.46, 0.691]) {
    assert.strictEqual(c.zoomOutZ(tgy), 79, 'the default zoomOutZ must be 79');
  }
  for (const py of [-119, -40, 0, 36]) {
    assert.strictEqual(c.zoomOutY(py, 79), 5.5 + py, 'the default zoomOutY must be 5.5 + py');
  }
  const os0 = c.sharpnessWhole(79);
  assert.strictEqual(os0.uOs, 77);
  assert.strictEqual(os0.uBlink, 1);
  assert.strictEqual(c.fogWhole(sig, 79), sig, 'the default haze of the whole reef returns the original field');
  assert.strictEqual(c.stripVisible(24), 24);
  assert.strictEqual(c.stripVisible(32), 32);
  assert.strictEqual(c.stripVisible(44), 44);
}

// 2. The zoomed-out view (?zoomOut=1) fits the whole height of the reef at all aspect ratios
{
  const c = load('zoomOut=1');
  const displays = [
    ['phone 390x844', 390 / 844],
    ['Duo outer 430x620', 430 / 620],
    ['Duo inner 860x620', 860 / 620],
    ['wide 1280x720', 1280 / 720],
  ];
  for (const [kind, a] of displays) {
    const f = a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    const tgy = Math.tan(f / 2);
    const z = c.zoomOutZ(tgy);
    const y = c.zoomOutY(0, z);
    const yT = y - 2.5;
    const plan = tgy * z;
    assert(yT - plan <= -160, `${kind}: the bottom of the reef does not fit (${(yT - plan).toFixed(1)})`);
    assert(yT + plan >= 66, `${kind}: the top of the reef does not fit (${(yT + plan).toFixed(1)})`);
    const os = c.sharpnessWhole(z);
    assert.strictEqual(os.uOs, z - 2, `${kind}: the focus must follow the camera distance`);
    assert.strictEqual(os.uBlink, 0, `${kind}: the whole reef must be sharp`);
    const sig = [0.62, 0.17, 0.105];
    const ms = c.fogWhole(sig, z);
    assert(ms[0] < sig[0] && ms[0] > 0, `${kind}: the haze must weaken proportionally`);
    c.EYE = [-4, y, z];
    c.TGY = tgy;
    assert(c.stripVisible(24) >= tgy * z + 24 - 1e-6, `${kind}: the reach of creatures must cover the whole shot`);
  }
}

// 3. The mesh of the middle wall (data/wall.bin) continues at the right edge without a vertical cut and turns back
{
  const b = fs.readFileSync('data/wall.bin');
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const n = d.getUint32(0, true);
  const m = d.getUint32(4, true);
  const scale = d.getFloat32(8, true);
  const ib = d.getUint32(12, true);
  assert.strictEqual(b.length, 20 + n * 20 + m * ib, 'invalid length of data/wall.bin');
  assert(scale >= 200, 'the scale of wall.bin must fit the extended wall');

  let hasContinuity = 0;
  let hasRearBend = 0;
  let insideNear = 0;
  for (let i = 0; i < n; i++) {
    const o = 20 + i * 20;
    const x = (d.getInt16(o, true) / 32767) * scale;
    const y = (d.getInt16(o + 2, true) / 32767) * scale;
    const z = (d.getInt16(o + 4, true) / 32767) * scale;
    if (x >= 55 && x <= 75 && z >= 35 && y >= -176 && y <= 56) hasContinuity++;
    if (x >= 165 && z <= -220) hasRearBend++;
    if (x <= 50 && z >= -42 && z <= 25 && y >= -160 && y <= 48) insideNear++;
  }
  assert(hasContinuity > 500, `the continuing wall behind the right edge is missing (only ${hasContinuity} points)`);
  assert(hasRearBend > 200, `the wall on the right does not turn back into the haze (only ${hasRearBend} points)`);
  assert.strictEqual(insideNear, 0, `wall.bin must not reach inside the near reef (${insideNear} points)`);
}

console.log('OK: the whole-reef tests passed'); // scripts/check.mjs watches the download size during the build
