// Místní nástroj pro namluvení vypravěče filmu vlastním hlasem (issue #117).
// Spouští se příkazem `just namluvit` (nebo `node scripts/namluvit.mjs`).
// Poslouchá výhradně na 127.0.0.1, přijímá zápis jen ze své stránky a není součástí webového buildu.
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import {
  ID_NA_SOUBOR,
  JAZYKY,
  LIMIT_JAZYKA,
  SLOZKA_NARACE,
  replikyFilmu,
  zdrojNahravky,
} from './validate-narace.mjs';
import {
  CIL_LUFS,
  PREDSTIH_HLASU,
  delkaZvuku,
  nactiNaraci,
  ulozNahravkuDoNarace,
  zpracujNahravku,
} from './narace.mjs';

const SKRIPTY_DIR = path.dirname(fileURLToPath(import.meta.url));
const KOREN = path.resolve(SKRIPTY_DIR, '..');
const UI_SOUBOR = path.join(SKRIPTY_DIR, 'namluvit-ui.html');
const MAX_TELO = 32 * 1024 * 1024; // 32 MB (~220 s mono 48 kHz 24-bit WAV)

// Stálá složka pro surové (neupravené) nahrávky mimo repozitář a worktree
export function vychoziSurovaSlozka() {
  if (process.env.UTES_NARACE_SUROVE) return path.resolve(process.env.UTES_NARACE_SUROVE);
  if (process.platform == 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'utes-narace');
  const xdg = process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share');
  return path.join(xdg, 'utes-narace');
}

const WORKLET_JS = `class ZachytavacZvuku extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch && ch.length) {
      const kopie = new Float32Array(ch.length);
      kopie.set(ch);
      this.port.postMessage(kopie.buffer, [kopie.buffer]);
    }
    return true;
  }
}
registerProcessor('zachytavac-zvuku', ZachytavacZvuku);
`;

const casovaZnacka = (d = new Date()) =>
  d.getFullYear() +
  String(d.getMonth() + 1).padStart(2, '0') +
  String(d.getDate()).padStart(2, '0') +
  '-' +
  String(d.getHours()).padStart(2, '0') +
  String(d.getMinutes()).padStart(2, '0') +
  String(d.getSeconds()).padStart(2, '0');

function bezpecnyToken(prijaty, ocekavany) {
  if (typeof prijaty != 'string') return false;
  const a = Buffer.from(prijaty);
  const b = Buffer.from(ocekavany);
  return a.length == b.length && crypto.timingSafeEqual(a, b);
}

// Podporuje HTTP Range (206 Partial Content), které Safari vyžaduje pro přehrávání <audio>
function posliSouborSRange(req, res, cesta, contentType) {
  if (!fs.existsSync(cesta)) {
    res.writeHead(404);
    return res.end('Nenalezeno');
  }
  const { size } = fs.statSync(cesta);
  const hlavicky = {
    'Content-Type': contentType,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  };
  const range = req.headers.range;
  if (range) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!m) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    const od = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const do_ = m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    if (od > do_ || od < 0 || od >= size) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, {
      ...hlavicky,
      'Content-Range': `bytes ${od}-${do_}/${size}`,
      'Content-Length': do_ - od + 1,
    });
    fs.createReadStream(cesta, { start: od, end: do_ }).pipe(res);
    return;
  }
  res.writeHead(200, { ...hlavicky, 'Content-Length': size });
  fs.createReadStream(cesta).pipe(res);
}

function prectiTelo(req, limit = MAX_TELO) {
  return new Promise((resolve, reject) => {
    const casti = [];
    let celkem = 0;
    req.on('data', (kus) => {
      celkem += kus.length;
      if (celkem > limit) {
        reject(Object.assign(Error('Soubor je příliš velký.'), { status: 413 }));
        req.destroy();
        return;
      }
      casti.push(kus);
    });
    req.on('end', () => resolve(Buffer.concat(casti)));
    req.on('error', reject);
  });
}

// Sestaví aktuální stav všech replik ze scénářů filmu a data/narace/narace.json
export function sestavStav({ scriptsFile, naraceDir, rawDir, delkyCache = new Map() }) {
  const scenare = JSON.parse(fs.readFileSync(scriptsFile, 'utf8'));
  const repliky = replikyFilmu(scenare);
  const narace = nactiNaraci(naraceDir);

  const zjistiDelku = (soubor) => {
    if (!fs.existsSync(soubor)) return null;
    const st = fs.statSync(soubor);
    const klic = `${soubor}:${st.size}:${st.mtimeMs}`;
    if (delkyCache.has(klic)) return delkyCache.get(klic);
    const d = Math.round(delkaZvuku(soubor) * 100) / 100;
    delkyCache.set(klic, d);
    return d;
  };

  const pouziteRadky = Object.fromEntries(JAZYKY.map((j) => [j, new Set()]));
  const presneTexty = Object.fromEntries(JAZYKY.map((j) => [j, new Set(repliky.map((r) => r[j]).filter(Boolean))]));

  const polozky = repliky.map((rep, index) => {
    const stavy = {};
    for (const j of JAZYKY) {
      const druhy = JAZYKY.find((x) => x != j);
      const presny = narace.radky.find((r) => r[j] == rep[j]);
      if (presny) {
        pouziteRadky[j].add(presny.id);
        const f = path.join(naraceDir, ID_NA_SOUBOR(j, presny.id));
        const existuje = fs.existsSync(f);
        stavy[j] = existuje
          ? {
              stav: zdrojNahravky(presny, j) == 'autor' ? 'autor' : 'synteticky',
              id: presny.id,
              velikost: fs.statSync(f).size,
              delka: zjistiDelku(f),
              zdroj: zdrojNahravky(presny, j),
            }
          : { stav: 'chybi' };
        continue;
      }

      // Řádek, který patří ke stejné replice (přes druhý jazyk nebo stejný záběr), ale text se změnil
      const zmeneny = narace.radky.find(
        (r) =>
          r[j] &&
          !presneTexty[j].has(r[j]) &&
          ((rep[druhy] && r[druhy] == rep[druhy]) || (r.zaber && r.zaber == rep.zaberKlic)),
      );
      if (zmeneny) {
        pouziteRadky[j].add(zmeneny.id);
        const f = path.join(naraceDir, ID_NA_SOUBOR(j, zmeneny.id));
        stavy[j] = fs.existsSync(f)
          ? {
              stav: 'zmeneno',
              id: zmeneny.id,
              staryText: zmeneny[j],
              staryZdroj: zdrojNahravky(zmeneny, j),
              velikost: fs.statSync(f).size,
              delka: zjistiDelku(f),
            }
          : { stav: 'chybi' };
        continue;
      }
      stavy[j] = { stav: 'chybi' };
    }
    return { index, ...rep, stavy };
  });

  // Nahrávky v narace.json, které už nepatří k žádné replice ve filmu (např. staré 09 a 12)
  const osirele = Object.fromEntries(
    JAZYKY.map((j) => [
      j,
      narace.radky
        .filter((r) => r[j] && !pouziteRadky[j].has(r.id))
        .map((r) => {
          const f = path.join(naraceDir, ID_NA_SOUBOR(j, r.id));
          return {
            id: r.id,
            text: r[j],
            zdroj: zdrojNahravky(r, j),
            velikost: fs.existsSync(f) ? fs.statSync(f).size : 0,
            delka: zjistiDelku(f),
          };
        }),
    ]),
  );

  const souhrn = Object.fromEntries(
    JAZYKY.map((j) => {
      const pocty = { autor: 0, synteticky: 0, zmeneno: 0, chybi: 0, celkem: polozky.length };
      for (const p of polozky) pocty[p.stavy[j].stav]++;
      const bajtu = narace.radky
        .filter((r) => r[j])
        .reduce((s, r) => {
          const f = path.join(naraceDir, ID_NA_SOUBOR(j, r.id));
          return s + (fs.existsSync(f) ? fs.statSync(f).size : 0);
        }, 0);
      return [j, { ...pocty, bajtu, limitBajtu: LIMIT_JAZYKA, osirelych: osirele[j].length }];
    }),
  );

  return {
    cilLufs: CIL_LUFS,
    predstihHlasu: PREDSTIH_HLASU,
    surovaSlozka: rawDir,
    naraceSlozka: naraceDir,
    souhrn,
    repliky: polozky,
    osirele,
  };
}

export async function spustServer({
  port = 4177,
  naraceDir = path.join(KOREN, SLOZKA_NARACE),
  scriptsFile = path.join(KOREN, 'data/film-scripts.json'),
  rawDir = vychoziSurovaSlozka(),
} = {}) {
  const token = crypto.randomBytes(24).toString('hex');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-namluvit-'));
  const nahledy = new Map();
  const delkyCache = new Map();
  let skutecnyPort = port;

  const smazNahled = (id) => {
    const n = nahledy.get(id);
    if (!n) return;
    nahledy.delete(id);
    fs.rmSync(n.surovyWav, { force: true });
    fs.rmSync(n.hotovyM4a, { force: true });
  };

  const overZapis = (req) => {
    const ocekavanyHost = `127.0.0.1:${skutecnyPort}`;
    const ocekavanyOrigin = `http://${ocekavanyHost}`;
    if (req.headers.host !== ocekavanyHost) return 'neplatná hlavička Host';
    if (req.headers.origin !== ocekavanyOrigin) return 'požadavek nepochází z místní stránky nástroje';
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && sfs !== 'same-origin') return 'cizí původ požadavku';
    if (!bezpecnyToken(req.headers['x-namluvit-token'], token)) return 'chybí nebo nesedí ověřovací token';
    return null;
  };

  const json = (res, kod, data) => {
    const buf = Buffer.from(JSON.stringify(data));
    res.writeHead(kod, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Length': buf.length,
    });
    res.end(buf);
  };

  const server = http.createServer(async (req, res) => {
    try {
      const ocekavanyHost = `127.0.0.1:${skutecnyPort}`;
      if (req.headers.host && req.headers.host !== ocekavanyHost) {
        return json(res, 403, { chyba: 'Přístup jen přes 127.0.0.1.' });
      }
      const url = new URL(req.url, `http://${ocekavanyHost}`);
      const p = url.pathname;

      if (req.method == 'GET' && p == '/') {
        const html = fs.readFileSync(UI_SOUBOR, 'utf8').replace('__NAMLU_TOKEN__', token);
        const buf = Buffer.from(html);
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy':
            "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'",
          'Content-Length': buf.length,
        });
        return res.end(buf);
      }

      if (req.method == 'GET' && p == '/worklet.js') {
        const buf = Buffer.from(WORKLET_JS);
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-store',
          'Content-Length': buf.length,
        });
        return res.end(buf);
      }

      if (req.method == 'GET' && p == '/api/stav') {
        return json(res, 200, sestavStav({ scriptsFile, naraceDir, rawDir, delkyCache }));
      }

      const audioMatch = /^\/api\/audio\/(cs|en)\/(\d+)$/.exec(p);
      if (req.method == 'GET' && audioMatch) {
        const [, jazyk, idStr] = audioMatch;
        const cesta = path.join(naraceDir, ID_NA_SOUBOR(jazyk, Number(idStr)));
        return posliSouborSRange(req, res, cesta, 'audio/mp4');
      }

      const nahledAudioMatch = /^\/api\/nahled\/([0-9a-f]{16,32})\/(hotovo|surovy)$/.exec(p);
      if (req.method == 'GET' && nahledAudioMatch) {
        const [, id, druh] = nahledAudioMatch;
        const zaznam = nahledy.get(id);
        if (!zaznam) return json(res, 404, { chyba: 'Náhled už neexistuje.' });
        return posliSouborSRange(
          req,
          res,
          druh == 'hotovo' ? zaznam.hotovyM4a : zaznam.surovyWav,
          druh == 'hotovo' ? 'audio/mp4' : 'audio/wav',
        );
      }

      if (req.method == 'POST' && p == '/api/nahled') {
        const blok = overZapis(req);
        if (blok) return json(res, 403, { chyba: blok });
        const jazyk = url.searchParams.get('jazyk');
        const index = Number(url.searchParams.get('index'));
        if (!JAZYKY.includes(jazyk) || !Number.isInteger(index) || index < 0)
          return json(res, 400, { chyba: 'Neplatný jazyk nebo pořadí repliky.' });

        const stav = sestavStav({ scriptsFile, naraceDir, rawDir, delkyCache });
        const replika = stav.repliky[index];
        if (!replika) return json(res, 404, { chyba: 'Replika neexistuje.' });

        const telo = await prectiTelo(req);
        if (telo.length < 44 || telo.toString('ascii', 0, 4) != 'RIFF' || telo.toString('ascii', 8, 12) != 'WAVE')
          return json(res, 400, { chyba: 'Očekávám bezztrátový WAV soubor.' });

        const nahledId = crypto.randomBytes(12).toString('hex');
        const surovyWav = path.join(tmpDir, `${nahledId}.wav`);
        const hotovyM4a = path.join(tmpDir, `${nahledId}.m4a`);
        fs.writeFileSync(surovyWav, telo);

        const vysledek = zpracujNahravku(surovyWav, hotovyM4a, { limitSekund: replika.trvani });
        if (!vysledek.ok) {
          fs.rmSync(surovyWav, { force: true });
          fs.rmSync(hotovyM4a, { force: true });
          return json(res, 200, { nahledId: null, ...vysledek });
        }

        // Uklid starších náhledů pro stejnou repliku a limit celkem 12 dočasných náhledů
        for (const [k, v] of nahledy) {
          if (v.jazyk == jazyk && v.index == index) smazNahled(k);
        }
        while (nahledy.size >= 12) smazNahled(nahledy.keys().next().value);

        nahledy.set(nahledId, { nahledId, jazyk, index, replika, surovyWav, hotovyM4a, vysledek });
        return json(res, 200, {
          nahledId,
          ...vysledek,
          urlHotovo: `/api/nahled/${nahledId}/hotovo`,
          urlSurovy: `/api/nahled/${nahledId}/surovy`,
        });
      }

      if (req.method == 'POST' && p == '/api/ulozit') {
        const blok = overZapis(req);
        if (blok) return json(res, 403, { chyba: blok });
        const { nahledId } = JSON.parse((await prectiTelo(req, 64 * 1024)).toString('utf8') || '{}');
        const zaznam = nahledy.get(nahledId);
        if (!zaznam) return json(res, 404, { chyba: 'Náhled k uložení nenalezen. Nahraj repliku znovu.' });
        if (!zaznam.vysledek.ok || zaznam.vysledek.prazdne)
          return json(res, 400, { chyba: 'Prázdnou nahrávku nelze uložit.' });

        const druhy = JAZYKY.find((x) => x != zaznam.jazyk);
        const ulozeno = ulozNahravkuDoNarace({
          slozkaNarace: naraceDir,
          jazyk: zaznam.jazyk,
          text: zaznam.replika[zaznam.jazyk],
          druhyText: zaznam.replika[druhy],
          zaber: zaznam.replika.zaberKlic,
          zdrojM4a: zaznam.hotovyM4a,
          zdrojTyp: 'autor',
        });

        // Uchovej neupravený surový WAV mimo repozitář pod jedinečným názvem, aby se nikdy nepřepsal
        const bezpecnyZaber = (zaznam.replika.zaberKlic || `r${zaznam.index}`).replace(/[^a-z0-9_.-]/gi, '_');
        const surovaJazykDir = path.join(rawDir, zaznam.jazyk);
        fs.mkdirSync(surovaJazykDir, { recursive: true });
        const surovyNazev = `${String(ulozeno.radek.id).padStart(2, '0')}-${bezpecnyZaber}-${casovaZnacka()}.wav`;
        let surovyCil = path.join(surovaJazykDir, surovyNazev);
        if (fs.existsSync(surovyCil)) {
          surovyCil = path.join(
            surovaJazykDir,
            `${String(ulozeno.radek.id).padStart(2, '0')}-${bezpecnyZaber}-${casovaZnacka()}-${crypto.randomBytes(2).toString('hex')}.wav`,
          );
        }
        fs.copyFileSync(zaznam.surovyWav, surovyCil);
        fs.appendFileSync(
          path.join(rawDir, 'prehled.jsonl'),
          JSON.stringify({
            cas: new Date().toISOString(),
            jazyk: zaznam.jazyk,
            id: ulozeno.radek.id,
            zaber: zaznam.replika.zaberKlic,
            text: zaznam.replika[zaznam.jazyk],
            surovySoubor: surovyCil,
            hotovySoubor: path.relative(KOREN, ulozeno.soubor),
            delka: zaznam.vysledek.delka,
            lufs: zaznam.vysledek.lufs,
          }) + '\n',
        );

        smazNahled(nahledId);
        return json(res, 200, {
          ok: true,
          id: ulozeno.radek.id,
          soubor: ulozeno.soubor,
          surovySoubor: surovyCil,
          stav: sestavStav({ scriptsFile, naraceDir, rawDir, delkyCache }),
        });
      }

      if (req.method == 'POST' && p == '/api/zahodit') {
        const blok = overZapis(req);
        if (blok) return json(res, 403, { chyba: blok });
        const { nahledId } = JSON.parse((await prectiTelo(req, 64 * 1024)).toString('utf8') || '{}');
        smazNahled(nahledId);
        return json(res, 200, { ok: true });
      }

      json(res, 404, { chyba: 'Neznámá cesta.' });
    } catch (e) {
      json(res, e.status || 500, { chyba: e.message || String(e) });
    }
  });

  const poslouchat = (cilPort) =>
    new Promise((resolve, reject) => {
      const naChybu = (err) => {
        server.off('listening', naStart);
        reject(err);
      };
      const naStart = () => {
        server.off('error', naChybu);
        resolve(server.address().port);
      };
      server.once('error', naChybu);
      server.once('listening', naStart);
      server.listen(cilPort, '127.0.0.1');
    });

  try {
    skutecnyPort = await poslouchat(port);
  } catch (e) {
    if (e.code == 'EADDRINUSE' && port !== 0) skutecnyPort = await poslouchat(0);
    else throw e;
  }

  const zavri = () =>
    new Promise((resolve) => {
      for (const k of [...nahledy.keys()]) smazNahled(k);
      fs.rmSync(tmpDir, { recursive: true, force: true });
      server.close(() => resolve());
    });

  return {
    server,
    port: skutecnyPort,
    url: `http://127.0.0.1:${skutecnyPort}/`,
    token,
    rawDir,
    naraceDir,
    zavri,
  };
}

function otevriProhlizec(url) {
  const prikaz = process.platform == 'darwin' ? 'open' : process.platform == 'win32' ? 'cmd' : 'xdg-open';
  const args = process.platform == 'win32' ? ['/c', 'start', '', url] : [url];
  const p = spawn(prikaz, args, { stdio: 'ignore', detached: true });
  p.unref();
}

// Spuštění z příkazové řádky: `just namluvit` nebo `node scripts/namluvit.mjs [--no-open] [--port N]`
if (path.resolve(process.argv[1] || '') == fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  let port = 4177,
    otevrit = !process.env.NO_OPEN,
    naraceDir = path.join(KOREN, SLOZKA_NARACE),
    scriptsFile = path.join(KOREN, 'data/film-scripts.json'),
    rawDir = vychoziSurovaSlozka();

  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a == '--no-open') otevrit = false;
    else if (a == '--port') port = Number(args[++i]);
    else if (a == '--narace-dir') naraceDir = path.resolve(args[++i]);
    else if (a == '--scripts-file') scriptsFile = path.resolve(args[++i]);
    else if (a == '--raw-dir') rawDir = path.resolve(args[++i]);
    else if (a == '--help' || a == '-h') {
      console.log(
        'použití: just namluvit  (nebo node scripts/namluvit.mjs [--no-open] [--port N] [--narace-dir cesta] [--raw-dir cesta])',
      );
      process.exit(0);
    } else {
      console.error('neznámý přepínač:', a);
      process.exit(1);
    }
  }

  const beh = await spustServer({ port, naraceDir, scriptsFile, rawDir });
  console.log(`Namluvení vypravěče běží na ${beh.url}`);
  console.log(`Surové nahrávky se ukládají do: ${beh.rawDir}`);
  console.log('Ukončíš stiskem Ctrl+C.');
  if (otevrit) otevriProhlizec(beh.url);

  const konec = async () => {
    await beh.zavri();
    process.exit(0);
  };
  process.on('SIGINT', konec);
  process.on('SIGTERM', konec);
}
