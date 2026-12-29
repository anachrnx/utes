// Ověří filmovou kameru bez prohlížeče: node tests/film-camera.mjs
// Spouští skutečný src/film-camera.js včetně všech 38 záběrů z docs/film/shots.json
// a skutečného pole vzdáleností útesu (data/distance-grid.bin).
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'src/film-camera.js'), 'utf8');
const scenar = JSON.parse(fs.readFileSync(path.join(root, 'docs/film/shots.json'), 'utf8'));

// Stejná čtečka pole vzdáleností jako MZ v src/life.js
const mrizBuf = fs.readFileSync(path.join(root, 'data/distance-grid.bin'));
const mrizArr = new Int8Array(mrizBuf.buffer, mrizBuf.byteOffset, mrizBuf.byteLength);
const mrizOdstup = (x, y, z) => {
  const nx = 36,
    ny = 59,
    nz = 30;
  x = Math.max(0, Math.min(nx - 1.01, (x + 72) / 4));
  y = Math.max(0, Math.min(ny - 1.01, (y + 176) / 4));
  z = Math.max(0, Math.min(nz - 1.01, (z + 72) / 4));
  const i = x | 0,
    j = y | 0,
    k = z | 0;
  x -= i;
  y -= j;
  z -= k;
  const g = (p, q, r) => mrizArr[((k + r) * ny + j + q) * nx + i + p] / 4;
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(g(0, 0, 0), g(1, 0, 0), x), l(g(0, 1, 0), g(1, 1, 0), x), y),
    l(l(g(0, 0, 1), g(1, 0, 1), x), l(g(0, 1, 1), g(1, 1, 1), x), y),
    z,
  );
};

const api = new Function(`
  ${src}
  return {
    FILMKAM_TEXTY, FILM_KONST, FILM_VELIKOSTI, FILM_KRIVKY,
    filmUhel, filmOko, filmNormPoza, filmNovyVystup, filmNovyStav,
    filmKrokSledovani, filmVzdalenostProVelikost, filmRamecek,
    filmOdstupKamery, filmVyhniSePrekazkam, filmOstreni,
    filmRychlostCasu, filmPrechod, filmFilmCas, filmZaber,
    filmPredchystej, filmZeScenare,
  };
`)();

const {
  FILMKAM_TEXTY,
  FILM_KONST,
  filmUhel,
  filmOko,
  filmNovyVystup,
  filmNovyStav,
  filmKrokSledovani,
  filmVzdalenostProVelikost,
  filmOstreni,
  filmRychlostCasu,
  filmFilmCas,
  filmZaber,
  filmPredchystej,
  filmZeScenare,
} = api;

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const blizko = (a, b, eps = 1e-4) => Math.abs(a - b) <= eps;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const projektuj = (bod, vysl, pomer) => {
  const f = vysl.smer;
  const r = norm(cross(f, Math.abs(f[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]));
  const u = cross(r, f);
  const rel = [bod[0] - vysl.oko[0], bod[1] - vysl.oko[1], bod[2] - vysl.oko[2]];
  const z = dot(rel, f);
  const tgy = Math.tan(vysl.uhel * 0.5);
  const tgx = tgy * pomer;
  return [dot(rel, r) / (z * tgx), dot(rel, u) / (z * tgy), z];
};

// 1. Základní geometrie shodná s free-camera.js
{
  const p = { cil: [-5.5, 3, 0], azimut: 0.2, vyska: 0.08, vzdalenost: 50 };
  const oko = filmOko(p);
  const v = filmZaber({ od: p, do: p, delka: 10 }, 5, { pomer: 16 / 9 });
  const smerOcek = norm([p.cil[0] - oko[0], p.cil[1] - oko[1], p.cil[2] - oko[2]]);
  const okOko = v.oko.every((x, i) => blizko(x, oko[i], 1e-4));
  const okSmer = v.smer.every((x, i) => blizko(x, smerOcek[i], 1e-4));
  const okPoza = blizko(v.poza.a, p.azimut) && blizko(v.poza.e, p.vyska) && blizko(v.poza.d, p.vzdalenost);
  const uhelS = 2 * Math.atan((Math.tan(0.25) * 1.25) / 0.5);
  const okUhel = blizko(filmUhel(16 / 9), 0.5) && blizko(filmUhel(0.5), uhelS);
  over('geometrie kamery shodná s free-camera.js', okOko && okSmer && okPoza && okUhel, `uhel 0.5=${filmUhel(0.5).toFixed(3)}`);
}

// 2. Datový formát záběru: české i anglické klíče, měkký rozjezd a dojezd
{
  const z = {
    from: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 40 },
    to: { cil: [20, 0, 0], azimut: 0.2, vyska: 0.1, vzdalenost: 60 },
    length: 10,
    easing: 'easeInOut',
    focus: { from: 15, to: 60 },
    timeSpeed: 0.5,
  };
  const a = filmZaber(z, 0, { pomer: 16 / 9 });
  const b = filmZaber(z, 0.1, { pomer: 16 / 9 });
  const m = filmZaber(z, 5, { pomer: 16 / 9 });
  const c = filmZaber(z, 9.9, { pomer: 16 / 9 });
  const d = filmZaber(z, 10, { pomer: 16 / 9 });
  const vStart = Math.abs(b.cil[0] - a.cil[0]) / 0.1;
  const vMid = Math.abs(filmZaber(z, 5.1).cil[0] - m.cil[0]) / 0.1;
  const vEnd = Math.abs(d.cil[0] - c.cil[0]) / 0.1;
  over(
    'anglické klíče a měkký start/stop (easeInOut)',
    vStart < 0.05 && vEnd < 0.05 && vMid > 2.5 && blizko(m.rychlostCasu, 0.5),
    `v0=${vStart.toFixed(4)}, v5=${vMid.toFixed(2)}, v10=${vEnd.toFixed(4)}`,
  );
  // Logaritmická interpolace vzdálenosti v polovině dá geometrický průměr
  over(
    'logaritmická interpolace vzdálenosti v polovině',
    blizko(m.vzdalenost, Math.sqrt(40 * 60), 0.05),
    `d=${m.vzdalenost.toFixed(2)} (čekáno ${Math.sqrt(40 * 60).toFixed(2)})`,
  );
}

// 3. Třetiny a prostor ve směru plavání (ověření skutečnou projekcí)
{
  const z = {
    od: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 40 },
    velikost: 'sledovaci',
    subjekt: { id: 'ryba', polomer: 2 },
    delka: 10,
  };
  const vPravo = filmZaber(z, 2, { pomer: 16 / 9, subjekt: { poz: [0, 0, 0], smer: [1, 0, 0], polomer: 2 } });
  const vLevo = filmZaber(z, 2, { pomer: 16 / 9, subjekt: { poz: [0, 0, 0], smer: [-1, 0, 0], polomer: 2 } });
  const pR = projektuj([0, 0, 0], vPravo, 16 / 9);
  const pL = projektuj([0, 0, 0], vLevo, 16 / 9);
  over(
    'subjekt plave doprava → levá třetina, volno před ním',
    pR[0] < -0.25 && pR[0] > -0.42 && blizko(pR[0], vPravo.posunTretin[0], 0.01),
    `ndcX=${pR[0].toFixed(3)}, ndcY=${pR[1].toFixed(3)}`,
  );
  over(
    'subjekt plave doleva → pravá třetina, volno před ním',
    pL[0] > 0.25 && pL[0] < 0.42 && blizko(pL[0], vLevo.posunTretin[0], 0.01),
    `ndcX=${pL[0].toFixed(3)}, ndcY=${pL[1].toFixed(3)}`,
  );
}

// 4. Samostatné rámcování pro na výšku (Duo) a na šířku bez černých pruhů
{
  const z = {
    od: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 30 },
    velikost: 'stredni',
    subjekt: { id: 'hrdina', polomer: 2 },
    delka: 10,
    naVysku: { od: { cil: [0, 2, 0], azimut: 0.1, vyska: 0, vzdalenost: 38 } },
    naSirku: { od: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 30 } },
  };
  const vys = filmZaber(z, 2, { pomer: 0.5, subjekt: { poz: [0, 0, 0], smer: [1, 0, 0], polomer: 2 } });
  const sir = filmZaber(z, 2, { pomer: 16 / 9, subjekt: { poz: [0, 0, 0], smer: [1, 0, 0], polomer: 2 } });
  const okOrient = vys.uhel > sir.uhel && Math.abs(vys.posunTretin[0]) < Math.abs(sir.posunTretin[0]) && vys.posunTretin[1] > sir.posunTretin[1];
  const okVzd =
    filmVzdalenostProVelikost(2, 'celek', 16 / 9) > filmVzdalenostProVelikost(2, 'stredni', 16 / 9) &&
    filmVzdalenostProVelikost(2, 'stredni', 16 / 9) > filmVzdalenostProVelikost(2, 'detail', 16 / 9) &&
    filmVzdalenostProVelikost(2, 'detail', 16 / 9) > filmVzdalenostProVelikost(2, 'velky-detail', 16 / 9);
  const okBezP = vys.vzdalenost > sir.vzdalenost && blizko(vys.azimut, 0.1, 0.01);
  over(
    'samostatné rámcování na výšku a na šířku',
    okOrient && okVzd && okBezP,
    `naVýšku uhel=${vys.uhel.toFixed(2)} sx=${vys.posunTretin[0].toFixed(2)} sy=${vys.posunTretin[1].toFixed(2)}, naŠířku sx=${sir.posunTretin[0].toFixed(2)} sy=${sir.posunTretin[1].toFixed(2)}`,
  );
}

// 5. Plynulé sledování zvířete při prudkém obratu o 180° (bez trhnutí, stále v obraze)
{
  const traj = (t) => {
    // Ryba plave doprava rychlostí 4 u/s a v t=3 s se okamžitě otočí o 180° a plave doleva
    if (t < 3) return { poz: [t * 4, 0, 0], smer: [1, 0, 0] };
    return { poz: [12 - (t - 3) * 4, 0, 0], smer: [-1, 0, 0] };
  };
  const zaber = {
    od: { cil: [0, 0, 0], azimut: 0, vyska: 0.04, vzdalenost: 34 },
    velikost: 'sledovaci',
    subjekt: { id: 'bodlok', polomer: 2 },
    delka: 8,
  };
  const testFps = (fps) => {
    const dt = 1 / fps;
    let stav = filmNovyStav();
    const out = filmNovyVystup();
    let maxSkokOko = 0,
      maxSkokNdc = 0,
      maxAbsX = 0,
      maxAbsY = 0;
    let minX = 9,
      maxX = -9;
    let prevOko = null,
      prevNdc = null;
    for (let i = 0; i <= 8 * fps; i++) {
      const t = i * dt;
      const p = traj(t);
      stav = filmKrokSledovani(stav, p.poz, p.smer, i === 0 ? 0 : dt, null, stav);
      filmZaber(zaber, t, { pomer: 16 / 9, stavSledovani: stav }, out);
      const pr = projektuj(p.poz, out, 16 / 9);
      maxAbsX = Math.max(maxAbsX, Math.abs(pr[0]));
      maxAbsY = Math.max(maxAbsY, Math.abs(pr[1]));
      if (t < 2.9) minX = Math.min(minX, pr[0]);
      if (t > 6.5) maxX = Math.max(maxX, pr[0]);
      if (prevOko) {
        const dO = Math.hypot(out.oko[0] - prevOko[0], out.oko[1] - prevOko[1], out.oko[2] - prevOko[2]) / dt;
        const dN = Math.hypot(pr[0] - prevNdc[0], pr[1] - prevNdc[1]) / dt;
        maxSkokOko = Math.max(maxSkokOko, dO);
        maxSkokNdc = Math.max(maxSkokNdc, dN);
      }
      prevOko = [...out.oko];
      prevNdc = [pr[0], pr[1]];
    }
    return { maxSkokOko, maxSkokNdc, maxAbsX, maxAbsY, minX, maxX, konecOko: prevOko };
  };
  const r30 = testFps(30);
  const r60 = testFps(60);
  const r120 = testFps(120);
  const shodaFps =
    Math.abs(r30.konecOko[0] - r60.konecOko[0]) < 0.35 && Math.abs(r60.konecOko[0] - r120.konecOko[0]) < 0.2;
  over(
    'prudký obrat o 180°: zvíře zůstává v obraze bez trhnutí',
    r60.maxAbsX < 0.85 && r60.maxAbsY < 0.6 && r60.maxSkokOko < 12 && r60.maxSkokNdc < 2.5 && r60.minX < -0.18 && r60.maxX > 0.18 && shodaFps,
    `maxNdc=[${r60.maxAbsX.toFixed(2)}, ${r60.maxAbsY.toFixed(2)}], maxRychOko=${r60.maxSkokOko.toFixed(1)} u/s, maxRychNdc=${r60.maxSkokNdc.toFixed(2)}/s, Δ30-60=${Math.abs(r30.konecOko[0] - r60.konecOko[0]).toFixed(3)}`,
  );

  // Čistý režim trajektorie (funkce místo stavu)
  const vFn = filmZaber(zaber, 5.5, { pomer: 16 / 9, subjekt: traj });
  over('čisté sledování z funkce trajektorie je deterministické', vFn.oko.every(isFinite) && vFn.posunTretin[0] > 0.1, `sx=${vFn.posunTretin[0].toFixed(3)}`);
}

// 6. Vyhýbání skále, korálům a zvířatům (umělé překážky)
{
  const skala = (x, y, z) => Math.hypot(x - 0, y - 0, z - 25) - 10;
  const zvirata = [{ p: [0, 0, 42], r: 3 }];
  const zaber = {
    od: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 25 },
    do: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 45 },
    odstup: 6,
    odstupZvire: 8, // úmyslně větší než odstup od skály (ověří správné znaménko posunZ)
    delka: 10,
  };
  let minSkala = Infinity,
    minZvire = Infinity;
  for (let i = 0; i <= 50; i++) {
    const v = filmZaber(zaber, (i / 50) * 10, { odstup: skala, zvirata });
    const dS = skala(...v.oko);
    const dZ = Math.hypot(v.oko[0] - 0, v.oko[1] - 0, v.oko[2] - 42) - 3;
    minSkala = Math.min(minSkala, dS);
    minZvire = Math.min(minZvire, dZ);
  }
  over(
    'kamera drží odstup od skály i zvířete (včetně odstupZvire > odstup)',
    minSkala >= 5.95 && minZvire >= 7.95,
    `minSkala=${minSkala.toFixed(2)} (≥6), minZvire=${minZvire.toFixed(2)} (≥8)`,
  );

  // Průlet kolem skály: měkká rezerva vyhne kameru plynule bez náhlého skoku
  const zTesen = {
    od: { cil: [0, 0, 0], azimut: -0.6, vyska: 0, vzdalenost: 38 },
    do: { cil: [0, 0, 0], azimut: 0.6, vyska: 0, vzdalenost: 38 },
    odstup: 6,
    delka: 10,
  };
  let minTesen = Infinity,
    maxKrok = 0,
    prevT = null;
  for (let i = 0; i <= 100; i++) {
    const v = filmZaber(zTesen, (i / 100) * 10, { odstup: skala });
    minTesen = Math.min(minTesen, skala(...v.oko));
    if (prevT) maxKrok = Math.max(maxKrok, Math.hypot(v.oko[0] - prevT[0], v.oko[1] - prevT[1], v.oko[2] - prevT[2]));
    prevT = v.oko;
  }
  over(
    'plynulé vyhnutí při průletu těsně kolem skály',
    minTesen >= 5.95 && maxKrok < 2.0,
    `minOdstup=${minTesen.toFixed(2)}, maxKrok=${maxKrok.toFixed(2)}`,
  );
}

// 7. Přeostření (opticky rovnoměrné přes převrácenou vzdálenost)
{
  const o0 = filmOstreni({ od: 15, do: 60, krivka: 'linearni' }, 0, 10, 40, 40, {});
  const oMid = filmOstreni({ od: 15, do: 60, krivka: 'linearni' }, 5, 10, 40, 40, {});
  const o1 = filmOstreni({ od: 15, do: 60, krivka: 'linearni' }, 10, 10, 40, 40, {});
  const harmonicky = 1 / ((1 / 15 + 1 / 60) * 0.5);
  over(
    'přeostření používá převrácenou vzdálenost (optický průběh)',
    blizko(o0, 15) && blizko(oMid, harmonicky, 0.01) && blizko(o1, 60),
    `15 → ${oMid.toFixed(2)} (harmonický ${harmonicky.toFixed(2)}) → 60`,
  );

  const zRack = {
    od: { cil: [0, 0, 0], azimut: 0, vyska: 0, vzdalenost: 50 },
    ostreni: { od: 'popredi', do: 'subjekt', odCas: 0.2, doCas: 0.8 },
    delka: 10,
  };
  const rA = filmZaber(zRack, 1, { popredi: 14, subjekt: { poz: [0, 0, -5], smer: [1, 0, 0] } });
  const rB = filmZaber(zRack, 9, { popredi: 14, subjekt: { poz: [0, 0, -5], smer: [1, 0, 0] } });
  over('přeostření z popředí na vzdáleného subjekt', blizko(rA.ostreni, 14, 0.1) && rB.ostreni > 50, `${rA.ostreni.toFixed(1)} → ${rB.ostreni.toFixed(1)}`);
}

// 8. Rychlost času (zpomalení, časosběr, zastavení, integrace)
{
  const kriv = [
    { t: 0, rychlost: 1 },
    { t: 0.25, rychlost: 0.25 },
    { t: 0.75, rychlost: 0.25 },
    { t: 1, rychlost: 1 },
  ];
  const pom = filmRychlostCasu(kriv, 4, 8);
  const cas = filmFilmCas({ delka: 8, rychlostCasu: kriv }, 8, 64);
  const stop = filmRychlostCasu(0, 2, 10);
  const sber = filmRychlostCasu(12, 2, 10);
  over(
    'zpomalení úderu, časosběr a zastavení času',
    blizko(pom, 0.25) && cas > 2 && cas < 4.5 && stop === 0 && sber === 12,
    `úder=${pom.toFixed(2)}×, filmCas=${cas.toFixed(2)} s z 8 s, stop=${stop}, sber=${sber}`,
  );
}

// 9. Prolnutí, ostrý střih, bílá a klidný režim (prefers-reduced-motion)
{
  const zJizda = {
    od: { cil: [0, 0, 0], azimut: -0.2, vyska: 0, vzdalenost: 40 },
    do: { cil: [20, 0, 0], azimut: 0.2, vyska: 0.1, vzdalenost: 70 },
    delka: 10,
    prechod: { typ: 'strih' },
    chveni: { sila: 0.5, frekvence: 12 },
  };
  const n0 = filmZaber(zJizda, 0, { klidne: false });
  const nM = filmZaber(zJizda, 5, { klidne: false });
  const k0 = filmZaber(zJizda, 0.5, { klidne: true });
  const k1 = filmZaber(zJizda, 3.0, { klidne: true });
  const kM = filmZaber(zJizda, 5.0, { klidne: true });
  const k2 = filmZaber(zJizda, 7.0, { klidne: true });
  const k3 = filmZaber(zJizda, 9.0, { klidne: true });
  over('ostrý střih bez omezení pohybu drží prolnuti=1', n0.prolnuti === 1 && nM.prolnuti === 1 && n0.strih === 'strih');
  over(
    'klidný režim změní jízdu na dva statické obrazy a prolnutí',
    k0.fazeKlidne === 'od' &&
      k1.fazeKlidne === 'od' &&
      k2.fazeKlidne === 'do' &&
      k3.fazeKlidne === 'do' &&
      blizko(k0.oko[0], k1.oko[0], 1e-4) &&
      blizko(k2.oko[0], k3.oko[0], 1e-4) &&
      kM.prolnuti < 0.01 &&
      k1.chveni === 0 &&
      k1.strih === 'prolnuti',
    `prolnutí uprostřed=${kM.prolnuti.toFixed(3)}, chvění=${k1.chveni}`,
  );
}

// 10. Všech 38 záběrů z docs/film/shots.json proti SKUTEČNÉMU útesu (data/distance-grid.bin)
{
  const zabery = scenar.zabery.map(filmZeScenare);
  let mimo = 0,
    upraveno = [],
    nejmensi = Infinity,
    vseOk = true;
  for (const z of zabery) {
    let dotknuto = false;
    for (let i = 0; i <= 20; i++) {
      const v = filmZaber(z, (i / 20) * z.delka, { pomer: 16 / 9, odstup: mrizOdstup });
      if (v.mimoVodu) {
        if (i === 0) mimo++;
        continue;
      }
      if (!v.oko.every(isFinite) || !v.smer.every(isFinite) || !blizko(Math.hypot(...v.smer), 1, 1e-3)) vseOk = false;
      if (!(v.ostreni >= FILM_KONST.near && v.ostreni <= FILM_KONST.far)) vseOk = false;
      if (!(v.prolnuti >= 0 && v.prolnuti <= 1)) vseOk = false;
      if (v.odstupKamery < nejmensi) nejmensi = v.odstupKamery;
      const rawPoz = i === 0 ? z.od : i === 20 ? z.do : null;
      if (rawPoz && mrizOdstup(...filmOko(rawPoz)) < FILM_KONST.minOdstup) dotknuto = true;
    }
    if (dotknuto) upraveno.push(z.cislo);
  }
  const z9 = filmZaber(zabery[8], zabery[8].delka, { pomer: 16 / 9 });
  const z16 = filmZaber(zabery[15], zabery[15].delka, { pomer: 16 / 9 });
  const z26 = filmZaber(zabery[25], zabery[25].delka * 0.4, { pomer: 16 / 9 });
  const z36 = filmZaber(zabery[35], zabery[35].delka, { pomer: 16 / 9 });
  over(
    'všech 38 záběrů z shots.json běží nad skutečným útesem',
    vseOk && mimo === 2 && nejmensi >= FILM_KONST.minOdstup - 0.05 && z9.vzdalenost > 280 && z16.vzdalenost < 17 && z26.rychlostCasu < 0.3 && z36.strih === 'bila' && z36.prolnuti < 0.01,
    `nad hladinou=${mimo}, minOdstup=${nejmensi.toFixed(2)}, upraveno proti skále: [${upraveno.join(', ')}], z9.d=${z9.vzdalenost.toFixed(1)}, z16.d=${z16.vzdalenost.toFixed(1)}`,
  );

  // Předpřipravení před střihem
  const prBrzy = filmPredchystej(zabery, 30, 2);
  const prTed = filmPredchystej(zabery, 39, 2);
  over(
    'filmPredchystej hlásí příští záběr v předstihu',
    prBrzy === null && prTed !== null && prTed.index === 3 && !prTed.mimoVodu,
    prTed ? `cíl=${prTed.index + 1}, zbývá=${prTed.zbyva.toFixed(1)} s` : 'null',
  );
}

// 11. Shoda výstupu s předalokovaným objektem (cesta bez alokace) + texty cs/en
{
  const z = filmZeScenare(scenar.zabery[22]);
  const a = filmZaber(z, 6, { pomer: 16 / 9 });
  const buf = filmNovyVystup();
  const b = filmZaber(z, 6, { pomer: 16 / 9 }, buf);
  const shoda =
    b === buf &&
    a.oko.every((x, i) => x === b.oko[i]) &&
    a.smer.every((x, i) => x === b.smer[i]) &&
    a.ostreni === b.ostreni &&
    a.prolnuti === b.prolnuti;
  over('předalokovaný výstup dává totožný výsledek', shoda);
  over('dvojjazyčné popisky FILMKAM_TEXTY (cs/en)', Boolean(FILMKAM_TEXTY.cs.velikosti.celek && FILMKAM_TEXTY.en.velikosti.celek));
}

process.exit(chyb ? 1 : 0);
