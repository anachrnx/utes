// ---------- measuring performance on a phone (?perf): 60 s of frames, 10 s of them moving the camera down and back.
// Without ?perf in the address nothing runs and nothing changes for ordinary players.
if (new URLSearchParams(location.search).has('perf')) {
  const Q = new URLSearchParams(location.search),
    DURATION = 60000,
    SCROLL_MS = 10000,
    CH = [],
    writeMusic = (k, a) => {
      CH.push(
        k +
          ' ' +
          a
            .map((x) => (x && x.message) || (typeof x == 'object' ? JSON.stringify(x) : String(x)))
            .join(' ')
            .slice(0, 180),
      );
      if (CH.length > 16) CH.shift();
    };
  for (const k of ['error', 'warn']) {
    const o = console[k].bind(console);
    console[k] = (...a) => {
      writeMusic(k, a);
      o(...a);
    };
  }
  addEventListener('error', (e) => writeMusic('ERR', [e.message + ' :' + (e.lineno || 0)]));
  addEventListener('unhandledrejection', (e) => writeMusic('REJ', [e.reason]));

  // without a blurred background: it would be computed in every frame and distort the measurement
  const st = document.createElement('style');
  st.textContent =
    '#perf-m{position:fixed;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));z-index:99;max-width:440px;box-sizing:border-box;padding:12px 14px;border-radius:12px;background:rgba(3,18,28,.92);color:#d7eef4;font:13px/1.4 ui-monospace,Menlo,monospace}' +
    '#perf-m pre{margin:0 0 10px;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow:auto;font:inherit;-webkit-user-select:text;user-select:text}' +
    '#perf-m .b{display:flex;gap:8px;flex-wrap:wrap}' +
    '#perf-m button{font:600 15px/1 system-ui;min-height:44px;padding:10px 16px;border:0;border-radius:9px;background:#78d2e2;color:#03121c;cursor:pointer;touch-action:manipulation}' +
    '#perf-m button.v{background:rgba(215,238,244,.16);color:#d7eef4}' +
    '#perf-m button:disabled{opacity:.55;cursor:default}';
  document.head.append(st);

  const box = document.createElement('div');
  box.id = 'perf-m';
  box.innerHTML = `<pre id="perf-t">${tx('perf.ready')}</pre><div class="b"><button id="perf-b">${tx('perf.measure')}</button><button id="perf-k" class="v">${tx('diag.copy')}</button><button id="perf-z" class="v">${tx('rec.copy')}</button></div>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const preEl = document.getElementById('perf-t'),
    btnM = document.getElementById('perf-b'),
    btnK = document.getElementById('perf-k'),
    btnRecord = document.getElementById('perf-z');

  const average = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const percentile = (a, q) => {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
  };
  const summary = (a) => {
    if (!a.length) return null;
    const n = a.length,
      max = a.reduce((m, x) => (x > m ? x : m), 0),
      n25 = a.filter((x) => x > 25).length,
      n50 = a.filter((x) => x > 50).length;
    return {
      n,
      fps: 1000 / average(a),
      median: percentile(a, 0.5),
      p95: percentile(a, 0.95),
      p99: percentile(a, 0.99),
      max,
      over25: (n25 / n) * 100,
      over50: (n50 / n) * 100,
    };
  };
  const ms = (x) => x.toFixed(1) + ' ms';
  const summaryRow = (s) =>
    s
      ? tx('perf.summary', {
          fps: s.fps.toFixed(1),
          median: ms(s.median),
          p95: ms(s.p95),
          p99: ms(s.p99),
          max: ms(s.max),
          over25: s.over25.toFixed(1),
          over50: s.over50.toFixed(1),
        })
      : tx('perf.noFrames');

  let M = null;

  const window = () =>
    tx('perf.window', {
      sw: screen.width,
      sh: screen.height,
      cw: document.documentElement.clientWidth,
      ch: document.documentElement.clientHeight,
      iw: innerWidth,
      ih: innerHeight,
      vw: visualViewport ? Math.round(visualViewport.width) : '?',
      vh: visualViewport ? Math.round(visualViewport.height) : '?',
      orient: PL.orientation,
      dev: PL.device + ' duo=' + PL.duo,
      layout: PL.layout,
    });

  const message = () => {
    if (!M || !M.finished) {
      return (
        (M && M.running ? tx('perf.progress', { s: (M.now / 1000).toFixed(1) }) : tx('perf.first')) + '\n' + window()
      );
    }
    const rows = [
      tx('perf.title'),
      tx('diag.build', { build: ABOUT_APP.version + (ABOUT_APP.commit ? ` (${ABOUT_APP.commit})` : '') }),
      tx('diag.address', { address: location.pathname + location.search + location.hash }),
      tx('diag.device', { device: navigator.userAgent }),
      tx('perf.canvas', { width: cv.width, height: cv.height, cssW: PL.w, cssH: PL.h, dpr: devicePixelRatio }),
      window(),
      tx('diag.renderer', { renderer: gl.engine || 'WebGL2' }),
      `RES_SCALE: ${M.merit0} → ${RES_SCALE}`,
      tx('perf.age', { n: DAYS }),
      tx('perf.saving', { mode: MODE.kind, from: M.degree0, to: measuredIdx, value: Q.get('saving') }),
      tx('diag.errors', { list: CH.length ? '\n  ' + CH.join('\n  ') : tx('diag.none') }),
      '',
      tx('perf.total', { s: (M.period / 1000).toFixed(1), n: M.all.length, summary: summaryRow(summary(M.all)) }),
    ];
    for (let i = 0; i < 4; i++)
      rows.push(
        tx('perf.quarter', {
          i: i + 1,
          from: i ? i * 15 : SCROLL_MS / 1000,
          to: (i + 1) * 15,
          n: M.quarters[i].length,
          summary: summaryRow(summary(M.quarters[i])),
        }),
      );
    rows.push(tx('perf.scroll', { s: SCROLL_MS / 1000, n: M.shift.length, summary: summaryRow(summary(M.shift)) }));
    rows.push(PARTS.summary());
    if (M.longFrames.length) rows.push(tx('diag.longFrames'));
    for (const x of PARTS.longest(M.longFrames))
      rows.push(tx(x.hiddenBy ? 'perf.longHidden' : 'perf.long', { t: x.t, ms: Math.round(x.ms) }), PARTS.row(x));
    return rows.join('\n');
  };

  const copyTex = async (text, btn = btnK, kind = 'diag.copy') => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = text;
      t.readOnly = true;
      t.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text';
      document.body.append(t);
      t.focus();
      t.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
      t.remove();
    }
    btn.textContent = tx(ok ? 'diag.copied' : 'diag.copyFailed');
    setTimeout(() => (btn.textContent = tx(kind)), 2500);
  };
  btnK.onclick = () => copyTex(message());
  btnRecord.onclick = () => copyTex(RECORDER.text(CH), btnRecord, 'rec.copy');

  const drawAll = PARTS.scale('panel', () => {
    if (M && M.running)
      preEl.textContent = [
        tx('perf.progress', { s: (M.now / 1000).toFixed(1) }),
        tx('perf.frames', { n: M.all.length }),
        tx(M.now < SCROLL_MS ? 'perf.moving' : 'perf.still'),
        `RES_SCALE: ${M.merit0} → ${RES_SCALE}`,
      ].join('\n');
    else if (M && M.finished) preEl.textContent = message();
  });
  // Before the measurement the panel shows the size of the window and keeps it up to date while turning and folding
  const prepared = () => {
    if (!M) preEl.textContent = message();
  };
  prepared();
  addEventListener('resize', prepared);

  btnM.onclick = () => {
    if (M && M.running) return;
    const cy = Math.max(BOTTOM, Math.min(TOP, whereTo.cy));
    // from where the camera stands it goes down to BOTTOM and returns; when it is already down, it goes up
    const toCy = cy - BOTTOM < 20 ? TOP : BOTTOM;
    M = {
      running: true,
      finished: false,
      start: 0,
      prev: 0,
      now: 0,
      lastDrawing: 0,
      period: 0,
      merit0: RES_SCALE,
      degree0: measuredIdx,
      fromCy: cy,
      toCy,
      returned: false,
      all: [],
      quarters: [[], [], [], []],
      shift: [],
      longFrames: [],
    };
    btnM.disabled = true;
    btnM.textContent = tx('perf.measuring');
    preEl.textContent = tx('perf.progress', { s: '0.0' });
  };

  const tick = (t) => {
    requestAnimationFrame(tick);
    if (!M || !M.running) return;
    if (!M.start) {
      M.start = M.prev = t;
      return;
    }
    const d = t - M.prev;
    M.prev = t;
    const el = t - M.start;
    const shifts = el < SCROLL_MS;
    if (shifts) {
      const p = Math.max(0, Math.min(1, el / SCROLL_MS));
      const f = p < 0.5 ? p * 2 : (1 - p) * 2;
      const s = f * f * (3 - 2 * f);
      whereTo.cy = Math.max(BOTTOM, Math.min(TOP, M.fromCy + (M.toCy - M.fromCy) * s));
    } else if (!M.returned) {
      whereTo.cy = Math.max(BOTTOM, Math.min(TOP, M.fromCy));
      M.returned = true;
    }
    if (d > 0) {
      M.all.push(d);
      // moving does not count to the quarters, otherwise the first one could not be compared with the others
      if (shifts) M.shift.push(d);
      else M.quarters[Math.min(3, Math.floor(el / 15000))].push(d);
    }
    const c = PARTS.renderFrame;
    if (c && c.ms > PARTS.LONG_MS) M.longFrames.push({ ...c, t: (el / 1000).toFixed(1) });
    M.now = el;
    if (el >= DURATION) {
      M.running = false;
      M.finished = true;
      M.period = el;
      btnM.disabled = false;
      btnM.textContent = tx('perf.again');
      drawAll();
      return;
    }
    if (t - M.lastDrawing > 400) {
      M.lastDrawing = t;
      drawAll();
    }
  };
  requestAnimationFrame(tick);
}
