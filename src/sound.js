// ---------- zvuk: všechno se počítá, nic se nestahuje; ve výchozím stavu ticho
// hlasC hlasitost útesu a efektů, hudC hlasitost hudby; zvukUkaz dá panelu vědět, že je přepnula klávesa m
let AU = null,
  hlasC = 0,
  hudC = 0,
  zvukUkaz = () => {};
const zvukHlas = (v) => {
    hlasC = v / 100;
    if (v && !AU) zvukZaloz();
  },
  hudbaHlas = (v) => {
    hudC = v / 100;
    if (v && !AU) zvukZaloz();
  },
  zvukPrepni = () => {
    const v = hlasC || hudC ? 0 : 45;
    zvukHlas(v);
    hudbaHlas(v);
    zvukUkaz(v);
  };
function zvukZaloz(a = new AudioContext({ latencyHint: 'playback' })) {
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
  // prohlížeč pustí zvuk až po doteku (u prstu až po zvednutí); skrytá stránka mlčí
  const ob = () => {
    if (a.state != 'running' && !document.hidden) a.resume().catch(() => {});
  };
  for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, ob, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? a.suspend().catch(() => {}) : ob()));
  ob();
}
function zvukKrok(dt) {
  if (!AU) return;
  hudbaKrok(dt);
  const { a, g } = AU,
    t = a.currentTime,
    n = (p, v, c = 0.6) => p.setTargetAtTime(v, t, c),
    h = hlo();
  n(g.gain, document.hidden ? 0 : hlasC * 2.2, 0.8);
  n(AU.hl.frequency, 620 - 470 * h);
  n(AU.hlg.gain, 0.42 + 0.3 * h);
  const w = Math.min(1, POC.vitr / 45);
  n(AU.vlg.gain, (1 - h) * (0.16 + 0.5 * w) * (0.62 + 0.38 * Math.sin(T * 0.47) * Math.sin(T * 0.19 + 1)), 0.4);
  n(AU.deg.gain, (1 - h) ** 2 * Math.min(0.2, POC.dest * 0.09));
  AU.dal -= dt;
  if (AU.dal < 0 && hlasC) {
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
} // praskání krevetek, hlas živého útesu
