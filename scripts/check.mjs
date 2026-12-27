// Před nasazením: soubory existují, skripty jdou přeložit a do webu se nedostalo osobní nastavení.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { MESHES, IMAGES } from './assets.mjs';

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

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (inline.length != 2) throw Error('čekám dva vložené skripty (načítání a útes), je jich ' + inline.length);
for (const [, code] of inline) new vm.Script(code, { filename: 'index.html' });
if (/"misto"\s*:/.test(html)) throw Error('ve webu je osobní poloha');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!html.includes(`<meta name="version" content="${version}">`)) throw Error('ve webu chybí verze ' + version);
console.log('v pořádku, verze ' + version);
