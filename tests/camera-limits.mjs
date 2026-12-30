// Tests of the free camera limits (#52) without a browser: node tests/camera-limits.mjs
// It watches the default pose matching the original camera, zooming out to the whole reef, returning to the aimed point
// and the calm ceiling above the surface. It loads the real src/whole-reef.js and src/camera-limits.js.
import assert from 'assert';
import fs from 'fs';
import vm from 'vm';

const readSaved = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ctx = {
  H: new URLSearchParams(''),
  EYE: [-4, 5.5, 79],
  TGY: 0.2553,
  lerp: (a, b, t) => a + (b - a) * t,
  Math,
};
vm.createContext(ctx);
vm.runInContext(
  readSaved('src/whole-reef.js') +
    '\n' +
    readSaved('src/camera-limits.js') +
    '\nthis.__api={freeDefault,freeEye,freeDistMax,freeLook,freeClampHeight,freeZoomTo,sharpnessWhole,fogWhole,stripVisible,wholeDistance,WHOLE_Y,DEFAULT_Z};',
  ctx,
  { filename: 'whole-reef+camera-limits.js' },
);
const {
  freeDefault,
  freeEye,
  freeDistMax,
  freeLook,
  freeClampHeight,
  freeZoomTo,
  sharpnessWhole,
  fogWhole,
  stripVisible,
  wholeDistance,
  WHOLE_Y,
  DEFAULT_Z,
} = ctx.__api;
const ABOVE_SURFACE_Y = 74;

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const angle = (a) => (a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a));

// 1. The default pose matches the original camera exactly (eye and target) and the default focus is 77
{
  for (const [kx, ky] of [
    [0, 0],
    [-1, -119],
    [1, 36],
    [0.5, -12],
    [-0.5, 12],
  ]) {
    const p = freeDefault(kx, ky),
      o = freeEye(p),
      oldEye = [-4 + kx * 17, 5.5 + ky, 79],
      oldTarget = [-5.5 + kx * 2.5, 3 + ky, 0];
    for (let i = 0; i < 3; i++) {
      assert(close(o[i], oldEye[i], 1e-6), `eye ${i} for kx=${kx}, ky=${ky}: ${o[i]} != ${oldEye[i]}`);
      assert(close(p.c[i], oldTarget[i], 1e-6), `target ${i} for kx=${kx}, ky=${ky}`);
    }
    // the direction of view is exactly the same as with the original camera
    const dx = p.c[0] - o[0],
      dy = p.c[1] - o[1],
      dz = p.c[2] - o[2],
      l = Math.hypot(dx, dy, dz);
    const sdx = oldTarget[0] - oldEye[0],
      sdy = oldTarget[1] - oldEye[1],
      sdz = oldTarget[2] - oldEye[2],
      sl = Math.hypot(sdx, sdy, sdz);
    assert(close(dx / l, sdx / sl, 1e-6) && close(dy / l, sdy / sl, 1e-6) && close(dz / l, sdz / sl, 1e-6));
  }
  ctx.EYE = [-4, 5.5, 79];
  vm.runInContext('FREE_DIST = 0', ctx);
  const os = sharpnessWhole();
  assert.strictEqual(os.uOs, 77, 'the default focus must be 77');
  assert.strictEqual(os.uBlink, 1, 'the default depth of field must be full');
  const sig = [0.62, 0.17, 0.105];
  assert.strictEqual(fogWhole(sig), sig, 'the default haze must not change');
  assert.strictEqual(stripVisible(24), 24, 'the default reach of creatures stays 24');
  assert.strictEqual(freeLook(freeDefault(0, 0), freeDefault(0, 0).d).c[1], 3);
}

// 2. Zooming out fits the whole height of the reef on tall and wide displays
{
  const displays = [
    ['phone 390x844', 390 / 844],
    ['Duo outer 430x620', 430 / 620],
    ['Duo inner 860x620', 860 / 620],
    ['wide 960x600', 960 / 600],
    ['very wide 1280x540', 1280 / 540],
  ];
  for (const [kind, a] of displays) {
    const tgy = Math.tan(angle(a) / 2),
      d0 = freeDefault(0, 0).d,
      maxD = freeDistMax(tgy);
    assert.strictEqual(maxD, wholeDistance(tgy), `${kind}: the maximum must be the distance of the whole reef`);
    assert(maxD >= wholeDistance(tgy));
    const p = { c: [-5.5, 3, 0], a: Math.atan(1.5 / 79), e: Math.asin(2.5 / d0), d: maxD },
      v = freeLook(p, d0),
      plan = tgy * maxD;
    assert(v.c[1] - plan <= -160, `${kind}: the bottom of the reef does not fit (${(v.c[1] - plan).toFixed(1)})`);
    assert(v.c[1] + plan >= 66, `${kind}: the top of the reef does not fit (${(v.c[1] + plan).toFixed(1)})`);
    assert(close(v.c[1], WHOLE_Y - 2.5, 1e-6), `${kind}: the centre of the shot must be in the middle of the reef`);
    // focus, haze and the reach of creatures go through the functions of whole-reef.js
    ctx.EYE = freeEye(v);
    ctx.TGY = tgy;
    vm.runInContext(`FREE_DIST = ${maxD}`, ctx);
    const os = sharpnessWhole();
    assert(close(os.uOs, maxD - 2) && os.uBlink < 0.05, `${kind}: a zoomed-out reef must be sharp (${os.uOs}, ${os.uBlink})`);
    const sig = [0.62, 0.17, 0.105],
      ms = fogWhole(sig);
    assert(ms[0] < sig[0] && ms[0] > 0, `${kind}: the haze must weaken proportionally`);
    assert(stripVisible(24) >= tgy * maxD + 24 - 1e-6, `${kind}: the reach of creatures must cover the whole shot`);
  }
  vm.runInContext('FREE_DIST = 0', ctx);
}

// 3. Return to the point the player aimed at: zooming out does not change it, zooming in returns it exactly
{
  const d0 = freeDefault(0, 0).d,
    tgy = Math.tan(angle(960 / 600) / 2),
    maxD = freeDistMax(tgy),
    original = { c: [12.5, -24, 4], a: -0.3, e: 0.05, d: d0 },
    out = { ...original, d: maxD, c: [...original.c] },
    viewOut = freeLook(out, d0),
    back = { ...original, d: d0, c: [...original.c] },
    viewBack = freeLook(back, d0);
  assert(close(viewOut.c[1], WHOLE_Y - 2.5, 1e-6), 'when fully zoomed out the centre is in the middle of the reef');
  assert(close(viewOut.c[0], -5.5, 1e-6) && close(viewOut.c[2], original.c[2]), 'horizontally too the centre is in the middle of the reef');
  assert(close(viewBack.c[1], original.c[1], 1e-9), 'after zooming in the target returns to the aimed place');
  assert(close(viewBack.c[0], original.c[0]) && close(viewBack.c[2], original.c[2]));
  assert(close(viewBack.d, d0));
  // even a step before the full zoom-out returns to d0 without a loss
  const center = freeLook({ ...original, d: d0 + 30 }, d0);
  assert(
    center.c[1] < original.c[1] && center.c[1] > WHOLE_Y - 2.5 && close(center.c[1], original.c[1] + (WHOLE_Y - 2.5 - original.c[1]) * 0.5),
    'the centre moves smoothly',
  );
  // zooming to a place near the edge: it gets closer to the middle of the picture the whole way and is there at the default distance
  const range = maxD - d0,
    w = [35, 25, 4],
    z = { d: maxD, c: [...original.c], v: freeLook(out, d0, 84, range).c, w };
  let lastTime = Infinity;
  for (let d = maxD; d >= d0; d -= 1) {
    const v = freeLook({ ...original, d, c: freeZoomTo(z, d, d0, range) }, d0, 84, range),
      from = Math.hypot(v.c[0] - w[0], v.c[1] - w[1]) / d;
    assert(from <= lastTime + 1e-9, `the place under the fingers at the distance ${d.toFixed(0)} moves away from the centre`);
    lastTime = from;
  }
  const u = freeZoomTo(z, d0, d0, range);
  assert(close(u[0], w[0], 1e-6) && close(u[1], w[1], 1e-6), 'at the default distance the place under the fingers is in the middle');
  assert.deepStrictEqual([...freeZoomTo(z, maxD, d0, range)], z.c, 'pinching there and back changes nothing');
}

// 4. Moving up passes the surface and stops at the calm ceiling ABOVE_SURFACE_Y + 10 without a jump
{
  const d0 = freeDefault(0, 0).d,
    ceiling = ABOVE_SURFACE_Y + 10,
    p = { c: [-5.5, 3, 0], a: Math.atan(1.5 / 79), e: Math.asin(2.5 / d0), d: d0 };
  let minY = Infinity,
    maxY = -Infinity,
    passed = false,
    preceding = null,
    maxJump = 0;
  for (let y = 3; y <= 120; y += 0.25) {
    p.c[1] = y;
    const q = freeClampHeight(p),
      ey = freeEye(q)[1];
    if (ey >= ABOVE_SURFACE_Y && preceding !== null && preceding < ABOVE_SURFACE_Y) passed = true;
    assert(ey <= ceiling + 1e-9, `the height of the eye ${ey} exceeded the ceiling ${ceiling}`);
    if (preceding !== null) maxJump = Math.max(maxJump, Math.abs(ey - preceding));
    preceding = ey;
    maxY = Math.max(maxY, ey);
    minY = Math.min(minY, ey);
  }
  assert(passed, 'moving up the camera must pass through HY=74');
  assert(maxY <= ceiling && maxY > ceiling - 1, `the ceiling should stop at ${ceiling}, ended at ${maxY.toFixed(2)}`);
  assert(maxJump < 0.6, `no jump when passing the surface (${maxJump.toFixed(3)})`);
  // neither a high target nor a large tilt and zoom-out ever lets the eye over the ceiling
  for (const e of [-0.35, 0, 0.2, 0.45])
    for (const d of [24, 79, 252, 520]) {
      const q = freeLook({ c: [0, 60, 0], a: 0, e, d }, d0);
      assert(freeEye(q)[1] <= ceiling + 1e-9, `ceiling at e=${e}, d=${d}`);
    }
}

console.log('OK    tests of the free camera limits passed');
