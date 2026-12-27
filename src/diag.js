// ---------- diagnostika: s ?diag v adrese se přes obraz vypíše, co se děje (chyby, mezní hodnoty grafiky, plynulost posouvání). Jinak se nespustí vůbec
if (new URLSearchParams(location.search).has('diag')) {
  const ch = [],
    zapis = (k, a) => {
      ch.push(
        k +
          ' ' +
          a
            .map((x) => (x && x.message) || (typeof x == 'object' ? JSON.stringify(x) : String(x)))
            .join(' ')
            .slice(0, 160),
      );
      if (ch.length > 8) ch.shift();
    };
  for (const k of ['error', 'warn']) {
    const o = console[k].bind(console);
    console[k] = (...a) => {
      zapis(k, a);
      o(...a);
    };
  }
  addEventListener('error', (e) => zapis('ERR', [e.message + ' ' + (e.lineno || '')]));
  addEventListener('unhandledrejection', (e) => zapis('REJ', [e.reason]));
  const e = document.createElement('pre');
  e.style.cssText =
    'position:fixed;left:0;top:0;z-index:99;margin:0;padding:6px 8px;max-width:100vw;box-sizing:border-box;pointer-events:none;font:10px/1.25 ui-monospace,Menlo,monospace;color:#bff;background:rgba(0,0,0,.6);white-space:pre-wrap;word-break:break-all';
  document.body.append(e);
  const meze = [];
  if (!gl.jadro) {
    const d = gl.getExtension('WEBGL_debug_renderer_info');
    meze.push('GPU ' + (d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)));
    meze.push(
      [
        'MAX_SAMPLES',
        'MAX_TEXTURE_SIZE',
        'MAX_RENDERBUFFER_SIZE',
        'MAX_COLOR_ATTACHMENTS',
        'MAX_DRAW_BUFFERS',
        'MAX_TEXTURE_IMAGE_UNITS',
        'MAX_FRAGMENT_UNIFORM_VECTORS',
        'MAX_VARYING_VECTORS',
      ]
        .map((k) => k.slice(4) + ' ' + gl.getParameter(gl[k]))
        .join(', '),
    );
    meze.push(
      'rozsireni ' +
        [
          'EXT_color_buffer_float',
          'EXT_color_buffer_half_float',
          'OES_texture_float_linear',
          'EXT_texture_filter_anisotropic',
        ]
          .map((k) => k.replace(/^(EXT|OES)_/, '') + ':' + +!!gl.getExtension(k))
          .join(' '),
    );
  }
  const GE = {},
    C = { fr: 0, p25: 0, p50: 0, mx: 0, cek: 0, stal: 0, kus: 9, fps: 999, hot: 9, okna: 0, prvni: 0 };
  let n = 0,
    t0 = performance.now(),
    sl = 0,
    cek = 0,
    pohybu = 0,
    mx = 0,
    pos = t0,
    ge = '',
    py = 0,
    bylPohyb = false;
  const smy = (t) => {
    requestAnimationFrame(smy);
    const d = t - pos;
    pos = t;
    n++;
    mx = Math.max(mx, d);
    if (pohyb) {
      pohybu++;
      C.fr++;
      if (d > 1.5 * hz) sl++;
      if (d > 25) C.p25++;
      if (d > 50) C.p50++;
      if (d > C.mx) C.mx = d;
      if (!bylPohyb) C.prvni = C.prvni || d;
      if (stoji) {
        cek++;
        C.cek++;
      }
      if (Math.abs(kam.y - py) < 1e-6 && Math.abs(kam.cy - kam.y) > 0.5) C.stal++;
      C.kus = Math.min(C.kus, KUSU);
      C.hot = Math.min(C.hot, OBRAZY.filter((o) => o.hot).length);
    }
    bylPohyb = pohyb;
    py = kam.y;
    if (t - t0 < 1000) return;
    if (pohybu > 20) {
      C.okna++;
      C.fps = Math.min(C.fps, (pohybu * 1000) / (t - t0));
    }
    if (!gl.jadro) for (let c; (c = gl.getError());) GE[c] = (GE[c] || 0) + 1;
    ge = Object.keys(GE).length ? ' GL chyby ' + JSON.stringify(GE) : '';
    const hot = OBRAZY.filter((o) => o.hot).length;
    e.textContent =
      `${gl.jadro || 'WebGL2'} ${W}x${Hh} dpr ${devicePixelRatio} mer ${MERIT} duo ${PL.duo ? 1 : 0}\n` +
      `ted: fps ${((n * 1000) / (t - t0)).toFixed(0)} nejhorsi ${mx.toFixed(0)} ms, obnovovaci ${(1000 / hz).toFixed(0)} Hz, KUSU ${KUSU}, posun ${pohybu} snimku, pomalych ${sl}, kamera cekala ${cek}, obrazy ${hot}/${OBRAZY.length}${ge}\n` +
      `od startu v posunu: ${C.fr} snimku, nad 25 ms ${C.p25}, nad 50 ms ${C.p50}, nejhorsi ${C.mx.toFixed(0)} ms, prvni snimek posunu ${C.prvni.toFixed(0)} ms\n` +
      `kamera cekala ${C.cek}x, kamera stala ${C.stal}x, nejnizsi KUSU ${C.kus}, nejnizsi fps v posunu ${C.okna ? C.fps.toFixed(0) : '-'}, nejmene obrazu ${C.hot}\n` +
      meze.join('\n') +
      '\n' +
      ch.join('\n');
    n = pohybu = sl = cek = 0;
    mx = 0;
    t0 = t;
  };
  requestAnimationFrame(smy);
}
