// Builds the reef in two forms from the same sources:
//   node scripts/build.mjs --single utes-web.html   one file with everything inside
//   node scripts/build.mjs --web web                a folder for the web: data and images separate
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { pack, round, UNPACK_SOURCE } from './pack.mjs';
import { MESHES, IMAGES, SITES_FILE, meshPath } from './assets.mjs';
import { PRESETS } from './presets.mjs';
import { ABOUT } from './about.mjs';
import { LOADING_HTML, LOADING_CSS } from './loading-screen.mjs';
import { TEXTS, chooseLang, checkTexts, checkLocalTexts } from './texts.mjs';
import { checkScripts } from './validate-script.mjs';
import { checkNarration, NARRATION_DIR, LANGUAGES, ID_TO_FILE } from './validate-narration.mjs';

const FILM_SCRIPTS_FILE = 'data/film-scripts.json';
const FILM_SCRIPTS = JSON.parse(fs.readFileSync(FILM_SCRIPTS_FILE, 'utf8'));
checkScripts(FILM_SCRIPTS);

// Film narration: an error in the files stops the build, a subtitle without a recording only warns (issue #110)
const NARRATION = JSON.parse(fs.readFileSync(path.join(NARRATION_DIR, 'narration.json'), 'utf8'));
for (const v of checkNarration(NARRATION, FILM_SCRIPTS))
  if (import.meta.main) console.warn('warning, film narration: ' + v);

// The files are joined into one function and share names, so the order matters.
export const SOURCES = [
  'glsl-to-wgsl',
  'webgpu',
  'core',
  'random',
  'saving-mode',
  'glsl-common',
  'gl',
  'generated-textures',
  'materials',
  'postprocess',
  'light',
  'render-targets',
  'whole-reef',
  'camera-limits',
  'camera',
  'film-camera',
  'corals',
  'shadows',
  'tiles',
  'scheduler',
  'edge-color',
  'frame',
  'ecosystem',
  'disturbances',
  'fish',
  'predator-species',
  'sky',
  'sound',
  'music',
  'narrator',
  'life',
  'needs',
  'fish-movement',
  'collisions', // before the animals: they pick a place where their body fits when they are put on the reef
  'anemone',
  'turtle',
  'visitors',
  'critters',
  'reef-behaviors',
  'moray',
  'predators',
  'plankton',
  'jellyfish',
  'hazards',
  'picking',
  'creature-card',
  'manta',
  'rare-events',
  'coral-spawning',
  'atlas',
  'layout',
  'dev-menu',
  'menu',
  'panel',
  'lenses',
  'research',
  'timeline',
  'above-water',
  'director',
  'free-camera',
  'film-picture',
  'frame-parts',
  'pipeline-diag',
  'lab',
  'flight-recorder',
  'performance-overlay',
  'loading-screen',
];
const REEF_PARTS = [0, 1, 2, 3, 4, 5];
const CORAL_SHAPES = ['branch', 'brain', 'plate', 'sponge', 'mushroom', 'fan', 'anemone'];
const TOP_LEVEL = ['coral', 'grid', 'wall', 'farWall', 'tufts', 'turtle'];

const SITE_URL = 'https://utes.mtesar.com/';
const DESCRIPTION = TEXTS.cs['page.description']; // the page is written in Czech, src/texts.js rewrites it to English
const THEME_COLOR = '#062131';
// Headers for Cloudflare Pages. Only the production site belongs in search engines, not staging, previews and pages.dev addresses.
const HEADERS = `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
https://utes-staging.mtesar.com/*
  X-Robots-Tag: noindex
https://:project.pages.dev/*
  X-Robots-Tag: noindex
https://:version.:project.pages.dev/*
  X-Robots-Tag: noindex
`;
// Without this page Pages would answer a missing file with the main page and code 200. Loading (src/loader.js) expects 404 after a new version.
const EN_404 = { text: TEXTS.en['notFound.text'], back: TEXTS.en['notFound.back'] };
const NOT_FOUND =
  `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1"><title>${TEXTS.cs['page.title']}</title>` +
  '<style>body{margin:0;height:100vh;display:grid;place-content:center;background:#03121c;color:#cfe8ef;font:18px system-ui;text-align:center}a{color:inherit}</style>' +
  `<p id="t">${TEXTS.cs['notFound.text']}<p><a id="z" href="/">${TEXTS.cs['notFound.back']}</a>` +
  `<script>if((${chooseLang})()=='en'){const E=${JSON.stringify(EN_404)};document.documentElement.lang='en';t.textContent=E.text;z.textContent=E.back}</script></html>\n`;
const WEB_ICONS = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'social.png',
];
const MANIFEST = {
  name: 'Útes',
  short_name: 'Útes',
  description: DESCRIPTION,
  lang: 'cs',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: '#03121c',
  theme_color: THEME_COLOR,
  icons: [
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
};
const WEB_HEAD =
  `<meta name="description" content="${DESCRIPTION}">` +
  `<meta name="theme-color" content="${THEME_COLOR}">` +
  `<meta name="apple-mobile-web-app-title" content="Útes">` +
  `<link rel="icon" href="favicon.ico" sizes="48x48">` +
  `<link rel="icon" href="favicon.svg" type="image/svg+xml">` +
  `<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">` +
  `<link rel="manifest" href="manifest.webmanifest">` +
  `<meta property="og:type" content="website">` +
  `<meta property="og:locale" content="cs_CZ">` +
  `<meta property="og:title" content="Útes">` +
  `<meta property="og:description" content="${DESCRIPTION}">` +
  `<meta property="og:url" content="${SITE_URL}">` +
  `<meta property="og:image" content="${SITE_URL}social.png">` +
  `<meta property="og:image:width" content="1280">` +
  `<meta property="og:image:height" content="640">` +
  `<meta property="og:image:alt" content="${TEXTS.cs['page.imageAlt']}">` +
  `<meta name="twitter:card" content="summary_large_image">` +
  `<meta name="twitter:title" content="Útes">` +
  `<meta name="twitter:description" content="${DESCRIPTION}">` +
  `<meta name="twitter:image" content="${SITE_URL}social.png">`;
const STYLE =
  'html,body{margin:0;height:100%;background:#03121c;overflow:hidden;touch-action:none;user-select:none}' +
  'canvas{width:100vw;height:100vh;display:block}img{display:none}' +
  '.duo,.duo body{overflow:visible}.duo #c{width:var(--w);height:var(--h)}' +
  LOADING_CSS;

// files: what the page should load (src/loader.js), images: attributes for <img>; on the web the image is filled in by the loader
// raw: data arrive exactly as they lie in data/ (npm run dev and tests/live-reef.mjs), there is nothing to unpack
// narration: address of the list of narrator recordings (src/narrator.js), the single file has none and stays silent
export function page({
  files,
  imageAttrs = () => '',
  web,
  narration = null,
  head = '',
  layouts,
  isRaw = false,
  scripts = FILM_SCRIPTS,
}) {
  const images = Object.keys(IMAGES)
    .map((id) => `<img id="${id}"${imageAttrs(id)}>`)
    .join('');
  const code = SOURCES.map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const viewport = ['texts', 'viewport'].map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const loader = fs.readFileSync('src/loader.js', 'utf8');
  const shots = JSON.parse(fs.readFileSync('docs/film/shots.json', 'utf8')).shots.map((z) => z.number); // #lab=director

  return `<!doctype html><html lang="cs"><!-- Útes ${ABOUT.version} · Copyright (c) 2026 Michael Tesar · MIT licence · details in the Menu --><!-- Turtle: "Sea Turtle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, modified --><meta charset="utf-8"><meta name="version" content="${ABOUT.version}"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1"><title>Útes</title>${head}<style>${STYLE}</style><script>${viewport}</script><canvas id="c"></canvas>${LOADING_HTML}${images}
<script>const FILES=${JSON.stringify(files)};
${loader}</script>
<script>const WEB=${JSON.stringify(web)};
const ABOUT_APP=${JSON.stringify(ABOUT).replace(/</g, '\\x3c')};
const NARRATION_LIST=${JSON.stringify(narration)};
const FILM_SCRIPTS=${JSON.stringify(scripts).replace(/</g, '\\x3c')};
const DATA={places:${fs.readFileSync('data/' + SITES_FILE, 'utf8').trim()}};
${isRaw ? 'const unpack=async(u)=>u;' : UNPACK_SOURCE}
const LAB_SHOTS=${JSON.stringify(shots)};
const PRESETS=${JSON.stringify(web ? null : PRESETS.addresses)}; // the Lab tab, on the web it is in WEB
const LAYOUTS=${JSON.stringify(layouts)};
const loadMeshes=async()=>{
  const meshOf=async k=>unpack(await DOWNLOADED[k],LAYOUTS[k]),
    site=async K=>Object.fromEntries(await Promise.all(K.map(async k=>[k,await meshOf(k)])));
  const [top,tv,reef]=await Promise.all([
    site(${JSON.stringify(TOP_LEVEL)}),site(${JSON.stringify(CORAL_SHAPES)}),
    Promise.all(${JSON.stringify(REEF_PARTS.map((i) => 'reef' + i))}.map(meshOf)),
  ]);
  Object.assign(DATA,top,{tv,reef});
};
const loadImage=async i=>{
  if(i.src)return i.decode();
  const u=URL.createObjectURL(new Blob([await DOWNLOADED[i.id]],{type:'image/jpeg'}));
  i.src=u;
  await i.decode();
  URL.revokeObjectURL(u);
};
Promise.all([loadMeshes(),...[...document.images].map(loadImage)]).then(async()=>{
for(const o of [FILES,DOWNLOADED])for(const k in o)delete o[k]; // the packed data are not needed any more
if(location.protocol=='http:')try{window.UTES_STATE=await(await fetch('/state')).json()}catch(e){}
${code}
requestAnimationFrame(mainLoop)})</script></html>`;
}

// the mesh from data/ exactly as it comes out of the packed data on the web
export const meshOf = (n) => {
  const mesh = fs.readFileSync(meshPath(n));
  return n == 'anemone' ? mesh : round(mesh, n == 'coral'); // for the anemone these values drive the movement of the tentacles, not the colour
};

function buildSingle(out, packed, layouts) {
  const favicon = fs.readFileSync('icons/favicon.svg').toString('base64');
  const touchIcon = fs.readFileSync('icons/apple-touch-icon.png').toString('base64');
  const html = page({
    files: Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.c.toString('base64')])),
    imageAttrs: (id) => ` src="data:image/jpeg;base64,${fs.readFileSync('data/' + IMAGES[id]).toString('base64')}"`,
    web: null,
    head:
      `<meta name="theme-color" content="${THEME_COLOR}">` +
      `<meta name="apple-mobile-web-app-title" content="Útes">` +
      `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${favicon}">` +
      `<link rel="apple-touch-icon" sizes="180x180" href="data:image/png;base64,${touchIcon}">`,
    layouts,
  });
  fs.writeFileSync(out, html);
  return html.length;
}

const ASSETS = 'assets';
const HASHED = /\.[0-9a-f]{10}\.(bin|jpg)$/;
const NARRATION_SUBDIR = 'narration'; // assets/narration/: recordings and their list, each with a content hash in its name

function buildWeb(out, packed, layouts) {
  const dir = path.join(out, ASSETS);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (HASHED.test(f)) fs.rmSync(path.join(dir, f)); // from a previous build

  // A content hash in the name: what has not changed keeps the same address in the next release and the page has it cached.
  const save = (name, ext, content) => {
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
    const file = `${name}.${hash}.${ext}`;
    fs.writeFileSync(path.join(dir, file), content);
    return [`${ASSETS}/${file}`, content.length];
  };
  const files = {};
  for (const [n, p] of Object.entries(packed)) files[n] = save(MESHES[n], 'bin', p.c);
  for (const [id, f] of Object.entries(IMAGES))
    files[id] = save(path.parse(f).name, 'jpg', fs.readFileSync('data/' + f));

  // Film recordings: for the web, not for the single file. The list links to final addresses and src/narrator.js reads it.
  const narrationDir = path.join(dir, NARRATION_SUBDIR);
  fs.rmSync(narrationDir, { recursive: true, force: true });
  fs.mkdirSync(narrationDir, { recursive: true });
  const narrationList = {
    rows: NARRATION.rows.map((r) => {
      const row = { id: r.id, file: {} };
      for (const j of LANGUAGES) {
        if (!r[j]) continue;
        const content = fs.readFileSync(path.join(NARRATION_DIR, ID_TO_FILE(j, r.id)));
        const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
        const title = `${j}-${String(r.id).padStart(2, '0')}.${hash}.m4a`;
        fs.writeFileSync(path.join(narrationDir, title), content);
        row[j] = r[j];
        row.file[j] = [`${ASSETS}/${NARRATION_SUBDIR}/${title}`, content.length];
      }
      return row;
    }),
  };
  const narrationJson = JSON.stringify(narrationList);
  const narrationHash = createHash('sha256').update(narrationJson).digest('hex').slice(0, 10);
  const narrationFile = `narration.${narrationHash}.json`;
  fs.writeFileSync(path.join(narrationDir, narrationFile), narrationJson);

  for (const f of WEB_ICONS) fs.copyFileSync(path.join('icons', f), path.join(out, f));
  const english = { ...MANIFEST, description: TEXTS.en['page.description'], lang: 'en' };
  for (const [f, m] of [
    ['manifest.webmanifest', MANIFEST],
    ['manifest.en.webmanifest', english],
  ])
    fs.writeFileSync(path.join(out, f), JSON.stringify(m, null, 2) + '\n');
  fs.writeFileSync(path.join(out, '_headers'), HEADERS);
  fs.writeFileSync(path.join(out, '404.html'), NOT_FOUND);

  const html = page({
    files,
    web: PRESETS,
    narration: `${ASSETS}/${NARRATION_SUBDIR}/${narrationFile}`,
    head: WEB_HEAD,
    layouts,
  });
  fs.writeFileSync(path.join(out, 'index.html'), html);
  return html.length;
}

const TARGETS = { '--single': buildSingle, '--web': buildWeb };
if (import.meta.main) {
  const args = process.argv.slice(2);
  if (!args.length || args.length % 2 || args.some((a, i) => i % 2 == 0 && !TARGETS[a])) {
    console.error('usage: node scripts/build.mjs [--single file.html] [--web folder]');
    process.exit(1);
  }

  checkTexts();
  checkLocalTexts();
  const packed = {};
  for (const n of Object.keys(MESHES)) {
    packed[n] = await pack(meshOf(n));
  }
  const layouts = Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.D]));
  for (let i = 0; i < args.length; i += 2) {
    const size = TARGETS[args[i]](args[i + 1], packed, layouts);
    console.log(`${args[i + 1]}: page ${(size / 1e6).toFixed(2)} MB`);
  }
}
