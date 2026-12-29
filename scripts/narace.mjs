// Z namluvených WAV souborů udělá hotové nahrávky pro hru: node scripts/narace.mjs <složka> [pokus]
// Složka obsahuje film_<jazyk>_<id>_<režim>_t<pokus>.wav a lines.json (výstup Colab notebooku, issue #110).
// Každá nahrávka se vyrovná na stejnou hlasitost (dvouprůchodové loudnorm) a uloží jako AAC 64 kb/s mono do
// data/narace/<jazyk>/<id>.m4a; k tomu data/narace/narace.json. Potřebuje ffmpeg. Nahrávky se commitují,
// hra ani build žádný model nespouští.
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { JAZYKY, SLOZKA_NARACE, ID_NA_SOUBOR, normalizuj } from './validate-narace.mjs';

const [, , vstup, pokus = 't0'] = process.argv;
if (!vstup) {
  console.error('použití: node scripts/narace.mjs <složka s WAV a lines.json> [pokus, výchozí t0]');
  process.exit(1);
}
const CIL_LUFS = -19;
const radky = JSON.parse(fs.readFileSync(path.join(vstup, 'lines.json'), 'utf8'));
const soubory = fs.readdirSync(vstup);

const ffmpeg = (args) => {
  const p = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8' });
  if (p.status) throw Error('ffmpeg selhal: ' + p.stderr.split('\n').slice(-6).join('\n'));
  return p.stderr;
};

// Změří hlasitost; u příliš krátkého nebo tichého záznamu vrátí null a použije se jednoprůchodové vyrovnání
function zmer(wav) {
  const out = ffmpeg(['-i', wav, '-af', `loudnorm=I=${CIL_LUFS}:TP=-2:LRA=7:print_format=json`, '-f', 'null', '-']);
  const json = out.slice(out.lastIndexOf('{'));
  try {
    const m = JSON.parse(json);
    return Object.values(m).every((v) => Number.isFinite(Number(v))) ? m : null;
  } catch {
    return null;
  }
}

function zakoduj(wav, cil) {
  const m = zmer(wav);
  const norm = m
    ? `loudnorm=I=${CIL_LUFS}:TP=-2:LRA=7:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
      `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
    : `loudnorm=I=${CIL_LUFS}:TP=-2:LRA=7`;
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  // loudnorm uvnitř pracuje na 192 kHz, proto až za ním převod na 24 kHz
  ffmpeg([
    '-i',
    wav,
    '-af',
    `${norm},aresample=24000`,
    '-ac',
    '1',
    '-c:a',
    'aac',
    '-b:a',
    '64k',
    '-movflags',
    '+faststart',
    cil,
  ]);
}

fs.rmSync(SLOZKA_NARACE, { recursive: true, force: true });
const vysledek = [];
for (const r of radky) {
  const radek = { id: r.id };
  for (const j of JAZYKY) {
    const nazev = soubory.find((f) =>
      new RegExp(`^film_${j}_${String(r.id).padStart(2, '0')}_[a-z]+_${pokus}\\.wav$`).test(f),
    );
    if (!nazev) throw Error(`chybí nahrávka pro jazyk ${j}, věta ${r.id}, pokus ${pokus} ve složce ${vstup}`);
    zakoduj(path.join(vstup, nazev), path.join(SLOZKA_NARACE, ID_NA_SOUBOR(j, r.id)));
    radek[j] = normalizuj(r[j]);
  }
  vysledek.push(radek);
}
const narace = {
  poznamka: 'Namluvení titulků filmu. Soubory vznikly mimo build, viz scripts/narace.mjs a issue #110.',
  radky: vysledek,
};
fs.writeFileSync(path.join(SLOZKA_NARACE, 'narace.json'), JSON.stringify(narace, null, 1) + '\n');
for (const j of JAZYKY) {
  const velikost = vysledek.reduce((s, r) => s + fs.statSync(path.join(SLOZKA_NARACE, ID_NA_SOUBOR(j, r.id))).size, 0);
  console.log(`${j}: ${vysledek.length} nahrávek, ${(velikost / 1e6).toFixed(2)} MB`);
}
