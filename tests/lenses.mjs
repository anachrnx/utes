// Logic tests of the lenses (#59 step 1: Who eats whom) right over the built reef in Node without a browser.
import assert from 'assert/strict';
import { launchReef } from './live-reef.mjs';

const z = (t, ok, msg) => {
  if (!ok) throw Error(`FAIL: ${t}${msg ? ' — ' + msg : ''}`);
  console.log(`ok: ${t}`);
};

// 1) Without #relations and without #research-panel everything stays off and unchanged
{
  const r = await launchReef(
    'state=0&days=60',
    `
    window.OUT_DIR = {
      state: lensState(),
      maSvg: !!lensSvg,
      maUi: !!lensUi,
      maPrep: !!lensSwitch,
      maCss: !!lensCss,
      maxCar: LENS_MAX_LINES,
      order: [...LENS_ORDER],
      styles: Object.fromEntries(LENS_ORDER.map(k => [k, { samplerFor: LENS_STYLES[k].samplerFor, mark: LENS_STYLES[k].mark, color: LENS_STYLES[k].color }])),
      csKeys: Object.keys(LENS_TEXTS.cs).sort(),
      enKeys: Object.keys(LENS_TEXTS.en).sort(),
      registry: LENS_REGISTRY.map(c => ({ id: c.id, available: c.available })),
      look: Object.fromEntries(Object.entries(LENS_LOOK).map(([k, v]) => [k, { power: v.power, colors: [...v.colors] }])),
      hasLens: typeof pLens != 'undefined' && pLens && !!pLens.p,
      preheated: typeof pLens != 'undefined' && AHEAD.includes(pLens),
      drawsOff: lensDraw(),
    };
    `,
  );
  z('with the lens off the state is none', r.state === 'none');
  z('with the lens off no DOM or CSS is created', !r.maSvg && !r.maUi && !r.maPrep && !r.maCss);
  z('with the lens off nothing is drawn', r.drawsOff === false);
  z('at most a handful of lines at once (<= 5)', r.maxCar >= 3 && r.maxCar <= 5, String(r.maxCar));
  z('every kind of relation has its own dash pattern', new Set(r.order.map((k) => r.styles[k].samplerFor)).size === r.order.length);
  z('every kind of relation has its own end mark', new Set(r.order.map((k) => r.styles[k].mark)).size === r.order.length);
  z('texts cs and en have the same keys', JSON.stringify(r.csKeys) === JSON.stringify(r.enKeys));
  z('the registry has the lenses health and algae that can be turned on', r.registry.some((c) => c.id === 'health' && c.available) && r.registry.some((c) => c.id === 'algae' && c.available));
  z('the colour lenses have a ramp and a strength in LENSES_LOOK', Object.values(r.look).every((v) => v.power > 0 && v.power <= 1 && v.colors.length >= 3 && v.colors.every((b) => /^#[0-9a-f]{6}$/i.test(b))));
  z('the overlay program pLens exists and is in PRECOMPILE', r.hasLens && r.preheated);
}

// 2) #relations turns on a lens, does not move the camera, switching and registering future lenses work
{
  const r = await launchReef(
    'state=0&days=60&relations=1',
    `{
    camera();
    const k0 = [whereTo.x, whereTo.y, whereTo.cx, whereTo.cy];
    const p1 = lensState();
    const t0 = performance.now();
    lensSet('none');
    const p2 = lensState();
    lensSet('relations');
    const dt = performance.now() - t0;
    const p3 = lensState();

    // the colour lenses also switch without moving the camera and without redrawing the reef
    const pictures0 = PICTURES.map(m => [m.key, m.issued, m.hot]);
    const tZ = performance.now();
    lensSet('health');
    const pZ = lensState();
    const kZ = [whereTo.x, whereTo.y, whereTo.cx, whereTo.cy];
    lensSet('algae');
    const pR = lensState();
    const kR = [whereTo.x, whereTo.y, whereTo.cx, whereTo.cy];
    const dtColor = performance.now() - tZ;
    const pictures1 = PICTURES.map(m => [m.key, m.issued, m.hot]);
    lensSet('none');
    const k1 = [whereTo.x, whereTo.y, whereTo.cx, whereTo.cy];

    // check that an unavailable lens is not registered falsely
    lensRegister({ id: 'testRoom', title: 'none', available: false });
    const blocked = lensSet('testRoom');

    // registering a future lens takes one call
    let store = 0, lungeOut = 0;
    lensRegister({ id: 'testRoom', title: 'health', available: true, turnOn: () => store++, turnOff: () => lungeOut++ });
    const worked = lensSet('testRoom');
    lensSet('none');

    // check of the projection against onSurface
    const point = [-10, -4, 12];
    const pt = [0, 0];
    const okProj = lensProject(point, pt);
    const back = onSurface(pt[0], pt[1], point[2]);
    const projError = Math.hypot(back[0] - point[0], back[1] - point[1], back[2] - point[2]);

    // nothing is projected from behind the camera
    const behindCamera = lensProject([0, 0, EYE[2] + 10], pt);

    window.OUT_DIR = { p1, p2, p3, pZ, pR, dt, dtColor, k0, k1, kZ, kR, withoutRedraw: JSON.stringify(pictures0) === JSON.stringify(pictures1), blocked, worked, store, lungeOut, okProj, projError, behindCamera };
    }`,
  );
  z('#relations turns on the relations lens by itself', r.p1 === 'relations' && r.p2 === 'none' && r.p3 === 'relations');
  z('switching takes much less than 500 ms', r.dt < 50, r.dt.toFixed(2) + ' ms');
  z('the colour lenses switch without redrawing the reef and under 500 ms', r.pZ === 'health' && r.pR === 'algae' && r.withoutRedraw && r.dtColor < 500, r.dtColor.toFixed(2) + ' ms');
  z('switching a lens does not move the camera', JSON.stringify(r.k0) === JSON.stringify(r.k1) && JSON.stringify(r.k0) === JSON.stringify(r.kZ) && JSON.stringify(r.k0) === JSON.stringify(r.kR));
  z('an unavailable lens cannot be turned on', r.blocked === false);
  z('a future lens can be registered and turned on', r.worked === true && r.store === 1 && r.lungeOut === 1);
  z('the projection of the lenses matches onSurface', r.okProj && r.projError < 1e-3, String(r.projError));
  z('a point behind the camera returns false', r.behindCamera === false);
}

// 3) Collecting real live relations (HUNT, CALM, CHASE, needsOf(F)), nothing made up
{
  const r = await launchReef(
    'state=0&days=60&relations=1',
    `{
    camera();
    const out = Array.from({ length: 24 }, lensNewItem);
    const gather = () => {
      const n = lensRelationsCollect(out, 24);
      return out.slice(0, n).map(x => ({ type: x.type, source: x.source, from: x.from, at: x.at, pr: x.pr, active: x.active }));
    };

    // a) calm: no made-up lines
    HUNT = null; CALM = null; CHASE = null;
    for (const F of FISH) { F.needState.fear = 0; F.needState.wants = ''; needState(F, F.needState); }
    for (const h of SCHOOLS) for (const F of h.F) { F.needState.fear = 0; F.needState.wants = ''; needState(F, F.needState); }
    const emptyCount = gather().length;

    // b) a real HUNT
    const predator = FISH.find(F => F.predatory && !F.outside);
    const prey = SCHOOLS[0].F[0];
    predator.outside = false; prey.outside = false; prey.eaten = false;
    HUNT = { D: predator, K: prey, j: predator.n, phase: 'strike', t: 0 };
    const sHunt = gather();
    const hasHunt = sHunt.some(x => x.type === 'hunt' && x.source === 'HUNT' && x.from === predator && x.at === prey && x.active);

    // b2) a failed hunt (missed) or eaten prey makes no line
    HUNT.phase = 'outside';
    const afterOutside = gather().some(x => x.type === 'hunt');
    HUNT.phase = 'swallows';
    prey.eaten = true;
    const afterEating = gather().some(x => x.type === 'hunt');
    prey.eaten = false;
    HUNT.phase = 'strike';

    // c) real cleaning (CALM)
    const cleaner = CLEANER();
    const client = FISH.find(F => !F.predatory && !F.cleaned && !F.atHome && !F.outside);
    client.client = true;
    CALM = { F: client, t: 0, to: 12, arrived: true, yaw: 0 };
    const sCalm = gather();
    const hasCalm = sCalm.some(x => x.type === 'cleaning' && x.source === 'CALM' && x.from === cleaner && x.at === client && x.active);

    // d) a real quarrel over algae (CHASE)
    const tangA = FISH.find(F => F.n === 'yellowTang' && !F.outside);
    const tangG = FISH.find(F => F !== tangA && !F.predatory && !F.cleaned && !F.atHome && F !== client && !F.outside);
    tangA.chase = 'hunting'; tangG.chase = 'flee';
    CHASE = { A: tangA, G: tangG, t: 2 };
    const sHon = gather();
    const maHon = sHon.some(x => x.type === 'spores' && x.from === tangA && x.at === tangG);

    // e) the need fear for a fish from a school: the whole school frightened -> at most ONE line for the school
    const h = SCHOOLS[0];
    for (const F of h.F) {
      F.outside = false; F.gone = false; F.eaten = false;
      F.p = [predator.p[0] + 10, predator.p[1], predator.p[2]];
      F.needState.fear = 0.9; F.needState.wants = 'fear'; F.needState.scared = T + 5;
      needState(F, F.needState);
    }
    const sSchool = gather();
    const schoolSheltered = sSchool.filter(x => x.type === 'shelter' && h.F.includes(x.from)).length;
    const orderOk = sSchool.every((x, i) => i === 0 || sSchool[i - 1].pr >= x.pr);

    // without a predator around no false threat is made up
    HUNT = null; CALM = null; CHASE = null;
    for (const F of FISH) if (F.predatory) F.outside = true;
    if (MORAY) MORAY.isHidden = true;
    const withoutThreat = gather().filter(x => x.type === 'shelter').length;

    // duplicate pairs: when HUNT aims at K, the opposite line K -> D must not appear
    for (const F of FISH) if (F.predatory) F.outside = false;
    HUNT = { D: predator, K: prey, j: predator.n, phase: 'strike', t: 0 };
    prey.needState.fear = 0.95; prey.needState.wants = 'fear'; prey.needState.scared = T + 5;
    needState(prey, prey.needState);
    const sDup = gather();
    const pairsDK = sDup.filter(x => (x.from === predator && x.at === prey) || (x.from === prey && x.at === predator)).length;

    window.OUT_DIR = { empty: emptyCount, hasHunt, afterOutside, afterEating, hasCalm, maHon, schoolSheltered, orderOk, withoutThreat, pairsDK, allCount: sSchool.length, firstType: sSchool[0] && sSchool[0].type };
    }`,
  );
  z('in calm without relations there is no line', r.empty === 0, String(r.empty));
  z('an active HUNT makes a hunt line', r.hasHunt);
  z('a HUNT in the missed phase makes no line', r.afterOutside === false);
  z('eaten prey makes no line', r.afterEating === false);
  z('an active CALM makes a cleaning line', r.hasCalm);
  z('an active CHASE makes a quarrel line', r.maHon);
  z('a whole frightened school gets at most 1 line', r.schoolSheltered === 1, String(r.schoolSheltered));
  z('the lines are sorted by importance (HUNT first)', r.orderOk && r.firstType === 'hunt');
  z('without a predator within reach there is no false shelter line', r.withoutThreat === 0, String(r.withoutThreat));
  z('a pair (predator, prey) has no duplicate line', r.pairsDK === 1, String(r.pairsDK));
}

// 4) Pure functions of coral health and algae cover + real data in the uniforms of the overlay
{
  const r = await launchReef(
    'state=0&days=60',
    `{
    const c = { i: 5, kind: 'branch', p: [0, -20, 0], u: [0, 1, 0], b: 0.5, v: 1 };
    const base = () => ({ k: 0.9, a: 0.85, bleach: 0, hl: 0, oc: [], sn: [], st: [], scar: [], r: Array(12).fill(0.32), sp: [] });

    // healthy reef
    const eHealthy = base();
    const healthy = lensCoralHealth(c, eHealthy);

    // bleached coral (warmth) and a weakened state
    const eBleached = base();
    eBleached.k = 0.65; eBleached.bleach = 0.8;
    const bleached = lensCoralHealth({ ...c, b: 0.8 }, eBleached);

    // overgrown algae
    const eAlgae = base();
    eAlgae.k = 0.25; eAlgae.r = Array(12).fill(0.92);
    const overgrownHealth = lensCoralHealth(c, eAlgae);
    const overgrownAlgae = lensAlgaePlaces(-10.5, eAlgae);

    // after a storm: turbidity, silt on a coral, a fresh scar after breaking
    const eStorm = base();
    eStorm.k = 0.42; eStorm.hl = 0.85; eStorm.scar = [[5, 0, 0, 0, 0, 1, 0, 1, 1, 0.8]];
    const afterStorm = lensCoralHealth(c, eStorm);
    // cleaning off the silt returns the health by the real ECO.oc
    const eCleaned = base();
    eCleaned.k = 0.42; eCleaned.hl = 0.85; eCleaned.oc = []; eCleaned.oc[5] = 1; eCleaned.scar = eStorm.scar;
    const afterCleaning = lensCoralHealth(c, eCleaned);

    // algae by height: the middle of a zone returns exactly the ECO.r value of that zone
    const eBand = base();
    eBand.r = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65];
    const algaeHeight = [0, 3, 11].map(i => lensAlgaePlaces(56 - 19 * (i + 0.5), eBand));
    // a grazed spot (ECO.sp) takes algae away only within its reach
    const eSpas = base();
    eSpas.sp = [[0, -10.5, 0, 4]];
    const algaeFront = lensAlgaePlaces(-10.5, eSpas, [0, -10.5, 0]);
    const algaeBeside = lensAlgaePlaces(-10.5, eSpas, [20, -10.5, 0]);

    // overlay fields: real values of the corals in the shot and the conversion of the world into the grid of their shape
    camera();
    lensFillArray('health');
    let allV010 = true, coralCount = 0;
    for (const { c, P, M, s, r } of COLLIDERS) {
      if (!lensInShot(s, r)) continue;
      const o = coralCount++ * 24, q = lensCoralArray;
      if (Math.abs(q[o + 16] - lensCoralHealth(c, ECO)) > 1e-5) allV010 = false;
      const u = P.a.map((v, i) => v + [3, 5, 7][i] * P.h), // grid node 3, 5, 7 to the world and back
        w = [0, 1, 2].map((j) => M[j] * u[0] + M[4 + j] * u[1] + M[8 + j] * u[2] + M[12 + j]);
      for (let j = 0; j < 3; j++)
        if (Math.abs(q[o + j * 4] * w[0] + q[o + j * 4 + 1] * w[1] + q[o + j * 4 + 2] * w[2] + q[o + j * 4 + 3] - [3, 5, 7][j]) > 0.05) allV010 = false;
    }
    if (coralCount != lensHowMany || coralCount >= COLLIDERS.length) allV010 = false;
    // density of algae from tufts: thick in some places, bare rock in others
    const hus = [...lensDensity()], dense = hus.filter((v) => v > 0.7).length, sparse = hus.filter((v) => v > 0.05 && v < 0.3).length;
    // only a fish that really nibbles algae on the rock gets a ring
    const band = FISH.find((F) => !NO_ALGAE.has(F.n) && lensVisible(F));
    band.grazing = false;
    const notGrazing = lensNibbles(band);
    band.grazing = true; band.retargetT = 0.5;
    const nibbles = lensNibbles(band);
    lensFillArray('algae');
    const algaeFieldMatches = ECO.r.every((x, i) => Math.abs(lensAlgaeArray[i] - x) < 1e-5);

    window.OUT_DIR = { healthy, bleached, overgrownHealth, overgrownAlgae, afterStorm, afterCleaning, algaeHeight, algaeFront, algaeBeside, allV010, coralCount, algaeFieldMatches, dense, sparse, notGrazing, nibbles };
    }`,
  );
  z('a healthy coral has health near 1', r.healthy > 0.8 && r.healthy <= 1, String(r.healthy));
  z('a bleached coral has a much lower health', r.bleached < r.healthy - 0.2 && r.bleached < 0.6, String(r.bleached));
  z('overgrown algae show a high cover and a weak coral', r.overgrownAlgae > 0.8 && r.overgrownHealth < r.healthy * 0.6, `${r.overgrownAlgae} / ${r.overgrownHealth}`);
  z('after a storm the health drops and returns after the silt is cleaned off', r.afterStorm < r.healthy * 0.45 && r.afterCleaning > r.afterStorm, `${r.afterStorm} -> ${r.afterCleaning}`);
  z('algae by height match the zones ECO.r', Math.abs(r.algaeHeight[0] - 0.1) < 1e-3 && Math.abs(r.algaeHeight[1] - 0.25) < 1e-3 && Math.abs(r.algaeHeight[2] - 0.65) < 1e-3, JSON.stringify(r.algaeHeight));
  z('a grazed spot lowers algae only in place', r.algaeFront < r.algaeBeside * 0.2 && Math.abs(r.algaeBeside - 0.32) < 1e-3, `${r.algaeFront} / ${r.algaeBeside}`);
  z('the overlay fields carry the real values of the corals in the shot', r.allV010 && r.coralCount > 2 && r.algaeFieldMatches, `${r.coralCount} corals`);
  z('algae have both thick and bare places on the rock', r.dense > 50 && r.sparse > 50, `${r.dense} / ${r.sparse}`);
  z('only a fish that nibbles algae gets a ring', r.nibbles && !r.notGrazing);
}

console.log('all lens tests passed');
