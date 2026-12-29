// ---------- hudba a zvuky událostí: i tady se všechno počítá, žádné nahrávky, a tedy ani cizí licence
// Náhoda je Math.random, ne rn(), aby zapnutý zvuk neměnil, co se na útesu děje.
let HU = null;
const hN = (a, b) => a + Math.random() * (b - a);
function hudbaZaloz() {
  const { a, om } = AU,
    gn = (v) => {
      const x = a.createGain();
      x.gain.value = v;
      return x;
    },
    lp = (f) => {
      const x = a.createBiquadFilter();
      x.type = 'lowpass';
      x.frequency.value = f;
      x.Q.value = 0.5;
      return x;
    };
  // dozvuk: pět vteřin slábnoucího šumu, který postupně tmavne
  const n = (a.sampleRate * 5) | 0,
    B = a.createBuffer(2, n, a.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = B.getChannelData(c);
    let l = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      l += (Math.random() * 2 - 1 - l) * (0.55 * (1 - t) ** 2 + 0.04);
      d[i] = l * Math.exp(-t * 6.5) * Math.min(1, i / 900);
    }
  }
  const doz = a.createConvolver();
  doz.buffer = B;
  const hu = gn(0),
    ef = gn(0),
    hf = lp(2600),
    ef_ = lp(6000),
    hd = gn(0.8),
    ed = gn(0.35);
  hu.connect(hf);
  hf.connect(om);
  hf.connect(hd).connect(doz);
  ef.connect(ef_);
  ef_.connect(om);
  ef_.connect(ed).connect(doz);
  doz.connect(om);
  const sn = a.sampleRate * 3,
    S = a.createBuffer(1, sn, a.sampleRate),
    d = S.getChannelData(0);
  for (let i = 0; i < sn; i++) d[i] = Math.random() * 2 - 1;
  HU = {
    hu,
    ef,
    hf,
    ef_,
    S,
    dalsi: 0,
    doba: 0,
    takt: 0,
    tony: null,
    motiv: null,
    motDen: -1,
    nalada: '',
    hrom: hN(6, 20),
    kdy: {},
  };
}
// ---- nástroje
const hPan = (x, v) => {
  const p = AU.a.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, v));
  x.connect(p);
  return p;
};
// jeden tón: nb náběh, dl délka; bez náběhu je to drnknutí, které samo dozní
function hTon(kam, t, f, v, { typ = 'sine', nb = 0.006, dl = 2, pan = 0, do_ = 0 } = {}) {
  const a = AU.a,
    o = a.createOscillator(),
    g = a.createGain();
  o.type = typ;
  o.frequency.setValueAtTime(f, t);
  if (do_) o.frequency.exponentialRampToValueAtTime(do_, t + dl);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + nb);
  if (nb > 0.5) (g.gain.setValueAtTime(v, t + Math.max(nb, dl * 0.6)), g.gain.linearRampToValueAtTime(0, t + dl));
  else g.gain.setTargetAtTime(0, t + nb, dl / 5);
  o.connect(g);
  hPan(g, pan).connect(kam);
  o.start(t);
  o.stop(t + dl + 0.1);
}
// kus šumu přes pásmovou propust, která se během znění přesune z f na f2
function hSum(t, f, f2, q, v, nb, dl, pan = 0) {
  const a = AU.a,
    s = a.createBufferSource(),
    b = a.createBiquadFilter(),
    g = a.createGain();
  s.buffer = HU.S;
  s.loop = true;
  b.type = 'bandpass';
  b.Q.value = q;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(f2, t + dl);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + nb);
  g.gain.setTargetAtTime(0, t + nb, (dl - nb) / 4);
  s.connect(b).connect(g);
  hPan(g, pan).connect(HU.ef);
  s.start(t, Math.random() * 2);
  s.stop(t + dl + 0.1);
}
const hSklo = (t, f, v, pan) => {
  hTon(HU.hu, t, f, v, { dl: 3.6, pan });
  hTon(HU.hu, t, f * 2.004, v * 0.22, { dl: 1.6, pan });
  hTon(HU.hu, t, f * 5.4, v * 0.05, { dl: 0.35, pan });
};
// bublina zní tím výš, čím je menší, a při odtržení tón vyjede nahoru
const hBubl = (t, f, v, pan) => hTon(HU.ef, t, f, v, { nb: 0.004, dl: hN(0.07, 0.13), pan, do_: f * hN(1.25, 1.7) });
// ---- hudba
const HMOD = {
  den: { s: [0, 2, 4, 6, 7, 9, 11], p: [0, 1, 5, 4], z: 146.83, d: 1.15 },
  noc: { s: [0, 2, 3, 5, 7, 9, 10], p: [0, 3, 6, 0], z: 130.81, d: 1.55 },
  slaby: { s: [0, 2, 3, 5, 7, 8, 10], p: [0, 5, 3, 4], z: 123.47, d: 1.45 },
};
const hNalada = () =>
    (typeof FILM_HUDBA == 'object' && FILM_HUDBA && FILM_HUDBA.m) ||
    HMOD[EKO.zp > 0.45 || EKO.k < 0.45 ? 'slaby' : (L.noc || 0) > 0.5 ? 'noc' : 'den'],
  hFr = (m, st) => m.z * 2 ** (Math.floor(st / 7) + m.s[((st % 7) + 7) % 7] / 12);
// motiv patří ke dni útesu: osm dob, na některých tón akordu nebo nona nad ním
const hMotiv = (den) => {
  let s = ((den + 7) * 48271) % 2147483647;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  r();
  r();
  const M = [0, 2, 4, 7, 8, 9, 11];
  let i = 2 + ((r() * 3) | 0);
  return Array.from({ length: 8 }, (_, k) => {
    i = Math.max(0, Math.min(6, i + [-2, -1, -1, 1, 1, 2][(r() * 6) | 0]));
    return k == 0 || r() < 0.52 ? M[i] : null;
  });
};
function hudbaDoba(t) {
  const m = HU.m || (HU.m = hNalada()),
    k = HU.doba % 8,
    hl = hlo(),
    kl = 1 - Math.min(1, BOUR),
    zd = Math.max(0, Math.min(1, EKO.k * (1 - EKO.zp)));
  if (HU.motDen != DNU) {
    HU.motDen = DNU;
    HU.motiv = hMotiv(DNU);
  }
  if (!k) {
    HU.m = hNalada();
    const M = HU.m,
      st = M.p[HU.takt % 4];
    HU.tony = st;
    HU.hraje = !!filmZvuk || HU.takt % 16 < 12; // kdy má ve filmu být ticho, určuje scénář
    const D = M.d * 8; // po dvanácti akordech čtyři akordy ticha, ať hudba neunaví
    if (HU.hraje) {
      const ak = zd > 0.4 ? [0, 4, 7, 9, ...(HU.takt % 2 ? [13] : [])] : [0, 4, 7];
      ak.forEach((q, i) => {
        const f = hFr(M, st + q),
          v = 0.05 / (1 + i * 0.18);
        for (const u of [-1, 1])
          hTon(HU.hu, t + i * 0.35, f * (1 + u * 0.0018), v, {
            typ: 'triangle',
            nb: D * 0.38,
            dl: D * 1.35,
            pan: u * (0.25 + 0.12 * i),
          });
      });
      hTon(HU.hu, t, hFr(M, st) / 2, 0.055, { nb: D * 0.25, dl: D * 1.15 });
    }
  }
  // motiv se střídá s odpovědí: obrácený a řidší; v hloubce a v bouřce hrají jen některé tóny
  if (HU.hraje && HU.takt % 4 != 3) {
    const od = HU.takt % 2,
      q = HU.motiv[od ? 7 - k : k],
      sance = (od ? 0.6 : 0.95) * (1 - 0.45 * hl) * (0.25 + 0.75 * kl) * (0.45 + 0.55 * zd);
    if (q !== null && Math.random() < sance)
      hSklo(
        t + hN(0, 0.05),
        hFr(HU.m, HU.tony + q) * (hl > 0.6 ? 1 : 2),
        hN(0.09, 0.15) * (k ? 1 : 1.15),
        hN(-0.5, 0.5),
      );
  }
  if (++HU.doba % 8 == 0) HU.takt++;
  return HU.m.d * (1 + 0.12 * hl) * hN(0.985, 1.015);
}
// ---- zvuky událostí; p je místo na útesu, podle něj se určí strana a síla
const HMEZ = { snez: 0.07, pase: 0.25, bublina: 0.05, strk: 0.3, cink: 0.12, naraz: 0.3 };
function zvukJev(j, p) {
  if (!AU || !HU || AU.a.state != 'running') return;
  const t = AU.a.currentTime + 0.02;
  if (HMEZ[j] && t < (HU.kdy[j] || 0)) return;
  HU.kdy[j] = t + (HMEZ[j] || 0);
  if (hudC && HU.tony !== null && HU.hraje && j == 'krm')
    hSklo(t, hFr(HU.m, HU.tony + [7, 9, 11, 14][(Math.random() * 4) | 0]) * 2, 0.05, 0); // krmení cinkne do hrajícího akordu
  if (!hlasC) return;
  let pan = 0,
    v = 1;
  if (p && OKO) {
    const q = naObr(p);
    if (!q) return;
    pan = ((q[0] / innerWidth) * 2 - 1) * 0.8;
    const da = Math.max(0, Math.abs(q[1] / innerHeight - 0.5) - 0.5);
    v = Math.exp(-da * 5);
    if (v < 0.05) return;
  }
  if (j == 'krm') {
    hSum(t, 900, 300, 0.8, 0.1 * v, 0.01, 0.22, pan);
    for (let i = 0; i < 6; i++)
      hBubl(t + 0.04 + i * hN(0.03, 0.09), hN(500, 1500), hN(0.03, 0.08) * v, pan + hN(-0.2, 0.2));
  } else if (j == 'snez') {
    hTon(HU.ef, t, hN(420, 640), 0.09 * v, { nb: 0.002, dl: 0.06, pan, do_: 210 });
    hSum(t, 2200, 1500, 2, 0.05 * v, 0.002, 0.04, pan);
  } else if (j == 'pase')
    for (let i = 0; i < 4; i++) hSum(t + i * hN(0.06, 0.1), hN(1800, 3200), 1600, 3, 0.07 * v, 0.003, 0.05, pan);
  else if (j == 'vypad') {
    // výpad dravce: tupý úder vody a krátké zašumění
    hTon(HU.ef, t, 96, 0.2 * v, { nb: 0.004, dl: 0.16, pan, do_: 44 });
    hSum(t, 420, 160, 0.8, 0.22 * v, 0.006, 0.2, pan);
  } else if (j == 'kousnuti') {
    hSum(t, 1500, 700, 2.2, 0.13 * v, 0.002, 0.05, pan);
    hTon(HU.ef, t, 170, 0.12 * v, { nb: 0.002, dl: 0.07, pan, do_: 80 });
  } else if (j == 'naraz') {
    // tupá rána a za ní prasknutí a sypání písku
    hTon(HU.ef, t, 118, 0.2 * v, { nb: 0.003, dl: 0.2, pan, do_: 52 });
    hSum(t, 420, 160, 1.1, 0.3 * v, 0.003, 0.16, pan);
    hSum(t + 0.02, 2600, 1300, 3, 0.1 * v, 0.002, 0.05, pan);
    for (let i = 0; i < 5; i++)
      hSum(t + 0.09 + i * hN(0.03, 0.08), hN(1500, 3000), 1100, 2, 0.035 * v, 0.004, 0.07, pan);
  } else if (j == 'strk') hTon(HU.ef, t, hN(130, 170), 0.07 * v, { nb: 0.004, dl: 0.09, pan, do_: 82 });
  else if (j == 'cink') hTon(HU.ef, t, hN(620, 900), 0.035 * v, { nb: 0.002, dl: 0.05, pan, do_: 420 });
  else if (j == 'bublina') hBubl(t, hN(380, 1300), hN(0.03, 0.09) * v, pan);
  else if (j == 'vola') {
    hTon(HU.ef, t, 196, 0.06, { nb: 0.12, dl: 1.1, pan, do_: 294 });
    hTon(HU.ef, t + 0.28, 294, 0.042, { nb: 0.12, dl: 1.3, pan, do_: 392 });
  } else if (j == 'fuk') hSum(t, 260, 1100, 0.7, 0.3 * v, 0.14, 1.1, pan);
  else if (j == 'lahev') {
    hTon(HU.ef, t, 120, 0.17 * v, { dl: 0.35, pan, do_: 58 });
    for (const [f, s] of [
      [1240, 0.05],
      [2090, 0.03],
      [3310, 0.015],
    ])
      hTon(HU.ef, t + 0.01, f, s * v, { dl: 0.7, pan });
  } else if (j == 'sit') {
    hTon(HU.ef, t, 90, 0.15 * v, { nb: 0.03, dl: 0.5, pan, do_: 50 });
    hSum(t, 500, 220, 0.7, 0.14 * v, 0.05, 0.9, pan);
  } else if (j == 'manta') {
    hTon(HU.ef, t, 55, 0.1, { nb: 4, dl: 12, do_: 82.4 });
    hSum(t, 120, 340, 0.8, 0.15, 3.5, 11);
  } else if (j == 'zelva') {
    hTon(HU.ef, t, 110, 0.08, { nb: 3, dl: 9, do_: 146.8 });
    hSum(t, 300, 520, 0.7, 0.14, 3, 9);
  } else if (j == 'hrom') {
    const s = 1 - 0.6 * hlo();
    for (let i = 0; i < 4; i++)
      hSum(t + i * hN(0.2, 0.7), hN(90, 170), 50, 0.6, hN(0.5, 1) * s, hN(0.05, 0.4), hN(2, 4), hN(-0.6, 0.6));
  }
}
// Film mění náladu: akord té staré dozní na své větvi a nová začne hned, ne až s dalším akordem
function hudbaNalada() {
  if (!AU || !HU) return;
  const stara = HU.hu,
    t = AU.a.currentTime;
  HU.hu = AU.a.createGain();
  HU.hu.gain.value = 0;
  HU.hu.connect(HU.hf);
  stara.gain.setTargetAtTime(0, t, 0.6);
  setTimeout(() => stara.disconnect(), 6000);
  HU.bezi = false;
  HU.dalsi = 0;
}
function hudbaKrok(dt) {
  if (!HU) return;
  const { a } = AU,
    t = a.currentTime,
    n = (p, v, c = 0.8) => p.setTargetAtTime(v, t, c),
    h = hlo();
  const nalada = filmZvuk ? (FILM_HUDBA && FILM_HUDBA.m) || 'ticho' : '';
  if (HU.nalada != nalada) {
    HU.nalada = nalada;
    hudbaNalada();
  }
  const fSila = typeof FILM_HUDBA == 'object' && FILM_HUDBA ? FILM_HUDBA.sila : 1;
  const rec = VYPRAVEC.ztlum(0.4); // pod hlasem vypravěče hudba ustoupí rychle, vrací se pomalu
  n(HU.hu.gain, hudC * 2 * fSila * rec, rec < 1 ? 0.3 : 0.8);
  n(HU.ef.gain, hlasC * 5 * VYPRAVEC.ztlum(0.6), 0.1);
  n(HU.hf.frequency, (2900 - 1700 * h) * (1 - 0.45 * Math.min(1, BOUR)));
  n(HU.ef_.frequency, 6500 - 4200 * h);
  if (a.state != 'running') return;
  if (hlasC && BOUR > 0.45 && (HU.hrom -= dt) < 0) {
    HU.hrom = hN(14, 45);
    zvukJev('hrom');
  }
  if (!hudC) {
    HU.dalsi = 0;
    HU.bezi = false;
    return;
  }
  if (HU.dalsi < t) {
    HU.dalsi = t + 0.15;
    if (!HU.bezi) {
      HU.doba = HU.takt = 0;
    }
  }
  HU.bezi = true;
  while (HU.dalsi < t + 0.35) HU.dalsi += hudbaDoba(HU.dalsi);
}
