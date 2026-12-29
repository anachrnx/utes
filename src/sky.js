// ---------- obloha: skutečné slunce, měsíc a počasí → podoba světla pod vodou
let ROZD = H.has('cas') ? new Date(H.get('cas')).getTime() - Date.now() : SEMENO !== null ? semenoCas(SEMENO) - Date.now() : 0;
const TED = () => new Date(Date.now() + ROZD),
  RD = Math.PI / 180;
let MISTO = [50, 15],
  MISTO_JE = false,
  POC = {
    mraky: H.has('mraky') ? +H.get('mraky') : 0.15,
    dest: cis('dest', 0),
    vitr: cis('vitr', 8),
    mam: H.has('mraky'),
  };
// film má vlastní oblohu (FILM_MISTO v director.js), ať vypadá všem stejně; jinak platí poloha hráče
const mistoTed = () => (typeof FILM_MISTO != 'undefined' && FILM_MISTO) || MISTO;
const dniOd = (d) => d / 864e5 - 10957.5; // dny od 1. 1. 2000 12:00
function vyska(ra, dec, d) {
  const lw = -mistoTed()[1] * RD,
    f = mistoTed()[0] * RD,
    h = RD * (280.16 + 360.9856235 * d) - lw - ra;
  return { alt: Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(h)), h };
}
const ekl = (l, b) => {
  const e = RD * 23.4397;
  return [
    Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l)),
    Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l)),
  ];
};
function slunce(t) {
  const d = dniOd(t),
    M = RD * (357.5291 + 0.98560028 * d),
    l = M + RD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M)) + RD * 102.9372 + Math.PI,
    [ra, dec] = ekl(l, 0),
    v = vyska(ra, dec, d);
  let h = v.h % (2 * Math.PI);
  if (h > Math.PI) h -= 2 * Math.PI;
  if (h < -Math.PI) h += 2 * Math.PI;
  return { alt: v.alt / RD, h, ra, dec, l };
}
function mesic(t) {
  const d = dniOd(t),
    L0 = RD * (218.316 + 13.176396 * d),
    M = RD * (134.963 + 13.064993 * d),
    F = RD * (93.272 + 13.22935 * d),
    l = L0 + RD * 6.289 * Math.sin(M),
    b = RD * 5.128 * Math.sin(F),
    [ra, dec] = ekl(l, b),
    s = slunce(t);
  const u = Math.acos(
    Math.max(-1, Math.min(1, Math.sin(s.dec) * Math.sin(dec) + Math.cos(s.dec) * Math.cos(dec) * Math.cos(s.ra - ra))),
  );
  return { alt: vyska(ra, dec, d).alt / RD, faze: (1 - Math.cos(u)) / 2 };
}
const ss = (a, b, x) => {
  x = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, k) => {
  const o = {};
  for (const q in a) o[q] = q == 'jm' ? a.jm : lerp(a[q], b[q], k);
  o.S = norm(o.S);
  return o;
};
// krása před přesností: v zimě, kdy se stmívá odpoledne, se západ protáhne do večera; v létě zůstává skutečný
function vecerni(s) {
  const f = mistoTed()[0] * RD,
    c = (Math.sin(-0.8 * RD) - Math.sin(f) * Math.sin(s.dec)) / (Math.cos(f) * Math.cos(s.dec));
  if (c <= -1 || c >= 1) return 0;
  const H0 = Math.acos(c),
    po = ((s.h - H0) * 12) / Math.PI;
  if (s.h < 0 || po < 0) return 0;
  const zi = Math.max(0, Math.min(1, (20 - 12 - (H0 * 12) / Math.PI) / 3.6));
  return 1 - ss(0.6, 0.9 + 4.6 * zi, po);
}
function podobaTed() {
  const t = TED(),
    s = slunce(t),
    m = mesic(t),
    [POL, ZAT, ZAP, MES, NOV] = STAVY;
  const den = ss(1, 26, s.alt),
    souP = ss(-9, -0.5, s.alt),
    vecer = vecerni(s),
    sou = Math.max(souP, vecer),
    mes = m.faze * ss(-3, 18, m.alt);
  const zap = { ...ZAP };
  if (s.h < 0) {
    zap.S = norm([-0.22, 0.46, 0.8]);
    zap.uSl = [12.4, 6.4, 3.0];
    zap.uZar = [2.3, 1.25, 0.7];
  } // ráno svítí zepředu a růžověji
  const pol = { ...POL, S: norm([-0.44 - 0.22 * Math.sin(s.h), 0.78, 0.5 + 0.12 * Math.cos(s.h)]) };
  let l = mix(mix(NOV, MES, mes), mix(zap, pol, den), sou);
  const zatS = { ...ZAT, uExp: lerp(l.uExp, ZAT.uExp, 0.7) };
  const c = POC.mraky,
    ob = Math.pow(c, 1.5);
  if (sou > 0)
    l = mix(
      l,
      {
        ...zatS,
        noc: l.noc,
        S: l.S,
        uSl: ZAT.uSl.map((v, i) => v * (0.35 + 0.65 * den) * (i ? 1 : 1 + 0.35 * (1 - den))),
        uNah: ZAT.uNah.map((v) => v * (0.45 + 0.55 * den)),
        uHor: ZAT.uHor.map((v) => v * (0.5 + 0.5 * den)),
        uExp: ZAT.uExp * (1 + 0.25 * (1 - den)),
      },
      ob * 0.92 * sou,
    );
  else l = mix(l, { ...NOV, S: l.S }, ob * 0.7);
  if (POC.dest > 0.05) {
    const d = Math.min(1, POC.dest / 3);
    l.uKau *= 1 - 0.5 * d;
    l.uSl = l.uSl.map((v) => v * (1 - 0.35 * d));
    l.uSat *= 1 - 0.1 * d;
    l.uSig = l.uSig.map((v) => v * (1 + 0.25 * d));
  }
  {
    const e = EKO,
      k = Math.max(e.kal, 0.75 * e.zp),
      p = Math.max(0, e.p - 0.4);
    l.uSig = l.uSig.map((v, i) => v * (1 + 1.5 * k + [1.1, 0.55, 1.5][i] * p));
    l.uZK *= 1 - 0.55 * k;
    l.uKau *= 1 - 0.45 * k;
    l.uHor = l.uHor.map((v, i) => v * (1 + [0.55, 0.28, -0.3][i] * (p * 1.2 + k * 0.35)));
    l.uDol = l.uDol.map((v, i) => v * (1 + [0.8, 0.5, -0.2][i] * (p * 1.2 + k * 0.35)));
  }
  {
    const h = EKO.kh,
      min_ = (x) => Math.min(0.85, x),
      j = (l.uHor[0] + l.uHor[1] + l.uHor[2]) / 3,
      m = (a, b, x) => a.map((v, i) => v + (b[i] * j - v) * x);
    l.uHor = m(l.uHor, [2.3, 1.1, 0.42], min_(0.9 * h));
    l.uDol = m(l.uDol, [0.62, 0.3, 0.13], min_(0.8 * h));
    l.uNah = l.uNah.map((v, i) => v * (1 - [0.05, 0.25, 0.45][i] * h));
    l.uZar = l.uZar.map((v, i) => v * (1 - [0.1, 0.4, 0.6][i] * h));
    l.uSig = l.uSig.map((v, i) => v + [0.05, 0.22, 0.4][i] * h);
    const r = 1 + 0.1 * rocni();
    l.uSig = l.uSig.map((v) => v * r);
  }
  if (typeof zasahSvetlo == 'function') zasahSvetlo(l);
  if (typeof FILM_JAS == 'number' && FILM_JAS !== 1 && (l.noc || 0) > 0.25) {
    const j = 1 + (FILM_JAS - 1) * ss(0.25, 0.85, l.noc);
    l.uSl = l.uSl.map((v) => v * j);
    l.uNah = l.uNah.map((v) => v * j);
    l.uHor = l.uHor.map((v) => v * j);
    l.uDol = l.uDol.map((v) => v * j);
    l.uExp *= 1 + (j - 1) * 0.35;
  }
  l.jm = 'teď';
  return l;
}
// sdílené nastavení času, měsíce a počasí pro menu i režiséra filmu
function nastavCas(h, mesicMod = '', zakladRozd = 0, drzetHodinu = false) {
  const o = new Date(Date.now() + zakladRozd),
    d = new Date(+o),
    q = drzetHodinu ? TED() : o;
  if (h === undefined) d.setHours(q.getHours(), q.getMinutes());
  else d.setHours(h | 0, Math.round((h % 1) * 60), 0, 0);
  if (mesicMod !== '' && mesicMod !== null && mesicMod !== undefined) {
    let b = null,
      bs = -9;
    const upl = mesicMod == '1' || mesicMod == 'uplnek';
    for (let i = -15; i <= 15; i++) {
      const e = new Date(+d + i * 864e5),
        f = mesic(e).faze,
        s = upl ? f : -f;
      if (s > bs) {
        bs = s;
        b = e;
      }
    }
    d.setTime(+b);
  }
  ROZD = +d - Date.now();
}
function nastavPocasi(v, vychozi) {
  if (v === '' || v === null || v === undefined || v == 'skutecne') {
    if (vychozi) POC = { ...vychozi };
    return;
  }
  if (typeof v == 'object') {
    POC = { mraky: v.mraky, dest: v.dest, vitr: v.vitr, mam: true, pevne: true };
    return;
  }
  const i = v == 'jasno' ? 0 : v == 'mraky' ? 1 : v == 'bourka' ? 2 : +v;
  POC = { mraky: [0, 0.9, 1][i] ?? 0, dest: [0, 0, 6][i] ?? 0, vitr: [6, 14, 60][i] ?? 6, mam: true, pevne: true };
}
async function pocasi() {
  if (!MISTO_JE || H.has('mraky') || POC.pevne || UTES_NAST.pocasi === false) return;
  try {
    const o = (
      await (
        await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${MISTO[0].toFixed(1)}&longitude=${MISTO[1].toFixed(1)}&current=cloud_cover,precipitation,wind_speed_10m`,
        )
      ).json()
    ).current;
    POC = { mraky: o.cloud_cover / 100, dest: o.precipitation, vitr: o.wind_speed_10m, mam: true };
  } catch (e) {}
}
function noveSvetlo(dur) {
  const l = podobaTed();
  let r = 0;
  for (const q of ['uSl', 'uNah', 'uHor', 'uZar', 'uSig'])
    l[q].forEach((v, i) => (r = Math.max(r, Math.abs(v - Ld[q][i]) / (Math.abs(v) + 0.05))));
  r = Math.max(r, Math.hypot(...l.S.map((v, i) => v - Ld.S[i])) * 1.2, Math.abs(l.uKau - Ld.uKau));
  if (r < 0.02) return;
  Lz = { ...L };
  Ld = l;
  Lt = 0;
  DUR = dur;
  zadej(Ld, dur * 0.97);
}
