// ---------- meze volné kamery (#52): čisté funkce bez stavu stránky
// Slouží volné kameře i testům bez prohlížeče. Výchozí póza přesně odpovídá původní kameře z src/camera.js.
const VOLNA_DOLE = -119;
const VOLNA_VYSKA_STROP = 84; // NAD_HY (74) + klidný nadhled nad hladinu
const VOLNA_MIN_VZDAL = 24;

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

// Póza, kterou kamera skutečně kreslí: při oddálení se střed pohledu přesune k prostředku útesu
// (funkce celyY z src/whole-reef.js), ale hráčem zamířený bod p.c zůstává; po přiblížení se k němu vrátí.
function volnaVzhled(p, zakladD, strop = VOLNA_VYSKA_STROP) {
  const z = VYCHOZI_Z + Math.max(0, p.d - zakladD);
  const cy = celyY(p.c[1], z);
  let e = p.e,
    cy2 = cy,
    ey = cy2 + p.d * Math.sin(e);
  if (ey > strop) {
    const maxSin = (strop - cy2) / p.d;
    if (maxSin < Math.sin(e) && maxSin >= Math.sin(-0.35)) e = Math.asin(maxSin);
    ey = cy2 + p.d * Math.sin(e);
    if (ey > strop) cy2 = strop - p.d * Math.sin(e);
  }
  if (cy2 === p.c[1] && e === p.e) return p;
  return { c: [p.c[0], cy2, p.c[2]], a: p.a, e, d: p.d };
}
