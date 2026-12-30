// Icon of the reef: a branching coral in the shape of U with a yellow tang above it as an accent. Together they make Ú.
// Everything is drawn here in code as SVG; resvg turns it into PNG and the result is stored in icons/, the build only copies it.
//   node scripts/icons.mjs        once after a change of the drawing, needs resvg (brew install resvg)
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const OUT = new URL('../icons/', import.meta.url).pathname;

// ---------- helpers
const f = (n) => +n.toFixed(1);
const filePath = (body, closeLabel = false) =>
  'M' + body.map(([x, y]) => `${f(x)} ${f(y)}`).join('L') + (closeLabel ? 'Z' : '');

const quad = (a, c, b, n) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });

// outline of a branch of varying thickness (r(t) is the radius along the axis from 0 to 1) with rounded ends
function branchOutline(timeline, r) {
  const n = timeline.length,
    L = [],
    R = [];
  const direction = (i) => {
    const a = timeline[Math.max(0, i - 1)],
      b = timeline[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  for (let i = 0; i < n; i++) {
    const [tx, ty] = direction(i),
      w = r(i / (n - 1));
    L.push([timeline[i][0] - ty * w, timeline[i][1] + tx * w]);
    R.push([timeline[i][0] + ty * w, timeline[i][1] - tx * w]);
  }
  const arc = (center, angle, radius) =>
    Array.from({ length: 9 }, (_, j) => {
      const a = angle - (Math.PI * (j + 1)) / 10;
      return [center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius];
    });
  const [t0x, t0y] = direction(0),
    [t1x, t1y] = direction(n - 1);
  return filePath(
    [
      ...L,
      ...arc(timeline[n - 1], Math.atan2(t1x, -t1y), r(1)),
      ...R.reverse(),
      ...arc(timeline[0], Math.atan2(-t0x, t0y), r(0)),
    ],
    true,
  );
}

// fixed randomness so that every render is the same
const randomNumber = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- colours: water and reef as on the loading screen and in the game
const WATER = ['#2083a3', '#0e4c6a', '#062233', '#03111b'];
const LIGHT_COLOR = '#7fcfe2';
const CORAL = ['#ffbe9d', '#f97d76', '#df4b6a', '#8c2249'];
const TIP_COLOR = '#cbb7ff'; // purple tips like the acroporas in the game
const YELLOW = ['#fff5a6', '#ffd62e', '#f5a800', '#cf7d00'];

// ---------- coral: tapering arms of the letter U and organic side branches (512 × 512 space)
const ARC = Array.from({ length: 25 }, (_, i) => {
  const a = Math.PI - (Math.PI * i) / 24;
  return [256 + 88 * Math.cos(a), 308 + 88 * Math.sin(a)];
});
const U_AXIS = [
  ...quad([158, 174], [162, 246], [168, 308], 12),
  ...ARC.slice(1),
  ...quad([344, 308], [349, 240], [354, 160], 12).slice(1),
];
const U_SMALL = [
  ...quad([162, 206], [165, 260], [169, 308], 10),
  ...ARC.slice(1),
  ...quad([343, 308], [347, 256], [351, 198], 10).slice(1),
];

// [axis, radius at the root, radius at the tip]
const BRANCH_BODIES = [
  [quad([168, 294], [126, 282], [105, 224], 12), 23, 15.5],
  [quad([346, 264], [386, 248], [404, 196], 12), 22, 14.5],
  [quad([162, 230], [136, 222], [126, 192], 10), 15, 10.5],
  [quad([116, 256], [94, 254], [83, 236], 8), 12.5, 8.5],
  [quad([352, 206], [374, 198], [382, 174], 8), 12.5, 8.5],
];

function coral({ id, detailed }) {
  const timeline = detailed ? U_AXIS : U_SMALL;
  // the coral is stouter in the bend at the bottom and tapers gently towards the tips of the arms
  const uRadius = detailed
    ? (t) => 25.5 + 8.5 * Math.sin(Math.PI * t) ** 1.4
    : (t) => 36 + 5 * Math.sin(Math.PI * t);
  const branches = detailed ? BRANCH_BODIES : [];
  const shapes = [
    branchOutline(timeline, uRadius),
    ...branches.map(([o, r0, r1]) => branchOutline(o, (t) => r0 + (r1 - r0) * t)),
  ];
  const tips = [
    [timeline[0], detailed ? 25 : 34],
    [timeline.at(-1), detailed ? 25 : 34],
    ...branches.map(([o, , r1]) => [o.at(-1), r1]),
  ];

  let drawingPolyps = '';
  if (detailed) {
    const r = randomNumber(19);
    const insert = [
      [timeline, uRadius],
      ...branches.map(([o, r0, r1]) => [o, (t) => r0 + (r1 - r0) * t]),
    ];
    for (const [o, rp] of insert)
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
          drawingPolyps += `<circle cx="${f(x0 + (x1 - x0) * t + nx * s)}" cy="${f(y0 + (y1 - y0) * t + ny * s)}" r="${f(1.3 + r() * 1.4)}"/>`;
        }
      }
  }

  const paths = (fill, extra = '') => shapes.map((d) => `<path d="${d}" fill="${fill}"${extra}/>`).join('');
  return `<defs>
<linearGradient id="${id}k" gradientUnits="userSpaceOnUse" x1="160" y1="150" x2="340" y2="420">
<stop offset="0" stop-color="${CORAL[0]}"/><stop offset=".28" stop-color="${CORAL[1]}"/><stop offset=".68" stop-color="${CORAL[2]}"/><stop offset="1" stop-color="${CORAL[3]}"/>
</linearGradient>
<radialGradient id="${id}s" cx=".42" cy=".38" r=".62">
<stop offset="0" stop-color="#f1e9ff" stop-opacity=".95"/><stop offset=".38" stop-color="${TIP_COLOR}" stop-opacity=".85"/><stop offset="1" stop-color="${TIP_COLOR}" stop-opacity="0"/>
</radialGradient>
<clipPath id="${id}m">${paths('#fff')}</clipPath>
<filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${detailed ? 8 : 6}"/></filter>
<filter id="${id}b2" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<g>
${paths(`url(#${id}k)`)}
<g clip-path="url(#${id}m)">
${
  detailed
    ? `<g filter="url(#${id}b)" opacity=".52" transform="translate(15 11)">${paths('#4c0c2a')}</g>
<g filter="url(#${id}b)" opacity=".5" transform="translate(-14 -10)">${paths('#ffe3cf')}</g>
<path d="${filePath(timeline)}" fill="none" stroke="#ffeadb" stroke-width="14" stroke-linecap="round" filter="url(#${id}b2)" opacity=".38" transform="translate(-9 -7)"/>
<path d="${filePath(ARC)}" fill="none" stroke="#68d2e8" stroke-width="12" stroke-linecap="round" filter="url(#${id}b2)" opacity=".28" transform="translate(0 28)"/>`
    : `<g filter="url(#${id}b)" opacity=".4" transform="translate(12 9)">${paths('#590f32')}</g>
<path d="${filePath(timeline)}" fill="none" stroke="#ffe5d2" stroke-width="16" stroke-linecap="round" filter="url(#${id}b)" opacity=".48" transform="translate(-9 -6)"/>`
}
${tips
  .map(
    ([[x, y], radius]) =>
      `<circle cx="${f(x)}" cy="${f(y)}" r="${f(radius * (detailed ? 1.55 : 1.05))}" fill="url(#${id}s)" opacity="${detailed ? 1 : 0.72}"/>`,
  )
  .join('')}
${detailed ? `<g fill="#ffe0ce" opacity=".24">${drawingPolyps}</g>` : ''}
</g>
</g>`;
}

// ---------- yellow tang: a tall body with a long snout, a white spine at the tail (centred at the origin, facing right)
function tang({ id, detailed }) {
  // one smooth outline of body and fins like on a real yellow tang
  const outline =
    'M66 5C61 -3 54 -14 44 -26C30 -44 4 -54 -18 -50C-32 -46 -40 -26 -46 -7L-52 -4L-52 6L-46 9C-40 28 -30 46 -16 50C6 54 32 42 46 28C56 18 62 11 66 5Z';
  const bodyShape =
    'M64 5C56 -7 44 -22 24 -32C4 -40 -22 -36 -38 -16C-44 -9 -48 -3 -49 2C-48 8 -44 15 -38 22C-22 38 4 40 24 32C44 24 56 14 64 5Z';
  const tail = 'M-47 -5C-58 -10 -68 -19 -78 -27C-72 -10 -72 10 -78 27C-68 19 -58 10 -47 5Z';
  return `<defs>
<linearGradient id="${id}zf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe873"/><stop offset=".5" stop-color="${YELLOW[2]}"/><stop offset="1" stop-color="${YELLOW[3]}"/></linearGradient>
<linearGradient id="${id}zb" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="${YELLOW[0]}"/><stop offset=".35" stop-color="${YELLOW[1]}"/><stop offset=".85" stop-color="${YELLOW[2]}"/><stop offset="1" stop-color="${YELLOW[3]}"/></linearGradient>
<radialGradient id="${id}zg"><stop offset="0" stop-color="#ffdf59" stop-opacity=".28"/><stop offset="1" stop-color="#ffdf59" stop-opacity="0"/></radialGradient>
</defs>
${detailed ? `<ellipse cx="0" cy="0" rx="88" ry="68" fill="url(#${id}zg)"/>` : ''}
<path d="${tail}" fill="url(#${id}zf)"/>
<path d="${outline}" fill="url(#${id}zf)"/>
<path d="${bodyShape}" fill="url(#${id}zb)"/>
${
  detailed
    ? `<path d="M40 -25C26 -41 2 -50 -17 -46" fill="none" stroke="#fff9cc" stroke-width="2.6" stroke-linecap="round" opacity=".82"/>
<path d="M40 29C26 42 2 49 -15 46" fill="none" stroke="#fff3a8" stroke-width="2.2" stroke-linecap="round" opacity=".62"/>
<path d="M22 -24C8 -28 -10 -24 -22 -14M18 -8C4 -10 -12 -6 -22 2" fill="none" stroke="#fffad6" stroke-width="3.2" stroke-linecap="round" opacity=".32"/>
<path d="M10 3C2 9 -4 17 -1 24C6 22 14 14 17 7Z" fill="#fff39e" opacity=".48"/>
<path d="M26 -14C20 -4 20 8 24 17" fill="none" stroke="${YELLOW[3]}" stroke-width="2.2" stroke-linecap="round" opacity=".42"/>
<path d="M-44 2L-31 0" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round"/>
<circle cx="38" cy="-10" r="9.2" fill="#e69a00" opacity=".65"/>`
    : ''
}
<circle cx="38" cy="-10" r="${detailed ? 6.6 : 8.5}" fill="#1a1204"/>
<circle cx="40.3" cy="-12.3" r="${detailed ? 2.3 : 3}" fill="#fff"/>`;
}

// ---------- surroundings
function backdrop({ id, w, h, detailed, rayCount }) {
  const r = randomNumber(3);
  let sunRays = '';
  for (let i = 0; i < rayCount; i++) {
    const x = ((i + 0.25 + r() * 0.45) / rayCount) * w * 1.08 - w * 0.14,
      width = w * (0.045 + r() * 0.055),
      slope = h * 0.44;
    sunRays += `<path d="M${f(x)} -20L${f(x + width)} -20L${f(x + width + slope * 0.58 + width * 1.15)} ${h + 20}L${f(x + slope * 0.58)} ${h + 20}Z" opacity="${f(0.42 + r() * 0.48)}"/>`;
  }
  let plankton = '';
  if (detailed)
    for (let i = 0; i < Math.round((w * h) / 11000); i++) {
      const y = r() * h * 0.78;
      plankton += `<circle cx="${f(r() * w)}" cy="${f(y)}" r="${f(0.8 + r() * 1.5)}" opacity="${f((0.18 + r() * 0.42) * (1 - (y / h) * 0.55))}"/>`;
    }
  return `<defs>
<linearGradient id="${id}v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${WATER[0]}"/><stop offset=".36" stop-color="${WATER[1]}"/><stop offset=".74" stop-color="${WATER[2]}"/><stop offset="1" stop-color="${WATER[3]}"/></linearGradient>
<radialGradient id="${id}h" gradientUnits="userSpaceOnUse" cx="${w * 0.34}" cy="${-h * 0.06}" r="${Math.max(w, h) * 0.78}"><stop offset="0" stop-color="${LIGHT_COLOR}" stop-opacity=".62"/><stop offset=".42" stop-color="${LIGHT_COLOR}" stop-opacity=".2"/><stop offset="1" stop-color="${LIGHT_COLOR}" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcf5fa" stop-opacity=".34"/><stop offset=".68" stop-color="#c4ebf5" stop-opacity="0"/></linearGradient>
${detailed ? `<filter id="${id}pf" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${w > 600 ? 11 : 7}"/></filter>` : ''}
</defs>
<rect width="${w}" height="${h}" fill="url(#${id}v)"/>
<rect width="${w}" height="${h}" fill="url(#${id}h)"/>
<g fill="url(#${id}p)"${detailed ? ` filter="url(#${id}pf)"` : ''}>${sunRays}</g>
${detailed ? `<g fill="#d9f4fa">${plankton}</g>` : ''}`;
}

// the back rock ridge, drawn behind the coral
const rockBack = (id, h, d) => `<defs>
<linearGradient id="${id}rb" gradientUnits="userSpaceOnUse" x1="0" y1="${h - 130}" x2="0" y2="${h}"><stop offset="0" stop-color="#134559"/><stop offset="1" stop-color="#041522"/></linearGradient>
</defs>
<path d="${d}" fill="url(#${id}rb)" opacity=".75"/>`;

// the front rock the coral grows from: a soft pink tint of algae, a shadow under the coral and a light edge from the surface
function rock({ id, w, h, d, detailed, shadowX = w / 2, shadowY = h - 102 }) {
  const edge = d.split('L' + w)[0];
  return `<defs>
<linearGradient id="${id}r" gradientUnits="userSpaceOnUse" x1="0" y1="${h - 110}" x2="0" y2="${h}"><stop offset="0" stop-color="#1d566a"/><stop offset=".42" stop-color="#0d3142"/><stop offset="1" stop-color="#041421"/></linearGradient>
<radialGradient id="${id}ra" gradientUnits="userSpaceOnUse" cx="${shadowX}" cy="${shadowY}" r="${w * 0.42}"><stop offset="0" stop-color="#d47292" stop-opacity=".22"/><stop offset=".6" stop-color="#9e5a78" stop-opacity=".08"/><stop offset="1" stop-color="#9e5a78" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}rs" gradientUnits="userSpaceOnUse" cx="${shadowX}" cy="${shadowY + 6}" r="88"><stop offset="0" stop-color="#020c14" stop-opacity=".38"/><stop offset=".65" stop-color="#020c14" stop-opacity=".12"/><stop offset="1" stop-color="#020c14" stop-opacity="0"/></radialGradient>
</defs>
<path d="${d}" fill="url(#${id}r)"/>
${
  detailed
    ? `<clipPath id="${id}rc"><path d="${d}"/></clipPath>
<g clip-path="url(#${id}rc)">
<rect x="0" y="${h - 140}" width="${w}" height="140" fill="url(#${id}ra)"/>
<ellipse cx="${shadowX}" cy="${shadowY + 6}" rx="84" ry="15" fill="url(#${id}rs)"/>
</g>
<path d="${edge}" fill="none" stroke="#9be4f2" stroke-width="2.6" stroke-linecap="round" opacity=".38"/>`
    : `<path d="${edge}" fill="none" stroke="${LIGHT_COLOR}" stroke-width="3" opacity=".25"/>`
}`;
}

// distant corals, only muted outlines in the deep: bushes [x, y, size] and gorgonians [x, y, size, 'g']
function farWall(chunks) {
  const r = randomNumber(5);
  let drawing = '';
  for (const [x, y, v, species] of chunks) {
    const n = species ? 13 : 6;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * (species ? 1.85 : 1.45) + (r() - 0.5) * 0.22,
        d = v * (species ? 0.85 + r() * 0.28 : 0.62 + r() * 0.45),
        k = [x + Math.cos(a) * d, y + Math.sin(a) * d],
        c = [x + Math.cos(a) * d * 0.42 + (r() - 0.5) * v * 0.26, y + Math.sin(a) * d * 0.62];
      drawing += `<path d="${filePath(quad([x, y], c, k, 8))}" stroke-width="${f(species ? v * 0.032 : v * 0.14)}"/>`;
      if (!species && r() < 0.65) {
        const z = quad([x, y], c, k, 8)[5],
          b = a + (r() < 0.5 ? -0.58 : 0.58);
        drawing += `<path d="${filePath([z, [z[0] + Math.cos(b) * d * 0.34, z[1] + Math.sin(b) * d * 0.34]])}" stroke-width="${f(v * 0.105)}"/>`;
      }
    }
    if (species)
      for (let j = 1; j < 5; j++)
        drawing += `<path d="M${f(x - v * 0.72 * (j / 5) ** 0.72 * 1.1)} ${f(y - v * 0.62 * (j / 5))}Q${x} ${f(y - v * 1.04 * (j / 5))} ${f(x + v * 0.72 * (j / 5) ** 0.72 * 1.1)} ${f(y - v * 0.62 * (j / 5))}" stroke-width="${f(v * 0.018)}"/>`;
  }
  return `<g fill="none" stroke="#18607c" stroke-linecap="round" opacity=".34">${drawing}</g>`;
}

// softly glowing jellyfish in the distance (like at night in the game)
const jellyfish = (id, x, y, v, o) =>
  `<g transform="translate(${x} ${y}) scale(${v})" opacity="${o}">
<circle cx="0" cy="-6" r="32" fill="url(#${id}mg)"/>
<path d="M-21 1C-21 -16 -11 -25 0 -25C11 -25 21 -16 21 1C14 -3 6 2 0 -1C-6 2 -14 -3 -21 1Z" fill="#e8d4f8" opacity=".78"/>
<path d="M-13 -3C-11 -13 -5 -19 0 -19C5 -19 11 -13 13 -3" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity=".45"/>
<path d="M-12 1C-9 13 -15 24 -10 37M-4 2C-1 16 -6 28 -2 43M4 2C7 15 2 28 6 41M12 1C15 13 10 24 14 34" fill="none" stroke="#e4caf8" stroke-width="1.5" stroke-linecap="round" opacity=".52"/>
</g>`;

// bubbles like on the loading screen
const bubbles = (id, list) => `<defs>
<radialGradient id="${id}u"><stop offset=".48" stop-color="#aae2f0" stop-opacity=".1"/><stop offset=".86" stop-color="#c4effa" stop-opacity=".42"/><stop offset="1" stop-color="#dff8ff" stop-opacity=".82"/></radialGradient>
<radialGradient id="${id}l" cx=".34" cy=".28" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset=".35" stop-color="#fff" stop-opacity=".88"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
</defs>${list
  .map(
    ([x, y, r]) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}u)"/><circle cx="${f(x - r * 0.34)}" cy="${f(y - r * 0.42)}" r="${f(r * 0.36)}" fill="url(#${id}l)"/>`,
  )
  .join('')}`;

// ---------- icon 512 × 512
const CORNER = 114; // corners rounded like app icons
const ROCK_BACK =
  'M0 512L0 426C54 404 106 398 158 410C214 388 296 388 356 410C410 398 464 402 512 420L512 512Z';
const ROCK_ICON =
  'M0 512L0 448C48 430 102 422 154 426C192 409 226 404 256 406C290 404 328 409 364 424C414 418 468 426 512 440L512 512Z';
const FISH_POSE = 'translate(282 100) rotate(-29) scale(.8)',
  SMALL_FISH = 'translate(286 122) rotate(-28) scale(1.06)';

function icon({ rounding = 0, detailed = true, magnification = detailed ? 1 : 1.08 }) {
  const id = detailed ? 'i' : 'f';
  // the coral grows from the rock, so it scales around the place where it enters it
  const foreground = (x) =>
    magnification == 1 ? x : `<g transform="translate(256 408) scale(${magnification}) translate(-256 -408)">${x}</g>`;
  const content = `${backdrop({ id, w: 512, h: 512, detailed, rayCount: detailed ? 5 : 3 })}
${detailed ? farWall([[62, 444, 114], [456, 438, 108, 'g']]) : ''}
${detailed ? rockBack(id, 512, ROCK_BACK) : ''}
${foreground(coral({ id, detailed }))}
${rock({ id, w: 512, h: 512, d: ROCK_ICON, detailed, shadowX: 256, shadowY: 406 })}
${foreground(detailed ? bubbles(id, [[256, 336, 13.5], [239, 282, 9], [264, 240, 5.8]]) : '')}
${foreground(`<g transform="${detailed ? FISH_POSE : SMALL_FISH}">${tang({ id, detailed })}</g>`)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
${rounding ? `<clipPath id="${id}o"><rect width="512" height="512" rx="${rounding}"/></clipPath><g clip-path="url(#${id}o)">` : '<g>'}
${content}
</g></svg>`;
}

// ---------- preview for sharing and GitHub (1280 × 640)
function preview() {
  const id = 'n',
    w = 1280,
    h = 640;
  const backMost = `M0 ${h}L0 532C100 508 200 498 290 506C350 470 430 462 500 486C610 492 730 496 840 512C960 498 1090 494 1280 520L1280 ${h}Z`;
  const d = `M0 ${h}L0 560C92 544 176 534 252 538C316 508 370 496 426 496C478 496 526 510 576 536C664 528 746 530 830 544C924 534 1018 536 1108 548C1172 542 1230 544 1280 552L1280 ${h}Z`;

  // a tiny school in the distance at the top left
  const r = randomNumber(11);
  let school = '';
  for (let i = 0; i < 13; i++) {
    const x = 64 + r() * 190,
      y = 92 + r() * 116,
      s = 0.08 + r() * 0.045;
    school += `<path transform="translate(${f(x)} ${f(y)}) scale(${f(s)}) rotate(${f(-6 + r() * 10)})" d="M62 3C55 -12 40 -36 8 -44C-18 -48 -38 -30 -48 -8L-78 -30C-72 -10 -72 10 -78 30L-48 8C-38 28 -18 46 8 42C38 38 55 18 62 3Z"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
${backdrop({ id, w, h, detailed: true, rayCount: 9 })}
<defs>
<radialGradient id="${id}mg"><stop offset="0" stop-color="#d7b6ff" stop-opacity=".35"/><stop offset="1" stop-color="#d7b6ff" stop-opacity="0"/></radialGradient>
<linearGradient id="${id}nt" gradientUnits="userSpaceOnUse" x1="0" y1="210" x2="0" y2="495"><stop offset="0" stop-color="#fffaf2"/><stop offset=".65" stop-color="#f2e6d6"/><stop offset="1" stop-color="#d9cbb8"/></linearGradient>
<filter id="${id}noShadow" x="-12%" y="-12%" width="124%" height="132%"><feGaussianBlur stdDeviation="10"/></filter>
</defs>
${farWall([[76, 558, 148, 'g'], [1072, 554, 134], [1216, 550, 166, 'g']])}
${jellyfish(id, 1126, 134, 1.32, 0.56)}${jellyfish(id, 1204, 214, 0.88, 0.42)}${jellyfish(id, 1054, 236, 0.58, 0.3)}
<g fill="#84cde0" opacity=".24">${school}</g>
${rockBack(id, h, backMost)}
<g transform="translate(180 112) scale(0.96)">
${coral({ id, detailed: true })}
</g>
${rock({ id, w, h, d, detailed: true, shadowX: 426, shadowY: 496 })}
<g transform="translate(180 112) scale(0.96)">
${bubbles(id, [[256, 336, 13.5], [239, 282, 9], [264, 240, 5.8]])}
<g transform="${FISH_POSE}">${tang({ id, detailed: true })}</g>
</g>
<g font-family="Arial Rounded MT Bold, ui-rounded, Avenir Next, Helvetica Neue, sans-serif" font-weight="700" font-size="306" letter-spacing="-4">
<text x="584" y="482" fill="#020f18" opacity=".46" filter="url(#${id}noShadow)">tes</text>
<text x="578" y="474" fill="url(#${id}nt)">tes</text>
</g>
<text x="640" y="592" text-anchor="middle" font-family="Avenir Next, Helvetica Neue, Arial, sans-serif" font-weight="500" font-size="25" letter-spacing="1.2" fill="#ccebf2" opacity=".82">A patch of coral sea that lives in your browser</text>
</svg>`;
}

// ---------- ICO with a PNG inside (every browser can read it)
function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let shift = head.length;
  pngs.forEach(([s, png], i) => {
    const o = 6 + 16 * i;
    head[o] = s % 256;
    head[o + 1] = s % 256;
    head.writeUInt16LE(1, o + 4);
    head.writeUInt16LE(32, o + 6);
    head.writeUInt32LE(png.length, o + 8);
    head.writeUInt32LE(shift, o + 12);
    shift += png.length;
  });
  return Buffer.concat([head, ...pngs.map(([, p]) => p)]);
}

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'utes-icons-'));
const png = (svg, width, heightOf = width) => {
  const input = path.join(temporary, 'a.svg'),
    output = path.join(temporary, 'a.png');
  fs.writeFileSync(input, svg);
  execFileSync('resvg', ['-w', width, '-h', heightOf, input, output].map(String));
  return fs.readFileSync(output);
};

fs.mkdirSync(OUT, { recursive: true });
const write = (file, content) => fs.writeFileSync(OUT + file, content);
const ICON = icon({ rounding: CORNER }),
  SQUARE = icon({}),
  SMALL = icon({ rounding: CORNER, detailed: false });

write('icon.svg', ICON);
write('favicon.svg', SMALL);
write('favicon.ico', ico([16, 32, 48].map((s) => [s, png(SMALL, s)])));
write('apple-touch-icon.png', png(SQUARE, 180)); // iOS rounds the corners itself and would fill transparency with black
write('icon-192.png', png(ICON, 192));
write('icon-512.png', png(ICON, 512));
write('icon-maskable-512.png', png(icon({ magnification: 0.78 }), 512)); // Android may crop up to a circle, the content has to stay inside
write('social.png', png(preview(), 1280, 640));
fs.rmSync(temporary, { recursive: true });
console.log('icons in ' + path.relative(process.cwd(), OUT));
