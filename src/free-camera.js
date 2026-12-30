// Volná kamera: připravuje obrazy v místech, kam kamera míří, a prolíná je.
// Dokud hráč jezdí jen nahoru a dolů, běží původní kamera a rozvrh ze scheduler.js. Otočení, přiblížení a cesta nad hladinu
// patří volné kameře; převezme je uprostřed tahu, bez zastavení a se stejným dojezdem.
{
  const jeFilm = () => typeof FILM_BEZI != 'undefined' && FILM_BEZI;
  const jeTah = () => typeof OSA != 'undefined' && OSA && OSA.tahne;
  // původní funkce sdíleného rozvrhu a kamery; bez zásahu hráče se volají beze změny
  const kamera0 = kamera,
    videt0 = videt,
    sPohledem0 = sPohledem,
    zadej0 = zadej,
    odZacatku0 = odZacatku,
    pripravuj0 = pripravuj,
    pracuj0 = pracuj,
    vrstvy0 = vrstvy,
    krok0 = krok;
  const zakladKx = kam.x,
    zakladKy = kam.y;
  const uhel = () => {
      const a = cv.width / cv.height;
      return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    },
    vychozi = () => volnaVychozi(zakladKx, zakladKy),
    kopie = volnaKopie,
    mezi = volnaMezi,
    oko = volnaOko,
    ruzne = volnaRuzne,
    hladce = (t) => t * t * (3 - 2 * t);
  let POZ = vychozi(),
    cil = kopie(POZ),
    zakladD = POZ.d,
    AKTIVNI = false,
    akt = null,
    pred = null,
    podklad = null, // vrstvy původní kamery, než je hotový první vlastní obraz
    celek = null, // { m, l, jz, ok }: celý útes z největší dálky, vidět je tam, kam ostrý obraz nesahá
    dela = null,
    prol = 1,
    prolD = 0.12,
    nova = null,
    minC = kopie(POZ), // cíl v minulém snímku a jak rychle se hýbe, pro odhad, kam obraz kreslit
    rych = [0, 0, 0],
    setrv = { a: 0, y: 0 }, // dojezd po puštění prstu: rad/s a cm/s
    tlak = 0, // o kolik kamera zrovna couvá před živočichem
    zoomT = -1e9,
    jede = false,
    ceka = false, // oddálení čeká na obraz
    dtK = 0;
  const maxVzdal = () => Math.max(volnaVzdalMax(Math.tan(uhel() / 2)), VYCHOZI_Z + 1);
  const omezPoza = (p) => {
    p.d = mez(VOLNA_MIN_VZDAL, maxVzdal(), p.d);
    p.c[1] = mez(VOLNA_DOLE, volnaStrop(p.d, p.e), p.c[1]);
    return volnaOmezVysku(p);
  };
  // K prostředku útesu se střed posouvá po celé cestě k největší dálce, takže se při přibližování cestou nic neztratí z obrazu.
  const rozsah = () => maxVzdal() - zakladD,
    vzhled = (p) => volnaVzhled(p, zakladD, VOLNA_VYSKA_STROP, rozsah()),
    podilStredu = (d) => volnaPodil(d, zakladD, rozsah());
  // Svislý posun o dy cm na obraze, z každé dálky stejný a bez zastávky až nad hladinu
  const svisle = (dy) => {
    const k = podilStredu(cil.d),
      vrch = volnaStrop(cil.d, cil.e),
      v = volnaStredY(cil.c[1], k, vrch),
      n = mez(volnaStredY(VOLNA_DOLE, k, vrch), Math.max(v, vrch), v + dy);
    cil.c[1] = volnaZamerY(n, k, vrch, cil.c[1]);
    cil = omezPoza(cil);
    return n != v;
  };

  // Vejde se záběr z pózy q do obrazů kreslených z póz O? (v rovině útesu, obraz má kolem okna přesah)
  // Obrazy původní kamery stojí nad sebou a překrývají se, počítají se proto dohromady.
  const pokryje = (O, q) => {
    const vq = vzhled(q),
      ty = Math.tan(uhel() / 2),
      tx = (ty * cv.width) / cv.height,
      V = O.map((o) => [vzhled(o).c, o.d]);
    return (
      V.every(([c, d]) => Math.abs(vq.c[0] - c[0]) + q.d * tx <= ((d * tx) / PRESAH[0]) * 0.98) &&
      vq.c[1] + q.d * ty <= Math.max(...V.map(([c, d]) => c[1] + ((d * ty) / PRESAH[1]) * 0.98)) &&
      vq.c[1] - q.d * ty >= Math.min(...V.map(([c, d]) => c[1] - ((d * ty) / PRESAH[1]) * 0.98))
    );
  };

  // Místo na útesu pod bodem obrazovky, posunuté po směru pohledu do roviny, ve které leží střed záběru:
  // když tam střed záběru dojede, je vybrané místo přesně uprostřed obrazu.
  const mistoPod = (x, y) => {
    const nx = (x / Math.max(1, PL.w)) * 2 - 1,
      ny = 1 - (y / Math.max(1, PL.h)) * 2,
      m = IVP,
      bod = (z) => {
        const w = m[3] * nx + m[7] * ny + m[11] * z + m[15];
        return [0, 1, 2].map((i) => (m[i] * nx + m[4 + i] * ny + m[8 + i] * z + m[12 + i]) / w);
      },
      u = norm(bod(0.9).map((v, i) => v - OKO[i]));
    let q = OKO,
      t = NEAR;
    for (let i = 0; i < 200; i++) {
      q = posun(OKO, u, t);
      const o = prekazka(...q);
      if (o < 0.5 || q[2] < -60) break;
      t += Math.max(0.5, o * 0.8);
    }
    const s = (cil.c[2] - q[2]) / Math.cos(cil.a);
    return [
      mez(...VOLNA_KRAJ_X, q[0] + s * Math.sin(cil.a)),
      mez(VOLNA_DOLE, Math.max(NAHORE + 3, cil.c[1]), q[1] + s * Math.tan(cil.e)),
      cil.c[2],
    ];
  };
  // Stisk prstů i kolečko s ctrl míří na místo vybrané na začátku; kdyby se hledalo znovu při každém pohybu, utíkalo by z obrazu,
  // protože se pod prsty mezitím posouvá i záběr.
  const zamer = (x, y) => ({ d: cil.d, e: cil.e, c: [...cil.c], v: vzhled(cil).c, w: mistoPod(x, y) }),
    // kolikrat: změna dálky proti současné. Ke skále se přiblíží jen na dosah, jinak by oddálení začínalo naprázdno
    dalka = (z, kolikrat) => {
      setrv = { a: 0, y: 0 };
      zoomT = performance.now();
      cil.d = mez(VOLNA_MIN_VZDAL, maxVzdal(), volno(cil) * kolikrat);
      cil.c = volnaPriblizNa(z, cil.d, zakladD, rozsah());
      cil = omezPoza(cil);
      if (kolikrat < 1) cil.d = volno(cil);
    };

  // vzdálenost od povrchu nejbližšího živočicha (bez alokace)
  const zvireOd = (x, y, z, p, r) => {
    const dx = x - p[0],
      dy = y - p[1],
      dz = z - p[2],
      rr = r + 4;
    if (dx > rr || dx < -rr || dy > rr || dy < -rr || dz > rr || dz < -rr) return Infinity;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
  const vzdalZvirat = (x, y, z) => {
    let d = Infinity;
    if (typeof RYBY != 'undefined')
      for (let i = 0; i < RYBY.length; i++) {
        const F = RYBY[i];
        if (F.mimo) continue;
        const e = zvireOd(x, y, z, F.p, Math.max(1.2, (F.dl || 2) * 0.6));
        if (e < d) d = e;
      }
    if (typeof HEJNA != 'undefined')
      for (let h = 0; h < HEJNA.length; h++) {
        const F = HEJNA[h].F;
        if (!F) continue;
        for (let i = 0; i < F.length; i++) {
          const f = F[i];
          if (f.mimo) continue;
          const e = zvireOd(x, y, z, f.p, Math.max(1, (f.dl || 2) * 0.6));
          if (e < d) d = e;
        }
      }
    if (typeof MUR != 'undefined' && MUR && !MUR.skryta && MUR.st) {
      const e = zvireOd(x, y, z, MUR.st, MUR.rr || 3);
      if (e < d) d = e;
    }
    if (typeof HOST != 'undefined' && HOST && HOST.p) {
      const e = zvireOd(x, y, z, HOST.p, HOST.rr || 4);
      if (e < d) d = e;
    }
    if (typeof NEPO != 'undefined' && NEPO && NEPO.p && NEPO.st != 'pryc') {
      const e = zvireOd(x, y, z, NEPO.p, NEPO.rr || 3);
      if (e < d) d = e;
    }
    if (typeof SMECKY != 'undefined')
      for (let h = 0; h < SMECKY.length; h++) {
        const M = SMECKY[h].M;
        if (!M) continue;
        for (let i = 0; i < M.length; i++) {
          const m = M[i];
          if (m.al <= 0.02) continue;
          const e = zvireOd(x, y, z, m.p, (m.k || 1) * 1.3);
          if (e < d) d = e;
        }
      }
    return d;
  };
  const prekazka = (x, y, z) => {
    // mřížka vzdáleností končí 44 cm před stěnou a dál vrací hodnotu ze svého kraje; tam už je jen volná voda
    let d = Math.max(odstup(x, y, z), z - 44);
    if (typeof SAS != 'undefined' && SAS && SAS.v) {
      const rr = SAS.r * SAS.v * 1.25,
        dx = x - SAS.p[0] - SAS.u[0] * 4,
        dy = y - SAS.p[1] - SAS.u[1] * 4,
        dz = z - SAS.p[2] - SAS.u[2] * 4;
      if (Math.abs(dx) < d + rr && Math.abs(dy) < d + rr && Math.abs(dz) < d + rr) {
        const e = Math.hypot(dx, dy, dz) - rr;
        if (e < d) d = e;
      }
    }
    return d;
  };

  // nejmenší dálka od p.d výš, ze které oko není ve skále ani v korálu; dál není omezená, zatáčení tedy nic nezastaví
  const volno = (p) => {
    const jde = (d) => prekazka(...oko(vzhled({ ...p, d }))) >= 9,
      max = maxVzdal();
    if (jde(p.d)) return p.d;
    let a = p.d,
      b = a;
    while (!jde((b = Math.min(max, b * 1.04)))) {
      if (b >= max) return max;
      a = b;
    }
    for (let i = 0; i < 8; i++) {
      const m = (a + b) / 2;
      if (jde(m)) b = m;
      else a = m;
    }
    return b;
  };

  const kameraV = (p) => {
    const v = vzhled(p),
      a = cv.width / cv.height,
      f = uhel();
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    OKO = oko(v);
    const dir = pohled(OKO, v.c),
      m = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      m[c] *= PRES[0];
      m[c + 1] *= PRES[1];
    }
    VP = mul(m, dir);
    IVP = inv(VP);
    VOLNA_VZ = p.d;
    if (!ruzne(p, vychozi())) OSTRE = 77;
    else {
      let d = v.d;
      if (OKO[2] <= 85) {
        const dx = v.c[0] - OKO[0],
          dy = v.c[1] - OKO[1],
          dz = v.c[2] - OKO[2],
          l = Math.hypot(dx, dy, dz) || 1,
          sx = dx / l,
          sy = dy / l,
          sz = dz / l;
        for (let t = 10; t < v.d * 1.6; t += 2)
          if (odstup(OKO[0] + sx * t, OKO[1] + sy * t, OKO[2] + sz * t) < 3) {
            d = Math.max(t, v.d * 0.6);
            break;
          }
      }
      OSTRE = d;
    }
  };
  const sPohledemV = (p, f) => {
    const puvodni = [VP, IVP, OKO, PRES, OSTRE, VOLNA_VZ];
    if (!p.pohled) {
      PRES = PRESAH;
      kameraV(p.poza);
      p.pohled = [VP, IVP, OKO];
      p.ostre = OSTRE;
      p.vz = VOLNA_VZ;
    }
    PRES = PRESAH;
    [VP, IVP, OKO] = p.pohled;
    OSTRE = p.ostre;
    VOLNA_VZ = p.vz;
    f();
    [VP, IVP, OKO, PRES, OSTRE, VOLNA_VZ] = puvodni;
  };
  const zadejV = (l, dur) => {
    nova = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0.12), jz: EKV.jz };
  };
  // místo, ze kterého je obraz nakreslený; obrazy původní kamery ho poznají podle oka
  const pozaObrazu = (m) => (m.OKO && m.OKO[2] == VYCHOZI_Z ? volnaVychozi((m.OKO[0] + 4) / 17, m.OKO[1] - 5.5) : m.poza || kopie(POZ)),
    obrazyV = (V) => (V ? V.flatMap((v) => [v.a, v.b]) : []);
  // záloha ve znatelně jiném světle by kolem obrazu svítila, taková neplatí
  const podobne = (l, n) =>
    ['uSl', 'uNah', 'uHor', 'uZar', 'uSig'].every((q) => l[q].every((v, i) => Math.abs(v - n[q][i]) < 0.2 * (Math.abs(v) + 0.05))) &&
    Math.hypot(...l.S.map((v, i) => v - n.S[i])) < 0.2;
  const zaloha = () => (celek && celek.ok ? celek.m : null),
    cerstvy = () => celek && celek.l === SVL && celek.jz === JIZVY;
  const zacniObraz = (poza, jeCelek = false) => {
      const drzi = [akt, pred, celek && !jeCelek && celek.m, ...obrazyV(podklad)],
        m = OBRAZY.find((o) => !drzi.includes(o));
      if (!m) return null;
      if (jeCelek && celek && celek.m === m) celek = null;
      m.hot = false;
      const svetlo = jeCelek ? null : nova;
      return {
        l: svetlo ? svetlo.l : SVL,
        jz: svetlo ? svetlo.jz : JIZVY,
        svetlo,
        m,
        celek: jeCelek,
        poza: kopie(poza),
        pohled: null,
        K: DILY(2),
        k: 0,
      };
    },
    kus = (p) => {
      sPohledemV(p, () => p.K[p.k](p));
      return ++p.k >= p.K.length;
    },
    hotovo = (p) => {
      p.m.poza = p.poza;
      if (p.celek) {
        celek = { m: p.m, l: p.l, jz: p.jz, ok: podobne(p.l, SVL) };
        if (!podklad) return;
        // z obrazů původní kamery zůstane ten bližší, zbytek okna doplní záloha
        const v = podklad.at(-1);
        akt = v.q < 0.5 ? v.a : v.b;
        akt.poza = pozaObrazu(akt);
        podklad = null;
        return;
      }
      pred = akt;
      akt = p.m;
      prol = pred || podklad ? 0 : 1;
      prolD = p.svetlo ? p.svetlo.dur : 0.12;
      if (p.svetlo) {
        SVL = p.l;
        JIZVY = p.jz;
        if (nova === p.svetlo) nova = null;
        if (celek) celek.ok = podobne(celek.l, SVL);
      }
    };
  const zahod = () => {
    akt = pred = dela = podklad = celek = null;
    prol = 1;
    nova = null;
  };
  const odZacatkuV = () => {
    zahod();
    for (const m of OBRAZY) m.hot = false;
    SVL = { ...Ld, S: [...Ld.S] };
    JIZVY = EKV.jz;
  };
  const pripravujV = () => {
    if (!stinyKrok(SVL)) return true;
    if (!akt) {
      if (!dela) dela = zacniObraz(POZ);
      if (dela && kus(dela)) {
        hotovo(dela);
        dela = null;
        return false;
      }
      return true;
    }
    return false;
  };
  // Prolínání dvou obrazů. Pomalé prolnutí do nového světla nesmí zdržet pohyb: další obraz by čekal i devět vteřin.
  const prolinej = (dt) => {
    if (prol >= 1) return;
    if (prolD > 0.12 && (ceka || (akt && ruzne(akt.poza, POZ)))) prolD = 0.12;
    prol = Math.min(1, prol + dt / prolD);
    if (prol >= 1) pred = podklad = null;
  };
  // kde kamera bude, až se obraz dokreslí
  const odhad = () => {
    const q = kopie(cil);
    q.d = volno(q) + tlak;
    q.a = mez(-VOLNA_UHEL, VOLNA_UHEL, q.a + mez(-0.3, 0.3, rych[0] * 0.15));
    q.e += mez(-0.08, 0.08, rych[1] * 0.15);
    q.c[1] += mez(-8, 8, rych[2] * 0.15) * (1 - podilStredu(q.d));
    return omezPoza(q);
  };
  // jeden díl práce; false = není co dělat
  const pracujV = () => {
    const ven = cil.d > POZ.d * 1.02;
    // Při oddalování je nejdřív potřeba celý útes: dokud není, kamera nemá kam couvat. Rozdělaný obraz zblízka je k ničemu.
    if (dela && !dela.svetlo && !dela.celek && ven && (!zaloha() || dela.poza.d < Math.min(cil.d, POZ.d * 1.5))) dela = null;
    if (!dela) {
      if (ven && !nova && !zaloha()) dela = zacniObraz({ c: [VOLNA_STRED_X, CELY_STRED_Y, 0], a: 0, e: VOLNA_SKLON, d: maxVzdal() }, true);
      else if (nova || !akt || ruzne(akt.poza, POZ)) dela = zacniObraz(nova && !jede ? POZ : odhad());
      else if (!cerstvy()) dela = zacniObraz({ c: [VOLNA_STRED_X, CELY_STRED_Y, 0], a: 0, e: VOLNA_SKLON, d: maxVzdal() }, true);
      if (!dela) return false;
    }
    if (!dela.st) {
      dela.st = stinyKrok(dela.l);
      return true;
    }
    // hotový obraz počká, až se dva předchozí prolnou
    if (dela.k < dela.K.length && !kus(dela)) return true;
    if (!dela.celek && prol < 1) return false;
    hotovo(dela);
    dela = null;
    return true;
  };
  const vrstvyV = () => {
    const z = zaloha(),
      sama = (m, al = 1) => ({ a: m, b: z || m, q: 0, al, za: z ? 1 : 0 });
    if (!akt) return podklad || [];
    if (prol < 1 && podklad) return [...podklad, sama(akt, hladce(prol))];
    if (prol < 1 && pred)
      return z && !(pokryje([pred.poza], POZ) && pokryje([akt.poza], POZ))
        ? [sama(pred), sama(akt, hladce(prol))]
        : [{ a: pred, b: akt, q: hladce(prol), al: 1 }];
    return [sama(akt)];
  };

  const aktivuj = () => {
    if (AKTIVNI) return;
    let V = [];
    try {
      V = vrstvy0();
    } catch (e) {}
    AKTIVNI = true;
    // původní kamera mohla mezitím odjet jinam (kolečko, karta živočicha), volná začíná přesně tam, kde je
    POZ = volnaVychozi(kam.x, kam.y);
    cil = kopie(POZ);
    minC = kopie(POZ);
    setrv = { a: 0, y: 0 };
    tlak = 0;
    OSTRE = 77;
    VOLNA_VZ = 0;
    zahod();
    // světlo, které původní rozvrh prolínal nebo teprve chystal, dokončí volná kamera
    if (PROL) {
      VYD = PROL.b;
      SVL = PROL.l;
      PROL = null;
    }
    const s = chci || (prace && prace.klice ? prace : null);
    if (s) nova = { l: s.l, dur: Math.max(0.12, s.dur || 0), jz: EKV.jz };
    chci = prace = null;
    if (V.length) {
      podklad = V;
      for (const m of obrazyV(V)) m.poza = pozaObrazu(m);
      // čtyři obrazy mezi dvěma sloupci by nenechaly kam kreslit
      if (new Set(obrazyV(V)).size > 2) podklad = [{ ...V.at(-1), al: 1 }];
    } else if ((akt = OBRAZY.find((o) => o.hot) || null)) akt.poza = pozaObrazu(akt);
  };

  const overlay = document.createElement('div');
  overlay.id = 'volna-kamera';
  overlay.hidden = true;
  overlay.innerHTML = `<button type="button" aria-label="${tx('volna.defaultAria')}">${tx('volna.default')}</button>`;
  const styl = document.createElement('style');
  styl.textContent =
    '#volna-kamera{position:fixed;z-index:8;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));pointer-events:none}#volna-kamera[hidden]{display:none}#volna-kamera button{pointer-events:auto;min-height:44px;padding:0 16px;border:1px solid rgba(238,248,250,.35);border-radius:24px;background:rgba(9,56,76,.82);color:#eef8fa;font:500 14px/1 system-ui,-apple-system,sans-serif;touch-action:manipulation}#volna-kamera button:focus-visible{outline:2px solid #ffd23f;outline-offset:3px}';
  document.head.append(styl);
  document.body.append(overlay);
  const vystred = () => {
    if (jeFilm() || jeTah()) return;
    if (!AKTIVNI && !ruzne(POZ, vychozi())) return;
    aktivuj();
    setrv = { a: 0, y: 0 };
    cil = vychozi();
  };
  overlay.querySelector('button').addEventListener('click', vystred);
  const prsty = new Map(),
    nadOverlay = (e) =>
      e.target instanceof Node &&
      e.target !== cv &&
      e.target !== document.body &&
      e.target !== document.documentElement;
  // Dokud stačí původní kamera, patří jí jeden prst celý: tah nahoru a dolů, klepnutí i podržení (src/life.js).
  // Volná ho převezme, jakmile tah začne otáčet, dojede k hornímu kraji původní kamery, nebo přibude druhý prst.
  const prevezmi = () => {
    if (dr) clearTimeout(dr.c);
    dr = null;
    setr = [0, 0];
    aktivuj();
  };
  const posunPrstem = (dy) => (dy / Math.max(1, PL.h)) * 2 * TGY * cil.d,
    // původní kamera by chtěla výš, než smí: volná pokračuje ze stejného místa, o nic z tahu se nepřijde
    pokracujNahoru = (y) => {
      const od = kam.y;
      prevezmi();
      svisle(y - od);
    };
  let kolT = 0, // tah kolečkem končí krátkou pauzou
    kolZam = null, // kam míří přibližování kolečkem
    stiskZam = null; // a kam prsty
  let podrzOd = 0, // kdy začal dotyk a co pod ním bylo
    podrzCil = null;
  let podrz = 0;
  const gesto = (typ, e) => {
    if (nadOverlay(e) || jeFilm() || jeTah()) return;
    if (typ == 'pointerdown') {
      // x0, y0: odkud se pozná směr tahu; tah: už to není klepnutí; osa: co tah dělá, 'x' otáčí a 'y' posouvá
      const p = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, tah: false, osa: '', v: 0, t: performance.now() };
      prsty.set(e.pointerId, p);
      stiskZam = null;
      clearTimeout(podrz);
      podrzOd = e.timeStamp;
      podrzCil = null;
      if (prsty.size == 1) {
        if (!AKTIVNI) return;
        // dotyk dojezd zastaví na místě
        if (setrv.a) cil.a = POZ.a;
        if (setrv.y) cil.c[1] = POZ.c[1];
        setrv = { a: 0, y: 0 };
        const x = (podrzCil = najdiPodPrstem(p.x, p.y));
        podrz = setTimeout(() => {
          if (!x || prsty.size != 1 || prsty.get(e.pointerId) !== p || p.tah) return;
          p.tah = 'karta';
          podrzeno(x);
        }, PODRZENI);
      } else prevezmi();
      e.stopImmediatePropagation();
      return;
    }
    const p = prsty.get(e.pointerId);
    if (!p) return;
    const ted = performance.now();
    if (typ != 'pointermove') {
      prsty.delete(e.pointerId);
      stiskZam = null;
      clearTimeout(podrz);
      // prst, který po sevření zůstal na skle, začíná nový tah: směr se nesmí počítat z pohybu při přibližování
      for (const q of prsty.values()) Object.assign(q, { x0: q.x, y0: q.y, tah: true, osa: '', v: 0 });
      if (!AKTIVNI) return;
      if (typ == 'pointerup' && !prsty.size) {
        // podržení na volné vodě nic nedělá; na tvorovi sem dojde, jen když puštění předběhlo časovač
        if (!p.tah) {
          if (e.timeStamp - podrzOd >= PODRZENI) podrzeno(podrzCil);
          else tukni(p.x0, p.y0) || krm(p.x0, p.y0);
        } else if (p.osa && ted - p.t < 70 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          if (p.osa == 'x') setrv.a = mez(-2, 2, ((-p.v * 1000) / Math.max(1, PL.w)) * VOLNA_OTOCENI);
          else setrv.y = mez(-150, 150, posunPrstem(p.v * 1000) * (79 / cil.d)) * (cil.d / 79);
        }
      }
      e.stopImmediatePropagation();
      return;
    }
    let dx = e.clientX - p.x,
      dy = e.clientY - p.y;
    const druhy = prsty.size == 2 ? [...prsty.values()].find((q) => q !== p) : null,
      roztec = () => Math.max(20, Math.hypot(p.x - druhy.x, p.y - druhy.y)),
      stare = druhy ? roztec() : 0;
    let zacal = false;
    p.x = e.clientX;
    p.y = e.clientY;
    if (prsty.size > 1) p.tah = true;
    else if (p.tah != 'karta' && !p.osa && Math.hypot(p.x - p.x0, p.y - p.y0) > 12) {
      // jeden tah dělá jednu věc: buď otáčí, nebo posouvá
      p.tah = true;
      p.osa = Math.abs(p.x - p.x0) > Math.abs(p.y - p.y0) ? 'x' : 'y';
      zacal = true;
    }
    if (p.osa) p.v = p.v * 0.6 + (0.4 * (p.osa == 'x' ? dx : dy)) / Math.max(4, ted - p.t);
    // než se poznal směr, kus tahu už proběhl; útes ho dožene, ať zůstane pod prstem
    if (zacal) [dx, dy] = [p.x - p.x0, p.y - p.y0];
    p.t = ted;
    if (!AKTIVNI) {
      if (!dr || dr.vola || !p.osa) return;
      if (p.osa == 'x') prevezmi();
      else {
        const y = dr.b + ((p.y - dr.y) / PL.h) * 2 * TGY * 74;
        if (y <= NAHORE) return;
        pokracujNahoru(y);
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
    }
    if (druhy) {
      const nove = roztec();
      if (stare !== nove) {
        stiskZam ||= zamer((p.x + druhy.x) / 2, (p.y + druhy.y) / 2);
        dalka(stiskZam, Math.pow(mez(0.7, 1.4, stare / nove), VOLNA_ZOOM));
      }
    } else if (p.osa == 'x') cil.a = volnaOtoc(cil.a, dx, PL.w);
    else if (p.osa == 'y') svisle(posunPrstem(dy));
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const typ of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(typ, (e) => gesto(typ, e), true);
  addEventListener(
    'wheel',
    (e) => {
      if (nadOverlay(e) || jeFilm() || jeTah()) return;
      // Kolečko posouvá nahoru a dolů, u stropu původní kamery plynule pokračuje až nad hladinu; dva prsty do strany na touchpadu
      // otáčejí stejně jako tah po displeji. Přibližuje sevření prstů na touchpadu (prohlížeč ho hlásí jako ctrl).
      const bod = e.deltaMode ? 18 : 1,
        doStrany = !e.ctrlKey && Math.abs(e.deltaX || 0) > Math.abs(e.deltaY),
        krokY = -e.deltaY * 0.045 * bod;
      if (!e.ctrlKey && !doStrany && !AKTIVNI) {
        if (kam.cy + krokY <= NAHORE || krokY <= 0) return;
        pokracujNahoru(kam.cy + krokY);
        e.stopImmediatePropagation();
        e.preventDefault();
        return;
      }
      aktivuj();
      setrv = { a: 0, y: 0 };
      const ted = performance.now(),
        novy = ted - kolT > 280;
      kolT = ted;
      if (e.ctrlKey) {
        const z = kolZam,
          ven = e.deltaY > 0;
        // Dokud myš stojí a jen se přibližuje, platí stejné místo i po pauze. Nové se hledá po pohybu myši, po oddálení
        // a když kamerou mezitím pohnulo něco jiného.
        if (
          !z ||
          Math.hypot(e.clientX - z.x, e.clientY - z.y) > 10 ||
          ruzne({ ...cil, d: 0 }, { ...z.po, d: 0 }) ||
          (novy && (ven || z.ven))
        )
          kolZam = { ...zamer(e.clientX, e.clientY), x: e.clientX, y: e.clientY, ven: false };
        kolZam.ven ||= ven;
        dalka(kolZam, Math.exp(mez(-1.2, 1.2, e.deltaY * bod * 0.01 * VOLNA_ZOOM)));
        kolZam.po = kopie(cil);
      } else if (doStrany) cil.a = volnaOtoc(cil.a, -e.deltaX * bod, PL.w);
      else svisle(krokY * Math.max(1, cil.d / 79));
      e.stopImmediatePropagation();
      e.preventDefault();
    },
    { capture: true, passive: false },
  );
  addEventListener(
    'keydown',
    (e) => {
      const c = e.target;
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        nadOverlay(e) ||
        jeFilm() ||
        jeTah() ||
        (c && c.closest && c.closest('#pn,input,textarea,select,[contenteditable="true"]'))
      )
        return;
      const krokK = e.shiftKey ? 0.1 : 0.035;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(e.key)) aktivuj();
      let pouzito = true;
      setrv = { a: 0, y: 0 };
      if (e.key == 'ArrowLeft') cil.a = mez(-VOLNA_UHEL, VOLNA_UHEL, cil.a - krokK);
      else if (e.key == 'ArrowRight') cil.a = mez(-VOLNA_UHEL, VOLNA_UHEL, cil.a + krokK);
      else if (e.key == 'ArrowUp') cil.e = mez(-0.35, 0.45, cil.e + krokK);
      else if (e.key == 'ArrowDown') cil.e = mez(-0.35, 0.45, cil.e - krokK);
      else if (!AKTIVNI && e.key == 'PageUp' && kam.cy + 40 > NAHORE) pokracujNahoru(kam.cy + 40);
      else if (AKTIVNI && (e.key == 'PageUp' || e.key == 'PageDown')) svisle(e.key == 'PageUp' ? 40 : -40);
      else if (e.key == '+' || e.key == '=') cil.d = volno(cil) * 0.9;
      else if (e.key == '-') cil.d = volno(cil) * 1.1;
      else pouzito = false;
      if (!pouzito) return;
      cil = omezPoza(cil);
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );

  // karta živočicha si kamerou přidržuje tvora nad sebou
  VOLNA_POSUN = (dy) => {
    if (!AKTIVNI) return false;
    cil.c[1] = POZ.c[1];
    svisle(dy);
    return true;
  };

  VOLNA_POZA = (p) => {
    if (p === null) AKTIVNI = false; // přehrání záznamu se vrací k původní kameře
    if (p) {
      aktivuj();
      POZ = kopie(p);
      cil = kopie(p);
      minC = kopie(p);
      setrv = { a: 0, y: 0 };
    }
    return AKTIVNI && !jeFilm() ? kopie(POZ) : null;
  };

  // ---- napojení na sdílené funkce: bez aktivace a během filmu jdou původní cestou
  kamera = function (...args) {
    if (!AKTIVNI || jeFilm()) {
      OSTRE = 77;
      VOLNA_VZ = 0;
      return kamera0(...args);
    }
    return kameraV(args.length ? args[0] : POZ);
  };
  videt = (...args) => (AKTIVNI && !jeFilm() ? videtZPohledu(...args) : videt0(...args));
  sPohledem = (p, f) => (AKTIVNI && !jeFilm() ? sPohledemV(p, f) : sPohledem0(p, f));
  zadej = (l, dur) => (AKTIVNI && !jeFilm() ? zadejV(l, dur) : zadej0(l, dur));
  odZacatku = () => (AKTIVNI && !jeFilm() ? odZacatkuV() : odZacatku0());
  pripravuj = () => (AKTIVNI && !jeFilm() ? pripravujV() : pripravuj0());
  // V pohybu se obrazy chystají stejně jako při posouvání původní kamery: tolik dílů za snímek, kolik zařízení stíhá.
  let vRozvrhu = false;
  pracuj = () => {
    if (!AKTIVNI || jeFilm()) return pracuj0();
    if (vRozvrhu || !jede) return pracujV();
    vRozvrhu = pohyb = true;
    pracujPohyb(dtK);
    vRozvrhu = false;
    return true;
  };
  vrstvy = () => (AKTIVNI && !jeFilm() ? vrstvyV() : vrstvy0());
  krok = (dt) => {
    const film = jeFilm();
    // tlačítko má smysl, jen když je kam se vracet
    const skryt = film || !AKTIVNI || (!ruzne(cil, vychozi()) && !ruzne(POZ, vychozi()));
    if (overlay.hidden !== skryt) overlay.hidden = skryt;
    // dojezd původní kamery neskončí u jejího horního kraje, volná v něm pokračuje
    if (!film && !AKTIVNI && !dr && setr[1] > 0.8 && kam.cy >= NAHORE) {
      const v = setr[1];
      pokracujNahoru(kam.cy);
      setrv.y = v;
    }
    if (film || !AKTIVNI) {
      OSTRE = 77;
      VOLNA_VZ = 0;
      krok0(dt);
      return;
    }
    const d = (dtK = Math.min(0.05, dt)),
      ihned = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (cil.d > maxVzdal()) cil.d = maxVzdal();
    // stejný dojezd jako u původní kamery (src/life.js)
    if (setrv.a) {
      const a = mez(-VOLNA_UHEL, VOLNA_UHEL, cil.a + setrv.a * d);
      setrv.a = Math.abs(setrv.a) < 0.01 || a == cil.a ? 0 : setrv.a * Math.exp(-d * 2.6);
      cil.a = a;
    }
    if (setrv.y) setrv.y = svisle(setrv.y * d) && Math.abs(setrv.y) > 0.8 ? setrv.y * Math.exp(-d * 2.6) : 0;
    if (d > 0.001)
      rych = [cil.a - minC.a, cil.e - minC.e, cil.c[1] - minC.c[1]].map((v, i) => (v || Math.abs(rych[i]) > 0.02 ? rych[i] * 0.5 + (0.5 * v) / d : 0));
    minC = kopie(cil);
    // Skála a živočich kameru jen odtlačí, hráčova dálka se nemění: jakmile je místo, kamera se vrátí. Otáčení se to netýká.
    const k = 1 - Math.exp(-d * (prsty.size || performance.now() - zoomT < 400 ? 18 : 9)),
      t = kopie(cil),
      o = oko(vzhled(POZ)),
      zv = vzdalZvirat(...o);
    tlak += (Math.max(0, tlak + mez(-6, 6, 4 - zv)) - tlak) * (1 - Math.exp(-d * 5));
    if (tlak < 0.05) tlak = 0;
    t.d = Math.min(maxVzdal(), volno(cil) + tlak);
    let q = ihned ? kopie(t) : mezi(POZ, t, k);
    // Z dálky odpovídá velkému kusu zamířené výšky malý kus obrazu a naopak, plynule proto musí jet to, co je vidět
    if (!ihned && podilStredu(t.d) && Math.abs(t.d - POZ.d) < 0.5) {
      const y = vzhled(POZ).c[1],
        kp = podilStredu(q.d),
        vrch = volnaStrop(q.d, q.e);
      q.c[1] = volnaZamerY(y + (vzhled(t).c[1] - y) * k, kp, vrch, t.c[1]);
    }
    q.d = volno(q);
    if (!ruzne(q, t) || !ruzne(vzhled(q), vzhled(t))) q = t;
    // couvat smí jen tak daleko, kam sahá hotový obraz; jinak by kolem něj zela nevykreslená místa
    ceka = false;
    if (q.d > POZ.d && !zaloha()) {
      const O = podklad ? obrazyV(podklad) : [pred || akt].filter(Boolean),
        P = O.map((m) => m.poza),
        cele = q.d;
      if (P.length && !pokryje(P, q)) {
        let a = 0,
          b = 1;
        const na = (x) => (q.d = POZ.d * Math.pow(cele / POZ.d, x));
        for (let i = 0; i < 7; i++) {
          na((a + b) / 2);
          if (pokryje(P, q)) a = (a + b) / 2;
          else b = (a + b) / 2;
        }
        na(a);
        ceka = true;
      }
    }
    jede = ruzne(q, POZ) || ceka;
    POZ = q;
    prolinej(d);
    // Původní kamera teď není vidět a k cíli by nikdy nedojela, obrazy volné kamery pro ni neplatí.
    // Hra by na ně čekala dál a v každém snímku kreslila aspoň tři díly útesu, i když zařízení nestíhá. Proto je v cíli hned.
    setr = [0, 0];
    kam.x = kam.cx = SLOUPY.reduce((a, b) => (Math.abs(b - kam.cx) < Math.abs(a - kam.cx) ? b : a));
    kam.y = kam.cy;
    // Když je obraz moc jinde než kamera, chybí v něm boky korálů, na které teď nově vidí. Pak je stejně jako u původní kamery
    // lepší vynechat snímek a nakreslit obraz dřív.
    const O = akt ? [akt.poza] : podklad ? obrazyV(podklad).map((m) => m.poza) : [];
    stoji = ceka || (jede && O.length > 0 && (Math.abs(O[0].a - POZ.a) > 0.08 || !pokryje(O, POZ)));
    krok0(dt);
    stoji = false;
    pohyb = jede || ruzne(POZ, t) || Boolean(dela) || prol < 1;
  };
}
