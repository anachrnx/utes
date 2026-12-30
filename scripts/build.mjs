// Sestaví útes ve dvou podobách ze stejných zdrojů:
//   node scripts/build.mjs --single utes-web.html   jeden soubor se vším všudy
//   node scripts/build.mjs --web web                složka pro web: data a obrázky zvlášť
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { pack, round, UNPACK_SOURCE } from './pack.mjs';
import { MESHES, IMAGES, SITES_FILE, meshPath } from './assets.mjs';
import { PRESETS } from './presets.mjs';
import { ABOUT } from './about.mjs';
import { LOADING_HTML, LOADING_CSS } from './loading-screen.mjs';
import { TEXTY, zvolJazyk, checkTexts, checkLocalTexts } from './texts.mjs';
import { overScenare } from './validate-script.mjs';
import { overNaraci, SLOZKA_NARACE, JAZYKY, ID_NA_SOUBOR } from './validate-narace.mjs';

const FILM_SCRIPTS_FILE = 'data/film-scripts.json';
const FILM_SCRIPTS = JSON.parse(fs.readFileSync(FILM_SCRIPTS_FILE, 'utf8'));
overScenare(FILM_SCRIPTS);

// Namluvení filmu: chyba v souborech sestavení zastaví, titulek bez nahrávky jen upozorní (issue #110)
const NARACE = JSON.parse(fs.readFileSync(path.join(SLOZKA_NARACE, 'narace.json'), 'utf8'));
for (const v of overNaraci(NARACE, FILM_SCRIPTS)) if (import.meta.main) console.warn('upozornění, namluvení filmu: ' + v);

// Soubory se lepí za sebe do jedné funkce a sdílejí jména, takže na pořadí záleží.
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
  'collisions', // před zvířaty: ta si při osazování vybírají místo, kam se tělo vejde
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
const CORAL_SHAPES = ['vetev', 'mozek', 'talir', 'houba', 'klobouk', 'vejir', 'sasanka'];
const TOP_LEVEL = ['koral', 'mriz', 'stena', 'dalka', 'trsy', 'zelva'];

const SITE_URL = 'https://utes.mtesar.com/';
const DESCRIPTION = TEXTY.cs['page.description']; // stránka je napsaná česky, anglicky ji přepíše src/texts.js
const THEME_COLOR = '#062131';
// Hlavičky pro Cloudflare Pages. Ve vyhledávačích má být jen ostrý web, ne staging, náhledy a adresy pages.dev.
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
// Bez téhle stránky by Pages na chybějící soubor odpověděly hlavní stránkou a kódem 200. Načítání (src/loader.js) ale po nové verzi čeká 404.
const EN_404 = { text: TEXTY.en['notFound.text'], back: TEXTY.en['notFound.back'] };
const NOT_FOUND =
  `<!doctype html><html lang="cs"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1"><title>${TEXTY.cs['page.title']}</title>` +
  '<style>body{margin:0;height:100vh;display:grid;place-content:center;background:#03121c;color:#cfe8ef;font:18px system-ui;text-align:center}a{color:inherit}</style>' +
  `<p id="t">${TEXTY.cs['notFound.text']}<p><a id="z" href="/">${TEXTY.cs['notFound.back']}</a>` +
  `<script>if((${zvolJazyk})()=='en'){const E=${JSON.stringify(EN_404)};document.documentElement.lang='en';t.textContent=E.text;z.textContent=E.back}</script></html>\n`;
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
  `<meta property="og:image:alt" content="${TEXTY.cs['page.imageAlt']}">` +
  `<meta name="twitter:card" content="summary_large_image">` +
  `<meta name="twitter:title" content="Útes">` +
  `<meta name="twitter:description" content="${DESCRIPTION}">` +
  `<meta name="twitter:image" content="${SITE_URL}social.png">`;
const STYLE =
  'html,body{margin:0;height:100%;background:#03121c;overflow:hidden;touch-action:none;user-select:none}' +
  'canvas{width:100vw;height:100vh;display:block}img{display:none}' +
  '.duo,.duo body{overflow:visible}.duo #c{width:var(--w);height:var(--h)}' +
  LOADING_CSS;

// files: co má stránka načíst (src/loader.js), images: atributy pro <img>; na webu obrázek doplní až načítání
// surova: data přijdou tak, jak leží v data/ (npm run dev a tests/live-reef.mjs), není co rozbalovat
// narace: adresa seznamu nahrávek vypravěče (src/narrator.js), jeden soubor je nemá a mlčí
export function page({ files, imageAttrs = () => '', web, narace = null, head = '', layouts, surova = false, scenare = FILM_SCRIPTS }) {
  const images = Object.keys(IMAGES)
    .map((id) => `<img id="${id}"${imageAttrs(id)}>`)
    .join('');
  const code = SOURCES.map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const viewport = ['texts', 'viewport'].map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const loader = fs.readFileSync('src/loader.js', 'utf8');
  const zabery = JSON.parse(fs.readFileSync('docs/film/shots.json', 'utf8')).zabery.map((z) => z.cislo); // #lab=reziser

  return `<!doctype html><html lang="cs"><!-- Útes ${ABOUT.verze} · Copyright (c) 2026 Michael Tesar · licence MIT · podrobnosti v Menu --><!-- Kareta: "Sea Turtle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, upraveno --><meta charset="utf-8"><meta name="version" content="${ABOUT.verze}"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1"><title>Útes</title>${head}<style>${STYLE}</style><script>${viewport}</script><canvas id="c"></canvas>${LOADING_HTML}${images}
<script>const SOUBORY=${JSON.stringify(files)};
${loader}</script>
<script>const WEB=${JSON.stringify(web)};
const O_APLIKACI=${JSON.stringify(ABOUT).replace(/</g, '\\x3c')};
const NARACE_SEZNAM=${JSON.stringify(narace)};
const FILM_SCENARE=${JSON.stringify(scenare).replace(/</g, '\\x3c')};
const DATA={mista:${fs.readFileSync('data/' + SITES_FILE, 'utf8').trim()}};
${surova ? 'const rozbal=async(u)=>u;' : UNPACK_SOURCE}
const LAB_ZABERY=${JSON.stringify(zabery)};
const PRESETY=${JSON.stringify(web ? null : PRESETS.adresy)}; // záložka Lab, na webu je má WEB
const POPIS=${JSON.stringify(layouts)};
const nactiSite=async()=>{
  const sit=async k=>rozbal(await STAZENO[k],POPIS[k]),
    site=async K=>Object.fromEntries(await Promise.all(K.map(async k=>[k,await sit(k)])));
  const [vrch,tv,utes]=await Promise.all([
    site(${JSON.stringify(TOP_LEVEL)}),site(${JSON.stringify(CORAL_SHAPES)}),
    Promise.all(${JSON.stringify(REEF_PARTS.map((i) => 'utes' + i))}.map(sit)),
  ]);
  Object.assign(DATA,vrch,{tv,utes});
};
const nactiObrazek=async i=>{
  if(i.src)return i.decode();
  const u=URL.createObjectURL(new Blob([await STAZENO[i.id]],{type:'image/jpeg'}));
  i.src=u;
  await i.decode();
  URL.revokeObjectURL(u);
};
Promise.all([nactiSite(),...[...document.images].map(nactiObrazek)]).then(async()=>{
for(const o of [SOUBORY,STAZENO])for(const k in o)delete o[k]; // zabalená data už nejsou potřeba
if(location.protocol=='http:')try{window.UTES_STAV=await(await fetch('/stav')).json()}catch(e){}
${code}
requestAnimationFrame(smycka)})</script></html>`;
}

// síť z data/ přesně taková, jaká vyjde ze zabalených dat na webu
export const sit = (n) => {
  const mesh = fs.readFileSync(meshPath(n));
  return n == 'sasanka' ? mesh : round(mesh, n == 'koral'); // sasance tyhle hodnoty řídí pohyb chapadel, ne barvu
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
const NARACE_SLOZKA = 'narace'; // assets/narace/: nahrávky a jejich seznam, každé s otiskem obsahu v názvu

function buildWeb(out, packed, layouts) {
  const dir = path.join(out, ASSETS);
  fs.mkdirSync(dir, { recursive: true });
  for (const f of fs.readdirSync(dir)) if (HASHED.test(f)) fs.rmSync(path.join(dir, f)); // z minulého sestavení

  // Otisk obsahu v názvu: co se nezměnilo, má stejnou adresu i v dalším vydání a stránka to má uložené.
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

  // Nahrávky filmu: do webu, ne do jednoho souboru. Seznam odkazuje na hotové adresy a čte ho src/narrator.js.
  const naraceDir = path.join(dir, NARACE_SLOZKA);
  fs.rmSync(naraceDir, { recursive: true, force: true });
  fs.mkdirSync(naraceDir, { recursive: true });
  const naraceSeznam = {
    radky: NARACE.radky.map((r) => {
      const radek = { id: r.id, soubor: {} };
      for (const j of JAZYKY) {
        if (!r[j]) continue;
        const obsah = fs.readFileSync(path.join(SLOZKA_NARACE, ID_NA_SOUBOR(j, r.id)));
        const hash = createHash('sha256').update(obsah).digest('hex').slice(0, 10);
        const nazev = `${j}-${String(r.id).padStart(2, '0')}.${hash}.m4a`;
        fs.writeFileSync(path.join(naraceDir, nazev), obsah);
        radek[j] = r[j];
        radek.soubor[j] = [`${ASSETS}/${NARACE_SLOZKA}/${nazev}`, obsah.length];
      }
      return radek;
    }),
  };
  const naraceJson = JSON.stringify(naraceSeznam);
  const naraceHash = createHash('sha256').update(naraceJson).digest('hex').slice(0, 10);
  const naraceSoubor = `narace.${naraceHash}.json`;
  fs.writeFileSync(path.join(naraceDir, naraceSoubor), naraceJson);

  for (const f of WEB_ICONS) fs.copyFileSync(path.join('icons', f), path.join(out, f));
  const english = { ...MANIFEST, description: TEXTY.en['page.description'], lang: 'en' };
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
    narace: `${ASSETS}/${NARACE_SLOZKA}/${naraceSoubor}`,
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
    console.error('použití: node scripts/build.mjs [--single soubor.html] [--web složka]');
    process.exit(1);
  }

  checkTexts();
  checkLocalTexts();
  const packed = {};
  for (const n of Object.keys(MESHES)) {
    packed[n] = await pack(sit(n));
  }
  const layouts = Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.D]));
  for (let i = 0; i < args.length; i += 2) {
    const size = TARGETS[args[i]](args[i + 1], packed, layouts);
    console.log(`${args[i + 1]}: stránka ${(size / 1e6).toFixed(2)} MB`);
  }
}
