// Ověří, že kontrola textů hlídá i místní tabulky *_TEXTY v src/*.js: node tests/texts.mjs
// Chybějící klíč, prázdný text nebo jiný tvar v angličtině musí shodit sestavení.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkTexts, checkLocalTexts, tabulkyVKodu } from '../scripts/texts.mjs';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const zdroje = Object.fromEntries(
  fs
    .readdirSync(SRC)
    .filter((f) => f.endsWith('.js'))
    .map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]),
);
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const chyba = (soubory) => {
  try {
    checkLocalTexts(soubory);
    return '';
  } catch (e) {
    return e.message;
  }
};
const sUprav = (f, co) => ({ ...zdroje, [f]: zdroje[f].replace(co[0], co[1]) });
try {
  checkTexts();
  over('texty v src/texts.js jsou v obou jazycích', true);
} catch (e) {
  over('texty v src/texts.js jsou v obou jazycích', false, e.message);
}
const jmena = Object.values(zdroje).flatMap((kod) => tabulkyVKodu(kod).map((t) => t.jmeno));
const ocekavane = [
  'VYZ_TEXTY',
  'OSA_TEXTY',
  'ZASAHY_TEXTY',
  'VZAC_TEXTY',
  'ROZ_TEXTY',
  'NAD_TEXTY',
  'COCKY_TEXTY',
  'FILM_TEXTY',
  'FILMKAM_TEXTY',
];
over(
  'kontrola najde všech devět místních tabulek',
  ocekavane.every((j) => jmena.includes(j)),
  jmena.join(', '),
);
over('současné místní tabulky projdou', !chyba(zdroje));
{
  const m = chyba(
    sUprav('above-water.js', ["en: { nad: 'Above the surface' },", 'en: {},']),
  );
  over('chybějící klíč v anglické tabulce shodí kontrolu', m.includes('NAD_TEXTY.en.nad: chybí'), m.split('\n')[1]);
}
{
  const m = chyba(sUprav('disturbances.js', ["kratky: 'Warming',\n", '']));
  over(
    'chybějící vnořený klíč shodí kontrolu',
    m.includes('ZASAHY_TEXTY.en.druhy.otepleni.kratky: chybí'),
    m.split('\n')[1],
  );
}
{
  const m = chyba(sUprav('above-water.js', ["nad: 'Above the surface'", "nad: '   '"]));
  over('prázdný text shodí kontrolu', m.includes('NAD_TEXTY.en.nad: prázdný text'), m.split('\n')[1]);
}
{
  const m = chyba(sUprav('above-water.js', ["nad: 'Above the surface'", "nad: () => 'Above the surface'"]));
  over('jiný tvar v angličtině shodí kontrolu', m.includes('NAD_TEXTY.en.nad: má být text'), m.split('\n')[1]);
}
{
  const m = chyba({ 'x.js': "const X_TEXTY = { cs: { a: 'Ahoj' } };" });
  over('chybějící anglický jazyk shodí kontrolu', m.includes('X_TEXTY: chybí jazyk en'), m.split('\n')[1]);
}
process.exit(chyb ? 1 : 0);
