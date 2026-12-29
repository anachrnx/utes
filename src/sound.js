// ---------- zvuk: všechno se počítá, nic se nestahuje (jen vypravěč filmu, narrator.js, má nahrávky); ve výchozím stavu ticho
// hlasC hlasitost útesu a efektů, hudC hlasitost hudby; zvukUkaz dá panelu vědět, že je přepnula klávesa m
let AU = null,
  AKON = null,
  tichoT = 0,
  hlasC = 0,
  hudC = 0,
  zvukUkaz = () => {};
const zvukHraje = () => (hlasC || hudC) && !document.hidden,
  // iPhone bere Web Audio jako vedlejší zvuk a přepínač tichého režimu ho umlčí; „playback“ z něj udělá přehrávač.
  // Jen když má něco hrát: přehrávač zastaví hudbu z jiných aplikací
  zvukRezim = (t) => {
    try {
      if (navigator.audioSession) navigator.audioSession.type = t;
    } catch (e) {}
  },
  zvukKontext = () => AKON || (AKON = new AudioContext({ latencyHint: 'playback' })),
  // tah po táhle iPhone nepovažuje za dotek, který smí pustit zvuk, proto se zvuk odemkne už klepnutím, které otevírá menu
  zvukOdemkni = () => {
    const a = zvukKontext();
    if (a.state != 'running')
      a.resume()
        .then(() => zvukHraje() || a.suspend())
        .catch(() => {});
  },
  zvukPust = () => {
    if (!zvukHraje()) return;
    zvukRezim('playback');
    if (!AU) zvukZaloz();
    AU.a.resume().catch(() => {}); // i když zrovna běží: mohlo by dobíhat uspání
  },
  zvukHlas = (v) => {
    hlasC = v / 100;
    zvukPust();
  },
  hudbaHlas = (v) => {
    hudC = v / 100;
    zvukPust();
  },
  zvukPrepni = () => {
    const v = hlasC || hudC ? 0 : 45;
    zvukHlas(v);
    hudbaHlas(v);
    zvukUkaz(v);
  };
function zvukZaloz(a = zvukKontext()) {
  const sr = a.sampleRate,
    g = a.createGain(),
    om = a.createDynamicsCompressor(),
    ven = a.createGain();
  g.gain.value = 0;
  om.threshold.value = -9;
  om.knee.value = 0;
  om.ratio.value = 12;
  om.attack.value = 0.004;
  om.release.value = 0.3;
  ven.gain.value = 0.57;
  g.connect(om).connect(ven).connect(a.destination); // omezovač proti přebuzení; ven vrací zesílení, které si přidává sám
  const sum = (s, hn) => {
    const b = a.createBuffer(2, sr * s, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let l = 0;
      const n = d.length,
        p = (sr * 0.5) | 0;
      const x = new Float32Array(n + p);
      for (let i = 0; i < n + p; i++) {
        const w = Math.random() * 2 - 1;
        l = hn ? (l + 0.02 * w) / 1.02 : w;
        x[i] = hn ? l * 3.4 : w * 0.35;
      }
      for (let i = 0; i < n; i++) d[i] = i < p ? x[i] * Math.sqrt(i / p) + x[n + i] * Math.sqrt(1 - i / p) : x[i];
    }
    const s_ = a.createBufferSource();
    s_.buffer = b;
    s_.loop = true;
    s_.start();
    return s_;
  };
  const f = (t, fr, q = 0.7) => {
      const x = a.createBiquadFilter();
      x.type = t;
      x.frequency.value = fr;
      x.Q.value = q;
      return x;
    },
    gn = (v) => {
      const x = a.createGain();
      x.gain.value = v;
      return x;
    };
  const hl = f('lowpass', 420),
    hlg = gn(0.5);
  sum(11, true).connect(hl).connect(hlg).connect(g); // hlubina
  const vl = f('bandpass', 520, 0.5),
    vlg = gn(0);
  sum(7, true).connect(vl).connect(vlg).connect(g); // vlny nad hlavou
  const de = f('bandpass', 2600, 0.35),
    deg = gn(0);
  sum(5, false).connect(de).connect(deg).connect(g); // déšť na hladině
  const pr = f('bandpass', 3800, 0.9),
    prg = gn(0.0);
  pr.connect(prg).connect(g);
  AU = { a, g, om, hl, hlg, vl, vlg, de, deg, pr, prg, dal: 0 };
  hudbaZaloz();
}
// prohlížeč pustí zvuk až po doteku (u prstu až po zvednutí); skrytá stránka mlčí
for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(e, zvukPust, true);
document.addEventListener('visibilitychange', () =>
  document.hidden ? AKON && AKON.suspend().catch(() => {}) : zvukPust(),
);
function zvukKrok(dt) {
  if (!AU) return;
  VYPRAVEC.sleduj(REZISER.hlas ? REZISER.hlas() : null);
  hudbaKrok(dt);
  vzacZvukKrok(dt);
  // po ztlumení nechá doznít ozvěnu a pak zvuk uvolní ostatním aplikacím
  if (zvukHraje()) tichoT = AU.a.currentTime;
  else if (AU.a.currentTime - tichoT > 6 && AU.a.state == 'running') {
    AU.a.suspend().catch(() => {});
    zvukRezim('auto');
  }
  const { a, g } = AU,
    t = a.currentTime,
    n = (p, v, c = 0.6) => p.setTargetAtTime(v, t, c),
    h = hlo();
  n(g.gain, document.hidden ? 0 : hlasC * 2.2 * VYPRAVEC.ztlum(0.6), 0.8);
  n(AU.hl.frequency, 620 - 470 * h);
  n(AU.hlg.gain, 0.42 + 0.3 * h);
  const w = Math.min(1, POC.vitr / 45);
  n(AU.vlg.gain, (1 - h) * (0.16 + 0.5 * w) * (0.62 + 0.38 * Math.sin(T * 0.47) * Math.sin(T * 0.19 + 1)), 0.4);
  n(AU.deg.gain, (1 - h) ** 2 * Math.min(0.2, POC.dest * 0.09));
  AU.dal -= dt;
  if (AU.dal < 0 && hlasC && (!OKO || OKO[1] < 74.5)) {
    AU.dal = 0.03 + Math.random() * (0.16 + 0.5 * h);
    const b = a.createBufferSource(),
      B = a.createBuffer(1, (a.sampleRate * 0.012) | 0, a.sampleRate),
      d = B.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp((-i / d.length) * 9);
    b.buffer = B;
    const x = a.createGain(),
      p = a.createStereoPanner();
    x.gain.value = (0.02 + Math.random() ** 5 * 0.22) * (1 - 0.55 * h);
    p.pan.value = Math.random() * 1.6 - 0.8;
    b.connect(x).connect(p).connect(g);
    b.start();
  }
  nadZvukKrok(dt);
} // praskání krevetek, hlas živého útesu
