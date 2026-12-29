// ---------- měření rour na WebGPU (?roury nebo ?roury=stare): potvrdí příčinu i opravu na skutečném telefonu.
// Bez ?roury v adrese se nespustí nic a pro běžné hráče se nic nemění.
if (new URLSearchParams(location.search).has('roury')) {
  const Q = new URLSearchParams(location.search),
    STARE = Q.get('roury') == 'stare',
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
    '#roury-m{position:fixed;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));z-index:99;max-width:min(400px,calc(100vw - 16px));padding:8px 10px;border-radius:10px;background:rgba(3,18,28,.92);color:#d7eef4;font:11px/1.35 ui-monospace,Menlo,monospace}' +
    '#roury-m pre{margin:0 0 6px;white-space:pre-wrap;word-break:break-word;max-height:38vh;overflow:auto;font:inherit}' +
    '#roury-m .b{display:flex;gap:6px;flex-wrap:wrap}' +
    '#roury-m button{font:600 12px/1 system-ui;padding:7px 10px;border:0;border-radius:7px;background:#78d2e2;color:#03121c;cursor:pointer}' +
    '#roury-m button.v{background:rgba(215,238,244,.16);color:#d7eef4}';
  document.head.append(st);

  const box = document.createElement('div');
  box.id = 'roury-m';
  box.innerHTML = `<pre id="rm-t">${tx('diag.loading')}</pre><div class="b"><button id="rm-k">${tx('diag.copy')}</button><button id="rm-z" class="v">${tx('diag.test')}</button><button id="rm-p" class="v"></button></div>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const pre = document.getElementById('rm-t'),
    btnK = document.getElementById('rm-k'),
    btnZ = document.getElementById('rm-z'),
    btnP = document.getElementById('rm-p');
  btnP.textContent = STARE ? tx('diag.tryFix') : tx('diag.tryOld');
  btnP.onclick = () => {
    const u = new URL(location.href);
    u.searchParams.set('roury', STARE ? '1' : 'stare');
    location.href = u.href;
  };

  let gpuInfo = '';
  if (!gl.jadro) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpuInfo = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  } else gpuInfo = gl.roury.adapter || '';

  const M = {
    od: 0,
    sn: 0,
    max: 0,
    n50: 0,
    n100: 0,
    dlouhe: [], // { t, ms, sync, async, pms, vynech, akce }
    akce: tx('diag.idle'),
  };
  let posU = 0,
    zkBezi = false;

  const zprava = () => {
    const r = gl.roury,
      beziS = M.od ? ((performance.now() - M.od) / 1000).toFixed(1) : '0.0',
      nac = r ? Math.round(r.nacteniMs) : Math.round(M.od),
      radky = [
        tx('diag.title', { mode: STARE ? tx('diag.modeOld') : tx('diag.modeFix') }),
        tx('diag.build', { build: O_APLIKACI.verze + (O_APLIKACI.commit ? ' (' + O_APLIKACI.commit + ')' : '') }),
        tx('diag.address', { address: location.pathname + location.search + location.hash }),
        tx('diag.device', { device: navigator.userAgent }),
        tx('diag.display', {
          screen: screen.width + '×' + screen.height,
          dpr: devicePixelRatio,
          window: innerWidth + '×' + innerHeight,
          canvas: W + '×' + Hh,
          scale: MERIT,
          duo: PL.duo ? 1 : 0,
        }),
        tx('diag.renderer', { renderer: (gl.jadro || 'WebGL2') + (gpuInfo ? ' (' + gpuInfo + ')' : '') }),
        tx('perf.age', { n: DNU }),
        tx('diag.loadTime', { ms: nac }),
      ];
    if (r) {
      radky.push(
        tx('diag.pipesLoad', {
          sync: r.pred.sync,
          async: r.pred.async,
          prep: Math.round(r.pripravaMs),
          total: Math.round(r.pred.ms),
        }),
        tx('diag.pipesAfter', {
          sync: r.po.sync,
          async: r.po.async,
          ms: Math.round(r.po.ms),
          skipped: gl.vynechane || 0,
        }),
      );
    }
    radky.push(tx('diag.afterLoad', { s: beziS, frames: M.sn, max: Math.round(M.max), n50: M.n50, n100: M.n100 }));
    radky.push(CASTI.souhrn());
    if (M.dlouhe.length) {
      radky.push(tx('diag.longFrames'));
      for (const x of CASTI.nejdelsi(M.dlouhe))
        radky.push(tx('diag.longFrame', { ...x, skipped: x.vynech, action: x.akce }), CASTI.radek(x.casti));
    }
    if (r && r.udalosti.some((u) => u.po)) {
      const po = r.udalosti.filter((u) => u.po);
      radky.push(tx('diag.created', { n: po.length }));
      for (const u of po.slice(0, 25))
        radky.push(`  +${((u.t - r.nacteniMs) / 1000).toFixed(2)}s: ${u.typ} ${u.ms} ms (${u.jm})`);
    }
    radky.push(tx('diag.errors', { list: CH.length ? '\n  ' + CH.join('\n  ') : tx('diag.none') }));
    return radky.join('\n');
  };

  const kopiruj = async (text) => {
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
  btnK.onclick = () => kopiruj(zprava());

  // krátká automatická zkouška (~20 s): přivolá hosty, dravce, události, noc i bouři
  btnZ.onclick = async () => {
    if (zkBezi) return;
    zkBezi = true;
    btnZ.textContent = tx('diag.running');
    const cekej = (ms) => new Promise((r) => setTimeout(r, ms)),
      krok = async (jm, f, ms = 1600) => {
        M.akce = jm;
        try {
          f();
        } catch (e) {
          zapisCh('ZK', [jm, e]);
        }
        await cekej(ms);
      };
    await krok('posun', () => {
      kam.cx = 0.5;
      kam.cy = -22;
    });
    await krok(
      'kareta',
      () => {
        HOST = null;
        hostKdo = 'zelva';
        hostKdy = T;
      },
      2500,
    );
    await krok(
      'manta',
      () => {
        HOST = null;
        hostKdo = 'manta';
        hostKdy = T;
      },
      2500,
    );
    for (const d of ['kanic', 'perutyn', 'kranas', 'murena']) await krok('lov:' + d, () => lovHned(d), 1800);
    for (const v of ['hvezda', 'lahev', 'sit']) await krok('vec:' + v, () => neporNova(v), 1600);
    await krok('host:pomec', () => privolejRybu('pomec'), 1600);
    await krok(
      'noc+meduzy',
      () => {
        ROZD += 12 * 3600e3;
        SVIT = 1;
        noveSvetlo(0.5);
        zadej(Ld, 0.5);
        kam.cx = 0;
        kam.cy = -60;
      },
      2600,
    );
    await krok(
      'hloubka+boure',
      () => {
        POC = { mraky: 1, dest: 6, vitr: 60, mam: true, pevne: true };
        kam.cy = -108;
      },
      2200,
    );
    M.akce = tx('diag.done');
    btnZ.textContent = tx('diag.again');
    zkBezi = false;
  };

  const vykresli = CASTI.mer('panel', () => {
    const r = gl.roury,
      radky = [
        tx('diag.short.head', {
          mode: STARE ? tx('diag.short.old') : tx('diag.short.fix'),
          renderer: gl.jadro || 'WebGL2',
          canvas: W + '×' + Hh,
        }),
        r
          ? tx('diag.short.loadFull', {
              ms: Math.round(r.nacteniMs),
              sync: r.pred.sync,
              async: r.pred.async,
              prep: Math.round(r.pripravaMs),
            })
          : tx('diag.short.load', { ms: Math.round(M.od) }),
        r
          ? tx('diag.short.after', {
              sync: r.po.sync,
              async: r.po.async,
              ms: Math.round(r.po.ms),
              skipped: gl.vynechane || 0,
            })
          : '',
        tx('diag.short.frames', {
          frames: M.sn,
          max: Math.round(M.max),
          n50: M.n50,
          n100: M.n100,
          action: M.akce,
        }),
      ].filter(Boolean);
    if (M.dlouhe.length) {
      const x = M.dlouhe.at(-1);
      radky.push(tx('diag.short.last', { ...x, action: x.akce }));
    }
    if (CH.length) radky.push(tx('diag.errorsLive') + '\n' + CH.slice(-4).join('\n'));
    pre.textContent = radky.join('\n');
  });

  const tik = (t) => {
    requestAnimationFrame(tik);
    if (gl.roury ? !gl.roury.nacteno : !SNIM) return;
    if (!M.od) {
      M.od = t;
      vykresli();
      return;
    }
    const s = gl.roury ? gl.roury.snimek : { sync: 0, async: 0, ms: 0, vynech: 0 };
    if (gl.roury) gl.roury.snimek = { sync: 0, async: 0, ms: 0, vynech: 0 };
    const c = CASTI.snimek;
    if (!c || c.skryto) return; // odchod ze Safari není zaseknutí
    const d = c.ms;
    M.sn++;
    if (d > M.max) M.max = d;
    if (d > CASTI.DLOUHY) {
      M.n50++;
      if (d > 100) M.n100++;
      M.dlouhe.push({
        t: ((t - M.od) / 1000).toFixed(1),
        ms: Math.round(d),
        sync: s.sync,
        async: s.async,
        pms: Math.round(s.ms),
        vynech: s.vynech,
        akce: M.akce,
        casti: c,
      });
      if (M.dlouhe.length > 400) M.dlouhe.shift();
    }
    if (t - posU > 400) {
      posU = t;
      vykresli();
    }
  };
  requestAnimationFrame(tik);
}
