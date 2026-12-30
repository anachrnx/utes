// ---------- atlas: a small encyclopedia of everything alive on the reef. The drawings of fish are put together from the same outlines as their bodies (DR in fish.js)
// pattern: the drawing on the body in the same coordinates as the skin in the shader, head on the left; the fish in the picture is turned right like the other drawings
const FISH_DRAWING = {
  yellowTang: { t: '#ffd21c', p: '#f3b400', v: '<path d="M836 434h34" stroke="#fff" stroke-width="9"/>' },
  blueTang: {
    t: '#2a63e8',
    p: '#1b46b8',
    oc: '#ffc81a',
    v: '<path d="M362 386C450 296 700 270 826 398V452H640C600 470 420 470 412 396z" fill="#0b1026"/><ellipse cx="528" cy="404" rx="92" ry="31" fill="#2a63e8"/><path d="M826 390l40 40-40 40z" fill="#ffc81a"/>',
  },
  clownfish: {
    t: '#ff7a1a',
    p: '#f0640c',
    rim: '#1a1210',
    v: '<g fill="none" stroke="#1a1210" stroke-width="50"><path d="M436 290q34 138 0 276M592 290q-60 138 0 276M778 290v276"/></g><g fill="none" stroke="#fff" stroke-width="36"><path d="M436 290q34 138 0 276M592 290q-60 138 0 276M778 290v276"/></g>',
  },
  butterflyfish: {
    t: '#f4f3e6',
    p: '#f2b04e',
    v: '<g stroke="#f08a1c" stroke-width="42"><path d="M404 280 378 580M494 270 478 600M606 260 578 600M716 260 700 600" /></g><path d="M776 380v100" stroke="#17120e" stroke-width="13"/>',
    n: '<circle cx="712" cy="300" r="24" fill="#a9d3f2"/><circle cx="712" cy="300" r="16" fill="#17120e"/>',
  },
  coralButterfly: {
    t: '#1c3f9e',
    p: '#ffc21f',
    ri: '#1d3c94',
    v: '<path d="M480 292l360-58M480 327l360-58M480 362l360-58M480 397l360-58M480 432l360-58M480 467l360-58M480 502l360-58M480 537l360-58M480 572l360-58M480 607l360-58M480 642l360-58" stroke="#ffc21f" stroke-width="15"/><path d="M260 180H470Q490 400 466 620H260z" fill="#a9c9b0"/><path d="M458 180h46q26 200-10 310l-44-4q32-140 8-306z" fill="#0c1230" stroke="#4aa3e6" stroke-width="8"/><path d="M394 250 358 470" stroke="#4aa3e6" stroke-width="54"/><path d="M394 250 360 460" stroke="#0c1230" stroke-width="42"/><path d="M270 400h50v90h-50z" fill="#eef2ee"/>',
  },
  powderTang: {
    t: '#4d95ee',
    p: '#ffc81a',
    ri: '#e6eff5',
    oc: '#e6eff5',
    v: '<path d="M480 240q-90 180 10 330H270V240z" fill="#f1f5f5"/><path d="M270 180H400Q470 330 432 480L280 452z" fill="#0c1020"/><ellipse cx="782" cy="430" rx="26" ry="13" fill="#ffc81a"/>',
  },
  parrotfish: {
    t: '#2ba7a3',
    p: '#e8706c',
    oc: '#2ba7a3',
    v: '<path d="M300 420q80-30 140-10 30 60 0 110-90 0-140-50z" fill="#f0b04a"/><path d="M310 378q80-10 130 6M310 412q80-14 130 6" stroke="#1c7f96" stroke-width="10" fill="none"/><path d="M480 380q14 18 0 36t0 36 0 36M530 362q14 20 0 40t0 40 0 40 0 36M580 352q14 20 0 40t0 40 0 40 0 40M630 350q14 20 0 40t0 40 0 40 0 36M680 366q14 18 0 36t0 36 0 36M730 380q14 16 0 32t0 32 0 32" stroke="#e8908a" stroke-width="9" fill="none"/>',
  },
  chromis: { t: '#7fd6c4', p: '#5bb9b0', v: '<path d="M280 330H840V400H280z" fill="#3f9fa6" opacity=".55"/>' },
  flashlight: {
    t: '#3d4b60',
    p: '#2c3749',
    v: '<path d="M400 390H820" stroke="#6f8596" stroke-width="7"/><ellipse cx="364" cy="446" rx="30" ry="14" fill="#c9f7ff"/>',
  },
  anthias: {
    t: '#f5781c',
    p: '#f06418',
    ri: '#f9a33e',
    oc: '#f06418',
    v: '<path d="M300 456Q520 566 880 446L880 540H300z" fill="#ffba5c" opacity=".42"/><path d="M420 338Q620 330 850 396" stroke="#dd4c12" stroke-width="34" fill="none" opacity=".35"/><path d="M368 422Q410 448 466 460" stroke="#8a2a9e" stroke-width="18" stroke-linecap="round" fill="none" opacity=".8"/>',
  },
  lionfish: {
    t: '#f2e4d2',
    p: '#eed8c0',
    ri: '#eccfb4',
    oc: '#eed8c0',
    n: '<g fill="none" stroke="#8e2a1a" stroke-linecap="round" opacity=".85"><g stroke-width="11"><path d="M430 340 404 176M505 316 474 134M575 312 560 130M655 326 650 158M720 350 722 214M770 358 764 262M815 370 820 252M855 382 876 288M878 388 890 346"/></g><g stroke-width="16" opacity=".8"><path d="M930 404 1050 350M940 432 1080 432M930 462 1050 512M690 545 700 605M760 520 775 620M825 500 840 590"/></g></g>',
    v: '<g fill="none" stroke="#8c2b1b" stroke-width="36"><path d="M424 280V580M538 280V580M650 280V580M756 280V580M862 280V580"/></g><g fill="none" stroke="#8c2b1b" stroke-width="15"><path d="M482 280V580M594 280V580M702 280V580M810 280V580"/></g><g fill="none" stroke="#8c2b1b" stroke-width="12" opacity=".8"><path d="M300 372Q350 380 402 402M300 410Q350 422 400 446M304 452Q350 466 396 490"/></g>',
  },
  grouper: {
    t: '#e2541f',
    p: '#d44518',
    ri: '#cc3e16',
    oc: '#d44518',
    n: '<g fill="#4db2ff"><circle cx="480" cy="296" r="10"/><circle cx="560" cy="280" r="10"/><circle cx="645" cy="286" r="10"/><circle cx="730" cy="304" r="10"/><circle cx="805" cy="296" r="9"/><circle cx="850" cy="318" r="8"/><circle cx="700" cy="565" r="10"/><circle cx="770" cy="580" r="10"/><circle cx="830" cy="558" r="9"/><circle cx="852" cy="520" r="8"/><circle cx="985" cy="368" r="10"/><circle cx="1015" cy="428" r="11"/><circle cx="985" cy="488" r="10"/></g>',
    v: '<path d="M330 410Q430 380 520 530L330 505z" fill="#f07432" opacity=".35"/><g fill="#4db2ff"><circle cx="332" cy="452" r="10"/><circle cx="375" cy="487" r="11"/><circle cx="402" cy="366" r="10"/><circle cx="425" cy="440" r="12"/><circle cx="466" cy="390" r="11"/><circle cx="486" cy="482" r="11"/><circle cx="512" cy="432" r="12"/><circle cx="534" cy="370" r="10"/><circle cx="576" cy="408" r="12"/><circle cx="586" cy="482" r="11"/><circle cx="622" cy="356" r="10"/><circle cx="613" cy="455" r="11"/><circle cx="664" cy="420" r="12"/><circle cx="652" cy="488" r="10"/><circle cx="706" cy="380" r="10"/><circle cx="729" cy="462" r="12"/><circle cx="780" cy="420" r="11"/><circle cx="802" cy="382" r="9"/><circle cx="850" cy="414" r="10"/><circle cx="858" cy="452" r="9"/></g>',
  },
};
let drawingN = 0; // every drawing has its own clip, even if the same fish is in the menu twice
const drawingFish = (n) => {
  const D = DR[n],
    K = FISH_DRAWING[n],
    b = (x, y) => x.toFixed(0) + ' ' + y.toFixed(0),
    x0 = D.UPPER[0][0],
    x1 = D.UPPER.at(-1)[0],
    X = Array.from({ length: 25 }, (_, i) => x0 + ((x1 - x0) * i) / 24),
    body =
      'M' + [...X.map((x) => b(x, hunger(D.UPPER, x))), ...X.reverse().map((x) => b(x, hunger(D.LOWER, x)))].join('L'),
    finGlsl = (P, c) =>
      `<path d="M${[...P.map((q) => b(q[3], q[4])), ...[...P].reverse().map((q) => b(q[1], q[2]))].join('L')}z" fill="${c}"${K.rim ? ` stroke="${K.rim}" stroke-width="12"` : ''}/>`,
    [ox, oy, or] = D.eye,
    id = 'short' + drawingN++;
  return `<svg viewBox="0 0 64 40"><g transform="matrix(-.0745 0 0 .0745 77 -10.500)" stroke-linejoin="round"><clipPath id="${id}"><path d="${body}z"/></clipPath>${finGlsl(D.DORSAL, K.p)}${finGlsl(D.ANAL, K.ri || K.p)}${finGlsl(D.TAIL, K.oc || K.p)}${K.n || ''}<path d="${body}z" fill="${K.t}"/><g clip-path="url(#${id})">${K.v}</g><circle cx="${ox}" cy="${oy}" r="${or * 1.15}" fill="#f6e3a8"/><circle cx="${ox}" cy="${oy}" r="${or * 0.75}" fill="#10141c"/></g></svg>`;
};
// creatures that are not in DRAWINGS: 32×32 field
const ATLAS_DRAWINGS = {
  jellyfish:
    '<path d="M9 17c-2 5 2 6 0 12M13 18c-1 5 1 6 0 11M19 18c1 5-1 6 0 11M23 17c2 5-2 6 0 12" fill="none" stroke="#c8e6f2" stroke-width="1.300" stroke-linecap="round" opacity=".8"/><path d="M4 17C4 9 9 4 16 4s12 5 12 13c-2 2-4-1-6 0s-4 1-6 0-4 1-6 0-4 2-6 0z" fill="#d6eef7" opacity=".8"/><g fill="none" stroke="#c793cf" stroke-width="1.600"><circle cx="12.500" cy="11" r="2.200"/><circle cx="19.500" cy="11" r="2.200"/><circle cx="16" cy="8" r="2"/></g>',
  urchin:
    '<path d="M16 18 3 9M16 18 7 4M16 18 13 2M16 18 20 2M16 18 26 5M16 18 30 11M16 18 31 18M16 18 1 17M16 18 4 25M16 18 28 25M16 18 10 7M16 18 23 6M16 18 1 13M16 18 30 14" stroke="#8d7cb0" stroke-width="1.200" stroke-linecap="round"/><path d="M8 22a8 7 0 0 1 16 0c0 4-3 6-8 6s-8-2-8-6z" fill="#5a4a78"/><circle cx="16" cy="16.500" r="1.700" fill="#f08a2c"/><path d="M12 19v5M20 19v5" stroke="#4aa3e6" stroke-width="1.200" stroke-linecap="round"/>',
  worm: '<path d="M15 30V24h2v6z" fill="#cdbf9a"/><path d="M8 3 2.500 12h2L1.500 18h3L2 24h12l-2.500-6h3l-3-6h2z" transform="translate(1 1)" fill="#3f8ef0"/><path d="M24 3l-5.500 9h2l-3 6h3L18 24h12l-2.500-6h3l-3-6h2z" transform="translate(0 1)" fill="#f2b32a"/>',
  shrimp:
    '<path d="M25 12C28 6 30 4 31 2M25 12c2-5 1-8 1-10" stroke="#f3efe8" stroke-width=".9" fill="none"/><path d="M12 20l-2 7M16 21l-1 7M20 20l1 7M23 18l3 6" stroke="#f0b08a" stroke-width="1.300" stroke-linecap="round"/><path d="M2 24c1-7 7-13 15-14 6-1 10 1 11 4-2 4-6 6-11 6-6 0-9 1-12 5z" fill="#f2b98a"/><path d="M3 21c3-6 8-10 14-11 6-1 9 1 11 3-3 0-6 0-10 1C11 15 7 18 3 21z" fill="#d8342a"/><path d="M7 17c5-4 10-6 18-5" stroke="#fff" stroke-width="1.500" fill="none"/><circle cx="25" cy="13.500" r="1" fill="#1a1210"/>',
  snail:
    '<path d="M3 26c3-3 22-3 27 0 0 2-3 3-6 3H6c-2 0-3-1-3-3z" fill="#7d7348"/><path d="M27 25l3-5M25 25l1-5" stroke="#7d7348" stroke-width="1.500" stroke-linecap="round"/><path d="M15 4 26 26H4z" fill="#d9c4a4" stroke="#d9c4a4" stroke-width="2" stroke-linejoin="round"/><path d="M12.500 9.500l5.500 1M10 15l11 1.500M7 21l17 1.500" stroke="#8c2f28" stroke-width="2.600" stroke-linecap="round" stroke-dasharray="2.500 3"/>',
  crinoid:
    '<g fill="none" stroke="#e8b530" stroke-width="2.200" stroke-linecap="round"><path d="M16 25C7 24 2 17 5 10c1-2 4-2 4 0M16 25C10 20 8 10 12 4c1-2 3-1 3 1M16 25c6-5 8-15 4-21-1-2-3-1-3 1M16 25c9-1 14-8 11-15-1-2-4-2-4 0"/></g><g fill="none" stroke="#b8501f" stroke-width="1" stroke-linecap="round" stroke-dasharray=".5 2"><path d="M16 25C7 24 2 17 5 10M16 25C10 20 8 10 12 4M16 25c6-5 8-15 4-21M16 25c9-1 14-8 11-15"/></g><path d="M16 25l-4 5M16 25v5M16 25l4 5" stroke="#b8501f" stroke-width="1.500" stroke-linecap="round"/>',
  plankton:
    '<g fill="#ffd9a0"><path d="M8 5c3 0 4 2 4 5s-2 5-4 6c-2-1-4-3-4-6s1-5 4-5zM22 14c3 0 4 2 4 5s-2 5-4 6c-2-1-4-3-4-6s1-5 4-5z"/></g><path d="M8 6 1 9M8 6l7 3M8 16v5M8 21l-2 3M8 21l2 3M22 15l-7 3M22 15l7 3M22 25v3M22 28l-2 2M22 28l2 2" stroke="#ffd9a0" stroke-width="1" stroke-linecap="round" fill="none"/><circle cx="8" cy="7.500" r="1" fill="#c4302a"/><circle cx="22" cy="16.500" r="1" fill="#c4302a"/><g fill="#8fe0d2"><circle cx="24" cy="5" r="1.500"/><circle cx="19" cy="9" r="1"/><circle cx="11" cy="28" r="1.300"/></g>',
  anemone:
    '<path d="M9 30l2-10h10l2 10z" fill="#8f5f3a"/><g fill="none" stroke="#c99a68" stroke-width="2.800" stroke-linecap="round"><path d="M16 21V8M13 21C12 15 11 12 9 8M19 21c1-6 2-9 4-13M11 22C9 17 7 15 4 13M21 22c2-5 4-7 7-9M10 23c-3-3-5-3-8-3M22 23c3-3 5-3 8-3"/></g><g fill="#d66fc0"><circle cx="16" cy="7" r="2"/><circle cx="9" cy="7.500" r="2"/><circle cx="23" cy="7.500" r="2"/><circle cx="4" cy="12.500" r="2"/><circle cx="28" cy="12.500" r="2"/><circle cx="2.500" cy="20" r="1.800"/><circle cx="29.500" cy="20" r="1.800"/></g>',
  branch:
    '<g fill="none" stroke="#b98a4a" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"><path d="M16 30V17M16 24 8 17V8M8 17l-5-4M16 20l8-6V5M24 14l5-3M16 17l-2-8M16 17l4-7"/></g><g fill="#cfc6ff"><circle cx="8" cy="7" r="1.700"/><circle cx="3" cy="12.500" r="1.700"/><circle cx="24" cy="4.500" r="1.700"/><circle cx="29" cy="10.500" r="1.700"/><circle cx="14" cy="8" r="1.700"/><circle cx="20" cy="9.500" r="1.700"/></g>',
  brain:
    '<path d="M2 27C2 13 8 6 16 6s14 7 14 21z" fill="#7f8f3c"/><path d="M6 25c0-4 3-3 3-7s4-3 4-7M11 26c0-4 4-3 4-7s4-2 3-7M17 26c0-4 4-3 4-6s3-3 1-7M23 26c-1-3 4-3 2-8" fill="none" stroke="#c3cf70" stroke-width="2" stroke-linecap="round"/>',
  plate:
    '<path d="M14 30l1-6h3l1 6z" fill="#7a3a2a"/><path d="M1 13c5-4 25-4 30 0-3 6-9 11-15 11S4 19 1 13z" fill="#a34d36"/><ellipse cx="16" cy="13" rx="15" ry="4" fill="#d3795a"/><path d="M7 12.500h1M12 11.500h1M17 12h1M22 11.500h1M26 13h1M10 14.500h1M15 15h1M20 14.700h1" stroke="#ffd9c4" stroke-width="1.500" stroke-linecap="round"/>',
  mushroom:
    '<path d="M11 30c1-6 1-9 0-13h10c-1 4-1 7 0 13z" fill="#a98452"/><path d="M1 14C2 7 9 4 16 4s14 3 15 10c-2 4-4 1-6 4s-4-1-6 2-4-1-6 1-4-3-6-3-5 0-6-4z" fill="#c9a268"/><path d="M6 11h.1M10 8h.1M14 11h.1M18 7.500h.1M22 10.500h.1M26 12h.1M10 14h.1M18 14.500h.1M23 15h.1" stroke="#f7ecc8" stroke-width="2" stroke-linecap="round"/>',
  fan: '<path d="M16 30V20M16 24C8 22 4 16 4 9M16 24c8-2 12-8 12-15M16 20C11 16 10 10 11 4M16 20c5-4 6-10 5-16M16 20V3M7 17l4-6M25 17l-4-6M12 14l4-4 4 4M5 12l5-4M27 12l-5-4M11 8l5-3 5 3" fill="none" stroke="#d8453a" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>',
  sponge:
    '<path d="M4 29c-1-8-1-12 0-17h7c1 5 1 10 0 17zM12 29c-1-10-1-18 0-24h8c1 6 1 14 0 24zM21 29c-1-6-1-9 0-13h7c1 4 1 7 0 13z" fill="#e0a02c"/><ellipse cx="7.500" cy="12" rx="3.600" ry="1.500" fill="#7a4c0c"/><ellipse cx="16" cy="5" rx="4.100" ry="1.700" fill="#7a4c0c"/><ellipse cx="24.500" cy="16" rx="3.600" ry="1.500" fill="#7a4c0c"/>',
  moray:
    '<path d="M2 29c1-8 6-8 9-6 5 3 9 1 9-4-1-5-6-6-6-11 0-4 5-7 10-6 4 1 6 3 7 5l-7 1 6 3c-2 2-5 2-7 2 0 3 4 5 4 9 0 7-8 11-15 8-4-2-6-1-6 2z" fill="#5f3a20"/><path d="m24 8 7-1-1 1.500-4 .5 4 1.500-1 1z" fill="#fff8ef"/><g fill="#f5ecd2"><circle cx="17" cy="7" r=".9"/><circle cx="18.500" cy="11" r=".9"/><circle cx="22" cy="14.500" r=".9"/><circle cx="24" cy="19" r="1"/><circle cx="21" cy="23.500" r="1"/><circle cx="15.500" cy="25.500" r="1"/><circle cx="10" cy="24.500" r=".9"/><circle cx="5.500" cy="25.500" r=".9"/><circle cx="20" cy="4.500" r=".8"/><circle cx="13" cy="18.500" r=".8"/><circle cx="23" cy="9.500" r=".7"/><circle cx="7.500" cy="27.500" r=".7"/></g><circle cx="24.500" cy="5" r="1.100" fill="#f5ecd2"/><circle cx="24.500" cy="5" r=".700" fill="#13202e"/>',
};
const drawingAtlas = (k) =>
  FISH_DRAWING[k]
    ? drawingFish(k)
    : ATLAS_DRAWINGS[k]
      ? `<svg viewBox="0 0 32 32">${ATLAS_DRAWINGS[k]}</svg>`
      : DRAWINGS[k];
// from: the day from which the creature lives on the reef (null = only visiting), here: it is here right now, atRock: the button that calls it (handled in panel.js)
const aliveFish = (n) => () => FISH.some((F) => F.n == n && !F.outside && !F.leaving),
  aliveSchool = (n) => () => SCHOOLS.some((h) => h.j == n && h.F.some((F) => !F.outside)),
  aliveCoral = (kind) => () => CORALS.some((c) => c.kind == kind && c.v),
  firstVisit = (S) => (S.length ? Math.min(...S.map((x) => x.day)) : null),
  firstCoral = (kind) => () => firstVisit(CORALS.filter((c) => c.kind == kind)),
  isHost = (k) => () => !!HOST && HOST.who == k;
const ATLAS = [
  [
    'fish',
    [
      {
        k: 'yellowTang',
        la: 'Zebrasoma flavescens',
        from: 0,
        here: aliveFish('yellowTang'),
        summon: 'p_f_yellowTang',
      },
      {
        k: 'blueTang',
        la: 'Paracanthurus hepatus',
        from: 3,
        here: aliveFish('blueTang'),
        summon: 'p_f_blueTang',
      },
      {
        k: 'clownfish',
        la: 'Amphiprion ocellaris',
        from: 6,
        here: aliveFish('clownfish'),
        summon: 'p_f_clownfish',
      },
      {
        k: 'butterflyfish',
        la: 'Chelmon rostratus',
        from: 10,
        here: aliveFish('butterflyfish'),
        summon: 'p_f_butterflyfish',
      },
      {
        k: 'coralButterfly',
        la: 'Pomacanthus imperator',
        from: null,
        here: aliveFish('coralButterfly'),
        summon: 'p_f_coralButterfly',
      },
      {
        k: 'powderTang',
        la: 'Acanthurus leucosternon',
        from: null,
        here: aliveFish('powderTang'),
        summon: 'p_f_powderTang',
      },
      {
        k: 'parrotfish',
        la: 'Scarus',
        radius: 'genus',
        from: null,
        here: aliveFish('parrotfish'),
        summon: 'p_f_parrotfish',
      },
      {
        k: 'cleaner',
        la: 'Labroides dimidiatus',
        from: 18,
        here: aliveFish('cleaner'),
        summon: 'p_cleaner',
      },
      {
        k: 'chromis',
        la: 'Chromis viridis',
        from: 2,
        here: aliveSchool('chromis'),
      },
      {
        k: 'flashlight',
        la: 'Photoblepharon palpebratum',
        from: 14,
        here: aliveSchool('flashlight'),
      },
      {
        k: 'anthias',
        la: 'Pseudanthias squamipinnis',
        from: 8,
        here: aliveSchool('anthias'),
      },
      {
        k: 'lionfish',
        la: 'Pterois volitans',
        from: 16,
        here: aliveFish('lionfish'),
        summon: 'p_d_lionfishes',
      },
      {
        k: 'grouper',
        la: 'Cephalopholis miniata',
        from: 20,
        here: aliveFish('grouper'),
        summon: 'p_d_groupers',
      },
      {
        k: 'jack',
        la: 'Caranx melampygus',
        from: () => PREDATOR_KINDS.jack.from,
        here: aliveFish('jack'),
        summon: 'p_d_jacks',
      },
      {
        k: 'moray',
        la: 'Gymnothorax meleagris',
        from: 26,
        here: () => isHere('moray'),
        summon: 'p_d_morays',
      },
    ],
  ],
  [
    'visitors',
    [
      {
        k: 'turtle',
        la: 'Chelonia mydas',
        from: null,
        here: isHost('turtle'),
        summon: 'p_turtle',
      },
      {
        k: 'manta',
        la: 'Mobula alfredi',
        from: null,
        here: isHost('manta'),
        summon: 'p_manta',
      },
    ],
  ],
  [
    'invertebrates',
    [
      {
        k: 'jellyfish',
        la: 'Aurelia aurita',
        from: 0,
        here: () => true,
      },
      {
        k: 'anemone',
        la: 'Heteractis magnifica',
        from: () => ANEMONE.day,
        here: aliveCoral('anemone'),
      },
      {
        k: 'worm',
        la: 'Spirobranchus giganteus',
        from: () => firstVisit(WORMS),
        here: () => WORMS.some((g) => g.is),
      },
      {
        k: 'urchin',
        la: 'Diadema setosum',
        from: () => firstVisit(URCHINS),
        here: () => URCHINS.some((j) => DAYS >= j.day),
      },
      {
        k: 'shrimp',
        la: 'Lysmata amboinensis',
        from: 15,
        here: () => DAYS >= 15 && SHRIMPS.length > 0,
      },
      {
        k: 'snail',
        la: 'Trochus',
        radius: 'genus',
        from: () => firstVisit(SNAILS),
        here: () => SNAILS.some((p) => DAYS >= p.day),
      },
      {
        k: 'crinoid',
        la: 'Comatulida',
        radius: 'order',
        from: () => firstVisit(CRINOIDS.filter(Boolean)),
        here: () => CRINOIDS.some((l) => l && DAYS >= l.day),
      },
      {
        k: 'starfish',
        la: 'Acanthaster planci',
        from: null,
        here: () => !!TROUBLE && TROUBLE.type == 'starfish',
        summon: 'p_starfish',
      },
      {
        k: 'plankton',
        la: 'Copepoda',
        from: 0,
        here: () => true,
      },
    ],
  ],
  [
    'corals',
    [
      {
        k: 'branch',
        la: 'Acropora',
        radius: 'genus',
        from: 0,
        here: () => true,
      },
      {
        k: 'brain',
        la: 'Merulinidae',
        radius: 'family',
        from: firstCoral('brain'),
        here: aliveCoral('brain'),
      },
      {
        k: 'plate',
        la: 'Acropora hyacinthus',
        from: firstCoral('plate'),
        here: aliveCoral('plate'),
      },
      {
        k: 'mushroom',
        la: 'Sarcophyton',
        radius: 'genus',
        from: firstCoral('mushroom'),
        here: aliveCoral('mushroom'),
      },
      {
        k: 'fan',
        la: 'Gorgoniidae',
        radius: 'family',
        from: firstCoral('fan'),
        here: aliveCoral('fan'),
      },
      {
        k: 'sponge',
        la: 'Porifera',
        from: firstCoral('sponge'),
        here: aliveCoral('sponge'),
      },
    ],
  ],
];
if (typeof rareAtlasAdd == 'function') rareAtlasAdd(ATLAS, ATLAS_DRAWINGS);
const ATLAS_ALL = ATLAS.flatMap(([, S]) => S);
// where the creature is: lives here, has not come yet, or shows up only on a visit
const atlasState = (a) => {
  if (a.state) return a.state();
  if (a.here()) return [tx('atlas.here'), 1];
  const from = typeof a.from == 'function' ? a.from() : a.from;
  if (from === null) return [tx('atlas.visitor'), 0];
  return [from > DAYS ? tx('atlas.arrives', { n: Math.ceil(from) }) : tx('atlas.away'), 0];
};
// the group of rare moments has its name directly, the others in the texts
const a_group = (s) => (TEXTS.cs['atlas.group.' + s] ? tx('atlas.group.' + s) : s);
// the Life tab: four groups, rare moments belong to the visitors. Every creature is here once, with a description and the button that calls it
const ATLAS_GROUPS = [
  ['fish', ['fish']],
  ['visitors', ['visitors', ...ATLAS.map(([s]) => s).filter((s) => !TEXTS.cs['atlas.group.' + s])]],
  ['invertebrates', ['invertebrates']],
  ['corals', ['corals']],
];
// what the button does: a predator sets off to hunt, the picture turns to the clownfish, a rare moment begins, the others swim in
const atlasButton = (a) =>
  a.vk ? 'start' : a.k == 'clownfish' ? 'show' : a.summon.startsWith('p_d_') ? 'hunt' : 'call';
const atlasRow = (a) => {
  const kind = a.n || tx('species.' + a.k),
    latin = a.radius ? tx('latin.' + a.radius, { name: a.la }) : a.la;
  return `<div class="creature"><details name="atlas" id="a_${a.k}"><summary><span class="frame">${drawingAtlas(a.k).replace('<svg ', '<svg aria-hidden="true" ')}</span><span><b>${kind}</b><em></em></span></summary><div><span class="latin">${latin}</span><p>${a.t || tx(`atlas.${a.k}.text`)}</p><dl>${a.len || `<dt>${tx('atlas.size')}</dt><dd>${tx(`atlas.${a.k}.size`)}</dd><dt>${tx('atlas.food')}</dt><dd>${tx(`atlas.${a.k}.food`)}</dd>`}</dl></div></details>${a.summon ? `<button type="button" class="summon" id="${a.summon}" aria-label="${tx(`summon.${atlasButton(a)}.aria`, { name: kind })}">${tx('summon.' + atlasButton(a))}</button>` : ''}</div>`;
};
// behaviour at the rock: shown by a fish that happens to be near
const BEHAVIOR_MENU = [
  ['p_nibble', 'nibble'],
  ['p_swimThrough', 'swimBehind'],
  ['p_scratch', 'scratch'],
  ['p_cover', 'shelter'],
  ['p_collide', 'bump'],
];
const ATLAS_HTML = () =>
  ATLAS_GROUPS.map(
    ([k, S], i) =>
      `<div class="group" id="group_${k}"${i ? ' hidden' : ''}>${ATLAS.filter(([s]) => S.includes(s))
        .map(([s, T]) => `${S.length > 1 ? `<h3>${a_group(s)}</h3>` : ''}${T.map(atlasRow).join('')}`)
        .join('')}${
        k == 'fish'
          ? `<h3>${tx('summon.behaviour')}</h3><div class="chips">${BEHAVIOR_MENU.map(([id, t]) => `<button type="button" class="chip" id="${id}">${tx('behaviour.' + t)}</button>`).join('')}</div>`
          : ''
      }</div>`,
  ).join('');
