// Ověření filmových scénářů při sestavení: chyba ve scénáři zastaví build, ne až film při přehrávání.
const DRUHY = new Set([
  'zluty',
  'modry',
  'klaun',
  'klipka',
  'pomec',
  'beloprsy',
  'ploskozubec',
  'cistic',
  'drobna',
  'anthias',
  'anthiasM',
  'anthiasH',
  'bleskova',
  'kanic',
  'perutyn',
  'kranas',
  'murena',
  'manta',
  'zelva',
]);
const DRAVCI = new Set(['kanic', 'perutyn', 'kranas', 'murena']);
const HEJNA_DRUHY = new Set(['drobna', 'anthias', 'bleskova']);
const HOSTI = new Set(['manta', 'zelva']);
const POCASI = new Set(['jasno', 'mraky', 'bourka', 'skutecne']);
const MESICE = new Set(['uplnek', 'nov', 'skutecny']);
const STRANY = new Set(['vlevo', 'vpravo', 'nahore', 'dole', 'vzadu']);
const EASING = new Set(['hladce', 'linearni', 'najezd', 'dojezd']);
const VELIKOSTI = new Set(['celek', 'polocelek', 'detail', 'sledovani']);
const PRECHODY = new Set(['strih', 'prolnuti', 'cerna', 'bila']);
const AKCE_TYPY = new Set([
  'hejno',
  'naved',
  'lov',
  'cisteni',
  'host',
  'rozprskni',
  'ukryt',
  'mrak',
  'pozice',
  'paseni',
  'zalez',
]);
const CEKEJ_TYPY = new Set(['v_zaberu', 'lov_vypad', 'lov_hotovo', 'host_v_zaberu', 'cisteni', 'blizko']);
const HUDBY = new Set([
  'ticho',
  'klid',
  'rano',
  'den',
  'hrave',
  'valcik',
  'uzas',
  'soumrak',
  'napeti',
  'napeti_tep',
  'napeti_ostinato',
  'vrchol',
  'noc',
  'hrdina',
  'usvit',
  'navrat',
]);

const cislo = (x) => typeof x == 'number' && Number.isFinite(x);
const bod3 = (p) => Array.isArray(p) && p.length == 3 && p.every(cislo);

function chyba(cesta, zprava) {
  throw Error(`Chyba ve scénáři (${cesta}): ${zprava}`);
}

function bezZakazanychKlicu(x, cesta) {
  if (!x || typeof x != 'object') return;
  if (Array.isArray(x)) {
    x.forEach((v, i) => bezZakazanychKlicu(v, `${cesta}[${i}]`));
    return;
  }
  for (const [k, v] of Object.entries(x)) {
    if (k == 'misto') chyba(cesta, 'klíč "misto" je vyhrazený pro osobní polohu (použij "bod" nebo "poloha")');
    bezZakazanychKlicu(v, `${cesta}.${k}`);
  }
}

function overText(t, cesta, neprazdny = false) {
  if (typeof t == 'string') {
    if (neprazdny && !t.trim()) chyba(cesta, 'text nesmí být prázdný');
    return;
  }
  if (!t || typeof t != 'object' || Array.isArray(t)) chyba(cesta, 'očekáván text nebo objekt { cs, en }');
  if (typeof t.cs != 'string') chyba(`${cesta}.cs`, 'chybí český text');
  if (neprazdny && !t.cs.trim()) chyba(`${cesta}.cs`, 'český text nesmí být prázdný');
  if (t.en !== undefined && typeof t.en != 'string') chyba(`${cesta}.en`, 'anglický text musí být řetězec');
}

function overSvetlo(o, cesta, povinne) {
  if (o.doba !== undefined) {
    if (o.doba != 'skutecna' && (!cislo(o.doba) || o.doba < 0 || o.doba >= 24))
      chyba(`${cesta}.doba`, 'musí být číslo 0..24 nebo "skutecna"');
  } else if (povinne) {
    chyba(`${cesta}.doba`, 'chybí denní doba');
  }
  if (o.pocasi !== undefined) {
    if (typeof o.pocasi == 'string') {
      if (!POCASI.has(o.pocasi)) chyba(`${cesta}.pocasi`, `neznámé počasí "${o.pocasi}"`);
    } else if (o.pocasi && typeof o.pocasi == 'object' && !Array.isArray(o.pocasi)) {
      const { mraky, dest, vitr } = o.pocasi;
      if (!cislo(mraky) || mraky < 0 || mraky > 1) chyba(`${cesta}.pocasi.mraky`, 'musí být 0..1');
      if (!cislo(dest) || dest < 0) chyba(`${cesta}.pocasi.dest`, 'musí být >= 0');
      if (!cislo(vitr) || vitr < 0) chyba(`${cesta}.pocasi.vitr`, 'musí být >= 0');
    } else {
      chyba(`${cesta}.pocasi`, 'neplatný formát počasí');
    }
  } else if (povinne) {
    chyba(`${cesta}.pocasi`, 'chybí počasí');
  }
  if (o.mesic !== undefined) {
    if (!MESICE.has(o.mesic)) chyba(`${cesta}.mesic`, `neznámý měsíc "${o.mesic}"`);
  } else if (povinne) {
    chyba(`${cesta}.mesic`, 'chybí fáze měsíce');
  }
  if (o.poloha !== undefined && !(Array.isArray(o.poloha) && o.poloha.length == 2 && o.poloha.every(cislo) && Math.abs(o.poloha[0]) <= 66))
    chyba(`${cesta}.poloha`, 'musí být [zeměpisná šířka do 66°, délka]');
  if (o.jasNoci !== undefined && (!cislo(o.jasNoci) || o.jasNoci < 0.5 || o.jasNoci > 2.5))
    chyba(`${cesta}.jasNoci`, 'musí být číslo 0.5..2.5');
  if (o.prechod !== undefined && (!cislo(o.prechod) || o.prechod < 0 || o.prechod > 30))
    chyba(`${cesta}.prechod`, 'musí být číslo 0..30');
}

// Póza "hra" = pohled, ve kterém hráč útes opustil. Smí jen ve scéně, která se hraje na hráčově útesu (tvujUtes).
let naTvemUtesu = false;
function overPozu(p, cesta) {
  if (p === 'hra') {
    if (!naTvemUtesu) chyba(cesta, 'póza "hra" patří jen do scény s tvujUtes');
    return;
  }
  if (!p || typeof p != 'object' || Array.isArray(p)) chyba(cesta, 'póza kamery musí být objekt');
  if (!bod3(p.cil)) chyba(`${cesta}.cil`, 'musí být trojice čísel [x, y, z]');
  if (!cislo(p.azimut)) chyba(`${cesta}.azimut`, 'musí být konečné číslo');
  if (!cislo(p.vyska)) chyba(`${cesta}.vyska`, 'musí být konečné číslo');
  if (!cislo(p.vzdalenost) || p.vzdalenost <= 0 || p.vzdalenost > 1200)
    chyba(`${cesta}.vzdalenost`, 'musí být číslo > 0 a <= 1200');
}

function overKameru(k, cesta) {
  if (!k || typeof k != 'object' || Array.isArray(k)) chyba(cesta, 'kamera musí být objekt');
  if (k.nadHladinou) {
    if (k.od !== null && k.od !== undefined) overPozu(k.od, `${cesta}.od`);
    if (k.do !== null && k.do !== undefined) overPozu(k.do, `${cesta}.do`);
  } else {
    overPozu(k.od, `${cesta}.od`);
    overPozu(k.do, `${cesta}.do`);
  }
  if (k.easing !== undefined && !EASING.has(k.easing)) chyba(`${cesta}.easing`, `neznámé změkčení "${k.easing}"`);
  if (k.velikost !== undefined && !VELIKOSTI.has(k.velikost))
    chyba(`${cesta}.velikost`, `neznámá velikost záběru "${k.velikost}"`);
  if (k.prechod !== undefined) {
    // buď jméno, nebo { typ, vstup, vystup } s délkou náběhu a doběhu v sekundách
    const p = k.prechod && typeof k.prechod == 'object' ? k.prechod : { typ: k.prechod };
    if (!PRECHODY.has(p.typ)) chyba(`${cesta}.prechod`, `neznámý přechod "${p.typ}"`);
    for (const q of ['vstup', 'vystup'])
      if (p[q] !== undefined && (!cislo(p[q]) || p[q] < 0 || p[q] > 5))
        chyba(`${cesta}.prechod.${q}`, 'musí být číslo 0..5');
  }
  if (k.subjekt !== undefined && (typeof k.subjekt != 'string' || !k.subjekt.trim()))
    chyba(`${cesta}.subjekt`, 'subjekt musí být neprázdný řetězec');
  if (k.ostriNa !== undefined && typeof k.ostriNa != 'string' && !bod3(k.ostriNa))
    chyba(`${cesta}.ostriNa`, 'musí být název role nebo trojice čísel [x, y, z]');
  if (k.cas !== undefined && (!cislo(k.cas) || k.cas <= 0 || k.cas > 4))
    chyba(`${cesta}.cas`, 'časové měřítko musí být > 0 a <= 4');
  if (k.chveni !== undefined && (!cislo(k.chveni) || k.chveni < 0 || k.chveni > 1))
    chyba(`${cesta}.chveni`, 'chvění musí být 0..1');
}

function overAkci(a, cesta, delka, roleHrdinu) {
  if (!a || typeof a != 'object' || Array.isArray(a)) chyba(cesta, 'akce musí být objekt');
  if (!cislo(a.v) || a.v < 0 || a.v > delka) chyba(`${cesta}.v`, `čas akce musí být 0..${delka}`);
  if (!AKCE_TYPY.has(a.typ)) chyba(`${cesta}.typ`, `neznámý typ akce "${a.typ}"`);
  if (a.smer !== undefined && !bod3(a.smer)) chyba(`${cesta}.smer`, 'směr musí být [x, y, z]');
  if (a.typ == 'lov') {
    if (!DRAVCI.has(a.dravec)) chyba(`${cesta}.dravec`, `neznámý dravec "${a.dravec}"`);
    if (typeof a.uspech != 'boolean') chyba(`${cesta}.uspech`, 'výsledek lovu (uspech) musí být true/false');
    if (a.korist !== undefined && (typeof a.korist != 'string' || !a.korist.trim()))
      chyba(`${cesta}.korist`, 'kořist musí být neprázdný řetězec');
    if (a.uspech && a.korist && roleHrdinu.has(a.korist))
      chyba(`${cesta}.korist`, `hrdina "${a.korist}" nesmí být ve scénáři určen k sežrání`);
    if (a.unikne !== undefined && (typeof a.unikne != 'string' || !a.unikne.trim()))
      chyba(`${cesta}.unikne`, 'unikne musí být neprázdný řetězec');
    if (a.bod !== undefined && !bod3(a.bod)) chyba(`${cesta}.bod`, 'bod lovu musí být [x, y, z]');
  } else if (a.typ == 'host') {
    if (!HOSTI.has(a.kdo)) chyba(`${cesta}.kdo`, `neznámý host "${a.kdo}"`);
    if (a.draha !== undefined) {
      if (!Array.isArray(a.draha) || a.draha.length < 4 || !a.draha.every(bod3))
        chyba(`${cesta}.draha`, 'dráha hosta musí být pole alespoň 4 bodů [x, y, z]');
    }
    if (a.doba !== undefined && (!cislo(a.doba) || a.doba <= 0 || a.doba > 120))
      chyba(`${cesta}.doba`, 'doba průplavu musí být > 0 a <= 120');
  } else if (a.typ == 'naved' || a.typ == 'ukryt' || a.typ == 'pozice') {
    if (typeof a.role != 'string' || !a.role.trim()) chyba(`${cesta}.role`, 'chybí role');
    const c = a.cil ?? a.bod;
    if (!bod3(c)) chyba(`${cesta}.cil`, 'chybí platný cíl [x, y, z]');
    if (a.plynule !== undefined && typeof a.plynule != 'boolean') chyba(`${cesta}.plynule`, 'musí být true nebo false');
    if (a.rychlost !== undefined && (!cislo(a.rychlost) || a.rychlost <= 0 || a.rychlost > 40))
      chyba(`${cesta}.rychlost`, 'rychlost musí být > 0 a <= 40');
    if (a.chveni !== undefined && (!cislo(a.chveni) || a.chveni < 0 || a.chveni > 1))
      chyba(`${cesta}.chveni`, 'chvění musí být 0..1');
  } else if (a.typ == 'zalez') {
    if (a.role != 'murena') chyba(`${cesta}.role`, 'zalézt do díry umí jen muréna');
  } else if (a.typ == 'paseni') {
    if (typeof a.role != 'string' || !a.role.trim()) chyba(`${cesta}.role`, 'chybí role');
    if (!Array.isArray(a.body) || !a.body.length || !a.body.every(bod3))
      chyba(`${cesta}.body`, 'pastva potřebuje alespoň jeden bod [x, y, z]');
  } else if (a.typ == 'hejno') {
    if (!HEJNA_DRUHY.has(a.druh)) chyba(`${cesta}.druh`, `neznámé hejno "${a.druh}"`);
    if (a.cil !== undefined && !bod3(a.cil)) chyba(`${cesta}.cil`, 'cíl hejna musí být [x, y, z]');
    if (a.rozptyl !== undefined && (!cislo(a.rozptyl) || a.rozptyl <= 0 || a.rozptyl > 3))
      chyba(`${cesta}.rozptyl`, 'rozptyl musí být > 0 a <= 3');
  } else if (a.typ == 'rozprskni') {
    if (!HEJNA_DRUHY.has(a.druh)) chyba(`${cesta}.druh`, `neznámé hejno "${a.druh}"`);
    if (!bod3(a.od)) chyba(`${cesta}.od`, 'bod úleku musí být [x, y, z]');
  } else if (a.typ == 'cisteni') {
    if (a.klient !== undefined && (typeof a.klient != 'string' || !a.klient.trim()))
      chyba(`${cesta}.klient`, 'klient musí být neprázdný řetězec');
    if (a.doba !== undefined && (!cislo(a.doba) || a.doba <= 0 || a.doba > 60))
      chyba(`${cesta}.doba`, 'doba čištění musí být > 0 a <= 60');
    if (a.kde !== undefined && !['tanec', 'bok', 'tlama'].includes(a.kde))
      chyba(`${cesta}.kde`, `neznámé místo čištění "${a.kde}"`);
    if (a.yaw !== undefined && !cislo(a.yaw)) chyba(`${cesta}.yaw`, 'musí být číslo v radiánech');
  }
}

function overObsazeni(seznam, cesta, roleHrdinu) {
  if (!Array.isArray(seznam)) chyba(cesta, 'obsazení musí být pole');
  const role = new Set();
  seznam.forEach((o, i) => {
    const c = `${cesta}[${i}]`;
    if (!o || typeof o != 'object' || Array.isArray(o)) chyba(c, 'položka obsazení musí být objekt');
    if (typeof o.role != 'string' || !o.role.trim()) chyba(`${c}.role`, 'chybí název role');
    if (role.has(o.role)) chyba(`${c}.role`, `zdvojená role "${o.role}"`);
    role.add(o.role);
    if (!DRUHY.has(o.druh)) chyba(`${c}.druh`, `neznámý druh "${o.druh}"`);
    if (o.hrdina) roleHrdinu.add(o.role);
    if (o.velikost !== undefined && (!cislo(o.velikost) || o.velikost < 0.3 || o.velikost > 2))
      chyba(`${c}.velikost`, 'velikost musí být 0.3..2');
    if (o.smer !== undefined && !bod3(o.smer)) chyba(`${c}.smer`, 'směr musí být [x, y, z]');
    if (o.mimoZaber !== undefined && !STRANY.has(o.mimoZaber))
      chyba(`${c}.mimoZaber`, `neznámá strana mimo záběr "${o.mimoZaber}"`);
    if (o.bod !== undefined && !bod3(o.bod)) chyba(`${c}.bod`, 'bod musí být [x, y, z]');
    if (o.dira !== undefined && (!Number.isInteger(o.dira) || o.dira < 0 || o.dira > 4))
      chyba(`${c}.dira`, 'číslo díry musí být celé číslo 0..4');
  });
}

function overZaber(z, cesta, idZaberu, roleHrdinu, jeZaloha = false) {
  if (!z || typeof z != 'object' || Array.isArray(z)) chyba(cesta, 'záběr musí být objekt');
  if (!jeZaloha) {
    if (typeof z.id != 'string' || !z.id.trim()) chyba(`${cesta}.id`, 'chybí id záběru');
    if (idZaberu.has(z.id)) chyba(`${cesta}.id`, `zdvojené id záběru "${z.id}"`);
    idZaberu.add(z.id);
  }
  if (z.volno !== undefined && typeof z.volno != 'boolean') chyba(`${cesta}.volno`, 'musí být true nebo false');
  if (!cislo(z.sekund) || z.sekund <= 0 || z.sekund > 120)
    chyba(`${cesta}.sekund`, 'délka záběru musí být > 0 a <= 120 s');
  if (z.svetlo !== undefined) overSvetlo(z.svetlo, `${cesta}.svetlo`, false);
  overKameru(z.kamera, `${cesta}.kamera`);
  if (z.obsazeni !== undefined) overObsazeni(z.obsazeni, `${cesta}.obsazeni`, roleHrdinu);
  if (z.akce !== undefined) {
    if (!Array.isArray(z.akce)) chyba(`${cesta}.akce`, 'akce musí být pole');
    z.akce.forEach((a, i) => overAkci(a, `${cesta}.akce[${i}]`, z.sekund, roleHrdinu));
  }
  if (z.titulek !== undefined) overText(z.titulek, `${cesta}.titulek`, false);
  if (z.titulekBezUtesu !== undefined) overText(z.titulekBezUtesu, `${cesta}.titulekBezUtesu`, false);
  if (z.nazevFilmu !== undefined && typeof z.nazevFilmu != 'boolean') chyba(`${cesta}.nazevFilmu`, 'musí být true nebo false');
  for (const q of ['titulekOd', 'titulekDo'])
    if (z[q] !== undefined && (!cislo(z[q]) || z[q] < 0 || z[q] > z.sekund)) chyba(`${cesta}.${q}`, `musí být číslo 0..${z.sekund}`);
  if (z.hudba !== undefined && !HUDBY.has(z.hudba)) chyba(`${cesta}.hudba`, `neznámá hudební nálada "${z.hudba}"`);
  if (z.cekej !== undefined) {
    if (jeZaloha) chyba(`${cesta}.cekej`, 'záložní záběr nesmí mít vlastní čekání');
    const q = z.cekej;
    if (!q || typeof q != 'object' || Array.isArray(q)) chyba(`${cesta}.cekej`, 'čekání musí být objekt');
    if (!CEKEJ_TYPY.has(q.co)) chyba(`${cesta}.cekej.co`, `neznámá podmínka čekání "${q.co}"`);
    if (!cislo(q.limit) || q.limit <= 0 || q.limit > z.sekund)
      chyba(`${cesta}.cekej.limit`, `limit čekání musí být > 0 a <= ${z.sekund}`);
    if ((q.co == 'v_zaberu' || q.co == 'host_v_zaberu' || q.co == 'blizko') && (typeof q.role != 'string' || !q.role.trim()))
      chyba(`${cesta}.cekej.role`, 'pro toto čekání je potřeba role');
    if (q.co == 'blizko') {
      if (!bod3(q.bod)) chyba(`${cesta}.cekej.bod`, 'chybí cílový bod [x, y, z]');
      if (!cislo(q.vzdalenost) || q.vzdalenost <= 0) chyba(`${cesta}.cekej.vzdalenost`, 'vzdálenost musí být > 0');
    }
    if (!q.zaloha) chyba(`${cesta}.cekej.zaloha`, 'čekání musí mít záložní záběr');
    overZaber(q.zaloha, `${cesta}.cekej.zaloha`, idZaberu, roleHrdinu, true);
  }
}

export function overScenar(scenar, cesta = 'scenar') {
  if (!scenar || typeof scenar != 'object' || Array.isArray(scenar)) chyba(cesta, 'scénář musí být objekt');
  bezZakazanychKlicu(scenar, cesta);
  if (typeof scenar.id != 'string' || !scenar.id.trim()) chyba(`${cesta}.id`, 'chybí id scénáře');
  overText(scenar.nazev, `${cesta}.nazev`, true);
  if (scenar.vek !== undefined && (!cislo(scenar.vek) || scenar.vek < 0 || scenar.vek > 800))
    chyba(`${cesta}.vek`, 'stáří útesu musí být 0..800');
  if (scenar.hrdina !== undefined) {
    const h = scenar.hrdina;
    if (!h || typeof h != 'object' || Array.isArray(h)) chyba(`${cesta}.hrdina`, 'hrdina musí být objekt');
    if (!DRUHY.has(h.druh)) chyba(`${cesta}.hrdina.druh`, `neznámý druh hrdiny "${h.druh}"`);
    if (h.velikost !== undefined && (!cislo(h.velikost) || h.velikost < 0.3 || h.velikost > 1.5))
      chyba(`${cesta}.hrdina.velikost`, 'velikost hrdiny musí být 0.3..1.5');
  }
  if (!Array.isArray(scenar.sceny) || !scenar.sceny.length)
    chyba(`${cesta}.sceny`, 'scénář musí obsahovat alespoň jednu scénu');
  const idScen = new Set(),
    idZaberu = new Set();
  scenar.sceny.forEach((s, i) => {
    const cs = `${cesta}.sceny[${i}]`;
    if (!s || typeof s != 'object' || Array.isArray(s)) chyba(cs, 'scéna musí být objekt');
    if (typeof s.id != 'string' || !s.id.trim()) chyba(`${cs}.id`, 'chybí id scény');
    if (idScen.has(s.id)) chyba(`${cs}.id`, `zdvojené id scény "${s.id}"`);
    idScen.add(s.id);
    overText(s.nazev, `${cs}.nazev`, true);
    overSvetlo(s, cs, true);
    if (s.tvujUtes !== undefined && (s.tvujUtes !== true || i != scenar.sceny.length - 1))
      chyba(`${cs}.tvujUtes`, 'na hráčově útesu se smí odehrát jen poslední scéna');
    naTvemUtesu = !!s.tvujUtes;
    const roleHrdinu = new Set(['hrdina']);
    if (s.obsazeni !== undefined) overObsazeni(s.obsazeni, `${cs}.obsazeni`, roleHrdinu);
    if (!Array.isArray(s.zabery) || !s.zabery.length)
      chyba(`${cs}.zabery`, 'scéna musí obsahovat alespoň jeden záběr');
    s.zabery.forEach((z, j) => {
      overZaber(z, `${cs}.zabery[${j}]`, idZaberu, roleHrdinu);
      if (z.kamera.navazuje === undefined) return;
      const pred = j && s.zabery[j - 1].kamera;
      if (z.kamera.navazuje !== true || !pred || !pred.do || !z.kamera.od || JSON.stringify(pred.do) != JSON.stringify(z.kamera.od))
        chyba(`${cs}.zabery[${j}].kamera.navazuje`, 'jízda musí začínat přesně tam, kde předchozí záběr scény skončil');
    });
  });
  return true;
}

export function overScenare(soubor) {
  if (!soubor || typeof soubor != 'object' || !Array.isArray(soubor.scenare) || !soubor.scenare.length)
    chyba('scenare', 'chybí neprázdné pole scenare');
  const id = new Set();
  soubor.scenare.forEach((s, i) => {
    overScenar(s, `scenare[${i}]`);
    if (id.has(s.id)) chyba(`scenare[${i}].id`, `zdvojené id scénáře "${s.id}"`);
    id.add(s.id);
  });
  return true;
}
