// Checks that the text check watches the local tables *_TEXTS in src/*.js too: node tests/texts.mjs
// A missing key, an empty text or another shape in English has to fail the build.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { checkTexts, checkLocalTexts, tablesInCode } from '../scripts/texts.mjs';
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src');
const sources = Object.fromEntries(
  fs
    .readdirSync(SRC)
    .filter((f) => f.endsWith('.js'))
    .map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]),
);
let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};
const error = (fileList) => {
  try {
    checkLocalTexts(fileList);
    return '';
  } catch (e) {
    return e.message;
  }
};
const sAdjust = (f, what) => ({ ...sources, [f]: sources[f].replace(what[0], what[1]) });
try {
  checkTexts();
  over('the texts in src/texts.js are in both languages', true);
} catch (e) {
  over('the texts in src/texts.js are in both languages', false, e.message);
}
const names = Object.values(sources).flatMap((code) => tablesInCode(code).map((t) => t.name));
const expected = [
  'RESEARCH_TEXTS',
  'TIMELINE_TEXTS',
  'DISTURBANCE_TEXTS',
  'RARE_TEXTS',
  'LAYOUT_TEXTS',
  'ABOVE_TEXTS',
  'LENS_TEXTS',
  'FILM_TEXTS',
  'FILMCAM_TEXTS',
];
over(
  'the check finds all nine local tables',
  expected.every((j) => names.includes(j)),
  names.join(', '),
);
over('the current local tables pass', !error(sources));
{
  const m = error(
    sAdjust('above-water.js', ["en: { above: 'Above the surface' },", 'en: {},']),
  );
  over('a missing key in the English table fails the check', m.includes('ABOVE_TEXTS.en.above: missing'), m.split('\n')[1]);
}
{
  const m = error(sAdjust('disturbances.js', ["short: 'Warming',\n", '']));
  over(
    'a missing nested key fails the check',
    m.includes('DISTURBANCE_TEXTS.en.kinds.warming.short: missing'),
    m.split('\n')[1],
  );
}
{
  const m = error(sAdjust('above-water.js', ["above: 'Above the surface'", "above: '   '"]));
  over('an empty text fails the check', m.includes('ABOVE_TEXTS.en.above: empty text'), m.split('\n')[1]);
}
{
  const m = error(sAdjust('above-water.js', ["above: 'Above the surface'", "above: () => 'Above the surface'"]));
  over('another shape in English fails the check', m.includes('ABOVE_TEXTS.en.above: should be a text'), m.split('\n')[1]);
}
{
  const m = error({ 'x.js': "const X_TEXTS = { cs: { a: 'Ahoj' } };" });
  over('a missing English language fails the check', m.includes('X_TEXTS: missing language en'), m.split('\n')[1]);
}
process.exit(errorCount ? 1 : 0);
