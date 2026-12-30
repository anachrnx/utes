// Volná kamera: připravuje obrazy v místech, kam kamera míří, a prolíná je.
// Dokud se hráč nedotkne nových ovládacích prvků, běží původní kamera a rozvrh z main beze změny.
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
    minP = kopie(POZ),
    zakladD = POZ.d,
    AKTIVNI = false,
    akt = null,
    pred = null,
    dela = null,
    prol = 1,
    prolD = 0.12,
    nova = null,
    cas = performance.now();
  const maxVzdal = () => Math.max(volnaVzdalMax(Math.tan(uhel() / 2)), VYCHOZI_Z + 1);
  const omezPoza = (p) => {
    p.d = mez(VOLNA_MIN_VZDAL, maxVzdal(), p.d);
    if (p.c[1] < VOLNA_DOLE) p.c[1] = VOLNA_DOLE;
    return volnaOmezVysku(p);
  };
  // primo: obraz s vlastním středem záběru, který se podle dálky už neposouvá
  // K prostředku útesu se střed posouvá po celé cestě k největší dálce, takže se při přibližování cestou nic neztratí z obrazu.
  const rozsah = () => maxVzdal() - zakladD,
    vzhled = (p) => (p.primo ? p : volnaVzhled(p, zakladD, VOLNA_VYSKA_STROP, rozsah()));
  // svislý posun: nad hladinou se zastaví s obzorem v záběru, sklon pohledu nemění
  // Při oddálení se střed záběru stejně drží uprostřed útesu, posun proto slábne spolu s ním; jinak by se
  // neviditelně nasčítal a po přiblížení by kamera skočila jinam. Ven z vody smí jen tah, který začal těsně pod hladinou.
  const VOLNA_POD_HLADINOU = 62,
    podilStredu = (d) => volnaPodil(d, zakladD, rozsah()),
    uHladiny = () => cil.c[1] > VOLNA_POD_HLADINOU - 6;
  const svisle = (dy, ven = true) => {
    dy *= 1 - podilStredu(cil.d);
    const strop = ven ? VOLNA_VYSKA_STROP - cil.d * Math.sin(cil.e) : VOLNA_POD_HLADINOU;
    cil.c[1] = dy > 0 ? Math.max(cil.c[1], Math.min(strop, cil.c[1] + dy)) : cil.c[1] + dy;
  };

  // vejde se záběr z pózy q do obrazu kresleného z pózy o? (v rovině útesu, obraz má kolem okna přesah)
  const pokryje = (o, q) => {
    const vo = vzhled(o),
      vq = vzhled(q),
      ty = Math.tan(uhel() / 2),
      tx = (ty * cv.width) / cv.height;
    return (
      Math.abs(vq.c[0] - vo.c[0]) + q.d * tx <= ((o.d * tx) / PRESAH[0]) * 0.98 &&
      Math.abs(vq.c[1] - vo.c[1]) + q.d * ty <= ((o.d * ty) / PRESAH[1]) * 0.98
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
  const zamer = (x, y) => ({ d: cil.d, c: [...cil.c], v: vzhled(cil).c, w: mistoPod(x, y) }),
    dalka = (z, d) => {
      cil.d = mez(VOLNA_MIN_VZDAL, maxVzdal(), d);
      cil.c = volnaPriblizNa(z, cil.d, zakladD, rozsah());
      cil = omezPoza(cil);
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
  const zacniObraz = (poza) => {
      const m = OBRAZY.find((o) => o !== akt && o !== pred);
      if (!m) return null;
      m.hot = false;
      const svetlo = nova;
      return {
        l: svetlo ? svetlo.l : SVL,
        jz: svetlo ? svetlo.jz : JIZVY,
        svetlo,
        m,
        poza: { ...kopie(poza), primo: poza.primo },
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
      pred = akt;
      akt = p.m;
      akt.poza = p.poza;
      prol = pred ? 0 : 1;
      prolD = p.svetlo ? p.svetlo.dur : 0.12;
      if (p.svetlo) {
        SVL = p.l;
        JIZVY = p.jz;
        if (nova === p.svetlo) nova = null;
      }
    };
  const odZacatkuV = () => {
    akt = pred = dela = null;
    prol = 1;
    nova = null;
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
  const pracujV = () => {
    const n = performance.now(),
      dt = Math.min(0.1, (n - cas) / 1000);
    cas = n;
    prol = Math.min(1, prol + dt / prolD);
    if (PROL) return true;
    if (prol < 1) return true;
    // rozdělaný obraz zblízka je při oddalování k ničemu, začne se rovnou z větší dálky
    if (dela && !dela.svetlo && !dela.ven && cil.d > POZ.d * 1.15 && dela.poza.d < Math.min(cil.d, POZ.d * 1.5)) dela = null;
    if (!dela && !nova && akt && !ruzne(akt.poza || POZ, POZ)) return true;
    if (!dela) {
      const q = kopie(POZ),
        ven = cil.d > POZ.d * 1.02;
      if (!nova) {
        const k = 0.18 / Math.max(dt, 0.008);
        q.a += mez(-0.12, 0.12, (POZ.a - minP.a) * k);
        q.e += mez(-0.08, 0.08, (POZ.e - minP.e) * k);
        q.d *= Math.pow(mez(0.985, 1.015, POZ.d / minP.d), k);
        q.c = q.c.map((v, i) => v + mez(-6, 6, (POZ.c[i] - minP.c[i]) * k));
      }
      // při oddalování se kreslí rovnou obraz z větší dálky, ať má kamera kam couvat
      if (ven) {
        q.d = Math.min(cil.d * 1.02, POZ.d * 2.2);
        q.c = kopie(cil).c;
        q.a = cil.a;
        q.e = cil.e;
        // Z dálky se střed záběru posouvá k prostředku útesu. Obraz, který by nekryl ani dnešní záběr, by kameru nepustil
        // dál a kreslil by se pořád dokola; jeho střed se proto posune jen o tolik, aby dnešní záběr ještě kryl.
        if (!pokryje(q, POZ)) {
          const v = vzhled(POZ).c,
            ty = Math.tan(uhel() / 2),
            t = [(ty * cv.width) / cv.height, ty],
            w = vzhled(q).c;
          for (const i of [0, 1]) {
            const r = Math.max(0, ((q.d * t[i]) / PRESAH[i]) * 0.96 - POZ.d * t[i]);
            q.c[i] = mez(v[i] - r, v[i] + r, w[i]);
          }
          q.primo = true;
        }
      }
      dela = zacniObraz(q);
      if (dela) dela.ven = ven;
    }
    if (dela) {
      if (!dela.st) {
        dela.st = stinyKrok(dela.l);
        return true;
      }
      if (kus(dela)) {
        hotovo(dela);
        dela = null;
      }
    }
    return true;
  };
  const vrstvyV = () =>
    pred && prol < 1
      ? [{ a: pred, b: akt, q: hladce(prol), al: 1 }]
      : akt
        ? [{ a: akt, b: akt, q: 0, al: 1 }]
        : [];

  const aktivuj = () => {
    if (AKTIVNI) return;
    AKTIVNI = true;
    // původní kamera mohla mezitím odjet jinam (kolečko, karta živočicha), volná začíná přesně tam, kde je
    POZ = volnaVychozi(kam.x, kam.y);
    cil = kopie(POZ);
    OSTRE = 77;
    VOLNA_VZ = 0;
    pred = null;
    dela = null;
    nova = null;
    prol = 1;
    if (!akt) {
      let m = null;
      try {
        const ls = vrstvy0();
        if (ls && ls.length) m = ls[ls.length - 1].a;
      } catch (e) {}
      if (!m) m = OBRAZY.find((o) => o.hot) || null;
      if (m) {
        akt = m;
        m.poza = kopie(POZ);
      }
    }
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
    cil = vychozi();
  };
  overlay.querySelector('button').addEventListener('click', vystred);
  const prsty = new Map(),
    nadOverlay = (e) =>
      e.target instanceof Node &&
      e.target !== cv &&
      e.target !== document.body &&
      e.target !== document.documentElement;
  // Dokud stačí původní kamera, patří jí jeden prst celý: tažení, klepnutí i podržení (src/life.js).
  // Volná ho převezme, až když tah pokračuje za kraj původní kamery, nebo když přibude druhý prst.
  const prevezmi = () => {
    if (dr) clearTimeout(dr.c);
    dr = null;
    setr = [0, 0];
    aktivuj();
  };
  const zaKrajem = (dx, dy, ven) =>
    (ven && dy > 0 && Math.abs(dy) >= Math.abs(dx) && kam.cy >= NAHORE && kam.y > NAHORE - 1) ||
    (Math.abs(dx) > Math.abs(dy) && kam.cx * -dx > 0 && Math.abs(kam.cx) >= 1 && Math.abs(kam.x) > 0.96);
  let kolT = 0, // tah kolečkem končí krátkou pauzou
    kolVen = false,
    kolZam = null, // kam míří přibližování kolečkem
    stiskZam = null; // a kam prsty
  let podrzOd = 0, // kdy začal dotyk a co pod ním bylo
    podrzCil = null;
  let podrz = 0
  const gesto = (typ, e) => {
    if (nadOverlay(e) || jeFilm() || jeTah()) return;
    if (typ == 'pointerdown') {
      const p = [e.clientX, e.clientY, e.clientX, e.clientY, false, AKTIVNI ? uHladiny() : kam.y > NAHORE - 1, ''];
      prsty.set(e.pointerId, p);
      stiskZam = null;
      clearTimeout(podrz);
      podrzOd = e.timeStamp;
      podrzCil = null;
      if (prsty.size == 1) {
        if (!AKTIVNI) return;
        const x = (podrzCil = najdiPodPrstem(p[0], p[1]));
        podrz = setTimeout(() => {
          if (!x || prsty.size != 1 || prsty.get(e.pointerId)?.[4] !== false) return;
          prsty.get(e.pointerId)[4] = 'karta';
          podrzeno(x);
        }, PODRZENI);
      } else prevezmi();
      e.stopImmediatePropagation();
      return;
    }
    const p = prsty.get(e.pointerId);
    if (!p) return;
    if (typ != 'pointermove') {
      prsty.delete(e.pointerId);
      stiskZam = null;
      clearTimeout(podrz);
      if (!AKTIVNI) return;
      if (typ == 'pointerup' && !p[4] && !prsty.size) {
        // podržení na volné vodě nic nedělá; na tvorovi sem dojde, jen když puštění předběhlo časovač
        if (e.timeStamp - podrzOd >= PODRZENI) podrzeno(podrzCil);
        else tukni(p[2], p[3]) || krm(p[2], p[3]);
      }
      e.stopImmediatePropagation();
      return;
    }
    if (jeFilm() || jeTah()) return;
    const predchozi = [...prsty.values()];
    let stare = 0,
      nove = 0;
    if (prsty.size == 2) {
      const i = predchozi.indexOf(p),
        q = predchozi[1 - i];
      stare = Math.max(20, Math.hypot(p[0] - q[0], p[1] - q[1]));
      nove = Math.max(20, Math.hypot(e.clientX - q[0], e.clientY - q[1]));
    }
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    const tah = p[4] || Math.hypot(e.clientX - p[2], e.clientY - p[3]) > 12;
    // jeden tah dělá jednu věc: buď otáčí, nebo posouvá
    const osa = p[6] || (tah ? (Math.abs(e.clientX - p[2]) > Math.abs(e.clientY - p[3]) ? 'x' : 'y') : '');
    prsty.set(e.pointerId, [e.clientX, e.clientY, p[2], p[3], tah || prsty.size > 1, p[5], osa]);
    if (!AKTIVNI) {
      if (!dr || dr.vola || !tah || !zaKrajem(e.clientX - p[2], e.clientY - p[3], p[5])) return;
      prevezmi();
    }
    if (prsty.size == 2) {
      if (stare !== nove) {
        aktivuj();
        if (!stiskZam) {
          const [q0, q1] = predchozi;
          stiskZam = zamer((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2);
        }
        dalka(stiskZam, cil.d * mez(0.7, 1.4, stare / nove));
      }
    } else if (prsty.size == 1 && tah && tah != 'karta' && (dx || dy)) {
      aktivuj();
      if (osa == 'x') cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a - (dx / Math.max(1, PL.w)) * 1.8);
      else svisle((dy / Math.max(1, PL.h)) * 2 * TGY * cil.d, p[5]);
      cil = omezPoza(cil);
    }
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const typ of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(typ, (e) => gesto(typ, e), true);
  addEventListener(
    'wheel',
    (e) => {
      if (nadOverlay(e) || jeFilm() || jeTah()) return;
      // kolečko posouvá nahoru a dolů, u stropu původní kamery plynule pokračuje až nad hladinu;
      // přibližuje sevření prstů na touchpadu (prohlížeč ho hlásí jako ctrl)
      if (!e.ctrlKey && !AKTIVNI && !(e.deltaY < 0 && kam.cy >= NAHORE && kam.y > NAHORE - 0.5)) return;
      aktivuj();
      const ted = performance.now();
      const novy = ted - kolT > 280;
      if (novy) kolVen = uHladiny();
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
        dalka(kolZam, cil.d * Math.exp(e.deltaY * 0.01));
        kolZam.po = kopie(cil);
      } else {
        svisle(-e.deltaY * 0.045 * (e.deltaMode ? 18 : 1) * Math.max(1, cil.d / 79), kolVen);
        cil = omezPoza(cil);
      }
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
      if (e.key == 'ArrowLeft') cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a - krokK);
      else if (e.key == 'ArrowRight') cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a + krokK);
      else if (e.key == 'ArrowUp') cil.e = mez(-0.35, 0.45, cil.e + krokK);
      else if (e.key == 'ArrowDown') cil.e = mez(-0.35, 0.45, cil.e - krokK);
      else if (AKTIVNI && (e.key == 'PageUp' || e.key == 'PageDown')) svisle(e.key == 'PageUp' ? 40 : -40);
      else if (e.key == '+' || e.key == '=') cil.d *= 0.9;
      else if (e.key == '-') cil.d *= 1.1;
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
    cil = omezPoza(cil);
    return true;
  };

  VOLNA_POZA = (p) => {
    if (p === null) AKTIVNI = false; // přehrání záznamu se vrací k původní kameře
    if (p) {
      aktivuj();
      POZ = kopie(p);
      cil = kopie(p);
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
  pracuj = () => (AKTIVNI && !jeFilm() ? pracujV() : pracuj0());
  vrstvy = () => (AKTIVNI && !jeFilm() ? vrstvyV() : vrstvy0());
  krok = (dt) => {
    const film = jeFilm();
    // tlačítko má smysl, jen když je kam se vracet
    const skryt = film || !AKTIVNI || (!ruzne(cil, vychozi()) && !ruzne(POZ, vychozi()));
    if (overlay.hidden !== skryt) overlay.hidden = skryt;
    if (film || !AKTIVNI) {
      OSTRE = 77;
      VOLNA_VZ = 0;
      krok0(dt);
      return;
    }
    if (cil.d > maxVzdal()) cil.d = maxVzdal();
    minP = kopie(POZ);
    const d = Math.min(0.05, dt),
      k = 1 - Math.exp(-d * 12);
    let q = matchMedia('(prefers-reduced-motion: reduce)').matches ? kopie(cil) : mezi(POZ, cil, k),
      blocked = false;
    for (let i = 0; i < 24; i++) {
      const e = oko(vzhled(q)),
        ee = e[0],
        ey = e[1],
        ez = e[2];
      if (prekazka(ee, ey, ez) >= 9 && vzdalZvirat(ee, ey, ez) >= 4) break;
      // místo se nenašlo ani na konci povolené dálky: kamera zůstane, kde byla
      if (q.d >= maxVzdal()) {
        q = kopie(POZ);
        cil = kopie(POZ);
        blocked = false;
        break;
      }
      q.d = Math.min(maxVzdal(), q.d * 1.06);
      blocked = true;
    }
    if (blocked && q.d > cil.d) {
      cil = kopie(cil);
      cil.d = q.d;
    }
    if (!ruzne(q, cil)) q = kopie(cil);
    // couvat smí jen tak daleko, kam sahá hotový obraz; jinak by kolem něj zela nevykreslená místa
    // při prolínání je vidět i předchozí obraz, rozhoduje tedy ten
    const hotovy = pred && prol < 1 && pred.poza ? pred : akt;
    if (q.d > POZ.d && hotovy && hotovy.poza && !pokryje(hotovy.poza, q)) {
      let a = 0,
        b = 1;
      for (let i = 0; i < 7; i++) {
        const t = (a + b) / 2;
        if (pokryje(hotovy.poza, mezi(POZ, q, t))) a = t;
        else b = t;
      }
      q = mezi(POZ, q, a);
    }
    pohyb = ruzne(q, POZ);
    POZ = q;
    // Původní kamera teď není vidět a k cíli by nikdy nedojela, obrazy volné kamery pro ni neplatí.
    // Hra by na ně čekala dál a v každém snímku kreslila aspoň tři díly útesu, i když zařízení nestíhá. Proto je v cíli hned.
    setr = [0, 0];
    kam.x = kam.cx = SLOUPY.reduce((a, b) => (Math.abs(b - kam.cx) < Math.abs(a - kam.cx) ? b : a));
    kam.y = kam.cy;
    stoji = false;
    krok0(dt);
    pohyb = ruzne(POZ, cil) || Boolean(dela) || prol < 1;
  };
}
