// ---------- co běželo v dlouhém snímku (jen s ?roury nebo ?vykon): obalí hotové funkce hry a volání grafiky měřením času.
// Bez těchto parametrů v adrese se nic neobalí a pro běžné hráče se nic nemění.
// Musí být až za free-camera.js, které stejné funkce vyměňuje, a před oběma panely: jejich tik čte snímek, který tu právě skončil.
let CASTI = null;
if (['roury', 'vykon'].some((k) => new URLSearchParams(location.search).has(k))) {
  const DLOUHY = 50, // ms
    ted = () => performance.now(),
    cas = {},
    zas = [], // vnořená měření: čas vnitřní části se nepočítá do vnější
    log = { svetlo: null, pocasi: null },
    prum = { n: 0, js: 0, gpu: 0, nGpu: 0 },
    pocet = { svetlo: 0, pocasi: 0, kvalita: 0 },
    cekaGpu = [];
  let gpuMax = 0,
    tep = ted(),
    tepMax = 0,
    skryto = document.hidden,
    minT = 0,
    minMer = MERIT,
    minPl = '',
    dilu = 0,
    stav = null;
  const mer = (k, f) =>
    function (...a) {
      const t = ted();
      zas.push(0);
      try {
        return f.apply(this, a);
      } finally {
        const d = ted() - t;
        cas[k] = (cas[k] || 0) + d - zas.pop();
        if (zas.length) zas[zas.length - 1] += d;
      }
    };

  // hra
  const krok0 = krok,
    svetlo0 = noveSvetlo,
    pocasi0 = pocasi;
  krok = mer('other', (dt) => {
    stav = {
      prace: prace ? (prace.klice ? 'light' : 'picture') : 'none',
      dil: prace && prace.K ? prace.k + 1 + '/' + prace.K.length : '-',
      prol: PROL ? 1 : 0,
      pohyb: pohyb ? 1 : 0,
      volna: VOLNA_VZ ? 1 : 0,
      ceka: stoji ? 1 : 0,
      prstu: prsty.size,
    };
    krok0(dt);
    if (gl.dokresleno) {
      const z = { t: ted() };
      cekaGpu.push(z);
      gl.dokresleno().then(
        () => {
          const d = ted() - z.t;
          gpuMax = Math.max(gpuMax, d);
          prum.gpu += d;
          prum.nGpu++;
          cekaGpu.splice(cekaGpu.indexOf(z), 1);
        },
        () => cekaGpu.splice(cekaGpu.indexOf(z), 1),
      );
    }
  });
  noveSvetlo = mer('light', (dur) => {
    const l = Ld;
    svetlo0(dur);
    if (Ld === l) return; // světlo se skoro nezměnilo, nic se nepřepočítává
    log.svetlo = ted();
    pocet.svetlo++;
  });
  pocasi = mer('light', () => {
    log.pocasi = ted();
    pocet.pocasi++;
    return pocasi0();
  });
  const pracuj0 = pracuj;
  pracuj = mer('pictures', () => {
    dilu++;
    return pracuj0();
  });
  stinyKrok = mer('shadows', stinyKrok);
  stinRyby = mer('shadows', stinRyby);
  tvar = mer('shape', tvar);
  platna = mer('canvas', platna);
  odZacatku = mer('canvas', odZacatku);
  snimek = mer('drawing', snimek);
  krokZivota = mer('life', krokZivota);
  hostNaplanuj = mer('planning', hostNaplanuj);
  neporNaplanuj = mer('planning', neporNaplanuj);
  vzacNaplanuj = mer('planning', vzacNaplanuj);
  zvukKrok = mer('sound', zvukKrok);
  vyzkumKrok = mer('research', vyzkumKrok);
  cockyKrok = mer('research', cockyKrok);
  osaKrok = mer('timeline', osaKrok);

  // prohlížeč a grafika; na obrazovku nebo na místo v paměti může Safari čekat právě tady
  const obal = (o, jm, k) => {
    if (o && typeof o.prototype[jm] == 'function') o.prototype[jm] = mer(k, o.prototype[jm]);
  };
  obal(window.GPUQueue, 'submit', 'submit');
  obal(window.GPUQueue, 'writeBuffer', 'upload');
  obal(window.GPUQueue, 'writeTexture', 'upload');
  obal(window.GPUQueue, 'copyExternalImageToTexture', 'upload');
  obal(window.GPUCanvasContext, 'getCurrentTexture', 'screen');
  obal(window.GPUDevice, 'createTexture', 'memory');
  obal(window.GPUDevice, 'createBuffer', 'memory');
  obal(window.Storage, 'setItem', 'storage');
  // tep: když se zastaví, stálo hlavní vlákno, i kdyby v něm zrovna neběžel kód hry
  const tepni = () => {
    const t = ted();
    tepMax = Math.max(tepMax, t - tep);
    tep = t;
  };
  setInterval(tepni, 10);
  for (const k of ['setTimeout', 'setInterval']) {
    const f0 = window[k].bind(window);
    window[k] = (f, ...a) => f0(typeof f == 'function' ? mer('timers', f) : f, ...a);
  }
  const prsty = new Set();
  for (const k of ['pointerdown', 'pointerup', 'pointercancel'])
    addEventListener(k, (e) => (k == 'pointerdown' ? prsty.add(e.pointerId) : prsty.delete(e.pointerId)), true);
  document.addEventListener('visibilitychange', () => (skryto = true));

  const pred = (t) => (t == null ? '-' : ((ted() - t) / 1000).toFixed(1));
  CASTI = {
    DLOUHY,
    mer,
    snimek: null, // snímek, který skončil začátkem tohoto
    // řádek zprávy k jednomu dlouhému snímku
    radek: (s) =>
      tx('diag.parts', {
        js: Math.round(s.js),
        parts: s.casti.map(([k, v]) => tx('diag.part.' + k) + ' ' + Math.round(v)).join(', ') || '-',
        block: Math.round(s.stalo),
        gpu: s.gpu == null ? '-' : Math.round(s.gpu),
        light: s.svetlo,
        weather: s.pocasi,
        work: tx('diag.work.' + s.stav.prace),
        piece: s.stav.dil,
        fade: s.stav.prol,
        moving: s.stav.pohyb,
        fingers: s.stav.prstu,
        free: s.stav.volna,
        waiting: s.stav.ceka,
        pieces: s.dilu,
        quality: s.kvalita,
        canvas: s.platno,
      }),
    // nejdelší snímky, seřazené podle času
    nejdelsi: (a, n = 40) =>
      [...a]
        .sort((x, y) => y.ms - x.ms)
        .slice(0, n)
        .sort((x, y) => x.t - y.t),
    souhrn: () =>
      tx('diag.usual', {
        js: (prum.js / (prum.n || 1)).toFixed(1),
        gpu: prum.nGpu ? (prum.gpu / prum.nGpu).toFixed(1) : '-',
        light: pocet.svetlo,
        weather: pocet.pocasi,
        quality: pocet.kvalita,
      }),
  };
  // Délka se bere ze skutečných hodin, ne z času, který dostane requestAnimationFrame: ten se po zaseknutí opozdí o snímek
  // a rozbor by patřil k jinému snímku, než který byl dlouhý
  const tik = () => {
    requestAnimationFrame(tik);
    tepni();
    const n = ted(),
      pl = W + '×' + Hh,
      nacteno = gl.roury ? gl.roury.nacteno : SNIM > 0,
      js = Object.values(cas).reduce((a, b) => a + b, 0),
      ms = n - minT;
    CASTI.snimek = null;
    if (nacteno && minT && stav) {
      if (!skryto) {
        prum.n++;
        prum.js += js;
      }
      if (MERIT != minMer) pocet.kvalita++;
      CASTI.snimek = { ms, skryto };
      if (ms > DLOUHY)
        Object.assign(CASTI.snimek, {
          js,
          casti: Object.entries(cas)
            .filter(([, v]) => v >= 1)
            .sort((a, b) => b[1] - a[1]),
          stalo: tepMax,
          gpu: gl.dokresleno ? Math.max(gpuMax, cekaGpu.length ? n - cekaGpu[0].t : 0) : null,
          svetlo: pred(log.svetlo),
          pocasi: pred(log.pocasi),
          stav,
          dilu,
          kvalita: MERIT == minMer ? MERIT : minMer + '→' + MERIT,
          platno: pl == minPl ? pl : minPl + '→' + pl,
        });
    }
    for (const k in cas) delete cas[k];
    gpuMax = tepMax = dilu = 0;
    skryto = document.hidden;
    minT = n;
    minMer = MERIT;
    minPl = pl;
  };
  requestAnimationFrame(tik);
}
