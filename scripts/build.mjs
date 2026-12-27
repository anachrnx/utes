// Sestaví útes ve dvou podobách ze stejných zdrojů:
//   node scripts/build.mjs --single utes-web.html   jeden soubor se vším všudy
//   node scripts/build.mjs --web web                složka pro GitHub Pages: data a obrázky zvlášť
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { pack, round, UNPACK_SOURCE } from './pack.mjs';
import { MESHES, IMAGES, SITES_FILE, meshPath } from './assets.mjs';
import { PRESETS } from './presets.mjs';
import { ABOUT } from './about.mjs';
import { LOADING_HTML, LOADING_CSS } from './loading-screen.mjs';

// Soubory se lepí za sebe do jedné funkce a sdílejí jména, takže na pořadí záleží.
const SOURCES = [
  'glsl-to-wgsl',
  'webgpu',
  'core',
  'glsl-common',
  'gl',
  'generated-textures',
  'materials',
  'postprocess',
  'light',
  'render-targets',
  'camera',
  'corals',
  'shadows',
  'tiles',
  'scheduler',
  'viewport',
  'frame',
  'ecosystem',
  'fish',
  'predator-species',
  'sky',
  'sound',
  'music',
  'life',
  'fish-movement',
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
  'manta',
  'collisions',
  'menu',
  'panel',
  'loading-screen',
];
const REEF_PARTS = [0, 1, 2, 3, 4, 5];
const CORAL_SHAPES = ['vetev', 'mozek', 'talir', 'houba', 'klobouk', 'vejir', 'sasanka'];
const TOP_LEVEL = ['koral', 'mriz', 'stena', 'dalka', 'trsy', 'zelva'];

const DESCRIPTION =
  'Živý korálový útes ve WebGL: tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.';
const STYLE =
  'html,body{margin:0;height:100%;background:#03121c;overflow:hidden;touch-action:none;cursor:none;user-select:none}' +
  'canvas{width:100vw;height:100vh;display:block}img{display:none}' +
  LOADING_CSS;

// files: co má stránka načíst (src/loader.js), images: atributy pro <img>; na webu obrázek doplní až načítání
function page({ files, imageAttrs = () => '', web, head = '', layouts }) {
  const images = Object.keys(IMAGES)
    .map((id) => `<img id="${id}"${imageAttrs(id)}>`)
    .join('');
  const code = SOURCES.map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');
  const loader = fs.readFileSync('src/loader.js', 'utf8');

  return `<!doctype html><html lang="cs"><!-- Útes ${ABOUT.verze} · Copyright (c) 2026 Michael Tesar · licence MIT · podrobnosti v Menu --><!-- Kareta: "Sea Turtle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, upraveno --><meta charset="utf-8"><meta name="version" content="${ABOUT.verze}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Útes</title>${head}<style>${STYLE}</style><canvas id="c"></canvas>${LOADING_HTML}${images}
<script>const SOUBORY=${JSON.stringify(files)};
${loader}</script>
<script>const WEB=${JSON.stringify(web)};
const O_APLIKACI=${JSON.stringify(ABOUT).replace(/</g, '\\x3c')};
const DATA={mista:${fs.readFileSync('data/' + SITES_FILE, 'utf8').trim()}};
${UNPACK_SOURCE}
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

function buildSingle(out, packed, layouts) {
  const html = page({
    files: Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.c.toString('base64')])),
    imageAttrs: (id) => ` src="data:image/jpeg;base64,${fs.readFileSync('data/' + IMAGES[id]).toString('base64')}"`,
    web: null,
    layouts,
  });
  fs.writeFileSync(out, html);
  return html.length;
}

const ASSETS = 'assets';
const HASHED = /\.[0-9a-f]{10}\.(bin|jpg)$/;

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

  const html = page({
    files,
    web: PRESETS,
    head: `<meta name="description" content="${DESCRIPTION}">`,
    layouts,
  });
  fs.writeFileSync(path.join(out, 'index.html'), html);
  return html.length;
}

const TARGETS = { '--single': buildSingle, '--web': buildWeb };
const args = process.argv.slice(2);
if (!args.length || args.length % 2 || args.some((a, i) => i % 2 == 0 && !TARGETS[a])) {
  console.error('použití: node scripts/build.mjs [--single soubor.html] [--web složka]');
  process.exit(1);
}

const packed = {};
for (const n of Object.keys(MESHES)) {
  const mesh = fs.readFileSync(meshPath(n));
  packed[n] = await pack(n == 'sasanka' ? mesh : round(mesh, n == 'koral')); // sasance tyhle hodnoty řídí pohyb chapadel, ne barvu
}
const layouts = Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.D]));
for (let i = 0; i < args.length; i += 2) {
  const size = TARGETS[args[i]](args[i + 1], packed, layouts);
  console.log(`${args[i + 1]}: stránka ${(size / 1e6).toFixed(2)} MB`);
}
