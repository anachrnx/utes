// ---------- zkouška volné kamery (#zkouska-kamery): utáhne ji telefon? Bez této adresy se nespustí nic z tohoto souboru.
// Porovnává dva způsoby: A útes se celý kreslí v každém snímku, B obrazy se chystají po kouscích kolem kamery a promítají se
if (H.has('zkouska')) {
  const VYCHOZI = { c: [-5.5, 3, 0], a: 0, e: 0.03, d: 79 },
    KLEPETO = { c: [-5, 3, 2], a: 0.25, e: 0.08, d: 40 },
    CELEK = () => ({ c: [-4, -42, 0], a: 0, e: 0.02, d: 118 / Math.tan(uhelZ() / 2) }),
    uhelZ = () => {
      const a = cv.width / cv.height;
      return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    },
    kopie = (p) => ({ ...p, c: [...p.c] }),
    mezi = (p, q, t) => ({
      c: lerp(p.c, q.c, t),
      a: p.a + (q.a - p.a) * t,
      e: p.e + (q.e - p.e) * t,
      d: p.d * Math.pow(q.d / p.d, t),
    }),
    hladce = (t) => t * t * (3 - 2 * t);
  let POZ = kopie(VYCHOZI), // odkud se teď dívá
    minP = kopie(VYCHOZI),
    zpusob = 'B',
    KUSY = 3,
    akt = null,
    pred = null,
    prol = 1,
    dela = null,
    cekaNa = null, // střih: cílové místo, na které se obraz teprve chystá
    strih0 = 0,
    strihy = [];
  const oko = (p) => [
    p.c[0] + p.d * Math.sin(p.a) * Math.cos(p.e),
    p.c[1] + p.d * Math.sin(p.e),
    p.c[2] + p.d * Math.cos(p.a) * Math.cos(p.e),
  ];
  // ostří se na skálu uprostřed záběru, ne na bod, kolem kterého se kamera točí
  const ostreNa = (q) => {
    const o = oko(q),
      s = norm(q.c.map((v, i) => v - o[i]));
    for (let t = 10; t < q.d * 1.6; t += 2) if (odstup(...posun(o, s, t)) < 3) return Math.max(t, q.d * 0.6);
    return q.d;
  };
  // kamera(x, y) z rozvrhu nahrazuje poloha v prostoru; chystaný obraz si nese vlastní
  kamera = (p) => {
    const q = p && p.c ? p : POZ,
      a = cv.width / cv.height,
      f = uhelZ();
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    OKO = oko(q);
    const v = pohled(OKO, q.c),
      m = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      m[c] *= PRES[0];
      m[c + 1] *= PRES[1];
    }
    VP = mul(m, v);
    IVP = inv(VP);
    OSTRE = ostreNa(q);
  };
  // skutečný ořez kvádru výřezem místo výpočtu pro pevnou kameru
  videt = (y0, y1, z = 0, dz = 14, x0 = -1e9, x1 = 1e9) => {
    const X_ = [Math.max(x0, -160), Math.min(x1, 175)],
      n = [0, 0, 0, 0, 0];
    for (const x of X_)
      for (const y of [y0 - 2, y1 + 2])
        for (const k of [z - dz - 6, z + dz + 6]) {
          const w = VP[3] * x + VP[7] * y + VP[11] * k + VP[15],
            h = VP[0] * x + VP[4] * y + VP[8] * k + VP[12],
            v = VP[1] * x + VP[5] * y + VP[9] * k + VP[13];
          if (h < VYR[0] * w) n[0]++;
          if (h > VYR[1] * w) n[1]++;
          if (v < VYR[2] * w) n[2]++;
          if (v > VYR[3] * w) n[3]++;
          if (w < 0) n[4]++;
        }
    return n.every((k) => k < 8);
  };
  const zacniObraz = (poza) => {
      const m = OBRAZY.find((o) => o !== akt && o !== pred);
      m.hot = false;
      return { l: SVL, jz: JIZVY, m, kam: [kopie(poza)], pohled: null, K: DILY(2), k: 0, poza: kopie(poza) };
    },
    kus = (p) => {
      sPohledem(p, () => p.K[p.k](p));
      return ++p.k >= p.K.length;
    },
    hotovo = (p) => {
      pred = akt;
      akt = p.m;
      akt.poza = p.poza;
      prol = pred && !cekaNa ? 0 : 1;
      if (cekaNa) {
        POZ = kopie(cekaNa);
        strihy.push(performance.now() - strih0);
        cekaNa = null;
        kamera();
      }
    },
    cely = () => {
      const p = zacniObraz(cekaNa || POZ);
      while (!kus(p));
      hotovo(p);
      prol = 1;
    },
    ruzne = (p, q) =>
      Math.abs(p.a - q.a) + Math.abs(p.e - q.e) > 2e-4 ||
      Math.abs(p.d - q.d) > 0.02 ||
      p.c.some((v, i) => Math.abs(v - q.c[i]) > 0.02);
  odZacatku = () => {
    akt = pred = dela = null;
    prol = 1;
    for (const m of OBRAZY) m.hot = false;
    SVL = { ...Ld, S: [...Ld.S] };
    JIZVY = EKV.jz;
  };
  pripravuj = () => {
    if (!stinyKrok(SVL)) return true;
    if (akt) return false;
    cely();
    return true;
  };
  let posK_ = 0;
  pracuj = () => {
    const n = performance.now(),
      dt = Math.min(0.1, (n - posK_) / 1000);
    posK_ = n;
    if (zpusob == 'A') {
      dela = null;
      if (cekaNa || ruzne(akt.poza, POZ)) cely();
      return true;
    }
    prol = Math.min(1, prol + dt / 0.12);
    for (let i = 0; i < KUSY; i++) {
      if (!dela) {
        if (prol < 1 && !cekaNa) return true;
        if (!cekaNa && !ruzne(akt.poza, POZ)) return true;
        // chystá se místo, kde kamera bude, až bude obraz hotový
        const q = kopie(POZ),
          k = 0.18 / Math.max(dt, 0.008);
        if (!cekaNa) {
          q.a += mez(-0.12, 0.12, (POZ.a - minP.a) * k);
          q.e += mez(-0.08, 0.08, (POZ.e - minP.e) * k);
          q.d *= Math.pow(mez(0.985, 1.015, POZ.d / minP.d), k);
          q.c = q.c.map((v, j) => v + mez(-6, 6, (POZ.c[j] - minP.c[j]) * k));
        }
        dela = zacniObraz(cekaNa || q);
      }
      if (kus(dela)) {
        const p = dela;
        dela = null;
        hotovo(p);
        return true;
      }
    }
    return true;
  };
  vrstvy = () => (pred && prol < 1 ? [{ a: pred, b: akt, q: hladce(prol), al: 1 }] : [{ a: akt, b: akt, q: 0, al: 1 }]);

  // ---- trasa: otočení, přiblížení, celý útes, čtyři ostré střihy
  const T_ = 27,
    STRIHY = [
      { c: [-6, -30, 2], a: -0.5, e: 0.05, d: 60 },
      { c: [2, -72, 4], a: 0.45, e: 0, d: 55 },
      { c: [-4, -100, 2], a: 0, e: 0.05, d: 79 },
      VYCHOZI,
    ],
    USEKY = [
      [0, 10, 'otočení'],
      [10, 16, 'přiblížení'],
      [16, 23, 'celý útes'],
      [23, 27, 'střihy'],
    ],
    trasa = (t) => {
      if (t < 10) return { ...kopie(VYCHOZI), a: 0.785 * Math.sin((t / 10) * 6.2832) };
      if (t < 16) return mezi(VYCHOZI, KLEPETO, hladce(1 - Math.abs(t - 13) / 3));
      if (t < 23) return mezi(VYCHOZI, CELEK(), hladce(Math.min(1, (3.5 - Math.abs(t - 19.5)) / 3)));
      return STRIHY[Math.min(3, Math.floor(t - 23))];
    },
    KOLA = [
      { jm: 'Dnešní stav', popis: 'kamera stojí', z: 'B', mer: 0.8, stoji: 6 },
      { jm: 'Celek stojí', popis: 'celý útes bez chystání obrazů', z: 'B', mer: 0.8, stoji: 6, celek: true },
      { jm: 'B šetrně', popis: 'obrazy kolem kamery, 2 díly', z: 'B', mer: 0.8, ku: 2 },
      { jm: 'B lehce', popis: 'nižší rozlišení, 2 díly', z: 'B', mer: 0.56, ku: 2 },
      { jm: 'B nejlíp', popis: 'nižší rozlišení, 1 díl', z: 'B', mer: 0.56, ku: 1 },
    ];
  let bezi = null,
    volne = false,
    posN = 0,
    preruseno = false;
  const nastavKolo = (k) => {
    zpusob = k.z;
    KUSY = k.ku || 3;
    MERIT = k.mer;
    cekaNa = null;
    dela = null;
    POZ = k.celek ? kopie(CELEK()) : kopie(VYCHOZI);
    minP = kopie(POZ);
  };
  const krok0 = krok;
  krok = (dt) => {
    const n = performance.now(),
      d = n - posN;
    posN = n;
    minP = kopie(POZ);
    if (bezi) krokZkousky(n, d);
    else if (volne) krokVolne(Math.min(0.05, d / 1000));
    krok0(dt);
    if (volne) ukazFps(d);
  };
  const krokZkousky = (n, d) => {
    const b = bezi,
      k = KOLA[b.i];
    if (b.zahrej > 0) {
      // plátna se po změně rozlišení zakládají znovu, to se nepočítá
      if (--b.zahrej == 0) {
        b.t0 = n;
        b.D = [];
        strihy = [];
      }
      return;
    }
    const t = (n - b.t0) / 1000,
      konec = k.stoji || T_;
    b.D.push([t, d]);
    if (t >= konec) {
      b.V.push({ k, D: b.D, s: strihy, px: [cv.width, cv.height] });
      if (++b.i >= KOLA.length) return vysledky();
      nastavKolo(KOLA[b.i]);
      b.zahrej = 25;
      stav();
      return;
    }
    if (k.stoji) {
      if (k.celek) tvarK = ''; // tvar útesu se při jízdě kreslí v každém snímku, tady se tedy počítá taky
      return;
    }
    const p = trasa(t),
      s = t >= 23 ? Math.floor(t - 23) : -1;
    if (s != b.strih && s >= 0) {
      cekaNa = kopie(p);
      strih0 = n;
      dela = null;
    }
    b.strih = s;
    if (s < 0) POZ = kopie(p);
  };

  // ---- obrazovky
  const S = document.createElement('style');
  S.textContent = `#zk{position:fixed;left:0;top:0;width:var(--zw);height:var(--zh);z-index:9;pointer-events:none;color:#eef8fa;font:15px/21px ui-rounded,system-ui,sans-serif}
#zk .k{position:absolute;left:12px;right:12px;bottom:12px;max-width:460px;max-height:calc(100% - 24px);box-sizing:border-box;overflow:auto;padding:16px;border-radius:22px;background:rgba(9,56,76,.94);pointer-events:auto}
#zk .m{position:absolute;left:12px;top:12px;padding:8px 14px;border-radius:14px;background:rgba(9,56,76,.88);font-variant-numeric:tabular-nums}
#zk .l{position:absolute;left:12px;bottom:12px;right:12px;display:flex;flex-wrap:wrap;gap:8px;pointer-events:none}
#zk h1{margin:0 0 6px;font-size:20px;line-height:26px}#zk p{margin:0 0 12px}#zk small{display:block;font-size:12px;line-height:16px;opacity:.85}
#zk button{min-height:44px;padding:0 16px;border:0;border-radius:22px;font:inherit;font-weight:600;background:#ffd23f;color:#09384c;pointer-events:auto;touch-action:manipulation}#zk button.v{background:#0d4a63;color:#eef8fa}#zk button.on{background:#eef8fa;color:#09384c}
#zk table{width:100%;border-collapse:collapse;font-size:12px;line-height:16px;font-variant-numeric:tabular-nums}#zk th,#zk td{padding:4px 2px;text-align:right;border-bottom:1px solid rgba(226,243,247,.18);vertical-align:top}#zk th:first-child,#zk td:first-child{text-align:left}#zk th{font-weight:600}`;
  document.head.append(S);
  const E = document.createElement('div');
  E.id = 'zk';
  document.body.append(E);
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'])
    E.addEventListener(t, (e) => e.stopPropagation());
  const vel = () => {
    E.style.setProperty('--zw', PL.vw + 'px');
    E.style.setProperty('--zh', PL.vh + 'px');
  };
  vel();
  setInterval(vel, 500);
  const klik = (id, f) => (document.getElementById(id).onclick = f);
  const uvod = () => {
    E.innerHTML = `<div class="k"><h1>Zkouška volné kamery</h1><p>Pět kol, dohromady asi minuta a půl. Kamera jezdí sama, displeje se nedotýkej. Nakonec klepni na Kopírovat a pošli mi to.</p><p><small>Vypni režim nízké spotřeby, jinak iPhone ubere snímky. Zkoušku udělej na vnějším i na vnitřním displeji.</small></p><button id="zk1">Spustit zkoušku</button> <button id="zk2" class="v">Jen si zkusit kameru</button></div>`;
    klik('zk1', spust);
    klik('zk2', volnaKamera);
  };
  const stav = () => {
    const k = KOLA[bezi.i];
    E.innerHTML = `<div class="m">${bezi.i + 1}/${KOLA.length} ${k.jm}<small>${k.popis}</small></div>`;
  };
  let zamek = null;
  const spust = () => {
    volne = false;
    preruseno = false;
    try {
      navigator.wakeLock &&
        navigator.wakeLock.request('screen').then(
          (z) => (zamek = z),
          () => {},
        );
    } catch (e) {}
    bezi = { i: 0, V: [], D: [], zahrej: 40, t0: 0, strih: -1 };
    nastavKolo(KOLA[0]);
    stav();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && bezi) preruseno = true;
  });
  const cisla = (D) => {
    if (!D.length) return null;
    const s = D.map((x) => x[1]).sort((a, b) => a - b),
      sum = s.reduce((a, b) => a + b, 0);
    return {
      fps: Math.round((1000 * s.length) / sum),
      p95: Math.round(s[Math.floor(s.length * 0.95)]),
      max: Math.round(s.at(-1)),
    };
  };
  const CHYBY = [];
  addEventListener('error', (e) => CHYBY.push(`${e.message} ${e.lineno}`));
  addEventListener('unhandledrejection', (e) => CHYBY.push(String(e.reason)));
  const zprava = (V, zk) =>
    JSON.stringify({
      zkouska: 'kamera 2',
      kdy: new Date().toISOString(),
      jadro: gl.jadro || 'WebGL2',
      displej: [screen.width, screen.height, devicePixelRatio],
      okno: [innerWidth, innerHeight],
      duo: PL.duo,
      den: DNU,
      sestaveni: O_APLIKACI.commit || O_APLIKACI.verze,
      zarizeni: navigator.userAgent,
      preruseno: zk,
      kola: V.map((v) => ({
        kolo: v.k.jm,
        px: v.px,
        ...cisla(v.D),
        useky: v.k.stoji
          ? undefined
          : Object.fromEntries(USEKY.map(([a, b, n]) => [n, cisla(v.D.filter(([t]) => t >= a && t < b))])),
        strihy: v.s.map(Math.round),
      })),
      chyby: CHYBY.slice(0, 10),
    });
  // bez https navigator.clipboard není, zbývá označené textové pole
  const kopiruj = async (text) => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch (e) {
      const t = document.createElement('textarea');
      t.value = text;
      t.readOnly = true;
      t.style.cssText =
        'position:fixed;left:0;top:0;opacity:.01;font-size:16px;user-select:text;-webkit-user-select:text';
      document.body.append(t);
      t.focus();
      t.setSelectionRange(0, text.length);
      ok = document.execCommand('copy');
      t.remove();
    }
    document.getElementById('zk4').textContent = ok ? 'Zkopírováno' : 'Nejde to, pošli snímek';
  };
  const vysledky = () => {
    const V = bezi.V,
      zk = preruseno;
    bezi = null;
    if (zamek) zamek.release().catch(() => {});
    zamek = null;
    nastavKolo(KOLA[3]);
    const u = (v, i) => {
      if (v.k.stoji) return '';
      const c = cisla(v.D.filter(([t]) => t >= USEKY[i][0] && t < USEKY[i][1]));
      return c ? c.fps : '';
    };
    window.__zkouska = V.map((v) => ({
      kolo: v.k.jm,
      ...cisla(v.D),
      useky: USEKY.map((_, i) => u(v, i)),
      strihy: v.s.map(Math.round),
      px: v.px,
    }));
    E.innerHTML = `<div class="k"><h1>Výsledek</h1>${zk ? '<p>Zkouška byla přerušená, zopakuj ji prosím.</p>' : ''}<table><tr><th>Kolo</th><th>sn./s</th><th>95 %</th><th>nejh.</th><th>otoč.</th><th>blízko</th><th>celek</th><th>střih</th></tr>${V.map(
      (v) => {
        const c = cisla(v.D);
        return `<tr><td>${v.k.jm}</td><td><b>${c.fps}</b></td><td>${c.p95} ms</td><td>${c.max} ms</td><td>${u(v, 0)}</td><td>${u(v, 1)}</td><td>${u(v, 2)}</td><td>${v.s.length ? Math.round(Math.max(...v.s)) + ' ms' : ''}</td></tr>`;
      },
    ).join(
      '',
    )}</table><p></p><p><small>${gl.jadro || 'WebGL2'}, displej ${screen.width}×${screen.height} @${devicePixelRatio}, obraz ${V[2].px.join('×')} a ${V.at(-1).px.join('×')}, den ${DNU}, sestavení ${O_APLIKACI.commit || O_APLIKACI.verze}</small></p><button id="zk4">Kopírovat</button> <button id="zk2" class="v">Zkusit prstem</button> <button id="zk1" class="v">Znovu</button></div>`;
    const text = zprava(V, zk);
    klik('zk4', () => kopiruj(text));
    klik('zk1', spust);
    klik('zk2', volnaKamera);
  };

  // ---- volná kamera: jeden prst rozhlíží a posouvá výš a níž, dva prsty přibližují
  let cil = kopie(VYCHOZI),
    okF = [];
  const ZP = [
    ['B šetrně', 2],
    ['B lehce', 3],
    ['B nejlíp', 4],
  ];
  let zpI = 0;
  const volnaKamera = () => {
    volne = true;
    cil = kopie(VYCHOZI);
    nastavKolo(KOLA[ZP[zpI][1]]);
    E.innerHTML = `<div class="m"><span id="zkf">…</span><small>Prst otáčí a posouvá, dva prsty přibližují</small></div><div class="l">${ZP.map(([n], i) => `<button class="v" data-i="${i}">${n}</button>`).join('')}<button id="zk3">Zpět</button></div>`;
    const oznac = () => E.querySelectorAll('[data-i]').forEach((b) => b.classList.toggle('on', +b.dataset.i == zpI));
    E.querySelectorAll('[data-i]').forEach(
      (b) =>
        (b.onclick = () => {
          zpI = +b.dataset.i;
          const p = kopie(POZ);
          nastavKolo(KOLA[ZP[zpI][1]]);
          POZ = p;
          oznac();
        }),
    );
    oznac();
    klik('zk3', () => {
      volne = false;
      nastavKolo(KOLA[2]);
      uvod();
    });
  };
  const krokVolne = (dt) => {
    const k = 1 - Math.exp(-dt * 12);
    cil.a = mez(-0.785, 0.785, cil.a);
    cil.e = mez(-0.35, 0.45, cil.e);
    cil.d = mez(24, CELEK().d, cil.d);
    cil.c[1] = mez(-119, 40, cil.c[1]);
    const p = mezi(POZ, cil, k);
    for (let i = 0; i < 12 && odstup(...oko(p)) < 9; i++) p.d *= 1.06; // do skály kamera nevjede
    if (ruzne(p, POZ)) POZ = p;
  };
  const ukazFps = (d) => {
    okF.push([0, d]);
    if (okF.length < 40) return;
    const c = cisla(okF),
      e = document.getElementById('zkf');
    okF = [];
    if (e) e.textContent = `${c.fps} sn./s, nejhorší ${c.max} ms`;
  };
  const PRSTY = new Map();
  const gesto = (t, e) => {
    if (E.contains(e.target)) return;
    e.stopImmediatePropagation();
    if (!volne) return;
    if (t == 'pointerdown') return PRSTY.set(e.pointerId, [e.clientX, e.clientY]);
    const p = PRSTY.get(e.pointerId);
    if (!p) return;
    if (t != 'pointermove') return PRSTY.delete(e.pointerId);
    const roz = () => {
        const [a, b] = [...PRSTY.values()];
        return Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1]));
      },
      r0 = PRSTY.size == 2 ? roz() : 0,
      dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    PRSTY.set(e.pointerId, [e.clientX, e.clientY]);
    if (PRSTY.size == 2) cil.d *= r0 / roz();
    else if (PRSTY.size == 1) {
      cil.a -= (dx / PL.w) * 1.8;
      cil.c[1] += (dy / PL.h) * 2 * TGY * cil.d;
    }
  };
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(t, (e) => gesto(t, e), true);
  addEventListener(
    'wheel',
    (e) => {
      if (E.contains(e.target)) return;
      e.stopImmediatePropagation();
      if (volne) cil.d *= Math.exp(e.deltaY * 0.002);
    },
    true,
  );
  uvod();
}
