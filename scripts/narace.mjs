// Zpracování a ukládání namluvených replik filmu (issue #110, #117).
// Jako modul poskytuje sdílené zpracování (čištění, ořez ticha, dvouprůchodové loudnorm na −19 LUFS,
// AAC 64 kb/s mono 24 kHz) i bezpečné uložení jediné repliky bez smazání ostatních.
// Jako příkaz: node scripts/narace.mjs <složka s WAV a lines.json> [pokus, výchozí t0]
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { JAZYKY, SLOZKA_NARACE, ID_NA_SOUBOR, normalizuj, zdrojNahravky } from './validate-narace.mjs';

export const CIL_LUFS = -19;
export const CIL_TP = -2;
export const CIL_LRA = 7;
export const PREDSTIH_HLASU = 0.6; // s; odpovídá PREDSTIH v src/narrator.js

const CISTENI_FILTR = 'highpass=f=80:poles=2,afftdn=nr=8:nf=-55:tn=1:gs=10';

export function ffmpeg(args, opts = {}) {
  const p = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    ...opts,
  });
  if (p.error) throw Error('ffmpeg nelze spustit: ' + p.error.message);
  if (p.status) {
    const err = Buffer.isBuffer(p.stderr) ? p.stderr.toString('utf8') : String(p.stderr || '');
    throw Error('ffmpeg selhal: ' + err.split('\n').slice(-6).join('\n'));
  }
  return opts.encoding === null ? p.stdout : p.stderr;
}

export function ffprobeJson(soubor, extra = []) {
  const p = spawnSync('ffprobe', ['-v', 'error', '-of', 'json', ...extra, soubor], { encoding: 'utf8' });
  if (p.error) throw Error('ffprobe nelze spustit: ' + p.error.message);
  if (p.status) throw Error('ffprobe selhal: ' + p.stderr.trim());
  return JSON.parse(p.stdout || '{}');
}

export function delkaZvuku(soubor) {
  const info = ffprobeJson(soubor, ['-show_entries', 'format=duration:stream=duration,sample_rate']);
  const d = Number(info.format?.duration ?? info.streams?.[0]?.duration);
  return Number.isFinite(d) ? d : 0;
}

const POLE_MERENI = ['input_i', 'input_tp', 'input_lra', 'input_thresh', 'target_offset'];

// Změří hlasitost; u příliš krátkého nebo tichého záznamu vrátí null a použije se jednoprůchodové vyrovnání
export function zmer(soubor) {
  const out = ffmpeg([
    '-i',
    soubor,
    '-af',
    `loudnorm=I=${CIL_LUFS}:TP=${CIL_TP}:LRA=${CIL_LRA}:print_format=json`,
    '-f',
    'null',
    '-',
  ]);
  const i = out.lastIndexOf('{');
  const konec = i >= 0 ? out.indexOf('}', i) : -1;
  if (i < 0 || konec < i) return null;
  try {
    const m = JSON.parse(out.slice(i, konec + 1));
    return POLE_MERENI.every((k) => Number.isFinite(Number(m[k]))) ? m : null;
  } catch {
    return null;
  }
}

// Dvouprůchodové vyrovnání na −19 LUFS a zakódování do AAC 64 kb/s mono 24 kHz; zapisuje atomicky
export function zakoduj(wav, cil) {
  const m = zmer(wav);
  const norm = m
    ? `loudnorm=I=${CIL_LUFS}:TP=${CIL_TP}:LRA=${CIL_LRA}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}` +
      `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
    : `loudnorm=I=${CIL_LUFS}:TP=${CIL_TP}:LRA=${CIL_LRA}`;
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  const docasny = `${cil}.${process.pid}.${Date.now()}.tmp.m4a`;
  try {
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
      docasny,
    ]);
    fs.renameSync(docasny, cil);
  } catch (e) {
    fs.rmSync(docasny, { force: true });
    throw e;
  }
}

function nactiVzorky(soubor, ciloveVzorkovani = null) {
  const info = ffprobeJson(soubor, ['-select_streams', 'a:0', '-show_entries', 'stream=sample_rate']);
  const vzorkovani = ciloveVzorkovani || Number(info.streams?.[0]?.sample_rate) || 48000;
  const args = ['-i', soubor, '-ac', '1'];
  if (ciloveVzorkovani) args.push('-ar', String(ciloveVzorkovani));
  args.push('-f', 'f32le', 'pipe:1');
  const buf = ffmpeg(args, { encoding: null });
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return { vzorky: new Float32Array(ab), vzorkovani };
}

// Změří surový WAV před jakoukoli úpravou: skutečnou špičku a přepálení (clipping)
export function analyzujSurovy(wav) {
  const { vzorky, vzorkovani } = nactiVzorky(wav);
  let spicka = 0,
    orezaneVzorky = 0,
    souvisle = 0,
    maxSouvisle = 0;
  for (let i = 0; i < vzorky.length; i++) {
    const a = Math.abs(vzorky[i]);
    if (a > spicka) spicka = a;
    if (a >= 0.995) {
      orezaneVzorky++;
      souvisle++;
      if (souvisle > maxSouvisle) maxSouvisle = souvisle;
    } else souvisle = 0;
  }
  const spickaDb = spicka > 1e-9 ? 20 * Math.log10(spicka) : -120;
  return {
    vzorkovani,
    delkaSurova: vzorkovani ? vzorky.length / vzorkovani : 0,
    spickaDb,
    orezaneVzorky,
    maxSouvisle,
    prepalene: spickaDb >= -0.3 && (orezaneVzorky >= 3 || maxSouvisle >= 2),
  };
}

// Najde bezpečné meze ořezu na 10ms oknech: nejdřív souvislou řeč, pak se roztáhne na tiché souhlásky a nechá rezervu
export function najdiMezeOrezu(vzorky, vzorkovani) {
  const delka = vzorkovani ? vzorky.length / vzorkovani : 0;
  const krok = Math.max(1, Math.round(vzorkovani * 0.01)); // 10 ms
  const oken = Math.floor(vzorky.length / krok);
  if (oken < 15) return { prazdne: true, delka };

  const db = new Float32Array(oken);
  let spickaRmsDb = -120;
  for (let i = 0; i < oken; i++) {
    let s = 0;
    const zaklad = i * krok;
    for (let j = 0; j < krok; j++) {
      const v = vzorky[zaklad + j];
      s += v * v;
    }
    const rms = Math.sqrt(s / krok);
    const vDb = rms > 1e-9 ? 20 * Math.log10(rms) : -120;
    db[i] = vDb;
    if (vDb > spickaRmsDb) spickaRmsDb = vDb;
  }
  if (spickaRmsDb < -54) return { prazdne: true, delka, spickaRmsDb };

  const serazene = Array.from(db).sort((a, b) => a - b);
  const p15 = serazene[Math.floor(oken * 0.15)];
  const sumDb = Math.min(p15, -50, spickaRmsDb - 15);
  const prahJadra = Math.max(-50, Math.min(-22, Math.max(sumDb + 12, spickaRmsDb - 26)));

  // Souvislá řeč (aspoň 40 ms), aby osamělé cvaknutí klávesy na okraji neposunulo ořez
  let prvni = -1,
    posledni = -1,
    rada = 0;
  for (let i = 0; i < oken; i++) {
    if (db[i] >= prahJadra) {
      rada++;
      if (rada >= 4) {
        if (prvni < 0) prvni = i - 3;
        posledni = i;
      }
    } else rada = 0;
  }
  if (prvni < 0) {
    for (let i = 0; i < oken; i++) {
      if (db[i] >= prahJadra) {
        if (prvni < 0) prvni = i;
        posledni = i;
      }
    }
  }
  if (prvni < 0) return { prazdne: true, delka, spickaRmsDb, sumDb };

  // Rozšíření na měkké začátky a konce slov (sykavky, výdechy), max 350 ms vpředu a 450 ms vzadu
  const prahMekky = Math.max(-52, Math.min(prahJadra - 6, sumDb + 5));
  let mezera = 0;
  for (let i = prvni - 1; i >= Math.max(0, prvni - 35); i--) {
    if (db[i] >= prahMekky) {
      prvni = i;
      mezera = 0;
    } else if (++mezera > 2) break;
  }
  mezera = 0;
  for (let i = posledni + 1; i <= Math.min(oken - 1, posledni + 45); i++) {
    if (db[i] >= prahMekky) {
      posledni = i;
      mezera = 0;
    } else if (++mezera > 3) break;
  }

  const aktivniDelka = (posledni - prvni + 1) * 0.01;
  if (aktivniDelka < 0.15) return { prazdne: true, delka, spickaRmsDb, sumDb, aktivniDelka };

  const od = Math.max(0, Math.round((prvni * 0.01 - 0.08) * 1000) / 1000);
  const do_ = Math.min(delka, Math.round(((posledni + 1) * 0.01 + 0.15) * 1000) / 1000);
  return { prazdne: false, od, do: do_, aktivniDelka, sumDb, spickaRmsDb };
}

// Plné zpracování živé nahrávky: analýza surového WAV, mírné čištění, bezpečný ořez ticha a sdílené zakódování na −19 LUFS
export function zpracujNahravku(surovyWav, cilM4a, { limitSekund = 0 } = {}) {
  const surove = analyzujSurovy(surovyWav);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-narace-'));
  try {
    const vycisteny = path.join(tmp, 'vycisteny.wav');
    ffmpeg(['-i', surovyWav, '-af', CISTENI_FILTR, '-ac', '1', '-ar', '48000', '-c:a', 'pcm_f32le', vycisteny]);
    const { vzorky, vzorkovani } = nactiVzorky(vycisteny, 48000);
    const meze = najdiMezeOrezu(vzorky, vzorkovani);
    if (meze.prazdne) {
      return {
        ok: false,
        prazdne: true,
        delkaSurova: surove.delkaSurova,
        delka: 0,
        orezOd: 0,
        orezDo: 0,
        spickaDb: surove.spickaDb,
        lufs: null,
        truePeak: null,
        vstupLufs: null,
        velikost: 0,
        varovani: [
          {
            kod: 'prazdne',
            zavaznost: 'chyba',
            text: 'Nahrávka je prázdná nebo obsahuje jen ticho. Zkontroluj mikrofon a zkus to znovu.',
          },
        ],
      };
    }

    const delkaOrezu = Math.max(0.1, meze.do - meze.od);
    const fadeIn = Math.min(0.015, delkaOrezu * 0.15);
    const fadeOut = Math.min(0.03, delkaOrezu * 0.2);
    const fadeOutOd = Math.max(0, delkaOrezu - fadeOut);
    const orezany = path.join(tmp, 'orezany.wav');
    ffmpeg([
      '-i',
      vycisteny,
      '-af',
      `atrim=start=${meze.od.toFixed(3)}:end=${meze.do.toFixed(3)},asetpts=PTS-STARTPTS,` +
        `afade=t=in:st=0:d=${fadeIn.toFixed(3)},afade=t=out:st=${fadeOutOd.toFixed(3)}:d=${fadeOut.toFixed(3)}`,
      '-ac',
      '1',
      '-ar',
      '48000',
      '-c:a',
      'pcm_f32le',
      orezany,
    ]);

    const vstup = zmer(orezany);
    zakoduj(orezany, cilM4a);
    const vystup = zmer(cilM4a);
    const delka = delkaZvuku(cilM4a);
    const velikost = fs.statSync(cilM4a).size;
    const vstupLufs = vstup ? Number(vstup.input_i) : null;
    const lufs = vystup ? Number(vystup.input_i) : null;
    const truePeak = vystup ? Number(vystup.input_tp) : null;

    const varovani = [];
    if (surove.prepalene) {
      varovani.push({
        kod: 'prepalene',
        zavaznost: 'varovani',
        text: `Nahrávka je přepálená (špička ${surove.spickaDb.toFixed(1)} dBFS, ${surove.orezaneVzorky} oříznutých vzorků). Ztlum vstup nebo mluv dál od mikrofonu.`,
      });
    }
    if (surove.spickaDb < -28 || (vstupLufs !== null && vstupLufs < -38)) {
      varovani.push({
        kod: 'tiche',
        zavaznost: 'varovani',
        text: `Nahrávka byla příliš tichá (špička ${surove.spickaDb.toFixed(1)} dBFS). Zesílení na −19 LUFS může vytáhnout šum — zkus mluvit blíž k mikrofonu.`,
      });
    }
    if (limitSekund > 0 && delka > limitSekund) {
      varovani.push({
        kod: 'prilisDlouhe',
        zavaznost: 'varovani',
        text: `Nahrávka (${delka.toFixed(1)} s) je delší než titulek na obrazovce (${limitSekund.toFixed(1)} s) — film konec utne.`,
      });
    } else if (limitSekund > 0 && delka > limitSekund - PREDSTIH_HLASU) {
      varovani.push({
        kod: 'prilisDlouhe',
        zavaznost: 'varovani',
        text: `Nahrávka (${delka.toFixed(1)} s) je těsně na hraně titulku (${limitSekund.toFixed(1)} s; hlas začíná s ${PREDSTIH_HLASU.toFixed(1)} s odstupem) — konec může být utnutý.`,
      });
    }

    return {
      ok: true,
      prazdne: false,
      delkaSurova: surove.delkaSurova,
      delka,
      orezOd: meze.od,
      orezDo: Math.max(0, surove.delkaSurova - meze.do),
      spickaDb: surove.spickaDb,
      lufs,
      truePeak,
      vstupLufs,
      velikost,
      varovani,
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function nactiNaraci(slozka = SLOZKA_NARACE) {
  const f = path.join(slozka, 'narace.json');
  if (!fs.existsSync(f)) {
    return {
      poznamka: 'Namluvení titulků filmu. Soubory vznikají mimo build, viz scripts/narace.mjs a scripts/namluvit.mjs.',
      radky: [],
    };
  }
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}

// Bezpečně zapíše jednu nahrávku v jednom jazyce a upraví jen její řádek v narace.json; ostatní soubory zůstávají beze změny
export function ulozNahravkuDoNarace({
  slozkaNarace = SLOZKA_NARACE,
  jazyk,
  text,
  druhyText = '',
  zaber = '',
  zdrojM4a,
  zdrojTyp = 'autor',
  vychoziId = null,
}) {
  if (!JAZYKY.includes(jazyk)) throw Error(`neznámý jazyk: ${jazyk}`);
  const cistyText = normalizuj(text);
  const cistyDruhy = normalizuj(druhyText);
  if (!cistyText) throw Error('text repliky nesmí být prázdný');
  const druhyJazyk = JAZYKY.find((j) => j != jazyk);

  const narace = nactiNaraci(slozkaNarace);
  let radek =
    (vychoziId !== null ? narace.radky.find((r) => r.id == vychoziId) : null) ||
    narace.radky.find((r) => r[jazyk] == cistyText) ||
    (cistyDruhy ? narace.radky.find((r) => r[druhyJazyk] == cistyDruhy) : null) ||
    (zaber ? narace.radky.find((r) => r.zaber == zaber) : null);

  if (!radek) {
    const dalsiId = narace.radky.reduce((m, r) => Math.max(m, r.id), -1) + 1;
    radek = { id: vychoziId !== null ? vychoziId : dalsiId };
    narace.radky.push(radek);
  }

  // Zapamatuj si zdroje pro všechny přítomné jazyky na řádku (existující bez pole zdroj byly syntetické)
  const zdroje = {};
  for (const j of JAZYKY) {
    if (j == jazyk) zdroje[j] = zdrojTyp;
    else if (radek[j]) zdroje[j] = zdrojNahravky(radek, j);
  }
  radek[jazyk] = cistyText;
  if (zaber) radek.zaber = zaber;
  radek.zdroj = zdroje;

  const cil = path.join(slozkaNarace, ID_NA_SOUBOR(jazyk, radek.id));
  fs.mkdirSync(path.dirname(cil), { recursive: true });
  const docasnyZvuk = `${cil}.${process.pid}.${Date.now()}.tmp.m4a`;
  try {
    fs.copyFileSync(zdrojM4a, docasnyZvuk);
    fs.renameSync(docasnyZvuk, cil);
  } catch (e) {
    fs.rmSync(docasnyZvuk, { force: true });
    throw e;
  }

  const jsonCesta = path.join(slozkaNarace, 'narace.json');
  const docasnyJson = `${jsonCesta}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(docasnyJson, JSON.stringify(narace, null, 1) + '\n');
    fs.renameSync(docasnyJson, jsonCesta);
  } catch (e) {
    fs.rmSync(docasnyJson, { force: true });
    throw e;
  }
  return { radek, soubor: cil, narace };
}

// Dávkový převod ze složky WAV souborů (Colab výstup); nemaže zbytek data/narace/
if (path.resolve(process.argv[1] || '') == fileURLToPath(import.meta.url)) {
  const [, , vstup, pokus = 't0'] = process.argv;
  if (!vstup) {
    console.error('použití: node scripts/narace.mjs <složka s WAV a lines.json> [pokus, výchozí t0]');
    process.exit(1);
  }
  const radky = JSON.parse(fs.readFileSync(path.join(vstup, 'lines.json'), 'utf8'));
  const soubory = fs.readdirSync(vstup);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-davka-'));
  try {
    for (const r of radky) {
      for (const j of JAZYKY) {
        if (!r[j]) continue;
        const nazev = soubory.find((f) =>
          new RegExp(`^film_${j}_${String(r.id).padStart(2, '0')}_[a-z]+_${pokus}\\.wav$`).test(f),
        );
        if (!nazev) throw Error(`chybí nahrávka pro jazyk ${j}, věta ${r.id}, pokus ${pokus} ve složce ${vstup}`);
        const hotovo = path.join(tmp, `${j}-${r.id}.m4a`);
        zakoduj(path.join(vstup, nazev), hotovo);
        ulozNahravkuDoNarace({
          slozkaNarace: SLOZKA_NARACE,
          jazyk: j,
          text: r[j],
          druhyText: r[JAZYKY.find((x) => x != j)] || '',
          zdrojM4a: hotovo,
          zdrojTyp: 'synteticky',
          vychoziId: r.id,
        });
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const narace = nactiNaraci(SLOZKA_NARACE);
  for (const j of JAZYKY) {
    const radkyJ = narace.radky.filter((r) => r[j]);
    const velikost = radkyJ.reduce((s, r) => s + fs.statSync(path.join(SLOZKA_NARACE, ID_NA_SOUBOR(j, r.id))).size, 0);
    console.log(`${j}: ${radkyJ.length} nahrávek, ${(velikost / 1e6).toFixed(2)} MB`);
  }
}
