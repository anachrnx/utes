// ---------- obrazy útesu ve filmu: kreslí se přímo z místa, kde filmová kamera stojí, ne z mřížky hry (scheduler.js).
// Mřížka je stavěná na pohled z 79 cm rovně proti útesu; detail zblízka by z ní byl rozmazaný a pohled ze strany nebo
// z dálky by měl kolem korálů nevykreslená místa. Během jízdy vzniká po dílech další obraz a prolne se s předchozím.
const FILM_OBRAZ = (() => {
  const film = () => FILM_BEZI,
    PROLNUTI = 0.15, // vteřin mezi dvěma obrazy v jízdě
    PREDSTIH = 0.4; // obraz se kreslí pro místo, kde kamera bude, až se dokončí a prolne
  let akt = null, // hotový obraz, který je vidět
    pred = null, // předchozí, ze kterého se prolíná
    prol = 1,
    prolD = PROLNUTI,
    dela = null, // rozdělaný obraz
    svetlo = null, // nové světlo, které čeká na svůj obraz
    minula = null, // póza v minulém snímku, pro odhad rychlosti
    rychl = null,
    minulyCas = 0;

  // nad hladinou a při celkovém pohledu je ostrý celý útes; jinak se ostří tam, kam kamera
  const ostrost = (p, o) => (p.vzdalenost > 60 || REZISER.okoPozy(p)[1] > NAD_HY - 12 ? 77 : o);
  const kopie = (p) => ({ cil: [...p.cil], azimut: p.azimut, vyska: p.vyska, vzdalenost: p.vzdalenost });
  const slozky = (p) => [...p.cil, p.azimut, p.vyska, p.vzdalenost];
  // je rozdíl dvou póz na obraze vidět? Rozhoduje posun oka vzhledem ke vzdálenosti, směr pohledu a přiblížení
  const jina = (a, b) => {
    const o = REZISER.okoPozy(a.poza),
      q = REZISER.okoPozy(b.poza),
      d = Math.min(a.poza.vzdalenost, b.poza.vzdalenost);
    return (
      vzdal(o, q) > 0.008 * d ||
      Math.abs(a.poza.azimut - b.poza.azimut) > 0.012 ||
      Math.abs(a.poza.vyska - b.poza.vyska) > 0.012 ||
      Math.abs(a.ostre / b.ostre - 1) > 0.12
    );
  };
  const ted = () => {
    const p = REZISER.poza();
    return p && { poza: kopie(p), ostre: ostrost(p, REZISER.ostreni()) };
  };
  const zacni = (misto) => {
    const m = OBRAZY.find((o) => o !== akt && o !== pred);
    if (!m || !misto) return null;
    m.hot = false;
    m.klic = -1; // obraz nepatří do mřížky hry
    const s = svetlo;
    return { l: s ? s.l : SVL, jz: s ? s.jz : JIZVY, svetlo: s, misto, m, K: DILY(2), k: 0, pohled: null, st: false };
  };
  // jeden díl; true = obraz je hotový. Když grafika díl vynechala (shader se ještě překládá), začne se znovu
  const kus = (p) => {
    const v0 = gl.vynechane || 0;
    sPohledem(p, () => p.K[p.k](p));
    if ((gl.vynechane || 0) != v0) {
      p.k = 0;
      p.m.hot = false;
      return false;
    }
    return ++p.k >= p.K.length;
  };
  const hotovo = (p, strih) => {
    pred = strih ? null : akt;
    akt = p.m;
    akt.misto = p.misto;
    prol = pred ? 0 : 1;
    prolD = p.svetlo ? p.svetlo.dur : PROLNUTI;
    if (!p.svetlo) return;
    SVL = p.l;
    JIZVY = p.jz;
    if (svetlo === p.svetlo) svetlo = null;
  };
  const nanovo = () => {
    prace = PROL = chci = null;
    akt = pred = dela = svetlo = minula = rychl = null;
    prol = 1;
    for (const m of OBRAZY) m.hot = false;
    SVL = { ...Ld, S: [...Ld.S] };
    JIZVY = EKV.jz;
  };
  // Dokreslí najednou obraz pro současné místo kamery. false = grafika ještě nemá všechno připravené
  const dokresli = (strih) => {
    const v0 = gl.vynechane || 0;
    dela = null;
    const p = zacni(ted());
    if (!p) return false;
    for (let i = 0; i < 512 && !stinyKrok(p.l); i++) if ((gl.vynechane || 0) != v0) return false;
    while (!kus(p)) if ((gl.vynechane || 0) != v0) return false;
    hotovo(p, strih);
    return true;
  };
  // Tvrdý střih: první snímek nového záběru už musí být celý. Světlo, které se právě mění, plynule pokračuje dál.
  function strih() {
    minula = rychl = null;
    if (!OBRAZY.length) return true;
    if (Lt < 1) {
      SVL = { ...L, S: [...L.S] };
      svetlo = null;
    } else if (svetlo) {
      SVL = svetlo.l;
      JIZVY = svetlo.jz;
      svetlo = null;
    }
    const zbyva = Lt < 1 ? Math.max(0.05, (1 - Lt) * DUR) : 0,
      ok = dokresli(true);
    if (zbyva) zadej(Ld, zbyva);
    return ok;
  }

  const zaklad = { sPohledem, zadej, odZacatku, pripravuj, pracuj, vrstvy, videt };
  sPohledem = (p, f) => {
    if (!film() || !p.misto) return zaklad.sPohledem(p, f);
    const puvodni = [VP, IVP, OKO, TGX, TGY, PRES, OSTRE];
    PRES = PRESAH;
    if (!p.pohled) {
      REZISER.postavKameru(p.misto.poza);
      p.pohled = [VP, IVP, OKO];
    }
    [VP, IVP, OKO] = p.pohled;
    OSTRE = p.misto.ostre;
    f();
    [VP, IVP, OKO, TGX, TGY, PRES, OSTRE] = puvodni;
  };
  videt = (...a) => (film() ? videtZPohledu(...a) : zaklad.videt(...a));
  zadej = (l, dur) => {
    if (!film()) return zaklad.zadej(l, dur);
    svetlo = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0), jz: EKV.jz };
  };
  odZacatku = () => (film() ? nanovo() : zaklad.odZacatku());
  pripravuj = () => {
    if (!film()) return zaklad.pripravuj();
    if (!akt) dokresli(true);
    return false;
  };
  pracuj = () => {
    if (!film()) return zaklad.pracuj();
    const n = performance.now(),
      dt = Math.min(0.1, Math.max(0, (n - minulyCas) / 1000)),
      misto = ted();
    minulyCas = n;
    if (!misto) return false;
    const s = slozky(misto.poza);
    // rychlost kamery, lehce vyhlazená
    if (minula && dt > 0.004) rychl = s.map((v, i) => lerp(rychl ? rychl[i] : 0, (v - minula[i]) / dt, 0.4));
    minula = s;
    if (!akt) return dokresli(true);
    if (prol < 1) {
      // pomalé prolnutí do nového světla nesmí zdržet jízdu: kamera by ujela z místa, které obraz pokrývá
      if (prolD > PROLNUTI && jina(akt.misto, misto)) prolD = PROLNUTI;
      prol = Math.min(1, prol + dt / prolD);
      if (prol < 1) return true;
      pred = null;
    }
    if (!dela) {
      if (!svetlo && !jina(akt.misto, misto)) return false;
      if (rychl) {
        const q = s.map((v, i) => v + rychl[i] * PREDSTIH);
        misto.poza = { cil: q.slice(0, 3), azimut: q[3], vyska: q[4], vzdalenost: Math.max(8, q[5]) };
      }
      dela = zacni(misto);
      if (!dela) return false;
    }
    if (!dela.st) {
      dela.st = stinyKrok(dela.l);
      return true;
    }
    if (kus(dela)) {
      hotovo(dela, false);
      dela = null;
    }
    return true;
  };
  vrstvy = () => {
    if (!film()) return zaklad.vrstvy();
    if (!akt) return [];
    return pred ? [{ a: pred, b: akt, q: prol * prol * (3 - 2 * prol), al: 1 }] : [{ a: akt, b: akt, q: 0, al: 1 }];
  };
  return { strih, hotovy: () => !!akt };
})();
