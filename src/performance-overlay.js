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
  box.innerHTML =
    '<pre id="vykon-t">Připraveno. Klepni na Měřit — měří se 60 s, z toho 10 s se kamera plynule posune dolů a zpět.</pre><div class="b"><button id="vykon-b">Měřit</button><button id="vykon-k" class="v">Kopírovat</button></div>';
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel'])
    box.addEventListener(e, (x) => x.stopPropagation());

  const pre = document.getElementById('vykon-t'),
    btnM = document.getElementById('vykon-b'),
    btnK = document.getElementById('vykon-k');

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
      ? `${s.fps.toFixed(1)} fps | medián ${ms(s.med)} | p95 ${ms(s.p95)} | p99 ${ms(s.p99)} | nejdelší ${ms(s.max)} | >25 ms ${s.nad25.toFixed(1)} % | >50 ms ${s.nad50.toFixed(1)} %`
      : 'žádné snímky';

  let M = null;

  const zprava = () => {
    if (!M || !M.hotovo) {
      return M && M.bezi ? `Měřím… ${(M.ted / 1000).toFixed(1)} / 60 s` : 'Nejdřív klepni na Měřit.';
    }
    const radky = [
      'Útes — měření výkonu (?vykon)',
      `Sestavení: ${O_APLIKACI.verze}${O_APLIKACI.commit ? ' (' + O_APLIKACI.commit + ')' : ''}`,
      `Adresa: ${location.pathname + location.search + location.hash}`,
      `Zařízení: ${navigator.userAgent}`,
      `Plátno: ${cv.width}×${cv.height} px | CSS: ${PL.w}×${PL.h} px | DPR: ${devicePixelRatio}`,
      `Vykreslování: ${gl.jadro || 'WebGL2'}`,
      `MERIT: ${M.merit0} → ${MERIT}`,
      `Věk útesu (DNU): ${DNU}`,
      `Kvalita obrazu: ${REZIM.jm}, stupeň ${M.stup0} → ${merI} (uspora v adrese: ${Q.get('uspora')})`,
      `Chyby: ${CH.length ? '\n  ' + CH.join('\n  ') : 'žádné'}`,
      '',
      `Celkem (${(M.doba / 1000).toFixed(1)} s, ${M.vse.length} snímků): ${radekSouhrnu(souhrn(M.vse))}`,
    ];
    for (let i = 0; i < 4; i++)
      radky.push(
        `Čtvrtina ${i + 1} (${i ? i * 15 : POSUN_MS / 1000}–${(i + 1) * 15} s, ${M.ctvrtiny[i].length} snímků): ${radekSouhrnu(souhrn(M.ctvrtiny[i]))}`,
      );
    radky.push(
      `Posouvání (${POSUN_MS / 1000} s, ${M.posun.length} snímků): ${radekSouhrnu(souhrn(M.posun))}`,
    );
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

  const vykresli = () => {
    if (M && M.bezi)
      pre.textContent = [
        `Měřím… ${(M.ted / 1000).toFixed(1)} / 60 s`,
        `Snímky: ${M.vse.length}`,
        M.ted < POSUN_MS ? 'Kamera se posouvá dolů a zpět.' : 'Kamera stojí.',
        `MERIT: ${M.merit0} → ${MERIT}`,
      ].join('\n');
    else if (M && M.hotovo) pre.textContent = zprava();
  };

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
    };
    btnM.disabled = true;
    btnM.textContent = 'Měřím…';
    pre.textContent = 'Měřím… 0.0 / 60 s';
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
    M.ted = el;
    if (el >= DUR) {
      M.bezi = false;
      M.hotovo = true;
      M.doba = el;
      btnM.disabled = false;
      btnM.textContent = 'Měřit znovu';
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
