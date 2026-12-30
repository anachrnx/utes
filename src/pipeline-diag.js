// ---------- measuring pipelines on WebGPU (?pipelines or ?pipelines=old): confirms both the cause and the fix on a real phone.
// Without ?pipelines in the address nothing runs and nothing changes for ordinary players.
if (new URLSearchParams(location.search).has('pipelines')) {
  const Q = new URLSearchParams(location.search),
    OLD_SHAPES = Q.get('pipelines') == 'old',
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
    '#pipelines-m{position:fixed;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));z-index:99;max-width:min(400px,calc(100vw - 16px));padding:8px 10px;border-radius:10px;background:rgba(3,18,28,.92);color:#d7eef4;font:11px/1.35 ui-monospace,Menlo,monospace}' +
    '#pipelines-m pre{margin:0 0 6px;white-space:pre-wrap;word-break:break-word;max-height:38vh;overflow:auto;font:inherit}' +
    '#pipelines-m .b{display:flex;gap:6px;flex-wrap:wrap}' +
    '#pipelines-m button{font:600 12px/1 system-ui;padding:7px 10px;border:0;border-radius:7px;background:#78d2e2;color:#03121c;cursor:pointer}' +
    '#pipelines-m button.v{background:rgba(215,238,244,.16);color:#d7eef4}';
  document.head.append(st);

  const box = document.createElement('div');
  box.id = 'pipelines-m';
  box.innerHTML = `<pre id="rm-t">${tx('diag.loading')}</pre><div class="b"><button id="rm-k">${tx('diag.copy')}</button><button id="rm-z" class="v">${tx('diag.test')}</button><button id="rm-p" class="v"></button></div>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const preEl = document.getElementById('rm-t'),
    btnK = document.getElementById('rm-k'),
    btnRecord = document.getElementById('rm-z'),
    btnP = document.getElementById('rm-p');
  btnP.textContent = OLD_SHAPES ? tx('diag.tryFix') : tx('diag.tryOld');
  btnP.onclick = () => {
    const u = new URL(location.href);
    u.searchParams.set('pipelines', OLD_SHAPES ? '1' : 'old');
    location.href = u.href;
  };

  let gpuInfo = '';
  if (!gl.engine) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpuInfo = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } else gpuInfo = gl.pipelines.adapter || '';

  const M = {
    from: 0,
    sn: 0,
    max: 0,
    n50: 0,
    n100: 0,
    longFrames: [], // { t, ms, sync, async, pms, skipped, action }
    action: tx('diag.idle'),
  };
  let posU = 0,
    trialRunning = false;

  const message = () => {
    const r = gl.pipelines,
      runningSince = M.from ? ((performance.now() - M.from) / 1000).toFixed(1) : '0.0',
      loadedMs = r ? Math.round(r.loadMs) : Math.round(M.from),
      rows = [
        tx('diag.title', { mode: OLD_SHAPES ? tx('diag.modeOld') : tx('diag.modeFix') }),
        tx('diag.build', { build: ABOUT_APP.version + (ABOUT_APP.commit ? ' (' + ABOUT_APP.commit + ')' : '') }),
        tx('diag.address', { address: location.pathname + location.search + location.hash }),
        tx('diag.device', { device: navigator.userAgent }),
        tx('diag.display', {
          screen: screen.width + '×' + screen.height,
          dpr: devicePixelRatio,
          window: innerWidth + '×' + innerHeight,
          canvas: W + '×' + Hh,
          scale: RES_SCALE,
          duo: PL.duo ? 1 : 0,
        }),
        tx('diag.renderer', { renderer: (gl.engine || 'WebGL2') + (gpuInfo ? ' (' + gpuInfo + ')' : '') }),
        tx('perf.age', { n: DAYS }),
        tx('diag.loadTime', { ms: loadedMs }),
      ];
    if (r) {
      rows.push(
        tx('diag.pipesLoad', {
          sync: r.before.sync,
          async: r.before.async,
          prep: Math.round(r.prepMs),
          total: Math.round(r.before.ms),
        }),
        tx('diag.pipesAfter', {
          sync: r.after.sync,
          async: r.after.async,
          ms: Math.round(r.after.ms),
          skipped: gl.omitted || 0,
        }),
      );
    }
    rows.push(
      tx('diag.afterLoad', { s: runningSince, frames: M.sn, max: Math.round(M.max), n50: M.n50, n100: M.n100 }),
    );
    rows.push(PARTS.summary());
    if (M.longFrames.length) {
      rows.push(tx('diag.longFrames'));
      for (const x of PARTS.longest(M.longFrames))
        rows.push(tx('diag.longFrame', { ...x, skipped: x.omit, action: x.action }), PARTS.row(x.parts));
    }
    if (r && r.events.some((u) => u.after)) {
      const after = r.events.filter((u) => u.after);
      rows.push(tx('diag.created', { n: after.length }));
      for (const u of after.slice(0, 25))
        rows.push(`  +${((u.t - r.loadMs) / 1000).toFixed(2)}s: ${u.type} ${u.ms} ms (${u.kind})`);
    }
    rows.push(tx('diag.errors', { list: CH.length ? '\n  ' + CH.join('\n  ') : tx('diag.none') }));
    return rows.join('\n');
  };

  const copyTex = async (text) => {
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
    btnK.textContent = ok ? tx('diag.copied') : tx('diag.copyFailed');
    setTimeout(() => (btnK.textContent = tx('diag.copy')), 2500);
  };
  btnK.onclick = () => copyTex(message());

  // a short automatic test (~20 s): calls guests, predators, events, night and a storm
  btnRecord.onclick = async () => {
    if (trialRunning) return;
    trialRunning = true;
    btnRecord.textContent = tx('diag.running');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
      step = async (kind, f, ms = 1600) => {
        M.action = kind;
        try {
          f();
        } catch (e) {
          writeMusic('ZK', [kind, e]);
        }
        await wait(ms);
      };
    await step('shift', () => {
      whereTo.cx = 0.5;
      whereTo.cy = -22;
    });
    await step(
      'seaTurtle',
      () => {
        HOST = null;
        hostWho = 'turtle';
        hostWhen = T;
      },
      2500,
    );
    await step(
      'manta',
      () => {
        HOST = null;
        hostWho = 'manta';
        hostWhen = T;
      },
      2500,
    );
    for (const d of ['grouper', 'lionfish', 'jack', 'moray']) await step('hunt:' + d, () => huntNow(d), 1800);
    for (const v of ['starfish', 'bottle', 'net']) await step('vec:' + v, () => troubleNew(v), 1600);
    await step('host:coralButterfly', () => summonFish('coralButterfly'), 1600);
    await step(
      'night+jellyfish',
      () => {
        TIME_SHIFT += 12 * 3600e3;
        GLOW = 1;
        newLight(0.5);
        submitDraw(Ld, 0.5);
        whereTo.cx = 0;
        whereTo.cy = -60;
      },
      2600,
    );
    await step(
      'depth+storm',
      () => {
        WEATHER = { clouds: 1, rain: 6, wind: 60, have: true, fixed: true };
        whereTo.cy = -108;
      },
      2200,
    );
    M.action = tx('diag.done');
    btnRecord.textContent = tx('diag.again');
    trialRunning = false;
  };

  const drawAll = PARTS.scale('panel', () => {
    const r = gl.pipelines,
      rows = [
        tx('diag.short.head', {
          mode: OLD_SHAPES ? tx('diag.short.old') : tx('diag.short.fix'),
          renderer: gl.engine || 'WebGL2',
          canvas: W + '×' + Hh,
        }),
        r
          ? tx('diag.short.loadFull', {
              ms: Math.round(r.loadMs),
              sync: r.before.sync,
              async: r.before.async,
              prep: Math.round(r.prepMs),
            })
          : tx('diag.short.load', { ms: Math.round(M.from) }),
        r
          ? tx('diag.short.after', {
              sync: r.after.sync,
              async: r.after.async,
              ms: Math.round(r.after.ms),
              skipped: gl.omitted || 0,
            })
          : '',
        tx('diag.short.frames', {
          frames: M.sn,
          max: Math.round(M.max),
          n50: M.n50,
          n100: M.n100,
          action: M.action,
        }),
      ].filter(Boolean);
    if (M.longFrames.length) {
      const x = M.longFrames.at(-1);
      rows.push(tx('diag.short.last', { ...x, action: x.action }));
    }
    if (CH.length) rows.push(tx('diag.errorsLive') + '\n' + CH.slice(-4).join('\n'));
    preEl.textContent = rows.join('\n');
  });

  const tick = (t) => {
    requestAnimationFrame(tick);
    if (gl.pipelines ? !gl.pipelines.loaded : !FRAME_NO) return;
    if (!M.from) {
      M.from = t;
      drawAll();
      return;
    }
    const s = gl.pipelines ? gl.pipelines.renderFrame : { sync: 0, async: 0, ms: 0, omit: 0 };
    if (gl.pipelines) gl.pipelines.renderFrame = { sync: 0, async: 0, ms: 0, omit: 0 };
    const c = PARTS.renderFrame;
    if (!c || c.hiddenBy) return; // leaving Safari is not a freeze
    const d = c.ms;
    M.sn++;
    if (d > M.max) M.max = d;
    if (d > PARTS.LONG_MS) {
      M.n50++;
      if (d > 100) M.n100++;
      M.longFrames.push({
        t: ((t - M.from) / 1000).toFixed(1),
        ms: Math.round(d),
        sync: s.sync,
        async: s.async,
        pms: Math.round(s.ms),
        omit: s.omit,
        action: M.action,
        parts: c,
      });
      if (M.longFrames.length > 400) M.longFrames.shift();
    }
    if (t - posU > 400) {
      posU = t;
      drawAll();
    }
  };
  requestAnimationFrame(tick);
}
