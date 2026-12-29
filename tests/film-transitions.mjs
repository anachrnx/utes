// Měří přechody a pohyb kamery v pilotním filmu bez kreslení: node tests/film-transitions.mjs
// Vzorkuje pilot 60 kroků za vteřinu a měří rychlost, zrychlení a trhnutí kamery kolem střihů,
// skoky ostření a světla, skoky zvířat v záběru, plynulost titulků a hudby.
// Ověří také 20/20 doběhů pilotu s úderem murény v záběru a že film nesahá do uloženého postupu.
import { spustUtes, spustVedle } from './live-reef.mjs';

const SPOLECNE = `
  const dt = 1 / 60;
  const sim = (s, fn) => {
    const n = Math.round(s * 60);
    for (let i = 0; i < n; i++) {
      const m = FILM_BEZI ? filmKrok(dt) : 1;
      if (m > 0) {
        const sdt = dt * m;
        T += sdt;
        TK += sdt;
        Lt = Math.min(1, Lt + sdt / DUR);
        if (Lt < 1) {
          const k = Lt * Lt * (3 - 2 * Lt);
          for (const q in Ld) if (q != 'jm') L[q] = lerp(Lz[q], Ld[q], k);
          L.S = norm(L.S);
        }
        kamera();
        krokZivota(sdt);
      }
      if (fn && fn(i) === false) return i / 60;
    }
    return s;
  };
`;

// Jeden detailní průchod pilotem: zachytí skutečnou kameru, ostření, světlo, titulky, hudbu a zvířata.
const detailKod = `
  const dt = 1 / 60;
  // Odposlech titulků v atrapě DOM: režisér vytváří vlastní #film-tit a řídí jeho opacity.
  const titEl = { textContent: '', style: {}, dataset: {}, setAttribute() {}, addEventListener() {} };
  const qmap = new Map();
  const origCreate = document.createElement;
  document.createElement = function (tag) {
    const el = origCreate(tag);
    if (tag === 'div') {
      el.querySelector = (sel) => {
        if (sel === '#film-tit') return titEl;
        if (!qmap.has(sel)) qmap.set(sel, { style: {}, dataset: {}, textContent: '', innerHTML: '', setAttribute() {}, addEventListener() {} });
        return qmap.get(sel);
      };
    }
    return el;
  };
  let zapisy = 0;
  const origSet = localStorage.setItem;
  localStorage.setItem = function (...a) { zapisy++; return origSet.apply(this, a); };
  const origRem = localStorage.removeItem;
  localStorage.removeItem = function (...a) { zapisy++; return origRem.apply(this, a); };

  let lastOst = null;
  const origVyh = REZISER.kameraAdapter.vyhodnot;
  REZISER.kameraAdapter.vyhodnot = function (zaber, u, kontext) {
    const r = origVyh.call(this, zaber, u, kontext);
    if (r) lastOst = r.ostrost;
    return r;
  };

  const ids = new WeakMap();
  let nextId = 1;
  const idOf = (F) => {
    if (!ids.has(F)) ids.set(F, nextId++);
    return ids.get(F);
  };
  const oknoF = (F) => {
    if (!F) return false;
    if (F.had) return vObraze(F.hl, 0.95);
    return !F.mimo && vidiSe(F);
  };
  const pozF = (F) => (F.had ? F.hl : F.p);

  REZISER.spust('pilot');
  const frames = [];
  const uchop = [];
  const clonaTed = () => Number((qmap.get('#film-clona') || { style: {} }).style.opacity || 0);
  let clonaPred = 1;
  const zvirata = [];
  let prevZv = new Map();
  let prevShot = null;
  for (let i = 0; i < 70 * 60 && FILM_BEZI; i++) {
    const m = filmKrok(dt);
    if (m > 0) {
      const sdt = dt * m;
      T += sdt;
      TK += sdt;
      Lt = Math.min(1, Lt + sdt / DUR);
      if (Lt < 1) {
        const k = Lt * Lt * (3 - 2 * Lt);
        for (const q in Ld) if (q != 'jm') L[q] = lerp(Lz[q], Ld[q], k);
        L.S = norm(L.S);
      }
      kamera();
      krokZivota(sdt);
    }
    if (!FILM_BEZI) break;
    const st = REZISER.stav();
    const p = st.poza;
    const oko = [
      p.cil[0] + p.vzdalenost * Math.sin(p.azimut) * Math.cos(p.vyska),
      p.cil[1] + p.vzdalenost * Math.sin(p.vyska),
      p.cil[2] + p.vzdalenost * Math.cos(p.azimut) * Math.cos(p.vyska),
    ];
    const opStr = titEl.style.opacity;
    const titOp = opStr !== undefined && opStr !== '' ? Number(opStr) : titEl.textContent ? 1 : 0;
    const focus = st.ostreni !== undefined ? st.ostreni : lastOst;
    // kořist v čelistech: poloha středu ryby v soustavě hlavy murény (s = za čenichem, x = do strany, y proti ose rozevření)
    if (LOV && LOV.D === MUR && LOV.K.chycen && !LOV.K.snedena && LOV.K.drz.t > 0.15 && !LOV.K.drz.douska) {
      const h = murHlava(MUR),
        u = [...MUR.N.slice(0, 3)],
        r = LOV.K.p.map((v, i) => v - h.p[i]),
        s = -dot(r, h.f),
        dr = MUK[0] - s;
      uchop.push({
        s,
        x: Math.abs(dot(r, cross(h.f, u))),
        y: dot(r, u),
        nad: MUK[1] + dr * Math.tan(0.28 * MUR.mu),
        pod: MUK[1] - dr * Math.tan(MUR.mu),
        smer: -dot(LOV.K.f, h.f),
      });
    }
    const clona = clonaTed(),
      tma = clona > 0.98 && clonaPred > 0.98;
    clonaPred = clona;
    frames.push({
      tma,
      mrizka: typeof smiNa == 'function' ? smiNa(kam.x, kam.y) : true,
      t: st.celkemT,
      sc: st.scenaId,
      zb: st.zaberId,
      zt: st.zaberT,
      oko,
      cil: [...p.cil],
      d: p.vzdalenost,
      focus,
      ost: typeof OSTRE == 'number' ? OSTRE : null,
      Lexp: L.uExp,
      Lsl: [...L.uSl],
      Lhor: [...L.uHor],
      Lsig: [...L.uSig],
      tit: titEl.textContent,
      titOp,
      hudba: FILM_HUDBA && typeof FILM_HUDBA == 'object' ? FILM_HUDBA.sila : null,
      obraz: st.obrazPripraven !== undefined ? st.obrazPripraven : typeof smiNa == 'function' ? smiNa(kam.x, kam.y) : true,
    });
    // Všechna viditelná zvířata: role, muréna, host a hejna.
    const ted = new Map();
    const add = (F) => {
      if (!F) return;
      const id = idOf(F);
      ted.set(id, { id, p: [...pozF(F)], vis: oknoF(F), prey: !!(LOV && LOV.K === F && (LOV.faze == 'stisk' || LOV.faze == 'polyka')) });
    };
    if (MUR) add(MUR);
    if (HOST) add(HOST);
    for (const F of RYBY) add(F);
    for (const h of HEJNA) for (const F of h.F) add(F);
    if (prevZv.size) {
      for (const [id, b] of ted) {
        const a = prevZv.get(id);
        if (!a) continue;
        const d = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]);
        if (b.vis && !b.prey && !tma) {
          zvirata.push({
            t: st.celkemT,
            zb: st.zaberId,
            cut: st.zaberId !== prevShot,
            same: st.zaberId === prevShot,
            d,
            visPrev: a.vis,
            vis: b.vis,
            zt: st.zaberT,
          });
        }
      }
    }
    prevZv = ted;
    prevShot = st.zaberId;
  }
  window.VEN = { frames, zvirata, uchop, zapisy, dokonceno: REZISER.stav().dokonceno };
`;

const detail = await spustUtes('stav=0&dni=60', `{${detailKod}}`, { semeno: 1 });

// ---------- výpočet metrik ze vzorků 60 Hz
const F = detail.frames;
const cutIdx = [];
for (let i = 1; i < F.length; i++) if (F[i].zb !== F[i - 1].zb) cutIdx.push(i);
const isCut = new Set(cutIdx);
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

let maxSpeed = 0,
  maxAccel = 0,
  maxJerk = 0,
  maxNearSpeed = 0,
  maxNearAccel = 0,
  maxNearJerk = 0,
  maxSpeedJumpCut = 0,
  maxZoomJumpCut = 0,
  maxTargetJumpCut = 0,
  maxFocusJump = 0,
  maxFocusSpeed = 0,
  maxFocusSpeedJumpCut = 0,
  maxLexpJump = 0,
  maxLslJump = 0,
  maxLhorJump = 0,
  maxLsigJump = 0,
  maxLightJumpCut = 0,
  maxLexpJumpCut = 0,
  maxTitOpStep = 0,
  hardTitCuts = 0,
  maxHudbaStep = 0,
  hardHudbaCuts = 0,
  maxCutDistance = 0;

// hranice záběrů a příznak blízkosti střihu (první/poslední 0,6 s záběru)
const shotBounds = [];
let shotStartT = F[0].t;
for (let i = 1; i < F.length; i++) {
  if (F[i].zb !== F[i - 1].zb) {
    shotBounds.push({ zb: F[i - 1].zb, start: shotStartT, end: F[i - 1].t });
    shotStartT = F[i].t;
  }
}
shotBounds.push({ zb: F[F.length - 1].zb, start: shotStartT, end: F[F.length - 1].t });
const nearCut = new Array(F.length).fill(false);
{
  let k = 0;
  for (let i = 0; i < F.length; i++) {
    while (k + 1 < shotBounds.length && F[i].t > shotBounds[k].end + 1e-9) k++;
    const s = shotBounds[k];
    nearCut[i] = F[i].t - s.start <= 0.6 || s.end - F[i].t <= 0.6;
  }
}

// per-shot velocity/accel state for camera
let prevV = null,
  prevA = null,
  prevFocusV = null,
  prevSame = false,
  lastShotSpeed = 0,
  lastShotZoomV = 0,
  lastShotTargetV = 0,
  lastShotFocusV = 0;

for (let i = 1; i < F.length; i++) {
  const a = F[i - 1],
    b = F[i],
    h = Math.max(1e-6, b.t - a.t);
  const cut = isCut.has(i);
  const dOko = dist3(a.oko, b.oko);
  if (cut) maxCutDistance = Math.max(maxCutDistance, dOko);
  // světlo a titulky a hudba: měří se přes hranu střihu
  // (za úplně zavřenou clonou se světlo smí přepnout naráz, není to vidět)
  const dLexp = b.tma ? 0 : Math.abs(b.Lexp - a.Lexp);
  const dLsl = b.tma ? 0 : dist3(a.Lsl, b.Lsl);
  const dLhor = b.tma ? 0 : dist3(a.Lhor, b.Lhor);
  const dLsig = b.tma ? 0 : dist3(a.Lsig, b.Lsig);
  maxLexpJump = Math.max(maxLexpJump, dLexp);
  maxLslJump = Math.max(maxLslJump, dLsl);
  maxLhorJump = Math.max(maxLhorJump, dLhor);
  maxLsigJump = Math.max(maxLsigJump, dLsig);
  if (cut) {
    maxLexpJumpCut = Math.max(maxLexpJumpCut, dLexp);
    maxLightJumpCut = Math.max(maxLightJumpCut, dLsl);
  }
  if (a.tit !== b.tit && a.titOp > 0.05) hardTitCuts++;
  maxTitOpStep = Math.max(maxTitOpStep, Math.abs(b.titOp - a.titOp));
  const ha = a.hudba === null ? 1 : a.hudba,
    hb = b.hudba === null ? 1 : b.hudba;
  if (Math.abs(hb - ha) > 0.08) hardHudbaCuts++;
  maxHudbaStep = Math.max(maxHudbaStep, Math.abs(hb - ha));

  const focusJump = b.focus != null && a.focus != null ? Math.abs(b.focus - a.focus) : 0;
  maxFocusJump = Math.max(maxFocusJump, focusJump);

  if (cut) {
    prevSame = false;
    prevV = prevA = prevFocusV = null;
    // rychlost těsně před střihem (poslední dva snímky předchozího záběru) vs hned po něm
    const pa = F[i - 2],
      pb = F[i - 1];
    if (pa && pb && pa.zb === pb.zb) {
      const hp = Math.max(1e-6, pb.t - pa.t);
      const vp = [(pb.oko[0] - pa.oko[0]) / hp, (pb.oko[1] - pa.oko[1]) / hp, (pb.oko[2] - pa.oko[2]) / hp];
      lastShotSpeed = Math.hypot(...vp);
      lastShotZoomV = (pb.d - pa.d) / hp;
      lastShotTargetV = Math.hypot((pb.cil[0] - pa.cil[0]) / hp, (pb.cil[1] - pa.cil[1]) / hp, (pb.cil[2] - pa.cil[2]) / hp);
      lastShotFocusV = pb.focus != null && pa.focus != null ? (pb.focus - pa.focus) / hp : 0;
    }
    // rychlost prvního snímku nového záběru (mezi i a i+1)
    if (i + 1 < F.length && F[i + 1].zb === b.zb) {
      const hq = Math.max(1e-6, F[i + 1].t - b.t);
      const vn = [(F[i + 1].oko[0] - b.oko[0]) / hq, (F[i + 1].oko[1] - b.oko[1]) / hq, (F[i + 1].oko[2] - b.oko[2]) / hq];
      const sn = Math.hypot(...vn);
      maxSpeedJumpCut = Math.max(maxSpeedJumpCut, Math.abs(sn - lastShotSpeed));
      const zn = (F[i + 1].d - b.d) / hq;
      maxZoomJumpCut = Math.max(maxZoomJumpCut, Math.abs(zn - lastShotZoomV));
      const tn = Math.hypot((F[i + 1].cil[0] - b.cil[0]) / hq, (F[i + 1].cil[1] - b.cil[1]) / hq, (F[i + 1].cil[2] - b.cil[2]) / hq);
      maxTargetJumpCut = Math.max(maxTargetJumpCut, Math.abs(tn - lastShotTargetV));
      const fn = F[i + 1].focus != null && b.focus != null ? (F[i + 1].focus - b.focus) / hq : 0;
      maxFocusSpeedJumpCut = Math.max(maxFocusSpeedJumpCut, Math.abs(fn - lastShotFocusV));
    }
    continue;
  }
  if (a.zb !== b.zb) continue;
  const v = [(b.oko[0] - a.oko[0]) / h, (b.oko[1] - a.oko[1]) / h, (b.oko[2] - a.oko[2]) / h];
  const speed = Math.hypot(...v);
  maxSpeed = Math.max(maxSpeed, speed);
  const near = nearCut[i];
  if (near) maxNearSpeed = Math.max(maxNearSpeed, speed);
  const focusV = b.focus != null && a.focus != null ? (b.focus - a.focus) / h : 0;
  maxFocusSpeed = Math.max(maxFocusSpeed, Math.abs(focusV));
  if (prevV && prevSame) {
    const acc = [(v[0] - prevV[0]) / h, (v[1] - prevV[1]) / h, (v[2] - prevV[2]) / h];
    const am = Math.hypot(...acc);
    maxAccel = Math.max(maxAccel, am);
    if (near) maxNearAccel = Math.max(maxNearAccel, am);
    if (prevA) {
      const jrk = [(acc[0] - prevA[0]) / h, (acc[1] - prevA[1]) / h, (acc[2] - prevA[2]) / h];
      const jm = Math.hypot(...jrk);
      maxJerk = Math.max(maxJerk, jm);
      if (near) maxNearJerk = Math.max(maxNearJerk, jm);
    }
    prevA = acc;
  } else prevA = null;
  prevV = v;
  prevFocusV = focusV;
  prevSame = true;
}

// zvířata: skoky viditelných zvířat
let maxAnimalJump = 0,
  maxAnimalJumpWithin = 0,
  maxAnimalJumpCut = 0,
  animalTeleports = 0,
  animalPops = 0,
  animalTeleportsCut = 0;
for (const z of detail.zvirata) {
  if (z.d > maxAnimalJump) maxAnimalJump = z.d;
  if (z.same) {
    if (z.d > maxAnimalJumpWithin) maxAnimalJumpWithin = z.d;
    if (z.d > 1.5) {
      animalTeleports++;
      if (!z.visPrev && z.vis) animalPops++;
    }
  } else if (z.cut) {
    if (z.d > maxAnimalJumpCut) maxAnimalJumpCut = z.d;
    if (z.d > 1.5) animalTeleportsCut++;
  }
}
const metrics = {
  frames: F.length,
  cuts: cutIdx.length,
  maxSpeed,
  maxAccel,
  maxJerk,
  maxNearSpeed,
  maxNearAccel,
  maxNearJerk,
  maxSpeedJumpCut,
  maxZoomJumpCut,
  maxTargetJumpCut,
  maxCutDistance,
  maxFocusJump,
  maxFocusSpeed,
  maxFocusSpeedJumpCut,
  maxLexpJump,
  maxLslJump,
  maxLhorJump,
  maxLsigJump,
  maxLexpJumpCut,
  maxLightJumpCut,
  maxTitOpStep,
  hardTitCuts,
  maxHudbaStep,
  hardHudbaCuts,
  maxAnimalJump,
  maxAnimalJumpWithin,
  maxAnimalJumpCut,
  animalTeleports,
  animalPops,
  animalTeleportsCut,
  zapisy: detail.zapisy,
  dokonceno: detail.dokonceno,
};

// ---------- 20 běhů pilotu s úderem v záběru (stejně jako tests/director.mjs)
const pilotBehy = Promise.all(
  Array.from({ length: 20 }, (_, i) =>
    spustVedle(
      'stav=0&dni=60',
      `{${SPOLECNE}
      REZISER.spust('pilot');
      sim(70, () => {
        if (!FILM_BEZI) return false;
      });
      const st = REZISER.stav();
      window.VEN = {
        semeno: ${i + 1},
        dokonceno: st.dokonceno && !st.bezi,
        lovVypadVZaberu: st.lovVypadVZaberu,
      };
    }`,
      { semeno: i + 1 },
    ),
  ),
);
const piloti = await pilotBehy;
const dok = piloti.filter((p) => p.dokonceno).length;
const vypad = piloti.filter((p) => p.lovVypadVZaberu).length;

let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const n = (v, d = 3) => (typeof v === 'number' ? v.toFixed(d) : String(v));

console.log(
  `METRIKY pilot 60 Hz (${metrics.frames} snímků, ${metrics.cuts} střihů):\n` +
    `  kamera: max rychlost ${n(maxSpeed, 2)} u/s, zrychlení ${n(maxAccel, 2)} u/s², trhnutí ${n(maxJerk, 1)} u/s³\n` +
    `          u střihů (±0,6 s): skok rychlosti ${n(maxSpeedJumpCut, 2)} u/s (zoom ${n(maxZoomJumpCut, 2)}, cíl ${n(maxTargetJumpCut, 2)}), max rychlost ${n(maxNearSpeed, 2)}, zrychlení ${n(maxNearAccel, 2)}, trhnutí ${n(maxNearJerk, 1)}\n` +
    `          skok polohy na střihu ${n(maxCutDistance, 2)} u (střih mění pohled)\n` +
    `  ostření: max skok ${n(maxFocusJump, 3)} u/snímek, max rychlost ${n(maxFocusSpeed, 2)} u/s, skok rychlosti na střihu ${n(maxFocusSpeedJumpCut, 2)} u/s\n` +
    `  světlo: max skok expozice ${n(maxLexpJump, 4)}, světla ${n(maxLslJump, 3)}, horizontu ${n(maxLhorJump, 3)}, signálu ${n(maxLsigJump, 3)}; na střihu exp ${n(maxLexpJumpCut, 4)}, světlo ${n(maxLightJumpCut, 3)}\n` +
    `  titulky: tvrdých střihů ${hardTitCuts}, max krok opacity ${n(maxTitOpStep, 3)}\n` +
    `  hudba: tvrdých skoků ${hardHudbaCuts}, max krok hlasitosti ${n(maxHudbaStep, 3)}\n` +
    `  zvířata v záběru: max skok ${n(maxAnimalJump, 2)} u (uvnitř záběru ${n(maxAnimalJumpWithin, 2)}, přes střih ${n(maxAnimalJumpCut, 2)}), teleportů uvnitř ${animalTeleports}, vyskoků ${animalPops}, přes střih ${animalTeleportsCut}\n` +
    `  uložený postup: zápisů ${metrics.zapisy}, dokončeno ${metrics.dokonceno}`,
);

over('pilot doběhne do konce', metrics.dokonceno === true);
over('20 běhů pilotu doběhne do konce', dok === 20, `${dok}/20`);
over('úder murény je v záběru 20 z 20', vypad === 20, `${vypad}/20`);
over('film nesahá do uloženého postupu', metrics.zapisy === 0, `zápisů=${metrics.zapisy}`);
over(
  'kamera má měkký rozjezd a dojezd (žádný skok rychlosti na střihu)',
  maxSpeedJumpCut < 0.5 && maxZoomJumpCut < 0.5 && maxTargetJumpCut < 0.5 && maxNearSpeed < 4 && maxNearAccel < 12 && maxNearJerk < 120,
  `skok=${n(maxSpeedJumpCut, 2)}, zoom=${n(maxZoomJumpCut, 2)}, cíl=${n(maxTargetJumpCut, 2)}, u střihu=${n(maxNearSpeed, 2)}, zrychlení=${n(maxNearAccel, 2)}, jerk=${n(maxNearJerk, 1)}`,
);
over(
  'pohyb kamery nemá trhnutí (zrychlení a jerk v rozumných mezích)',
  maxAccel < 12 && maxJerk < 100,
  `max zrychlení ${n(maxAccel, 2)}, max jerk ${n(maxJerk, 1)}`,
);
over(
  'ostření je plynulé i přes střih',
  maxFocusJump < 1.0 && maxFocusSpeedJumpCut < 8,
  `skok=${n(maxFocusJump, 3)}, skok rychlosti=${n(maxFocusSpeedJumpCut, 2)}`,
);
over(
  'světlo a expozice plynule pokračují přes střih',
  maxLexpJump < 0.03 && maxLslJump < 0.5 && maxLhorJump < 0.3 && maxLsigJump < 0.3,
  `exp=${n(maxLexpJump, 4)}, světlo=${n(maxLslJump, 3)}, horizont=${n(maxLhorJump, 3)}, signál=${n(maxLsigJump, 3)}`,
);
over(
  'titulky se prolínají, neřežou natvrdo',
  hardTitCuts === 0 && maxTitOpStep < 0.08,
  `tvrdé=${hardTitCuts}, krok=${n(maxTitOpStep, 3)}`,
);
over(
  'hudba se prolíná, neřeže natvrdo',
  hardHudbaCuts === 0 && maxHudbaStep < 0.08,
  `tvrdé=${hardHudbaCuts}, krok=${n(maxHudbaStep, 3)}`,
);
over(
  'žádné teleportování ani vyskakování zvířat v záběru',
  animalTeleports === 0 && animalPops === 0 && maxAnimalJumpWithin < 1.5 && maxAnimalJumpCut < 1.5,
  `uvnitř=${animalTeleports}, vyskoků=${animalPops}, max uvnitř ${n(maxAnimalJumpWithin, 2)}, přes střih ${n(maxAnimalJumpCut, 2)}`,
);
const cutFrames = F.filter((f, i) => i === 0 || isCut.has(i));
over(
  'po střihu nezůstane nedokreslený obraz',
  cutFrames.every((f) => f.obraz === true),
  `na střihu připraveno ${cutFrames.filter((f) => f.obraz === true).length}/${cutFrames.length}`,
);
const bezPozadi = F.filter((f) => !f.mrizka);
over(
  'pozadí útesu je hotové v každém snímku, i když kamera jede',
  bezPozadi.length === 0,
  bezPozadi.length ? `${bezPozadi.length} snímků bez pozadí, první ${bezPozadi[0].zb}+${n(bezPozadi[0].zt, 2)}` : '',
);
const U = detail.uchop,
  mimoTlamu = U.filter((u) => u.s < 0.8 || u.s > 5 || u.x > 0.4 || u.y > u.nad || u.y < u.pod || u.smer < 0.6);
over(
  'muréna drží kořist mezi čelistmi, hlavou do hrdla',
  U.length > 20 && mimoTlamu.length === 0,
  `${U.length - mimoTlamu.length}/${U.length} snímků`,
);

process.exit(chyb ? 1 : 0);
