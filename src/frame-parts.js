// ---------- what ran in a long frame (only with ?pipelines or ?perf): wraps finished functions of the game and graphics calls with time measurement.
// Without these parameters in the address nothing is wrapped and nothing changes for ordinary players.
// It has to come after free-camera.js, which swaps the same functions, and before both panels: their tick reads the frame that has just ended here.
let PARTS = null;
if (['pipelines', 'perf'].some((k) => new URLSearchParams(location.search).has(k))) {
  const LONG_MS = 50, // ms
    nowState = () => performance.now(),
    time = {},
    knock = [], // nested measurements: the time of the inner part does not count to the outer one
    log = { light: null, weather: null },
    averageOf = { n: 0, js: 0, gpu: 0, gpuCount: 0 },
    count = { light: 0, weather: 0, qualityName: 0 },
    waitsGpu = [];
  let gpuMax = 0,
    heat = nowState(),
    heatMax = 0,
    hiddenBy = document.hidden,
    minT = 0,
    minScale = RES_SCALE,
    minCanvas = '',
    tileCount = 0,
    state = null;
  const scale = (k, f) =>
    function (...a) {
      const t = nowState();
      knock.push(0);
      try {
        return f.apply(this, a);
      } finally {
        const d = nowState() - t;
        time[k] = (time[k] || 0) + d - knock.pop();
        if (knock.length) knock[knock.length - 1] += d;
      }
    };

  // game
  const step0 = step,
    light0 = newLight,
    weather0 = fetchWeather;
  step = scale('other', (dt) => {
    state = {
      work: workNow ? (workNow.keys ? 'light' : 'picture') : 'none',
      drawTile: workNow && workNow.K ? workNow.k + 1 + '/' + workNow.K.length : '-',
      blendT: CROSSFADE ? 1 : 0,
      motion: motionActive ? 1 : 0,
      free: FREE_DIST ? 1 : 0,
      waits: standing ? 1 : 0,
      fingerCount: fingers.size,
    };
    step0(dt);
    if (gl.drawnDone) {
      const z = { t: nowState() };
      waitsGpu.push(z);
      gl.drawnDone().then(
        () => {
          const d = nowState() - z.t;
          gpuMax = Math.max(gpuMax, d);
          averageOf.gpu += d;
          averageOf.gpuCount++;
          waitsGpu.splice(waitsGpu.indexOf(z), 1);
        },
        () => waitsGpu.splice(waitsGpu.indexOf(z), 1),
      );
    }
  });
  newLight = scale('light', (dur) => {
    const l = Ld;
    light0(dur);
    if (Ld === l) return; // the light hardly changed, nothing is recomputed
    log.light = nowState();
    count.light++;
  });
  fetchWeather = scale('light', () => {
    log.weather = nowState();
    count.weather++;
    return weather0();
  });
  const doWork0 = doWork;
  doWork = scale('pictures', () => {
    tileCount++;
    return doWork0();
  });
  shadowsStep = scale('shadows', shadowsStep);
  shadowFish = scale('shadows', shadowFish);
  resizeAll = scale('shape', resizeAll);
  resizeTargets = scale('canvas', resizeTargets);
  sinceStart = scale('canvas', sinceStart);
  renderFrame = scale('drawing', renderFrame);
  lifeStep = scale('life', lifeStep);
  hostSchedule = scale('planning', hostSchedule);
  troubleSchedule = scale('planning', troubleSchedule);
  rareSchedule = scale('planning', rareSchedule);
  soundStep = scale('sound', soundStep);
  researchStep = scale('research', researchStep);
  lensStep = scale('research', lensStep);
  timelineStep = scale('timeline', timelineStep);

  // browser and graphics; Safari may be waiting for the screen or for memory right here
  const wrap = (o, kind, k) => {
    if (o && typeof o.prototype[kind] == 'function') o.prototype[kind] = scale(k, o.prototype[kind]);
  };
  wrap(window.GPUQueue, 'submit', 'submit');
  wrap(window.GPUQueue, 'writeBuffer', 'upload');
  wrap(window.GPUQueue, 'writeTexture', 'upload');
  wrap(window.GPUQueue, 'copyExternalImageToTexture', 'upload');
  wrap(window.GPUCanvasContext, 'getCurrentTexture', 'screen');
  wrap(window.GPUDevice, 'createTexture', 'memory');
  wrap(window.GPUDevice, 'createBuffer', 'memory');
  wrap(window.Storage, 'setItem', 'storage');
  // heartbeat: when it stops, the main thread was blocked even if no code of the game was running in it
  const pulse = () => {
    const t = nowState();
    heatMax = Math.max(heatMax, t - heat);
    heat = t;
  };
  setInterval(pulse, 10);
  for (const k of ['setTimeout', 'setInterval']) {
    const f0 = window[k].bind(window);
    window[k] = (f, ...a) => f0(typeof f == 'function' ? scale('timers', f) : f, ...a);
  }
  const fingers = new Set();
  for (const k of ['pointerdown', 'pointerup', 'pointercancel'])
    addEventListener(k, (e) => (k == 'pointerdown' ? fingers.add(e.pointerId) : fingers.delete(e.pointerId)), true);
  document.addEventListener('visibilitychange', () => (hiddenBy = true));

  const front = (t) => (t == null ? '-' : ((nowState() - t) / 1000).toFixed(1));
  PARTS = {
    LONG_MS,
    scale,
    renderFrame: null, // the frame that ended with the start of this one
    // a line of the report about one long frame
    row: (s) =>
      tx('diag.parts', {
        js: Math.round(s.js),
        parts: s.parts.map(([k, v]) => tx('diag.part.' + k) + ' ' + Math.round(v)).join(', ') || '-',
        block: Math.round(s.itStood),
        gpu: s.gpu == null ? '-' : Math.round(s.gpu),
        light: s.light,
        weather: s.weather,
        work: tx('diag.work.' + s.state.work),
        piece: s.state.drawTile,
        fade: s.state.blendT,
        moving: s.state.motion,
        fingers: s.state.fingerCount,
        free: s.state.free,
        waiting: s.state.waits,
        pieces: s.tileCount,
        quality: s.qualityName,
        canvas: s.canvas,
      }),
    // the longest frames, sorted by time
    longest: (a, n = 40) =>
      [...a]
        .sort((x, y) => y.ms - x.ms)
        .slice(0, n)
        .sort((x, y) => x.t - y.t),
    summary: () =>
      tx('diag.usual', {
        js: (averageOf.js / (averageOf.n || 1)).toFixed(1),
        gpu: averageOf.gpuCount ? (averageOf.gpu / averageOf.gpuCount).toFixed(1) : '-',
        light: count.light,
        weather: count.weather,
        quality: count.qualityName,
      }),
  };
  // The length comes from the real clock, not from the time requestAnimationFrame gets: after a freeze that one is a frame late
  // and the breakdown would belong to another frame than the long one
  const tick = () => {
    requestAnimationFrame(tick);
    pulse();
    const n = nowState(),
      pl = W + '×' + Hh,
      loaded = gl.pipelines ? gl.pipelines.loaded : FRAME_NO > 0,
      js = Object.values(time).reduce((a, b) => a + b, 0),
      ms = n - minT;
    PARTS.renderFrame = null;
    if (loaded && minT && state) {
      if (!hiddenBy) {
        averageOf.n++;
        averageOf.js += js;
      }
      if (RES_SCALE != minScale) count.qualityName++;
      PARTS.renderFrame = { ms, hiddenBy };
      if (ms > LONG_MS)
        Object.assign(PARTS.renderFrame, {
          js,
          parts: Object.entries(time)
            .filter(([, v]) => v >= 1)
            .sort((a, b) => b[1] - a[1]),
          itStood: heatMax,
          gpu: gl.drawnDone ? Math.max(gpuMax, waitsGpu.length ? n - waitsGpu[0].t : 0) : null,
          light: front(log.light),
          weather: front(log.weather),
          state,
          tileCount,
          qualityName: RES_SCALE == minScale ? RES_SCALE : minScale + '→' + RES_SCALE,
          canvas: pl == minCanvas ? pl : minCanvas + '→' + pl,
        });
    }
    for (const k in time) delete time[k];
    gpuMax = heatMax = tileCount = 0;
    hiddenBy = document.hidden;
    minT = n;
    minScale = RES_SCALE;
    minCanvas = pl;
  };
  requestAnimationFrame(tick);
}
