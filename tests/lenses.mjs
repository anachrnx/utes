// Logické testy čoček (#59 krok 1: Kdo koho) přímo nad sestaveným útesem v Node bez prohlížeče.
import assert from 'assert/strict';
import { spustUtes } from './live-reef.mjs';

const z = (t, ok, msg) => {
  if (!ok) throw Error(`FAIL: ${t}${msg ? ' — ' + msg : ''}`);
  console.log(`ok: ${t}`);
};

// 1) Bez #vztahy a bez #vyzkum-panel zůstává vše vypnuté a beze změny
{
  const r = await spustUtes(
    'stav=0&dni=60',
    `
    window.VEN = {
      stav: cockyStav(),
      maSvg: !!cockySvg,
      maUi: !!cockyUi,
      maPrep: !!cockyPrep,
      maCss: !!cockyCss,
      maxCar: COCKY_MAX_CAR,
      poradi: [...COCKY_PORADI],
      styly: Object.fromEntries(COCKY_PORADI.map(k => [k, { vzor: COCKY_STYLY[k].vzor, znak: COCKY_STYLY[k].znak, barva: COCKY_STYLY[k].barva }])),
      csKlice: Object.keys(COCKY_TEXTY.cs).sort(),
      enKlice: Object.keys(COCKY_TEXTY.en).sort(),
      registr: COCKY_REGISTR.map(c => ({ id: c.id, dostupna: c.dostupna })),
      vzhled: Object.fromEntries(Object.entries(COCKY_VZHLED).map(([k, v]) => [k, { sila: v.sila, barvy: [...v.barvy] }])),
      maCocku: typeof pCocka != 'undefined' && pCocka && !!pCocka.p,
      predehrate: typeof pCocka != 'undefined' && PREDEM.includes(pCocka),
      kresliVypnuto: cockyKresli(),
    };
    `,
  );
  z('s vypnutou čočkou je stav zadna', r.stav === 'zadna');
  z('s vypnutou čočkou nevzniká žádný DOM ani CSS', !r.maSvg && !r.maUi && !r.maPrep && !r.maCss);
  z('s vypnutou čočkou se nic nekreslí', r.kresliVypnuto === false);
  z('nejvýš hrstka čar najednou (<= 5)', r.maxCar >= 3 && r.maxCar <= 5, String(r.maxCar));
  z('každý typ vztahu má jedinečné čárkování', new Set(r.poradi.map((k) => r.styly[k].vzor)).size === r.poradi.length);
  z('každý typ vztahu má jedinečnou koncovou značku', new Set(r.poradi.map((k) => r.styly[k].znak)).size === r.poradi.length);
  z('texty cs a en mají stejné klíče', JSON.stringify(r.csKlice) === JSON.stringify(r.enKlice));
  z('registr má zapnutelné čočky zdravi a rasy', r.registr.some((c) => c.id === 'zdravi' && c.dostupna) && r.registr.some((c) => c.id === 'rasy' && c.dostupna));
  z('barevné čočky mají rampu a sílu v COCKY_VZHLED', Object.values(r.vzhled).every((v) => v.sila > 0 && v.sila <= 1 && v.barvy.length >= 3 && v.barvy.every((b) => /^#[0-9a-f]{6}$/i.test(b))));
  z('překryvný program pCocka existuje a je předem v PREDEM', r.maCocku && r.predehrate);
}

// 2) #vztahy zapne čočku, nepřesune kameru, přepínání a registrace budoucích čoček fungují
{
  const r = await spustUtes(
    'stav=0&dni=60&vztahy=1',
    `{
    kamera();
    const k0 = [kam.x, kam.y, kam.cx, kam.cy];
    const p1 = cockyStav();
    const t0 = performance.now();
    cockyNastav('zadna');
    const p2 = cockyStav();
    cockyNastav('vztahy');
    const dt = performance.now() - t0;
    const p3 = cockyStav();

    // barevné čočky se také přepnou bez pohybu kamery a bez překreslení útesu
    const obrazy0 = OBRAZY.map(m => [m.klic, m.vyd, m.hot]);
    const tZ = performance.now();
    cockyNastav('zdravi');
    const pZ = cockyStav();
    const kZ = [kam.x, kam.y, kam.cx, kam.cy];
    cockyNastav('rasy');
    const pR = cockyStav();
    const kR = [kam.x, kam.y, kam.cx, kam.cy];
    const dtBarva = performance.now() - tZ;
    const obrazy1 = OBRAZY.map(m => [m.klic, m.vyd, m.hot]);
    cockyNastav('zadna');
    const k1 = [kam.x, kam.y, kam.cx, kam.cy];

    // ověření nepřítomnosti falešné registrace nedostupné čočky
    cockyRegistruj({ id: 'zkusebna', nazev: 'zadna', dostupna: false });
    const neslo = cockyNastav('zkusebna');

    // registrace budoucí čočky funguje na jedno volání
    let zap = 0, vyp = 0;
    cockyRegistruj({ id: 'zkusebna', nazev: 'zdravi', dostupna: true, zapni: () => zap++, vypni: () => vyp++ });
    const slo = cockyNastav('zkusebna');
    cockyNastav('zadna');

    // ověření projekce vůči naPlose
    const bod = [-10, -4, 12];
    const pt = [0, 0];
    const okProj = cockyPromitni(bod, pt);
    const zpet = naPlose(pt[0], pt[1], bod[2]);
    const chybaProj = Math.hypot(zpet[0] - bod[0], zpet[1] - bod[1], zpet[2] - bod[2]);

    // za kamerou se nepromítá
    const zaKamerou = cockyPromitni([0, 0, OKO[2] + 10], pt);

    window.VEN = { p1, p2, p3, pZ, pR, dt, dtBarva, k0, k1, kZ, kR, bezPrekresleni: JSON.stringify(obrazy0) === JSON.stringify(obrazy1), neslo, slo, zap, vyp, okProj, chybaProj, zaKamerou };
    }`,
  );
  z('#vztahy automaticky zapne čočku vztahy', r.p1 === 'vztahy' && r.p2 === 'zadna' && r.p3 === 'vztahy');
  z('přepnutí trvá výrazně méně než 500 ms', r.dt < 50, r.dt.toFixed(2) + ' ms');
  z('barevné čočky se přepnou bez překreslení útesu a pod 500 ms', r.pZ === 'zdravi' && r.pR === 'rasy' && r.bezPrekresleni && r.dtBarva < 500, r.dtBarva.toFixed(2) + ' ms');
  z('přepnutí čočky nehýbe kamerou', JSON.stringify(r.k0) === JSON.stringify(r.k1) && JSON.stringify(r.k0) === JSON.stringify(r.kZ) && JSON.stringify(r.k0) === JSON.stringify(r.kR));
  z('nedostupnou čočku nejde zapnout', r.neslo === false);
  z('budoucí čočku lze zaregistrovat a zapnout', r.slo === true && r.zap === 1 && r.vyp === 1);
  z('projekce cockyPromitni odpovídá naPlose', r.okProj && r.chybaProj < 1e-3, String(r.chybaProj));
  z('bod za kamerou vrací false', r.zaKamerou === false);
}

// 3) Sběr skutečných živých vztahů (LOV, KLI, HON, potreby(F)) — bez vymýšlení
{
  const r = await spustUtes(
    'stav=0&dni=60&vztahy=1',
    `{
    kamera();
    const out = Array.from({ length: 24 }, cockyNovaPolozka);
    const sber = () => {
      const n = cockyVztahySber(out, 24);
      return out.slice(0, n).map(x => ({ typ: x.typ, zdroj: x.zdroj, od: x.od, kam: x.kam, pr: x.pr, aktivni: x.aktivni }));
    };

    // a) klid: žádné vymyšlené čáry
    LOV = null; KLI = null; HON = null;
    for (const F of RYBY) { F.po.strach = 0; F.po.chce = ''; potStav(F, F.po); }
    for (const h of HEJNA) for (const F of h.F) { F.po.strach = 0; F.po.chce = ''; potStav(F, F.po); }
    const pocetPrazdne = sber().length;

    // b) skutečný LOV
    const dravec = RYBY.find(F => F.drav && !F.mimo);
    const korist = HEJNA[0].F[0];
    dravec.mimo = false; korist.mimo = false; korist.snedena = false;
    LOV = { D: dravec, K: korist, j: dravec.n, faze: 'vypad', t: 0 };
    const sLov = sber();
    const maLov = sLov.some(x => x.typ === 'lov' && x.zdroj === 'LOV' && x.od === dravec && x.kam === korist && x.aktivni);

    // b2) neúspěšný lov (mimo) nebo snědená kořist čáru netvoří
    LOV.faze = 'mimo';
    const poMimo = sber().some(x => x.typ === 'lov');
    LOV.faze = 'polyka';
    korist.snedena = true;
    const poSnedeni = sber().some(x => x.typ === 'lov');
    korist.snedena = false;
    LOV.faze = 'vypad';

    // c) skutečné čištění (KLI)
    const cistic = CIST();
    const klient = RYBY.find(F => !F.drav && !F.cist && !F.doma && !F.mimo);
    klient.klient = true;
    KLI = { F: klient, t: 0, do: 12, tam: true, yaw: 0 };
    const sKli = sber();
    const maKli = sKli.some(x => x.typ === 'cisteni' && x.zdroj === 'KLI' && x.od === cistic && x.kam === klient && x.aktivni);

    // d) skutečný spor o řasy (HON)
    const tangA = RYBY.find(F => F.n === 'zluty' && !F.mimo);
    const tangG = RYBY.find(F => F !== tangA && !F.drav && !F.cist && !F.doma && F !== klient && !F.mimo);
    tangA.hon = 'lovi'; tangG.hon = 'prcha';
    HON = { A: tangA, G: tangG, t: 2 };
    const sHon = sber();
    const maHon = sHon.some(x => x.typ === 'spory' && x.od === tangA && x.kam === tangG);

    // e) potřeba strach u ryby z hejna: celé hejno vyděšené -> nejvýš JEDNA čára pro hejno
    const h = HEJNA[0];
    for (const F of h.F) {
      F.mimo = false; F.pryc = false; F.snedena = false;
      F.p = [dravec.p[0] + 10, dravec.p[1], dravec.p[2]];
      F.po.strach = 0.9; F.po.chce = 'strach'; F.po.lek = T + 5;
      potStav(F, F.po);
    }
    const sHej = sber();
    const hejUkryt = sHej.filter(x => x.typ === 'ukryt' && h.F.includes(x.od)).length;
    const poradiOk = sHej.every((x, i) => i === 0 || sHej[i - 1].pr >= x.pr);

    // bez dravce v okolí se falešná hrozba nevymyslí
    LOV = null; KLI = null; HON = null;
    for (const F of RYBY) if (F.drav) F.mimo = true;
    if (MUR) MUR.skryta = true;
    const bezHrozby = sber().filter(x => x.typ === 'ukryt').length;

    // duplicity párů: když LOV cílí na K, nesmí vzniknout opačná čára K -> D
    for (const F of RYBY) if (F.drav) F.mimo = false;
    LOV = { D: dravec, K: korist, j: dravec.n, faze: 'vypad', t: 0 };
    korist.po.strach = 0.95; korist.po.chce = 'strach'; korist.po.lek = T + 5;
    potStav(korist, korist.po);
    const sDup = sber();
    const paryDK = sDup.filter(x => (x.od === dravec && x.kam === korist) || (x.od === korist && x.kam === dravec)).length;

    window.VEN = { prazdne: pocetPrazdne, maLov, poMimo, poSnedeni, maKli, maHon, hejUkryt, poradiOk, bezHrozby, paryDK, pocetVse: sHej.length, prvniTyp: sHej[0] && sHej[0].typ };
    }`,
  );
  z('v klidu bez vztahů nevzniká žádná čára', r.prazdne === 0, String(r.prazdne));
  z('aktivní LOV vytvoří čáru lov', r.maLov);
  z('LOV ve fázi mimo čáru nevytvoří', r.poMimo === false);
  z('snědená kořist čáru nevytvoří', r.poSnedeni === false);
  z('aktivní KLI vytvoří čáru cisteni', r.maKli);
  z('aktivní HON vytvoří čáru spory', r.maHon);
  z('celé vystrašené hejno dostane nejvýš 1 čáru', r.hejUkryt === 1, String(r.hejUkryt));
  z('čáry jsou seřazeny podle důležitosti (LOV první)', r.poradiOk && r.prvniTyp === 'lov');
  z('bez dravce v dosahu nevznikne falešná čára ukryt', r.bezHrozby === 0, String(r.bezHrozby));
  z('pár (dravec, kořist) nemá duplicitní čáru', r.paryDK === 1, String(r.paryDK));
}

// 4) Čisté funkce zdraví korálů a pokrytí řas + skutečná data v uniformách překryvu
{
  const r = await spustUtes(
    'stav=0&dni=60',
    `{
    const c = { i: 5, jm: 'vetev', p: [0, -20, 0], u: [0, 1, 0], b: 0.5, v: 1 };
    const baze = () => ({ k: 0.9, a: 0.85, bel: 0, hl: 0, oc: [], sn: [], st: [], jz: [], r: Array(12).fill(0.32), sp: [] });

    // zdravý útes
    const eZdravy = baze();
    const zdrave = cockyZdraviKoralu(c, eZdravy);

    // vybělený korál (teplo) a oslabený stav
    const eBle = baze();
    eBle.k = 0.65; eBle.bel = 0.8;
    const bleached = cockyZdraviKoralu({ ...c, b: 0.8 }, eBle);

    // přerostlé řasy
    const eRasy = baze();
    eRasy.k = 0.25; eRasy.r = Array(12).fill(0.92);
    const overgrownZdravi = cockyZdraviKoralu(c, eRasy);
    const overgrownRasy = cockyRasyMista(-10.5, eRasy);

    // po bouřce: zákal, hlína na korálu, čerstvá jizva po ulomení
    const eBoure = baze();
    eBoure.k = 0.42; eBoure.hl = 0.85; eBoure.jz = [[5, 0, 0, 0, 0, 1, 0, 1, 1, 0.8]];
    const poBouri = cockyZdraviKoralu(c, eBoure);
    // vyčištění od hlíny (čistič) zdraví vrátí podle skutečného EKO.oc
    const eCista = baze();
    eCista.k = 0.42; eCista.hl = 0.85; eCista.oc = []; eCista.oc[5] = 1; eCista.jz = eBoure.jz;
    const poCisteni = cockyZdraviKoralu(c, eCista);

    // řasy podle výšky: prostředek pásma vrací přesně hodnotu EKO.r daného pásma
    const ePasmo = baze();
    ePasmo.r = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65];
    const rasyVyska = [0, 3, 11].map(i => cockyRasyMista(56 - 19 * (i + 0.5), ePasmo));
    // spasené místo (EKO.sp) řasy ubírá jen v jeho dosahu
    const eSpas = baze();
    eSpas.sp = [[0, -10.5, 0, 4]];
    const rasyPred = cockyRasyMista(-10.5, eSpas, [0, -10.5, 0]);
    const rasyVedle = cockyRasyMista(-10.5, eSpas, [20, -10.5, 0]);

    // překryvná pole: skutečné hodnoty korálů v záběru a převod světa do mřížky jejich tvaru
    kamera();
    cockyNaplnPole('zdravi');
    let vsechnyV010 = true, pocetKoralu = 0;
    for (const { c, P, M, s, r } of KOLI) {
      if (!cockyVZaberu(s, r)) continue;
      const o = pocetKoralu++ * 24, q = cockyKorPole;
      if (Math.abs(q[o + 16] - cockyZdraviKoralu(c, EKO)) > 1e-5) vsechnyV010 = false;
      const u = P.a.map((v, i) => v + [3, 5, 7][i] * P.h), // uzel mřížky 3, 5, 7 ve světě a zase zpátky
        w = [0, 1, 2].map((j) => M[j] * u[0] + M[4 + j] * u[1] + M[8 + j] * u[2] + M[12 + j]);
      for (let j = 0; j < 3; j++)
        if (Math.abs(q[o + j * 4] * w[0] + q[o + j * 4 + 1] * w[1] + q[o + j * 4 + 2] * w[2] + q[o + j * 4 + 3] - [3, 5, 7][j]) > 0.05) vsechnyV010 = false;
    }
    if (pocetKoralu != cockyKolik || pocetKoralu >= KOLI.length) vsechnyV010 = false;
    // hustota řas z trsů: někde husto, někde holý kámen
    const hus = [...cockyHustota()], husto = hus.filter((v) => v > 0.7).length, ridko = hus.filter((v) => v > 0.05 && v < 0.3).length;
    // kroužek dostane jen ryba, která na skále opravdu okusuje řasy
    const pas = RYBY.find((F) => !BEZ_RAS.has(F.n) && cockyViditelne(F));
    pas.pase = false;
    const nepase = cockyOkusuje(pas);
    pas.pase = true; pas.jite = 0.5;
    const okusuje = cockyOkusuje(pas);
    cockyNaplnPole('rasy');
    const rasyPoleSedi = EKO.r.every((x, i) => Math.abs(cockyRasyPole[i] - x) < 1e-5);

    window.VEN = { zdrave, bleached, overgrownZdravi, overgrownRasy, poBouri, poCisteni, rasyVyska, rasyPred, rasyVedle, vsechnyV010, pocetKoralu, rasyPoleSedi, husto, ridko, nepase, okusuje };
    }`,
  );
  z('zdravý korál má zdraví blízko 1', r.zdrave > 0.8 && r.zdrave <= 1, String(r.zdrave));
  z('vybělený korál má výrazně nižší zdraví', r.bleached < r.zdrave - 0.2 && r.bleached < 0.6, String(r.bleached));
  z('přerostlé řasy ukážou vysoké pokrytí a slabý korál', r.overgrownRasy > 0.8 && r.overgrownZdravi < r.zdrave * 0.6, `${r.overgrownRasy} / ${r.overgrownZdravi}`);
  z('po bouřce zdraví klesne a po vyčištění hlíny se vrátí', r.poBouri < r.zdrave * 0.45 && r.poCisteni > r.poBouri, `${r.poBouri} -> ${r.poCisteni}`);
  z('řasy podle výšky odpovídají pásmům EKO.r', Math.abs(r.rasyVyska[0] - 0.1) < 1e-3 && Math.abs(r.rasyVyska[1] - 0.25) < 1e-3 && Math.abs(r.rasyVyska[2] - 0.65) < 1e-3, JSON.stringify(r.rasyVyska));
  z('spasené místo sníží řasy jen v místě', r.rasyPred < r.rasyVedle * 0.2 && Math.abs(r.rasyVedle - 0.32) < 1e-3, `${r.rasyPred} / ${r.rasyVedle}`);
  z('překryvná pole nesou skutečné hodnoty korálů v záběru', r.vsechnyV010 && r.pocetKoralu > 2 && r.rasyPoleSedi, `${r.pocetKoralu} korálů`);
  z('řasy mají na skále hustá i holá místa', r.husto > 50 && r.ridko > 50, `${r.husto} / ${r.ridko}`);
  z('kroužek dostane jen ryba, která okusuje řasy', r.okusuje && !r.nepase);
}

console.log('všechny testy čoček prošly');
