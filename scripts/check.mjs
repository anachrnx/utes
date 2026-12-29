// Před nasazením: soubory existují, skripty jdou přeložit a do webu se nedostalo osobní nastavení.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { MESHES, IMAGES } from './assets.mjs';
import { overScenare } from './validate-script.mjs';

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
if (/"misto"\s*:/.test(html)) throw Error('ve webu je osobní poloha');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!html.includes(`<meta name="version" content="${version}">`)) throw Error('ve webu chybí verze ' + version);
console.log('v pořádku, verze ' + version);
