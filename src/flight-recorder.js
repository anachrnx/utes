// ---------- flight recorder (only with ?perf): keeps the last 5 s, a button in the performance panel copies them as text.
// Playback: open #lab=recording and paste the text (src/lab.js). It plays what really happened, nothing is computed again,
// so a reef without a seed works too. With a seed the text also has an address that computes the moment again.
let RECORDER = null;
if (new URLSearchParams(location.search).has('perf')) {
  const LENGTH = 5000,
    SAMPLE_MS = 200, // five times a second is enough for animals, the rest is filled in between samples
    frameShots = [], // [time, duration ms]
    cameras = [],
    inputs = [],
    longFrames = [],
    samples = [];
  let lastTime = 0,
    minSample = 0;
  const number = (x, k = 10) => Math.round(x * k) / k,
    whole = (x, k) => Math.round(x * k);
  // only gestures and keys on the reef; what is typed into a field is not recorded
  const input = (e) => {
    if (e.target && e.target.closest && (e.target.closest('input,textarea,#perf-m') || (e.type == 'keydown' && e.target.isContentEditable))) return;
    inputs.push(
      e.type == 'keydown'
        ? [performance.now(), 'key', e.key]
        : [performance.now(), e.type.replace('pointer', ''), number(e.clientX / PL.w, 1e3), number(e.clientY / PL.h, 1e3), e.type == 'wheel' ? Math.round(e.deltaY) : e.pointerId],
    );
  };
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown']) addEventListener(k, input, { capture: true, passive: true });
  const position = (p, f) => [...p.map((x) => whole(x, 10)), whole(Math.atan2(f[2], f[0]), 100), whole(Math.asin(clampTo(-1, 1, f[1])), 100)];
  const sample = (t) => {
    const Z = new Map();
    for (const F of [...FISH, ...SCHOOLS.flatMap((h) => h.F)])
      if (!F.outside && !F.caught && F.p.every(isFinite)) Z.set(F.number, { n: F.n, k: number(F.k, 1e3), type: F.school ? 1 : 0, v: position(F.p, F.f) }); // the size right away, a swallowed fish shrinks
    // the turtle and the manta also have a tilt, the moray the number of its hole, how far out it is, whether it swims, and its mouth
    if (HOST && HOST.f) Z.set(HOST.who, { n: HOST.who, k: 1, type: HOST.track ? 1 : 0, v: [...position(HOST.p, HOST.f), whole(HOST.r || 0, 100)] });
    if (MORAY) Z.set('moray' + MORAY.i, { n: 'moray', k: 1, type: MORAY.i, v: [...position(MORAY.hl, MORAY.f), whole(MORAY.knock, 10), MORAY.state == 'swim' ? 1 : 0, whole(MORAY.mu, 100)] });
    samples.push({ t, Z });
  };
  const tick = () => {
    requestAnimationFrame(tick);
    const t = performance.now(),
      from = t - LENGTH;
    if (lastTime) frameShots.push([t, t - lastTime]);
    lastTime = t;
    const p = FREE_POSE && FREE_POSE();
    cameras.push([t, p || [number(whereTo.x, 1e3), number(whereTo.y, 1e3)]]);
    const c = PARTS && PARTS.renderFrame;
    if (c && c.ms > PARTS.LONG_MS) longFrames.push([t, c]);
    if (t - minSample >= SAMPLE_MS - 4) {
      minSample = t;
      sample(t);
    }
    for (const a of [frameShots, cameras, inputs, longFrames]) while (a.length && a[0][0] < from) a.shift();
    while (samples.length && samples[0].t < from - SAMPLE_MS) samples.shift();
  };
  requestAnimationFrame(tick);

  // animal = [species, size, type (fish 1 = in a school), from which sample, position differences]; whoever swims off and returns is in the list twice
  const animals = () => {
    const R = [],
      running = new Map();
    samples.forEach(({ Z }, i) => {
      for (const c of [...running.keys()]) if (!Z.has(c)) running.delete(c);
      for (const [c, { n, k, type, v }] of Z) {
        let b = running.get(c);
        if (!b) {
          running.set(c, (b = { r: [n, k, type, i, []], m: v.map(() => 0) }));
          R.push(b.r);
        }
        b.r[4].push(...v.map((x, j) => x - b.m[j]));
        b.m = v;
      }
    });
    return R;
  };
  RECORDER = {
    // errors: lines already collected by the performance panel
    text(errors) {
      const t = performance.now(),
        t0 = samples.length ? samples[0].t : t,
        when = (x) => Math.round(x - t0),
        averageOf = frameShots.reduce((s, x) => s + x[1], 0) / (frameShots.length || 1),
        basis = location.origin == 'null' ? '' : location.origin + location.pathname,
        choices = new URLSearchParams([...H].filter(([k]) => ['state', 'time', 'clouds', 'rain', 'wind'].includes(k)));
      if (!choices.has('state') && !choices.has('time')) choices.set('time', NOW().toISOString());
      const D = {
        v: 1,
        lab: (LAB && LAB.environment) || undefined,
        days: DAYS,
        seed: SEED ?? SEED0,
        sr: sR,
        T: number(T, 100),
        frameShots: frameShots.map((x) => [when(x[0]), number(x[1])]),
        // the camera is stored only when it moved
        camera: cameras.filter((x, i) => !i || JSON.stringify(x[1]) != JSON.stringify(cameras[i - 1][1])).map((x) => [when(x[0]), Array.isArray(x[1]) ? x[1] : { ...x[1], c: x[1].c.map((v) => number(v, 100)), a: number(x[1].a, 1e4), e: number(x[1].e, 1e4), d: number(x[1].d, 100) }]),
        inputs: inputs.map(([x, ...z]) => [when(x), ...z]),
        samples: samples.map((x) => when(x.t)),
        animals: animals(),
      };
      return [
        tx('rec.title'),
        tx('diag.build', { build: ABOUT_APP.version + (ABOUT_APP.commit ? ` (${ABOUT_APP.commit})` : '') }),
        tx('diag.address', { address: location.pathname + location.search + location.hash }),
        tx('diag.device', { device: navigator.userAgent }),
        tx('perf.window', { sw: screen.width, sh: screen.height, cw: document.documentElement.clientWidth, ch: document.documentElement.clientHeight, iw: innerWidth, ih: innerHeight, vw: visualViewport ? Math.round(visualViewport.width) : '?', vh: visualViewport ? Math.round(visualViewport.height) : '?', orient: PL.orientation, dev: PL.device + ' duo=' + PL.duo, layout: PL.layout }),
        tx('diag.renderer', { renderer: gl.engine || 'WebGL2' }),
        tx('rec.state', { t: T.toFixed(2), seed: D.seed, state: sR, days: DAYS, fps: averageOf ? (1000 / averageOf).toFixed(1) : '-', max: Math.round(Math.max(0, ...frameShots.map((x) => x[1]))), scale: RES_SCALE }),
        ...(PARTS ? [PARTS.summary(), ...longFrames.flatMap(([x, c]) => [tx(c.hiddenBy ? 'perf.longHidden' : 'perf.long', { t: (when(x) / 1000).toFixed(1), ms: Math.round(c.ms) }), ...(c.parts ? [PARTS.row(c)] : [])])] : []),
        tx('diag.errors', { list: errors.length ? '\n  ' + errors.join('\n  ') : tx('diag.none') }),
        ...(SEED !== null && LAB ? [tx('rec.exact', { url: `${basis}#seed=${SEED}&${new URLSearchParams([...H].filter(([k]) => !['seed', 'jump', 'pause'].includes(k)))}&jump=${Math.max(0, LAB.stepCount / 60 - 5).toFixed(2)}` })] : []),
        tx('rec.replay', { url: `${basis}#lab=recording&days=${DAYS}&${choices}` }),
        'UTES1:' + JSON.stringify(D),
      ].join('\n');
    },
  };
}
