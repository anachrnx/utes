// Ověří celý postup nástroje pro namluvení vypravěče s falešným mikrofonem (issue #117):
// NODE_PATH=~/Developer/mtesar.com/node_modules node tests/namluvit.mjs [--screenshot cesta.png]
// Testuje vždy na kopii dat mimo repozitář, skutečné data/narace/ nikdy nemění.
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { createRequire } from 'module';
import { SLOZKA_NARACE, ID_NA_SOUBOR, overNaraci } from '../scripts/validate-narace.mjs';
import { CIL_LUFS, delkaZvuku, ffprobeJson, zmer } from '../scripts/narace.mjs';
import { spustServer } from '../scripts/namluvit.mjs';

const req = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = req('playwright'));
} catch {
  ({ chromium } = req(execSync('npm root -g').toString().trim() + '/playwright'));
}

let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
const sha256 = (f) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

const scIdx = process.argv.indexOf('--screenshot');
const screenshotCesta = scIdx >= 0 ? process.argv[scIdx + 1] : null;

// Falešný mikrofon: 1,0 s ticho + 1,8 s řečový signál + 2,5 s ticho (při 4s nahrávání se vždy chytí celá řeč i okraje)
function vyrobMikrofonWav(cesta) {
  const sr = 48000,
    tichoPred = 1.0,
    rec = 1.8,
    tichoZa = 2.5,
    celkem = Math.round((tichoPred + rec + tichoZa) * sr),
    od = Math.round(tichoPred * sr),
    do_ = od + Math.round(rec * sr),
    b = Buffer.alloc(44 + celkem * 2);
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
      const hrana = Math.min(1, t / 0.08) * Math.min(1, (rec - t) / 0.08);
      const slabiky = 0.55 + 0.45 * Math.sin(2 * Math.PI * 3.4 * t);
      const hlas =
        0.5 * Math.sin(2 * Math.PI * 170 * t) +
        0.3 * Math.sin(2 * Math.PI * 340 * t) +
        0.15 * Math.sin(2 * Math.PI * 710 * t) +
        0.05 * Math.sin(2 * Math.PI * 1500 * t);
      v = hlas * hrana * slabiky * 0.28;
    }
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
  }
  fs.writeFileSync(cesta, b);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-test-namluvit-'));
let beh = null;
let prohlizec = null;

try {
  const kopieNarace = path.join(tmp, 'narace');
  const kopieScenare = path.join(tmp, 'film-scripts.json');
  const suroveDir = path.join(tmp, 'surove');
  const mikWav = path.join(tmp, 'mikrofon.wav');

  fs.cpSync(SLOZKA_NARACE, kopieNarace, { recursive: true });
  fs.copyFileSync('data/film-scripts.json', kopieScenare);
  vyrobMikrofonWav(mikWav);

  // Otisky všech původních .m4a souborů před testem
  const otiskyPred = new Map();
  for (const j of ['cs', 'en'])
    for (const f of fs.readdirSync(path.join(kopieNarace, j)))
      otiskyPred.set(`${j}/${f}`, sha256(path.join(kopieNarace, j, f)));

  beh = await spustServer({
    port: 0,
    naraceDir: kopieNarace,
    scriptsFile: kopieScenare,
    rawDir: suroveDir,
  });

  // Ověření, že server poslouchá jen na 127.0.0.1 a odmítne cizí zápis
  over('server poslouchá jen na 127.0.0.1', beh.server.address().address == '127.0.0.1');
  const bezTokenu = await fetch(`${beh.url}api/ulozit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: beh.url.slice(0, -1) },
    body: JSON.stringify({ nahledId: 'abc' }),
  });
  over('zápis bez tokenu je odmítnut (403)', bezTokenu.status == 403);
  const ciziOrigin = await fetch(`${beh.url}api/ulozit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://example.com',
      'X-Namluvit-Token': beh.token,
    },
    body: JSON.stringify({ nahledId: 'abc' }),
  });
  over('zápis z cizího původu je odmítnut (403)', ciziOrigin.status == 403);

  prohlizec = await chromium.launch({
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-audio-capture=${mikWav}`,
    ],
  });
  const ctx = await prohlizec.newContext({ viewport: { width: 1360, height: 860 } });
  const page = await ctx.newPage();
  const chybyStranky = [];
  page.on('pageerror', (e) => chybyStranky.push(e.message));

  await page.goto(beh.url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.line-item');

  const poctyReplik = await page.locator('.line-item').count();
  const prvniText = await page.locator('.line-item .line-text').first().textContent();
  const posledniText = await page.locator('.line-item .line-text').last().textContent();
  const celyText = await page.locator('#line-list').textContent();
  const zobrazenaCesta = await page.locator('#raw-path').textContent();
  over('stránka zobrazí 29 replik v pořadí filmu bez {N}', poctyReplik == 29 && prvniText == 'Jeden den na útesu' && posledniText.startsWith('Tady začíná tvůj útes') && !celyText.includes('{N}'));
  over('nástroj ukazuje cestu ke složce se surovými nahrávkami', zobrazenaCesta == suroveDir);

  // Přepnutí jazyka
  await page.click('#lang-en');
  const prvniEn = await page.locator('.line-item .line-text').first().textContent();
  over('přepínač jazyka přepne repliky do angličtiny', prvniEn == 'One day on the reef');
  await page.click('#lang-cs');

  // Klik na 2. repliku (z03: Pod hladinou začíná ráno. — chybí v obou jazycích)
  await page.locator('.line-item[data-index="1"]').click();
  const aktualniPrompt = await page.locator('#prompt-main').textContent();
  over('klik na repliku ji zobrazí na čtecím panelu', aktualniPrompt == 'Pod hladinou začíná ráno.');

  // Nahrání z falešného mikrofonu: klik -> 4,1 s -> zastavit
  await page.click('#btn-rec');
  await page.waitForFunction(() => document.querySelector('#btn-rec')?.classList.contains('recording'), { timeout: 5000 });
  await page.waitForTimeout(4100);
  await page.click('#btn-rec');

  // Náhled hotového výsledku před uložením
  await page.waitForFunction(() => !document.querySelector('#preview-card')?.classList.contains('hidden'), { timeout: 15000 });
  const previewSrc = await page.locator('#preview-audio').getAttribute('src');
  const previewStats = await page.locator('#preview-stats').textContent();
  over('po zastavení se zobrazí náhled hotové nahrávky', Boolean(previewSrc && previewSrc.includes('/hotovo') && previewStats.includes('LUFS')), previewStats);

  // Ověření Range (206) pro Safari
  const rangeRes = await fetch(`${beh.url}${previewSrc.replace(/^\//, '')}`, { headers: { Range: 'bytes=0-1023' } });
  over('přehrávání náhledu podporuje HTTP Range (Safari)', rangeRes.status == 206);

  if (screenshotCesta) {
    fs.mkdirSync(path.dirname(screenshotCesta), { recursive: true });
    await page.screenshot({ path: screenshotCesta, fullPage: false });
  }

  // Uložení
  await page.click('#btn-save-next');
  await page.waitForFunction(() => document.querySelector('#preview-card')?.classList.contains('hidden'), { timeout: 10000 });
  const stavPoUlozeni = await page.locator('.line-item[data-index="1"] .badge').textContent();
  over('po uložení má replika stav Vlastní', stavPoUlozeni == 'Vlastní', stavPoUlozeni);

  // Kontrola uloženého souboru, ořezu, hlasitosti, surové kopie a nezměněných ostatních souborů
  const novyNarace = JSON.parse(fs.readFileSync(path.join(kopieNarace, 'narace.json'), 'utf8'));
  const novyRadek = novyNarace.radky.find((r) => r.cs == 'Pod hladinou začíná ráno.');
  const novyM4a = novyRadek ? path.join(kopieNarace, ID_NA_SOUBOR('cs', novyRadek.id)) : '';
  over(
    'vznikl jen český soubor s původem autor, bez anglického',
    Boolean(novyRadek && novyRadek.zdroj?.cs == 'autor' && !novyRadek.en && fs.existsSync(novyM4a) && !fs.existsSync(path.join(kopieNarace, ID_NA_SOUBOR('en', novyRadek.id)))),
  );

  const delka = delkaZvuku(novyM4a);
  const mereni = zmer(novyM4a);
  const info = ffprobeJson(novyM4a, ['-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels']);
  const s = info.streams?.[0] || {};
  over('uložená nahrávka má oříznuté ticho (z ~4,1 s na ~2 s)', delka > 1.5 && delka < 2.8, `${delka.toFixed(2)} s`);
  over('uložená nahrávka má hlasitost blízko −19 LUFS', mereni && Math.abs(Number(mereni.input_i) - CIL_LUFS) < 2.5, `${mereni?.input_i} LUFS`);
  over('uložená nahrávka je AAC 24 kHz mono', s.codec_name == 'aac' && s.sample_rate == '24000' && s.channels == 1);

  let vseStejne = true;
  for (const [k, h] of otiskyPred) if (sha256(path.join(kopieNarace, k)) != h) vseStejne = false;
  over('všechny ostatní nahrávky zůstaly bajt po bajtu stejné', vseStejne);

  const suroveCs = fs.existsSync(path.join(suroveDir, 'cs')) ? fs.readdirSync(path.join(suroveDir, 'cs')).filter((f) => f.endsWith('.wav')) : [];
  over('surový WAV se uložil mimo repozitář', suroveCs.length == 1 && fs.statSync(path.join(suroveDir, 'cs', suroveCs[0])).size > 100000);

  // Ověření stavu „Změněný text“: změníme text právě uložené repliky v kopii scénáře a znovu načteme stránku
  const scenareData = JSON.parse(fs.readFileSync(kopieScenare, 'utf8'));
  const z03 = scenareData.scenare.find((x) => x.id == 'jeden-den').sceny[0].zabery.find((z) => z.id == 'z03');
  z03.titulek.cs = 'Pod hladinou se probouzí ráno.';
  fs.writeFileSync(kopieScenare, JSON.stringify(scenareData, null, 2));
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.line-item[data-index="1"]');
  const zmenenyStav = await page.locator('.line-item[data-index="1"] .badge').textContent();
  await page.locator('.line-item[data-index="1"]').click();
  const zmenenyBox = await page.locator('#changed-box').textContent();
  over('změněný titulek ukáže stav Změněný text i původní znění', zmenenyStav == 'Změněný text' && zmenenyBox.includes('Pod hladinou začíná ráno.'), zmenenyStav);

  // Validace overNaraci s jednojazyčným řádkem (vratíme původní scénář pro kontrolu)
  const puvodniScenare = JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8'));
  let validaceOk = true;
  try {
    overNaraci(novyNarace, puvodniScenare, kopieNarace);
  } catch (e) {
    validaceOk = false;
    console.error(e);
  }
  over('kopie dat s jednojazyčnou replikou projde overNaraci', validaceOk);

  // Ověření, že nástroj není součástí webového buildu (pokud web/ existuje)
  if (fs.existsSync('web/index.html')) {
    const webHtml = fs.readFileSync('web/index.html', 'utf8');
    const webSoubory = fs.readdirSync('web', { recursive: true }).map(String);
    over(
      'nástroj pro nahrávání není součástí webového buildu',
      !webHtml.includes('namluvit') && !webSoubory.some((f) => f.includes('namluvit')),
    );
  }

  // Ověření, že src/narrator.js umí jednojazyčný řádek (v druhém jazyce mlčí a nepadá)
  const narratorKod = fs.readFileSync('src/narrator.js', 'utf8');
  const testSeznam = {
    radky: [{ id: 17, cs: 'Pod hladinou začíná ráno.', soubor: { cs: ['assets/narace/cs-17.0123456789.m4a', 12000] } }],
  };
  const vyzkousejJazyk = async (jazyk) => {
    const fn = new Function(
      'JAZYK',
      'NARACE_SEZNAM',
      'fetch',
      'AU',
      'zvukHraje',
      'hlasC',
      'hudC',
      `${narratorKod}; return VYPRAVEC;`,
    );
    const stazene = [];
    const vy = fn(
      jazyk,
      '/narace.json',
      async (u) => {
        stazene.push(u);
        return { ok: true, json: async () => testSeznam, arrayBuffer: async () => new ArrayBuffer(0) };
      },
      { a: { currentTime: 1, decodeAudioData: async () => ({}) }, om: {} },
      () => true,
      0.5,
      0.5,
    );
    vy.sleduj({ titulek: jazyk == 'cs' ? 'Pod hladinou začíná ráno.' : 'Below the surface, morning begins.', pauza: false });
    await new Promise((r) => setTimeout(r, 30));
    return stazene;
  };
  const stazenoCs = await vyzkousejJazyk('cs');
  const stazenoEn = await vyzkousejJazyk('en');
  over(
    'jednojazyčná replika se přehraje v češtině a v angličtině mlčí bez chyby',
    stazenoCs.some((u) => u.includes('cs-17.')) && !stazenoEn.some((u) => u.endsWith('.m4a')),
  );

  over('na stránce nenastala žádná chyba JS', chybyStranky.length == 0, chybyStranky.join(' | '));
} finally {
  if (prohlizec) await prohlizec.close();
  if (beh) await beh.zavri();
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(chyb ? `\n${chyb} chyb` : '\nv pořádku');
process.exit(chyb ? 1 : 0);
