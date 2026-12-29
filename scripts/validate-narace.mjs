// Kontrola namluvení filmu: data/narace/narace.json a soubory k němu. Chyba v souborech zastaví sestavení,
// titulek bez nahrávky (a naopak) je zatím jen varování, dokud se film po scénách dopisuje (issue #110).
import fs from 'fs';
import path from 'path';

export const SLOZKA_NARACE = 'data/narace';
export const JAZYKY = ['cs', 'en'];
export const ZDROJE = ['synteticky', 'autor'];
export const LIMIT_JAZYKA = 3e6; // bajtů nahrávek jednoho jazyka dohromady
export const ID_NA_SOUBOR = (jazyk, id) => `${jazyk}/${String(id).padStart(2, '0')}.m4a`;

// Původ nahrávky na řádku: starší řádky bez pole zdroj pocházejí ze syntézy (#110)
export const zdrojNahravky = (radek, jazyk) =>
  !radek || typeof radek[jazyk] != 'string' ? null : radek.zdroj?.[jazyk] ?? 'synteticky';

// Titulky se v souboru scénářů zalamují znakem nového řádku, nahrávka je jedna věta bez zalomení
export const normalizuj = (t) =>
  String(t ?? '')
    .replace(/\s+/g, ' ')
    .trim();

// Pevné repliky filmu v pořadí hlavního filmu (scénář mimo pilot má přednost), včetně záběru a délky titulku na obrazovce.
// Věta s {N} se nenamlouvá, má proměnné číslo.
export function replikyFilmu(soubor) {
  const nalezene = [];
  const pridej = (obj, klic, meta) => {
    const v = obj?.[klic];
    if (!v || typeof v != 'object') return;
    const cs = normalizuj(v.cs),
      en = normalizuj(v.en);
    if ((!cs && !en) || (cs + en).includes('{N}')) return;
    const sekund = Number(obj.sekund ?? meta.sekund ?? 0);
    const od = Number(obj.titulekOd ?? 0);
    const do_ = Number(obj.titulekDo ?? sekund);
    const trvani = Math.max(0, Math.round((do_ - od) * 100) / 100);
    nalezene.push({
      cs,
      en,
      csText: String(v.cs ?? '').trim(),
      enText: String(v.en ?? '').trim(),
      scenar: meta.scenar,
      scena: meta.scena,
      zaber: meta.zaber,
      zaberKlic: klic == 'titulekBezUtesu' ? `${meta.zaberKlic}.bezUtesu` : meta.zaberKlic,
      zaloha: !!meta.zaloha,
      bezUtesu: klic == 'titulekBezUtesu',
      sekund,
      trvani,
    });
  };
  const scenare = Array.isArray(soubor?.scenare) ? [...soubor.scenare] : [];
  // Hlavní film (jeden-den) má přednost před pilotem, aby repliky šly v pořadí filmu
  scenare.sort((a, b) => (a?.id == 'pilot') - (b?.id == 'pilot'));
  for (const sc of scenare) {
    for (const sce of sc?.sceny || []) {
      const scena = {
        id: sce?.id || '',
        cs: normalizuj(sce?.nazev?.cs || sce?.nazev || sce?.id || ''),
        en: normalizuj(sce?.nazev?.en || sce?.nazev || sce?.id || ''),
      };
      for (const z of sce?.zabery || []) {
        const zaklad = { scenar: sc?.id || '', scena, zaber: z?.id || '', zaberKlic: z?.id || '', sekund: z?.sekund || 0 };
        pridej(z, 'titulek', zaklad);
        pridej(z, 'titulekBezUtesu', zaklad);
        if (z?.cekej?.zaloha) {
          const zal = {
            ...zaklad,
            zaber: `${z?.id || ''} (záloha)`,
            zaberKlic: `${z?.id || ''}.zaloha`,
            zaloha: true,
            sekund: z.cekej.zaloha.sekund ?? z?.sekund ?? 0,
          };
          pridej(z.cekej.zaloha, 'titulek', zal);
          pridej(z.cekej.zaloha, 'titulekBezUtesu', zal);
        }
      }
    }
  }
  return nalezene.filter((t, i) => nalezene.findIndex((u) => u.cs == t.cs && u.en == t.en) == i);
}

// Pevné titulky filmu (české a anglické dohromady); věta s {N} se nenamlouvá, má proměnné číslo
export function titulkyFilmu(soubor) {
  return replikyFilmu(soubor).map(({ cs, en }) => ({ cs, en }));
}

const chyba = (kde, co) => {
  throw Error(`namluvení filmu, ${kde}: ${co}`);
};

// Vrací seznam varování; chyby v souborech vyhazuje jako výjimku. Řádek může mít nahrávku jen v jednom jazyce.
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
    if (r.zdroj !== undefined && (!r.zdroj || typeof r.zdroj != 'object' || Array.isArray(r.zdroj)))
      chyba(`${kde}.zdroj`, 'zdroj musí být objekt s jazyky');
    let jazyku = 0;
    for (const j of JAZYKY) {
      if (r[j] === undefined) {
        if (r.zdroj && r.zdroj[j] !== undefined) chyba(`${kde}.zdroj.${j}`, 'zdroj pro chybějící jazyk');
        continue;
      }
      jazyku++;
      if (typeof r[j] != 'string' || !normalizuj(r[j]) || r[j] != normalizuj(r[j]))
        chyba(`${kde}.${j}`, 'text musí být neprázdný, bez zalomení a krajních mezer');
      if (r.zdroj && r.zdroj[j] !== undefined && !ZDROJE.includes(r.zdroj[j]))
        chyba(`${kde}.zdroj.${j}`, `neznámý zdroj „${r.zdroj[j]}“ (povoleno: ${ZDROJE.join(', ')})`);
      const f = path.join(slozka, ID_NA_SOUBOR(j, r.id));
      if (!fs.existsSync(f)) chyba(kde, `chybí soubor ${f}`);
      const velikost = fs.statSync(f).size;
      if (velikost < 1000) chyba(kde, `${f} je prázdný nebo poškozený (${velikost} B)`);
      bajtu[j] += velikost;
    }
    if (!jazyku) chyba(kde, 'řádek musí mít nahrávku aspoň v jednom jazyce');
  });
  for (const j of JAZYKY)
    if (bajtu[j] > LIMIT_JAZYKA) chyba(j, `nahrávky mají ${bajtu[j]} B, limit je ${LIMIT_JAZYKA} B na jazyk`);

  const varovani = [];
  const titulky = titulkyFilmu(scenare);
  for (const t of titulky) {
    const chybi = JAZYKY.filter((j) => t[j] && !narace.radky.some((r) => r[j] == t[j]));
    if (chybi.length == JAZYKY.length) varovani.push(`titulek bez nahrávky: „${t.cs || t.en}“`);
    else for (const j of chybi) varovani.push(`titulek bez nahrávky (${j}): „${t[j]}“`);
  }
  for (const r of narace.radky) {
    const pritomne = JAZYKY.filter((j) => r[j]);
    const osi = pritomne.filter((j) => !titulky.some((t) => t[j] == r[j]));
    if (osi.length && osi.length == pritomne.length)
      varovani.push(`nahrávka bez titulku (text ve filmu se změnil?): „${r.cs || r.en}“`);
    else for (const j of osi) varovani.push(`nahrávka bez titulku (${j}, text ve filmu se změnil?): „${r[j]}“`);
  }
  return varovani;
}
