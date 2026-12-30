// ---------- režim Výzkum: přepínač režimů, horní souhrn s trendy, graf s vysvětlením, značky potřeb u zvířat
// a vyhrazený slot #vyzkum-osa (časová osa). Panel #vyzkum-panel vlastní src/layout.js (vedle útesu nebo jako spodní tabule).
// V režimu Útes se nespouští nic navíc a obraz zůstává přesně stejný jako dřív.

// Všechny viditelné texty pohromadě (cs/en) pro budoucí přesun do src/texts.js
const VYZ_TEXTY = {
  cs: {
    rezimLabel: 'Režim zobrazení',
    rezimy: { utes: 'Útes', vyzkum: 'Výzkum', film: 'Film' },
    souhrnLabel: 'Přehled stavu útesu',
    grafLabel: 'Graf a vysvětlení ukazatele',
    vyberUkazatel: 'Vybrat ukazatel',
    zavrit: 'Zavřít graf',
    cil: 'Cíl',
    trend: { nahoru: 'Stoupá', dolu: 'Klesá', stal: 'Ustáleno' },
    trendSipka: { nahoru: '↗', dolu: '↘', stal: '→' },
    historieSbira: 'Graf se teprve začíná plnit.',
    historieDny: (a, b) => `Průběh ve dnech ${a}–${b}`,
    historieDen: (d, a, b) => `${d}. den · průběh ve dnech ${a}–${b}`,
    denProhlizeni: (d) => `Prohlížíš ${d}. den · hodnoty z tohoto dne`,
    historieZive: (s) => `Živý záznam za posledních ${s} s`,
    znackyLabel: 'Potřeby nejbližších zvířat',
    ukazatele: {
      k: { n: 'Korály', kr: 'Korály', popis: 'Zdraví a pokrytí korálů' },
      r: { n: 'Řasy', kr: 'Řasy', popis: 'Kolik řas roste na skále' },
      p: { n: 'Plankton', kr: 'Plankton', popis: 'Kolik planktonu je ve vodě' },
      h: { n: 'Ryby na útesu', kr: 'Ryby', popis: 'Kolik ryb na útesu žije' },
      z: { n: 'Živiny', kr: 'Živiny', popis: 'Kolik živin je ve vodě' },
      a: { n: 'Sasanka', kr: 'Sasanka', popis: 'Jak se daří sasance s klauny' },
      s: { n: 'Sytost ryb', kr: 'Sytost', popis: 'Jak syté jsou ryby' },
      kal: { n: 'Zákal', kr: 'Zákal', popis: 'Jak moc je voda zakalená' },
      hl: { n: 'Hlína', kr: 'Hlína', popis: 'Kolik hlíny leží na korálech' },
      zp: { n: 'Zpustlost', kr: 'Zpustlost', popis: 'Jak moc útesu chybí péče' },
    },
    potreby: {
      hlad: 'Hlad',
      strach: 'Strach',
      unava: 'Únava',
      paraziti: 'Paraziti',
      samota: 'Samota',
    },
    stavy: {
      toulka: 'plave po útesu',
      jidlo: 'hledá potravu',
      cihani: 'číhá na kořist',
      lov: 'loví',
      utek: 'prchá',
      kryt: 'schovává se',
      hejno: 'drží se v hejnu',
      navrat: 'vrací se k hejnu',
      cisteni: 'čeká na vyčištění',
      obsluha: 'čistí ostatní ryby',
      drbani: 'otírá se o skálu',
      hajeni: 'hájí si řasy',
      zvedavost: 'zkoumá okolí',
      odpocinek: 'odpočívá',
      spanek: 'spí',
      pryc: 'odplouvá',
      uloven: 'ulovena',
    },
    druhy: {
      zluty: 'Bodlok žlutý',
      modry: 'Bodlok pestrý',
      klipka: 'Zobec obecný',
      pomec: 'Pomec císařský',
      beloprsy: 'Bodlok běloprsý',
      ploskozubec: 'Ploskozubec',
      klaun: 'Klaun očkatý',
      cistic: 'Pyskoun rozpůlený',
      drobna: 'Sapín zelený',
      anthias: 'Anthias',
      anthiasM: 'Anthias samec',
      bleskova: 'Světloočka',
      kanic: 'Kanic',
      perutyn: 'Perutýn',
      kranas: 'Kranas',
      murena: 'Muréna',
    },
    vysv: {
      k: {
        nahoru: 'Korály sílí a daří se jim čím dál lépe.',
        dolu: 'Korály slábnou, protože jim podmínky nesvědčí.',
        stal: 'Korály ani nesílí, ani neslábnou.',
        svetloDobre: 'Korály mají dost světla k růstu.',
        svetloMalo: 'Mraky berou korálům světlo.',
        rasy: 'Přerostlé řasy korálům stíní a dusí je.',
        zakal: 'Zakalenou vodou projde méně světla.',
        hlina: 'Usazená hlína zakrývá korálové polypy.',
        zpustlost: 'Bez péče slábne celý útes.',
        plankton: 'Hustý plankton korálům trochu stíní.',
        jizvy: 'Čerstvě ulomené větve korál oslabují.',
        ryby: 'Když je ryb dost, udržují útes čistý.',
      },
      r: {
        nahoru: 'Řasy přirůstají rychleji, než je ryby stačí spásat.',
        dolu: 'Býložravé ryby řasy spásají rychleji, než dorůstají.',
        stal: 'Ryby spasou zhruba tolik řas, kolik jich přiroste.',
        rust: 'Řasy rostou díky světlu a živinám.',
        zpustlost: 'Na zpustlém útesu řasy bují rychleji.',
        spasani: 'Býložravci a další ryby řasy spásají.',
        zakal: 'V zakalené vodě rostou řasy o něco pomaleji.',
      },
      p: {
        nahoru: 'Planktonu přibývá díky živinám a světlu.',
        dolu: 'Planktonu ubývá, protože ho hejna žerou rychleji, než přirůstá.',
        stal: 'Hejna sežerou zhruba tolik planktonu, kolik ho přibude.',
        ziviny: 'Planktonu svědčí živiny a světlo.',
        boure: 'Bouřka promíchá vodu a planktonu přibude.',
        hejna: 'Plankton žerou hejna sapínů a anthiasů.',
        zpustlost: 'Kolem zpustlého útesu je planktonu víc.',
      },
      h: {
        nahoru: 'Rybám se na útesu daří a přibývá jich.',
        dolu: 'Ryb ubývá, protože mají méně potravy nebo úkrytů.',
        stal: 'Ryb je tolik, kolik jich útes uživí.',
        koraly: 'Mezi zdravými korály se ryby mají kde schovat.',
        koralySlabe: 'Mezi slabými korály je méně úkrytů.',
        sytost: 'Ryby mají dost potravy, a tak zůstávají.',
        hlad: 'Když mají ryby hlad, je jich tu méně.',
        zpustlost: 'Zpustlému útesu se ryby vyhýbají.',
      },
      z: {
        nahoru: 'Živin přibývá rychleji, než je řasy stačí spotřebovat.',
        dolu: 'Živin ubývá, protože je odebírají řasy a výměna vody.',
        stal: 'Živin přibývá zhruba tolik, kolik se spotřebuje.',
        pritok: 'Živiny se berou ze zbytků potravy a z přirozeného koloběhu.',
        boure: 'Bouřka rozvíří do vody další živiny.',
        spotreba: 'Řasy berou živiny z vody.',
      },
      a: {
        nahoru: 'Sasanka sílí, protože se daří i útesu.',
        dolu: 'Sasanka slábne, protože se nedaří ani útesu.',
        stal: 'Sasanka ani nesílí, ani neslábne.',
        klauni: 'Klauni sasanku hlídají a přinášejí jí živiny.',
        bezKlaunu: 'Na mladém útesu ještě nežijí klauni, kteří sasance pomáhají.',
        koraly: 'Sasance se daří podle toho, jak jsou na tom korály.',
      },
      s: {
        nahoru: 'Ryby mají dost potravy a jsou čím dál sytější.',
        dolu: 'Ryby vyhládnou rychleji, než najdou potravu.',
        stal: 'Ryby jsou pořád stejně syté.',
        prirodni: 'Ryby si samy najdou řasy a plankton.',
        krmeni: 'Po krmení jsou ryby sytější než jen z toho, co si najdou.',
      },
      kal: {
        nahoru: 'Voda se kalí.',
        dolu: 'Voda se pomalu čistí.',
        stal: 'Průhlednost vody se nemění.',
        boure: 'Vítr a vlny víří usazeniny ze dna.',
        klid: 'V klidné vodě se částice usazují na dno.',
      },
      hl: {
        nahoru: 'Na korálech přibývá hlíny.',
        dolu: 'Hlíny na korálech ubývá.',
        stal: 'Hlíny na korálech nepřibývá ani neubývá.',
        dest: 'Déšť splavuje hlínu z břehu na útes.',
        cisteni: 'Proud a péče hlínu odplavují.',
      },
      zp: {
        nahoru: 'Útes postupně pustne.',
        dolu: 'Díky péči se útes zase vzpamatovává.',
        stal: 'Péče je zatím dost, aby útes dál nepustl.',
        pece: 'Krmení a péče zpustlost snižují.',
        bezPece: 'Když se o útes nikdo nestará, pomalu zarůstá a slábne.',
      },
    },
  },
  en: {
    rezimLabel: 'Display mode',
    rezimy: { utes: 'Reef', vyzkum: 'Research', film: 'Film' },
    souhrnLabel: 'Reef state summary',
    grafLabel: 'Indicator chart and explanation',
    vyberUkazatel: 'Choose indicator',
    zavrit: 'Close chart',
    cil: 'Target',
    trend: { nahoru: 'Rising', dolu: 'Falling', stal: 'Steady' },
    trendSipka: { nahoru: '↗', dolu: '↘', stal: '→' },
    historieSbira: 'The chart is only starting to fill in.',
    historieDny: (a, b) => `Days ${a}–${b}`,
    historieDen: (d, a, b) => `Day ${d} · chart covers days ${a}–${b}`,
    denProhlizeni: (d) => `Viewing day ${d} · values from that day`,
    historieZive: (s) => `Live, last ${s} s`,
    znackyLabel: 'Needs of nearby animals',
    ukazatele: {
      k: { n: 'Corals', kr: 'Corals', popis: 'Coral health and cover' },
      r: { n: 'Algae', kr: 'Algae', popis: 'How much algae grows on the rock' },
      p: { n: 'Plankton', kr: 'Plankton', popis: 'How much plankton is in the water' },
      h: { n: 'Reef fish', kr: 'Fish', popis: 'How many fish live on the reef' },
      z: { n: 'Nutrients', kr: 'Nutrients', popis: 'How rich in nutrients the water is' },
      a: { n: 'Anemone', kr: 'Anemone', popis: 'How the clownfish anemone is doing' },
      s: { n: 'Fish fed', kr: 'Fed', popis: 'How full the fish are' },
      kal: { n: 'Murk', kr: 'Murk', popis: 'How cloudy the water is' },
      hl: { n: 'Silt', kr: 'Silt', popis: 'How much silt lies on the corals' },
      zp: { n: 'Neglect', kr: 'Neglect', popis: 'How badly the reef lacks care' },
    },
    potreby: {
      hlad: 'Hunger',
      strach: 'Fear',
      unava: 'Tiredness',
      paraziti: 'Parasites',
      samota: 'Loneliness',
    },
    stavy: {
      toulka: 'roaming',
      jidlo: 'looking for food',
      cihani: 'lying in wait',
      lov: 'hunting',
      utek: 'fleeing',
      kryt: 'hiding',
      hejno: 'in shoal',
      navrat: 'rejoining shoal',
      cisteni: 'waiting for cleaner',
      obsluha: 'cleaning fish',
      drbani: 'scratching on rock',
      hajeni: 'defending algae',
      zvedavost: 'exploring',
      odpocinek: 'resting',
      spanek: 'sleeping',
      pryc: 'leaving',
      uloven: 'caught',
    },
    druhy: {
      zluty: 'Yellow tang',
      modry: 'Blue tang',
      klipka: 'Copperband butterflyfish',
      pomec: 'Emperor angelfish',
      beloprsy: 'Powder blue tang',
      ploskozubec: 'Parrotfish',
      klaun: 'Clownfish',
      cistic: 'Cleaner wrasse',
      drobna: 'Blue-green chromis',
      anthias: 'Anthias',
      anthiasM: 'Male anthias',
      bleskova: 'Flashlight fish',
      kanic: 'Coral hind',
      perutyn: 'Lionfish',
      kranas: 'Bluefin trevally',
      murena: 'Moray',
    },
    vysv: {
      k: {
        nahoru: 'The corals are getting stronger and healthier.',
        dolu: "The corals are weakening because conditions don't suit them.",
        stal: 'The corals are holding steady.',
        svetloDobre: 'The corals get enough light to grow.',
        svetloMalo: 'Clouds are taking light from the corals.',
        rasy: 'Overgrown algae shade and smother the corals.',
        zakal: 'Less light gets through cloudy water.',
        hlina: 'Settled silt covers the coral polyps.',
        zpustlost: 'Without care the whole reef weakens.',
        plankton: 'Dense plankton shades the corals a little.',
        jizvy: 'Freshly broken branches weaken the coral.',
        ryby: 'With enough fish around, the reef stays clean.',
      },
      r: {
        nahoru: 'Algae are growing faster than the fish can graze them.',
        dolu: 'Grazing fish are eating the algae faster than they grow back.',
        stal: 'The fish eat about as much algae as grows back.',
        rust: 'Light and nutrients make algae grow.',
        zpustlost: 'Algae spread faster on a neglected reef.',
        spasani: 'Grazers and other fish eat the algae.',
        zakal: 'Algae grow a little slower in cloudy water.',
      },
      p: {
        nahoru: 'Nutrients and light are making the plankton multiply.',
        dolu: 'Shoals are eating plankton faster than it grows.',
        stal: 'Shoals eat about as much plankton as grows back.',
        ziviny: 'Plankton thrives on nutrients and light.',
        boure: 'A storm mixes the water and brings more plankton.',
        hejna: 'Shoals of chromis and anthias eat the plankton.',
        zpustlost: 'There is more plankton around a neglected reef.',
      },
      h: {
        nahoru: 'Fish are doing well on the reef and their numbers are growing.',
        dolu: 'There are fewer fish because they have less food or shelter.',
        stal: 'There are as many fish as the reef can support.',
        koraly: 'Healthy corals give fish places to hide.',
        koralySlabe: 'Weak corals offer fewer places to hide.',
        sytost: 'The fish have enough food, so they stay.',
        hlad: 'Hungry fish are less likely to stay.',
        zpustlost: 'Fish avoid a neglected reef.',
      },
      z: {
        nahoru: 'Nutrients are building up faster than algae can use them.',
        dolu: 'Nutrients are dropping as algae and water exchange take them away.',
        stal: 'Nutrients come in about as fast as they are used up.',
        pritok: 'Nutrients come from leftover food and the natural cycle.',
        boure: 'A storm stirs more nutrients into the water.',
        spotreba: 'Algae take nutrients out of the water.',
      },
      a: {
        nahoru: 'The anemone is getting stronger along with the reef.',
        dolu: 'The anemone is weakening along with the reef.',
        stal: 'The anemone is holding steady.',
        klauni: 'Clownfish guard the anemone and bring it nutrients.',
        bezKlaunu: 'The reef is still too young for clownfish, which help the anemone.',
        koraly: 'The anemone does only as well as the corals around it.',
      },
      s: {
        nahoru: 'The fish have enough food and are getting fuller.',
        dolu: 'The fish get hungry faster than they find food.',
        stal: 'The fish are as full as before.',
        prirodni: 'The fish find algae and plankton on their own.',
        krmeni: 'Feeding leaves the fish fuller than what they find themselves.',
      },
      kal: {
        nahoru: 'The water is getting cloudier.',
        dolu: 'The water is slowly clearing.',
        stal: 'The water is as clear as before.',
        boure: 'Wind and waves stir up sediment from the bottom.',
        klid: 'In calm water the particles settle to the bottom.',
      },
      hl: {
        nahoru: 'Silt is building up on the corals.',
        dolu: 'There is less and less silt on the corals.',
        stal: 'The amount of silt on the corals is not changing.',
        dest: 'Rain washes silt from the shore onto the reef.',
        cisteni: 'The current and your care wash the silt away.',
      },
      zp: {
        nahoru: 'The reef is slowly running down.',
        dolu: 'Thanks to recent care the reef is recovering.',
        stal: 'There is enough care to keep the reef from running down further.',
        pece: 'Feeding and care reduce neglect.',
        bezPece: 'When nobody looks after the reef, it gets overgrown and weakens.',
      },
    },
  },
};

const vyzJazyk = () => (typeof JAZYK == 'string' && VYZ_TEXTY[JAZYK] ? JAZYK : 'cs'),
  vyzT = () => VYZ_TEXTY[vyzJazyk()];

// Čtyři hlavní ukazatele v horním souhrnu a všech deset ukazatelů ekosystému (každý má graf i vysvětlení)
const VYZ_HLAVNI = ['k', 'r', 'p', 'h'],
  VYZ_UKAZATELE = [
    { k: 'k', cti: (e) => e.k, barva: '#7be6d4', histIdx: 3, zle: false },
    { k: 'r', cti: ekoRas, barva: '#b2e372', histIdx: 8, zle: true },
    { k: 'p', cti: (e) => e.p, barva: '#7acfff', histIdx: 2, zle: false },
    { k: 'h', cti: (e) => e.h, barva: '#7be6d4', histIdx: 5, zle: false },
    { k: 'z', cti: (e) => e.z, barva: '#ffd266', histIdx: 1, zle: false },
    { k: 'a', cti: (e) => e.a, barva: '#e4a6f2', histIdx: 4, zle: false },
    { k: 's', cti: (e) => e.s, barva: '#9ae6a8', histIdx: 17, zle: false },
    { k: 'kal', cti: (e) => e.kal, barva: '#ff9a62', histIdx: 6, zle: true },
    { k: 'hl', cti: (e) => e.hl, barva: '#e0a26c', histIdx: 18, zle: true },
    { k: 'zp', cti: (e) => e.zp, barva: '#ff8570', histIdx: 7, zle: true },
  ],
  VYZ_UK_MAPA = Object.fromEntries(VYZ_UKAZATELE.map((u) => [u.k, u]));

// Ikony a barvy pro pět potřeb ze src/needs.js (nikdy ne jen barvou: vždy ikona + text)
const VYZ_POTREBY = {
  hlad: {
    barva: '#ffbe55',
    ikona:
      '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="7.2" cy="9.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="9.2" r="1.5" fill="currentColor"/><circle cx="9.2" cy="16.2" r="1.4" fill="currentColor"/><circle cx="15.8" cy="15.8" r="1.2" fill="currentColor"/>',
  },
  strach: {
    barva: '#ff7364',
    ikona:
      '<path d="M12 4.5 20 18.5H4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 9.5v4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.3" r="1.1" fill="currentColor"/>',
  },
  unava: {
    barva: '#a5b8ff',
    ikona:
      '<path d="M16.8 14.8A6.5 6.5 0 0 1 9.2 7.2a6.6 6.6 0 1 0 7.6 7.6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  },
  paraziti: {
    barva: '#6fe3c1',
    ikona:
      '<path d="M12 4.5v3.2M12 16.3v3.2M4.5 12h3.2M16.3 12h3.2M6.8 6.8l2.2 2.2M15 15l2.2 2.2M17.2 6.8 15 9M9 15l-2.2 2.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  },
  samota: {
    barva: '#7cc8ff',
    ikona:
      '<path d="M4.5 10c2.2-2.4 5.5-2.6 8-.5-2.5 2.1-5.8 1.9-8-.5zm7.5 4.8c2-2.1 5-2.3 7.5-.4-2.5 1.9-5.5 1.7-7.5-.4z" fill="currentColor"/>',
  },
};

const VYZ_OBVOD = 2 * Math.PI * 14; // obvod kruhu r=14 ve viewBox 36x36

// ---------- jeden adaptér pro čtení historie: využije ekoHistorie (#55), a když ještě neexistuje, drží vlastní lehký záznam
const VYZ_ZALOHA_MAX = 60;
const vyzZaloha = {
  t: new Float64Array(VYZ_ZALOHA_MAX),
  v: Object.fromEntries(VYZ_UKAZATELE.map((u) => [u.k, new Float32Array(VYZ_ZALOHA_MAX)])),
  hlava: 0,
  pocet: 0,
  poslT: -99,
};

function vyzkumZaznam(casSec, vynut = false) {
  if (!vynut && vyzZaloha.pocet > 0 && casSec - vyzZaloha.poslT < 1.5) return;
  const idx = (vyzZaloha.hlava + vyzZaloha.pocet) % VYZ_ZALOHA_MAX;
  if (vyzZaloha.pocet < VYZ_ZALOHA_MAX) vyzZaloha.pocet++;
  else vyzZaloha.hlava = (vyzZaloha.hlava + 1) % VYZ_ZALOHA_MAX;
  vyzZaloha.t[idx] = casSec;
  for (let i = 0; i < VYZ_UKAZATELE.length; i++) {
    const u = VYZ_UKAZATELE[i];
    vyzZaloha.v[u.k][idx] = u.cti(EKO);
  }
  vyzZaloha.poslT = casSec;
}

// Časová osa se načítá až po Výzkumu, takže při prvním sestavení DOM ještě nemusí být její konstanta inicializovaná.
function vyzOsa() {
  try {
    if (typeof osaProhlizi == 'function' && osaProhlizi() && typeof OSA != 'undefined') return OSA;
  } catch (e) {}
  return null;
}

// Jediné místo v souboru, které čte historii ekosystému (#55) nebo deterministickou historii časové osy (#57).
function vyzkumHistorie(klic, limit = 60) {
  const u = VYZ_UK_MAPA[klic];
  if (!u) return { body: [], udalosti: [], zdroj: 'zadny', jednotka: 's' };
  const tedVal = u.cti(EKO);
  const osa = vyzOsa();
  if (osa && isFinite(osa.den)) {
    const den = Math.max(0, Math.min(800, +osa.den || 0));
    try {
      const vz =
        typeof OSA_NAPOJENI == 'object' && typeof OSA_NAPOJENI.vzorky == 'function'
          ? OSA_NAPOJENI.vzorky(0, den)
          : null;
      if (Array.isArray(vz) && vz.length) {
        const body = [];
        for (let i = 0; i < vz.length; i++) {
          const r = vz[i];
          if (!r || r[0] > den + 1e-6) continue;
          if (u.histIdx >= 0 && r.length > u.histIdx) body.push([r[0], r[u.histIdx]]);
        }
        if (!body.length) body.push([den, tedVal]);
        else if (body[body.length - 1][0] < den - 1e-6) body.push([den, tedVal]);
        while (body.length > limit) body.shift();
        return { body, udalosti: [], zdroj: 'den', den, jednotka: 'dny' };
      }
    } catch (e) {}
  }
  if (typeof ekoHistorie == 'function' && u.histIdx >= 0) {
    try {
      const h = ekoHistorie();
      if (h && Array.isArray(h.vzorky) && h.vzorky.length >= 2) {
        const od = Math.max(0, h.vzorky.length - limit),
          body = [];
        for (let i = od; i < h.vzorky.length; i++) {
          const r = h.vzorky[i];
          if (r && r.length > u.histIdx) body.push([r[0], r[u.histIdx]]);
        }
        if (body.length >= 2) {
          const tMin = body[0][0],
            tMax = body[body.length - 1][0];
          const udalosti = Array.isArray(h.udalosti)
            ? h.udalosti.filter((x) => x && x[0] >= tMin && x[0] <= tMax)
            : [];
          return { body, udalosti, zdroj: 'historie', jednotka: 'dny' };
        }
      }
    } catch (e) {}
  }
  const body = [];
  const n = Math.min(vyzZaloha.pocet, limit),
    start = vyzZaloha.pocet - n;
  for (let i = start; i < vyzZaloha.pocet; i++) {
    const idx = (vyzZaloha.hlava + i) % VYZ_ZALOHA_MAX;
    body.push([vyzZaloha.t[idx], vyzZaloha.v[klic][idx]]);
  }
  if (!body.length) body.push([T || 0, tedVal]);
  return { body, udalosti: [], zdroj: 'zive', jednotka: 's' };
}

const VYZ_ZASAH_VELICINA = { k: 'koraly', r: 'rasy', p: 'plankton', h: 'ryby', z: 'ziviny', kal: 'zakal', hl: 'hl', a: '', s: '', zp: '' };

function vyzCilZmena(klic, pr) {
  if (!pr) return [null, 0];
  switch (klic) {
    case 'k': return [e01(pr.koraly.cil), pr.koraly.zmena];
    case 'r': return [e01(pr.rasy.cil, 0.06, 0.97), pr.rasy.zmena];
    case 'p': return [e01(pr.plankton.cil), pr.plankton.zmena];
    case 'h': return [e01(pr.ryby.cil), pr.ryby.zmena];
    case 'z': return [e01(pr.ziviny.cil), pr.ziviny.zmena];
    case 'a': return [e01(pr.sasanka.cil), pr.sasanka.zmena];
    case 's': return [e01(pr.sytost.cil), pr.sytost.zmena];
    case 'kal': return [e01(pr.zakal.cil), pr.zakal.zmena];
    case 'hl': return [e01(pr.hlina.cil), pr.hlina.zmena];
    case 'zp': return [e01(pr.zpustlost.cil), pr.zpustlost.zmena];
  }
  return [null, 0];
}

function vyzSmerZasahu(klic, e, v, typ, pric) {
  const prBez = typeof ekoPriciny == 'function' ? ekoPriciny({ ...e, zas: (e.zas || []).filter((q) => q.typ != typ) }, v) : null;
  if (!prBez || !pric) return '-';
  const [c0, z0] = vyzCilZmena(klic, pric),
    [c1, z1] = vyzCilZmena(klic, prBez);
  const d = Math.abs(z0 - z1) > 1e-7 ? z0 - z1 : (c0 ?? 0) - (c1 ?? 0);
  return d >= 0 ? '+' : '-';
}

// ---------- výpočet příčin a trendu přímo z rovnic ekosystému (včetně zásahů #60)
function vyzkumVysvetleni(klic) {
  const e = EKO,
    osa = vyzOsa();
  let v = ekoVstup();
  if (osa && typeof osaVstupProDen == 'function') {
    v = osaVstupProDen(osa.den);
    if (typeof zasahDoVstupu == 'function' && e && Array.isArray(e.zas) && e.zas.length) v = zasahDoVstupu(v, e);
  }
  const R = ekoRas(e),
    zp = e.zp,
    tx = vyzT().vysv[klic] || {},
    pric = typeof ekoPriciny == 'function' ? ekoPriciny(e, v) : null;
  let hodnota = VYZ_UK_MAPA[klic] ? VYZ_UK_MAPA[klic].cti(e) : 0,
    cil = null,
    zmena = 0;
  const duvody = [];
  const pridej = (zn, text) => {
    if (text) duvody.push([zn, text]);
  };

  if (klic == 'k') {
    const ocPodil = e.oc.reduce((a, b) => a + (b || 0), 0) / 50,
      jzSoucet = e.jz.reduce((a, q) => a + q[9], 0),
      kt =
        pric && pric.koraly
          ? pric.koraly.cil
          : 0.25 * (1 - 0.5 * zp) +
            0.75 *
              (0.3 + 0.7 * v.sv) *
              (1 - 0.85 * eS(0.45, 0.82, R)) *
              (1 - 0.45 * e.kal) *
              (0.62 + 0.38 * e.h) *
              (1 - 0.6 * zp) *
              (1 - 0.4 * e.hl * (1 - ocPodil)) *
              (1 - 0.22 * eS(0.6, 0.95, e.p)) *
              (1 - 0.018 * jzSoucet);
    cil = e01(kt);
    zmena = (cil - e.k) * (cil > e.k ? 0.24 : 0.13);
    if (R > 0.46) pridej('-', tx.rasy);
    if (e.zp > 0.15) pridej('-', tx.zpustlost);
    if (e.kal > 0.15) pridej('-', tx.zakal);
    if (e.hl > 0.12) pridej('-', tx.hlina);
    if (v.sv < 0.55) pridej('-', tx.svetloMalo);
    else pridej('+', tx.svetloDobre);
    if (e.p > 0.65) pridej('-', tx.plankton);
    if (jzSoucet > 0.4) pridej('-', tx.jizvy);
    if (e.h > 0.75) pridej('+', tx.ryby);
  } else if (klic == 'r') {
    let rust = 0,
      okus = 0;
    if (pric && pric.rasy) {
      rust = pric.rasy.rust;
      okus = -pric.rasy.okusovani;
      zmena = pric.rasy.zmena;
      cil = e01(pric.rasy.cil, 0.06, 0.97);
    } else {
      for (let i = 0; i < e.r.length; i++) {
        const g =
          0.5 *
          (1 - 0.035 * i) *
          (0.5 + 0.5 * v.sv) *
          (0.35 + 1.1 * e.z) *
          (1 - 0.4 * e.kal) *
          (1 + 0.18 * (v.rok || 0)) *
          (1 + 1.2 * zp);
        rust += g * e.r[i] * (1 - e.r[i]);
        okus += e.r[i] * 0.215 * e.h * (0.55 + 0.45 * e.n.b);
      }
      rust /= e.r.length;
      okus /= e.r.length;
      zmena = rust - okus;
      const gPrum =
        0.5 * 0.8075 * (0.5 + 0.5 * v.sv) * (0.35 + 1.1 * e.z) * (1 - 0.4 * e.kal) * (1 + 0.18 * (v.rok || 0)) * (1 + 1.2 * zp);
      const sPrum = 0.215 * e.h * (0.55 + 0.45 * e.n.b);
      cil = e01(gPrum > 1e-4 ? 1 - sPrum / gPrum : 0.06, 0.06, 0.97);
    }
    pridej('+', tx.rust);
    if (zp > 0.15) pridej('+', tx.zpustlost);
    pridej('-', tx.spasani);
    if (e.kal > 0.2) pridej('-', tx.zakal);
  } else if (klic == 'p') {
    cil =
      pric && pric.plankton
        ? e01(pric.plankton.cil)
        : e01(
            (0.08 + 0.95 * e.z * (0.4 + 0.6 * v.sv) + 0.22 * v.bour - 0.04 * e.h * (e.n.c + e.n.a)) * (1 + 0.15 * (v.rok || 0)) +
              0.35 * zp,
          );
    zmena = 0.6 * (cil - e.p);
    pridej('+', tx.ziviny);
    if (v.bour > 0.15) pridej('+', tx.boure);
    if (zp > 0.15) pridej('+', tx.zpustlost);
    pridej('-', tx.hejna);
  } else if (klic == 'h') {
    const ht = pric && pric.ryby ? pric.ryby.cil : (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, zp));
    cil = e01(ht);
    zmena = pric && pric.ryby ? pric.ryby.zmena : (cil - e.h) * (cil > e.h ? 0.55 : 0.2);
    pridej(e.k >= 0.6 ? '+' : '-', e.k >= 0.6 ? tx.koraly : tx.koralySlabe);
    pridej(e.s >= 0.45 ? '+' : '-', e.s >= 0.45 ? tx.sytost : tx.hlad);
    if (zp > 0.2) pridej('-', tx.zpustlost);
  } else if (klic == 'z') {
    const pritok = pric && pric.ziviny ? pric.ziviny.doplnovani : 0.07 + 0.03 * e.s + 0.24 * v.bour,
      odtokK = pric && pric.ziviny ? pric.ziviny.odtok : 0.12 + 0.25 * R;
    cil = e01(pritok / odtokK);
    zmena = pritok - e.z * odtokK;
    pridej('+', tx.pritok);
    if (v.bour > 0.15) pridej('+', tx.boure);
    pridej('-', tx.spotreba);
  } else if (klic == 'a') {
    const at = pric && pric.sasanka ? pric.sasanka.cil : 0.3 + 0.7 * (v.klaun ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k);
    cil = e01(at);
    zmena = pric && pric.sasanka ? pric.sasanka.zmena : 0.35 * (cil - e.a);
    pridej(v.klaun ? '+' : '-', v.klaun ? tx.klauni : tx.bezKlaunu);
    pridej(e.k >= 0.6 ? '+' : '-', tx.koraly);
  } else if (klic == 's') {
    const st = pric && pric.sytost ? pric.sytost.cil : 0.1 + 0.18 * R + 0.08 * e.p;
    cil = e01(st);
    zmena = pric && pric.sytost ? pric.sytost.zmena : 0.22 * (cil - e.s);
    pridej('+', tx.prirodni);
    if (e.s > cil + 0.08) pridej('+', tx.krmeni);
  } else if (klic == 'kal') {
    cil = pric && pric.zakal ? e01(pric.zakal.cil) : e01(v.bour);
    zmena = pric && pric.zakal ? pric.zakal.zmena : (cil - e.kal) * (cil > e.kal ? 2.5 : 1.1);
    if (v.bour > 0.1) pridej('+', tx.boure);
    else if (!((v.splach || 0) > 0.1)) pridej('-', tx.klid);
  } else if (klic == 'hl') {
    const kh = e.kh || 0;
    zmena = pric && pric.hlina ? pric.hlina.zmena : 0.9 * kh * (1 - e.hl) - 0.1 * e.hl;
    cil = pric && pric.hlina ? e01(pric.hlina.cil) : kh > 0.02 ? e01((0.9 * kh) / (0.9 * kh + 0.1)) : 0;
    pridej(kh > 0.05 || (v.des || 0) > 0.1 ? '+' : '-', kh > 0.05 || (v.des || 0) > 0.1 ? tx.dest : tx.cisteni);
  } else if (klic == 'zp') {
    zmena = pric && pric.zpustlost ? pric.zpustlost.zmena : e.pe < 0.06 ? 1 / 30 : e.pe > 0.2 ? -1 / 6 : 0;
    cil = pric && pric.zpustlost ? e01(pric.zpustlost.cil) : e.pe < 0.06 ? 1 : e.pe > 0.2 ? 0 : e.zp;
    pridej(e.pe > 0.15 ? '-' : '+', e.pe > 0.15 ? tx.pece : tx.bezPece);
  }

  if (pric) {
    const cm = vyzCilZmena(klic, pric);
    if (cm[0] !== null && isFinite(cm[0])) cil = cm[0];
    if (isFinite(cm[1])) zmena = cm[1];
  }

  // Zásahy (#60) pojmenujeme jako příčinu a jejich směr spočítáme stejným modelem bez daného zásahu
  const velZas = VYZ_ZASAH_VELICINA[klic] || '';
  if (velZas && typeof zasahVysvetleni == 'function' && e && Array.isArray(e.zas) && e.zas.length) {
    const zv = zasahVysvetleni(e, velZas);
    for (const p of zv.priciny || []) {
      if (!p.aktivni) continue;
      duvody.unshift([vyzSmerZasahu(klic, e, v, p.typ, pric), p.popis]);
    }
  }

  const trend = zmena > 0.004 ? 'nahoru' : zmena < -0.004 ? 'dolu' : 'stal';
  return {
    hodnota,
    cil,
    zmena,
    trend,
    shrnuti: tx[trend] || '',
    duvody: duvody.slice(0, 4),
  };
}

// ---------- styly pro přepínač režimu v menu i celý HUD režimu Výzkum
const VYZKUM_CSS = `#p_rez_bar{flex:none;padding:0 20px 8px}#p_rez_bar:empty{display:none}#pt[data-s=more] #p_rez_bar{padding-top:4px}
#p_rez{height:40px!important}#p_rez span{height:32px!important}
@media(max-width:359px){#p_rez_bar{padding:0 12px 8px}}
@media(max-height:480px){#p_rez_bar{padding-bottom:6px}#p_rez{height:36px!important}#p_rez span{height:28px!important}}
#vyzkum,#vyz-graf{--pena:#f0fafc;--tlum:rgba(226,244,248,.82);--zluta:#ffd23f;--sklo:rgba(4,24,38,.80);--sklo2:rgba(5,28,44,.88);--ram:rgba(218,244,250,.24);--klid:cubic-bezier(.22,.9,.24,1);}
#vyzkum{position:fixed;inset:0;z-index:8;pointer-events:none;color:var(--pena);font:14px/19px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
[data-roz=bok].bok-panel #vyzkum{right:var(--panel-w,384px)}
.duo #vyzkum{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#vyzkum[hidden],#vyzkum [hidden]{display:none!important}
#vyzkum *{box-sizing:border-box}
#vyzkum button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
#vyzkum :focus-visible{outline:2px solid var(--zluta);outline-offset:2px}
/* vrstva značek zvířat */
#vyz-znacky{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.vyz-zn{position:absolute;left:0;top:0;width:36px;height:36px;will-change:transform,opacity;pointer-events:none;margin-left:-18px;margin-top:-18px}
.vyz-zn-kruh{position:relative;display:block;width:36px;height:36px;filter:drop-shadow(0 2px 6px rgba(0,8,16,.55))}
.vyz-zn-kruh>svg{display:block;width:36px;height:36px}
.vyz-zn-kruh .vyz-zn-ik{position:absolute;left:9px;top:9px;width:18px;height:18px;display:block}
.vyz-zn-stitek{position:absolute;top:50%;left:42px;transform:translateY(-50%);display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:rgba(4,24,38,.86);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);border:1px solid rgba(218,244,250,.28);box-shadow:0 2px 10px rgba(0,10,18,.42);font-size:12px;line-height:15px;font-weight:600;white-space:nowrap;color:#f4fcff;text-shadow:0 1px 2px rgba(0,0,0,.65);font-variant-numeric:tabular-nums}
.vyz-zn[data-vlevo="1"] .vyz-zn-stitek{left:auto;right:42px}
.vyz-zn-stitek i{font-style:normal;color:rgba(218,244,248,.82);font-weight:500}
/* horní souhrn a vysouvací graf */
#vyz-vrch{position:absolute;top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#vyz-den{max-width:100%;padding:3px 10px;border-radius:999px;background:var(--sklo);-webkit-backdrop-filter:blur(18px) saturate(1.35);backdrop-filter:blur(18px) saturate(1.35);border:1px solid var(--ram);box-shadow:0 4px 16px rgba(0,12,24,.34);font-size:11.5px;line-height:15px;font-weight:600;color:var(--pena);text-shadow:0 1px 2px rgba(0,0,0,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
#vyz-souhrn{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;max-width:440px;pointer-events:auto}
#vyz-souhrn button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;min-width:0;min-height:46px;padding:6px 10px;border-radius:14px;background:var(--sklo);-webkit-backdrop-filter:blur(18px) saturate(1.35);backdrop-filter:blur(18px) saturate(1.35);border:1px solid var(--ram);box-shadow:0 4px 16px rgba(0,12,24,.34),inset 0 1px 0 rgba(240,252,255,.16);text-align:left;transition:background-color .18s,border-color .18s,transform .18s var(--klid)}
#vyz-souhrn button:active{transform:scale(.96)}
#vyz-souhrn button[aria-expanded=true]{background:rgba(12,52,72,.92);border-color:var(--zluta)}
#vyz-souhrn .vyz-jm{font-size:11px;line-height:14px;color:var(--tlum);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-shadow:0 1px 2px rgba(0,0,0,.45)}
#vyz-souhrn .vyz-ho{display:flex;align-items:baseline;gap:4px;min-width:0;font-size:15px;line-height:19px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.5)}
#vyz-souhrn .vyz-val{white-space:nowrap}
#vyz-souhrn .vyz-tr{flex:none;font-size:13px;line-height:1;font-weight:700}
.vyz-tr-ok{color:#7be6d4}.vyz-tr-var{color:#ff9a62}.vyz-tr-klid{color:rgba(218,244,248,.78)}
/* graf a vysvětlení */
#vyz-graf{width:100%;max-width:440px;max-height:calc(100vh - 150px);overflow:auto;scrollbar-width:none;padding:12px 14px 14px;border-radius:20px;background:var(--sklo2);-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4);border:1px solid var(--ram);box-shadow:0 14px 36px rgba(0,10,20,.48),inset 0 1px 0 rgba(240,252,255,.18);pointer-events:auto}
.duo #vyz-graf{max-height:calc(var(--vh) - 140px)}
#vyz-graf::-webkit-scrollbar{display:none}
.vyz-g-hl{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.vyz-g-hl-l{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0}
#vyz-g-nadpis{font-size:17px;line-height:22px;font-weight:700}
#vyz-g-cislo{font-size:17px;line-height:22px;font-weight:700;font-variant-numeric:tabular-nums}
#vyz-g-trend{font-size:12px;line-height:16px;font-weight:600;padding:2px 8px;border-radius:999px;background:rgba(218,244,250,.12)}
#vyz-g-zav{flex:none;width:36px;height:36px;margin:-4px -6px -4px 0;border-radius:50%;display:grid;place-items:center;font-size:20px;line-height:1;color:var(--tlum)}
#vyz-g-zav:active{background:rgba(218,244,250,.16)}
#vyz-g-volby{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;padding:2px 16px 8px 0;margin:0 -2px;-webkit-mask:linear-gradient(90deg,#000 90%,transparent);mask:linear-gradient(90deg,#000 90%,transparent)}
#vyz-g-volby::-webkit-scrollbar{display:none}
#vyz-g-volby button{flex:none;height:30px;padding:0 10px;border-radius:999px;font-size:12px;line-height:1;font-weight:600;background:rgba(218,244,250,.11);color:var(--tlum);white-space:nowrap}
#vyz-g-volby button[aria-pressed=true]{background:var(--pena);color:#062b3d}
#vyz-g-svg{display:block;width:100%;height:112px;border-radius:12px;background:rgba(2,14,24,.45)}
#vyz-g-osa{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:5px 2px 8px;font-size:11.5px;line-height:15px;color:var(--tlum)}
#vyz-g-shrnuti{margin:0 0 6px;font-size:13.5px;line-height:19px;font-weight:600;color:#f4fcff}
#vyz-g-duvody{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:12.5px;line-height:17px;color:var(--tlum)}
#vyz-g-duvody li{display:flex;align-items:flex-start;gap:7px}
#vyz-g-duvody b{flex:none;width:16px;text-align:center;font-weight:700}
/* vyhrazený slot pro časovou osu (#57); graf se v širokém rozložení přesouvá do #vyzkum-panel (src/layout.js) */
#vyzkum-panel #vyz-graf{width:100%;max-width:none;max-height:none;overflow:visible}
#vyzkum-panel #vyz-graf #vyz-g-zav{display:none}
#vyzkum-panel #vyz-g-svg{height:auto;aspect-ratio:320/112}
#vyzkum-osa{position:absolute;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:flex-end;pointer-events:none}
#vyzkum-osa>*{pointer-events:auto}
:is([data-zar=mac],[data-zar=ipad],[data-zar=android-velky],[data-zar=win],[data-zar=linux]) #vyzkum-osa{left:max(136px,calc(env(safe-area-inset-left) + 128px))}
:is([data-zar=iphone],[data-zar=android]) #vyzkum-osa{right:max(84px,calc(env(safe-area-inset-right) + 76px))}
[data-zar=duo] #vyzkum-osa{left:10px;right:10px;bottom:max(10px,env(safe-area-inset-bottom))}
@media(hover:hover){#vyz-souhrn button:hover{background:rgba(10,44,62,.88)}#vyz-g-zav:hover{background:rgba(218,244,250,.14)}#vyz-g-volby button:hover:not([aria-pressed=true]){background:rgba(218,244,250,.2)}}
@media(max-width:359px){#vyz-souhrn{gap:4px}#vyz-souhrn button{padding:5px 6px}#vyz-souhrn .vyz-ho{font-size:13.5px}}
@media(max-height:480px){#vyz-vrch{top:6px}#vyz-souhrn button{min-height:40px;padding:4px 8px}#vyz-graf{max-height:calc(100vh - 96px)}}
@media(prefers-reduced-motion:reduce){#vyzkum *,#p_rez::before{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){#vyz-souhrn button,#vyz-graf,.vyz-zn-stitek{background:#062434;-webkit-backdrop-filter:none;backdrop-filter:none;border-color:rgba(226,248,252,.45)}}`;

// ---------- stav režimu Výzkum a přepínač režimů
const VYZ_KLIDNE = typeof matchMedia == 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
let vyzRezim = 'utes',
  vyzPredFilmem = 'utes',
  vyzOtevreny = '',
  vyzPoslSpoustec = null,
  vyzDom = null,
  vyzStylPridan = false,
  vyzMenuPrepinac = null,
  vyzSouhrnT = 0,
  vyzVyberT = 0,
  vyzSiroky = false;

// Režim, který se smí zapamatovat. Film mezi ně nepatří: po něm se hráč vrací tam, kde byl
function vyzOsetriRezim(r) {
  return r == 'vyzkum' ? 'vyzkum' : 'utes';
}

function vyzkumRezim() {
  return vyzRezim;
}

// Bez alokací v každém snímku: 3 pevné sloty značek pro nejnaléhavější blízká zvířata
const VYZ_MAX_ZNACEK = 3;
const vyzSloty = Array.from({ length: VYZ_MAX_ZNACEK }, () => ({
  F: null,
  el: null,
  obl: null,
  ik: null,
  stitek: null,
  pot: '',
  sila: 0,
  stav: '',
  x: 0,
  y: 0,
  kryti: 0,
  vid: false,
  textKl: '',
  ikKl: '',
  barvaKl: '',
  oblKl: -1,
}));

// Opakovaně používaný seznam kandidátů při výběru značek (4× za vteřinu, bez zbytečných alokací)
const vyzKand = [];
let vyzKandN = 0;
function vyzPridejKand(F, pot, sila, skore, sx, sy, hejno) {
  let o = vyzKand[vyzKandN];
  if (!o) o = vyzKand[vyzKandN] = { F: null, pot: '', sila: 0, skore: 0, sx: 0, sy: 0, hejno: null };
  o.F = F;
  o.pot = pot;
  o.sila = sila;
  o.skore = skore;
  o.sx = sx;
  o.sy = sy;
  o.hejno = hejno;
  vyzKandN++;
}

// Promítnutí 3D bodu na CSS souřadnice plátna bez alokace; vrací true, pokud je bod před kamerou
const vyzProj = [0, 0, 0];
function vyzNaObrazovku(px, py, pz) {
  if (!VP) return false;
  const w = VP[3] * px + VP[7] * py + VP[11] * pz + VP[15];
  if (w <= 8) return false;
  const nx = (VP[0] * px + VP[4] * py + VP[8] * pz + VP[12]) / w,
    ny = (VP[1] * px + VP[5] * py + VP[9] * pz + VP[13]) / w;
  vyzProj[0] = (nx * 0.5 + 0.5) * PL.w;
  vyzProj[1] = (0.5 - ny * 0.5) * PL.h;
  vyzProj[2] = w;
  return true;
}

// Zákryt za korálem nebo skálou směrem ke kameře — čistě skalární výpočet bez alokací
function vyzZakryto(px, py, pz) {
  if (!OKO) return false;
  const vx = OKO[0] - px,
    vy = OKO[1] - py,
    vz = OKO[2] - pz,
    L = Math.hypot(vx, vy, vz);
  if (L < 4) return false;
  const invL = 1 / L,
    ux = vx * invL,
    uy = vy * invL,
    uz = vz * invL;
  // Průsečík paprsku s koulemi korálů (KUL z life.js)
  for (let i = 0; i < KUL.length; i++) {
    const k = KUL[i],
      mx = k[0] - px,
      my = k[1] - py,
      mz = k[2] - pz,
      proj = mx * ux + my * uy + mz * uz;
    if (proj <= 1.2 || proj >= L - 4) continue;
    const d2 = mx * mx + my * my + mz * mz - proj * proj,
      r = k[3] * 0.88;
    if (d2 < r * r) return true;
  }
  // Hrubá kontrola stěny skály (MZ) po krocích směrem k oku
  const maxT = Math.min(44, L - 4);
  for (let t = 3; t < maxT; t += 4.5) {
    if (MZ(px + ux * t, py + uy * t, pz + uz * t) < -0.15) return true;
  }
  return false;
}

// Nejsilnější potřeba zvířete (přímo z F.po bez alokace)
const vyzNejPot = { k: '', v: 0 };
function vyzZistiPotrebu(F) {
  const P = F.po;
  if (!P) {
    vyzNejPot.k = '';
    vyzNejPot.v = 0;
    return vyzNejPot;
  }
  if (P.chce && P[P.chce] > 0.05) {
    vyzNejPot.k = P.chce;
    vyzNejPot.v = P[P.chce];
    return vyzNejPot;
  }
  let bk = 'hlad',
    bv = P.hlad;
  if (P.strach > bv) {
    bk = 'strach';
    bv = P.strach;
  }
  if (P.unava > bv) {
    bk = 'unava';
    bv = P.unava;
  }
  if (P.paraziti > bv) {
    bk = 'paraziti';
    bv = P.paraziti;
  }
  if (F.maly && P.samota > bv) {
    bk = 'samota';
    bv = P.samota;
  }
  vyzNejPot.k = bk;
  vyzNejPot.v = bv;
  return vyzNejPot;
}

function vyzPoziceZvirete(F, cil) {
  const p = F.had && F.hl ? F.hl : F.p;
  cil[0] = p[0];
  cil[1] = p[1] + (F.had ? 2.6 : Math.min(3.4, (F.dl || 5) * 0.28));
  cil[2] = p[2];
}

// Výběr nejvýše tří zvířat podle blízkosti a naléhavosti potřeby
const vyzTmpP = [0, 0, 0];
function vyzkumVyberZvirata() {
  if (!VP || !OKO) return;
  vyzKandN = 0;
  const maxX = Math.min(PL.vw, PL.w) - 32,
    maxY = PL.vh - 54,
    minY = 66;
  const zkus = (F) => {
    if (!F || !F.po || F.mimo || F.chycen || F.odch || F.pryc || (F.had && F.skryta)) return;
    vyzPoziceZvirete(F, vyzTmpP);
    if (!vyzNaObrazovku(vyzTmpP[0], vyzTmpP[1], vyzTmpP[2])) return;
    const sx = vyzProj[0],
      sy = vyzProj[1];
    if (sx < 28 || sx > maxX || sy < minY || sy > maxY) return;
    const np = vyzZistiPotrebu(F);
    if (np.v < 0.2) return;
    const dist = Math.hypot(vyzTmpP[0] - OKO[0], vyzTmpP[1] - OKO[1], vyzTmpP[2] - OKO[2]),
      blizkost = Math.max(0, 1 - dist / 150),
      aktivni = F.po.chce == np.k ? 0.24 : 0,
      strachBonus = np.k == 'strach' ? 0.22 : 0,
      zakr = vyzZakryto(vyzTmpP[0], vyzTmpP[1], vyzTmpP[2]) ? -0.22 : 0.08;
    let drzi = 0;
    for (let i = 0; i < VYZ_MAX_ZNACEK; i++) if (vyzSloty[i].F === F) drzi = 0.16;
    const skore = np.v * 1.15 + blizkost * 0.65 + aktivni + strachBonus + zakr + drzi;
    vyzPridejKand(F, np.k, np.v, skore, sx, sy, F.hejno || null);
  };
  for (let i = 0; i < RYBY.length; i++) zkus(RYBY[i]);
  for (let j = 0; j < HEJNA.length; j++) {
    const S = HEJNA[j].F;
    for (let i = 0; i < S.length; i++) zkus(S[i]);
  }
  if (MUR) zkus(MUR);

  // Vybereme nejvýše 3 kandidáty s minimálním rozestupem na obrazovce a nejvýš 1 z jednoho hejna
  const vybrano = [];
  for (let k = 0; k < VYZ_MAX_ZNACEK; k++) {
    let nej = null;
    for (let i = 0; i < vyzKandN; i++) {
      const c = vyzKand[i];
      if (!c.F) continue;
      let kolize = false;
      for (let m = 0; m < vybrano.length; m++) {
        const v = vybrano[m];
        if (v.F === c.F || (c.hejno && v.hejno === c.hejno) || Math.hypot(v.sx - c.sx, v.sy - c.sy) < 74) {
          kolize = true;
          break;
        }
      }
      if (!kolize && (!nej || c.skore > nej.skore)) nej = c;
    }
    if (!nej) break;
    vybrano.push(nej);
  }

  // Zachovej stávající sloty pro zvířata, která zůstávají, aby jejich DOM uzly neblikaly
  const pouzito = [false, false, false];
  for (let i = 0; i < VYZ_MAX_ZNACEK; i++) {
    const sl = vyzSloty[i];
    let nalez = -1;
    for (let j = 0; j < vybrano.length; j++) if (!pouzito[j] && vybrano[j].F === sl.F) nalez = j;
    if (nalez >= 0) {
      pouzito[nalez] = true;
      sl.pot = vybrano[nalez].pot;
      sl.sila = vybrano[nalez].sila;
    } else {
      sl.F = null;
    }
  }
  for (let j = 0; j < vybrano.length; j++) {
    if (pouzito[j]) continue;
    for (let i = 0; i < VYZ_MAX_ZNACEK; i++) {
      if (!vyzSloty[i].F) {
        vyzSloty[i].F = vybrano[j].F;
        vyzSloty[i].pot = vybrano[j].pot;
        vyzSloty[i].sila = vybrano[j].sila;
        vyzSloty[i].kryti = 0;
        break;
      }
    }
  }
}

function vyzkumAktualizujZnacky(dt) {
  if (!vyzDom) return;
  const tx = vyzT(),
    klid = VYZ_KLIDNE.matches,
    krokAlfy = klid ? 1 : 1 - Math.exp(-dt * 9);
  for (let i = 0; i < VYZ_MAX_ZNACEK; i++) {
    const sl = vyzSloty[i],
      F = sl.F;
    if (!F || !F.po || F.mimo || F.chycen || F.odch || F.pryc || (F.had && F.skryta)) {
      if (sl.vid) {
        sl.vid = false;
        sl.el.hidden = true;
      }
      continue;
    }
    vyzPoziceZvirete(F, vyzTmpP);
    const vKam = vyzNaObrazovku(vyzTmpP[0], vyzTmpP[1], vyzTmpP[2]),
      sx = vyzProj[0],
      sy = vyzProj[1],
      mezX = Math.min(PL.vw, PL.w),
      vOkne = vKam && sx >= 24 && sx <= mezX - 24 && sy >= 56 && sy <= PL.vh - 30;
    if (!vOkne) {
      if (sl.vid) {
        sl.vid = false;
        sl.el.hidden = true;
      }
      continue;
    }
    const np = vyzZistiPotrebu(F);
    sl.pot = np.k || sl.pot || 'hlad';
    sl.sila = np.v;
    const zakr = vyzZakryto(vyzTmpP[0], vyzTmpP[1], vyzTmpP[2]),
      cilKryti = zakr ? 0.2 : 1;
    sl.kryti = sl.vid ? sl.kryti + (cilKryti - sl.kryti) * krokAlfy : cilKryti;
    if (!sl.vid) {
      sl.vid = true;
      sl.el.hidden = false;
    }
    // Pokud by štítek přetekl přes pravý okraj (nebo do pruhu Safari na Duu či pod panel), otoč ho vlevo od kruhu
    sl.el.dataset.vlevo = sx > mezX - 145 ? '1' : '0';
    sl.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
    sl.el.style.opacity = sl.kryti.toFixed(3);
    sl.el.dataset.zakryto = zakr ? '1' : '0';
    sl.el.dataset.potreba = sl.pot;
    sl.el.dataset.druh = F.had ? 'murena' : F.n;

    const meta = VYZ_POTREBY[sl.pot] || VYZ_POTREBY.hlad,
      proc = Math.round(sl.sila * 100),
      obl = Math.round(VYZ_OBVOD * (1 - e01(sl.sila)) * 10) / 10;
    if (sl.barvaKl != meta.barva) {
      sl.barvaKl = meta.barva;
      sl.obl.setAttribute('stroke', meta.barva);
      sl.ik.style.color = meta.barva;
    }
    if (sl.ikKl != sl.pot) {
      sl.ikKl = sl.pot;
      sl.ik.innerHTML = meta.ikona;
    }
    if (sl.oblKl != obl) {
      sl.oblKl = obl;
      sl.obl.setAttribute('stroke-dashoffset', obl);
    }
    const nazevPot = tx.potreby[sl.pot] || sl.pot,
      textKl = sl.pot + ':' + proc;
    if (sl.textKl != textKl) {
      sl.textKl = textKl;
      sl.stitek.innerHTML = `${nazevPot} <i>${proc}&nbsp;%</i>`;
      const druhJm = tx.druhy[F.had ? 'murena' : F.n] || F.n || '',
        stavJm = tx.stavy[F.po.stav] || '';
      sl.el.setAttribute('aria-label', `${druhJm}: ${nazevPot} ${proc} %${stavJm ? ', ' + stavJm : ''}`);
    }
  }
}

// ---------- vykreslení horního souhrnu a grafu s vysvětlením
function vyzTridaTrendu(klic, trend) {
  if (trend == 'stal') return 'vyz-tr-klid';
  const zle = VYZ_UK_MAPA[klic] && VYZ_UK_MAPA[klic].zle;
  const dobre = zle ? trend == 'dolu' : trend == 'nahoru';
  return dobre ? 'vyz-tr-ok' : 'vyz-tr-var';
}

function vyzkumDenPopis() {
  const osa = vyzOsa();
  return osa ? vyzT().denProhlizeni(Math.round(osa.den)) : '';
}

function vyzkumAktualizujSouhrn() {
  if (!vyzDom) return;
  const tx = vyzT(),
    popisDne = vyzkumDenPopis(),
    naOse = !!popisDne;
  if (vyzDom.den) {
    vyzDom.den.hidden = !naOse;
    vyzDom.den.textContent = popisDne;
  }
  if (vyzDom.souhrn) vyzDom.souhrn.setAttribute('aria-label', tx.souhrnLabel + (naOse ? ': ' + popisDne : ''));
  for (let i = 0; i < VYZ_HLAVNI.length; i++) {
    const k = VYZ_HLAVNI[i],
      b = vyzDom.souhrnTlacitka[k];
    if (!b) continue;
    const v = vyzkumVysvetleni(k),
      proc = Math.round(v.hodnota * 100),
      sipka = tx.trendSipka[v.trend],
      trText = tx.trend[v.trend],
      ukText = tx.ukazatele[k];
    b.querySelector('.vyz-jm').textContent = ukText.kr;
    b.querySelector('.vyz-val').textContent = proc + ' %';
    const tr = b.querySelector('.vyz-tr');
    tr.textContent = sipka;
    tr.className = 'vyz-tr ' + vyzTridaTrendu(k, v.trend);
    b.setAttribute('aria-label', `${ukText.n} ${proc} %, ${trText}`);
    b.setAttribute('aria-expanded', vyzOtevreny == k ? 'true' : 'false');
  }
  if (vyzOtevreny) vyzkumKresliGraf(vyzOtevreny);
}

function vyzkumKresliGraf(klic) {
  if (!vyzDom || !VYZ_UK_MAPA[klic]) return;
  const tx = vyzT(),
    u = VYZ_UK_MAPA[klic],
    ukText = tx.ukazatele[klic],
    v = vyzkumVysvetleni(klic),
    h = vyzkumHistorie(klic, 60),
    proc = Math.round(v.hodnota * 100),
    sipka = tx.trendSipka[v.trend],
    trText = tx.trend[v.trend];

  vyzDom.gNadpis.textContent = ukText.n;
  vyzDom.gCislo.textContent = proc + ' %';
  vyzDom.gTrend.textContent = `${sipka} ${trText}`;
  vyzDom.gTrend.className = vyzTridaTrendu(klic, v.trend);

  if (vyzDom.gVolby && vyzDom.gVolby.children)
    for (const b of vyzDom.gVolby.children) b.setAttribute('aria-pressed', b.dataset.k == klic ? 'true' : 'false');

  // SVG graf (320 × 112)
  const W = 320,
    H_ = 112,
    pl = 30,
    pr = 10,
    pt = 12,
    pb = 16,
    gw = W - pl - pr,
    gh = H_ - pt - pb,
    Y = (val) => pt + (1 - e01(val)) * gh;

  const body = h.body;
  let cesta = '',
    plocha = '',
    poslX = pl + gw,
    poslY = Y(v.hodnota);
  if (body.length >= 2) {
    const t0 = body[0][0],
      t1 = body[body.length - 1][0],
      span = Math.max(1e-5, t1 - t0);
    for (let i = 0; i < body.length; i++) {
      const x = pl + ((body[i][0] - t0) / span) * gw,
        y = Y(body[i][1]);
      cesta += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      poslX = x;
      poslY = y;
    }
    plocha = `${cesta}L${poslX.toFixed(1)} ${(pt + gh).toFixed(1)}L${pl} ${(pt + gh).toFixed(1)}Z`;
  } else {
    poslX = pl + gw * 0.5;
    poslY = Y(v.hodnota);
    cesta = `M${pl} ${poslY.toFixed(1)}L${pl + gw} ${poslY.toFixed(1)}`;
  }

  let cilSvg = '';
  if (v.cil !== null && isFinite(v.cil)) {
    const cy = Y(v.cil);
    cilSvg =
      `<line x1="${pl}" y1="${cy.toFixed(1)}" x2="${pl + gw}" y2="${cy.toFixed(1)}" stroke="rgba(255,210,63,.55)" stroke-width="1.2" stroke-dasharray="4 4"/>` +
      `<text x="${pl + gw - 2}" y="${Math.max(10, cy - 3).toFixed(1)}" text-anchor="end" fill="#ffd23f" font-size="9.5" font-weight="600">${tx.cil} ${Math.round(v.cil * 100)} %</text>`;
  }

  let udSvg = '';
  if (h.udalosti.length && body.length >= 2) {
    const t0 = body[0][0],
      span = Math.max(1e-5, body[body.length - 1][0] - t0);
    for (let i = 0; i < Math.min(20, h.udalosti.length); i++) {
      const ux = pl + ((h.udalosti[i][0] - t0) / span) * gw;
      udSvg += `<circle cx="${ux.toFixed(1)}" cy="${(pt + gh + 6).toFixed(1)}" r="2" fill="rgba(255,210,63,.75)"/>`;
    }
  }

  const gradId = 'vyz_gr';
  vyzDom.gSvg.innerHTML =
    `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${u.barva}" stop-opacity=".34"/><stop offset="1" stop-color="${u.barva}" stop-opacity=".02"/></linearGradient></defs>` +
    [0, 0.5, 1]
      .map((f) => {
        const y = Y(f).toFixed(1);
        return `<line x1="${pl}" y1="${y}" x2="${pl + gw}" y2="${y}" stroke="rgba(218,244,250,.12)" stroke-width="1"/><text x="${pl - 5}" y="${(+y + 3).toFixed(1)}" text-anchor="end" fill="rgba(218,244,248,.65)" font-size="9.5">${Math.round(f * 100)}</text>`;
      })
      .join('') +
    cilSvg +
    (plocha ? `<path d="${plocha}" fill="url(#${gradId})"/>` : '') +
    `<path d="${cesta}" fill="none" stroke="${u.barva}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${poslX.toFixed(1)}" cy="${poslY.toFixed(1)}" r="4.2" fill="${u.barva}" stroke="#041826" stroke-width="1.6"/>` +
    udSvg;

  if (h.zdroj == 'den') {
    const a = body.length ? Math.floor(body[0][0]) : Math.round(h.den),
      b = body.length ? Math.ceil(body[body.length - 1][0]) : Math.round(h.den);
    vyzDom.gOsa.textContent = tx.historieDen(Math.round(h.den), a, b);
  } else if (h.zdroj == 'historie' && body.length >= 2) {
    vyzDom.gOsa.textContent = tx.historieDny(Math.floor(body[0][0]), Math.ceil(body[body.length - 1][0]));
  } else if (body.length >= 2) {
    const sek = Math.max(1, Math.round(body[body.length - 1][0] - body[0][0]));
    vyzDom.gOsa.textContent = tx.historieZive(sek);
  } else {
    vyzDom.gOsa.textContent = tx.historieSbira;
  }

  vyzDom.gShrnuti.textContent = v.shrnuti;
  vyzDom.gDuvody.innerHTML = v.duvody
    .map(
      ([zn, t]) =>
        `<li><b class="${zn == '+' ? 'vyz-tr-ok' : 'vyz-tr-var'}" aria-hidden="true">${zn == '+' ? '+' : '−'}</b><span>${t}</span></li>`,
    )
    .join('');
}

// Volá časová osa (#57) při každé změně dne: ukazatele, značka dne i otevřený graf se hned obnoví.
function vyzkumObnov() {
  if (!vyzDom || vyzRezim != 'vyzkum') return;
  vyzkumAktualizujSouhrn();
}

function vyzkumOtevriGraf(klic, spoustec = null) {
  if (!vyzDom || !VYZ_UK_MAPA[klic]) return;
  if (PL.roz === 'bok') {
    vyzOtevreny = klic;
    if (spoustec) vyzPoslSpoustec = spoustec;
    vyzDom.graf.hidden = false;
    vyzkumAktualizujSouhrn();
    return;
  }
  if (vyzOtevreny == klic && !vyzDom.graf.hidden) {
    vyzkumZavriGraf();
    return;
  }
  vyzOtevreny = klic;
  if (spoustec) vyzPoslSpoustec = spoustec;
  vyzDom.graf.hidden = false;
  vyzkumAktualizujSouhrn();
}

function vyzkumZavriGraf(vratFokus = false) {
  if (!vyzDom) return;
  vyzOtevreny = '';
  vyzDom.graf.hidden = true;
  for (const k of VYZ_HLAVNI)
    if (vyzDom.souhrnTlacitka[k]) vyzDom.souhrnTlacitka[k].setAttribute('aria-expanded', 'false');
  if (vratFokus && vyzPoslSpoustec && typeof vyzPoslSpoustec.focus == 'function') vyzPoslSpoustec.focus();
}

// Při širokém rozložení žije graf v panelu vedle útesu, v úzkém je zase vysouvacím grafem pod souhrnem.
function vyzPanelEl() {
  return typeof document != 'undefined' ? document.getElementById('vyzkum-panel') : null;
}
function vyzPrispusobRozlozeni(prvni = false) {
  if (!vyzDom) return;
  const panel = vyzPanelEl(),
    siroky = PL.roz === 'bok';
  if (siroky && panel && vyzDom.graf && typeof panel.append == 'function') {
    if (vyzDom.graf.parentNode !== panel) panel.append(vyzDom.graf);
    if (!vyzOtevreny) vyzOtevreny = 'k';
    vyzDom.graf.hidden = false;
    if (typeof bokSerad == 'function') bokSerad();
    if (!prvni) vyzkumAktualizujSouhrn();
  } else if (vyzDom.graf && vyzDom.vrch && typeof vyzDom.vrch.append == 'function') {
    if (vyzDom.graf.parentNode !== vyzDom.vrch) vyzDom.vrch.append(vyzDom.graf);
    if ((prvni || vyzSiroky) && vyzOtevreny) vyzkumZavriGraf(false);
  }
  vyzSiroky = siroky;
}

// ---------- vytvoření DOM vrstev (jen když existuje menu nebo je zapnutý režim Výzkum)
function vyzPridejStyl() {
  if (vyzStylPridan) return;
  vyzStylPridan = true;
  const st = document.createElement('style');
  st.textContent = VYZKUM_CSS;
  document.head.append(st);
}

function vyzPostavDom() {
  if (vyzDom) return;
  vyzPridejStyl();
  const tx = vyzT(),
    koren = document.createElement('div');
  koren.id = 'vyzkum';
  koren.hidden = vyzRezim != 'vyzkum';
  koren.innerHTML =
    `<div id="vyz-znacky" role="region" aria-label="${tx.znackyLabel}"></div>` +
    `<div id="vyz-vrch" data-vyz-vrch>` +
    `<div id="vyz-den" role="status" hidden></div>` +
    `<div id="vyz-souhrn" role="region" aria-label="${tx.souhrnLabel}">` +
    VYZ_HLAVNI.map(
      (k) =>
        `<button type="button" data-k="${k}" aria-expanded="false" aria-controls="vyz-graf"><span class="vyz-jm">${tx.ukazatele[k].kr}</span><span class="vyz-ho"><span class="vyz-val">—</span><span class="vyz-tr" aria-hidden="true">→</span></span></button>`,
    ).join('') +
    `</div>` +
    `<section id="vyz-graf" role="region" aria-label="${tx.grafLabel}" hidden>` +
    `<div class="vyz-g-hl"><div class="vyz-g-hl-l"><span id="vyz-g-nadpis"></span><span id="vyz-g-cislo"></span><span id="vyz-g-trend"></span></div><button type="button" id="vyz-g-zav" aria-label="${tx.zavrit}">×</button></div>` +
    `<div id="vyz-g-volby" role="group" aria-label="${tx.vyberUkazatel}">${VYZ_UKAZATELE.map(
      (u) => `<button type="button" data-k="${u.k}" aria-pressed="false">${tx.ukazatele[u.k].kr}</button>`,
    ).join('')}</div>` +
    `<svg id="vyz-g-svg" viewBox="0 0 320 112" aria-hidden="true"></svg>` +
    `<div id="vyz-g-osa"></div>` +
    `<p id="vyz-g-shrnuti"></p>` +
    `<ul id="vyz-g-duvody"></ul>` +
    `</section>` +
    `</div>` +
    `<div id="vyzkum-osa"></div>`;
  document.body.append(koren);

  const znacky = koren.querySelector('#vyz-znacky');
  for (let i = 0; i < VYZ_MAX_ZNACEK; i++) {
    const el = document.createElement('div');
    el.className = 'vyz-zn';
    el.hidden = true;
    el.innerHTML =
      `<span class="vyz-zn-kruh" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="rgba(4,24,38,.82)"/><circle cx="18" cy="18" r="14" fill="none" stroke="rgba(218,244,250,.22)" stroke-width="2.8"/><circle class="vyz-obl" cx="18" cy="18" r="14" fill="none" stroke="#ffbe55" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="${VYZ_OBVOD.toFixed(1)}" stroke-dashoffset="${VYZ_OBVOD.toFixed(1)}" transform="rotate(-90 18 18)"/></svg><svg class="vyz-zn-ik" viewBox="0 0 24 24"></svg></span>` +
      `<span class="vyz-zn-stitek"></span>`;
    znacky.append(el);
    vyzSloty[i].el = el;
    vyzSloty[i].obl = el.querySelector('.vyz-obl');
    vyzSloty[i].ik = el.querySelector('.vyz-zn-ik');
    vyzSloty[i].stitek = el.querySelector('.vyz-zn-stitek');
  }

  const souhrn = koren.querySelector('#vyz-souhrn'),
    graf = koren.querySelector('#vyz-graf'),
    osaSlot = koren.querySelector('#vyzkum-osa'),
    souhrnTlacitka = {};
  for (const b of souhrn.querySelectorAll('button[data-k]')) {
    const k = b.dataset.k;
    souhrnTlacitka[k] = b;
    b.onclick = () => vyzkumOtevriGraf(k, b);
  }
  const gVolby = graf.querySelector('#vyz-g-volby');
  for (const b of gVolby.querySelectorAll('button[data-k]')) {
    b.onclick = () => {
      vyzOtevreny = b.dataset.k;
      vyzkumAktualizujSouhrn();
    };
  }
  graf.querySelector('#vyz-g-zav').onclick = () => vyzkumZavriGraf(true);

  // Dotyky a kolečko nad souhrnem, grafem nebo vloženými nástroji nekrmí ryby ani neposouvají stěnu
  const zastav = (el, jenPotomci) => {
    for (const ev of ['pointerdown', 'wheel', 'keydown'])
      el.addEventListener(ev, (e) => {
        if (jenPotomci && e.target === el) return;
        e.stopPropagation();
      });
    for (const ev of ['pointermove', 'pointerup', 'pointercancel'])
      el.addEventListener(ev, (e) => {
        if (jenPotomci && e.target === el) return;
        if (!dr) e.stopPropagation();
      });
  };
  zastav(souhrn, false);
  zastav(graf, false);
  zastav(osaSlot, true);

  addEventListener(
    'keydown',
    (e) => {
      if (
        e.key == 'Escape' &&
        !e.repeat &&
        vyzRezim == 'vyzkum' &&
        vyzOtevreny &&
        !graf.hidden &&
        graf.parentNode === vyzDom.vrch
      ) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        vyzkumZavriGraf(true);
      }
    },
    true,
  );

  vyzDom = {
    koren,
    vrch: koren.querySelector('[data-vyz-vrch]'),
    den: koren.querySelector('#vyz-den'),
    souhrn,
    souhrnTlacitka,
    graf,
    gNadpis: graf.querySelector('#vyz-g-nadpis'),
    gCislo: graf.querySelector('#vyz-g-cislo'),
    gTrend: graf.querySelector('#vyz-g-trend'),
    gVolby,
    gSvg: graf.querySelector('#vyz-g-svg'),
    gOsa: graf.querySelector('#vyz-g-osa'),
    gShrnuti: graf.querySelector('#vyz-g-shrnuti'),
    gDuvody: graf.querySelector('#vyz-g-duvody'),
    osaSlot,
  };
}

// Přepínač tří režimů nahoře v menu. Film se jen přehraje, režim se po něm vrátí
function vyzSynchronizujPrepinac() {
  if (!vyzMenuPrepinac) return;
  const vstupy = [...vyzMenuPrepinac.querySelectorAll('input[name=p_rez]')];
  let idx = vstupy.findIndex((x) => x.value == vyzRezim);
  if (idx < 0) idx = 0;
  for (let i = 0; i < vstupy.length; i++) vstupy[i].checked = vstupy[i].value == vyzRezim;
  vyzMenuPrepinac.style.setProperty('--i', String(idx));
}

function vyzPostavPrepinac() {
  const bar = document.getElementById('p_rez_bar');
  if (!bar) return;
  vyzPridejStyl();
  const tx = vyzT();
  bar.innerHTML =
    `<div class="vy" id="p_rez" role="radiogroup" aria-label="${tx.rezimLabel}" style="--n:3">` +
    `<label data-rezim="utes"><input type="radio" name="p_rez" value="utes"><span>${tx.rezimy.utes}</span></label>` +
    `<label data-rezim="vyzkum"><input type="radio" name="p_rez" value="vyzkum"><span>${tx.rezimy.vyzkum}</span></label>` +
    `<label data-rezim="film"><input type="radio" name="p_rez" value="film"><span>${tx.rezimy.film}</span></label>` +
    `</div>`;
  vyzMenuPrepinac = document.getElementById('p_rez');
  vyzMenuPrepinac.onchange = () => {
    const vybr = vyzMenuPrepinac.querySelector('input:checked');
    if (!vybr) return;
    if (vybr.value == 'film') REZISER.spust();
    else vyzkumNastavRezim(vybr.value, true);
  };
  vyzSynchronizujPrepinac();
}

// Volá režisér (src/director.js) před odložením útesu a po jeho návratu. NAS.rezim se nemění, film se tedy nikdy neuloží
let vyzFilmZMenu = false;
function vyzkumFilmZacal() {
  const pn = document.getElementById('pn');
  vyzFilmZMenu = !!pn && pn.dataset.z == '0';
  menuZavri();
  if (osaProhlizi()) osaNavrat(); // film odkládá živý útes, ne prohlížený den
  creatureClose();
  vyzPredFilmem = vyzRezim;
  vyzPouzijRezim('film');
}
function vyzkumFilmSkoncil() {
  vyzPouzijRezim(vyzPredFilmem);
  if (vyzFilmZMenu) document.getElementById('pb').focus({ preventScroll: true });
  vyzFilmZMenu = false;
}

function vyzkumNastavRezim(novy, ulozit = true) {
  const r = vyzOsetriRezim(novy);
  NAS.rezim = r;
  vyzPouzijRezim(r);
  if (ulozit && PANEL) {
    try {
      localStorage.setItem('utes-panel', JSON.stringify(NAS));
    } catch (e) {}
  }
}

function vyzPouzijRezim(r) {
  vyzRezim = r;
  document.documentElement.dataset.rezim = r;
  if (r == 'vyzkum') {
    vyzPostavDom();
    vyzDom.koren.hidden = false;
    vyzPrispusobRozlozeni(true);
    if (typeof bokVyzkumZap == 'function') bokVyzkumZap();
    vyzkumZaznam(T || 0, true);
    vyzkumVyberZvirata();
    vyzkumAktualizujSouhrn();
    vyzkumAktualizujZnacky(1);
    vyzSouhrnT = 0;
    vyzVyberT = 0;
  } else if (vyzDom) {
    vyzkumZavriGraf(false);
    if (vyzDom.graf && vyzDom.vrch && vyzDom.graf.parentNode !== vyzDom.vrch && typeof vyzDom.vrch.append == 'function')
      vyzDom.vrch.append(vyzDom.graf);
    vyzDom.koren.hidden = true;
    if (typeof bokVyzkumVyp == 'function') bokVyzkumVyp();
    for (let i = 0; i < VYZ_MAX_ZNACEK; i++) {
      vyzSloty[i].F = null;
      vyzSloty[i].vid = false;
      if (vyzSloty[i].el) vyzSloty[i].el.hidden = true;
    }
  }
  vyzSynchronizujPrepinac();
  if (typeof CustomEvent == 'function' && typeof dispatchEvent == 'function')
    dispatchEvent(new CustomEvent('utes-rezim', { detail: { rezim: r } }));
}

addEventListener('resize', () => {
  if (vyzRezim == 'vyzkum' && vyzDom) vyzPrispusobRozlozeni(false);
});
addEventListener('orientationchange', () => {
  if (vyzRezim == 'vyzkum' && vyzDom) vyzPrispusobRozlozeni(false);
});

// Krok z hlavní smyčky (src/life.js): mimo režim Výzkum se vrací hned na prvním řádku
function vyzkumKrok(dt) {
  if (vyzRezim != 'vyzkum') return;
  if (!vyzOsa()) vyzkumZaznam(T || 0, false);
  vyzVyberT += dt;
  if (vyzVyberT >= 0.25) {
    vyzVyberT = 0;
    vyzkumVyberZvirata();
  }
  vyzkumAktualizujZnacky(dt);
  vyzSouhrnT += dt;
  if (vyzSouhrnT >= 0.5) {
    vyzSouhrnT = 0;
    vyzkumAktualizujSouhrn();
  }
}

// Inicializace po načtení panelu: #vyzkum má přednost, jinak platí zapamatovaný režim z utes-panel
{
  const zAdresy = H.get('rezim') || (H.has('vyzkum') ? 'vyzkum' : '');
  const pocatecni = zAdresy ? vyzOsetriRezim(zAdresy) : PANEL ? vyzOsetriRezim(NAS.rezim) : 'utes';
  if (PANEL) {
    vyzPostavPrepinac();
    vyzPostavDom();
  }
  if (pocatecni != 'utes') vyzkumNastavRezim(pocatecni, false);
  else {
    vyzRezim = 'utes';
    NAS.rezim = 'utes';
    document.documentElement.dataset.rezim = 'utes';
    vyzSynchronizujPrepinac();
  }
}
