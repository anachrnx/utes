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
  const GE = {};
  let n = 0,
    t0 = performance.now(),
    m = 0,
    sl = 0,
    cek = 0,
    pohybu = 0,
    mx = 0,
    pos = t0,
    ge = '';
  const smy = (t) => {
    requestAnimationFrame(smy);
    const d = t - pos;
    pos = t;
    n++;
    mx = Math.max(mx, d);
    if (pohyb) {
      pohybu++;
      if (d > 1.5 * hz) sl++;
      if (stoji) cek++;
    }
    if (t - t0 < 1000) return;
    if (!gl.jadro) for (let c; (c = gl.getError());) GE[c] = (GE[c] || 0) + 1;
    ge = Object.keys(GE).length ? ' GL chyby ' + JSON.stringify(GE) : '';
    const hot = OBRAZY.filter((o) => o.hot).length;
    e.textContent =
      `${gl.jadro || 'WebGL2'} ${W}x${Hh} dpr ${devicePixelRatio} mer ${MERIT} duo ${PL.duo ? 1 : 0}\n` +
      `fps ${((n * 1000) / (t - t0)).toFixed(0)} nejhorsi ${mx.toFixed(0)} ms, obnovovaci ${(1000 / hz).toFixed(0)} Hz, KUSU ${KUSU}\n` +
      `posun: ${pohybu} snimku, pomalych ${sl}, kamera cekala ${cek}; obrazy ${hot}/${OBRAZY.length}${ge}\n` +
      meze.join('\n') +
      '\n' +
      ch.join('\n');
    n = pohybu = sl = cek = 0;
    mx = 0;
    t0 = t;
  };
  requestAnimationFrame(smy);
}
