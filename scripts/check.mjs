// Before a deploy: the files exist, the scripts compile and no personal settings got into the web.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { MESHES, IMAGES } from './assets.mjs';
import { checkScripts } from './validate-script.mjs';
import { checkNarration, LANGUAGES } from './validate-narration.mjs';

const dir = process.argv[2] || 'web';
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');

const files = JSON.parse(html.match(/<script>const FILES=(.*);\n/)[1]);
const missing = [...Object.keys(MESHES), ...Object.keys(IMAGES)].filter((n) => !files[n]);
if (missing.length) throw Error('the page is missing data: ' + missing);
for (const [url, size] of Object.values(files)) {
  if (!/^assets\/[\w-]+\.[0-9a-f]{10}\.(bin|jpg)$/.test(url)) throw Error('address without a content hash: ' + url);
  if (fs.statSync(path.join(dir, url)).size != size || size < 1e3) throw Error(url + ' has a strange size');
}
if (html.includes('data:image/')) throw Error('an embedded image was left in index.html');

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
  if (fs.statSync(path.join(dir, f)).size < 100) throw Error('icon missing or empty: ' + f);
}
for (const f of ['manifest.webmanifest', 'manifest.en.webmanifest']) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  for (const i of manifest.icons || []) {
    if (!fs.existsSync(path.join(dir, i.src))) throw Error('icon missing from the manifest: ' + i.src);
  }
}
for (const ref of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'manifest.webmanifest', 'social.png']) {
  if (!html.includes(ref)) throw Error('index.html is missing a link to ' + ref);
}

for (const f of ['_headers', '404.html']) {
  if (!fs.existsSync(path.join(dir, f))) throw Error('missing file for Cloudflare Pages: ' + f);
}

const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
if (inline.length != 3) throw Error('expected three inline scripts (canvas, loader and reef), found ' + inline.length);
if (html.indexOf('function measureWindow') > html.indexOf('<canvas'))
  throw Error('the canvas has to be measured before the first paint');
for (const [, code] of inline) new vm.Script(code, { filename: 'index.html' });
checkScripts(JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')));
if (!html.includes('const FILM_SCRIPTS=')) throw Error('film scripts are missing from the web');

// Film recordings: the list and the files in the web, names with a content hash, sizes match and they correspond to the subtitles
const narrationDir = path.join(dir, 'assets/narration');
const lists = fs.readdirSync(narrationDir).filter((f) => /^narration\.[0-9a-f]{10}\.json$/.test(f));
if (lists.length != 1) throw Error('the web should have one film narration list, found ' + lists.length);
if (!html.includes(`const NARRATION_LIST="assets/narration/${lists[0]}";`))
  throw Error('the page does not link to the narration list');
const narrationWeb = JSON.parse(fs.readFileSync(path.join(narrationDir, lists[0]), 'utf8'));
const ourFiles = new Set();
for (const r of narrationWeb.rows) {
  const ma = LANGUAGES.filter((j) => r[j] || r.file?.[j]);
  if (!ma.length) throw Error(`narration ${r.id}: empty line without a language`);
  for (const j of ma) {
    const [url, size] = r.file?.[j] || [];
    if (!/^assets\/narration\/(cs|en)-\d{2,}\.[0-9a-f]{10}\.m4a$/.test(url || ''))
      throw Error(`narration ${j} ${r.id}: address without a content hash`);
    if (fs.statSync(path.join(dir, url)).size != size || size < 1e3) throw Error(`${url} has a strange size`);
    ourFiles.add(path.basename(url));
  }
}
const extra = fs.readdirSync(narrationDir).filter((f) => f.endsWith('.m4a') && !ourFiles.has(f));
if (extra.length) throw Error('recordings outside the list were left in the web: ' + extra);
for (const v of checkNarration(
  JSON.parse(fs.readFileSync('data/narration/narration.json', 'utf8')),
  JSON.parse(fs.readFileSync('data/film-scripts.json', 'utf8')),
))
  console.warn('warning, film narration: ' + v);
if (/"place"\s*:/.test(html)) throw Error('personal location found in the web');
// how much a player downloads before seeing the reef (without film recordings): it may grow by at most 10% over the reef before the whole massif
const DOWNLOAD0 = 15938601,
  downloadSize =
    fs.statSync(path.join(dir, 'index.html')).size +
    fs
      .readdirSync(path.join(dir, 'assets'), { withFileTypes: true })
      .filter((f) => f.isFile())
      .reduce((a, f) => a + fs.statSync(path.join(dir, 'assets', f.name)).size, 0);
if (downloadSize > DOWNLOAD0 * 1.1) throw Error(`the download size grew by ${((downloadSize / DOWNLOAD0 - 1) * 100).toFixed(1)} % (at most 10%)`);
const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
if (!html.includes(`<meta name="version" content="${version}">`)) throw Error('the web is missing version ' + version);
console.log(`OK, version ${version}, download ${(downloadSize / 1e6).toFixed(2)} MB`);
