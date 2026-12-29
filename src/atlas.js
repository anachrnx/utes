// ---------- atlas: malá encyklopedie všeho živého na útesu. Kresby ryb se skládají ze stejných obrysů jako jejich těla (DR ve fish.js)
// vzor: kresba na těle ve stejných souřadnicích jako kůže v shaderu, hlava vlevo; na obrázku se ryba otočí doprava jako ostatní kresby
const KRESBA_RYB = {
  zluty: { t: '#ffd21c', p: '#f3b400', v: '<path d="M836 434h34" stroke="#fff" stroke-width="9"/>' },
  modry: {
    t: '#2a63e8',
    p: '#1b46b8',
    oc: '#ffc81a',
    v: '<path d="M362 386C450 296 700 270 826 398V452H640C600 470 420 470 412 396z" fill="#0b1026"/><ellipse cx="528" cy="404" rx="92" ry="31" fill="#2a63e8"/><path d="M826 390l40 40-40 40z" fill="#ffc81a"/>',
  },
  klaun: {
    t: '#ff7a1a',
    p: '#f0640c',
    lem: '#1a1210',
    v: '<g fill="none" stroke="#1a1210" stroke-width="50"><path d="M436 290q34 138 0 276M592 290q-60 138 0 276M778 290v276"/></g><g fill="none" stroke="#fff" stroke-width="36"><path d="M436 290q34 138 0 276M592 290q-60 138 0 276M778 290v276"/></g>',
  },
  klipka: {
    t: '#f4f3e6',
    p: '#f2b04e',
    v: '<g stroke="#f08a1c" stroke-width="42"><path d="M404 280 378 580M494 270 478 600M606 260 578 600M716 260 700 600" /></g><path d="M776 380v100" stroke="#17120e" stroke-width="13"/>',
    n: '<circle cx="712" cy="300" r="24" fill="#a9d3f2"/><circle cx="712" cy="300" r="16" fill="#17120e"/>',
  },
  pomec: {
    t: '#1c3f9e',
    p: '#ffc21f',
    ri: '#1d3c94',
    v: '<path d="M480 292l360-58M480 327l360-58M480 362l360-58M480 397l360-58M480 432l360-58M480 467l360-58M480 502l360-58M480 537l360-58M480 572l360-58M480 607l360-58M480 642l360-58" stroke="#ffc21f" stroke-width="15"/><path d="M260 180H470Q490 400 466 620H260z" fill="#a9c9b0"/><path d="M458 180h46q26 200-10 310l-44-4q32-140 8-306z" fill="#0c1230" stroke="#4aa3e6" stroke-width="8"/><path d="M394 250 358 470" stroke="#4aa3e6" stroke-width="54"/><path d="M394 250 360 460" stroke="#0c1230" stroke-width="42"/><path d="M270 400h50v90h-50z" fill="#eef2ee"/>',
  },
  beloprsy: {
    t: '#4d95ee',
    p: '#ffc81a',
    ri: '#e6eff5',
    oc: '#e6eff5',
    v: '<path d="M480 240q-90 180 10 330H270V240z" fill="#f1f5f5"/><path d="M270 180H400Q470 330 432 480L280 452z" fill="#0c1020"/><ellipse cx="782" cy="430" rx="26" ry="13" fill="#ffc81a"/>',
  },
  ploskozubec: {
    t: '#2ba7a3',
    p: '#e8706c',
    oc: '#2ba7a3',
    v: '<path d="M300 420q80-30 140-10 30 60 0 110-90 0-140-50z" fill="#f0b04a"/><path d="M310 378q80-10 130 6M310 412q80-14 130 6" stroke="#1c7f96" stroke-width="10" fill="none"/><path d="M480 380q14 18 0 36t0 36 0 36M530 362q14 20 0 40t0 40 0 40 0 36M580 352q14 20 0 40t0 40 0 40 0 40M630 350q14 20 0 40t0 40 0 40 0 36M680 366q14 18 0 36t0 36 0 36M730 380q14 16 0 32t0 32 0 32" stroke="#e8908a" stroke-width="9" fill="none"/>',
  },
  drobna: { t: '#7fd6c4', p: '#5bb9b0', v: '<path d="M280 330H840V400H280z" fill="#3f9fa6" opacity=".55"/>' },
  bleskova: {
    t: '#3d4b60',
    p: '#2c3749',
    v: '<path d="M400 390H820" stroke="#6f8596" stroke-width="7"/><ellipse cx="364" cy="446" rx="30" ry="14" fill="#c9f7ff"/>',
  },
};
let kresbaN = 0; // každá kresba má vlastní výřez, i když je táž ryba v menu dvakrát
const kresbaRyby = (n) => {
  const D = DR[n],
    K = KRESBA_RYB[n],
    b = (x, y) => x.toFixed(0) + ' ' + y.toFixed(0),
    x0 = D.HOR[0][0],
    x1 = D.HOR.at(-1)[0],
    X = Array.from({ length: 25 }, (_, i) => x0 + ((x1 - x0) * i) / 24),
    telo_ = 'M' + [...X.map((x) => b(x, hlad(D.HOR, x))), ...X.reverse().map((x) => b(x, hlad(D.DOL, x)))].join('L'),
    ploutev = (P, c) =>
      `<path d="M${[...P.map((q) => b(q[3], q[4])), ...[...P].reverse().map((q) => b(q[1], q[2]))].join('L')}z" fill="${c}"${K.lem ? ` stroke="${K.lem}" stroke-width="12"` : ''}/>`,
    [ox, oy, or] = D.oko,
    id = 'kr' + kresbaN++;
  return `<svg viewBox="0 0 64 40"><g transform="matrix(-.0745 0 0 .0745 77 -10.500)" stroke-linejoin="round"><clipPath id="${id}"><path d="${telo_}z"/></clipPath>${ploutev(D.HRB, K.p)}${ploutev(D.RIT, K.ri || K.p)}${ploutev(D.OCA, K.oc || K.p)}${K.n || ''}<path d="${telo_}z" fill="${K.t}"/><g clip-path="url(#${id})">${K.v}</g><circle cx="${ox}" cy="${oy}" r="${or * 1.15}" fill="#f6e3a8"/><circle cx="${ox}" cy="${oy}" r="${or * 0.75}" fill="#10141c"/></g></svg>`;
};
// tvorové, kteří nejsou v KRESBY: pole 32×32
const KRESBY_ATLAS = {
  meduza:
    '<path d="M9 17c-2 5 2 6 0 12M13 18c-1 5 1 6 0 11M19 18c1 5-1 6 0 11M23 17c2 5-2 6 0 12" fill="none" stroke="#c8e6f2" stroke-width="1.300" stroke-linecap="round" opacity=".8"/><path d="M4 17C4 9 9 4 16 4s12 5 12 13c-2 2-4-1-6 0s-4 1-6 0-4 1-6 0-4 2-6 0z" fill="#d6eef7" opacity=".8"/><g fill="none" stroke="#c793cf" stroke-width="1.600"><circle cx="12.500" cy="11" r="2.200"/><circle cx="19.500" cy="11" r="2.200"/><circle cx="16" cy="8" r="2"/></g>',
  jezek:
    '<path d="M16 18 3 9M16 18 7 4M16 18 13 2M16 18 20 2M16 18 26 5M16 18 30 11M16 18 31 18M16 18 1 17M16 18 4 25M16 18 28 25M16 18 10 7M16 18 23 6M16 18 1 13M16 18 30 14" stroke="#8d7cb0" stroke-width="1.200" stroke-linecap="round"/><path d="M8 22a8 7 0 0 1 16 0c0 4-3 6-8 6s-8-2-8-6z" fill="#5a4a78"/><circle cx="16" cy="16.500" r="1.700" fill="#f08a2c"/><path d="M12 19v5M20 19v5" stroke="#4aa3e6" stroke-width="1.200" stroke-linecap="round"/>',
  cerv: '<path d="M15 30V24h2v6z" fill="#cdbf9a"/><path d="M8 3 2.500 12h2L1.500 18h3L2 24h12l-2.500-6h3l-3-6h2z" transform="translate(1 1)" fill="#3f8ef0"/><path d="M24 3l-5.500 9h2l-3 6h3L18 24h12l-2.500-6h3l-3-6h2z" transform="translate(0 1)" fill="#f2b32a"/>',
  kreveta:
    '<path d="M25 12C28 6 30 4 31 2M25 12c2-5 1-8 1-10" stroke="#f3efe8" stroke-width=".9" fill="none"/><path d="M12 20l-2 7M16 21l-1 7M20 20l1 7M23 18l3 6" stroke="#f0b08a" stroke-width="1.300" stroke-linecap="round"/><path d="M2 24c1-7 7-13 15-14 6-1 10 1 11 4-2 4-6 6-11 6-6 0-9 1-12 5z" fill="#f2b98a"/><path d="M3 21c3-6 8-10 14-11 6-1 9 1 11 3-3 0-6 0-10 1C11 15 7 18 3 21z" fill="#d8342a"/><path d="M7 17c5-4 10-6 18-5" stroke="#fff" stroke-width="1.500" fill="none"/><circle cx="25" cy="13.500" r="1" fill="#1a1210"/>',
  plz: '<path d="M3 26c3-3 22-3 27 0 0 2-3 3-6 3H6c-2 0-3-1-3-3z" fill="#7d7348"/><path d="M27 25l3-5M25 25l1-5" stroke="#7d7348" stroke-width="1.500" stroke-linecap="round"/><path d="M15 4 26 26H4z" fill="#d9c4a4" stroke="#d9c4a4" stroke-width="2" stroke-linejoin="round"/><path d="M12.500 9.500l5.500 1M10 15l11 1.500M7 21l17 1.500" stroke="#8c2f28" stroke-width="2.600" stroke-linecap="round" stroke-dasharray="2.500 3"/>',
  lilie:
    '<g fill="none" stroke="#e8b530" stroke-width="2.200" stroke-linecap="round"><path d="M16 25C7 24 2 17 5 10c1-2 4-2 4 0M16 25C10 20 8 10 12 4c1-2 3-1 3 1M16 25c6-5 8-15 4-21-1-2-3-1-3 1M16 25c9-1 14-8 11-15-1-2-4-2-4 0"/></g><g fill="none" stroke="#b8501f" stroke-width="1" stroke-linecap="round" stroke-dasharray=".5 2"><path d="M16 25C7 24 2 17 5 10M16 25C10 20 8 10 12 4M16 25c6-5 8-15 4-21M16 25c9-1 14-8 11-15"/></g><path d="M16 25l-4 5M16 25v5M16 25l4 5" stroke="#b8501f" stroke-width="1.500" stroke-linecap="round"/>',
  plankton:
    '<g fill="#ffd9a0"><path d="M8 5c3 0 4 2 4 5s-2 5-4 6c-2-1-4-3-4-6s1-5 4-5zM22 14c3 0 4 2 4 5s-2 5-4 6c-2-1-4-3-4-6s1-5 4-5z"/></g><path d="M8 6 1 9M8 6l7 3M8 16v5M8 21l-2 3M8 21l2 3M22 15l-7 3M22 15l7 3M22 25v3M22 28l-2 2M22 28l2 2" stroke="#ffd9a0" stroke-width="1" stroke-linecap="round" fill="none"/><circle cx="8" cy="7.500" r="1" fill="#c4302a"/><circle cx="22" cy="16.500" r="1" fill="#c4302a"/><g fill="#8fe0d2"><circle cx="24" cy="5" r="1.500"/><circle cx="19" cy="9" r="1"/><circle cx="11" cy="28" r="1.300"/></g>',
  sasanka:
    '<path d="M9 30l2-10h10l2 10z" fill="#8f5f3a"/><g fill="none" stroke="#c99a68" stroke-width="2.800" stroke-linecap="round"><path d="M16 21V8M13 21C12 15 11 12 9 8M19 21c1-6 2-9 4-13M11 22C9 17 7 15 4 13M21 22c2-5 4-7 7-9M10 23c-3-3-5-3-8-3M22 23c3-3 5-3 8-3"/></g><g fill="#d66fc0"><circle cx="16" cy="7" r="2"/><circle cx="9" cy="7.500" r="2"/><circle cx="23" cy="7.500" r="2"/><circle cx="4" cy="12.500" r="2"/><circle cx="28" cy="12.500" r="2"/><circle cx="2.500" cy="20" r="1.800"/><circle cx="29.500" cy="20" r="1.800"/></g>',
  vetev:
    '<g fill="none" stroke="#b98a4a" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"><path d="M16 30V17M16 24 8 17V8M8 17l-5-4M16 20l8-6V5M24 14l5-3M16 17l-2-8M16 17l4-7"/></g><g fill="#cfc6ff"><circle cx="8" cy="7" r="1.700"/><circle cx="3" cy="12.500" r="1.700"/><circle cx="24" cy="4.500" r="1.700"/><circle cx="29" cy="10.500" r="1.700"/><circle cx="14" cy="8" r="1.700"/><circle cx="20" cy="9.500" r="1.700"/></g>',
  mozek:
    '<path d="M2 27C2 13 8 6 16 6s14 7 14 21z" fill="#7f8f3c"/><path d="M6 25c0-4 3-3 3-7s4-3 4-7M11 26c0-4 4-3 4-7s4-2 3-7M17 26c0-4 4-3 4-6s3-3 1-7M23 26c-1-3 4-3 2-8" fill="none" stroke="#c3cf70" stroke-width="2" stroke-linecap="round"/>',
  talir:
    '<path d="M14 30l1-6h3l1 6z" fill="#7a3a2a"/><path d="M1 13c5-4 25-4 30 0-3 6-9 11-15 11S4 19 1 13z" fill="#a34d36"/><ellipse cx="16" cy="13" rx="15" ry="4" fill="#d3795a"/><path d="M7 12.500h1M12 11.500h1M17 12h1M22 11.500h1M26 13h1M10 14.500h1M15 15h1M20 14.700h1" stroke="#ffd9c4" stroke-width="1.500" stroke-linecap="round"/>',
  klobouk:
    '<path d="M11 30c1-6 1-9 0-13h10c-1 4-1 7 0 13z" fill="#a98452"/><path d="M1 14C2 7 9 4 16 4s14 3 15 10c-2 4-4 1-6 4s-4-1-6 2-4-1-6 1-4-3-6-3-5 0-6-4z" fill="#c9a268"/><path d="M6 11h.1M10 8h.1M14 11h.1M18 7.500h.1M22 10.500h.1M26 12h.1M10 14h.1M18 14.500h.1M23 15h.1" stroke="#f7ecc8" stroke-width="2" stroke-linecap="round"/>',
  vejir:
    '<path d="M16 30V20M16 24C8 22 4 16 4 9M16 24c8-2 12-8 12-15M16 20C11 16 10 10 11 4M16 20c5-4 6-10 5-16M16 20V3M7 17l4-6M25 17l-4-6M12 14l4-4 4 4M5 12l5-4M27 12l-5-4M11 8l5-3 5 3" fill="none" stroke="#d8453a" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/>',
  houba:
    '<path d="M4 29c-1-8-1-12 0-17h7c1 5 1 10 0 17zM12 29c-1-10-1-18 0-24h8c1 6 1 14 0 24zM21 29c-1-6-1-9 0-13h7c1 4 1 7 0 13z" fill="#e0a02c"/><ellipse cx="7.500" cy="12" rx="3.600" ry="1.500" fill="#7a4c0c"/><ellipse cx="16" cy="5" rx="4.100" ry="1.700" fill="#7a4c0c"/><ellipse cx="24.500" cy="16" rx="3.600" ry="1.500" fill="#7a4c0c"/>',
};
const kresbaAtlas = (k) =>
  KRESBA_RYB[k] ? kresbaRyby(k) : KRESBY[k] || `<svg viewBox="0 0 32 32">${KRESBY_ATLAS[k]}</svg>`;
// od: den, od kterého tvor na útesu žije (null = jen na návštěvě), tu: je tu právě teď, pri: tlačítko v záložce Přivolat
const zijeR = (n) => () => RYBY.some((F) => F.n == n && !F.mimo && !F.odch),
  zijeH = (n) => () => HEJNA.some((h) => h.j == n && h.F.some((F) => !F.mimo)),
  zijeK = (jm) => () => KOR.some((c) => c.jm == jm && c.v),
  prvni = (S) => (S.length ? Math.min(...S.map((x) => x.den)) : null),
  prvniK = (jm) => () => prvni(KOR.filter((c) => c.jm == jm)),
  hostem = (k) => () => !!HOST && HOST.kdo == k;
const ATLAS = [
  [
    'Ryby',
    [
      {
        k: 'zluty',
        n: 'Bodlok žlutý',
        la: 'Zebrasoma flavescens',
        cm: 'do 20 cm',
        ji: 'řasy',
        od: 0,
        tu: zijeR('zluty'),
        pri: 'p_f_zluty',
        t: 'Celý den spásá řasy, a tím dává korálům místo ke světlu. U ocasu má po stranách bílý trn ostrý jako skalpel, kterým se brání. V noci vybledne a schová se do štěrbiny.',
      },
      {
        k: 'modry',
        n: 'Bodlok pestrý',
        la: 'Paracanthurus hepatus',
        cm: 'do 31 cm',
        ji: 'plankton, mladí i řasy',
        od: 3,
        tu: zijeR('modry'),
        pri: 'p_f_modry',
        t: 'Dory z filmu. Když se lekne, zaklíní se do skály a drží se v ní vztyčenými trny. Rád se otírá bokem o kámen.',
      },
      {
        k: 'klaun',
        n: 'Klaun očkatý',
        la: 'Amphiprion ocellaris',
        cm: 'do 11 cm',
        ji: 'plankton, řasy',
        od: 6,
        tu: zijeR('klaun'),
        pri: 'p_f_klaun',
        t: 'Bydlí v sasance, která jiné ryby popálí; jeho chrání vrstva slizu. Všichni klauni se rodí jako samci. Největší ryba ve skupině je samice, a když zmizí, změní se v samici její partner.',
      },
      {
        k: 'klipka',
        n: 'Zobec obecný',
        la: 'Chelmon rostratus',
        cm: 'do 20 cm',
        ji: 'červi a korýši ze štěrbin',
        od: 10,
        tu: zijeR('klipka'),
        pri: 'p_f_klipka',
        t: 'Klipka s dlouhým čenichem, kterým jako pinzetou vybírá kořist ze štěrbin. Tmavá skvrna na hřbetní ploutvi vypadá jako oko a mate dravce, kde má ryba hlavu.',
      },
      {
        k: 'pomec',
        n: 'Pomec císařský',
        la: 'Pomacanthus imperator',
        cm: 'do 40 cm',
        ji: 'houby a další přisedlí živočichové',
        od: null,
        tu: zijeR('pomec'),
        pri: 'p_f_pomec',
        t: 'Mládě je tmavě modré s bílými kruhy a dospělému se vůbec nepodobá. Dlouho se proto mělo za to, že jde o jiný druh. Žluté pruhy dostane, až když povyroste.',
      },
      {
        k: 'beloprsy',
        n: 'Bodlok běloprsý',
        la: 'Acanthurus leucosternon',
        cm: 'kolem 20 cm',
        ji: 'řasy',
        od: null,
        tu: zijeR('beloprsy'),
        pri: 'p_f_beloprsy',
        t: 'Žije v Indickém oceánu na mělkých útesech. Svůj kousek pastviny si hájí, ale kde je řas hodně, pase se ve velkých hejnech.',
      },
      {
        k: 'ploskozubec',
        n: 'Ploskozubec',
        la: 'rod Scarus',
        cm: 'většinou 30 až 50 cm',
        ji: 'řasy seškrábané ze skály',
        od: null,
        tu: zijeR('ploskozubec'),
        pri: 'p_f_ploskozubec',
        t: 'Zuby má srostlé v zobák. Skálu, kterou s řasami ukousne, rozemele a vyloučí jako jemný písek, z něhož jsou tropické pláže. Některé druhy spí v průhledném obalu ze slizu.',
      },
      {
        k: 'cistic',
        n: 'Pyskoun rozpůlený',
        la: 'Labroides dimidiatus',
        cm: 'do 14 cm',
        ji: 'parazité a odumřelá kůže',
        od: 18,
        tu: zijeR('cistic'),
        pri: 'p_cis',
        t: 'Čistič. Na svém stálém místě vyzobává rybám parazity a ony před ním trpělivě stojí. Velké ryby mu dovolí i do tlamy.',
      },
      {
        k: 'drobna',
        n: 'Sapín zelený',
        la: 'Chromis viridis',
        cm: 'do 10 cm',
        ji: 'plankton',
        od: 2,
        tu: zijeH('drobna'),
        t: 'Drží se v hejnu nad větevníky a chytá drobné korýše. Při nebezpečí se celé hejno naráz schová mezi větve, a v nich i spí.',
      },
      {
        k: 'bleskova',
        n: 'Světloočka malá',
        la: 'Photoblepharon palpebratum',
        cm: 'do 12 cm',
        ji: 'plankton',
        od: 14,
        tu: zijeH('bleskova'),
        t: 'Žije v hloubce a pod okem má váček plný svítících bakterií. Světlo umí zakrýt záhybem kůže, takže bliká. Svítí si na kořist a domlouvá se tak s ostatními. Za noci bez měsíce stoupá výš.',
      },
    ],
  ],
  [
    'Velcí hosté',
    [
      {
        k: 'zelva',
        n: 'Kareta obrovská',
        la: 'Chelonia mydas',
        cm: 'krunýř kolem 1 m',
        ji: 'mořská tráva a řasy',
        od: null,
        tu: hostem('zelva'),
        pri: 'p_zel',
        t: 'Plaz, který se musí chodit nadechovat k hladině. Samice kladou vejce v oblasti, kde se samy vylíhly. Na útes ji lákají zarostlé skály.',
      },
      {
        k: 'manta',
        n: 'Manta',
        la: 'Mobula alfredi',
        cm: 'rozpětí 3 až 5 m',
        ji: 'plankton',
        od: null,
        tu: hostem('manta'),
        pri: 'p_man',
        t: 'Rejnok bez žihadla. Plave s otevřenou tlamou a cedí z vody plankton. Skvrny na břiše má každá jiné, takže se podle nich dají jednotlivé manty poznat.',
      },
    ],
  ],
  [
    'Bezobratlí',
    [
      {
        k: 'meduza',
        n: 'Talířovka ušatá',
        la: 'Aurelia aurita',
        cm: 'zvon do 40 cm',
        ji: 'plankton',
        od: 0,
        tu: () => true,
        t: 'Medúza, která je skoro celá z vody a nemá mozek ani srdce. Čtyři kroužky ve zvonu jsou pohlavní žlázy. Pro člověka je téměř neškodná.',
      },
      {
        k: 'sasanka',
        n: 'Sasanka velkolepá',
        la: 'Heteractis magnifica',
        cm: 'do 1 m',
        ji: 'plankton, drobní živočichové a světlo',
        od: () => SAS.den,
        tu: zijeK('sasanka'),
        t: 'Není to rostlina, ale živočich příbuzný korálům. Chapadly s žahavými buňkami loví a brání se. Klauni ji hájí a hnojí, takže se jí s nimi daří lépe.',
      },
      {
        k: 'cerv',
        n: 'Rournatec ozdobný',
        la: 'Spirobranchus giganteus',
        cm: 'kolem 4 cm',
        ji: 'plankton',
        od: () => prvni(CERVI),
        tu: () => CERVI.some((g) => g.je),
        t: 'Červ zavrtaný v korálu. Ven mu čouhají jen dvě barevné spirály podobné vánočnímu stromku, kterými dýchá a loví. Když se něco mihne, bleskově zmizí v rource.',
      },
      {
        k: 'jezek',
        n: 'Ježovka diadémová',
        la: 'Diadema setosum',
        cm: 'trny mnohem delší než tělo',
        ji: 'řasy',
        od: () => prvni(JEZCI),
        tu: () => JEZCI.some((j) => DNU >= j.den),
        t: 'Ve dne sedí v úkrytu, v noci vylézá spásat řasy. Duté trny se snadno zlomí a bodnutí hodně bolí. Oranžový kroužek nahoře je řitní otvor.',
      },
      {
        k: 'kreveta',
        n: 'Krevetka pruhovaná',
        la: 'Lysmata amboinensis',
        cm: 'kolem 6 cm',
        ji: 'parazité a zbytky',
        od: 15,
        tu: () => DNU >= 15 && KREV.length > 0,
        t: 'Pracuje na stejné stanici jako pyskoun. Na ryby mává dlouhými bílými tykadly. Každá kreveta je samec i samice zároveň.',
      },
      {
        k: 'plz',
        n: 'Mořský plž',
        la: 'rod Trochus',
        cm: 'několik centimetrů',
        ji: 'řasy',
        od: () => prvni(PLZI),
        tu: () => PLZI.some((p) => DNU >= p.den),
        t: 'Pomalu leze po skále a jazykem s řadami zoubků seškrabuje řasy. V noci je čilejší než ve dne.',
      },
      {
        k: 'lilie',
        n: 'Lilijice',
        la: 'řád Comatulida',
        cm: 'ramena kolem 10 až 20 cm',
        ji: 'plankton',
        od: () => prvni(LILIE.filter(Boolean)),
        tu: () => LILIE.some((l) => l && DNU >= l.den),
        t: 'Vypadá jako květina, ale je to příbuzná hvězdic a ježovek. Ve dne je stočená, v noci rozevře ramena do proudu. Lilijice byly v mořích dávno před dinosaury.',
      },
      {
        k: 'hvezda',
        n: 'Trnová koruna',
        la: 'Acanthaster planci',
        cm: '25 až 35 cm',
        ji: 'korály',
        od: null,
        tu: () => !!NEPO && NEPO.typ == 'hvezda',
        pri: 'p_hv',
        t: 'Hvězdice s jedovatými trny. Žaludek vychlípí ven a stráví korál přímo na místě, zůstane po ní bílá kostra. Když se přemnoží, dokáže zničit celý útes. Klepnutím ji odeženeš.',
      },
      {
        k: 'plankton',
        n: 'Klanonožci',
        la: 'Copepoda',
        cm: 'kolem 1 mm',
        ji: 'řasy ve vodě',
        od: 0,
        tu: () => true,
        t: 'Drobní korýši, kteří ve vodě poskakují. Živí hejna ryb, korály i mantu. Přes den jsou v hloubce a v noci stoupají k hladině.',
      },
    ],
  ],
  [
    'Korály a houby',
    [
      {
        k: 'vetev',
        n: 'Větevník',
        la: 'rod Acropora',
        cm: 'až přes 1 m',
        ji: 'světlo díky řasám v těle, plankton',
        od: 0,
        tu: () => true,
        t: 'Nejrychlejší stavitel útesu, větve mu přirostou i o 10 cm za rok. Každá větev je kolonie tisíců polypů. Je to domov hejna sapínů.',
      },
      {
        k: 'mozek',
        n: 'Mozkový korál',
        la: 'čeleď Merulinidae',
        cm: 'až přes 1 m',
        ji: 'světlo díky řasám v těle, plankton',
        od: prvniK('mozek'),
        tu: zijeK('mozek'),
        t: 'Bludiště na povrchu tvoří řady polypů, které spolu srostly. Roste jen o milimetry za rok, zato se dožívá i stovek let. Bývají v něm zavrtaní rournatci.',
      },
      {
        k: 'talir',
        n: 'Talířový korál',
        la: 'Acropora hyacinthus',
        cm: 'až přes 1 m',
        ji: 'světlo díky řasám v těle, plankton',
        od: prvniK('talir'),
        tu: zijeK('talir'),
        t: 'Roste do šířky jako stůl, aby zachytil co nejvíc světla. Pod ním je stín, kde se schovávají ryby.',
      },
      {
        k: 'klobouk',
        n: 'Kožovitý korál',
        la: 'rod Sarcophyton',
        cm: 'desítky centimetrů',
        ji: 'světlo díky řasám v těle, plankton',
        od: prvniK('klobouk'),
        tu: zijeK('klobouk'),
        t: 'Měkký korál ve tvaru klobouku houby. Nemá pevnou kostru, a proto se v proudu pohupuje. Polypy mají osm zpeřených chapadel.',
      },
      {
        k: 'vejir',
        n: 'Rohovitka',
        la: 'čeleď Gorgoniidae',
        cm: 'až přes 1 m',
        ji: 'plankton',
        od: prvniK('vejir'),
        tu: zijeK('vejir'),
        t: 'Staví se napříč proudem, aby jím proteklo co nejvíc vody s potravou. Barevné druhy z hloubky se obejdou úplně bez světla.',
      },
      {
        k: 'houba',
        n: 'Mořská houba',
        la: 'Porifera',
        cm: 'od centimetrů po metr',
        ji: 'bakterie a drobné částice',
        od: prvniK('houba'),
        tu: zijeK('houba'),
        t: 'Jeden z nejjednodušších živočichů, nemá svaly ani nervy. Každý den přefiltruje tisíckrát víc vody, než má sama objem, a čistí tak celý útes.',
      },
    ],
  ],
];
if (typeof vzacAtlasPridej == 'function') vzacAtlasPridej(ATLAS, KRESBY_ATLAS);
const ATLAS_VSE = ATLAS.flatMap(([, S]) => S);
// kde tvor je: žije tu, ještě nepřišel, nebo se ukáže jen na návštěvě
const atlasStav = (a) => {
  if (a.stav) return a.stav();
  if (a.tu()) return ['Teď na útesu', 1];
  const od = typeof a.od == 'function' ? a.od() : a.od;
  if (od === null) return ['Jen na návštěvě', 0];
  return [od > DNU ? `Přijde ${Math.ceil(od)}. den` : 'Teď tu není', 0];
};
const ATLAS_HTML = () =>
  ATLAS.map(
    ([nazev, S]) =>
      `<h3>${nazev}</h3>${S.map(
        (a) =>
          `<details name="atlas" id="a_${a.k}"><summary>${kresbaAtlas(a.k).replace('<svg ', '<svg aria-hidden="true" ')}<span><b>${a.n}</b><i>${a.la}</i></span><em></em></summary><div><p>${a.t}</p><dl>${a.dl || `<dt>Velikost</dt><dd>${a.cm}</dd><dt>Potrava</dt><dd>${a.ji}</dd>`}</dl>${a.pri ? `<div class="dv"><button type="button" data-pri="${a.pri}" aria-label="${a.n}, přivolat">Přivolat</button></div>` : ''}</div></details>`,
      ).join('')}`,
  ).join('');
