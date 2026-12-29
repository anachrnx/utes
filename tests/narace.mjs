// Ověří kontrolu namluvení filmu: node tests/narace.mjs
// Chybějící nebo malý soubor a překročený limit musí shodit sestavení, titulek bez nahrávky jen upozorní.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { overNaraci, titulkyFilmu, ID_NA_SOUBOR, LIMIT_JAZYKA, SLOZKA_NARACE } from '../scripts/validate-narace.mjs';

let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const hlasi = (f) => {
  try {
    f();
    return '';
  } catch (e) {
    return e.message;
  }
};

const scenare = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8'));
const narace = JSON.parse(fs.readFileSync(path.join(SLOZKA_NARACE, 'narace.json'), 'utf8'));

// skutečná data v repozitáři
over('skutečné nahrávky projdou', hlasi(() => overNaraci(narace, scenare)) === '');
const titulky = titulkyFilmu(scenare);
over('věta s proměnným číslem se nenamlouvá', !titulky.some((t) => (t.cs + t.en).includes('{N}')));
over(
  'titulky se normalizují na jednu řádku',
  titulky.every((t) => !/\s{2}|\n/.test(t.cs + t.en)),
);

// vymyšlená složka s tělem, které jde nahrát i zničit
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'narace-'));
const radky = [{ id: 0, cs: 'Ahoj.', en: 'Hello.' }];
const zapis = (velikost = 2000) => {
  for (const j of ['cs', 'en']) {
    const f = path.join(tmp, ID_NA_SOUBOR(j, 0));
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.alloc(velikost));
  }
};
zapis();
over('platná nahrávka projde', hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp)) === '');
fs.rmSync(path.join(tmp, ID_NA_SOUBOR('en', 0)));
over('chybějící soubor shodí kontrolu', /chybí soubor/.test(hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp))));
zapis(10);
over(
  'příliš malý soubor shodí kontrolu',
  /prázdný|poškozený/.test(hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp))),
);
zapis(LIMIT_JAZYKA + 1);
over('překročený limit jazyka shodí kontrolu', /limit/.test(hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp))));
zapis();
over(
  'zdvojené id shodí kontrolu',
  /zdvojené/.test(hlasi(() => overNaraci({ radky: [radky[0], radky[0]] }, { scenare: [] }, tmp))),
);
over(
  'text se zalomením shodí kontrolu',
  /bez zalomení/.test(hlasi(() => overNaraci({ radky: [{ id: 0, cs: 'a\nb', en: 'x' }] }, { scenare: [] }, tmp))),
);

// varování: titulek bez nahrávky i nahrávka bez titulku
const sTitulkem = (cs, en) => ({ scenare: [{ sceny: [{ zabery: [{ titulek: { cs, en } }] }] }] });
const v1 = overNaraci({ radky }, sTitulkem('Jiná věta.', 'Another sentence.'), tmp);
over('titulek bez nahrávky jen varuje', v1.some((v) => v.startsWith('titulek bez nahrávky')) && v1.length == 2);
const v2 = overNaraci({ radky }, sTitulkem('Ahoj.', 'Hello.'), tmp);
over('shodný titulek je bez varování', v2.length == 0);
fs.rmSync(tmp, { recursive: true, force: true });

console.log(chyb ? `\n${chyb} chyb` : '\nv pořádku');
process.exit(chyb ? 1 : 0);
