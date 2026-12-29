// Texty z src/texts.js pro sestavení a kontrola, že v každém jazyce je všechno: chybějící překlad shodí sestavení.
import fs from 'fs';
import vm from 'vm';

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
  for (const f of fs.readdirSync(new URL('../src/', import.meta.url)))
    for (const [, k] of read('src/' + f).matchAll(/\btx\(\s*'([\w.]+)'\s*[,)]/g)) used.add(k);
  for (const [, k] of read('src/atlas.js').matchAll(/^ {8}k: '(\w+)'/gm))
    for (const n of [`species.${k}`, `atlas.${k}.text`, `atlas.${k}.size`, `atlas.${k}.food`]) used.add(n);
  for (const k of used) if (!keys.includes(k)) errors.push('chybí klíč ' + k);
  if (errors.length) throw Error('texty:\n' + errors.join('\n'));
}
