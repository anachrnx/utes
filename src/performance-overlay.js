// ---------- měření výkonu na telefonu (?vykon): 60 s snímků, z toho 10 s posouvání kamery dolů a zpět.
// Bez ?vykon v adrese se nespustí nic a pro běžné hráče se nic nemění.
if (new URLSearchParams(location.search).has('vykon')) {
  const Q = new URLSearchParams(location.search),
    DUR = 60000,
    POSUN_MS = 10000,
    CH = [],
    zapisCh = (k, a) => {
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
      zapisCh(k, a);
      o(...a);
    };
  }
  addEventListener('error', (e) => zapisCh('ERR', [e.message + ' :' + (e.lineno || 0)]));
  addEventListener('unhandledrejection', (e) => zapisCh('REJ', [e.reason]));

  // bez rozmazaného pozadí: počítalo by se každý snímek a zkreslilo by měření
  const st = document.createElement('style');
  st.textContent =
    '#vykon-m{position:fixed;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));z-index:99;max-width:440px;box-sizing:border-box;padding:12px 14px;border-radius:12px;background:rgba(3,18,28,.92);color:#d7eef4;font:13px/1.4 ui-monospace,Menlo,monospace}' +
    '#vykon-m pre{margin:0 0 10px;white-space:pre-wrap;word-break:break-word;max-height:52vh;overflow:auto;font:inherit;-webkit-user-select:text;user-select:text}' +
    '#vykon-m .b{display:flex;gap:8px;flex-wrap:wrap}' +
    '#vykon-m button{font:600 15px/1 system-ui;min-height:44px;padding:10px 16px;border:0;border-radius:9px;background:#78d2e2;color:#03121c;cursor:pointer;touch-action:manipulation}' +
    '#vykon-m button.v{background:rgba(215,238,244,.16);color:#d7eef4}' +
    '#vykon-m button:disabled{opacity:.55;cursor:default}';
  document.head.append(st);

  const box = document.createElement('div');
  box.id = 'vykon-m';
  box.innerHTML = `<pre id="vykon-t">${tx('perf.ready')}</pre><div class="b"><button id="vykon-b">${tx('perf.measure')}</button><button id="vykon-k" class="v">${tx('diag.copy')}</button><button id="vykon-z" class="v">${tx('rec.copy')}</button></div>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const pre = document.getElementById('vykon-t'),
    btnM = document.getElementById('vykon-b'),
    btnK = document.getElementById('vykon-k'),
    btnZ = document.getElementById('vykon-z');

  const prumer = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const percentil = (a, q) => {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
  };
  const souhrn = (a) => {
    if (!a.length) return null;
    const n = a.length,
      max = a.reduce((m, x) => (x > m ? x : m), 0),
      n25 = a.filter((x) => x > 25).length,
      n50 = a.filter((x) => x > 50).length;
    return {
      n,
      fps: 1000 / prumer(a),
      med: percentil(a, 0.5),
      p95: percentil(a, 0.95),
      p99: percentil(a, 0.99),
      max,
      nad25: (n25 / n) * 100,
      nad50: (n50 / n) * 100,
    };
  };
  const ms = (x) => x.toFixed(1) + ' ms';
  const radekSouhrnu = (s) =>
    s
      ? tx('perf.summary', {
          fps: s.fps.toFixed(1),
          med: ms(s.med),
          p95: ms(s.p95),
          p99: ms(s.p99),
          max: ms(s.max),
          over25: s.nad25.toFixed(1),
          over50: s.nad50.toFixed(1),
        })
      : tx('perf.noFrames');

  let M = null;

  const okno = () =>
    tx('perf.window', {
      sw: screen.width,
      sh: screen.height,
      cw: document.documentElement.clientWidth,
      ch: document.documentElement.clientHeight,
      iw: innerWidth,
      ih: innerHeight,
      vw: visualViewport ? Math.round(visualViewport.width) : '?',
      vh: visualViewport ? Math.round(visualViewport.height) : '?',
      orient: PL.orientace,
      dev: PL.zar + ' duo=' + PL.duo,
      layout: PL.roz,
    });

  const zprava = () => {
    if (!M || !M.hotovo) {
      return (M && M.bezi ? tx('perf.progress', { s: (M.ted / 1000).toFixed(1) }) : tx('perf.first')) + '\n' + okno();
    }
    const radky = [
      tx('perf.title'),
      tx('diag.build', { build: O_APLIKACI.verze + (O_APLIKACI.commit ? ` (${O_APLIKACI.commit})` : '') }),
      tx('diag.address', { address: location.pathname + location.search + location.hash }),
      tx('diag.device', { device: navigator.userAgent }),
      tx('perf.canvas', { width: cv.width, height: cv.height, cssW: PL.w, cssH: PL.h, dpr: devicePixelRatio }),
      okno(),
      tx('diag.renderer', { renderer: gl.jadro || 'WebGL2' }),
      `MERIT: ${M.merit0} → ${MERIT}`,
      tx('perf.age', { n: DNU }),
      tx('perf.saving', { mode: REZIM.jm, from: M.stup0, to: merI, value: Q.get('uspora') }),
      tx('diag.errors', { list: CH.length ? '\n  ' + CH.join('\n  ') : tx('diag.none') }),
      '',
      tx('perf.total', { s: (M.doba / 1000).toFixed(1), n: M.vse.length, summary: radekSouhrnu(souhrn(M.vse)) }),
    ];
    for (let i = 0; i < 4; i++)
      radky.push(
        tx('perf.quarter', {
          i: i + 1,
          from: i ? i * 15 : POSUN_MS / 1000,
          to: (i + 1) * 15,
          n: M.ctvrtiny[i].length,
          summary: radekSouhrnu(souhrn(M.ctvrtiny[i])),
        }),
      );
    radky.push(tx('perf.scroll', { s: POSUN_MS / 1000, n: M.posun.length, summary: radekSouhrnu(souhrn(M.posun)) }));
    radky.push(CASTI.souhrn());
    if (M.dlouhe.length) radky.push(tx('diag.longFrames'));
    for (const x of CASTI.nejdelsi(M.dlouhe))
      radky.push(tx(x.skryto ? 'perf.longHidden' : 'perf.long', { t: x.t, ms: Math.round(x.ms) }), CASTI.radek(x));
    return radky.join('\n');
  };

  const kopiruj = async (text, btn = btnK, jm = 'diag.copy') => {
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
    setTimeout(() => (btn.textContent = tx(jm)), 2500);
  };
  btnK.onclick = () => kopiruj(zprava());
  btnZ.onclick = () => kopiruj(ZAZNAMNIK.text(CH), btnZ, 'rec.copy');

  const vykresli = CASTI.mer('panel', () => {
    if (M && M.bezi)
      pre.textContent = [
        tx('perf.progress', { s: (M.ted / 1000).toFixed(1) }),
        tx('perf.frames', { n: M.vse.length }),
        tx(M.ted < POSUN_MS ? 'perf.moving' : 'perf.still'),
        `MERIT: ${M.merit0} → ${MERIT}`,
      ].join('\n');
    else if (M && M.hotovo) pre.textContent = zprava();
  });
  // Před měřením panel ukazuje velikost okna a drží ji aktuální při otáčení a skládání
  const pripraveno = () => {
    if (!M) pre.textContent = zprava();
  };
  pripraveno();
  addEventListener('resize', pripraveno);

  btnM.onclick = () => {
    if (M && M.bezi) return;
    const cy = Math.max(DOLE, Math.min(NAHORE, kam.cy));
    // z místa, kde kamera stojí, sjede dolů až na DOLE a vrátí se; když už je dole, vyjede nahoru
    const doCy = cy - DOLE < 20 ? NAHORE : DOLE;
    M = {
      bezi: true,
      hotovo: false,
      start: 0,
      prev: 0,
      ted: 0,
      posledKresba: 0,
      doba: 0,
      merit0: MERIT,
      stup0: merI,
      odCy: cy,
      doCy,
      vratil: false,
      vse: [],
      ctvrtiny: [[], [], [], []],
      posun: [],
      dlouhe: [],
    };
    btnM.disabled = true;
    btnM.textContent = tx('perf.measuring');
    pre.textContent = tx('perf.progress', { s: '0.0' });
  };

  const tik = (t) => {
    requestAnimationFrame(tik);
    if (!M || !M.bezi) return;
    if (!M.start) {
      M.start = M.prev = t;
      return;
    }
    const d = t - M.prev;
    M.prev = t;
    const el = t - M.start;
    const posouva = el < POSUN_MS;
    if (posouva) {
      const p = Math.max(0, Math.min(1, el / POSUN_MS));
      const f = p < 0.5 ? p * 2 : (1 - p) * 2;
      const s = f * f * (3 - 2 * f);
      kam.cy = Math.max(DOLE, Math.min(NAHORE, M.odCy + (M.doCy - M.odCy) * s));
    } else if (!M.vratil) {
      kam.cy = Math.max(DOLE, Math.min(NAHORE, M.odCy));
      M.vratil = true;
    }
    if (d > 0) {
      M.vse.push(d);
      // posouvání se do čtvrtin nepočítá, jinak by první nešla srovnat s ostatními
      if (posouva) M.posun.push(d);
      else M.ctvrtiny[Math.min(3, Math.floor(el / 15000))].push(d);
    }
    const c = CASTI.snimek;
    if (c && c.ms > CASTI.DLOUHY) M.dlouhe.push({ ...c, t: (el / 1000).toFixed(1) });
    M.ted = el;
    if (el >= DUR) {
      M.bezi = false;
      M.hotovo = true;
      M.doba = el;
      btnM.disabled = false;
      btnM.textContent = tx('perf.again');
      vykresli();
      return;
    }
    if (t - M.posledKresba > 400) {
      M.posledKresba = t;
      vykresli();
    }
  };
  requestAnimationFrame(tik);
}
