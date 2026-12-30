// ---------- dravci: kanic číhá u skály, perutýn se plíží s roztaženými ploutvemi, kranas přilétá z volné vody a muréna vyráží z díry
// Lov je vždy jen jeden. Dravec si vybere jednu rybu, tu sleduje a zaútočí; o výsledku rozhoduje, jestli kořist zareaguje včas.
const DRUHY_D = {
  kanic: { od: 20, dva: 80, e: 'kan', uspech: 0.45, chut: { anthias: 0.8, drobna: 0.2 }, jm: 'Kanic' },
  perutyn: {
    od: 16,
    dva: 48,
    e: 'per',
    uspech: 0.72,
    chut: { anthias: 0.5, drobna: 0.4, bleskova: 0.4 },
    jm: 'Perutýn',
  },
  kranas: { od: 34, dva: 90, e: 'kra', uspech: 0.42, chut: { drobna: 0.75, anthias: 0.35 }, jm: 'Kranas' },
  murena: {
    od: 26,
    dva: 1e9,
    e: 'mur',
    uspech: 0.55,
    chut: { drobna: 0.5, anthias: 0.5, bleskova: 0.4 },
    jm: 'Muréna',
  },
};
const DR_ST = H.get('lov'); // #lov=kanic: ten dravec loví pořád dokola, #lov=vse kterýkoli
let lovT = DR_ST ? 1.5 : 35,
  lovChci = null,
  popT = 0,
  samT = 0;
const tedLovi = (F) => LOV && (LOV.D === F || LOV.K === F),
  hejnoJ = (j) => HEJNA.find((h) => h.j == j),
  tlamaP = (F) => posun(F.p, F.f, cenich(F)),
  schovany = (F) => !F.host && RYBY.indexOf(F) >= zobrazenych(); // vypnutý posuvníkem Počet ryb
function dravciOsad() {
  LOV = null;
  MUR = null;
  if (H.has('prehlidka')) return;
  const n = DNU,
    pr = (j, o) => RYBY.push(nova(j, { drav: 1, ...o }));
  if (n >= 16) pr('perutyn', { pasmo: [-46, 6], rych: 3.4, p: [-22, -16, 14], k: 0.95 });
  if (n >= 20) pr('kanic', { pasmo: [-40, 8], rych: 5, p: [-24, -4, 16] });
  if (n >= 34) pr('kranas', { pasmo: [-90, 20], rych: 14, mimo: true, p: [-100, 0, -40], pt: 60 + rn() * 60 });
  if (n >= 260) pr('perutyn', { pasmo: [-104, -58], rych: 3.2, p: [-20, -80, 10], k: 0.85, druhy: 1 });
  if (n >= 400) pr('kanic', { pasmo: [-96, -44], rych: 4.8, p: [-22, -66, 12], k: 0.82, druhy: 1 });
  if (n >= 520) pr('kranas', { pasmo: [-90, 20], rych: 14, mimo: true, k: 0.9, druhy: 1, p: [-104, 4, -44], pt: 60 });
  if (n >= 26 && DIRY.length) MUR = murNova(0);
  for (const F of RYBY)
    if (F.drav && !F.mimo) {
      const s = stanoviste(F);
      if (s) {
        F.sta = s;
        F.p = [...s.p];
        priprav(F);
        F.yaw = F.vy = s.yaw;
      }
      if (vNoci() && F.n == 'kanic') {
        F.ukr = ukryt(F);
        F.p = [...F.ukr.p];
        F.usnul = true;
        F.spi = 1;
      }
    }
  for (const h of HEJNA) while (h.F.length > Math.max(3, Math.round(h.M * EKO.n[POPJ[h.j]]))) h.F.pop();
}
// ---- kolik jich žije: početnost druhů počítá ekosystém, tady se podle ní rodí a mizí skutečné ryby
const POPJ = { drobna: 'c', anthias: 'a', bleskova: 'h' };
function populaceKrok(dt) {
  if (typeof osaProhlizi == 'function' && osaProhlizi()) return;
  for (const h of HEJNA) for (const F of h.F) if (F.kc) F.k = Math.min(F.kc, F.k + (dt * F.kc) / 420);
  if ((popT -= dt) > 0) return;
  popT = 1.6;
  for (const h of HEJNA) {
    const x = POPJ[h.j];
    if (!x) continue;
    h.F = h.F.filter((F) => !(F.pryc && F.mimo));
    const c = Math.round(h.M * EKO.n[x]),
      z = h.F.filter((F) => !F.pryc).length;
    if (c > z && h.V) {
      // mladá rybka přiteče z volné vody jako larva a na útesu doroste
      const F = hejnuNova(h, h.j);
      F.kc = F.k;
      F.k *= 0.42;
      F.p = [-93, mez(-110, 20, h.V.p[1]), -40];
      F.por = rn() * 0.5;
      h.F.push(F);
      ekoUdalost('prichod', F, h.j, F.p, 0.4);
    } else if (c < z - 1 && !h.kryt) {
      const F = h.F.filter((F) => !F.pryc && !F.hrdina && !tedLovi(F)).at(-1);
      if (F) {
        F.pryc = true;
        F.por = 9;
        if (typeof creatureLeave == 'function') creatureLeave(F);
      }
    }
    // u anthias vede hejno jeden samec; když zmizí, změní se v něj největší samice
    if (h.j == 'anthias' && z > 3 && !h.F.some((F) => F.n == 'anthiasM')) {
      if ((samT += 1.6) > 45) {
        const F = h.F.filter((F) => !F.hrdina && !tedLovi(F)).sort((a, b) => b.k - a.k)[0];
        if (F && (!vidiSe(F) || samT > 120)) {
          F.n = 'anthiasM';
          F.d = druhR('anthiasM');
          F.k = 0.95;
          F.kc = 1.05;
          F.dl = 6.6 * F.d.vel;
          samT = 0;
        }
      }
    } else samT = 0;
  }
  // mladí bodloci: přibývají, když je býložravců přebytek, a jsou snadnou kořistí
  const M = RYBY.filter((F) => F.mlade),
    c = DNU < 12 ? 0 : mez(0, 2, Math.round((EKO.n.b - 1) * 7));
  if (c > M.length) {
    const F = nova('zluty', { mlade: 1, k: 0.4 + rn() * 0.08, pasmo: [-50, 14], rych: 5.5, p: [-93, -8, -38] });
    RYBY.splice(1, 0, F);
  } else if (c < M.length && !tedLovi(M[0])) {
    M[0].pryc = 1;
    if (typeof creatureLeave == 'function') creatureLeave(M[0]);
  }
  for (const F of M) if (F.pryc && F.mimo) RYBY.splice(RYBY.indexOf(F), 1);
}
// ---- kde se zdržují: kout u skály, před kterým je volno
function stanoviste(F) {
  let b = null,
    yaw = 0,
    bs = -1e9;
  for (let i = 0; i < 260; i++) {
    const a = ANK[(rn() * ANK.length) | 0];
    if (a.p[1] < F.pasmo[0] || a.p[1] > F.pasmo[1] || a.p[2] < -20 || a.n[2] < 0 || Math.abs(a.p[0] + 2) > 20) continue;
    const p = posun(a.p, a.n, F.dl * 0.75),
      o = odstup(...p);
    if (o < F.dl * 0.45 || o > F.dl * 1.2 || (SAS.v && vzdal(p, SAS.p) < 15 + F.dl)) continue;
    if (STAN && vzdal(p, STAN.p) < 12 + F.dl * 0.5) continue;
    if (RYBY.some((G) => G !== F && G.drav && G.sta && vzdal(p, G.sta.p) < 26)) continue;
    const l = vzdal(p, F.p),
      s =
        -a.O * 0.5 -
        Math.abs(l - 24) * 0.012 +
        rn() * 0.5 +
        (vObraze(p, 0.75) ? 0.5 : 0) +
        (i % 4 ? 0 : zakryte(p) ? -1.5 : 0.2);
    if (s > bs) {
      const y = p[0] > -2 ? 2.9 + rn() * 0.2 : rn() < 0.5 ? 0.15 + rn() * 0.2 : 2.9;
      if (teloVadi(F, p, y) > 0) continue; // odstup() zná korál jen jako kouli, větve by rybu na místě sevřely
      bs = s;
      b = p;
      yaw = y;
    }
  }
  if (!b || zakryte(b)) return null;
  return { p: b, yaw };
}
// vrací true, když rybu právě vede její život dravce
function zijDravec(F, dt) {
  F.vejir = (F.vejir ?? 0.5) + ((LOV && LOV.D === F ? 1 : 0.55) - (F.vejir ?? 0.5)) * (1 - Math.exp(-dt * 1.5));
  if (LOV && LOV.D === F) {
    lovVed(F, dt);
    pohon(F, dt, 0.6);
    return true;
  }
  F.tlama = Math.max(0, (F.tlama || 0) - dt * 3);
  if (F.n == 'kranas') return (zijKranas(F, dt), true);
  if (F.n == 'kanic' && (F.klient || vNoci())) return zijChovani(F, dt);
  F.ukr = null;
  F.usnul = false;
  F.spi = 0;
  F.st = (F.st ?? 6) - dt;
  if (!F.sta || F.st < 0) {
    F.sta = stanoviste(F) || F.sta;
    F.st = 22 + rn() * 30;
  }
  if (!F.sta) {
    pluj(F, [-14, (F.pasmo[0] + F.pasmo[1]) / 2, 16], dt, F.rych);
    pohon(F, dt);
    return true;
  }
  const c = F.sta.p.map((v, i) => v + [0.8, 0.5, 0.4][i] * Math.sin(T * (0.3 + i * 0.11) + i)),
    l = vzdal(c, F.p);
  if (l > F.dl * 0.7 + 1) pluj(F, c, dt, mez(1.4, F.rych, 1 + l * 0.25), { kUkolu: 1, tesne: 1 });
  else visi(F, c, F.sta.yaw + 0.12 * Math.sin(T * 0.21), dt, 2, 0.05);
  // dýchá: tlama se slabě otevírá
  F.tlama = Math.max(F.tlama, 0.07 + 0.06 * Math.sin(T * 2.1 + (F.k || 1) * 9));
  pohon(F, dt, 0.5);
  return true;
}
// kranas útesem jen prochází: přilétne z modré vody, projede podél stěny a zmizí
const KRC = [
  [-34, 8, 10],
  [-4, 3, 24],
  [-24, -6, 26],
  [-112, 2, -40],
];
function zijKranas(F, dt) {
  if (F.mimo) {
    if (typeof FILM_BEZI != 'undefined' && FILM_BEZI) return; // do filmu nepozvaný nevpluje
    F.pt -= dt;
    if (F.pt > 0 || vNoci() || UVOD) return;
    const V = RYBY.find((G) => G.n == 'kranas' && G !== F && !G.mimo);
    F.mimo = false;
    F.ry = V ? V.ry + 5 : mez(-84, 12, OKO[1] + (rn() - 0.5) * 16);
    F.p = [-92 - (F.druhy ? 14 : 0), F.ry + 4, -30];
    priprav(F);
    F.yaw = F.vy = 0.45;
    F.v = 12;
    F.kr = 0;
    if (!F.druhy) for (const G of RYBY) if (G.n == 'kranas' && G !== F) G.pt = 0.8;
  }
  const q = KRC[F.kr],
    c = [q[0] - (F.druhy ? 9 : 0), F.ry + q[1] + (F.druhy ? 3 : 0), q[2] - (F.druhy ? 8 : 0)],
    l = pluj(F, c, dt, F.rych, { kUkolu: 1 });
  if (l < 16 && F.kr < 3) F.kr++;
  if (F.kr == 3 && F.p[0] < -88) {
    F.mimo = true;
    F.pt = 130 + rn() * 170;
    if (typeof creatureLeave == 'function') creatureLeave(F);
  }
  pohon(F, dt);
}
// ---- výběr dravce a kořisti
const jeTu = (j) => (j == 'murena' ? !!MUR && EKO.n.mur > 0.3 : RYBY.some((F) => F.n == j && !F.odch && !schovany(F)));
function vyberDravce(kdo) {
  const noc = L.noc || 0,
    sero = noc > 0.15 && noc < 0.85,
    V = [];
  for (const F of [...RYBY.filter((F) => F.drav), ...(MUR ? [MUR] : [])]) {
    const j = F.had ? 'murena' : F.n;
    if (F.had && !kdo) continue; // za kořistí nechodí, sama jen číhá: murCiha
    if (
      (kdo && j != kdo) ||
      F.odch ||
      F.klient ||
      (!F.had && schovany(F)) ||
      (F.had && (F.stav != 'dira' || F.zas > 3 || EKO.n.mur < 0.3))
    )
      continue;
    if (j == 'kranas' && (F.druhy || (noc > 0.7 && !kdo))) continue;
    if (j == 'kanic' && vNoci()) continue;
    let s = {
      kanic: 1,
      perutyn: sero ? 1.5 : noc > 0.5 ? 1.2 : 0.45,
      kranas: sero ? 1.2 : 0.7,
      murena: 0.7 + 0.5 * noc,
    }[j];
    if (j != 'kranas') s *= Math.abs((F.had ? F.hl : F.p)[1] - OKO[1]) < pasVidet(24) ? 1 : kdo ? 0.02 : 0;
    if (!kdo) s *= chutLovu(F);
    if (s > 0) V.push([F, s]);
  }
  let x = rn() * V.reduce((a, v) => a + v[1], 0);
  for (const [F, s] of V) if ((x -= s) <= 0) return F;
  return null;
}
// nejosamělejší ryba na okraji hejna: v chumlu se dravec na jednu nesoustředí
function vyberKorist(D, j) {
  const p = D.had ? D.hl : D.mimo ? [-20, OKO[1], 5] : D.p,
    M = RYBY.filter((F) => F.mlade && !F.mimo && !F.odch && vzdal(F.p, p) < 60);
  if (M.length && j != 'perutyn' && rn() < 0.6) return { K: M[0], h: null };
  const S = HEJNA.filter(
    (h) => h.V && DRUHY_D[j].chut[h.j] && vzdal(h.V.p, p) < 95 && h.F.length > 4 && !(h.kryt && !DR_ST),
  ).sort((a, b) => (rn() + 0.3) * DRUHY_D[j].chut[b.j] - (rn() + 0.3) * DRUHY_D[j].chut[a.j]);
  for (const h of S) {
    // vzácnou kořist se nevyplatí hledat: řídké hejno má klid a může se vzpamatovat
    const x = EKO.n[POPJ[h.j]];
    if (!lovChci && !DR_ST && rn() > (1.36 * x * x) / (0.36 + x * x) + 0.1) continue;
    let b = null,
      bs = -1e9;
    for (const F of h.F) {
      if (F.mimo || F.pryc || F.hrdina || F.p[0] < -60) continue;
      const d = h.F.filter((G) => G !== F && !G.mimo)
          .map((G) => vzdal(G.p, F.p))
          .sort((a, b) => a - b),
        s = Math.min(14, d[1] || 14) * 0.5 - vzdal(F.p, p) * 0.12 + (1 - F.k) * 3 + (F.n == 'anthiasM' ? 1 : 0) + rn();
      if (s > bs) {
        bs = s;
        b = F;
      }
    }
    if (b) return { K: b, h };
  }
  return null;
}
function lovZacni(kdo, moznosti = null) {
  const D =
    (moznosti && moznosti.D) ||
    vyberDravce(kdo == 'vse' ? ['kanic', 'perutyn', 'kranas', 'murena'][(rn() * 4) | 0] : kdo);
  if (!D) return false;
  const j = D.had ? 'murena' : D.n,
    k = moznosti && moznosti.K ? { K: moznosti.K, h: moznosti.h ?? moznosti.K.hejno ?? null } : vyberKorist(D, j);
  if (!k) return false;
  const u = DRUHY_D[j].uspech * (1.18 - 0.2 * EKO.k) * (k.K.k < 0.7 ? 1.25 : 1),
    uspech = k.K.hrdina ? false : moznosti && typeof moznosti.uspech == 'boolean' ? moznosti.uspech : rn() < u;
  LOV = {
    D,
    j,
    ...k,
    faze: 'plizi',
    t: 0,
    uspech,
    pokus: 1,
    unikne: (moznosti && moznosti.unikne) || null,
    film: !!(moznosti && moznosti.film),
    vypadByl: false,
  };
  if (j != 'kranas') {
    // kořist se zdrží na dohled od dravce, zbytek hejna se pase kousek dál
    const o =
      (moznosti && moznosti.misto) || (D.had ? posun(posun(DIRY[D.i].p, DIRY[D.i].n, 7), DIRY[D.i].g, 19) : null);
    let m = o;
    if (!m) {
      let bs = -1e9;
      for (let i = 0; i < 40; i++) {
        const a = rn() * 6.283,
          r = 15 + rn() * 9,
          q = [
            mez(-36, 16, D.p[0] + Math.cos(a) * r),
            mez(D.pasmo[0], D.pasmo[1], D.p[1] + (rn() - 0.45) * 9),
            mez(-14, 28, D.p[2] + (D.p[2] > 20 ? (rn() - 0.7) * 8 : 1 + rn() * 7)),
          ],
          v = odstup(...q);
        if (v < 4) continue;
        const s = Math.min(8, v) * 0.15 - vzdal(q, k.K.p) * 0.03 + (vObraze(q, 0.8) ? 1.5 : 0) - (zakryte(q) ? 2 : 0);
        if (s > bs) {
          bs = s;
          m = q;
        }
      }
    }
    LOV.misto = m || posun(D.p, D.f, 16);
    if (k.h) {
      k.h.w = posun(LOV.misto, [-0.55, 0.6, -0.35], 15);
      k.h.t = 16;
      k.h.kryt = null;
    }
  } else if (D.mimo) {
    D.mimo = false;
    D.ry = k.K.p[1];
    D.p = [-92, k.K.p[1] + 6, -26];
    priprav(D);
    D.yaw = D.vy = 0.4;
    D.v = 14;
    for (const G of RYBY) if (G.n == 'kranas' && G !== D && G.mimo && !G.odch) G.pt = 1.2;
  }
  if (LOV.misto)
    for (const F of RYBY)
      if (!F.drav && !F.doma && !F.cist && F.cil && vzdal(F.cil, LOV.misto) < 20 && !F.usk && !F.klient) F.cil = null;
  if (!D.had) D.zas = null;
  k.K.zas = null; // lov přebije otřesení po srážce
  k.K.kor = true;
  return true;
}
function lovKonec(za) {
  if (!LOV) return;
  const { D, K } = LOV;
  // do deníku patří jen skutečný výpad, který nevyšel; úlovek zapisuje snezK a přerušené plížení nikdo neviděl
  if (LOV.vypadByl && !K.snedena) ekoUdalost('lov', D, K, K.p || D.p, 0.6);
  K.kor = false;
  D.sta = null;
  D.cil = null;
  if (D.n == 'kranas') D.kr = 3;
  if (D.had) D.klid = Math.max(za, 40);
  LOV = null;
  lovT = DR_ST ? 7 : za;
}
// ---- jak se lekne hejno: vlna od dravce, rozprsknutí a úprk mezi větve
function lekni(h, p, s) {
  drobLekni(p);
  for (const F of RYBY) if (!F.drav && !tedLovi(F) && vzdal(F.p, p) < 26) vystras(F, 1);
  if (h) {
    for (const F of h.F) if (!tedLovi(F)) vystras(F, mez(0, 1, (50 - vzdal(F.p, p)) / 26));
    h.strach = { p: [...p], t: 0, s };
    h.do = 0;
    if (!h.kryt && rn() < 0.6) krytZacni(h);
  }
  for (const F of RYBY)
    if (!F.drav && !F.doma && !F.cist && !F.klient && !F.usk && !F.mimo && vzdal(F.p, p) < 26 && !tedLovi(F)) {
      F.cil = posun(F.p, norm(F.p.map((v, i) => v - p[i])), 30);
      F.lhuta = 4;
      F.v = Math.max(F.v, 13);
    }
}
// bleskový obrat pryč od útočníka, šikmo stranou, aby zůstala volná cesta
function uhni(K, D) {
  const p = D.had ? D.hl : D.p,
    d = norm(K.p.map((v, i) => v - p[i])),
    s = norm(cross(d, [0, 1, 0.2])),
    o = odstup(...posun(K.p, s, 9)) > odstup(...posun(K.p, s, -9)) ? 1 : -1,
    g = grad(...K.p),
    b = odstup(...K.p) < 9 ? 0.7 : 0;
  K.utek = { t: 0, v: norm([0, 1, 2].map((i) => d[i] * 0.55 + s[i] * o * 0.95 + g[i] * b + (i == 1 ? 0.25 : 0))) };
}
function snezK() {
  const { K, h, D } = LOV;
  if (K.hrdina) {
    uhni(K, D);
    K.chycen = false;
    return;
  }
  ekoUdalost('uloveni', D, K, K.p || D.p, 1);
  K.snedena = true;
  if (typeof creatureUhyn == 'function') creatureUhyn(K);
  if (h) {
    h.F = h.F.filter((F) => F !== K);
    EKO.n[POPJ[h.j]] = Math.max(0.08, EKO.n[POPJ[h.j]] - 1 / h.M);
  } else {
    const i = RYBY.indexOf(K);
    if (i > 0) RYBY.splice(i, 1);
    EKO.n.b = Math.max(0.08, EKO.n.b - 1 / 7);
  }
  const e = DRUHY_D[LOV.j].e;
  EKO.n[e] = Math.min(1.5, EKO.n[e] + 0.01);
  potUber(D, 'hlad', 0.6);
}
function kousni(p, v, moc) {
  zvukJev('kousnuti', p);
  for (let i = 0; i < 12 + 10 * moc; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    DROBKY.push({
      p: posun(p, d, 1.2),
      v: posun(posun(v, d, 9), [0, 1, 0], 0.5),
      t: 0,
      do: 3 + rn() * 4,
      r: 0.035 + 0.035 * rn(),
      c: [1.5, 1.7, 1.8],
      a: 0.95,
      sup: rn() * 9,
    });
  }
  // oblak se táhne za kořistí v cárech, rychle řídne a s hloubkou hnědne
  if (+NAS.krev)
    for (let i = 0; i < 10 + 14 * moc; i++) {
      const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5],
        s = 0.1 + rn() * 1.1;
      DROBKY.push({
        p: posun(p, d, 1.6),
        v: posun(
          v.map((x) => x * s),
          d,
          11,
        ),
        t: 0,
        do: 4 + rn() * 6,
        r: 0.25 + rn() * 0.45,
        rust: 0.5 + rn() * 0.35,
        c: [0.13, 0.007, 0.008],
        a: 0.15 + 0.1 * moc * rn(),
        mlha: 1,
      });
    }
}
// ---- hlavní krok lovu
function lovKrok(dt) {
  populaceKrok(dt);
  for (const h of HEJNA) if (h.strach && (h.strach.t += dt) > 2.4) h.strach = null;
  const klid = !UVOD && !UKAZ && !VOLA && BOUR < 0.75 && !(HOST && HOST.kdo == 'zelva');
  if (!LOV) {
    if (typeof FILM_BEZI != 'undefined' && FILM_BEZI && !lovChci) return;
    if (klid && !lovChci && !DR_ST && murCiha(dt)) return;
    if (!klid && !lovChci) return;
    if ((lovT -= dt) < 0) {
      const ch = lovChci || DR_ST;
      if (lovZacni(ch)) lovChci = null;
      else lovT = ch ? 0.7 : 5;
    }
    return;
  }
  const { D, K, h } = LOV;
  LOV.t += dt;
  const preruseno =
    LOV.faze == 'plizi' &&
    (!klid ||
      D.odch ||
      K.pryc ||
      K.mimo ||
      (h ? !h.F.includes(K) : !RYBY.includes(K)) ||
      LOV.t > (D.n == 'kranas' ? 42 : 30));
  if (preruseno) return lovKonec(12);
  if (D.had) lovMurena(D, K, dt);
}
const faze = (f) => {
  LOV.faze = f;
  LOV.t = 0;
};
// ryba, kterou dravec drží nebo vtahuje do tlamy
function drzRybu(K, p, f, z) {
  K.p = p;
  K.f = f;
  K.k0 = K.k0 || K.k;
  K.k = K.k0 * z;
  K.am = 0.9;
  K.ocas += 0.5;
  K.v = 0;
  K.oo = 0;
  K.oh = 0;
  matice(K);
}
function otoc(F, d, dt, k) {
  F.f = norm(lerp(F.f, d, 1 - Math.exp(-dt * k)));
  const y = Math.atan2(F.f[2], F.f[0]);
  F.om = mez(-2.5, 2.5, uhel(y - F.yaw) / Math.max(dt, 1e-3));
  F.yaw = F.vy = y;
  F.pit = F.vp = Math.asin(mez(-1, 1, F.f[1]));
  F.pr = 0;
  F.dr = [0, 0, 0];
  F.chce = 0;
}
// kanic, perutýn a kranas: plížení, zamíření, výpad, spolknutí
const UTOK = {
  kanic: { plizi: 5.5, blizko: 13, miri: 0.7, v: 125, a: 1100, ot: 13, t: 0.45 },
  perutyn: { plizi: 3.4, blizko: 6.5, miri: 0.9, v: 75, a: 1000, ot: 9, t: 0.24 },
  kranas: { plizi: 24, blizko: 45, miri: 0, v: 135, a: 260, ot: 6.5, t: 1.25 },
};
function lovVed(F, dt) {
  const { K, h, j } = LOV,
    U = UTOK[j],
    u = tlamaP(F),
    k = K.p.map((v, i) => v - F.p[i]),
    l = vzdal(u, K.p),
    d = norm(k);
  if (LOV.faze == 'plizi') {
    F.tlama = Math.max(0, (F.tlama || 0) - dt * 2);
    pluj(F, K.p, dt, j == 'kranas' ? U.plizi : mez(1.6, U.plizi, 1 + l * 0.22), { kUkolu: 1, tesne: 1 });
    const mir = dot(F.f, d),
      dc = Math.hypot(...k);
    if (l < U.blizko + (h ? 0 : 3) && mir > (j == 'kranas' ? 0.6 : 0.78) && LOV.t > 1.2 && F.p[0] > -60)
      faze(U.miri ? 'miri' : 'vypad');
    else if ((l < 5 || dc < U.blizko) && j != 'kranas') {
      // příliš blízko a špatně natočený: počká a dotočí se na místě
      otoc(F, d, dt, 2.4);
      F.v *= Math.exp(-dt * 3);
    }
    if (LOV.faze == 'vypad') vypad(F, U);
    return;
  }
  if (LOV.faze == 'miri') {
    // na okamžik ztuhne, prohne se do S a srovná se na cíl
    otoc(F, d, dt, 3.2);
    F.v += (0.6 - F.v) * (1 - Math.exp(-dt * 4));
    F.p = posun(F.p, F.f, F.v * dt);
    F.oo = 0.75 * ss(0.1, U.miri, LOV.t) * (F.k > 0.9 ? 1 : -1);
    F.am = 0.1;
    if (l > U.blizko * 2.2) return faze('plizi');
    if (LOV.t > U.miri) {
      faze('vypad');
      vypad(F, U);
    }
    return;
  }
  if (LOV.faze == 'vypad') {
    const n = K.f.map((v, i) => v * (K.v || 0) * 0.03);
    otoc(F, norm(k.map((v, i) => v + n[i])), dt, U.ot);
    F.v = Math.min(U.v, F.v + U.a * dt);
    F.p = posun(F.p, F.f, F.v * dt);
    F.am = 1.1;
    F.zb = 0.2;
    F.ocas += dt * 34;
    F.tlama = Math.max(F.tlama || 0, ss(j == 'kranas' ? 16 : 9, 2.5, l));
    if ((!LOV.uspech || K.hrdina) && !K.utek && (j != 'kranas' || l < 22) && LOV.t > (j == 'kranas' ? 0 : 0.035))
      uhni(K, F);
    if (LOV.unikne && !LOV.unikne.utek && LOV.t > 0.02) uhni(LOV.unikne, F);
    const g = odstup(...posun(F.p, F.f, F.dl * 0.5));
    if (g < F.dl * 0.25) {
      F.p = posun(F.p, grad(...F.p), 30 * dt);
      F.v *= Math.exp(-dt * 10);
    }
    if (vzdal(tlamaP(F), K.p) < 1.5 + 0.55 * F.d.vel * F.k) {
      if (K.hrdina) {
        uhni(K, F);
        K.kor = false;
        faze('mimo');
        return;
      }
      K.chycen = true;
      K.utek = null;
      F.tlama = 1;
      kousni(tlamaP(F), posun([0, 0, 0], F.f, F.v * 0.12), j == 'kranas' ? 0.8 : 0.35);
      faze('polyka');
    } else if (LOV.t > U.t || (LOV.t > 0.12 && dot(d, F.f) < 0)) {
      K.kor = false;
      if (j == 'kranas' && LOV.pokus < 2 && K.p[0] > -50) {
        LOV.pokus++;
        LOV.uspech = rn() < 0.3;
        K.kor = true;
        return faze('plizi');
      }
      faze('mimo');
    }
    return;
  }
  // po úderu dobíhá setrvačností a brzdí roztaženými ploutvemi
  F.v += ((j == 'kranas' ? 15 : 2.2) - F.v) * (1 - Math.exp(-dt * (j == 'kranas' ? 2 : 5)));
  F.om *= Math.exp(-dt * 5);
  if (odstup(...F.p) < F.dl * 0.6) F.p = posun(F.p, grad(...F.p), 5 * dt);
  F.p = posun(F.p, F.f, F.v * dt);
  F.pit *= Math.exp(-dt * 1.2);
  F.f = smer(F.yaw, F.pit);
  F.brz = 0.6;
  if (LOV.faze == 'polyka') {
    const t = LOV.t,
      z = 1 - ss(0, 0.16, t);
    if (!K.snedena) {
      // nasátí: tlama se rozevře a proud vody kořist vtáhne dovnitř
      drzRybu(K, posun(F.p, F.f, cenich(F) * (0.62 + 0.4 * z)), K.f, 0.25 + 0.75 * z);
      if (t > 0.17) snezK();
    }
    F.tlama =
      t < 0.16
        ? 1
        : Math.max(0, 1 - (t - 0.16) * 4) +
          0.32 * Math.max(0, Math.sin((t - 0.5) * 7)) * ss(0.5, 0.7, t) * (1 - ss(1.3, 1.9, t));
    if (t > 2.1) lovKonec(75 + rn() * 75);
  } else {
    F.tlama = Math.max(0, (F.tlama || 0) - dt * 3.5);
    if (LOV.t > 1.3) lovKonec(30 + rn() * 35);
  }
}
function vypad(F, U) {
  if (LOV) LOV.vypadByl = true;
  zvukJev('vypad', LOV.D.had ? F.hl : F.p);
  lekni(LOV.h, LOV.K.p, 1);
}
// Muréna z díry nikoho nenahání ani neláká: teprve když ryba sama připlave před díru, začne ji sledovat.
function murCiha(dt) {
  const m = MUR;
  if (!m || m.stav != 'dira' || m.zas > 3 || EKO.n.mur < 0.3 || (m.klid = (m.klid ?? 20) - dt) > 0) return false;
  m.klid = 0.4;
  if (!chutLovu(m)) return false;
  const g = DIRY[m.i].g,
    blizko = (F) => !F.mimo && !F.pryc && !F.hrdina && vzdal(F.p, m.hl) < 19 && dot(norm(F.p.map((v, i) => v - m.hl[i])), g) > 0.35;
  let K = RYBY.find((F) => F.mlade && !F.odch && blizko(F)),
    h = null;
  if (!K)
    for (h of HEJNA)
      if (
        DRUHY_D.murena.chut[h.j] &&
        h.F.length > 4 &&
        (K = h.F.filter(blizko).sort((a, b) => vzdal(a.p, m.hl) - vzdal(b.p, m.hl))[0])
      )
        break;
  if (!K) return false;
  LOV = {
    D: m,
    j: 'murena',
    K,
    h,
    faze: 'plizi',
    t: 0,
    uspech: rn() < DRUHY_D.murena.uspech,
    pokus: 1,
    unikne: null,
    film: false,
    vypadByl: false,
    ciha: true,
  };
  return true;
}
// muréna: sleduje kořist z díry, vymrští se, stiskne ji zuby a stáhne ji dovnitř
function lovMurena(m, K, dt) {
  const D = DIRY[m.i],
    k = K.p.map((v, i) => v - m.hl[i]),
    l = Math.hypot(...k),
    d = norm(k);
  if (LOV.faze == 'plizi') {
    if (LOV.ciha && l > 24) {
      // odplavala z dosahu, muréna zůstává doma
      LOV = null;
      m.klid = 1;
      return;
    }
    if (LOV.t > (LOV.ciha ? 0.5 : LOV.film ? 0.6 : 2) && l < (LOV.film ? 16 : 12.5) && dot(m.f, d) > (LOV.film ? 0.4 : 0.55)) {
      faze('vypad');
      m.v = 10;
      vypad(m);
    }
    return;
  }
  if (LOV.faze == 'vypad') {
    m.v = Math.min(150, m.v + 1300 * dt);
    m.f = norm(lerp(m.f, d, 1 - Math.exp(-dt * 16)));
    const n = posun(m.hl, m.f, Math.min(m.v * dt, Math.max(0, l - 0.4)));
    if (vzdal(n, D.p) < 29) m.hl = n;
    m.mu += (0.78 - m.mu) * (1 - Math.exp(-dt * 26));
    if ((!LOV.uspech || K.hrdina) && !K.utek && LOV.t > 0.02) uhni(K, m);
    if (LOV.unikne && !LOV.unikne.utek && LOV.t > 0.01) uhni(LOV.unikne, m);
    if (vzdal(m.hl, K.p) < 2.1) {
      if (K.hrdina) {
        uhni(K, m);
        K.kor = false;
        faze('mimo');
        return;
      }
      K.chycen = true;
      K.utek = null;
      K.bok = norm(cross(m.f, [0, 1, 0]));
      if (dot(K.bok, K.f) < 0) K.bok = K.bok.map((v) => -v);
      K.drz = { t: 0, p: [...K.p], f: [...K.f], supin: 0 };
      kousni(m.hl, posun([0, 0, 0], m.f, 4), 1);
      faze('stisk');
    } else if (LOV.t > 0.42) {
      K.kor = false;
      faze('mimo');
    }
  } else if (LOV.faze == 'stisk') {
    // zuby se zaryjí, hlava kořistí trhá ze strany na stranu, pak ji na několik doušků posune do hrdla
    const t = LOV.t,
      z = K.drz,
      trh = Math.sin(t * 19) * 0.42 * Math.exp(-t * 2.6) * ss(0, 0.08, t),
      kous = Math.exp(-(((t - 0.06) / 0.05) ** 2));
    if (!z.hl) {
      z.hl = [...m.hl];
      z.mf = [...m.f];
    }
    let otevri = 0;
    z.douska = 0;
    MUR_DOUSKY.forEach((d, i) => {
      z.douska += ss(d, d + 0.13, t) / MUR_DOUSKY.length;
      otevri += Math.exp(-(((t - d - 0.03) / 0.07) ** 2));
      if (t >= d && z.supin <= i) {
        z.supin++;
        murSupiny(m, K, 5);
      }
    });
    m.f = norm(posun(posun(z.mf, K.bok, trh), [0, 1, 0], 0.1 * Math.sin(t * 13) * Math.exp(-t * 2.2) + 0.09 * otevri));
    m.hl = posun(posun(z.hl, K.bok, trh * 2.2), z.mf, -1.6 * ss(0.1, 1.4, t) - 0.5 * otevri);
    m.mu += (lerp1(murSkus(K) * (0.72 - 0.22 * kous), 0.15, z.douska ** 2) + 0.24 * otevri - m.mu) * (1 - Math.exp(-dt * 30));
    if (t > 1.5) faze('zpet');
  } else if (LOV.faze == 'zpet') {
    m.zas += dt * mez(2, 18, LOV.t * 18);
    if (m.skryta && m.zas > m.venku + 7) {
      if (!K.snedena) snezK();
      m.sou = 0.3;
      m.sous = 5;
      if (LOV.t > 4.5) lovKonec(80 + rn() * 80);
    }
  } else if (LOV.faze == 'mimo') {
    m.mu += (0.12 - m.mu) * (1 - Math.exp(-dt * 7));
    m.zas = Math.min(12, m.zas + dt * 14);
    if (LOV.t > 1.2) lovKonec(30 + rn() * 35);
  }
}
// jak daleko se čelisti sevřou: zuby se opřou o hřbet a břicho kořisti
const murSkus = (K) => mez(0.22, 0.6, 1.15 * K.d.vel * K.k);
const MUR_DOUSKY = [0.68, 0.96, 1.24]; // kdy muréna polkne, ve vteřinách od stisku
// z kořisti se při trhání a polykání sypou šupiny
function murSupiny(m, K, n) {
  for (let i = 0; i < n; i++) {
    const d = [rn() - 0.5, rn() - 0.5, rn() - 0.5];
    DROBKY.push({
      p: posun(posun(m.hl, m.f, -0.8), d, 1.4),
      v: posun(posun([0, 0, 0], m.f, 2.5), d, 7),
      t: 0,
      do: 2.5 + rn() * 3,
      r: 0.03 + 0.03 * rn(),
      c: [1.6, 1.0, 0.55],
      a: 0.9,
      sup: rn() * 9,
    });
  }
}
// Kořist v čelistech murény: hlavou šikmo do hrdla, ocas čouhá ven a s každým douškem je ho vidět méně.
// Střed ryby leží v ose rozevřené tlamy, takže horní čelist je nad ní a spodní pod ní.
function murDrzi(m, dt) {
  const K = LOV && LOV.D === m && LOV.K;
  if (!K || !K.chycen || K.snedena) return;
  const h = murHlava(m),
    z = K.drz;
  z.t += dt;
  const q = z.douska || 0,
    s = 2.1 + 3.5 * q,
    y = -0.22 * (1 - q) - Math.max(0, MUK[0] - s) * Math.tan(0.36 * m.mu),
    // hrdlo se ohýbá s tělem, sousto proto jde podél páteře
    kr = MUL / (MUB - 1),
    pat = (d) => {
      const i = Math.min(MUB - 2, Math.floor(d / kr));
      return lerp([...m.B.slice(i * 4, i * 4 + 3)], [...m.B.slice(i * 4 + 4, i * 4 + 7)], d / kr - i);
    },
    hf = norm(lerp(h.f, norm(pat(s - 1.5).map((v, i) => v - pat(s + 2)[i])), Math.min(1, q * 2))),
    cil = posun(pat(s), [...m.N.slice(0, 3)], y),
    b = norm(posun(K.bok, hf, -dot(K.bok, hf))),
    a = 1.12 + 0.45 * Math.min(1, q * 2),
    f = norm([0, 1, 2].map((i) => b[i] * Math.cos(a) - hf[i] * Math.sin(a))),
    n = ss(0, 0.13, z.t),
    zije = Math.exp(-z.t * 1.6);
  K.ot = K.nak = 0;
  // spolknutá ryba se v ohnutém krku smrskne, aby neprosvítala kůží
  drzRybu(K, lerp(z.p, cil, n), norm(lerp(z.f, f, n)), LOV.faze == 'zpet' ? 1 - 0.75 * ss(0.15, 0.5, LOV.t) : 1);
  // chvíli se zmítá, pak ochabne: volný konec těla se přes zuby prohne dolů
  K.ocas += dt * 20 - 0.5;
  K.am = 0.1 + 0.6 * zije;
  K.stisk = [
    Math.max(-7.5, (0.9 - s) / (K.d.vel * K.k)),
    ss(0.02, 0.12, z.t),
    ss(0.05, 0.3, z.t) * (0.42 + 0.1 * Math.sin(z.t * 9)) * (1 - 0.5 * q),
    ss(0.04, 0.12, z.t) * 0.75 * zije * Math.sin(z.t * 19 - 1.1),
  ];
  K.hrdlo = (MUK[0] - 0.4 - s) / (K.d.vel * K.k);
  // sousto nafoukne hrdlo
  m.sous = s + 1.2;
  m.sou = 0.3 * q;
  matice(K);
}
// z panelu: vybraný dravec vyrazí hned
function lovHned(kdo) {
  UVOD = false;
  if (LOV) lovKonec(0);
  EKO.n[DRUHY_D[kdo].e] = Math.max(EKO.n[DRUHY_D[kdo].e], 1);
  for (const F of RYBY) if (F.n == kdo) F.odch = false;
  if (MUR && kdo == 'murena') {
    if (MUR.stav != 'dira') MUR = murNova(MUR.i);
    MUR.zas = 0;
  }
  lovChci = kdo;
  lovT = 0.6;
}
var dravciHotovo = true;
if (!VP) kamera();
dravciOsad();
