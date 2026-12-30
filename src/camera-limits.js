// ---------- meze volné kamery (#52): čisté funkce bez stavu stránky
// Slouží volné kameře i testům bez prohlížeče. Výchozí póza přesně odpovídá původní kameře z src/camera.js.
const VOLNA_DOLE = -119;
const VOLNA_VYSKA_STROP = 84; // NAD_HY (74) + klidný nadhled nad hladinu
const VOLNA_MIN_VZDAL = 24;
const VOLNA_STRED_X = -5.5; // vodorovný střed útesu, tam míří původní kamera
const VOLNA_KRAJ_X = [-38, 42]; // kam až do stran smí střed záběru, dál už korály nejsou
const VOLNA_SKLON = Math.asin(2.5 / Math.hypot(1.5, 2.5, 79)); // sklon výchozí kamery
const VOLNA_VYNORENI = 20; // na posledních 20 cm před stropem přestává oddálený záběr držet prostředek útesu

// Ovládání: jeden tah přes šířku displeje otočí kameru vždy o stejný úhel, ať je útes blízko, nebo daleko.
const VOLNA_UHEL = Math.PI / 4; // nejvíc do strany
const VOLNA_OTOCENI = 1.8; // rad na šířku displeje
const VOLNA_ZOOM = 1.5; // o kolik rychleji než prsty se útes přibližuje: celý útes ↔ detail na jedno sevření, ne na tři
const volnaOtoc = (a, dx, sirka) =>
  Math.min(VOLNA_UHEL, Math.max(-VOLNA_UHEL, a - (dx / Math.max(1, sirka)) * VOLNA_OTOCENI));

// Přesná převrácená póza k původní kameře: oko [-4 + kx*17, 5.5 + ky, 79], cíl [-5.5 + kx*2.5, 3 + ky, 0]
function volnaVychozi(kx = 0, ky = 0) {
  const ox = -4 + kx * 17,
    oy = 5.5 + ky,
    oz = 79,
    cx = -5.5 + kx * 2.5,
    cy = 3 + ky,
    cz = 0,
    dx = ox - cx,
    dy = oy - cy,
    dz = oz - cz,
    d = Math.hypot(dx, dy, dz);
  return { c: [cx, cy, cz], a: Math.atan2(dx, dz), e: Math.asin(dy / d), d };
}

function volnaKopie(p) {
  return { c: [p.c[0], p.c[1], p.c[2]], a: p.a, e: p.e, d: p.d };
}

function volnaOko(p) {
  const ce = Math.cos(p.e);
  return [
    p.c[0] + p.d * Math.sin(p.a) * ce,
    p.c[1] + p.d * Math.sin(p.e),
    p.c[2] + p.d * Math.cos(p.a) * ce,
  ];
}

function volnaMezi(a, b, t) {
  return {
    c: [
      a.c[0] + (b.c[0] - a.c[0]) * t,
      a.c[1] + (b.c[1] - a.c[1]) * t,
      a.c[2] + (b.c[2] - a.c[2]) * t,
    ],
    a: a.a + (b.a - a.a) * t,
    e: a.e + (b.e - a.e) * t,
    d: a.d * Math.pow(b.d / a.d, t),
  };
}

function volnaRuzne(a, b) {
  return (
    Math.abs(a.a - b.a) + Math.abs(a.e - b.e) > 0.0002 ||
    Math.abs(a.d - b.d) > 0.02 ||
    Math.abs(a.c[0] - b.c[0]) > 0.02 ||
    Math.abs(a.c[1] - b.c[1]) > 0.02 ||
    Math.abs(a.c[2] - b.c[2]) > 0.02
  );
}

// Maximální vzdálenost: až do celé výšky útesu (funkce celého útesu v src/whole-reef.js)
function volnaVzdalMax(tgy) {
  return celyVzdalenost(tgy);
}

// Omezí výšku oka na klidný strop nad hladinou. Nejprve ubere kladný sklon pohledu,
// teprve když to nestačí, srovná cíl; návrat dolů se tak chová plynule bez skoku.
function volnaOmezVysku(p, strop = VOLNA_VYSKA_STROP) {
  let e = p.e,
    cy = p.c[1],
    ey = cy + p.d * Math.sin(e);
  if (ey > strop) {
    const maxSin = (strop - cy) / p.d;
    if (maxSin < Math.sin(e) && maxSin >= Math.sin(-0.35)) e = Math.asin(maxSin);
    ey = cy + p.d * Math.sin(e);
    if (ey > strop) cy = strop - p.d * Math.sin(e);
  }
  if (cy === p.c[1] && e === p.e) return p;
  return { c: [p.c[0], cy, p.c[2]], a: p.a, e, d: p.d };
}

// jak moc střed záběru táhne k prostředku útesu: 0 při výchozí dálce, 1 o rozsah dál
const volnaPodil = (d, zakladD, rozsah = 60) => Math.min(1, Math.max(0, d - zakladD) / rozsah);

// nejvýš, kam smí střed záběru, aby oko zůstalo pod stropem
const volnaStrop = (d, e, strop = VOLNA_VYSKA_STROP) => strop - d * Math.min(Math.sin(e), Math.sin(VOLNA_SKLON));

// Svislý střed záběru, který je vidět, pro zamířenou výšku y. Pod hladinou ho oddálení táhne k prostředku útesu,
// u stropu už ne: i z dálky se tak dá plynule vyjet až nad hladinu.
function volnaStredY(y, k, vrch) {
  if (!k) return y;
  const t = Math.min(1, Math.max(0, (y - vrch) / VOLNA_VYNORENI + 1));
  return lerp(y, CELY_STRED_Y, k * (1 - t * t * (3 - 2 * t)));
}
// a obráceně: kam zamířit, aby byl střed záběru ve výšce v. Když vyhovuje víc míst, vrátí to nejblíž k y.
function volnaZamerY(v, k, vrch, y = v) {
  if (!k) return v;
  if (Math.abs(volnaStredY(y, k, vrch) - v) < 1e-9) return y;
  const zlom = vrch - VOLNA_VYNORENI;
  if (v <= volnaStredY(zlom, k, vrch)) return k < 1 ? (v - CELY_STRED_Y * k) / (1 - k) : zlom;
  if (v >= vrch) return v;
  let a = zlom,
    b = vrch;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (volnaStredY(m, k, vrch) < v) a = m;
    else b = m;
  }
  return (a + b) / 2;
}

// Póza, kterou kamera skutečně kreslí: při oddálení se střed pohledu přesune k prostředku útesu,
// ale hráčem zamířený bod p.c zůstává; po přiblížení se k němu vrátí.
// Když je rozsah celá cesta k největší dálce, blíží se zamířený bod při přibližování ke středu obrazu pořád, nikdy z něj cestou nevyjede.
function volnaVzhled(p, zakladD, strop = VOLNA_VYSKA_STROP, rozsah = 60) {
  const k = volnaPodil(p.d, zakladD, rozsah),
    cx = k ? lerp(p.c[0], VOLNA_STRED_X, k) : p.c[0],
    cy = volnaStredY(p.c[1], k, volnaStrop(p.d, p.e, strop));
  let e = p.e,
    cy2 = cy,
    ey = cy2 + p.d * Math.sin(e);
  if (ey > strop) {
    const maxSin = (strop - cy2) / p.d;
    if (maxSin < Math.sin(e) && maxSin >= Math.sin(-0.35)) e = Math.asin(maxSin);
    ey = cy2 + p.d * Math.sin(e);
    if (ey > strop) cy2 = strop - p.d * Math.sin(e);
  }
  if (cx === p.c[0] && cy2 === p.c[1] && e === p.e) return p;
  return { c: [cx, cy2, p.c[2]], a: p.a, e, d: p.d };
}

// Přiblížení na místo: z = { d, e, c, v, w } je dálka, sklon, zamířený bod a střed záběru na začátku stisku a místo, na které hráč ukázal.
// Místo pod prsty se rovnoměrně posouvá do středu obrazu; dojde tam u výchozí dálky, zblízka po přiblížení na 60 %.
// Vrátí nový zamířený bod pro dálku d. Dál než na začátku stisku se nemění nic, sevření tam a zpátky proto skončí, kde začalo.
function volnaPriblizNa(z, d, zakladD, rozsah = 60) {
  if (d >= z.d) return [...z.c];
  const cilD = Math.min(z.d * 0.6, zakladD),
    f = Math.max(0, (d - cilD) / (z.d - cilD)),
    k = volnaPodil(d, zakladD, rozsah);
  const [x, y] = [0, 1].map((i) => z.w[i] + (z.v[i] - z.w[i]) * f);
  return [
    k == 1 ? z.w[0] : (x - VOLNA_STRED_X * k) / (1 - k),
    volnaZamerY(y, k, volnaStrop(d, z.e ?? VOLNA_SKLON), z.c[1]),
    z.w[2],
  ];
}
