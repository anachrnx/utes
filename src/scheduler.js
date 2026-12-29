// ---------- rozvrh: útes je uložený v obrazech z pevných míst (mřížka SLOUPY × RADY). Každý snímek se nakreslí skutečný tvar útesu
// (jen hloubka) a barvy se na něj promítnou z obrazů kolem kamery. Výsledek závisí jen na poloze kamery, nikdy na tom, jestli se hýbe:
// po zastavení se proto nic nepřekreslí. Další obrazy se chystají po dílech dřív, než na ně dojde, a kamera do nehotového místa nevjede
const SLOUPY = [-1, -0.5, 0, 0.5, 1],
  RADY = [DOLE, -108, -96, -84, -72, -60, -48, -36, -24, -12, 0, 12, 24, NAHORE];
let prace = null,
  PROL = null, // prolínání dvou světel: { a, b } jsou čísla vydání
  pohyb = false,
  KUSU = 1,
  kusZ = 0,
  kusD = 0,
  kusS = 0,
  VYD = 0, // vydání útesu (světlo, růst), které je právě vidět
  vydN = 0,
  SVL = null, // světlo tohoto vydání
  JIZVY = [], // ulomené výběžky korálů, jak jsou v obrazech, které je vidět
  chci = null, // novější podoba, která čeká, až se kamera zastaví
  stoji = false; // kamera čeká na obraz
const lerp1 = (a, b, k) => a + (b - a) * k;
let sPohledem = (p, f) => {
  const a = [VP, IVP, OKO];
  if (!p.pohled) {
    PRES = PRESAH;
    kamera(...p.kam);
    p.pohled = [VP, IVP, OKO];
  }
  PRES = PRESAH;
  [VP, IVP, OKO] = p.pohled;
  f();
  PRES = [1, 1];
  [VP, IVP, OKO] = a;
};
// mezi kterými dvěma místy osy v leží a jak daleko od prvního (0..1); přesně na místě stačí jedno
const naOse = (O, v) => {
  let i = 0;
  while (i < O.length - 2 && v >= O[i + 1]) i++;
  const q = mez(0, 1, (v - O[i]) / (O[i + 1] - O[i]));
  return q < 1e-5 ? [i, i, 0] : q > 1 - 1e-5 ? [i + 1, i + 1, 0] : [i, i + 1, q];
};
const klic = (s, r) => s * 100 + r,
  potreba = (x, y) => {
    const [a, b] = naOse(SLOUPY, x),
      [c, d] = naOse(RADY, y);
    return [...new Set([klic(a, c), klic(a, d), klic(b, c), klic(b, d)])];
  },
  obrazZ = (k, v) => OBRAZY.find((m) => m.hot && m.klic == k && m.vyd == v),
  vidVyd = () => (PROL ? [PROL.a, PROL.b] : [VYD]);
// smí kamera na (x,y)? Všechny obrazy odtud musí být hotové, i ty, které se teprve kreslí v novém světle
const smiNa = (x, y) =>
  potreba(x, y).every(
    (k) => vidVyd().every((v) => obrazZ(k, v)) && (!prace || !prace.klice || prace.klice.includes(k)),
  );
// nová podoba útesu; ukáže se prolnutím za dur vteřin, nejdřív až se kamera zastaví
let zadej = (l, dur) => {
  chci = { l: { ...l, S: [...l.S] }, dur };
};
// obraz, který teď není vidět ani na něj nečeká kamera
const volnyObraz = (chran) => {
  const vid = potreba(kam.x, kam.y),
    v = vidVyd();
  let b = null,
    bs = -1;
  for (const m of OBRAZY) {
    if (m.hot && ((v.includes(m.vyd) && vid.includes(m.klic)) || chran(m))) continue;
    const s = !m.hot || !v.includes(m.vyd) ? 1e6 : Math.abs(m.OKO[1] - OKO[1]) + Math.abs(m.OKO[0] - OKO[0]);
    if (s > bs) {
      bs = s;
      b = m;
    }
  }
  if (b) b.hot = false;
  return b;
};
const DILY = (n) => {
  const K = [];
  for (let i = 0; i < 4; i++) {
    const d = (p, fa) => dilek(p.m, (i & 1) * R.tw, (i >> 1) * R.th, p.l, 1, 1, fa, p.jz);
    for (let j = 0; j < n; j++)
      K.push((p) => {
        CAST = { k: [j, n], nc: j > 0 };
        d(p, 4);
        CAST = CELE;
      });
    K.push(
      (p) => d(p, 6),
      (p) => {
        RPUL = 0;
        d(p, 5);
        RPUL = -1;
      },
      (p) => {
        RPUL = 1;
        d(p, 7);
        RPUL = -1;
      },
    );
  }
  for (const c of [1, 2, 3]) K.push((p) => dokonci(p.m, p.l, c));
  return K;
};
// jeden díl obrazu; true = obraz je hotový
function dil(p) {
  if (!p.K) p.K = DILY((p.l.noc || 0) > 0.3 ? 5 : 2);
  const v0 = gl.vynechane || 0;
  sPohledem(p, () => p.K[p.k](p));
  if ((gl.vynechane || 0) != v0) {
    p.k = 0;
    p.m.hot = false;
    return false;
  }
  if (++p.k < p.K.length) return false;
  p.m.klic = p.klic;
  p.m.vyd = p.vyd;
  return true;
}
const zacni = (p, k, m) => {
  p.m = m;
  p.klic = k;
  p.kam = [SLOUPY[Math.floor(k / 100)], RADY[k % 100]];
  p.pohled = null;
  p.k = 0;
};
// které obrazy mají být po ruce, od nejpotřebnějšího; víc než jich je v paměti nemá cenu chtít
function poruce() {
  const { x, y } = kam,
    dx = kam.cx - x,
    s = kam.cy < y - 0.02 ? -1 : kam.cy > y + 0.02 ? 1 : (kam.vy || 0) > 0 ? 1 : -1, // když se nehýbe, spíš dolů: útes začíná nahoře
    [a, b] = naOse(RADY, y),
    V = potreba(x, y),
    r = (i) => {
      if (i >= 0 && i < RADY.length) V.push(...potreba(x, RADY[i]));
    };
  if (Math.abs(dx) > 1e-3) {
    const [c, d] = naOse(SLOUPY, x),
      n = dx < 0 ? (c == d ? c - 1 : c) : c == d ? c + 1 : d;
    if (n >= 0 && n < SLOUPY.length) V.push(...potreba(SLOUPY[n], y));
  }
  r(s < 0 ? a - 1 : b + 1);
  if (pohyb && Math.abs(kam.vy || 0) > 25) r(s < 0 ? a - 2 : b + 2);
  r(s < 0 ? b + 1 : a - 1);
  return [...new Set(V)].slice(0, OBRAZY.length);
}
// jeden krok práce; false = není co dělat
function pracuj() {
  if (chci && !prace && !PROL && !pohyb && !dr) {
    prace = { ...chci, klice: potreba(kam.x, kam.y), i: 0, vyd: ++vydN, jz: EKV.jz };
    chci = null;
  }
  const p = prace;
  if (p && p.klice) {
    if (!p.st) {
      p.st = stinyKrok(p.l);
      return true;
    }
    if (!p.m) {
      const m = volnyObraz((o) => o.vyd == p.vyd);
      if (!m) return false;
      zacni(p, p.klice[p.i], m);
    }
    if (dil(p)) {
      p.m = null;
      if (++p.i >= p.klice.length) {
        prace = null;
        JIZVY = p.jz;
        if (p.dur > 0) PROL = { a: VYD, b: p.vyd, t: 0, dur: p.dur, l: p.l };
        else {
          VYD = p.vyd;
          SVL = p.l;
        }
      }
    }
    return true;
  }
  if (PROL) return false;
  const V = poruce();
  const k = V.find((q) => !obrazZ(q, VYD));
  // rozdělaný obraz se zahodí, když už není k ničemu, nebo když kamera čeká na jiný
  if (p && (!V.includes(p.klic) || (stoji && p.klic != k))) prace = null;
  if (!prace) {
    if (k == null) return false;
    const m = volnyObraz((o) => o.vyd == VYD && V.includes(o.klic));
    if (!m) return false;
    prace = { l: SVL, vyd: VYD, jz: JIZVY };
    zacni(prace, k, m);
  }
  if (dil(prace)) prace = null;
  return true;
}
// první obraz a nová velikost plátna: začne se od nuly a pripravuj() se volá, dokud není hotové všechno, co je z kamery vidět
function odZacatku() {
  prace = PROL = chci = null;
  for (const m of OBRAZY) m.hot = false;
  SVL = { ...Ld, S: [...Ld.S] };
  VYD = ++vydN;
  JIZVY = EKV.jz;
}
function pripravuj() {
  if (!stinyKrok(SVL)) return true;
  if (smiNa(kam.x, kam.y)) return false;
  // novější podoba počká: prolnout ji umí až běžící smyčka, takže by se tu na ni čekalo donekonečna
  const c = chci;
  chci = null;
  pracuj();
  chci = c;
  return true;
}
function pracujPohyb(dt) {
  kusy(dt);
  // dokud kamera čeká, je lepší vynechat snímek než stát
  const n = stoji ? Math.max(3, KUSU) : KUSU;
  kusZ = Math.min(kusZ + n, Math.max(1, n));
  for (; kusZ >= 1; kusZ--) if (!pracuj()) return;
}
// posun po jedné ose, nejdál tam, kam jsou obrazy hotové; před nehotovým místem kamera plynule přibrzdí
function brzda(O, v, d, smi) {
  if (!d) return 0;
  const s = d < 0 ? -1 : 1,
    [a, b] = naOse(O, v);
  let i = s < 0 ? a : b,
    mam = Math.abs(O[i] - v);
  for (; O[i + s] != null && mam <= Math.abs(d) * 5; i += s) {
    if (!smi((O[i] + O[i + s]) / 2)) break;
    mam = Math.abs(O[i + s] - v);
  }
  // před krajem útesu není proč brzdit, tam míří už sama kamera
  const e = Math.min(Math.abs(d), mam, O[i + s] == null ? mam : Math.max(0.02, mam * 0.22));
  if (e < Math.abs(d) * 0.5) stoji = true;
  return mam - e < 1e-4 ? O[i] - v : s * e;
}
// kolik dílů za snímek: stíhá-li se obnovovací frekvence, přidá se, jinak se ubere. Kvalita se nemění, jen četnost
function kusy(dt) {
  if (!pohyb || !dt) return;
  const c = FPS ? 1 / FPS : hz / 1000;
  if (dt > c * POMALY) kusS++;
  if (++kusD < 24) return;
  if (kusS > 2) KUSU = KUSU > 1 ? KUSU - 1 : 0.5;
  else if (!kusS) KUSU = KUSU < 1 ? 1 : Math.min(c > 0.012 ? 4 : 1, KUSU + 1);
  kusD = kusS = 0;
}
// z čeho se skládá snímek: vydání × sloupec, každý kus kryje předchozí silou al
function vrstvy() {
  const [a, b, q] = naOse(SLOUPY, kam.x),
    [c, d, r] = naOse(RADY, kam.y),
    h = (k) => k * k * (3 - 2 * k),
    V = [];
  for (const v of vidVyd())
    for (const s of a == b ? [a] : [a, b]) {
      const m = obrazZ(klic(s, c), v),
        n = obrazZ(klic(s, d), v);
      if (m && n) V.push({ a: m, b: n, q: r, al: (s == a ? 1 : h(q)) * (PROL && v == PROL.b ? h(PROL.t) : 1) });
    }
  return V;
}
