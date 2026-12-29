// ---------- záznamník (jen s ?vykon): drží posledních 5 s, tlačítko v panelu výkonu je zkopíruje jako text.
// Přehrání: otevřít #lab=zaznam a text vložit (src/lab.js). Přehrává se, co se opravdu stalo, nic se nepočítá znovu,
// takže funguje i útes bez semene. Se semenem je v textu navíc adresa, která ten okamžik spočítá znovu.
let ZAZNAMNIK = null;
if (new URLSearchParams(location.search).has('vykon')) {
  const DELKA = 5000,
    VZOREK = 200, // zvířata stačí pětkrát za vteřinu, mezi vzorky se dopočítají
    snimky = [], // [čas, trvání ms]
    kamery = [],
    vstupy = [],
    dlouhe = [],
    vzorky = [];
  let minule = 0,
    minVzorek = 0;
  const cislo = (x, k = 10) => Math.round(x * k) / k,
    cele = (x, k) => Math.round(x * k);
  // jen gesta a klávesy na útesu; co se píše do políčka, se nezaznamená
  const vstup = (e) => {
    if (e.target && e.target.closest && e.target.closest('input,textarea,#vykon-m')) return;
    vstupy.push(
      e.type == 'keydown'
        ? [performance.now(), 'key', e.key]
        : [performance.now(), e.type.replace('pointer', ''), cislo(e.clientX / PL.w, 1e3), cislo(e.clientY / PL.h, 1e3), e.type == 'wheel' ? Math.round(e.deltaY) : e.pointerId],
    );
  };
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel', 'keydown']) addEventListener(k, vstup, { capture: true, passive: true });
  const vzorek = (t) => {
    const Z = new Map();
    for (const F of [...RYBY, ...HEJNA.flatMap((h) => h.F)])
      if (!F.mimo && !F.chycen)
        Z.set(F.cislo, {
          F,
          v: [cele(F.p[0], 10), cele(F.p[1], 10), cele(F.p[2], 10), cele(Math.atan2(F.f[2], F.f[0]), 100), cele(Math.asin(mez(-1, 1, F.f[1])), 100)],
        });
    vzorky.push({ t, Z });
  };
  const tik = () => {
    requestAnimationFrame(tik);
    const t = performance.now(),
      od = t - DELKA;
    if (minule) snimky.push([t, t - minule]);
    minule = t;
    const p = VOLNA_POZA && VOLNA_POZA();
    kamery.push([t, p || [cislo(kam.x, 1e3), cislo(kam.y, 1e3)]]);
    const c = CASTI && CASTI.snimek;
    if (c && c.ms > CASTI.DLOUHY) dlouhe.push([t, c]);
    if (t - minVzorek >= VZOREK - 4) {
      minVzorek = t;
      vzorek(t);
    }
    for (const a of [snimky, kamery, vstupy, dlouhe]) while (a.length && a[0][0] < od) a.shift();
    while (vzorky.length && vzorky[0].t < od - VZOREK) vzorky.shift();
  };
  requestAnimationFrame(tik);

  // zvíře = [druh, velikost, v hejnu, od kterého vzorku, rozdíly poloh]; kdo odplave a vrátí se, je v seznamu dvakrát
  const zvirata = () => {
    const R = [],
      bezi = new Map();
    vzorky.forEach(({ Z }, i) => {
      for (const c of [...bezi.keys()]) if (!Z.has(c)) bezi.delete(c);
      for (const [c, { F, v }] of Z) {
        let b = bezi.get(c);
        if (!b) {
          bezi.set(c, (b = { r: [F.n, cislo(F.k, 1e3), F.hejno ? 1 : 0, i, []], m: [0, 0, 0, 0, 0] }));
          R.push(b.r);
        }
        b.r[4].push(...v.map((x, j) => x - b.m[j]));
        b.m = v;
      }
    });
    return R;
  };
  ZAZNAMNIK = {
    // chyby: řádky, které už sbírá panel výkonu
    text(chyby) {
      const t = performance.now(),
        t0 = vzorky.length ? vzorky[0].t : t,
        kdy = (x) => Math.round(x - t0),
        prum = snimky.reduce((s, x) => s + x[1], 0) / (snimky.length || 1),
        zaklad = location.origin == 'null' ? '' : location.origin + location.pathname,
        volby = new URLSearchParams([...H].filter(([k]) => ['stav', 'cas', 'mraky', 'dest', 'vitr'].includes(k)));
      if (!volby.has('stav') && !volby.has('cas')) volby.set('cas', TED().toISOString());
      const D = {
        v: 1,
        dni: DNU,
        semeno: SEMENO ?? SEMENO0,
        sr: sR,
        T: cislo(T, 100),
        snimky: snimky.map((x) => [kdy(x[0]), cislo(x[1])]),
        // kamera se uloží, jen když se pohnula
        kamera: kamery.filter((x, i) => !i || JSON.stringify(x[1]) != JSON.stringify(kamery[i - 1][1])).map((x) => [kdy(x[0]), Array.isArray(x[1]) ? x[1] : { ...x[1], c: x[1].c.map((v) => cislo(v, 100)), a: cislo(x[1].a, 1e4), e: cislo(x[1].e, 1e4), d: cislo(x[1].d, 100) }]),
        vstupy: vstupy.map(([x, ...z]) => [kdy(x), ...z]),
        vzorky: vzorky.map((x) => kdy(x.t)),
        zvirata: zvirata(),
      };
      return [
        tx('rec.title'),
        tx('diag.build', { build: O_APLIKACI.verze + (O_APLIKACI.commit ? ` (${O_APLIKACI.commit})` : '') }),
        tx('diag.address', { address: location.pathname + location.search + location.hash }),
        tx('diag.device', { device: navigator.userAgent }),
        tx('perf.window', { sw: screen.width, sh: screen.height, cw: document.documentElement.clientWidth, ch: document.documentElement.clientHeight, iw: innerWidth, ih: innerHeight, vw: visualViewport ? Math.round(visualViewport.width) : '?', vh: visualViewport ? Math.round(visualViewport.height) : '?', orient: PL.orientace, dev: PL.zar + ' duo=' + PL.duo, layout: PL.roz }),
        tx('diag.renderer', { renderer: gl.jadro || 'WebGL2' }),
        tx('rec.state', { t: T.toFixed(2), seed: D.semeno, state: sR, days: DNU, fps: prum ? (1000 / prum).toFixed(1) : '-', max: Math.round(Math.max(0, ...snimky.map((x) => x[1]))), merit: MERIT }),
        ...(CASTI ? [CASTI.souhrn(), ...dlouhe.flatMap(([x, c]) => [tx(c.skryto ? 'perf.longHidden' : 'perf.long', { t: (kdy(x) / 1000).toFixed(1), ms: Math.round(c.ms) }), ...(c.casti ? [CASTI.radek(c)] : [])])] : []),
        tx('diag.errors', { list: chyby.length ? '\n  ' + chyby.join('\n  ') : tx('diag.none') }),
        ...(SEMENO !== null && LAB ? [tx('rec.exact', { url: `${zaklad}#semeno=${SEMENO}&${new URLSearchParams([...H].filter(([k]) => !['semeno', 'skok', 'pauza'].includes(k)))}&skok=${Math.max(0, LAB.kroku / 60 - 5).toFixed(2)}` })] : []),
        tx('rec.replay', { url: `${zaklad}#lab=zaznam&dni=${DNU}&${volby}` }),
        'UTES1:' + JSON.stringify(D),
      ].join('\n');
    },
  };
}
