// Ověří kontrolu namluvení filmu i sdílené zpracování zvuku: node tests/narace.mjs
// Chybějící nebo malý soubor a překročený limit musí shodit sestavení, jednojazyčný řádek projde.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import {
  ID_NA_SOUBOR,
  LIMIT_JAZYKA,
  SLOZKA_NARACE,
  overNaraci,
  replikyFilmu,
  titulkyFilmu,
  zdrojNahravky,
} from '../scripts/validate-narace.mjs';
import { CIL_LUFS, ffprobeJson, najdiMezeOrezu, ulozNahravkuDoNarace, zmer, zpracujNahravku } from '../scripts/narace.mjs';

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
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

// Vyrobí 16-bit mono WAV s tichem před a za signálem podobným řeči (víc harmonických + slabiková obálka)
function vyrobWav(cesta, { tichoPred = 1.2, rec = 1.8, tichoZa = 1.2, amplituda = 0.25, sr = 48000 } = {}) {
  const celkem = Math.round((tichoPred + rec + tichoZa) * sr);
  const od = Math.round(tichoPred * sr);
  const do_ = od + Math.round(rec * sr);
  const b = Buffer.alloc(44 + celkem * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + celkem * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(celkem * 2, 40);
  for (let i = 0; i < celkem; i++) {
    let v = 0;
    if (i >= od && i < do_) {
      const t = (i - od) / sr;
      const u = (i - od) / (do_ - od);
      // Měkký náběh i dojezd (napodobuje počáteční a koncové souhlásky) + modulace slabik
      const hrana = Math.min(1, t / 0.08) * Math.min(1, (rec - t) / 0.08);
      const slabiky = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.5 * t);
      const hlas =
        0.5 * Math.sin(2 * Math.PI * 165 * t) +
        0.3 * Math.sin(2 * Math.PI * 330 * t) +
        0.15 * Math.sin(2 * Math.PI * 690 * t) +
        0.05 * Math.sin(2 * Math.PI * 1450 * t);
      v = hlas * hrana * slabiky * amplituda * (0.85 + 0.15 * Math.sin(Math.PI * u));
    }
    const clamped = Math.max(-1, Math.min(1, v));
    b.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(cesta, b);
}

const scenare = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8'));
const narace = JSON.parse(fs.readFileSync(path.join(SLOZKA_NARACE, 'narace.json'), 'utf8'));

// skutečná data v repozitáři
over('skutečné nahrávky projdou', hlasi(() => overNaraci(narace, scenare)) === '');
const titulky = titulkyFilmu(scenare);
const repliky = replikyFilmu(scenare);
over('repliky mají 29 pevných titulků v pořadí hlavního filmu', repliky.length == 29 && repliky[0].zaber == 'z01' && repliky.at(-1).zaber == 'z38');
over('věta s proměnným číslem se nenamlouvá', !titulky.some((t) => (t.cs + t.en).includes('{N}')));
over(
  'titulky se normalizují na jednu řádku',
  titulky.every((t) => !/\s{2}|\n/.test(t.cs + t.en)),
);
over('délka titulku na obrazovce respektuje titulekOd a titulekDo', repliky[0].trvani == 8 && repliky[1].trvani == 6 && repliky.at(-1).trvani == 10.5);
over('starší řádek bez pole zdroj se bere jako syntetický', zdrojNahravky(narace.radky[0], 'cs') == 'synteticky');

// vymyšlená složka s tělem, které jde nahrát i zničit
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'narace-'));
try {
  const radky = [{ id: 0, cs: 'Ahoj.', en: 'Hello.' }];
  const zapis = (velikost = 2000, jazyky = ['cs', 'en']) => {
    for (const j of jazyky) {
      const f = path.join(tmp, ID_NA_SOUBOR(j, 0));
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, Buffer.alloc(velikost));
    }
  };
  zapis();
  over('platná nahrávka projde', hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp)) === '');
  fs.rmSync(path.join(tmp, ID_NA_SOUBOR('en', 0)));
  over('chybějící soubor shodí kontrolu', /chybí soubor/.test(hlasi(() => overNaraci({ radky }, { scenare: [] }, tmp))));

  // jednojazyčný řádek (jen česky, bez angličtiny)
  const jenCs = [{ id: 0, cs: 'Ahoj.', zdroj: { cs: 'autor' } }];
  over('řádek jen v jednom jazyce projde kontrolou', hlasi(() => overNaraci({ radky: jenCs }, { scenare: [] }, tmp)) === '');
  const sTitulkem = (cs, en) => ({ scenare: [{ sceny: [{ zabery: [{ titulek: { cs, en } }] }] }] });
  const vCs = overNaraci({ radky: jenCs }, sTitulkem('Ahoj.', 'Hello.'), tmp);
  over('jednojazyčný řádek varuje jen za chybějící druhý jazyk', vCs.length == 1 && vCs[0].includes('(en)'));
  over(
    'řádek bez jediného jazyka shodí kontrolu',
    /aspoň v jednom jazyce/.test(hlasi(() => overNaraci({ radky: [{ id: 0 }] }, { scenare: [] }, tmp))),
  );
  over(
    'neznámý zdroj shodí kontrolu',
    /neznámý zdroj/.test(hlasi(() => overNaraci({ radky: [{ id: 0, cs: 'Ahoj.', zdroj: { cs: 'robot' } }] }, { scenare: [] }, tmp))),
  );
  over(
    'zdroj pro chybějící jazyk shodí kontrolu',
    /chybějící jazyk/.test(hlasi(() => overNaraci({ radky: [{ id: 0, cs: 'Ahoj.', zdroj: { cs: 'autor', en: 'autor' } }] }, { scenare: [] }, tmp))),
  );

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
  const v1 = overNaraci({ radky }, sTitulkem('Jiná věta.', 'Another sentence.'), tmp);
  over('titulek bez nahrávky jen varuje', v1.some((v) => v.startsWith('titulek bez nahrávky')) && v1.length == 2);
  const v2 = overNaraci({ radky }, sTitulkem('Ahoj.', 'Hello.'), tmp);
  over('shodný titulek je bez varování', v2.length == 0);

  // čistý Node test algoritmu ořezu ticha (běží i v CI bez ffmpeg)
  const sr = 48000;
  const vzorky = new Float32Array(Math.round(4.0 * sr));
  for (let i = Math.round(1.2 * sr); i < Math.round(2.8 * sr); i++) {
    vzorky[i] = 0.25 * Math.sin((2 * Math.PI * 220 * i) / sr);
  }
  const meze = najdiMezeOrezu(vzorky, sr);
  over('najdiMezeOrezu ořízne ticho s rezervou bez ukousnutí', !meze.prazdne && meze.od > 0.9 && meze.od < 1.2 && meze.do > 2.8 && meze.do < 3.1);
  over('najdiMezeOrezu pozná prázdné ticho', najdiMezeOrezu(new Float32Array(sr), sr).prazdne);

  // zpracování zvuku přes ffmpeg (přeskočí se jen v prostředí bez ffmpeg, např. čistý Node v GitHub CI)
  const maFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;
  const m4aProUlozeni = path.join(tmp, 'norm.m4a');
  if (maFfmpeg) {
    const wavNorm = path.join(tmp, 'norm.wav');
    vyrobWav(wavNorm, { tichoPred: 1.4, rec: 1.8, tichoZa: 1.4, amplituda: 0.25 });
    const rNorm = zpracujNahravku(wavNorm, m4aProUlozeni, { limitSekund: 6 });
    const mNorm = zmer(m4aProUlozeni);
    const pNorm = ffprobeJson(m4aProUlozeni, ['-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels']);
    const proud = pNorm.streams?.[0] || {};
    over('čistá nahrávka se ořízne bez ukousnutí', rNorm.ok && rNorm.delka > 1.7 && rNorm.delka < 2.5, `${rNorm.delka?.toFixed(2)} s`);
    over(
      'hlasitost vyjde blízko −19 LUFS',
      mNorm && Math.abs(Number(mNorm.input_i) - CIL_LUFS) < 2.0,
      `${mNorm?.input_i} LUFS`,
    );
    over(
      'výstup má formát AAC 24 kHz mono',
      proud.codec_name == 'aac' && proud.sample_rate == '24000' && proud.channels == 1,
      JSON.stringify(proud),
    );
    over('čistá nahrávka je bez varování', rNorm.varovani.length == 0, JSON.stringify(rNorm.varovani));

    const wavTicho = path.join(tmp, 'ticho.wav');
    vyrobWav(wavTicho, { tichoPred: 1, rec: 1, tichoZa: 1, amplituda: 0 });
    const rTicho = zpracujNahravku(wavTicho, path.join(tmp, 'ticho.m4a'), { limitSekund: 6 });
    over('prázdná nahrávka hlásí chybu', !rTicho.ok && rTicho.prazdne && rTicho.varovani.some((w) => w.kod == 'prazdne'));

    const wavClip = path.join(tmp, 'clip.wav');
    vyrobWav(wavClip, { tichoPred: 0.5, rec: 1.4, tichoZa: 0.5, amplituda: 2.2 });
    const rClip = zpracujNahravku(wavClip, path.join(tmp, 'clip.m4a'), { limitSekund: 6 });
    over('přepálená nahrávka varuje', rClip.ok && rClip.varovani.some((w) => w.kod == 'prepalene'));

    const wavTiche = path.join(tmp, 'tiche.wav');
    vyrobWav(wavTiche, { tichoPred: 0.5, rec: 1.4, tichoZa: 0.5, amplituda: 0.025 });
    const rTiche = zpracujNahravku(wavTiche, path.join(tmp, 'tiche.m4a'), { limitSekund: 6 });
    over('příliš tichá nahrávka varuje', rTiche.ok && rTiche.varovani.some((w) => w.kod == 'tiche'), JSON.stringify(rTiche.varovani));

    const rDlouhe = zpracujNahravku(wavNorm, path.join(tmp, 'dlouhe.m4a'), { limitSekund: 1.5 });
    over('nahrávka delší než titulek varuje', rDlouhe.ok && rDlouhe.varovani.some((w) => w.kod == 'prilisDlouhe'));
  } else {
    console.log('skip  zpracování zvuku přes ffmpeg (ffmpeg/ffprobe není v PATH)');
    fs.writeFileSync(m4aProUlozeni, Buffer.alloc(2000));
  }

  // uložení jediné repliky na kopii data/narace/ nesmí změnit ostatní soubory
  const kopie = path.join(tmp, 'kopie-narace');
  fs.cpSync(SLOZKA_NARACE, kopie, { recursive: true });
  const otiskyPred = new Map();
  for (const j of ['cs', 'en'])
    for (const f of fs.readdirSync(path.join(kopie, j)))
      otiskyPred.set(`${j}/${f}`, sha256(path.join(kopie, j, f)));

  const ul = ulozNahravkuDoNarace({
    slozkaNarace: kopie,
    jazyk: 'cs',
    text: 'Pod hladinou začíná ráno.',
    druhyText: 'Below the surface, morning begins.',
    zaber: 'z03',
    zdrojM4a: m4aProUlozeni,
    zdrojTyp: 'autor',
  });
  let stejne = true;
  for (const [k, h] of otiskyPred) if (sha256(path.join(kopie, k)) != h) stejne = false;
  over('uložení nové české repliky nechá všechny ostatní soubory beze změny', stejne);
  over(
    'nová česká replika nemá anglický soubor a projde overNaraci',
    !fs.existsSync(path.join(kopie, ID_NA_SOUBOR('en', ul.radek.id))) &&
      ul.radek.zdroj?.cs == 'autor' &&
      hlasi(() => overNaraci(ul.narace, scenare, kopie)) === '',
  );
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(chyb ? `\n${chyb} chyb` : '\nv pořádku');
process.exit(chyb ? 1 : 0);
