// Paměť výsledků testů: co prošlo a od té doby se tomu nic nezměnilo, nemusí běžet znovu.
//
// Co test čte, se nepíše ručně. Při běhu to zapíše scripts/test-trace.mjs a tady se z toho stane záznam: každý přečtený soubor,
// každá vypsaná složka i každý soubor, který test hledal a nenašel, s otiskem obsahu. Výsledek platí, dokud všechny otisky sedí.
// Zásady:
//   - ukládá se jen to, co prošlo; když totéž později selže, záznam zmizí
//   - na čem si nejsme jistí, to se neuloží a test běží pokaždé: spouští cizí program, píše do repozitáře, založil vlákno,
//     které se nesledovalo, nebo se některý jeho vstup změnil, zatímco běžel
//   - nastavená proměnná prostředí, kterou test čte (FOTKY, PEC, UTES_SOFTWARE…), paměť pro ten test vypne
//   - verze Node, prohlížečů, systém, runner a argumenty testu jsou součást záznamu
// Záznamy leží ve společné složce gitu (.git/utes-testy), takže je sdílejí všechny worktree. Porovnává se obsah, ne čas ani větev,
// takže výsledek z jednoho worktree platí v druhém právě tehdy, když tam jsou stejné soubory.
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';

const VERZE = 1, // zvyšuje se, když se změní, co záznam znamená
  NECHAT = 30, // záznamů na test: pár větví a návratů k nim
  PLATI = 14 * 864e5; // ms; kdyby něco záviselo na datu nebo na tom, co se nepozná, projeví se to nejpozději za dva týdny
export const STOPA = 'scripts/test-trace.mjs';
// Sestavení se kontroluje podle obsahu, ne podle zdrojů. Commit v menu je jediné, co se v něm mění i beze změny zdrojů, a žádný test na něm nezávisí.
export const SESTAVENE = /^(utes-web\.html|web(\/.*)?)$/;
const COMMIT = /"commit":"[0-9a-f]*"/g;
// vlastní výstupy testů
const VYSTUP = /^tests\/output(\/|$)/;
// Programy, které výsledek nezmění: commit do menu, hledání Playwrightu a prohlížeč, jehož verze je v otisku prostředí
const PROGRAMY = [/^git rev-parse --short HEAD$/, /^npm root -g$/, /(chrom|headless_shell|webkit|pw_run|playwright)[^ ]*( |$)/i];
// tyhle proměnné nastavuje runner sám
const VNITRNI = new Set(['UTES_BROWSER_WS', 'LIVE_REEF_WORKERS', 'UTES_STOPA']);

const sha = (...x) => {
  const h = createHash('sha256');
  for (const d of x) h.update(d);
  return h.digest('hex').slice(0, 24);
};

// Otisky souborů v jednom okamžiku. Při každém ověření se dělá nový, aby se neporovnávalo se starým obsahem.
export function otisky(kore = '.') {
  const znam = new Map();
  const spocti = (druh, f, rek) => {
    const cely = path.join(kore, f);
    let s;
    try {
      s = fs.statSync(cely);
    } catch (e) {
      return 'není';
    }
    if (druh == 'd') {
      if (!s.isDirectory()) return 'není složka';
      // výstupy testů do výpisu nepatří, vznikají samy
      const j = fs
        .readdirSync(cely, { recursive: rek, withFileTypes: true })
        .map((e) => path.relative(kore, path.join(e.parentPath ?? e.path, e.name)) + (e.isDirectory() ? '/' : ''))
        .filter((e) => !VYSTUP.test(e))
        .sort();
      return sha(j.join('\n'));
    }
    if (s.isDirectory()) return 'složka';
    const obsah = fs.readFileSync(cely);
    return SESTAVENE.test(f) && f.endsWith('.html') ? sha(obsah.toString('latin1').replace(COMMIT, '')) : sha(obsah);
  };
  return (klic) => {
    if (!znam.has(klic)) {
      const [druh, f, rek] = klic.split('|');
      znam.set(klic, spocti(druh, f, !!rek));
    }
    return znam.get(klic);
  };
}

// Z řádků stopy: { vstupy: [klíče], promenne: [jména], playwright } nebo { nejiste: 'důvod' }
export function vstupyZeStopy(text, ukol, { smiPsat = null, kore = '.' } = {}) {
  const r = text.split('\n').filter(Boolean).map((x) => JSON.parse(x)),
    kolik = (d) => r.filter((x) => x[0] == d).length;
  if (!kolik('start')) return { nejiste: 'čtení se nesledovalo' };
  if (kolik('start') < kolik('vlakno') + 1) return { nejiste: 'některé vlákno se nesledovalo' };
  const cizi = r.find((x) => x[0] == 'p' && !PROGRAMY.some((p) => p.test(x[1].split(' ')[0].includes('/') ? x[1].split(' ')[0] : x[1])));
  if (cizi) return { nejiste: 'spouští ' + path.basename(cizi[1].split(' ')[0]) };
  const psal = r.find((x) => x[0] == 'z' && !VYSTUP.test(x[1]) && !smiPsat?.test(x[1]));
  if (psal) return { nejiste: 'zapisuje do ' + psal[1] };
  const cetl = r.filter((x) => (x[0] == 'f' || x[0] == 'd') && !VYSTUP.test(x[1]) && !smiPsat?.test(x[1]));
  if (!cetl.some((x) => x[1] == ukol)) return { nejiste: 'čtení se nesledovalo' };
  const promenne = new Set();
  for (const [, f] of cetl)
    if (/\.m?js$/.test(f) && !SESTAVENE.test(f) && fs.existsSync(path.join(kore, f)))
      for (const m of fs.readFileSync(path.join(kore, f), 'utf8').matchAll(/process\.env(?:\.(\w+)|\[['"](\w+)['"]\])/g)) promenne.add(m[1] || m[2]);
  return {
    vstupy: [...new Set(cetl.map(([d, f, rek]) => (rek ? `${d}|${f}|rek` : `${d}|${f}`)))].sort(),
    promenne: [...promenne].filter((p) => !VNITRNI.has(p)).sort(),
    playwright: kolik('w') > 0,
  };
}

// Změnil se některý vstup od okamžiku `od` (ms)? Pak nevíme, kterou podobu test viděl.
// U souboru, který teď není, rozhoduje nejbližší složka nad ním: kdyby zmizel až za běhu, změnila by se.
const zmenenoOd = (vstupy, od, kore) =>
  vstupy.find((k) => {
    for (let f = path.join(kore, k.split('|')[1]); ; f = path.dirname(f))
      try {
        return fs.statSync(f).ctimeMs >= od;
      } catch (e) {
        if (path.dirname(f) == f) return true;
      }
  });

const zapis = (f, data) => {
  // přejmenování je naráz, takže jiný worktree nikdy nepřečte půlku souboru
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const t = `${f}.${process.pid}`;
  fs.writeFileSync(t, JSON.stringify(data));
  fs.renameSync(t, f);
};
const cti = (f) => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    return null;
  }
};

export const slozkaPameti = (kore = '.') => {
  if (process.env.UTES_TESTY) return path.resolve(process.env.UTES_TESTY);
  try {
    const g = execFileSync('git', ['rev-parse', '--git-common-dir'], { cwd: kore, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return path.resolve(kore, g, 'utes-testy');
  } catch (e) {
    return null; // bez gitu se nic nepamatuje
  }
};

// ukol: { jm: 'film-full 2/5', soubor: 'tests/film-full.mjs', args: ['--dil=2/5'] }
// prohlizec(): otisk Playwrightu a prohlížečů, zjišťuje se jen u testů, které ho potřebují
export function pamet({ kore = '.', slozka = slozkaPameti(kore), prohlizec = () => null, vykon = '' } = {}) {
  const runner = ['scripts/test.mjs', 'scripts/test-cache.mjs', STOPA].map((f) => fs.readFileSync(path.join(kore, f))),
    prostredi = {
      verze: VERZE,
      node: process.version,
      stroj: [process.platform, process.arch, os.release()].join(' '),
      jazyk: [Intl.DateTimeFormat().resolvedOptions().timeZone, process.env.LANG, process.env.LC_ALL, process.env.NODE_OPTIONS].join('|'),
      runner: sha(...runner),
    };
  let otiskProhlizece;
  const prohl = () => (otiskProhlizece ??= prohlizec() || ''), // prázdný: nevíme, takže nic neplatí
    misto = (u) => path.join(slozka, 'vysledky', u.jm.replace(/[^\w-]+/g, '_')),
    zaznamy = (u) => {
      try {
        return fs
          .readdirSync(misto(u))
          .filter((f) => f.endsWith('.json'))
          .map((f) => ({ f: path.join(misto(u), f), ...cti(path.join(misto(u), f)) }))
          .filter((z) => z.vstupy)
          .sort((a, b) => b.kdy - a.kdy);
      } catch (e) {
        return [];
      }
    },
    stejnyUkol = (z, u) => JSON.stringify([z.soubor, z.args]) == JSON.stringify([u.soubor, u.args || []]);
  // proč záznam teď neplatí, nebo null
  const proc = (z, ot) => {
    for (const k of Object.keys(prostredi)) if (z.prostredi?.[k] !== prostredi[k]) return k == 'runner' ? 'změnil se runner testů' : `jiné prostředí (${k})`;
    if (Date.now() - z.kdy > PLATI) return 'výsledek je starší než dva týdny';
    const p = z.promenne.find((p) => process.env[p] !== undefined);
    if (p) return `je nastavená proměnná ${p}`;
    if (z.playwright && (!prohl() || z.prohlizec !== prohl())) return 'jiný prohlížeč';
    const jine = Object.keys(z.vstupy).filter((k) => ot(k) !== z.vstupy[k]);
    if (!jine.length) return null;
    // nejdřív to, co člověk opravdu změnil, ne sestavení, které z toho vyšlo
    const f = (jine.find((k) => !SESTAVENE.test(k.split('|')[1])) || jine[0]).split('|')[1];
    return `změna v ${f}${jine.length > 1 ? ` a ${jine.length - 1} dalších` : ''}`;
  };
  return {
    slozka,
    // { plati: záznam } nebo { proc: 'důvod, proč musí běžet' }
    najdi(u, ot = otisky(kore)) {
      if (!slozka) return { proc: 'bez gitu není kam výsledky ukládat' };
      const Z = zaznamy(u).filter((z) => stejnyUkol(z, u));
      if (!Z.length) return { proc: cti(path.join(misto(u), 'nejiste'))?.proc || 'ještě neprošel' };
      const P = Z.map((z) => proc(z, ot)),
        i = P.indexOf(null);
      return i >= 0 ? { plati: Z[i] } : { proc: P[0] };
    },
    // uloží úspěšný běh; vrátí důvod, proč to nešlo, nebo null. od = kdy test začal (Date.now())
    uloz(u, stopa, { od, s, navic = {}, smiPsat } = {}) {
      if (!slozka) return 'bez gitu';
      const v = vstupyZeStopy(stopa, u.soubor, { smiPsat, kore }),
        nejiste =
          v.nejiste ||
          (v.playwright && !prohl() ? 'nezjistila se verze prohlížeče' : null) ||
          v.promenne.filter((p) => process.env[p] !== undefined).map((p) => `je nastavená proměnná ${p}`)[0] ||
          (zmenenoOd(v.vstupy, od, kore) ? `${zmenenoOd(v.vstupy, od, kore).split('|')[1]} se změnil, zatímco test běžel` : null);
      if (nejiste) {
        zapis(path.join(misto(u), 'nejiste'), { proc: nejiste });
        return nejiste;
      }
      const ot = otisky(kore),
        z = {
          soubor: u.soubor,
          args: u.args || [],
          prostredi,
          prohlizec: v.playwright ? prohl() : null,
          playwright: v.playwright,
          promenne: v.promenne,
          vstupy: Object.fromEntries(v.vstupy.map((k) => [k, ot(k)])),
          ...navic,
        },
        id = sha(JSON.stringify(z));
      zapis(path.join(misto(u), id + '.json'), { kdy: Date.now(), s, ...z });
      for (const stary of zaznamy(u).slice(NECHAT)) fs.rmSync(stary.f, { force: true });
      return null;
    },
    // totéž teď selhalo, dřívější úspěch neplatí
    zapomen(u, ot = otisky(kore)) {
      if (slozka) for (const z of zaznamy(u)) if (stejnyUkol(z, u) && proc(z, ot) === null) fs.rmSync(z.f, { force: true });
    },
    // obvyklá doba: medián posledních běhů na tomhle počítači ve stejném výkonu
    doba(u) {
      const d = (slozka && cti(path.join(slozka, 'doby', u.jm.replace(/[^\w-]+/g, '_') + '.json'))) || [],
        moje = d.filter((x) => x.vykon == vykon).map((x) => x.s);
      return moje.length ? { s: [...moje].sort((a, b) => a - b)[moje.length >> 1], n: moje.length } : null;
    },
    zapisDobu(u, s) {
      if (!slozka) return;
      const f = path.join(slozka, 'doby', u.jm.replace(/[^\w-]+/g, '_') + '.json');
      zapis(f, [...(cti(f) || []), { s: +s.toFixed(1), vykon }].slice(-15));
    },
  };
}
