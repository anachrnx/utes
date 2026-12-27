// Sestaví útes ve dvou podobách ze stejných zdrojů:
//   node scripts/build.mjs --single utes-web.html   jeden soubor se vším všudy
//   node scripts/build.mjs --web web                složka pro GitHub Pages: data a obrázky zvlášť
import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import { pack, UNPACK_SOURCE } from './pack.mjs';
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
  'plankton',
  'jellyfish',
  'hazards',
  'manta',
  'menu',
  'panel',
  'loading-screen',
];
const REEF_PARTS = [0, 1, 2, 3, 4, 5];
const CORAL_SHAPES = ['vetev', 'mozek', 'talir', 'houba', 'klobouk', 'vejir', 'sasanka'];
const TOP_LEVEL = ['koral', 'mriz', 'stena', 'dalka', 'trsy', 'zelva'];
const DATA_FILES = 3;

const DESCRIPTION =
  'Živý korálový útes ve WebGL: tažením se posouvá stěna, klepnutím se krmí ryby, podržením se svolají.';
const STYLE =
  'html,body{margin:0;height:100%;background:#03121c;overflow:hidden;touch-action:none;cursor:none;user-select:none}' +
  'canvas{width:100vw;height:100vh;display:block}img{display:none}' +
  LOADING_CSS;

// mesh(name) vrací výraz v JavaScriptu, ze kterého stránka přečte zabalená data
function page({ mesh, image, web, head = '', scripts = '', layouts }) {
  const object = (names) => names.map((n) => `${n}:${mesh(n)}`).join(',');
  const data =
    `{${object(TOP_LEVEL)},utes:[${REEF_PARTS.map((i) => mesh('utes' + i))}],` +
    `tv:{${object(CORAL_SHAPES)}},mista:${fs.readFileSync('data/' + SITES_FILE, 'utf8').trim()}}`;
  const images = Object.entries(IMAGES)
    .map(([id, file]) => `<img id="${id}" src="${image(file)}">`)
    .join('');
  const code = SOURCES.map((f) => fs.readFileSync(`src/${f}.js`, 'utf8')).join('\n');

  return `<!doctype html><html lang="cs"><!-- Útes ${ABOUT.verze} · Copyright (c) 2026 Michael Tesar · licence MIT · podrobnosti v Menu --><!-- Kareta: "Sea Turtle" by vinish.dev (https://vinish.dev/free-3d-models/), CC BY 4.0, upraveno --><meta charset="utf-8"><meta name="version" content="${ABOUT.verze}"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Útes</title>${head}<style>${STYLE}</style><canvas id="c"></canvas>${LOADING_HTML}${images}
${scripts}<script>const WEB=${JSON.stringify(web)};
const O_APLIKACI=${JSON.stringify(ABOUT).replace(/</g, '\\x3c')};
const DATA=${data};
${UNPACK_SOURCE}
const POPIS=${JSON.stringify(layouts)};
const rozbalData=async()=>{
  const U=async(o,k,n)=>{o[k]=await rozbal(o[k],POPIS[n])};
  await Promise.all([
    ...${JSON.stringify(TOP_LEVEL)}.map(k=>U(DATA,k,k)),
    ...DATA.utes.map((x,i)=>U(DATA.utes,i,'utes'+i)),
    ...Object.keys(DATA.tv).map(k=>U(DATA.tv,k,k)),
  ]);
  if(window.DD)DD.length=0;
};
Promise.all([rozbalData(),...[...document.images].map(i=>i.decode())]).then(async()=>{
if(location.protocol=='http:')try{window.UTES_STAV=await(await fetch('/stav')).json()}catch(e){}
${code}
requestAnimationFrame(smycka)})</script></html>`;
}

function buildSingle(out, packed, layouts) {
  const html = page({
    mesh: (n) => `"${packed[n].t}"`,
    image: (f) => 'data:image/jpeg;base64,' + fs.readFileSync('data/' + f).toString('base64'),
    web: null,
    layouts,
  });
  fs.writeFileSync(out, html);
  return html.length;
}

// Otisk obsahu v adrese: co se nezměnilo, zůstane prohlížeči v cache, a nová stránka nikdy nedostane stará data.
const versioned = (file, content) => `${file}?v=${createHash('sha256').update(content).digest('hex').slice(0, 10)}`;

function buildWeb(out, packed, layouts) {
  fs.mkdirSync(path.join(out, 'images'), { recursive: true });

  const names = Object.keys(MESHES);
  const chunks = Array.from({ length: DATA_FILES }, () => ({ size: 0, text: '' }));
  names.forEach((n, i) => {
    const c = chunks.reduce((a, b) => (b.size < a.size ? b : a));
    c.size += packed[n].t.length;
    c.text += `(window.DD=window.DD||[])[${i}]="${packed[n].t}";\n`;
  });
  const scripts = chunks.map((c, i) => {
    fs.writeFileSync(path.join(out, `data${i}.js`), c.text);
    return `<script src="${versioned(`data${i}.js`, c.text)}"></script>`;
  });

  const image = (f) => {
    const content = fs.readFileSync('data/' + f);
    fs.writeFileSync(path.join(out, 'images', f), content);
    return versioned('images/' + f, content);
  };

  const html = page({
    mesh: (n) => `DD[${names.indexOf(n)}]`,
    image,
    web: PRESETS,
    head: `<meta name="description" content="${DESCRIPTION}">`,
    scripts: scripts.join('') + '\n',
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
for (const n of Object.keys(MESHES)) packed[n] = await pack(fs.readFileSync(meshPath(n)));
const layouts = Object.fromEntries(Object.entries(packed).map(([n, p]) => [n, p.D]));
for (let i = 0; i < args.length; i += 2) {
  const size = TARGETS[args[i]](args[i + 1], packed, layouts);
  console.log(`${args[i + 1]}: stránka ${(size / 1e6).toFixed(2)} MB`);
}
