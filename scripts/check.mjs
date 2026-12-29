// Před nasazením: soubory existují, skripty jdou přeložit a do webu se nedostalo osobní nastavení.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { MESHES, IMAGES } from './assets.mjs';
import { overScenare } from './validate-script.mjs';
import { overNaraci, JAZYKY } from './validate-narace.mjs';

const dir = process.argv[2] || 'web';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');

const files = JSON.parse(html.match(/<script>const SOUBORY=(.*);\n/)[1]);
const missing = [...Object.keys(MESHES), ...Object.keys(IMAGES)].filter((n) => !files[n]);
if (missing.length) throw Error('ve stránce chybí data: ' + missing);
for (const [url, size] of Object.values(files)) {
  if (!/^assets\/[\w-]+\.[0-9a-f]{10}\.(bin|jpg)$/.test(url)) throw Error('adresa bez otisku obsahu: ' + url);
  if (fs.statSync(path.join(dir, url)).size != size || size < 1e3) throw Error(url + ' má divnou velikost');
}
if (html.includes('data:image/')) throw Error('v index.html zůstal vložený obrázek');

const ICONS = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'social.png',
];
for (const f of ICONS) {
  if (fs.statSync(path.join(dir, f)).size < 100) throw Error('chybí nebo je prázdná ikona: ' + f);
}
for (const f of ['manifest.webmanifest', 'manifest.en.webmanifest']) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const i of manifest.icons || []) {
    if (!fs.existsSync(path.join(dir, i.src))) throw Error('v manifestu chybí ikona: ' + i.src);
  }
}
for (const ref of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'manifest.webmanifest', 'social.png']) {
  if (!html.includes(ref)) throw Error('v index.html chybí odkaz na ' + ref);
}

for (const f of ['_headers', '404.html']) {
  if (!fs.existsSync(path.join(dir, f))) throw Error('chybí soubor pro Cloudflare Pages: ' + f);
}

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (inline.length != 3) throw Error('čekám tři vložené skripty (plocha, načítání a útes), je jich ' + inline.length);
if (html.indexOf('function zmerOkno') > html.indexOf('<canvas'))
  throw Error('plocha se musí změřit před prvním vykreslením');
for (const [, code] of inline) new vm.Script(code, { filename: 'index.html' });
overScenare(JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')));
if (!html.includes('const FILM_SCENARE=')) throw Error('ve webu chybí filmové scénáře');

// Nahrávky filmu: seznam i soubory ve webu, názvy s otiskem obsahu, velikosti sedí a odpovídají titulkům
const naraceDir = path.join(dir, 'assets/narace');
const seznamy = fs.readdirSync(naraceDir).filter((f) => /^narace\.[0-9a-f]{10}\.json$/.test(f));
if (seznamy.length != 1) throw Error('ve webu má být jeden seznam namluvení filmu, je jich ' + seznamy.length);
if (!html.includes(`const NARACE_SEZNAM="assets/narace/${seznamy[0]}";`))
  throw Error('stránka neodkazuje na seznam namluvení');
const naraceWeb = JSON.parse(fs.readFileSync(path.join(naraceDir, seznamy[0]), 'utf8'));
const naseSoubory = new Set();
for (const r of naraceWeb.radky) {
  const ma = JAZYKY.filter((j) => r[j] || r.soubor?.[j]);
  if (!ma.length) throw Error(`narace ${r.id}: prázdný řádek bez jazyka`);
  for (const j of ma) {
    const [url, size] = r.soubor?.[j] || [];
    if (!/^assets\/narace\/(cs|en)-\d{2,}\.[0-9a-f]{10}\.m4a$/.test(url || ''))
      throw Error(`narace ${j} ${r.id}: adresa bez otisku obsahu`);
    if (fs.statSync(path.join(dir, url)).size != size || size < 1e3) throw Error(`${url} má divnou velikost`);
    naseSoubory.add(path.basename(url));
  }
}
const navic = fs.readdirSync(naraceDir).filter((f) => f.endsWith('.m4a') && !naseSoubory.has(f));
if (navic.length) throw Error('ve webu zbyly nahrávky mimo seznam: ' + navic);
for (const v of overNaraci(
  JSON.parse(fs.readFileSync('data/narace/narace.json', 'utf8')),
  JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')),
))
  console.warn('upozornění, namluvení filmu: ' + v);
if (/"misto"\s*:/.test(html)) throw Error('ve webu je osobní poloha');
// kolik si hráč stáhne, než útes uvidí (bez nahrávek filmu): proti útesu před celým masivem smí narůst nejvýš o 10 %
const STAHOVANI0 = 15938601,
  stahovani =
    fs.statSync(path.join(dir, 'index.html')).size +
    fs
      .readdirSync(path.join(dir, 'assets'), { withFileTypes: true })
      .filter((f) => f.isFile())
      .reduce((a, f) => a + fs.statSync(path.join(dir, 'assets', f.name)).size, 0);
if (stahovani > STAHOVANI0 * 1.1) throw Error(`velikost stahování narostla o ${((stahovani / STAHOVANI0 - 1) * 100).toFixed(1)} % (nejvýš 10 %)`);
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!html.includes(`<meta name="version" content="${version}">`)) throw Error('ve webu chybí verze ' + version);
console.log(`v pořádku, verze ${version}, stahování ${(stahovani / 1e6).toFixed(2)} MB`);
