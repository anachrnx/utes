// Kontrola namluvení filmu: data/narace/narace.json a soubory k němu. Chyba v souborech zastaví sestavení,
// titulek bez nahrávky (a naopak) je zatím jen varování, dokud se film po scénách dopisuje (issue #110).
import fs from 'fs';
import path from 'path';

export const SLOZKA_NARACE = 'data/narace';
export const JAZYKY = ['cs', 'en'];
export const LIMIT_JAZYKA = 3e6; // bajtů nahrávek jednoho jazyka dohromady
export const ID_NA_SOUBOR = (jazyk, id) => `${jazyk}/${String(id).padStart(2, '0')}.m4a`;

// Titulky se v souboru scénářů zalamují znakem nového řádku, nahrávka je jedna věta bez zalomení
export const normalizuj = (t) =>
  String(t ?? '')
    .replace(/\s+/g, ' ')
    .trim();

// Pevné titulky filmu (české a anglické dohromady); věta s {N} se nenamlouvá, má proměnné číslo
export function titulkyFilmu(soubor) {
  const nalezene = [];
  const projdi = (o) => {
    if (Array.isArray(o)) return o.forEach(projdi);
    if (!o || typeof o != 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if ((k == 'titulek' || k == 'titulekBezUtesu') && v && typeof v == 'object') {
        const t = { cs: normalizuj(v.cs), en: normalizuj(v.en) };
        if ((t.cs || t.en) && !(t.cs + t.en).includes('{N}')) nalezene.push(t);
      } else projdi(v);
    }
  };
  projdi(soubor);
  return nalezene.filter((t, i) => nalezene.findIndex((u) => u.cs == t.cs && u.en == t.en) == i);
}

const chyba = (kde, co) => {
  throw Error(`namluvení filmu, ${kde}: ${co}`);
};

// Vrací seznam varování; chyby v souborech vyhazuje jako výjimku
export function overNaraci(narace, scenare, slozka = SLOZKA_NARACE) {
  if (!narace || typeof narace != 'object' || !Array.isArray(narace.radky) || !narace.radky.length)
    chyba('narace.json', 'chybí neprázdné pole radky');
  const id = new Set();
  const bajtu = Object.fromEntries(JAZYKY.map((j) => [j, 0]));
  narace.radky.forEach((r, i) => {
    const kde = `radky[${i}]`;
    if (!Number.isInteger(r.id) || r.id < 0) chyba(kde, 'id musí být celé číslo od 0');
    if (id.has(r.id)) chyba(kde, `zdvojené id ${r.id}`);
    id.add(r.id);
    for (const j of JAZYKY) {
      if (typeof r[j] != 'string' || !normalizuj(r[j]) || r[j] != normalizuj(r[j]))
        chyba(`${kde}.${j}`, 'text musí být neprázdný, bez zalomení a krajních mezer');
      const f = path.join(slozka, ID_NA_SOUBOR(j, r.id));
      if (!fs.existsSync(f)) chyba(kde, `chybí soubor ${f}`);
      const velikost = fs.statSync(f).size;
      if (velikost < 1000) chyba(kde, `${f} je prázdný nebo poškozený (${velikost} B)`);
      bajtu[j] += velikost;
    }
  });
  for (const j of JAZYKY)
    if (bajtu[j] > LIMIT_JAZYKA) chyba(j, `nahrávky mají ${bajtu[j]} B, limit je ${LIMIT_JAZYKA} B na jazyk`);

  const varovani = [];
  const titulky = titulkyFilmu(scenare);
  for (const t of titulky)
    if (!narace.radky.some((r) => r.cs == t.cs && r.en == t.en))
      varovani.push(`titulek bez nahrávky: „${t.cs || t.en}“`);
  for (const r of narace.radky)
    if (!titulky.some((t) => r.cs == t.cs && r.en == t.en))
      varovani.push(`nahrávka bez titulku (text ve filmu se změnil?): „${r.cs}“`);
  return varovani;
}
