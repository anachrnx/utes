// ---------- laboratoř: zkušební nástroje, které se zapnou jen adresou. Bez voleb lab, semeno, skok, sleduj a debug se tu nespustí nic.
//   #lab=ryba:kanic&koral=vetev@0,0,0+vetev@1.4,0,0&start=-3,0,0&cil=3,0,0&semeno=42   prázdná voda, jen vyjmenovaná zvířata a korály
//   #semeno=3&dni=800&skok=412&sleduj=7&debug=vektory,stopa                             přesně ten útes, který našel test v Node
//   #lab=reziser&zaber=12                                                                skok na záběr filmu
//   #lab=zaznam                                                                          přehraje posledních 5 s zkopírovaných z ?vykon
// Míry v adrese jsou v decimetrech (1 = 10 cm), nula je střed záběru; se skala=1 zůstane skutečný útes a nula je jeho počátek.
// Čas běží v pevných krocích po 1/60 s, takže stejná adresa dá pokaždé totéž. Používají ho i tests/lab.mjs a scripts/find-repro.mjs.
let LAB = null;
if (LAB_ADRESA) {
  const DM = 10,
    KROK = 1 / 60,
    bod = (s, d) => {
      const v = String(s || '').split(',').map(Number);
      return v.length == 3 && v.every(isFinite) ? v.map((x) => x * DM) : d;
    },
    seznam = (s) => String(s || '').split(/[ +]+/).filter(Boolean), // „+“ v adrese čte URLSearchParams jako mezeru
    RYCHLOSTI = { zluty: 4.6, modry: 6.2, klipka: 3.2, pomec: 4.4, beloprsy: 6, ploskozubec: 5, kanic: 5, perutyn: 3.4, kranas: 14 };
  // ---- co se má postavit; H nebo jiná adresa ve stejném tvaru
  const cti = (q) => {
    const neznam = [],
      lab = q.get('lab') || '',
      zvirata = [];
    for (const z of seznam(lab.replace(/,(?=[a-z])/g, ' '))) {
      const [a, b] = z.includes(':') ? z.split(':') : ['', z];
      if (['prazdno', '1', 'reziser', 'zaznam'].includes(b)) continue;
      if (['zelva', 'manta', 'murena'].includes(b)) zvirata.push({ co: b });
      else if (DR[b]) zvirata.push({ co: a == 'hejno' ? 'hejno' : 'ryba', n: b });
      else neznam.push(z);
    }
    const koraly = [];
    for (const k of seznam(q.get('koral'))) {
      const [jm, c = '0,0,0'] = k.split('@'),
        v = c.split(',').map(Number);
      if (!(jm == 'koral' || TV[jm]) || jm == 'sasanka' || v.length < 3 || !v.every(isFinite)) neznam.push(k);
      else koraly.push({ jm, p: v.slice(0, 3).map((x) => x * DM), k: v[3] || 0.8, f: v[4] || 0 });
    }
    return {
      zvirata,
      koraly,
      neznam,
      skala: +q.get('skala') === 1 || lab == 'zaznam',
      start: bod(q.get('start'), null),
      cil: bod(q.get('cil'), null),
      chovani: q.get('chovani') || (isNaN(+q.get('stav')) ? q.get('stav') : '') || 'plave',
      rychlost: +q.get('rychlost') || 0,
      velikost: +q.get('velikost') || 1,
      yaw: +q.get('yaw') || 0,
    };
  };

  // ---- prázdná voda: skála zmizí z pole vzdáleností i z obrazu, korály ze seznamu; všechno se dá vrátit
  const mriz = new Int8Array(DATA.mriz.buffer),
    mriz0 = mriz.slice(),
    SITE = [...UTES, STENA, DALKA],
    site0 = SITE.map((s) => [s.m, s.vid]),
    KOR0 = KOR.map((c) => ({ c, den: c.den, d0: c.d0 })),
    PRAZDNA = { D: new Int8Array(8).fill(127), a: [0, 0, 0], h: 1, nx: 2, ny: 2, nz: 2 },
    drobSeznam0 = drobSeznam,
    zijRyba0 = zijRyba,
    zivot0 = krokZivota;
  let scena = null,
    skala = null,
    stred = [0, 0, 0],
    kroku = 0; // kolik kroků scéna odžila
  const vyprazdni = (pryc) => {
    if (PSKALA && PSKALA != PRAZDNA) skala = PSKALA;
    PSKALA = pryc ? PRAZDNA : skala;
    pryc ? mriz.fill(127) : mriz.set(mriz0);
    SITE.forEach((s, i) => ([s.m, s.vid] = pryc ? [0, 0] : site0[i]));
    for (const k of ['utes', 'stena', 'rasy']) {
      const i = BEZ.indexOf(k);
      if (pryc && i < 0) BEZ.push(k);
      if (!pryc && i >= 0) BEZ.splice(i, 1);
    }
    drobSeznam = pryc ? () => [] : drobSeznam0;
    KOR.length = KOR0.length;
    for (const { c, den, d0 } of KOR0) {
      c.den = pryc ? 1e9 : den;
      c.d0 = pryc ? 1e9 : d0;
    }
    // hlavní korál se podle d0 neobměňuje, stačí mu nenarozený den
  };
  const postavKoral = ({ jm, p, k, f }) => {
    const c = { jm, p: [...p], u: [0, 1, 0], k, f, b: 0.35, b0: 0.35, r: k * 8, den: -200, d0: -200, novy: true, i: KOR.length };
    KOR.push(c);
    rust();
    // bod z adresy je střed korálu, ne jeho pata
    const s = poleKoralu(jm).s;
    c.p = p.map((v, i) => 2 * v - (c.M[i] * s[0] + c.M[4 + i] * s[1] + c.M[8 + i] * s[2] + c.M[12 + i]));
  };
  const postav = (q) => {
    if (typeof q == 'string') q = new URLSearchParams(q);
    const S = cti(q);
    if (q.has('semeno')) sR = semenoZ(semenoCas(semenoCislo(q.get('semeno'))));
    if (LOV) lovKonec(0);
    LOV = MUR = HOST = KLI = HON = AKCE = VOLA = DOTEK = NEPO = LAKA = null;
    UVOD = false;
    ZAZN = null;
    UKAZ = null;
    lovChci = null;
    lovT = lovT0;
    hostKdy = 1e9;
    T = TK = BOUR = kroku = rybCislo = 0;
    for (const a of [RYBY, HEJNA, ZRNA, DROBKY]) a.length = 0;
    vyprazdni(!S.skala);
    stred = S.skala ? [0, 0, 0] : [-5.5, -2.5, 0];
    for (const k of S.koraly) postavKoral({ ...k, p: posun(k.p, stred, 1) });
    rust();
    KUL = KOUL();
    KOLI = null;
    if (!VP) kamera();
    scena = S;
    S.stredy = [];
    S.koral = q.get('koral') || '';
    const start = posun(S.start || [-30, 0, 0], stred, 1),
      cil = S.cil && posun(S.cil, stred, 1);
    S.zvirata.forEach((z, i) => {
      const p = posun(start, [0, 1, 0.4], i * 9); // víc zvířat se nepostaví do sebe
      if (z.co == 'murena') MUR = DIRY.length && S.skala ? murNova(0) : null;
      else if (z.co == 'zelva' || z.co == 'manta') hostZacni(z.co, S.start && cil ? { draha: [start, cil], doba: 20 } : null), (HOST.f = [1, 0, 0]);
      else if (z.co == 'hejno') {
        const h = { j: z.n, M: 12, c: [...p], w: null, t: 0, R: [13, 7, 9], rych: 6, pasmo: [-100, 30], F: [] };
        for (let j = 0; j < 14; j++) h.F.push(hejnuNova(h, z.n));
        for (const F of h.F) F.por = 0;
        HEJNA.push(h);
      } else {
        const drav = !!UTOK[z.n],
          rych = S.rychlost || RYCHLOSTI[z.n] || 5,
          F = nova(z.n, { p, rych, pasmo: [-120, 40], k: S.velikost, ...(drav ? { drav: 1 } : {}) });
        priprav(F);
        const d = cil ? cil.map((v, j) => v - p[j]) : [1, 0, 0];
        F.yaw = F.vy = S.yaw ? S.yaw * RD : Math.atan2(d[2], d[0]);
        F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
        F.v = rych;
        F.labOd = [...p];
        F.labCil = cil && posun(cil, [0, 1, 0.4], i * 9);
        F.labRych = S.chovani == 'lov' ? rych * 2.2 : rych;
        if (S.chovani == 'utek') F.utek = { t: 0, v: norm(d) };
        matice(F);
        RYBY.push(F);
      }
    });
    // dravec a kořist: skutečný lov se vším všudy, ne jen plavání k cíli
    const D = RYBY.find((F) => F.drav),
      K = RYBY.find((F) => F !== D);
    if (S.chovani == 'lov' && D && K) lovZacni(D.n, { D, K });
    else if (S.chovani == 'lov' && MUR && RYBY[0]) lovZacni('murena', { D: MUR, K: RYBY[0] });
    MERENE = new WeakMap();
    KOLEM.length = 0;
    return S;
  };
  const lovT0 = 1e9; // žádný lov nezačne sám

  const labRyba = (F, dt) => {
    const S = scena,
      vLovu = LOV && (LOV.D === F || LOV.K === F);
    if (S.chovani == 'postoj') {
      priprav(F);
      F.p = [...F.labOd];
      F.v = F.rych;
      F.om = 0;
      F.f = [Math.cos(F.yaw), 0, Math.sin(F.yaw)];
      return pohon(F, dt);
    }
    if (F.chycen || vLovu || F.utek || !F.labCil || S.chovani == 'volno') return zijRyba0(F, dt);
    CIZI = !F.doma;
    const l = pluj(F, F.labCil, dt, F.labRych, { kUkolu: 1, zvana: 1 });
    pohon(F, dt);
    if (l < F.dl * 0.6 + 1.2) {
      F.labDosla = (F.labDosla || 0) + 1;
      [F.labOd, F.labCil] = [F.labCil, F.labOd]; // a zase zpátky
    }
  };
  // jen to, co se týká vyjmenovaných zvířat: nic se nerodí, nepřiplouvá a nečistí, červi, ježci a plži stojí
  const labZivot = (dt) => {
    krokN++;
    potrebyKrok(dt);
    if (LOV) lovKrok(dt);
    if (MUR) murKrok(casMureny(dt));
    RYBY.forEach((F, i) => {
      const c = casZvirete(F, i, dt);
      if (c) labRyba(F, c);
    });
    for (const h of HEJNA) zijHejno(h, dt);
    rozestup(dt);
    ulomkyKrok(dt);
    if (HOST) hostKrok(dt);
  };

  // ---- přehrání záznamu z ?vykon: zvířata jdou po zaznamenaných místech, nic se nepočítá
  let ZAZN = null;
  const cisla = (a, n) => Array.isArray(a) && (!n || a.length == n) && a.every(Number.isFinite),
    vse = (a, f) => Array.isArray(a) && a.every(f),
    SIRKA = { zelva: 6, manta: 6, murena: 8 }, // kolik čísel má jeden vzorek, ryba pět
    platny = (D) =>
      !!D &&
      D.v === 1 &&
      (D.lab === undefined || typeof D.lab == 'string') &&
      cisla(D.vzorky) &&
      D.vzorky.length > 0 &&
      vse(D.snimky, (x) => cisla(x, 2)) &&
      vse(D.vstupy, (x) => Array.isArray(x) && Number.isFinite(x[0]) && typeof x[1] == 'string') &&
      vse(D.kamera, (x) => Array.isArray(x) && Number.isFinite(x[0]) && !!x[1] && (cisla(x[1], 2) || (cisla(x[1].c, 3) && cisla([x[1].a, x[1].e, x[1].d])))) &&
      D.kamera.length > 0 &&
      vse(D.zvirata, (z) => Array.isArray(z) && typeof z[0] == 'string' && cisla(z.slice(1, 4), 3) && cisla(z[4]) && z[4].length > 0 && z[4].length % (SIRKA[z[0]] || 5) == 0);
  const nahraj = (text) => {
    const r = String(text).split('\n').find((x) => x.startsWith('UTES1:'));
    if (!r) return false;
    let D;
    try {
      D = JSON.parse(r.slice(6));
    } catch (e) {
      return false;
    }
    if (!platny(D)) return false; // scéna se mění až s celým záznamem
    postav(D.lab ? 'lab=prazdno&' + D.lab : 'lab=zaznam');
    const hejna = {};
    ZAZN = { ...D, delka: Math.max(0.2, D.vzorky.at(-1) / 1000), Z: [] };
    for (const [n, k, maly, od, d] of D.zvirata) {
      const V = [],
        N = SIRKA[n] || 5;
      for (let i = 0; i < d.length; i += N) V.push(d.slice(i, i + N).map((x, j) => x + (i ? V[i / N - 1][j] : 0)));
      if (n == 'murena' ? DIRY[maly] : SIRKA[n]) {
        const F = n == 'murena' ? murNova(maly) : { manta: true, kdo: n, t: 0, y: 0, fl: 0, MF: new Float32Array(16), rr: n == 'zelva' ? 29 : 62, p: [0, 0, 0], f: [1, 0, 0], r: 0, draha: maly ? [] : null };
        ZAZN.Z.push({ F, od, V, host: n });
        continue;
      }
      if (!DR[n]) continue;
      const h = maly && (hejna[n] = hejna[n] || { j: n, M: 0, c: [0, 0, 0], w: null, t: 0, R: [13, 7, 9], rych: 6, pasmo: [-100, 30], F: [] }),
        F = nova(n, { k, ...(maly ? { maly: true, hejno: h, of: [0, 0, 0], fz: 0, por: 0 } : {}) });
      priprav(F);
      (maly ? h.F : RYBY).push(F);
      ZAZN.Z.push({ F, od, V });
    }
    HEJNA.push(...Object.values(hejna));
    prehraj(KROK);
    zadej(Ld, 0.3); // korály a skála jsou jiné než před vložením, pozadí se musí nakreslit znovu
    return true;
  };
  const prehrajHosta = (m, naklon, dt) => {
    HOST = m;
    m.r = naklon;
    if (m.kdo == 'zelva') {
      zelPlave(m, dt, 0);
      zelMatice(m);
    } else {
      m.fl += dt * 1.6;
      mantaMatice(m);
    }
  };
  // zaznamenaná je hlava; tělo z díry se dopočítá, plovoucí jde za hlavou po její stopě
  const prehrajMurenu = (m, a, b, q, dt) => {
    MUR = m;
    const skok = vzdal(m.hl, m.p) > 6;
    m.hl = m.p;
    m.p = [...m.p];
    m.zas = lerp(a[5], b[5], q) / 10;
    m.mu = lerp(a[7], b[7], q) / 100;
    m.stav = a[6] ? 'plave' : 'dira';
    m.vl = a[6];
    m.faz += dt * 7.2;
    if (!a[6]) m.ST = murOblouk(m, DIRY[m.i]);
    else {
      if (skok || !m.ST.length) m.ST = Array.from({ length: 60 }, (_, i) => posun(m.hl, m.f, -0.7 * (i + 1)));
      murStopa(m);
    }
    murTelo(m, a[6] ? [m.hl, ...m.ST] : m.ST, a[6] ? 0 : m.zas);
  };
  const casZaznamu = () => (kroku / 60) % ZAZN.delka;
  const prehraj = (dt) => {
    const ms = casZaznamu() * 1000,
      C = ZAZN.vzorky;
    let i = 0;
    while (i < C.length - 2 && C[i + 1] <= ms) i++;
    const q = C.length > 1 ? mez(0, 1, (ms - C[i]) / (C[i + 1] - C[i] || 1)) : 0;
    HOST = MUR = null;
    for (const { F, od, V, host } of ZAZN.Z) {
      const a = V[i - od],
        b = V[i - od + 1] || a;
      if (!a && host) continue;
      F.mimo = !a;
      if (!a) {
        F.p = [0, -1e4, 0]; // kdo v té chvíli v záběru nebyl, čeká hluboko pod útesem
        matice(F);
        continue;
      }
      const uhel = (j) => a[j] / 100 + (((((b[j] - a[j]) / 100 + Math.PI) % 6.28319) + 6.28319) % 6.28319 - Math.PI) * q,
        yaw = uhel(3),
        p = uhel(4),
        l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 10;
      F.p = [0, 1, 2].map((j) => lerp(a[j], b[j], q) / 10);
      if (host) {
        F.f = [Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)];
        host == 'murena' ? prehrajMurenu(F, a, b, q, dt) : prehrajHosta(F, lerp(a[5], b[5], q) / 100, dt);
        continue;
      }
      F.yaw = F.vy = yaw;
      F.f = [Math.cos(yaw) * Math.cos(p), Math.sin(p), Math.sin(yaw) * Math.cos(p)];
      F.v = l / ((C[i + 1] - C[i]) / 1000 || 1);
      pohon(F, dt);
      matice(F);
    }
  };

  // ---- měření: stopa posledních pěti vteřin a jak dlouho se ryba nehýbe, i když má
  const STOPA = 50, // vzorků po desetině vteřiny
    OKNO = 25;
  let MERENE = new WeakMap();
  const vsechny = () => [...RYBY, ...HEJNA.flatMap((h) => h.F)].filter((F) => !F.mimo && !F.chycen),
    mereni = (F) => {
      let m = MERENE.get(F);
      if (!m) MERENE.set(F, (m = { stopa: [], zasek: 0, nejZasek: 0, hloubka: 0, nejV: 0, yMax: -1e9 }));
      return m;
    };
  const zmer = (F) => {
    const m = mereni(F),
      b = m.stopa.length >= OKNO && m.stopa[m.stopa.length - OKNO],
      // bez cíle jen dravec, který se plíží nebo vyráží; míření a polykání je klid schválně
      lovi = LOV && LOV.D === F && !F.had && (LOV.faze == 'plizi' || LOV.faze == 'vypad'),
      ma = !!((F.labCil || lovi) && !F.utek && !F.chycen && scena && scena.chovani != 'postoj');
    m.zasek = ma && b && vzdal(b.p, F.p) < 0.2 * F.rych * (OKNO / 10) ? m.zasek + 0.1 : 0;
    m.nejZasek = Math.max(m.nejZasek, m.zasek);
    m.nejV = Math.max(m.nejV, F.v);
    m.yMax = Math.max(m.yMax, F.p[1]);
    m.hloubka = Math.max(m.hloubka, F.kap && KOLI && dotykU(F, 0) ? -DOU.m : 0);
    m.stopa.push({ p: [...F.p], v: F.v, zasek: m.zasek });
    if (m.stopa.length > STOPA) m.stopa.shift();
  };

  // ---- krok zpět: posledních pět vteřin stavu. Kopíruje se jen život, sítě, korály a modely zůstávají společné
  const KOLEM = [],
    KOLEM_MAX = 300;
  const klon = (o, m) => {
    if (o === null || typeof o != 'object') return o;
    if (m.has(o)) return m.get(o);
    if (ArrayBuffer.isView(o)) {
      const c = o.slice();
      m.set(o, c);
      return c;
    }
    const pole = Array.isArray(o);
    if (!pole && Object.getPrototypeOf(o) !== Object.prototype) return o;
    const c = pole ? new Array(o.length) : {};
    m.set(o, c);
    for (const k in o) {
      // počítaná vlastnost (poloha kořisti) musí zůstat počítaná, opsaná hodnota by se už nehýbala
      const g = !pole && k == 'p' && Object.getOwnPropertyDescriptor(o, k).get;
      if (g) Object.defineProperty(c, k, { get: g, enumerable: true, configurable: true });
      else c[k] = k == 'd' ? o[k] : klon(o[k], m);
    }
    return c;
  };
  const spolecne = () => new Map([...KOR, ...DIRY, ...PEVNE, ...KORYSI, SAS, STAN, scena].filter(Boolean).map((o) => [o, o]));
  // Drobní živočichové, plankton a medúzy losují ze stejné řady jako ryby, proto se vrací i oni. Ryby si na ně drží odkazy (co právě loví),
  // takže objekty zůstávají a vrací se jen jejich obsah.
  const PEVNE = [JEZCI, PLZI, ROJE, SMECKY, SMECKY.flatMap((h) => h.M), LILIE].flat(),
    CERVICI = CERVI.flatMap((g) => g.w),
    KORYSI = ROJE.flatMap((r) => r.K), // je jich přes pět set, proto jen čísla
    KRATKE = [JISK, VIRY, PRACH],
    drobStav = (m) => {
      const n = new Float64Array(CERVICI.length * 2 + KORYSI.length * 8);
      let i = 0;
      for (const w of CERVICI) ((n[i++] = w.s), (n[i++] = w.e));
      for (const { o, v, c, s } of KORYSI) for (const x of [o[0], o[1], o[2], v[0], v[1], v[2], c, s]) n[i++] = x;
      return {
        n,
        x: klon([cervDen, plasi, medDluh, NEPO, VZAC, DOTEK, VOLA], m),
        pevne: PEVNE.map((o) => {
          const c = { ...o };
          for (const k in c) if (k != 'K' && (Array.isArray(c[k]) || ArrayBuffer.isView(c[k]))) c[k] = klon(c[k], m);
          return c;
        }),
        kratke: klon(KRATKE, m),
      };
    },
    drobVrat = ({ n, x, pevne, kratke }) => {
      let i = 0;
      for (const w of CERVICI) ((w.s = n[i++]), (w.e = n[i++]));
      for (const k of KORYSI) {
        k.o = [n[i++], n[i++], n[i++]];
        k.v = [n[i++], n[i++], n[i++]];
        k.c = n[i++];
        k.s = n[i++];
      }
      [cervDen, plasi, medDluh, NEPO, VZAC, DOTEK, VOLA] = x;
      pevne.forEach((o, i) => {
        for (const k in PEVNE[i]) if (!(k in o)) delete PEVNE[i][k]; // co do té chvíle ještě nebylo
        Object.assign(PEVNE[i], o);
      });
      kratke.forEach((S, i) => KRATKE[i].splice(0, KRATKE[i].length, ...S));
    };
  const uloz = () => {
    const m = spolecne(),
      F = vsechny();
    KOLEM.push({
      s: klon(
        { RYBY, HEJNA, ZRNA, DROBKY, LOV, MUR, HOST, KLI, HON, AKCE, LAKA, EKO, x: [lovT, lovChci, kliT, honT, akceT, krytT, murDluh, krokN, BOUR, T, TK, sR, kroku, rybCislo] },
        m,
      ),
      d: drobStav(m),
      m: F.map((f) => [m.get(f), { ...mereni(f), stopa: [...mereni(f).stopa] }]),
    });
    if (KOLEM.length > KOLEM_MAX) KOLEM.shift();
  };
  const zpet = () => {
    const u = KOLEM.pop();
    if (!u) return false;
    const { s } = u;
    for (const [a, b] of [[RYBY, s.RYBY], [HEJNA, s.HEJNA], [ZRNA, s.ZRNA], [DROBKY, s.DROBKY]]) a.splice(0, a.length, ...b);
    ({ LOV, MUR, HOST, KLI, HON, AKCE, LAKA, EKO } = s);
    [lovT, lovChci, kliT, honT, akceT, krytT, murDluh, krokN, BOUR, T, TK, sR, kroku, rybCislo] = s.x;
    drobVrat(u.d);
    for (const [f, m] of u.m) MERENE.set(f, m);
    return true;
  };

  // ---- jeden pevný krok života; stejně počítá čas i tests/live-reef.mjs
  const zivot = (dt) => (ZAZN ? prehraj(dt) : scena ? labZivot(dt) : zivot0(dt));
  const krokLab = (pamatuj = true) => {
    if (pamatuj) uloz();
    T += KROK;
    TK += KROK;
    zivot(KROK);
    if (++kroku % 6 == 0) for (const F of vsechny()) zmer(F);
  };
  const LAB_OKNO = [461, 480]; // plátno, jaké vyjde v tests/live-reef.mjs; ryby se rozhodují i podle toho, co je v záběru
  // přetočení se počítá ve stejně velkém okně a v plné kvalitě jako v Node, jinak by se ryby rozhodly jinak
  let zbyvaSkok = Math.round(cis('skok', 0) * 60);
  const skokem = (nejvys = Infinity) => {
    const kon = performance.now() + nejvys,
      [w, h, rez] = [cv.width, cv.height, REZ];
    [cv.width, cv.height] = LAB_OKNO;
    REZ = REZIMY.plna.S[0];
    kamera();
    while (zbyvaSkok > 0) {
      krokLab(--zbyvaSkok < KOLEM_MAX);
      if (performance.now() > kon) break;
    }
    REZ = rez;
    cv.width = w;
    cv.height = h;
    kamera();
  };

  const najdi = (id) =>
    id == null || id === ''
      ? null
      : vsechny().find((F) => (isNaN(+id) ? F.n == id : F.cislo == +id)) || (id == 'murena' && MUR ? { p: MUR.hl, f: MUR.f, v: 0, dl: 12, n: 'murena' } : null);
  LAB = {
    postav,
    krok: krokLab,
    zpet,
    skoc: (s) => {
      zbyvaSkok = Math.round(s * 60);
      skokem();
    },
    vsechny,
    mereni,
    najdi,
    nahraj,
    // jestli je útes na obrazovce celý (skládá se po dílech)
    get vykresleno() {
      return !!vrstvy().length && !prace;
    },
    // namíří a přiblíží obraz na zvíře tak, aby cm zabralo podil šířky (scripts/lab-sheet.mjs)
    lupa: (id, cm, podil = 0.7) => {
      const F = najdi(id) || HOST,
        c = F && F.MF ? [...F.MF.slice(12, 15)] : F ? F.p : [-5.5, -2.5, 0];
      H.delete('lupa');
      kamera();
      const w = VP[3] * c[0] + VP[7] * c[1] + VP[11] * c[2] + VP[15],
        [x, y] = [0, 1].map((i) => (VP[i] * c[0] + VP[4 + i] * c[1] + VP[8 + i] * c[2] + VP[12 + i]) / w);
      H.set('lupa', [x, y, mez(0.5, 12, (podil * 2 * TGX * w) / cm)].map((v) => v.toFixed(4)).join());
      kamera();
    },
    // [čas záznamu v ms, záznam], když se nějaký přehrává
    get zaznam() {
      return ZAZN && [casZaznamu() * 1000, ZAZN];
    },
    // korály a skála postavené scény pro záznamník, ať je v přehrání, o co se ryba zasekla; celý útes = null
    get prostredi() {
      return scena && !ZAZN ? new URLSearchParams({ skala: +scena.skala, koral: scena.koral }).toString() : null;
    },
    get scena() {
      return scena;
    },
    get kroku() {
      return kroku;
    },
  };
  window.UTES_LAB = LAB; // pro skripty, které laboratoř řídí zvenku
  UVOD = false;
  const jeReziser = H.get('lab') == 'reziser';
  if (H.has('lab') && !jeReziser) postav(H);
  labOvladani(jeReziser, { skokem, zbyva: () => zbyvaSkok, uloz, zpet, krokLab, vsechny, mereni, najdi, scena: () => scena, stred: () => stred, KROK });
}

// ---------- ovládání laboratoře: lišta, klávesy, kreslení pomůcek přes obraz a záběry filmu
function labOvladani(jeReziser, N) {
  const { KROK } = N,
    LADI = new Set((H.get('debug') || '').split(',').filter(Boolean)),
    sleduj = H.get('sleduj');
  let pauza = H.has('pauza'),
    rychlost = mez(0.1, 10, cis('tempo', 1)),
    ceka = 0; // nasčítaný čas, který ještě neudělal celý krok

  // ---- lišta
  const st = document.createElement('style');
  st.textContent =
    '#lab-c{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60}' +
    '#lab-m{position:fixed;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));z-index:98;max-width:min(560px,calc(100vw - 16px));box-sizing:border-box;padding:8px 10px;border-radius:12px;background:rgba(3,18,28,.86);color:#d7eef4;font:12px/1.35 ui-monospace,Menlo,monospace;touch-action:manipulation}' +
    '#lab-m .r{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#lab-m output{min-width:4.5ch}#lab-m pre{margin:6px 0 0;white-space:pre-wrap;font:inherit}' +
    '#lab-m button{font:600 14px/1 system-ui;min-width:44px;min-height:40px;padding:6px 10px;border:0;border-radius:8px;background:rgba(215,238,244,.16);color:inherit;cursor:pointer}' +
    '#lab-m button[aria-current=true]{background:#78d2e2;color:#03121c}#lab-m button:disabled{opacity:.35}#lab-m .z{flex-wrap:nowrap;overflow-x:auto;margin-top:6px;padding-bottom:4px}#lab-m .z>*{flex:none}#lab-m textarea[hidden]{display:none}#lab-m textarea{box-sizing:border-box;width:100%;height:64px;margin-top:6px;font:16px/1.3 ui-monospace,Menlo,monospace}#lab-m input{width:120px}';
  document.head.append(st);
  const box = document.createElement('div');
  box.id = 'lab-m';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', tx('lab.title'));
  box.innerHTML =
    `<div class="r"><button id="lab-z" aria-label="${tx('lab.back')}">⏴</button><button id="lab-p"></button><button id="lab-v" aria-label="${tx('lab.forward')}">⏵</button>` +
    `<input id="lab-r" type="range" min="-1" max="1" step="0.05" aria-label="${tx('lab.speed')}"><output id="lab-o"></output>` +
    `<button id="lab-k">${tx('lab.copy')}</button>${jeReziser ? '<button id="lab-j">CZ/EN</button>' : ''}</div><div id="lab-s" class="r z" hidden></div>${H.get('lab') == 'zaznam' ? `<textarea id="lab-x" placeholder="${tx('lab.paste')}" aria-label="${tx('lab.paste')}"></textarea>` : ''}<pre id="lab-t"></pre>`;
  document.body.append(box);
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel']) box.addEventListener(e, (x) => x.stopPropagation());
  const $ = (i) => document.getElementById(i),
    lista = () => {
      $('lab-p').textContent = pauza ? '▶' : '⏸';
      $('lab-p').setAttribute('aria-label', tx(pauza ? 'lab.play' : 'lab.pause'));
      $('lab-r').value = Math.log10(rychlost);
      $('lab-o').textContent = (rychlost < 1 ? rychlost.toFixed(1) : +rychlost.toFixed(1)) + '×';
    };
  const prepni = () => {
      pauza = !pauza;
      ceka = 0;
      if (typeof FILM_BEZI != 'undefined' && FILM_BEZI) pauza ? REZISER.pozastav() : REZISER.pokracuj();
      lista();
    },
    vpred = () => {
      if (!pauza) prepni();
      if (jeReziser) return skocNaZaber(vedle(1));
      N.krokLab();
    },
    vzad = () => {
      if (!pauza) prepni();
      if (jeReziser) return skocNaZaber(vedle(-1));
      N.zpet();
    };
  $('lab-p').onclick = prepni;
  $('lab-v').onclick = vpred;
  $('lab-z').onclick = vzad;
  $('lab-r').oninput = (e) => {
    rychlost = 10 ** +e.target.value;
    lista();
  };
  // adresa téhle chvíle: stejné semeno a přetočení sem
  const adresaTed = () => {
    const q = new URLSearchParams(kotva);
    q.set('semeno', SEMENO);
    if (jeReziser) q.set('zaber', zaberTed);
    else q.set('skok', (LAB.kroku / 60).toFixed(2));
    return location.href.split('#')[0] + '#' + decodeURIComponent(q.toString());
  };
  $('lab-k').onclick = async () => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(adresaTed());
    } catch (e) {
      const x = document.createElement('textarea');
      x.value = adresaTed();
      x.style.cssText = 'position:fixed;opacity:0;user-select:text;-webkit-user-select:text';
      document.body.append(x);
      x.select();
      ok = document.execCommand('copy');
      x.remove();
    }
    $('lab-k').textContent = tx(ok ? 'lab.copied' : 'lab.copyFailed');
    setTimeout(() => ($('lab-k').textContent = tx('lab.copy')), 2000);
  };
  addEventListener(
    'keydown',
    (e) => {
      if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.key != ' ') return;
      const f = { ' ': prepni, '.': vpred, ',': vzad }[e.key];
      if (!f) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      f();
    },
    true,
  );
  if (!WEB) addEventListener('hashchange', () => location.reload()); // na webu to dělá core.js

  if ($('lab-x'))
    $('lab-x').oninput = (e) => {
      if (!e.target.value) return;
      e.target.hidden = LAB.nahraj(e.target.value);
      e.target.value = '';
      e.target.placeholder = tx('lab.noRecording');
      e.target.blur();
    };

  // ---- záběry filmu: spustí se kopie scénáře, která začíná vybraným záběrem; scénář ani režisér se nemění
  const FILM = jeReziser && FILM_SCENARE.scenare.find((s) => s.id == (H.get('film') || 'jeden-den')),
    ZABERY = FILM ? FILM.sceny.flatMap((s, i) => s.zabery.map((z, j) => ({ i, j, s, z, n: z.cislo ?? +String(z.id).replace(/\D/g, '') }))) : [];
  let zaberTed = 0,
    chceZaber = 0;
  const vedle = (o) => ZABERY[mez(0, ZABERY.length - 1, ZABERY.findIndex((q) => q.n == zaberTed) + o)].n;
  function skocNaZaber(n) {
    const q = ZABERY.find((x) => x.n == n);
    if (!q) return false;
    // první záběr nemá na co navázat, kamera proto začne ze svého místa
    const prvni = { ...q.z, ...(q.z.kamera && { kamera: { ...q.z.kamera, navazuje: false } }) };
    REZISER.spust({ ...FILM, sceny: [{ ...q.s, zabery: [prvni, ...q.s.zabery.slice(q.j + 1)] }, ...FILM.sceny.slice(q.i + 1)] });
    zaberTed = n;
    pauza = false;
    const u = new URLSearchParams(kotva);
    u.set('zaber', n);
    history.replaceState(null, '', '#' + decodeURIComponent(u.toString()));
    lista();
    return true;
  }
  LAB.zaber = skocNaZaber;
  LAB.zabery = ZABERY.map((q) => ({ cislo: q.n, id: q.z.id, sekund: q.z.sekund, scena: q.s.id }));
  // film bez kreslení, pro obrázkový scénář (scripts/film-storyboard.mjs)
  LAB.film = (s) => {
    for (let i = Math.round(s * 30); i > 0; i--) {
      const m = filmKrok(1 / 30);
      T += m / 30;
      TK += m / 30;
      for (let r = m / 30; r > 1e-4; r -= KROK) krokZivota(Math.min(r, KROK));
    }
  };
  if (jeReziser) {
    const s = $('lab-s');
    s.hidden = false;
    let scena = null;
    for (const n of [...new Set([...LAB_ZABERY, ...ZABERY.map((q) => q.n)])].sort((a, b) => a - b)) {
      const q = ZABERY.find((x) => x.n == n),
        b = document.createElement('button');
      if (q && q.s !== scena) {
        scena = q.s;
        const h = document.createElement('span');
        h.textContent = scena.nazev ? scena.nazev[JAZYK] || scena.nazev.cs : scena.id;
        h.style.cssText = 'opacity:.75;padding-left:6px';
        s.append(h);
      }
      b.textContent = n;
      b.dataset.n = n;
      b.setAttribute('aria-label', tx(q ? 'lab.shot' : 'lab.noShot', { n }));
      b.disabled = !q;
      b.onclick = () => skocNaZaber(n);
      s.append(b);
    }
    $('lab-j').onclick = () => {
      try {
        localStorage.setItem('utes-jazyk', JAZYK == 'cs' ? 'en' : 'cs');
      } catch (e) {}
      location.reload();
    };
    chceZaber = +H.get('zaber') || (ZABERY[0] || {}).n;
  }

  // ---- pomůcky přes obraz
  const pl = document.createElement('canvas');
  pl.id = 'lab-c';
  document.body.append(pl);
  const c = pl.getContext('2d');
  const naObraz = (p) => {
    const m = VP,
      w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return w < NEAR
      ? null
      : [
          ((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w / 2 + 0.5) * PL.w,
          (0.5 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w / 2) * PL.h,
          PL.h / (2 * TGY * w), // bodů na centimetr
        ];
  };
  const cara = (a, b, barva, sipka = true) => {
      const p = naObraz(a),
        q = naObraz(b);
      if (!p || !q) return;
      c.strokeStyle = barva;
      c.beginPath();
      c.moveTo(p[0], p[1]);
      c.lineTo(q[0], q[1]);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (sipka && l > 6) {
        const x = (q[0] - p[0]) / l,
          y = (q[1] - p[1]) / l;
        c.moveTo(q[0] - x * 6 - y * 4, q[1] - y * 6 + x * 4);
        c.lineTo(q[0], q[1]);
        c.lineTo(q[0] - x * 6 + y * 4, q[1] - y * 6 - x * 4);
      }
      c.stroke();
    },
    kruh = (p, r, barva, plny = false) => {
      const q = naObraz(p);
      if (!q) return;
      c.beginPath();
      c.arc(q[0], q[1], Math.max(1, r * q[2]), 0, 6.2832);
      if (plny) {
        c.fillStyle = barva;
        c.fill();
      } else {
        c.strokeStyle = barva;
        c.stroke();
      }
    };
  // skutečné body větví korálu, řídce; ukážou, o kolik se od nich liší koule, kterou ryby obeplouvají
  const VETVE = new WeakMap(),
    vetve = (k) => {
      let b = VETVE.get(k);
      if (b && b.v == k.v) return b.B;
      const u = k.jm == 'koral' ? DATA.koral : DATA.tv[k.jm],
        d = new DataView(u.buffer, u.byteOffset),
        n = d.getUint32(0, true),
        mer = d.getFloat32(8, true) / 32767,
        M = k.M;
      b = { v: k.v, B: [] };
      for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 500))) {
        const [x, y, z] = [0, 2, 4].map((o) => d.getInt16(20 + i * 20 + o, true) * mer);
        b.B.push([0, 1, 2].map((j) => M[j] * x + M[4 + j] * y + M[8 + j] * z + M[12 + j]));
      }
      VETVE.set(k, b);
      return b.B;
    };
  function kresliPomucky(S, V) {
    const w = Math.round(PL.w * devicePixelRatio),
      h = Math.round(PL.h * devicePixelRatio);
    if (pl.width != w || pl.height != h) {
      pl.width = w;
      pl.height = h;
      pl.style.width = PL.w + 'px';
      pl.style.height = PL.h + 'px';
    }
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    c.clearRect(0, 0, PL.w, PL.h);
    if (!VP) return;
    c.lineWidth = 1.5;
    if (LADI.has('sdf')) {
      // řez vzdáleností k překážce v hloubce sledované ryby: červená uvnitř, žlutá do 5 cm, modrá volno
      const F = S || V[0],
        o = F ? F.p : N.stred();
      CIZI = true;
      for (let y = -30; y <= 30; y += 2.5)
        for (let x = -45; x <= 45; x += 2.5) {
          const p = [o[0] + x, o[1] + y, o[2]],
            d = odstup(...p);
          if (d > 14) continue;
          kruh(p, 0.35, d < 0 ? 'rgba(255,70,60,.9)' : d < 5 ? 'rgba(255,205,60,.8)' : 'rgba(90,170,255,.45)', true);
        }
    }
    if (LADI.has('hitbox')) {
      for (const k of KOR)
        if (k.v && k.jm != 'sasanka' && (!S || vzdal(k.p, S.p) < 45)) for (const b of vetve(k)) kruh(b, 0.12, 'rgba(120,255,160,.7)', true);
      for (const k of KUL) if (!S || vzdal(k, S.p) < 45) kruh(k, k[3], 'rgba(255,255,255,.55)');
      for (const F of S ? [S] : V)
        if (F.kap) for (let i = 0; i < F.kap.n; i++) kruh([0, 1, 2].map((j) => F.p[j] + F.kap.B[i * 4 + j]), Math.max(0.15, F.kap.B[i * 4 + 3]), 'rgba(255,150,220,.8)');
    }
    if (LADI.has('stopa'))
      for (const F of S && S.cislo ? [S] : V) {
        const B = N.mereni(F).stopa;
        for (let i = 1; i < B.length; i++) {
          const k = Math.min(1, B[i].v / Math.max(1, F.rych)); // červená stojí, zelená pluje, jak má
          c.globalAlpha = 0.25 + (0.75 * i) / B.length;
          cara(B[i - 1].p, B[i].p, B[i].zasek ? '#ff3b30' : `hsl(${Math.round(120 * k)} 90% 60%)`, false);
        }
        c.globalAlpha = 1;
      }
    if (LADI.has('vektory'))
      for (const F of S && S.cislo ? [S] : V) {
        if (F.maly && !S) continue;
        const cil = F.labCil || F.cil;
        if (cil) cara(F.p, cil, 'rgba(120,210,226,.6)');
        cara(F.p, posun(F.p, F.f, Math.max(2, F.v)), '#7dff9b'); // rychlost
        if (F.vy !== undefined) cara(F.p, posun(F.p, [Math.cos(F.vy) * Math.cos(F.vp || 0), Math.sin(F.vp || 0), Math.sin(F.vy) * Math.cos(F.vp || 0)], F.dl), '#ffd23c'); // kam se rozhodla zatočit
        if (F.od && Math.hypot(...F.od) > 0.3) cara(F.p, posun(F.p, F.od, 2), '#ff7ad1'); // co ji odtlačuje
        if (F.dr && Math.hypot(...F.dr) > 0.3) cara(F.p, posun(F.p, F.dr, 2), '#ff9d3c'); // vyhýbání
        if (F.ujizd) cara(F.p, posun(F.p, F.ujizd.s, F.dl * 1.5), '#ff3b30'); // couvá ze zaseknutí
      }
    if (S && S.cislo) kruh(S.p, S.dl * 0.9, '#fff');
    // dotyky ze záznamu: kroužek na místě prstu, 0,4 s dozní
    if (LAB.zaznam) {
      const [ms, D] = LAB.zaznam;
      let klavesy = '';
      for (const [kdy, typ, x, y] of D.vstupy) {
        const s = (ms - kdy) / 400;
        if (s < 0 || s > 1) continue;
        if (typ == 'key') {
          klavesy += ' ' + x;
          continue;
        }
        c.globalAlpha = 1 - s;
        c.strokeStyle = typ == 'move' ? '#78d2e2' : '#ffd23c';
        c.beginPath();
        c.arc(x * PL.w, y * PL.h, typ == 'move' ? 8 : 20, 0, 6.2832);
        c.stroke();
      }
      c.globalAlpha = 1;
      if (klavesy) {
        c.fillStyle = '#ffd23c';
        c.font = '600 20px system-ui';
        c.fillText(klavesy, 20, PL.h - 24);
      }
    }
  }

  let kresleno = 0;
  const popis = (S) => {
    if (performance.now() - kresleno < 150) return;
    kresleno = performance.now();
    const R = [tx('lab.state', { t: T.toFixed(2), semeno: LAB.zaznam ? LAB.zaznam[1].semeno : SEMENO, fps: FPS || Math.round(1000 / hz) })];
    if (LAB.zaznam) {
      const [ms, D] = LAB.zaznam,
        s = D.snimky.filter((x) => Math.abs(x[0] - ms) < 500);
      R.push(tx('lab.recording', { t: (ms / 1000).toFixed(1), z: D.delka.toFixed(1), fps: s.length ? Math.round(1000 / (s.reduce((a, x) => a + x[1], 0) / s.length)) : '-' }));
    }
    if (N.zbyva() > 0) R.push(tx('lab.skipping', { s: ((LAB.kroku + N.zbyva()) / 60).toFixed(0) }));
    if (N.scena() && N.scena().neznam.length) R.push(tx('lab.unknown', { co: N.scena().neznam.join(' ') }));
    if (S && S.cislo) {
      const m = N.mereni(S);
      R.push(`#${S.cislo} ${S.n}/${S.po.stav} · ${S.v.toFixed(1)} cm/s · [${S.p.map((v) => v.toFixed(1))}]${m.zasek ? ' · ' + tx('lab.stuck', { s: m.zasek.toFixed(1) }) : ''}`);
    }
    if (jeReziser) {
      const s = REZISER.stav();
      if (s.zaberId) {
        R.push(`${s.scenaId} / ${s.zaberId} · ${s.zaberT.toFixed(1)} s`);
        zaberTed = (ZABERY.find((q) => q.z.id == s.zaberId) || {}).n || zaberTed;
      }
      for (const b of $('lab-s').querySelectorAll('button')) {
        const ted = +b.dataset.n == zaberTed;
        if (ted && b.getAttribute('aria-current') != 'true') b.scrollIntoView({ block: 'nearest', inline: 'center' });
        b.setAttribute('aria-current', ted);
      }
    }
    $('lab-t').textContent = R.join('\n');
  };

  // ---- hlavní smyčka: život jde po pevných krocích, původní krok() už jen hýbe kamerou a kreslí
  const krok0 = krok,
    zmrazeno = () => {};
  krok = (dt) => {
    if (N.zbyva() > 0) {
      N.skokem(120);
      okno = []; // dlouhé snímky při přetáčení nesmí ubrat kvalitu
      hzR = [];
      return popis(null);
    }
    if (chceZaber) {
      const n = chceZaber;
      chceZaber = 0;
      skocNaZaber(n);
    }
    if (typeof FILM_BEZI != 'undefined' && FILM_BEZI) {
      krok0(Math.min(0.05, dt * rychlost));
      return popis(null);
    }
    if (!pauza) {
      ceka = Math.min(ceka + dt * rychlost, 0.5);
      const kon = performance.now() + 40;
      for (; ceka >= KROK - 1e-9; ceka -= KROK) {
        N.krokLab();
        if (performance.now() > kon) ceka = 0;
      }
    }
    const S = N.najdi(sleduj);
    if (S) {
      kam.cy = mez(DOLE, NAHORE, S.p[1] + 2.5);
      kam.cx = mez(-1, 1, (S.p[0] + 5) / 25);
    }
    if (LAB.zaznam) {
      const [ms, D] = LAB.zaznam,
        k = D.kamera.findLast((x) => x[0] <= ms) || D.kamera[0];
      if (k && Array.isArray(k[1])) {
        if (VOLNA_POZA()) VOLNA_POZA(null);
        [kam.x, kam.y] = [kam.cx, kam.cy] = k[1];
      }
      else if (k) VOLNA_POZA(k[1]);
    }
    // kreslení nesmí změnit čas ani náhodu života
    const z = [T, TK, sR],
      zivot = krokZivota;
    krokZivota = zmrazeno;
    krok0(dt);
    krokZivota = zivot;
    [T, TK, sR] = z;
    kresliPomucky(S, N.vsechny());
    popis(S || N.vsechny()[0]);
  };
  lista();
}
