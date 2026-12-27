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

  const st = document.createElement('style');
  st.textContent =
    '#roury-m{position:fixed;top:max(8px,env(safe-area-inset-top));left:max(8px,env(safe-area-inset-left));z-index:99;max-width:min(400px,calc(100vw - 16px));padding:8px 10px;border-radius:10px;background:rgba(3,18,28,.84);color:#d7eef4;font:11px/1.35 ui-monospace,Menlo,monospace;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}' +
    '#roury-m pre{margin:0 0 6px;white-space:pre-wrap;word-break:break-word;max-height:38vh;overflow:auto;font:inherit}' +
    '#roury-m .b{display:flex;gap:6px;flex-wrap:wrap}' +
    '#roury-m button{font:600 12px/1 system-ui;padding:7px 10px;border:0;border-radius:7px;background:#78d2e2;color:#03121c;cursor:pointer}' +
    '#roury-m button.v{background:rgba(215,238,244,.16);color:#d7eef4}';
  document.head.append(st);

  const box = document.createElement('div');
  box.id = 'roury-m';
  box.innerHTML =
    '<pre id="rm-t">Načítám…</pre><div class="b"><button id="rm-k">Kopírovat</button><button id="rm-z" class="v">Zkouška</button><button id="rm-p" class="v"></button></div>';
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const pre = document.getElementById('rm-t'),
    btnK = document.getElementById('rm-k'),
    btnZ = document.getElementById('rm-z'),
    btnP = document.getElementById('rm-p');
  btnP.textContent = STARE ? 'Zkusit opravu' : 'Zkusit staré';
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
    akce: 'volně',
  };
  let posT = 0,
    posU = 0,
    zkBezi = false;

  const zprava = () => {
    const r = gl.roury,
      beziS = M.od ? ((performance.now() - M.od) / 1000).toFixed(1) : '0.0',
      nac = r ? Math.round(r.nacteniMs) : Math.round(M.od),
      radky = [
        `Útes — měření rour (${STARE ? 'staré synchronní' : 'oprava async'})`,
        `Sestavení: ${O_APLIKACI.verze}${O_APLIKACI.commit ? ' (' + O_APLIKACI.commit + ')' : ''}`,
        `Adresa: ${location.pathname + location.search + location.hash}`,
        `Zařízení: ${navigator.userAgent}`,
        `Displej: ${screen.width}×${screen.height} @${devicePixelRatio}, okno ${innerWidth}×${innerHeight}, plátno ${W}×${Hh}, mer ${MERIT}, duo ${PL.duo ? 1 : 0}`,
        `Jádro: ${gl.jadro || 'WebGL2'}${gpuInfo ? ' (' + gpuInfo + ')' : ''}`,
        `Načítání: ${nac} ms`,
      ];
    if (r) {
      radky.push(
        `Roury při načítání: sync ${r.pred.sync}, async ${r.pred.async}, příprava ${Math.round(r.pripravaMs)} ms (součet ${Math.round(r.pred.ms)} ms)`,
        `Roury po načítání: sync ${r.po.sync}, async ${r.po.async}, čas ${Math.round(r.po.ms)} ms, vynecháno ${gl.vynechane || 0}`,
      );
    }
    radky.push(
      `Po načítání (${beziS} s, ${M.sn} snímků): nejhorší ${Math.round(M.max)} ms, >50 ms: ${M.n50}, >100 ms: ${M.n100}`,
    );
    if (M.dlouhe.length) {
      radky.push('Dlouhé snímky (>50 ms):');
      for (const x of M.dlouhe.slice(-25))
        radky.push(
          `  +${x.t}s: ${x.ms} ms | roury sync ${x.sync}, async ${x.async} (${x.pms} ms), vynech ${x.vynech} [${x.akce}]`,
        );
    }
    if (r && r.udalosti.some((u) => u.po)) {
      const po = r.udalosti.filter((u) => u.po);
      radky.push(`Vytvořené roury po načítání (${po.length}):`);
      for (const u of po.slice(0, 25))
        radky.push(`  +${((u.t - r.nacteniMs) / 1000).toFixed(2)}s: ${u.typ} ${u.ms} ms (${u.jm})`);
    }
    radky.push('Chyby: ' + (CH.length ? '\n  ' + CH.join('\n  ') : 'žádné'));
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
    btnK.textContent = ok ? 'Zkopírováno' : 'Nejde to, pošli snímek';
    setTimeout(() => (btnK.textContent = 'Kopírovat'), 2500);
  };
  btnK.onclick = () => kopiruj(zprava());

  // krátká automatická zkouška (~20 s): přivolá hosty, dravce, události, noc i bouři
  btnZ.onclick = async () => {
    if (zkBezi) return;
    zkBezi = true;
    btnZ.textContent = 'Běží…';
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
    for (const d of ['kanic', 'perutyn', 'kranas', 'murena'])
      await krok('lov:' + d, () => lovHned(d), 1800);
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
    M.akce = 'hotovo';
    btnZ.textContent = 'Znovu';
    zkBezi = false;
  };

  const vykresli = () => {
    const r = gl.roury,
      radky = [
        `${STARE ? 'STARÉ (sync)' : 'OPRAVA (async)'} · ${gl.jadro || 'WebGL2'} · ${W}×${Hh}`,
        r
          ? `Načtení ${Math.round(r.nacteniMs)} ms | před: s${r.pred.sync} a${r.pred.async} (${Math.round(r.pripravaMs)} ms)`
          : `Načtení ${Math.round(M.od)} ms`,
        r
          ? `Po načtení: s${r.po.sync} a${r.po.async} (${Math.round(r.po.ms)} ms), vynech ${gl.vynechane || 0}`
          : '',
        `Snímky ${M.sn} | nejh. ${Math.round(M.max)} ms | >50: ${M.n50}, >100: ${M.n100} [${M.akce}]`,
      ].filter(Boolean);
    if (M.dlouhe.length) {
      const x = M.dlouhe.at(-1);
      radky.push(`Posl. >50 ms: ${x.ms} ms (s${x.sync} a${x.async}, ${x.pms} ms) [${x.akce}]`);
    }
    if (CH.length) radky.push('CHYBY:\n' + CH.slice(-4).join('\n'));
    pre.textContent = radky.join('\n');
  };

  const tik = (t) => {
    requestAnimationFrame(tik);
    if (gl.roury ? !gl.roury.nacteno : !SNIM) return;
    if (!M.od) {
      M.od = t;
      posT = t;
      vykresli();
      return;
    }
    const d = t - posT;
    posT = t;
    const s = gl.roury ? gl.roury.snimek : { sync: 0, async: 0, ms: 0, vynech: 0 };
    M.sn++;
    if (d > M.max) M.max = d;
    if (d > 50) {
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
      });
      if (M.dlouhe.length > 60) M.dlouhe.shift();
    }
    if (gl.roury) gl.roury.snimek = { sync: 0, async: 0, ms: 0, vynech: 0 };
    if (t - posU > 400) {
      posU = t;
      vykresli();
    }
  };
  requestAnimationFrame(tik);
}
