// Texty z src/texts.js a místních tabulek *_TEXTY pro sestavení a kontrola, že v každém jazyce je všechno: chybějící překlad shodí sestavení.
import fs from 'fs';
import vm from 'vm';

const SRC = new URL('../src/', import.meta.url);
const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const code = read('src/texts.js');
export const { TEXTY, zvolJazyk } = vm.runInNewContext(code + ';({ TEXTY, zvolJazyk })', {});

const forms = (v) => (typeof v == 'string' ? [v] : Object.values(v));
const values = (v) =>
  [
    ...new Set(
      forms(v)
        .join(' ')
        .match(/\{\w+\}/g),
    ),
  ]
    .sort()
    .join();

export function checkTexts(texts = TEXTY) {
  const errors = [],
    languages = Object.keys(texts),
    keys = [...new Set(languages.flatMap((l) => Object.keys(texts[l])))];
  for (const k of keys) {
    for (const l of languages) {
      const v = texts[l][k];
      if (v === undefined || forms(v).some((t) => !t.trim())) errors.push(`${l}: chybí ${k}`);
      else if (typeof v != 'string') {
        const need = new Intl.PluralRules(l).resolvedOptions().pluralCategories;
        for (const c of need) if (!v[c]) errors.push(`${l}: ${k} nemá tvar ${c}`);
      }
    }
    if (languages.every((l) => texts[l][k] !== undefined))
      if (new Set(languages.map((l) => values(texts[l][k]))).size > 1) errors.push(`${k}: liší se {hodnoty}`);
  }
  // klíče, o které si kód říká: napsané celé a ty, které skládá z id v atlasu
  const used = new Set();
  for (const f of fs.readdirSync(SRC))
    for (const [, k] of read('src/' + f).matchAll(/\btx\(\s*'([\w.]+)'\s*[,)]/g)) used.add(k);
  for (const [, k] of read('src/atlas.js').matchAll(/^ {8}k: '(\w+)'/gm))
    for (const n of [`species.${k}`, `atlas.${k}.text`, `atlas.${k}.size`, `atlas.${k}.food`]) used.add(n);
  for (const k of used) if (!keys.includes(k)) errors.push('chybí klíč ' + k);
  if (errors.length) throw Error('texty:\n' + errors.join('\n'));
}

// konec objektového literálu, který začíná na start (znak {); počítá i závorky v šablonách a řetězcích
function konecObjektu(kod, start) {
  let i = start,
    hloubka = 0;
  const retezec = (q) => {
      i++;
      while (i < kod.length) {
        if (kod[i] == '\\') i += 2;
        else if (kod[i] == q) return i++;
        else i++;
      }
      throw Error('chybí konec řetězce');
    },
    sablona = () => {
      i++;
      while (i < kod.length) {
        if (kod[i] == '\\') i += 2;
        else if (kod[i] == '`') return i++;
        else if (kod[i] == '$' && kod[i + 1] == '{') {
          i += 2;
          let d = 1;
          while (d) {
            const c = kod[i];
            if (c === undefined) throw Error('chybí konec šablony');
            if (c == "'" || c == '"') retezec(c);
            else if (c == '`') sablona();
            else if (c == '/' && kod[i + 1] == '/') while (i < kod.length && kod[i] != '\n') i++;
            else if (c == '/' && kod[i + 1] == '*') {
              i += 2;
              while (i < kod.length && !(kod[i] == '*' && kod[i + 1] == '/')) i++;
              i += 2;
            } else {
              if (c == '{') d++;
              else if (c == '}') d--;
              i++;
            }
          }
        } else i++;
      }
      throw Error('chybí konec šablony');
    };
  while (i < kod.length) {
    const c = kod[i];
    if (c == "'" || c == '"') retezec(c);
    else if (c == '`') sablona();
    else if (c == '/' && kod[i + 1] == '/') while (i < kod.length && kod[i] != '\n') i++;
    else if (c == '/' && kod[i + 1] == '*') {
      i += 2;
      while (i < kod.length && !(kod[i] == '*' && kod[i + 1] == '/')) i++;
      i += 2;
    } else {
      if (c == '{') hloubka++;
      else if (c == '}' && --hloubka == 0) return i + 1;
      i++;
    }
  }
  throw Error('chybí konec objektu');
}

// najde všechny const/let/var NAME_TEXTY = { ... } v kódu a přečte je bez spuštění zbytku souboru
export function tabulkyVKodu(kod) {
  const out = [];
  for (const m of kod.matchAll(/\b(?:const|let|var)\s+(\w+_TEXTY)\s*=\s*\{/g)) {
    const od = m.index + m[0].length - 1,
      po = konecObjektu(kod, od);
    out.push({ jmeno: m[1], tabulka: vm.runInNewContext('(' + kod.slice(od, po) + ')', {}) });
  }
  return out;
}

const jeObjekt = (v) => v && typeof v == 'object' && !Array.isArray(v),
  placeholder = (s) =>
    [...new Set(s.match(/\{\w+\}/g))].sort().join();

function zkontrolujUzel(u, kde, chyby) {
  if (typeof u == 'string') {
    if (!u.trim()) chyby.push(`${kde}: prázdný text`);
  } else if (typeof u == 'function') {
    if (!u.toString().trim()) chyby.push(`${kde}: prázdná funkce`);
  } else if (jeObjekt(u)) {
    if (!Object.keys(u).length) chyby.push(`${kde}: prázdný objekt`);
    for (const k of Object.keys(u)) zkontrolujUzel(u[k], `${kde}.${k}`, chyby);
  } else chyby.push(`${kde}: neočekávaná hodnota`);
}

function srovnejUzel(a, b, kde, chyby) {
  if (typeof a == 'string') {
    if (typeof b != 'string') return void chyby.push(`${kde}: má být text`);
    if (!b.trim()) chyby.push(`${kde}: prázdný text`);
    if (placeholder(a) != placeholder(b)) chyby.push(`${kde}: liší se {hodnoty}`);
  } else if (typeof a == 'function') {
    if (typeof b != 'function') chyby.push(`${kde}: má být funkce`);
  } else if (jeObjekt(a)) {
    if (!jeObjekt(b)) return void chyby.push(`${kde}: má být objekt`);
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    for (const k of keys) {
      if (!(k in b)) chyby.push(`${kde}.${k}: chybí`);
      else if (!(k in a)) chyby.push(`${kde}.${k}: navíc`);
      else srovnejUzel(a[k], b[k], `${kde}.${k}`, chyby);
    }
  } else if (typeof b != typeof a) chyby.push(`${kde}: jiný typ`);
}

export function checkLocalTexts(soubory) {
  const zdroje =
      soubory || Object.fromEntries(fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).map((f) => [f, read('src/' + f)])),
    errors = [];
  for (const [f, kod] of Object.entries(zdroje)) {
    let tabulky;
    try {
      tabulky = tabulkyVKodu(kod);
    } catch (e) {
      errors.push(`${f}: ${e.message}`);
      continue;
    }
    for (const { jmeno, tabulka } of tabulky) {
      if (!jeObjekt(tabulka)) {
        errors.push(`${jmeno}: není objekt`);
        continue;
      }
      for (const l of ['cs', 'en']) if (!jeObjekt(tabulka[l])) errors.push(`${jmeno}: chybí jazyk ${l}`);
      if (!jeObjekt(tabulka.cs)) continue;
      zkontrolujUzel(tabulka.cs, `${jmeno}.cs`, errors);
      for (const l of Object.keys(tabulka)) {
        if (l == 'cs') continue;
        if (!jeObjekt(tabulka[l])) {
          if (l != 'en') errors.push(`${jmeno}.${l}: není objekt`);
          continue;
        }
        srovnejUzel(tabulka.cs, tabulka[l], `${jmeno}.${l}`, errors);
      }
    }
  }
  if (errors.length) throw Error('místní texty:\n' + errors.join('\n'));
}
