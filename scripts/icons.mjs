// Ikona útesu: větvený korál ve tvaru U a nad ním jako čárka bodlok žlutý, ryba z útesu. Dohromady Ú.
// Všechno se kreslí tady v kódu jako SVG; resvg z nich udělá PNG a výsledek se ukládá do icons/, sestavení ho jen zkopíruje.
//   node scripts/icons.mjs        jednorázově po změně kresby, potřebuje resvg (brew install resvg)
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const OUT = new URL('../icons/', import.meta.url).pathname;

// ---------- pomůcky
const f = (n) => +n.toFixed(1);
const cesta = (body, zavrit = false) =>
  'M' + body.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + (zavrit ? 'Z' : '');

const quad = (a, c, b, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });

// obrys větve proměnlivé tloušťky (r(t) je poloměr podél osy od 0 do 1) se zaoblenými konci
function obrysVetve(osa, r) {
  const n = osa.length,
    L = [],
    R = [];
  const smer = (i) => {
    const a = osa[Math.max(0, i - 1)],
      b = osa[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  for (let i = 0; i < n; i++) {
    const [tx, ty] = smer(i),
      w = r(i / (n - 1));
    L.push([osa[i][0] - ty * w, osa[i][1] + tx * w]);
    R.push([osa[i][0] + ty * w, osa[i][1] - tx * w]);
  }
  const oblouk = (stred, uhel, polomer) =>
    Array.from({ length: 9 }, (_, j) => {
      const a = uhel - (Math.PI * (j + 1)) / 10;
      return [stred[0] + Math.cos(a) * polomer, stred[1] + Math.sin(a) * polomer];
    });
  const [t0x, t0y] = smer(0),
    [t1x, t1y] = smer(n - 1);
  return cesta(
    [
      ...L,
      ...oblouk(osa[n - 1], Math.atan2(t1x, -t1y), r(1)),
      ...R.reverse(),
      ...oblouk(osa[0], Math.atan2(-t0x, t0y), r(0)),
    ],
    true,
  );
}

// pevná náhoda, ať je každé vykreslení stejné
const nahoda = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- barvy: voda a útes jako na načítací obrazovce a ve hře
const VODA = ['#2083a3', '#0e4c6a', '#062233', '#03111b'];
const SVETLO = '#7fcfe2';
const KORAL = ['#ffbe9d', '#f97d76', '#df4b6a', '#8c2249'];
const SPICKA = '#cbb7ff'; // fialové špičky jako u akropor ve hře
const ZLUTA = ['#fff5a6', '#ffd62e', '#f5a800', '#cf7d00'];

// ---------- korál: zúžená ramena písmene U a organické boční větve (prostor 512 × 512)
const OBLOUK = Array.from({ length: 25 }, (_, i) => {
  const a = Math.PI - (Math.PI * i) / 24;
  return [256 + 88 * Math.cos(a), 308 + 88 * Math.sin(a)];
});
const U_OSA = [
  ...quad([158, 174], [162, 246], [168, 308], 12),
  ...OBLOUK.slice(1),
  ...quad([344, 308], [349, 240], [354, 160], 12).slice(1),
];
const U_MALA = [
  ...quad([162, 206], [165, 260], [169, 308], 10),
  ...OBLOUK.slice(1),
  ...quad([343, 308], [347, 256], [351, 198], 10).slice(1),
];

// [osa, poloměr u kořene, poloměr na špičce]
const VETVE = [
  [quad([168, 294], [126, 282], [105, 224], 12), 23, 15.5],
  [quad([346, 264], [386, 248], [404, 196], 12), 22, 14.5],
  [quad([162, 230], [136, 222], [126, 192], 10), 15, 10.5],
  [quad([116, 256], [94, 254], [83, 236], 8), 12.5, 8.5],
  [quad([352, 206], [374, 198], [382, 174], 8), 12.5, 8.5],
];

function koral({ id, podrobne }) {
  const osa = podrobne ? U_OSA : U_MALA;
  // v oblouku dole je korál mohutnější, směrem ke špičkám ramen se jemně zužuje
  const uPolomer = podrobne
    ? (t) => 25.5 + 8.5 * Math.sin(Math.PI * t) ** 1.4
    : (t) => 36 + 5 * Math.sin(Math.PI * t);
  const vetve = podrobne ? VETVE : [];
  const tvary = [
    obrysVetve(osa, uPolomer),
    ...vetve.map(([o, r0, r1]) => obrysVetve(o, (t) => r0 + (r1 - r0) * t)),
  ];
  const spicky = [
    [osa[0], podrobne ? 25 : 34],
    [osa.at(-1), podrobne ? 25 : 34],
    ...vetve.map(([o, , r1]) => [o.at(-1), r1]),
  ];

  let kresbaPolypy = '';
  if (podrobne) {
    const r = nahoda(19);
    const vsez = [
      [osa, uPolomer],
      ...vetve.map(([o, r0, r1]) => [o, (t) => r0 + (r1 - r0) * t]),
    ];
    for (const [o, rp] of vsez)
      for (let i = 1; i < o.length - 1; i++) {
        const [x0, y0] = o[i],
          [x1, y1] = o[i + 1],
          d = Math.hypot(x1 - x0, y1 - y0) || 1,
          nx = -(y1 - y0) / d,
          ny = (x1 - x0) / d,
          w = rp(i / (o.length - 1));
        for (let k = 0; k < d / 16; k++) {
          const t = r(),
            s = (r() - 0.5) * w * 1.15;
          kresbaPolypy += `<circle cx="${f(x0 + (x1 - x0) * t + nx * s)}" cy="${f(y0 + (y1 - y0) * t + ny * s)}" r="${f(1.3 + r() * 1.4)}"/>`;
        }
      }
  }

  const cesty = (fill, extra = '') => tvary.map((d) => `<path d="${d}" fill="${fill}"${extra}/>`).join('');
  return `<defs>
<linearGradient id="${id}k" gradientUnits="userSpaceOnUse" x1="160" y1="150" x2="340" y2="420">
<stop offset="0" stop-color="${KORAL[0]}"/><stop offset=".28" stop-color="${KORAL[1]}"/><stop offset=".68" stop-color="${KORAL[2]}"/><stop offset="1" stop-color="${KORAL[3]}"/>
</linearGradient>
<radialGradient id="${id}s" cx=".42" cy=".38" r=".62">
<stop offset="0" stop-color="#f1e9ff" stop-opacity=".95"/><stop offset=".38" stop-color="${SPICKA}" stop-opacity=".85"/><stop offset="1" stop-color="${SPICKA}" stop-opacity="0"/>
</radialGradient>
<clipPath id="${id}m">${cesty('#fff')}</clipPath>
<filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${podrobne ? 8 : 6}"/></filter>
<filter id="${id}b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<g>
${cesty(`url(#${id}k)`)}
<g clip-path="url(#${id}m)">
${
  podrobne
    ? `<g filter="url(#${id}b)" opacity=".52" transform="translate(15 11)">${cesty('#4c0c2a')}</g>
<g filter="url(#${id}b)" opacity=".5" transform="translate(-14 -10)">${cesty('#ffe3cf')}</g>
<path d="${cesta(osa)}" fill="none" stroke="#ffeadb" stroke-width="14" stroke-linecap="round" filter="url(#${id}b2)" opacity=".38" transform="translate(-9 -7)"/>
<path d="${cesta(OBLOUK)}" fill="none" stroke="#68d2e8" stroke-width="12" stroke-linecap="round" filter="url(#${id}b2)" opacity=".28" transform="translate(0 28)"/>`
    : `<g filter="url(#${id}b)" opacity=".4" transform="translate(12 9)">${cesty('#590f32')}</g>
<path d="${cesta(osa)}" fill="none" stroke="#ffe5d2" stroke-width="16" stroke-linecap="round" filter="url(#${id}b)" opacity=".48" transform="translate(-9 -6)"/>`
}
${spicky
  .map(
    ([[x, y], rad]) =>
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad * (podrobne ? 1.55 : 1.05))}" fill="url(#${id}s)" opacity="${podrobne ? 1 : 0.72}"/>`,
  )
  .join('')}
${podrobne ? `<g fill="#ffe0ce" opacity=".24">${kresbaPolypy}</g>` : ''}
</g>
</g>`;
}

// ---------- bodlok žlutý: vysoké tělo s protáhlým čumákem, bílý trn u ocasu (střed v počátku, míří doprava)
function bodlok({ id, podrobne }) {
  // jeden plynulý obrys těla i ploutví jako u skutečného bodloka žlutého
  const obrys =
    'M66 5C61 -3 54 -14 44 -26C30 -44 4 -54 -18 -50C-32 -46 -40 -26 -46 -7L-52 -4L-52 6L-46 9C-40 28 -30 46 -16 50C6 54 32 42 46 28C56 18 62 11 66 5Z';
  const telo =
    'M64 5C56 -7 44 -22 24 -32C4 -40 -22 -36 -38 -16C-44 -9 -48 -3 -49 2C-48 8 -44 15 -38 22C-22 38 4 40 24 32C44 24 56 14 64 5Z';
  const ocas = 'M-47 -5C-58 -10 -68 -19 -78 -27C-72 -10 -72 10 -78 27C-68 19 -58 10 -47 5Z';
  return `<defs>
<linearGradient id="${id}zf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe873"/><stop offset=".5" stop-color="${ZLUTA[2]}"/><stop offset="1" stop-color="${ZLUTA[3]}"/></linearGradient>
<linearGradient id="${id}zb" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${ZLUTA[0]}"/><stop offset=".35" stop-color="${ZLUTA[1]}"/><stop offset=".85" stop-color="${ZLUTA[2]}"/><stop offset="1" stop-color="${ZLUTA[3]}"/></linearGradient>
<radialGradient id="${id}zg"><stop offset="0" stop-color="#ffdf59" stop-opacity=".28"/><stop offset="1" stop-color="#ffdf59" stop-opacity="0"/></radialGradient>
</defs>
${podrobne ? `<ellipse cx="0" cy="0" rx="88" ry="68" fill="url(#${id}zg)"/>` : ''}
<path d="${ocas}" fill="url(#${id}zf)"/>
<path d="${obrys}" fill="url(#${id}zf)"/>
<path d="${telo}" fill="url(#${id}zb)"/>
${
  podrobne
    ? `<path d="M40 -25C26 -41 2 -50 -17 -46" fill="none" stroke="#fff9cc" stroke-width="2.6" stroke-linecap="round" opacity=".82"/>
<path d="M40 29C26 42 2 49 -15 46" fill="none" stroke="#fff3a8" stroke-width="2.2" stroke-linecap="round" opacity=".62"/>
<path d="M22 -24C8 -28 -10 -24 -22 -14M18 -8C4 -10 -12 -6 -22 2" fill="none" stroke="#fffad6" stroke-width="3.2" stroke-linecap="round" opacity=".32"/>
<path d="M10 3C2 9 -4 17 -1 24C6 22 14 14 17 7Z" fill="#fff39e" opacity=".48"/>
<path d="M26 -14C20 -4 20 8 24 17" fill="none" stroke="${ZLUTA[3]}" stroke-width="2.2" stroke-linecap="round" opacity=".42"/>
<path d="M-44 2L-31 0" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round"/>
<circle cx="38" cy="-10" r="9.2" fill="#e69a00" opacity=".65"/>`
    : ''
}
<circle cx="38" cy="-10" r="${podrobne ? 6.6 : 8.5}" fill="#1a1204"/>
<circle cx="40.3" cy="-12.3" r="${podrobne ? 2.3 : 3}" fill="#fff"/>`;
}

// ---------- prostředí
function pozadi({ id, w, h, podrobne, paprsku }) {
  const r = nahoda(3);
  let paprsky = '';
  for (let i = 0; i < paprsku; i++) {
    const x = ((i + 0.25 + r() * 0.45) / paprsku) * w * 1.08 - w * 0.14,
      sirka = w * (0.045 + r() * 0.055),
      sklon = h * 0.44;
    paprsky += `<path d="M${f(x)} -20L${f(x + sirka)} -20L${f(x + sirka + sklon * 0.58 + sirka * 1.15)} ${h + 20}L${f(x + sklon * 0.58)} ${h + 20}Z" opacity="${f(0.42 + r() * 0.48)}"/>`;
  }
  let plankton = '';
  if (podrobne)
    for (let i = 0; i < Math.round((w * h) / 11000); i++) {
      const y = r() * h * 0.78;
      plankton += `<circle cx="${f(r() * w)}" cy="${f(y)}" r="${f(0.8 + r() * 1.5)}" opacity="${f((0.18 + r() * 0.42) * (1 - (y / h) * 0.55))}"/>`;
    }
  return `<defs>
<linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${VODA[0]}"/><stop offset=".36" stop-color="${VODA[1]}"/><stop offset=".74" stop-color="${VODA[2]}"/><stop offset="1" stop-color="${VODA[3]}"/></linearGradient>
<radialGradient id="${id}h" gradientUnits="userSpaceOnUse" cx="${w * 0.34}" cy="${-h * 0.06}" r="${Math.max(w, h) * 0.78}"><stop offset="0" stop-color="${SVETLO}" stop-opacity=".62"/><stop offset=".42" stop-color="${SVETLO}" stop-opacity=".2"/><stop offset="1" stop-color="${SVETLO}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcf5fa" stop-opacity=".34"/><stop offset=".68" stop-color="#c4ebf5" stop-opacity="0"/></linearGradient>
${podrobne ? `<filter id="${id}pf" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${w > 600 ? 11 : 7}"/></filter>` : ''}
</defs>
<rect width="${w}" height="${h}" fill="url(#${id}v)"/>
<rect width="${w}" height="${h}" fill="url(#${id}h)"/>
<g fill="url(#${id}p)"${podrobne ? ` filter="url(#${id}pf)"` : ''}>${paprsky}</g>
${podrobne ? `<g fill="#d9f4fa">${plankton}</g>` : ''}`;
}

// zadní hřeben skály, kreslí se za korálem
const skalaZadni = (id, h, d) => `<defs>
<linearGradient id="${id}rb" gradientUnits="userSpaceOnUse" x1="0" y1="${h - 130}" x2="0" y2="${h}"><stop offset="0" stop-color="#134559"/><stop offset="1" stop-color="#041522"/></linearGradient>
</defs>
<path d="${d}" fill="url(#${id}rb)" opacity=".75"/>`;

// přední skála, ze které korál roste: jemný růžový nádech řas, stín pod korálem a světlá hrana od hladiny
function skala({ id, w, h, d, podrobne, stinX = w / 2, stinY = h - 102 }) {
  const hrana = d.split('L' + w)[0];
  return `<defs>
<linearGradient id="${id}r" gradientUnits="userSpaceOnUse" x1="0" y1="${h - 110}" x2="0" y2="${h}"><stop offset="0" stop-color="#1d566a"/><stop offset=".42" stop-color="#0d3142"/><stop offset="1" stop-color="#041421"/></linearGradient>
<radialGradient id="${id}ra" gradientUnits="userSpaceOnUse" cx="${stinX}" cy="${stinY}" r="${w * 0.42}"><stop offset="0" stop-color="#d47292" stop-opacity=".22"/><stop offset=".6" stop-color="#9e5a78" stop-opacity=".08"/><stop offset="1" stop-color="#9e5a78" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}rs" gradientUnits="userSpaceOnUse" cx="${stinX}" cy="${stinY + 6}" r="88"><stop offset="0" stop-color="#020c14" stop-opacity=".38"/><stop offset=".65" stop-color="#020c14" stop-opacity=".12"/><stop offset="1" stop-color="#020c14" stop-opacity="0"/></radialGradient>
</defs>
<path d="${d}" fill="url(#${id}r)"/>
${
  podrobne
    ? `<clipPath id="${id}rc"><path d="${d}"/></clipPath>
<g clip-path="url(#${id}rc)">
<rect x="0" y="${h - 140}" width="${w}" height="140" fill="url(#${id}ra)"/>
<ellipse cx="${stinX}" cy="${stinY + 6}" rx="84" ry="15" fill="url(#${id}rs)"/>
</g>
<path d="${hrana}" fill="none" stroke="#9be4f2" stroke-width="2.6" stroke-linecap="round" opacity=".38"/>`
    : `<path d="${hrana}" fill="none" stroke="${SVETLO}" stroke-width="3" opacity=".25"/>`
}`;
}

// vzdálené korály, jen tlumené obrysy v hloubce: keříky [x, y, velikost] a gorgonie [x, y, velikost, 'g']
function dalka(kusy) {
  const r = nahoda(5);
  let kresba = '';
  for (const [x, y, v, druh] of kusy) {
    const n = druh ? 13 : 6;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * (druh ? 1.85 : 1.45) + (r() - 0.5) * 0.22,
        d = v * (druh ? 0.85 + r() * 0.28 : 0.62 + r() * 0.45),
        k = [x + Math.cos(a) * d, y + Math.sin(a) * d],
        c = [x + Math.cos(a) * d * 0.42 + (r() - 0.5) * v * 0.26, y + Math.sin(a) * d * 0.62];
      kresba += `<path d="${cesta(quad([x, y], c, k, 8))}" stroke-width="${f(druh ? v * 0.032 : v * 0.14)}"/>`;
      if (!druh && r() < 0.65) {
        const z = quad([x, y], c, k, 8)[5],
          b = a + (r() < 0.5 ? -0.58 : 0.58);
        kresba += `<path d="${cesta([z, [z[0] + Math.cos(b) * d * 0.34, z[1] + Math.sin(b) * d * 0.34]])}" stroke-width="${f(v * 0.105)}"/>`;
      }
    }
    if (druh)
      for (let j = 1; j < 5; j++)
        kresba += `<path d="M${f(x - v * 0.72 * (j / 5) ** 0.72 * 1.1)} ${f(y - v * 0.62 * (j / 5))}Q${x} ${f(y - v * 1.04 * (j / 5))} ${f(x + v * 0.72 * (j / 5) ** 0.72 * 1.1)} ${f(y - v * 0.62 * (j / 5))}" stroke-width="${f(v * 0.018)}"/>`;
  }
  return `<g fill="none" stroke="#18607c" stroke-linecap="round" opacity=".34">${kresba}</g>`;
}

// jemně svítící medúzy v dálce (jako v noci ve hře)
const meduza = (id, x, y, v, o) =>
  `<g transform="translate(${x} ${y}) scale(${v})" opacity="${o}">
<circle cx="0" cy="-6" r="32" fill="url(#${id}mg)"/>
<path d="M-21 1C-21 -16 -11 -25 0 -25C11 -25 21 -16 21 1C14 -3 6 2 0 -1C-6 2 -14 -3 -21 1Z" fill="#e8d4f8" opacity=".78"/>
<path d="M-13 -3C-11 -13 -5 -19 0 -19C5 -19 11 -13 13 -3" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".45"/>
<path d="M-12 1C-9 13 -15 24 -10 37M-4 2C-1 16 -6 28 -2 43M4 2C7 15 2 28 6 41M12 1C15 13 10 24 14 34" fill="none" stroke="#e4caf8" stroke-width="1.5" stroke-linecap="round" opacity=".52"/>
</g>`;

// bubliny jako na načítací obrazovce
const bubliny = (id, seznam) => `<defs>
<radialGradient id="${id}u"><stop offset=".48" stop-color="#aae2f0" stop-opacity=".1"/><stop offset=".86" stop-color="#c4effa" stop-opacity=".42"/><stop offset="1" stop-color="#dff8ff" stop-opacity=".82"/></radialGradient>
<radialGradient id="${id}l" cx=".34" cy=".28" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset=".35" stop-color="#fff" stop-opacity=".88"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>${seznam
  .map(
    ([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}u)"/><circle cx="${f(x - r * 0.34)}" cy="${f(y - r * 0.42)}" r="${f(r * 0.36)}" fill="url(#${id}l)"/>`,
  )
  .join('')}`;

// ---------- ikona 512 × 512
const ROH = 114; // zaoblení jako ikony aplikací
const SKALA_ZADNI =
  'M0 512L0 426C54 404 106 398 158 410C214 388 296 388 356 410C410 398 464 402 512 420L512 512Z';
const SKALA_IKONA =
  'M0 512L0 448C48 430 102 422 154 426C192 409 226 404 256 406C290 404 328 409 364 424C414 418 468 426 512 440L512 512Z';
const RYBA = 'translate(282 100) rotate(-29) scale(.8)',
  MALA_RYBA = 'translate(286 122) rotate(-28) scale(1.06)';

function ikona({ zaobleni = 0, podrobne = true, zvetseni = podrobne ? 1 : 1.08 }) {
  const id = podrobne ? 'i' : 'f';
  // korál roste ze skály, takže se zmenšuje i zvětšuje kolem místa, kde do ní vchází
  const popredi = (x) =>
    zvetseni == 1 ? x : `<g transform="translate(256 408) scale(${zvetseni}) translate(-256 -408)">${x}</g>`;
  const obsah = `${pozadi({ id, w: 512, h: 512, podrobne, paprsku: podrobne ? 5 : 3 })}
${podrobne ? dalka([[62, 444, 114], [456, 438, 108, 'g']]) : ''}
${podrobne ? skalaZadni(id, 512, SKALA_ZADNI) : ''}
${popredi(koral({ id, podrobne }))}
${skala({ id, w: 512, h: 512, d: SKALA_IKONA, podrobne, stinX: 256, stinY: 406 })}
${popredi(podrobne ? bubliny(id, [[256, 336, 13.5], [239, 282, 9], [264, 240, 5.8]]) : '')}
${popredi(`<g transform="${podrobne ? RYBA : MALA_RYBA}">${bodlok({ id, podrobne })}</g>`)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
${zaobleni ? `<clipPath id="${id}o"><rect width="512" height="512" rx="${zaobleni}"/></clipPath><g clip-path="url(#${id}o)">` : '<g>'}
${obsah}
</g></svg>`;
}

// ---------- náhled pro sdílení a GitHub (1280 × 640)
function nahled() {
  const id = 'n',
    w = 1280,
    h = 640;
  const zadni = `M0 ${h}L0 532C100 508 200 498 290 506C350 470 430 462 500 486C610 492 730 496 840 512C960 498 1090 494 1280 520L1280 ${h}Z`;
  const d = `M0 ${h}L0 560C92 544 176 534 252 538C316 508 370 496 426 496C478 496 526 510 576 536C664 528 746 530 830 544C924 534 1018 536 1108 548C1172 542 1230 544 1280 552L1280 ${h}Z`;

  // drobné hejno v dálce vlevo nahoře
  const r = nahoda(11);
  let hejno = '';
  for (let i = 0; i < 13; i++) {
    const x = 64 + r() * 190,
      y = 92 + r() * 116,
      s = 0.08 + r() * 0.045;
    hejno += `<path transform="translate(${f(x)} ${f(y)}) scale(${f(s)}) rotate(${f(-6 + r() * 10)})" d="M62 3C55 -12 40 -36 8 -44C-18 -48 -38 -30 -48 -8L-78 -30C-72 -10 -72 10 -78 30L-48 8C-38 28 -18 46 8 42C38 38 55 18 62 3Z"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${pozadi({ id, w, h, podrobne: true, paprsku: 9 })}
<defs>
<radialGradient id="${id}mg"><stop offset="0" stop-color="#d7b6ff" stop-opacity=".35"/><stop offset="1" stop-color="#d7b6ff" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}nt" gradientUnits="userSpaceOnUse" x1="0" y1="210" x2="0" y2="495"><stop offset="0" stop-color="#fffaf2"/><stop offset=".65" stop-color="#f2e6d6"/><stop offset="1" stop-color="#d9cbb8"/></linearGradient>
<filter id="${id}nstin" x="-12%" y="-12%" width="124%" height="132%"><feGaussianBlur stdDeviation="10"/></filter>
</defs>
${dalka([[76, 558, 148, 'g'], [1072, 554, 134], [1216, 550, 166, 'g']])}
${meduza(id, 1126, 134, 1.32, 0.56)}${meduza(id, 1204, 214, 0.88, 0.42)}${meduza(id, 1054, 236, 0.58, 0.3)}
<g fill="#84cde0" opacity=".24">${hejno}</g>
${skalaZadni(id, h, zadni)}
<g transform="translate(180 112) scale(0.96)">
${koral({ id, podrobne: true })}
</g>
${skala({ id, w, h, d, podrobne: true, stinX: 426, stinY: 496 })}
<g transform="translate(180 112) scale(0.96)">
${bubliny(id, [[256, 336, 13.5], [239, 282, 9], [264, 240, 5.8]])}
<g transform="${RYBA}">${bodlok({ id, podrobne: true })}</g>
</g>
<g font-family="Arial Rounded MT Bold, ui-rounded, Avenir Next, Helvetica Neue, sans-serif" font-weight="700" font-size="306" letter-spacing="-4">
<text x="584" y="482" fill="#020f18" opacity=".46" filter="url(#${id}nstin)">tes</text>
<text x="578" y="474" fill="url(#${id}nt)">tes</text>
</g>
<text x="640" y="592" text-anchor="middle" font-family="Avenir Next, Helvetica Neue, Arial, sans-serif" font-weight="500" font-size="25" letter-spacing="1.2" fill="#ccebf2" opacity=".82">A patch of coral sea that lives in your browser</text>
</svg>`;
}

// ---------- ICO s PNG uvnitř (umí ho každý prohlížeč)
function ico(pngs) {
  const hlava = Buffer.alloc(6 + 16 * pngs.length);
  hlava.writeUInt16LE(1, 2);
  hlava.writeUInt16LE(pngs.length, 4);
  let posun = hlava.length;
  pngs.forEach(([s, png], i) => {
    const o = 6 + 16 * i;
    hlava[o] = s % 256;
    hlava[o + 1] = s % 256;
    hlava.writeUInt16LE(1, o + 4);
    hlava.writeUInt16LE(32, o + 6);
    hlava.writeUInt32LE(png.length, o + 8);
    hlava.writeUInt32LE(posun, o + 12);
    posun += png.length;
  });
  return Buffer.concat([hlava, ...pngs.map(([, p]) => p)]);
}

const docasne = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-ikony-'));
const png = (svg, sirka, vyska = sirka) => {
  const vstup = path.join(docasne, 'a.svg'),
    vystup = path.join(docasne, 'a.png');
  fs.writeFileSync(vstup, svg);
  execFileSync('resvg', ['-w', sirka, '-h', vyska, vstup, vystup].map(String));
  return fs.readFileSync(vystup);
};

fs.mkdirSync(OUT, { recursive: true });
const zapis = (soubor, obsah) => fs.writeFileSync(OUT + soubor, obsah);
const IKONA = ikona({ zaobleni: ROH }),
  CTVEREC = ikona({}),
  MALA = ikona({ zaobleni: ROH, podrobne: false });

zapis('icon.svg', IKONA);
zapis('favicon.svg', MALA);
zapis('favicon.ico', ico([16, 32, 48].map((s) => [s, png(MALA, s)])));
zapis('apple-touch-icon.png', png(CTVEREC, 180)); // iOS si rohy zaoblí sám a průhlednost by vyplnil černou
zapis('icon-192.png', png(IKONA, 192));
zapis('icon-512.png', png(IKONA, 512));
zapis('icon-maskable-512.png', png(ikona({ zvetseni: 0.78 }), 512)); // Android ořízne až do kruhu, obsah musí být uvnitř
zapis('social.png', png(nahled(), 1280, 640));
fs.rmSync(docasne, { recursive: true });
console.log('ikony v ' + path.relative(process.cwd(), OUT));
