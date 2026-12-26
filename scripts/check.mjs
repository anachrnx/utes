// Před nasazením: soubory existují, skript jde přeložit a do webu se nedostalo osobní nastavení.
import fs from 'fs';
import path from 'path';
import vm from 'vm';

const dir = process.argv[2] || 'web';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');

const assets = [...html.matchAll(/<(script|img)\b[^>]*? src="([^"?]+)\?v=[0-9a-f]+"/g)].map((m) => m[2]);
const count = (pattern) => assets.filter((a) => pattern.test(a)).length;
if (count(/^data\d\.js$/) != 3) throw Error('čekám tři soubory s daty: ' + assets);
if (count(/^images\/.+\.jpg$/) != 7) throw Error('čekám sedm obrázků: ' + assets);
for (const a of assets) {
  const min = a.endsWith('.js') ? 1e6 : 1e3;
  if (!(fs.statSync(path.join(dir, a)).size > min)) throw Error(a + ' je podezřele malý');
}
if (html.includes('data:image/')) throw Error('v index.html zůstal vložený obrázek');

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (inline.length != 1) throw Error('čekám právě jeden vložený skript, je jich ' + inline.length);
new vm.Script(inline[0][1], { filename: 'index.html' });
if (/"misto"\s*:/.test(html)) throw Error('ve webu je osobní poloha');
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!html.includes(`<meta name="version" content="${version}">`)) throw Error('ve webu chybí verze ' + version);
console.log('v pořádku, verze ' + version);
