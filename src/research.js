// ---------- Research mode: the mode switch, the upper summary with trends, a graph with an explanation, marks of needs on animals
// and a reserved slot #research-timeline (timeline). src/layout.js owns the panel #research-panel (beside the reef or as a bottom sheet).
// In the Reef mode nothing extra runs and the picture stays exactly the same as before.

// All visible texts together (cs/en) for a future move to src/texts.js
const RESEARCH_TEXTS = {
  cs: {
    modeLabel: 'Režim zobrazení',
    modes: { reef: 'Útes', research: 'Výzkum', film: 'Film' },
    summaryLabel: 'Přehled stavu útesu',
    graphLabel: 'Graf a vysvětlení ukazatele',
    pickIndicator: 'Vybrat ukazatel',
    closeLabel: 'Zavřít graf',
    target: 'Cíl',
    trend: { upward: 'Stoupá', downward: 'Klesá', steady: 'Ustáleno' },
    trendArrow: { upward: '↗', downward: '↘', steady: '→' },
    historyCollects: 'Graf se teprve začíná plnit.',
    historyDays: (a, b) => `Průběh ve dnech ${a}–${b}`,
    historyDay: (d, a, b) => `${d}. den · průběh ve dnech ${a}–${b}`,
    browsedDay: (d) => `Prohlížíš ${d}. den · hodnoty z tohoto dne`,
    historyLive: (s) => `Živý záznam za posledních ${s} s`,
    markersLabel: 'Potřeby nejbližších zvířat',
    indicators: {
      k: { n: 'Korály', short: 'Korály', description: 'Zdraví a pokrytí korálů' },
      r: { n: 'Řasy', short: 'Řasy', description: 'Kolik řas roste na skále' },
      p: { n: 'Plankton', short: 'Plankton', description: 'Kolik planktonu je ve vodě' },
      h: { n: 'Ryby na útesu', short: 'Ryby', description: 'Kolik ryb na útesu žije' },
      z: { n: 'Živiny', short: 'Živiny', description: 'Kolik živin je ve vodě' },
      a: { n: 'Sasanka', short: 'Sasanka', description: 'Jak se daří sasance s klauny' },
      s: { n: 'Sytost ryb', short: 'Sytost', description: 'Jak syté jsou ryby' },
      turbidity: { n: 'Zákal', short: 'Zákal', description: 'Jak moc je voda zakalená' },
      hl: { n: 'Hlína', short: 'Hlína', description: 'Kolik hlíny leží na korálech' },
      neglect: { n: 'Zpustlost', short: 'Zpustlost', description: 'Jak moc útesu chybí péče' },
    },
    needs: {
      hunger: 'Hlad',
      fear: 'Strach',
      tiredness: 'Únava',
      parasites: 'Paraziti',
      loneliness: 'Samota',
    },
    states: {
      wandering: 'plave po útesu',
      food: 'hledá potravu',
      ambush: 'číhá na kořist',
      hunt: 'loví',
      flee: 'prchá',
      cover: 'schovává se',
      school: 'drží se v hejnu',
      return: 'vrací se k hejnu',
      cleaning: 'čeká na vyčištění',
      service: 'čistí ostatní ryby',
      scratching: 'otírá se o skálu',
      guarding: 'hájí si řasy',
      curiosity: 'zkoumá okolí',
      rest: 'odpočívá',
      sleep: 'spí',
      gone: 'odplouvá',
      hunted: 'ulovena',
    },
    kinds: {
      yellowTang: 'Bodlok žlutý',
      blueTang: 'Bodlok pestrý',
      butterflyfish: 'Zobec obecný',
      coralButterfly: 'Pomec císařský',
      powderTang: 'Bodlok běloprsý',
      parrotfish: 'Ploskozubec',
      clownfish: 'Klaun očkatý',
      cleaner: 'Pyskoun rozpůlený',
      chromis: 'Sapín zelený',
      anthias: 'Anthias',
      anthiasM: 'Anthias samec',
      flashlight: 'Světloočka',
      grouper: 'Kanic',
      lionfish: 'Perutýn',
      jack: 'Kranas',
      moray: 'Muréna',
    },
    explain: {
      k: {
        upward: 'Korály sílí a daří se jim čím dál lépe.',
        downward: 'Korály slábnou, protože jim podmínky nesvědčí.',
        steady: 'Korály ani nesílí, ani neslábnou.',
        lightGood: 'Korály mají dost světla k růstu.',
        lightLow: 'Mraky berou korálům světlo.',
        algae: 'Přerostlé řasy korálům stíní a dusí je.',
        murk: 'Zakalenou vodou projde méně světla.',
        silt: 'Usazená hlína zakrývá korálové polypy.',
        neglectLevel: 'Bez péče slábne celý útes.',
        plankton: 'Hustý plankton korálům trochu stíní.',
        scars: 'Čerstvě ulomené větve korál oslabují.',
        fishes: 'Když je ryb dost, udržují útes čistý.',
      },
      r: {
        upward: 'Řasy přirůstají rychleji, než je ryby stačí spásat.',
        downward: 'Býložravé ryby řasy spásají rychleji, než dorůstají.',
        steady: 'Ryby spasou zhruba tolik řas, kolik jich přiroste.',
        growth: 'Řasy rostou díky světlu a živinám.',
        neglectLevel: 'Na zpustlém útesu řasy bují rychleji.',
        grazingRate: 'Býložravci a další ryby řasy spásají.',
        murk: 'V zakalené vodě rostou řasy o něco pomaleji.',
      },
      p: {
        upward: 'Planktonu přibývá díky živinám a světlu.',
        downward: 'Planktonu ubývá, protože ho hejna žerou rychleji, než přirůstá.',
        steady: 'Hejna sežerou zhruba tolik planktonu, kolik ho přibude.',
        nutrients: 'Planktonu svědčí živiny a světlo.',
        storm: 'Bouřka promíchá vodu a planktonu přibude.',
        schools: 'Plankton žerou hejna sapínů a anthiasů.',
        neglectLevel: 'Kolem zpustlého útesu je planktonu víc.',
      },
      h: {
        upward: 'Rybám se na útesu daří a přibývá jich.',
        downward: 'Ryb ubývá, protože mají méně potravy nebo úkrytů.',
        steady: 'Ryb je tolik, kolik jich útes uživí.',
        corals: 'Mezi zdravými korály se ryby mají kde schovat.',
        coralsWeak: 'Mezi slabými korály je méně úkrytů.',
        satiety: 'Ryby mají dost potravy, a tak zůstávají.',
        hunger: 'Když mají ryby hlad, je jich tu méně.',
        neglectLevel: 'Zpustlému útesu se ryby vyhýbají.',
      },
      z: {
        upward: 'Živin přibývá rychleji, než je řasy stačí spotřebovat.',
        downward: 'Živin ubývá, protože je odebírají řasy a výměna vody.',
        steady: 'Živin přibývá zhruba tolik, kolik se spotřebuje.',
        inflow: 'Živiny se berou ze zbytků potravy a z přirozeného koloběhu.',
        storm: 'Bouřka rozvíří do vody další živiny.',
        consumption: 'Řasy berou živiny z vody.',
      },
      a: {
        upward: 'Sasanka sílí.',
        downward: 'Sasanka slábne.',
        steady: 'Sasanka ani nesílí, ani neslábne.',
        clownfishes: 'Klauni sasanku hlídají a přinášejí jí živiny.',
        withoutClownfish: 'Na mladém útesu ještě nežijí klauni, kteří sasance pomáhají.',
        corals: 'Sasance se daří podle toho, jak jsou na tom korály.',
      },
      s: {
        upward: 'Ryby mají dost potravy a jsou čím dál sytější.',
        downward: 'Ryby vyhládnou rychleji, než najdou potravu.',
        steady: 'Ryby jsou pořád stejně syté.',
        natural: 'Ryby si samy najdou řasy a plankton.',
        feeding: 'Po krmení jsou ryby sytější než jen z toho, co si najdou.',
      },
      turbidity: {
        upward: 'Voda se kalí.',
        downward: 'Voda se pomalu čistí.',
        steady: 'Průhlednost vody se nemění.',
        storm: 'Vítr a vlny víří usazeniny ze dna.',
        calm: 'V klidné vodě se částice usazují na dno.',
      },
      hl: {
        upward: 'Na korálech přibývá hlíny.',
        downward: 'Hlíny na korálech ubývá.',
        steady: 'Hlíny na korálech nepřibývá ani neubývá.',
        rain: 'Déšť splavuje hlínu z břehu na útes.',
        cleaning: 'Proud a péče hlínu odplavují.',
      },
      neglect: {
        upward: 'Útes postupně pustne.',
        downward: 'Díky péči se útes zase vzpamatovává.',
        steady: 'Péče je zatím dost, aby útes dál nepustl.',
        careLevel: 'Krmení a péče zpustlost snižují.',
        withoutCare: 'Když se o útes nikdo nestará, pomalu zarůstá a slábne.',
      },
    },
  },
  en: {
    modeLabel: 'Display mode',
    modes: { reef: 'Reef', research: 'Research', film: 'Film' },
    summaryLabel: 'Reef state summary',
    graphLabel: 'Indicator chart and explanation',
    pickIndicator: 'Choose indicator',
    closeLabel: 'Close chart',
    target: 'Target',
    trend: { upward: 'Rising', downward: 'Falling', steady: 'Steady' },
    trendArrow: { upward: '↗', downward: '↘', steady: '→' },
    historyCollects: 'The chart is only starting to fill in.',
    historyDays: (a, b) => `Days ${a}–${b}`,
    historyDay: (d, a, b) => `Day ${d} · chart covers days ${a}–${b}`,
    browsedDay: (d) => `Viewing day ${d} · values from that day`,
    historyLive: (s) => `Live, last ${s} s`,
    markersLabel: 'Needs of nearby animals',
    indicators: {
      k: { n: 'Corals', short: 'Corals', description: 'Coral health and cover' },
      r: { n: 'Algae', short: 'Algae', description: 'How much algae grows on the rock' },
      p: { n: 'Plankton', short: 'Plankton', description: 'How much plankton is in the water' },
      h: { n: 'Reef fish', short: 'Fish', description: 'How many fish live on the reef' },
      z: { n: 'Nutrients', short: 'Nutrients', description: 'How rich in nutrients the water is' },
      a: { n: 'Anemone', short: 'Anemone', description: 'How the clownfish anemone is doing' },
      s: { n: 'Fish fed', short: 'Fed', description: 'How full the fish are' },
      turbidity: { n: 'Murk', short: 'Murk', description: 'How cloudy the water is' },
      hl: { n: 'Silt', short: 'Silt', description: 'How much silt lies on the corals' },
      neglect: { n: 'Neglect', short: 'Neglect', description: 'How badly the reef lacks care' },
    },
    needs: {
      hunger: 'Hunger',
      fear: 'Fear',
      tiredness: 'Tiredness',
      parasites: 'Parasites',
      loneliness: 'Loneliness',
    },
    states: {
      wandering: 'roaming',
      food: 'looking for food',
      ambush: 'lying in wait',
      hunt: 'hunting',
      flee: 'fleeing',
      cover: 'hiding',
      school: 'in shoal',
      return: 'rejoining shoal',
      cleaning: 'waiting for cleaner',
      service: 'cleaning fish',
      scratching: 'scratching on rock',
      guarding: 'defending algae',
      curiosity: 'exploring',
      rest: 'resting',
      sleep: 'sleeping',
      gone: 'leaving',
      hunted: 'caught',
    },
    kinds: {
      yellowTang: 'Yellow tang',
      blueTang: 'Blue tang',
      butterflyfish: 'Copperband butterflyfish',
      coralButterfly: 'Emperor angelfish',
      powderTang: 'Powder blue tang',
      parrotfish: 'Parrotfish',
      clownfish: 'Clownfish',
      cleaner: 'Cleaner wrasse',
      chromis: 'Blue-green chromis',
      anthias: 'Anthias',
      anthiasM: 'Male anthias',
      flashlight: 'Flashlight fish',
      grouper: 'Coral hind',
      lionfish: 'Lionfish',
      jack: 'Bluefin trevally',
      moray: 'Moray',
    },
    explain: {
      k: {
        upward: 'The corals are getting stronger and healthier.',
        downward: "The corals are weakening because conditions don't suit them.",
        steady: 'The corals are holding steady.',
        lightGood: 'The corals get enough light to grow.',
        lightLow: 'Clouds are taking light from the corals.',
        algae: 'Overgrown algae shade and smother the corals.',
        murk: 'Less light gets through cloudy water.',
        silt: 'Settled silt covers the coral polyps.',
        neglectLevel: 'Without care the whole reef weakens.',
        plankton: 'Dense plankton shades the corals a little.',
        scars: 'Freshly broken branches weaken the coral.',
        fishes: 'With enough fish around, the reef stays clean.',
      },
      r: {
        upward: 'Algae are growing faster than the fish can graze them.',
        downward: 'Grazing fish are eating the algae faster than they grow back.',
        steady: 'The fish eat about as much algae as grows back.',
        growth: 'Light and nutrients make algae grow.',
        neglectLevel: 'Algae spread faster on a neglected reef.',
        grazingRate: 'Grazers and other fish eat the algae.',
        murk: 'Algae grow a little slower in cloudy water.',
      },
      p: {
        upward: 'Nutrients and light are making the plankton multiply.',
        downward: 'Shoals are eating plankton faster than it grows.',
        steady: 'Shoals eat about as much plankton as grows back.',
        nutrients: 'Plankton thrives on nutrients and light.',
        storm: 'A storm mixes the water and brings more plankton.',
        schools: 'Shoals of chromis and anthias eat the plankton.',
        neglectLevel: 'There is more plankton around a neglected reef.',
      },
      h: {
        upward: 'Fish are doing well on the reef and their numbers are growing.',
        downward: 'There are fewer fish because they have less food or shelter.',
        steady: 'There are as many fish as the reef can support.',
        corals: 'Healthy corals give fish places to hide.',
        coralsWeak: 'Weak corals offer fewer places to hide.',
        satiety: 'The fish have enough food, so they stay.',
        hunger: 'Hungry fish are less likely to stay.',
        neglectLevel: 'Fish avoid a neglected reef.',
      },
      z: {
        upward: 'Nutrients are building up faster than algae can use them.',
        downward: 'Nutrients are dropping as algae and water exchange take them away.',
        steady: 'Nutrients come in about as fast as they are used up.',
        inflow: 'Nutrients come from leftover food and the natural cycle.',
        storm: 'A storm stirs more nutrients into the water.',
        consumption: 'Algae take nutrients out of the water.',
      },
      a: {
        upward: 'The anemone is getting stronger.',
        downward: 'The anemone is weakening.',
        steady: 'The anemone is holding steady.',
        clownfishes: 'Clownfish guard the anemone and bring it nutrients.',
        withoutClownfish: 'The reef is still too young for clownfish, which help the anemone.',
        corals: 'The anemone does only as well as the corals around it.',
      },
      s: {
        upward: 'The fish have enough food and are getting fuller.',
        downward: 'The fish get hungry faster than they find food.',
        steady: 'The fish are as full as before.',
        natural: 'The fish find algae and plankton on their own.',
        feeding: 'Feeding leaves the fish fuller than what they find themselves.',
      },
      turbidity: {
        upward: 'The water is getting cloudier.',
        downward: 'The water is slowly clearing.',
        steady: 'The water is as clear as before.',
        storm: 'Wind and waves stir up sediment from the bottom.',
        calm: 'In calm water the particles settle to the bottom.',
      },
      hl: {
        upward: 'Silt is building up on the corals.',
        downward: 'There is less and less silt on the corals.',
        steady: 'The amount of silt on the corals is not changing.',
        rain: 'Rain washes silt from the shore onto the reef.',
        cleaning: 'The current and your care wash the silt away.',
      },
      neglect: {
        upward: 'The reef is slowly running down.',
        downward: 'Thanks to recent care the reef is recovering.',
        steady: 'There is enough care to keep the reef from running down further.',
        careLevel: 'Feeding and care reduce neglect.',
        withoutCare: 'When nobody looks after the reef, it gets overgrown and weakens.',
      },
    },
  },
};

const researchLang = () => (typeof LANG == 'string' && RESEARCH_TEXTS[LANG] ? LANG : 'cs'),
  researchT = () => RESEARCH_TEXTS[researchLang()];

// The four main indicators in the upper summary and all ten indicators of the ecosystem (each has a graph and an explanation)
const RESEARCH_MAIN = ['k', 'r', 'p', 'h'],
  RESEARCH_INDICATORS = [
    { k: 'k', readSaved: (e) => e.k, color: '#7be6d4', histIdx: 3, bad: false },
    { k: 'r', readSaved: ecoAlgae, color: '#b2e372', histIdx: 8, bad: true },
    { k: 'p', readSaved: (e) => e.p, color: '#7acfff', histIdx: 2, bad: false },
    { k: 'h', readSaved: (e) => e.h, color: '#7be6d4', histIdx: 5, bad: false },
    { k: 'z', readSaved: (e) => e.z, color: '#ffd266', histIdx: 1, bad: false },
    { k: 'a', readSaved: (e) => e.a, color: '#e4a6f2', histIdx: 4, bad: false },
    { k: 's', readSaved: (e) => e.s, color: '#9ae6a8', histIdx: 17, bad: false },
    { k: 'turbidity', readSaved: (e) => e.turbidity, color: '#ff9a62', histIdx: 6, bad: true },
    { k: 'hl', readSaved: (e) => e.hl, color: '#e0a26c', histIdx: 18, bad: true },
    { k: 'neglect', readSaved: (e) => e.neglect, color: '#ff8570', histIdx: 7, bad: true },
  ],
  RESEARCH_IND_MAP = Object.fromEntries(RESEARCH_INDICATORS.map((u) => [u.k, u]));

// Icons and colours for the five needs from src/needs.js (never by colour alone: always icon + text)
const RESEARCH_NEEDS = {
  hunger: {
    color: '#ffbe55',
    icon:
      '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="7.2" cy="9.5" r="1.4" fill="currentColor"/><circle cx="16.5" cy="9.2" r="1.5" fill="currentColor"/><circle cx="9.2" cy="16.2" r="1.4" fill="currentColor"/><circle cx="15.8" cy="15.8" r="1.2" fill="currentColor"/>',
  },
  fear: {
    color: '#ff7364',
    icon:
      '<path d="M12 4.5 20 18.5H4z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 9.5v4.2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.3" r="1.1" fill="currentColor"/>',
  },
  tiredness: {
    color: '#a5b8ff',
    icon:
      '<path d="M16.8 14.8A6.5 6.5 0 0 1 9.2 7.2a6.6 6.6 0 1 0 7.6 7.6z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>',
  },
  parasites: {
    color: '#6fe3c1',
    icon:
      '<path d="M12 4.5v3.2M12 16.3v3.2M4.5 12h3.2M16.3 12h3.2M6.8 6.8l2.2 2.2M15 15l2.2 2.2M17.2 6.8 15 9M9 15l-2.2 2.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>',
  },
  loneliness: {
    color: '#7cc8ff',
    icon:
      '<path d="M4.5 10c2.2-2.4 5.5-2.6 8-.5-2.5 2.1-5.8 1.9-8-.5zm7.5 4.8c2-2.1 5-2.3 7.5-.4-2.5 1.9-5.5 1.7-7.5-.4z" fill="currentColor"/>',
  },
};

const RESEARCH_CIRCUMFERENCE = 2 * Math.PI * 14; // circumference of a circle r=14 in viewBox 36x36

// ---------- one adapter for reading the history: it uses ecoHistory (#55), and when that does not exist yet, keeps its own light record
const RESEARCH_BACKUP_MAX = 60;
const researchBackup = {
  t: new Float64Array(RESEARCH_BACKUP_MAX),
  v: Object.fromEntries(RESEARCH_INDICATORS.map((u) => [u.k, new Float32Array(RESEARCH_BACKUP_MAX)])),
  head: 0,
  count: 0,
  lastT: -99,
};

function researchRecord(timeSec, force = false) {
  if (!force && researchBackup.count > 0 && timeSec - researchBackup.lastT < 1.5) return;
  const idx = (researchBackup.head + researchBackup.count) % RESEARCH_BACKUP_MAX;
  if (researchBackup.count < RESEARCH_BACKUP_MAX) researchBackup.count++;
  else researchBackup.head = (researchBackup.head + 1) % RESEARCH_BACKUP_MAX;
  researchBackup.t[idx] = timeSec;
  for (let i = 0; i < RESEARCH_INDICATORS.length; i++) {
    const u = RESEARCH_INDICATORS[i];
    researchBackup.v[u.k][idx] = u.readSaved(ECO);
  }
  researchBackup.lastT = timeSec;
}

// The timeline loads only after Research, so its constant may not be initialised yet when the DOM is first built.
function researchTimeline() {
  try {
    if (typeof timelineBrowsing == 'function' && timelineBrowsing() && typeof TIMELINE != 'undefined') return TIMELINE;
  } catch (e) {}
  return null;
}

// The only place in the file that reads the history of the ecosystem (#55) or the deterministic history of the timeline (#57).
function researchHistory(key, limit = 60) {
  const u = RESEARCH_IND_MAP[key];
  if (!u) return { body: [], events: [], source: 'none', unit: 's' };
  const nowVal = u.readSaved(ECO);
  const timeline = researchTimeline();
  if (timeline && isFinite(timeline.day)) {
    const day = Math.max(0, Math.min(800, +timeline.day || 0));
    try {
      const vz =
        typeof TIMELINE_HOOKS == 'object' && typeof TIMELINE_HOOKS.samples == 'function'
          ? TIMELINE_HOOKS.samples(0, day)
          : null;
      if (Array.isArray(vz) && vz.length) {
        const body = [];
        for (let i = 0; i < vz.length; i++) {
          const r = vz[i];
          if (!r || r[0] > day + 1e-6) continue;
          if (u.histIdx >= 0 && r.length > u.histIdx) body.push([r[0], r[u.histIdx]]);
        }
        if (!body.length) body.push([day, nowVal]);
        else if (body[body.length - 1][0] < day - 1e-6) body.push([day, nowVal]);
        while (body.length > limit) body.shift();
        return { body, events: [], source: 'day', day, unit: 'days' };
      }
    } catch (e) {}
  }
  if (typeof ecoHistory == 'function' && u.histIdx >= 0) {
    try {
      const h = ecoHistory();
      if (h && Array.isArray(h.samples) && h.samples.length >= 2) {
        const from = Math.max(0, h.samples.length - limit),
          body = [];
        for (let i = from; i < h.samples.length; i++) {
          const r = h.samples[i];
          if (r && r.length > u.histIdx) body.push([r[0], r[u.histIdx]]);
        }
        if (body.length >= 2) {
          const tMin = body[0][0],
            tMax = body[body.length - 1][0];
          const events = Array.isArray(h.events)
            ? h.events.filter((x) => x && x[0] >= tMin && x[0] <= tMax)
            : [];
          return { body, events, source: 'history', unit: 'days' };
        }
      }
    } catch (e) {}
  }
  const body = [];
  const n = Math.min(researchBackup.count, limit),
    start = researchBackup.count - n;
  for (let i = start; i < researchBackup.count; i++) {
    const idx = (researchBackup.head + i) % RESEARCH_BACKUP_MAX;
    body.push([researchBackup.t[idx], researchBackup.v[key][idx]]);
  }
  if (!body.length) body.push([T || 0, nowVal]);
  return { body, events: [], source: 'live', unit: 's' };
}

const RESEARCH_DISTURBANCE_METRIC = { k: 'corals', r: 'algae', p: 'plankton', h: 'fishes', z: 'nutrients', turbidity: 'murk', hl: 'hl', a: '', s: '', neglect: '' };

function researchTargetChange(key, pr) {
  if (!pr) return [null, 0];
  switch (key) {
    case 'k': return [e01(pr.corals.target), pr.corals.change];
    case 'r': return [e01(pr.algae.target, 0.06, 0.97), pr.algae.change];
    case 'p': return [e01(pr.plankton.target), pr.plankton.change];
    case 'h': return [e01(pr.fishes.target), pr.fishes.change];
    case 'z': return [e01(pr.nutrients.target), pr.nutrients.change];
    case 'a': return [e01(pr.anemone.target), pr.anemone.change];
    case 's': return [e01(pr.satiety.target), pr.satiety.change];
    case 'turbidity': return [e01(pr.murk.target), pr.murk.change];
    case 'hl': return [e01(pr.silt.target), pr.silt.change];
    case 'neglect': return [e01(pr.neglectLevel.target), pr.neglectLevel.change];
  }
  return [null, 0];
}

function researchDisturbanceDir(key, e, v, type, causesNowFor) {
  const causesWithout = typeof ecoCauses == 'function' ? ecoCauses({ ...e, disturbances: (e.disturbances || []).filter((q) => q.type != type) }, v) : null;
  if (!causesWithout || !causesNowFor) return '-';
  const [c0, z0] = researchTargetChange(key, causesNowFor),
    [c1, z1] = researchTargetChange(key, causesWithout);
  const d = Math.abs(z0 - z1) > 1e-7 ? z0 - z1 : (c0 ?? 0) - (c1 ?? 0);
  return d >= 0 ? '+' : '-';
}

// ---------- computing causes and the trend straight from the equations of the ecosystem (including disturbances #60)
function researchExplanation(key) {
  const e = ECO,
    timeline = researchTimeline();
  let v = ecoInput();
  if (timeline && typeof timelineInputForDay == 'function') {
    v = timelineInputForDay(timeline.day);
    if (typeof disturbanceToInput == 'function' && e && Array.isArray(e.disturbances) && e.disturbances.length) v = disturbanceToInput(v, e);
  }
  const R = ecoAlgae(e),
    neglect = e.neglect,
    tx = researchT().explain[key] || {},
    causesNowFor = typeof ecoCauses == 'function' ? ecoCauses(e, v) : null;
  let value = RESEARCH_IND_MAP[key] ? RESEARCH_IND_MAP[key].readSaved(e) : 0,
    target = null,
    change = 0;
  const reasons = [];
  const add = (zn, text) => {
    if (text) reasons.push([zn, text]);
  };

  if (key == 'k') {
    const tailShare = e.oc.reduce((a, b) => a + (b || 0), 0) / 50,
      scarSum = e.scar.reduce((a, q) => a + q[9], 0),
      kt =
        causesNowFor && causesNowFor.corals
          ? causesNowFor.corals.target
          : 0.25 * (1 - 0.5 * neglect) +
            0.75 *
              (0.3 + 0.7 * v.sv) *
              (1 - 0.85 * eS(0.45, 0.82, R)) *
              (1 - 0.45 * e.turbidity) *
              (0.62 + 0.38 * e.h) *
              (1 - 0.6 * neglect) *
              (1 - 0.4 * e.hl * (1 - tailShare)) *
              (1 - 0.22 * eS(0.6, 0.95, e.p)) *
              (1 - 0.018 * scarSum);
    target = e01(kt);
    change = (target - e.k) * (target > e.k ? 0.24 : 0.13);
    if (R > 0.46) add('-', tx.algae);
    if (e.neglect > 0.15) add('-', tx.neglectLevel);
    if (e.turbidity > 0.15) add('-', tx.murk);
    if (e.hl > 0.12) add('-', tx.silt);
    if (v.sv < 0.55) add('-', tx.lightLow);
    else add('+', tx.lightGood);
    if (e.p > 0.65) add('-', tx.plankton);
    if (scarSum > 0.4) add('-', tx.scars);
    if (e.h > 0.75) add('+', tx.fishes);
  } else if (key == 'r') {
    let growth = 0,
      nibble = 0;
    if (causesNowFor && causesNowFor.algae) {
      growth = causesNowFor.algae.growth;
      nibble = -causesNowFor.algae.nibbling;
      change = causesNowFor.algae.change;
      target = e01(causesNowFor.algae.target, 0.06, 0.97);
    } else {
      for (let i = 0; i < e.r.length; i++) {
        const g =
          0.5 *
          (1 - 0.035 * i) *
          (0.5 + 0.5 * v.sv) *
          (0.35 + 1.1 * e.z) *
          (1 - 0.4 * e.turbidity) *
          (1 + 0.18 * (v.year || 0)) *
          (1 + 1.2 * neglect);
        growth += g * e.r[i] * (1 - e.r[i]);
        nibble += e.r[i] * 0.215 * e.h * (0.55 + 0.45 * e.n.b);
      }
      growth /= e.r.length;
      nibble /= e.r.length;
      change = growth - nibble;
      const gAverage =
        0.5 * 0.8075 * (0.5 + 0.5 * v.sv) * (0.35 + 1.1 * e.z) * (1 - 0.4 * e.turbidity) * (1 + 0.18 * (v.year || 0)) * (1 + 1.2 * neglect);
      const sAverage = 0.215 * e.h * (0.55 + 0.45 * e.n.b);
      target = e01(gAverage > 1e-4 ? 1 - sAverage / gAverage : 0.06, 0.06, 0.97);
    }
    add('+', tx.growth);
    if (neglect > 0.15) add('+', tx.neglectLevel);
    add('-', tx.grazingRate);
    if (e.turbidity > 0.2) add('-', tx.murk);
  } else if (key == 'p') {
    target =
      causesNowFor && causesNowFor.plankton
        ? e01(causesNowFor.plankton.target)
        : e01(
            (0.08 + 0.95 * e.z * (0.4 + 0.6 * v.sv) + 0.22 * v.storminess - 0.04 * e.h * (e.n.c + e.n.a)) * (1 + 0.15 * (v.year || 0)) +
              0.35 * neglect,
          );
    change = 0.6 * (target - e.p);
    add('+', tx.nutrients);
    if (v.storminess > 0.15) add('+', tx.storm);
    if (neglect > 0.15) add('+', tx.neglectLevel);
    add('-', tx.schools);
  } else if (key == 'h') {
    const ht = causesNowFor && causesNowFor.fishes ? causesNowFor.fishes.target : (0.3 + 0.7 * eS(0.3, 0.7, 0.35 * e.k + 0.65 * e.s)) * (1 - eS(0.3, 0.9, neglect));
    target = e01(ht);
    change = causesNowFor && causesNowFor.fishes ? causesNowFor.fishes.change : (target - e.h) * (target > e.h ? 0.55 : 0.2);
    add(e.k >= 0.6 ? '+' : '-', e.k >= 0.6 ? tx.corals : tx.coralsWeak);
    add(e.s >= 0.45 ? '+' : '-', e.s >= 0.45 ? tx.satiety : tx.hunger);
    if (neglect > 0.2) add('-', tx.neglectLevel);
  } else if (key == 'z') {
    const inflow = causesNowFor && causesNowFor.nutrients ? causesNowFor.nutrients.refill : 0.07 + 0.03 * e.s + 0.24 * v.storminess,
      outflowK = causesNowFor && causesNowFor.nutrients ? causesNowFor.nutrients.outflow : 0.12 + 0.25 * R;
    target = e01(inflow / outflowK);
    change = inflow - e.z * outflowK;
    add('+', tx.inflow);
    if (v.storminess > 0.15) add('+', tx.storm);
    add('-', tx.consumption);
  } else if (key == 'a') {
    const at = causesNowFor && causesNowFor.anemone ? causesNowFor.anemone.target : 0.3 + 0.7 * (v.clownfish ? 0.4 + 0.6 * e.h : 0.35) * (0.45 + 0.55 * e.k);
    target = e01(at);
    change = causesNowFor && causesNowFor.anemone ? causesNowFor.anemone.change : 0.35 * (target - e.a);
    add(v.clownfish ? '+' : '-', v.clownfish ? tx.clownfishes : tx.withoutClownfish);
    add(e.k >= 0.6 ? '+' : '-', tx.corals);
  } else if (key == 's') {
    const st = causesNowFor && causesNowFor.satiety ? causesNowFor.satiety.target : 0.1 + 0.18 * R + 0.08 * e.p;
    target = e01(st);
    change = causesNowFor && causesNowFor.satiety ? causesNowFor.satiety.change : 0.22 * (target - e.s);
    add('+', tx.natural);
    if (e.s > target + 0.08) add('+', tx.feeding);
  } else if (key == 'turbidity') {
    target = causesNowFor && causesNowFor.murk ? e01(causesNowFor.murk.target) : e01(v.storminess);
    change = causesNowFor && causesNowFor.murk ? causesNowFor.murk.change : (target - e.turbidity) * (target > e.turbidity ? 2.5 : 1.1);
    if (v.storminess > 0.1) add('+', tx.storm);
    else if (!((v.runoff || 0) > 0.1)) add('-', tx.calm);
  } else if (key == 'hl') {
    const kh = e.kh || 0;
    change = causesNowFor && causesNowFor.silt ? causesNowFor.silt.change : 0.9 * kh * (1 - e.hl) - 0.1 * e.hl;
    target = causesNowFor && causesNowFor.silt ? e01(causesNowFor.silt.target) : kh > 0.02 ? e01((0.9 * kh) / (0.9 * kh + 0.1)) : 0;
    add(kh > 0.05 || (v.des || 0) > 0.1 ? '+' : '-', kh > 0.05 || (v.des || 0) > 0.1 ? tx.rain : tx.cleaning);
  } else if (key == 'neglect') {
    change = causesNowFor && causesNowFor.neglectLevel ? causesNowFor.neglectLevel.change : e.care < 0.06 ? 1 / 30 : e.care > 0.2 ? -1 / 6 : 0;
    target = causesNowFor && causesNowFor.neglectLevel ? e01(causesNowFor.neglectLevel.target) : e.care < 0.06 ? 1 : e.care > 0.2 ? 0 : e.neglect;
    add(e.care > 0.15 ? '-' : '+', e.care > 0.15 ? tx.careLevel : tx.withoutCare);
  }

  if (causesNowFor) {
    const cm = researchTargetChange(key, causesNowFor);
    if (cm[0] !== null && isFinite(cm[0])) target = cm[0];
    if (isFinite(cm[1])) change = cm[1];
  }

  // Disturbances (#60) are named as a cause and their direction is computed with the same model without the given disturbance
  const disturbanceSize = RESEARCH_DISTURBANCE_METRIC[key] || '';
  if (disturbanceSize && typeof disturbanceExplanation == 'function' && e && Array.isArray(e.disturbances) && e.disturbances.length) {
    const zv = disturbanceExplanation(e, disturbanceSize);
    for (const p of zv.causes || []) {
      if (!p.active) continue;
      reasons.unshift([researchDisturbanceDir(key, e, v, p.type, causesNowFor), p.description]);
    }
  }

  const trend = change > 0.004 ? 'upward' : change < -0.004 ? 'downward' : 'steady';
  return {
    value,
    target,
    change,
    trend,
    recap: tx[trend] || '',
    reasons: reasons.slice(0, 4),
  };
}

// ---------- styles for the mode switch in the menu and for the whole HUD of the Research mode
const RESEARCH_CSS = `#p_mode_bar{flex:none;padding:0 20px 8px}#p_mode_bar:empty{display:none}#pt[data-s=more] #p_mode_bar{padding-top:4px}
#p_mode{height:40px!important}#p_mode span{height:32px!important}
@media(max-width:359px){#p_mode_bar{padding:0 12px 8px}}
@media(max-height:480px){#p_mode_bar{padding-bottom:6px}#p_mode{height:36px!important}#p_mode span{height:28px!important}}
#research,#research-graph{--foam:#f0fafc;--mutedText:rgba(226,244,248,.82);--yellow:#ffd23f;--glass:rgba(4,24,38,.80);--glass2:rgba(5,28,44,.88);--frame:rgba(218,244,250,.24);--calm:cubic-bezier(.22,.9,.24,1);}
#research{position:fixed;inset:0;z-index:8;pointer-events:none;color:var(--foam);font:14px/19px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
[data-layout=side].side-panel #research{right:var(--panel-w,384px)}
.duo #research{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#research[hidden],#research [hidden]{display:none!important}
#research *{box-sizing:border-box}
#research button{font:inherit;color:inherit;border:0;background:none;padding:0;margin:0;cursor:pointer;touch-action:manipulation}
#research :focus-visible{outline:2px solid var(--yellow);outline-offset:2px}
/* layer of the marks of animals */
#research-markers{position:absolute;inset:0;overflow:hidden;pointer-events:none}
.research-mark{position:absolute;left:0;top:0;width:36px;height:36px;will-change:transform,opacity;pointer-events:none;margin-left:-18px;margin-top:-18px}
.research-mark-circle{position:relative;display:block;width:36px;height:36px;filter:drop-shadow(0 2px 6px rgba(0,8,16,.55))}
.research-mark-circle>svg{display:block;width:36px;height:36px}
.research-mark-circle .research-mark-icon{position:absolute;left:9px;top:9px;width:18px;height:18px;display:block}
.research-mark-label{position:absolute;top:50%;left:42px;transform:translateY(-50%);display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:rgba(4,24,38,.86);-webkit-backdrop-filter:blur(10px) saturate(1.2);backdrop-filter:blur(10px) saturate(1.2);border:1px solid rgba(218,244,250,.28);box-shadow:0 2px 10px rgba(0,10,18,.42);font-size:12px;line-height:15px;font-weight:600;white-space:nowrap;color:#f4fcff;text-shadow:0 1px 2px rgba(0,0,0,.65);font-variant-numeric:tabular-nums}
.research-mark[data-left="1"] .research-mark-label{left:auto;right:42px}
.research-mark-label i{font-style:normal;color:rgba(218,244,248,.82);font-weight:500}
/* upper summary and the slide-out graph */
#research-top{position:absolute;top:max(10px,env(safe-area-inset-top));left:max(10px,env(safe-area-inset-left));right:max(10px,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#research-day{max-width:100%;padding:3px 10px;border-radius:999px;background:var(--glass);-webkit-backdrop-filter:blur(18px) saturate(1.35);backdrop-filter:blur(18px) saturate(1.35);border:1px solid var(--frame);box-shadow:0 4px 16px rgba(0,12,24,.34);font-size:11.5px;line-height:15px;font-weight:600;color:var(--foam);text-shadow:0 1px 2px rgba(0,0,0,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
#research-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;max-width:440px;pointer-events:auto}
#research-summary button{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;min-width:0;min-height:46px;padding:6px 10px;border-radius:14px;background:var(--glass);-webkit-backdrop-filter:blur(18px) saturate(1.35);backdrop-filter:blur(18px) saturate(1.35);border:1px solid var(--frame);box-shadow:0 4px 16px rgba(0,12,24,.34),inset 0 1px 0 rgba(240,252,255,.16);text-align:left;transition:background-color .18s,border-color .18s,transform .18s var(--calm)}
#research-summary button:active{transform:scale(.96)}
#research-summary button[aria-expanded=true]{background:rgba(12,52,72,.92);border-color:var(--yellow)}
#research-summary .research-name{font-size:11px;line-height:14px;color:var(--mutedText);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-shadow:0 1px 2px rgba(0,0,0,.45)}
#research-summary .research-ho{display:flex;align-items:baseline;gap:4px;min-width:0;font-size:15px;line-height:19px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.5)}
#research-summary .research-value{white-space:nowrap}
#research-summary .research-tr{flex:none;font-size:13px;line-height:1;font-weight:700}
.research-tr-ok{color:#7be6d4}.research-tr-var{color:#ff9a62}.research-tr-calm{color:rgba(218,244,248,.78)}
/* graph and explanation */
#research-graph{width:100%;max-width:440px;max-height:calc(100vh - 150px);overflow:auto;scrollbar-width:none;padding:12px 14px 14px;border-radius:20px;background:var(--glass2);-webkit-backdrop-filter:blur(22px) saturate(1.4);backdrop-filter:blur(22px) saturate(1.4);border:1px solid var(--frame);box-shadow:0 14px 36px rgba(0,10,20,.48),inset 0 1px 0 rgba(240,252,255,.18);pointer-events:auto}
.duo #research-graph{max-height:calc(var(--vh) - 140px)}
#research-graph::-webkit-scrollbar{display:none}
.research-g-hl{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.research-g-hl-l{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;min-width:0}
#research-g-heading{font-size:17px;line-height:22px;font-weight:700}
#research-g-number{font-size:17px;line-height:22px;font-weight:700;font-variant-numeric:tabular-nums}
#research-g-trend{font-size:12px;line-height:16px;font-weight:600;padding:2px 8px;border-radius:999px;background:rgba(218,244,250,.12)}
#research-g-close{flex:none;width:36px;height:36px;margin:-4px -6px -4px 0;border-radius:50%;display:grid;place-items:center;font-size:20px;line-height:1;color:var(--mutedText)}
#research-g-close:active{background:rgba(218,244,250,.16)}
#research-g-choices{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;padding:2px 16px 8px 0;margin:0 -2px;-webkit-mask:linear-gradient(90deg,#000 90%,transparent);mask:linear-gradient(90deg,#000 90%,transparent)}
#research-g-choices::-webkit-scrollbar{display:none}
#research-g-choices button{flex:none;height:30px;padding:0 10px;border-radius:999px;font-size:12px;line-height:1;font-weight:600;background:rgba(218,244,250,.11);color:var(--mutedText);white-space:nowrap}
#research-g-choices button[aria-pressed=true]{background:var(--foam);color:#062b3d}
#research-g-svg{display:block;width:100%;height:112px;border-radius:12px;background:rgba(2,14,24,.45)}
#research-g-axis{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:5px 2px 8px;font-size:11.5px;line-height:15px;color:var(--mutedText)}
#research-g-recap{margin:0 0 6px;font-size:13.5px;line-height:19px;font-weight:600;color:#f4fcff}
#research-g-reasons{margin:0;padding:0;list-style:none;display:grid;gap:4px;font-size:12.5px;line-height:17px;color:var(--mutedText)}
#research-g-reasons li{display:flex;align-items:flex-start;gap:7px}
#research-g-reasons b{flex:none;width:16px;text-align:center;font-weight:700}
/* a reserved slot for the timeline (#57); in the wide layout the graph moves to #research-panel (src/layout.js) */
#research-panel #research-graph{width:100%;max-width:none;max-height:none;overflow:visible}
#research-panel #research-graph #research-g-close{display:none}
#research-panel #research-g-svg{height:auto;aspect-ratio:320/112}
#research-timeline{position:absolute;left:max(12px,env(safe-area-inset-left));right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;justify-content:center;align-items:flex-end;pointer-events:none}
#research-timeline>*{pointer-events:auto}
:is([data-device=mac],[data-device=ipad],[data-device=android-large],[data-device=win],[data-device=linux]) #research-timeline{left:max(136px,calc(env(safe-area-inset-left) + 128px))}
:is([data-device=iphone],[data-device=android]) #research-timeline{right:max(84px,calc(env(safe-area-inset-right) + 76px))}
[data-device=duo] #research-timeline{left:10px;right:10px;bottom:max(10px,env(safe-area-inset-bottom))}
@media(hover:hover){#research-summary button:hover{background:rgba(10,44,62,.88)}#research-g-close:hover{background:rgba(218,244,250,.14)}#research-g-choices button:hover:not([aria-pressed=true]){background:rgba(218,244,250,.2)}}
@media(max-width:359px){#research-summary{gap:4px}#research-summary button{padding:5px 6px}#research-summary .research-ho{font-size:13.5px}}
@media(max-height:480px){#research-top{top:6px}#research-summary button{min-height:40px;padding:4px 8px}#research-graph{max-height:calc(100vh - 96px)}}
@media(prefers-reduced-motion:reduce){#research *,#p_mode::before{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){#research-summary button,#research-graph,.research-mark-label{background:#062434;-webkit-backdrop-filter:none;backdrop-filter:none;border-color:rgba(226,248,252,.45)}}`;

// ---------- state of the Research mode and the mode switch
const RESEARCH_REDUCED_MOTION = typeof matchMedia == 'function' ? matchMedia('(prefers-reduced-motion:reduce)') : { matches: false };
let researchMode = 'reef',
  researchBeforeFilm = 'reef',
  researchOpened = '',
  researchLastTrigger = null,
  researchDom = null,
  researchStyleAdded = false,
  researchMenuSwitch = null,
  researchSummaryT = 0,
  researchPickT = 0,
  researchWide = false;

// A mode that may be remembered. The film is not one of them: after it the player goes back to where they were
function researchGuardMode(r) {
  return r == 'research' ? 'research' : 'reef';
}

function researchModeOn() {
  return researchMode;
}

// Without allocations in every frame: 3 fixed slots of marks for the most urgent animals nearby
const RESEARCH_MAX_MARKERS = 3;
const researchSlots = Array.from({ length: RESEARCH_MAX_MARKERS }, () => ({
  F: null,
  el: null,
  arc: null,
  ik: null,
  label: null,
  pot: '',
  power: 0,
  state: '',
  x: 0,
  y: 0,
  coverage: 0,
  visibleNow: false,
  textKey: '',
  iconKey: '',
  colorKey: '',
  skyKey: -1,
}));

// A reused list of candidates for choosing marks (4× a second, without needless allocations)
const researchCand = [];
let researchCandN = 0;
function researchAddCand(F, pot, power, score, sx, sy, school) {
  let o = researchCand[researchCandN];
  if (!o) o = researchCand[researchCandN] = { F: null, pot: '', power: 0, score: 0, sx: 0, sy: 0, school: null };
  o.F = F;
  o.pot = pot;
  o.power = power;
  o.score = score;
  o.sx = sx;
  o.sy = sy;
  o.school = school;
  researchCandN++;
}

// Projection of a 3D point to CSS coordinates of the canvas without allocation; returns true if the point is in front of the camera
const researchProj = [0, 0, 0];
function researchToScreen(px, py, pz) {
  if (!VP) return false;
  const w = VP[3] * px + VP[7] * py + VP[11] * pz + VP[15];
  if (w <= 8) return false;
  const nx = (VP[0] * px + VP[4] * py + VP[8] * pz + VP[12]) / w,
    ny = (VP[1] * px + VP[5] * py + VP[9] * pz + VP[13]) / w;
  researchProj[0] = (nx * 0.5 + 0.5) * PL.w;
  researchProj[1] = (0.5 - ny * 0.5) * PL.h;
  researchProj[2] = w;
  return true;
}

// Hidden behind a coral or rock towards the camera: a purely scalar computation without allocations
function researchCovered(px, py, pz) {
  if (!EYE) return false;
  const vx = EYE[0] - px,
    vy = EYE[1] - py,
    vz = EYE[2] - pz,
    L = Math.hypot(vx, vy, vz);
  if (L < 4) return false;
  const invL = 1 / L,
    ux = vx * invL,
    uy = vy * invL,
    uz = vz * invL;
  // Intersection of a ray with the balls of corals (COLLISION_FIELD from life.js)
  for (let i = 0; i < COLLISION_FIELD.length; i++) {
    const k = COLLISION_FIELD[i],
      mx = k[0] - px,
      my = k[1] - py,
      mz = k[2] - pz,
      proj = mx * ux + my * uy + mz * uz;
    if (proj <= 1.2 || proj >= L - 4) continue;
    const d2 = mx * mx + my * my + mz * mz - proj * proj,
      r = k[3] * 0.88;
    if (d2 < r * r) return true;
  }
  // A rough check of the rock wall in steps towards the eye
  const maxT = Math.min(44, L - 4);
  for (let t = 3; t < maxT; t += 4.5) {
    if (MZ(px + ux * t, py + uy * t, pz + uz * t) < -0.15) return true;
  }
  return false;
}

// The strongest need of an animal (straight from its needs without allocation)
const researchTopNeed = { k: '', v: 0 };
function researchFindNeed(F) {
  const P = F.needState;
  if (!P) {
    researchTopNeed.k = '';
    researchTopNeed.v = 0;
    return researchTopNeed;
  }
  if (P.wants && P[P.wants] > 0.05) {
    researchTopNeed.k = P.wants;
    researchTopNeed.v = P[P.wants];
    return researchTopNeed;
  }
  let bk = 'hunger',
    bv = P.hunger;
  if (P.fear > bv) {
    bk = 'fear';
    bv = P.fear;
  }
  if (P.tiredness > bv) {
    bk = 'tiredness';
    bv = P.tiredness;
  }
  if (P.parasites > bv) {
    bk = 'parasites';
    bv = P.parasites;
  }
  if (F.small && P.loneliness > bv) {
    bk = 'loneliness';
    bv = P.loneliness;
  }
  researchTopNeed.k = bk;
  researchTopNeed.v = bv;
  return researchTopNeed;
}

function researchAnimalPosition(F, target) {
  const p = F.eel && F.hl ? F.hl : F.p;
  target[0] = p[0];
  target[1] = p[1] + (F.eel ? 2.6 : Math.min(3.4, (F.len || 5) * 0.28));
  target[2] = p[2];
}

// Choosing at most three animals by nearness and urgency of the need
const researchTmpP = [0, 0, 0];
function researchPickAnimals() {
  if (!VP || !EYE) return;
  researchCandN = 0;
  const maxX = Math.min(PL.vw, PL.w) - 32,
    maxY = PL.vh - 54,
    minY = 66;
  const tryIt = (F) => {
    if (!F || !F.needState || F.outside || F.caught || F.leaving || F.gone || (F.eel && F.isHidden)) return;
    researchAnimalPosition(F, researchTmpP);
    if (!researchToScreen(researchTmpP[0], researchTmpP[1], researchTmpP[2])) return;
    const sx = researchProj[0],
      sy = researchProj[1];
    if (sx < 28 || sx > maxX || sy < minY || sy > maxY) return;
    const np = researchFindNeed(F);
    if (np.v < 0.2) return;
    const dist = Math.hypot(researchTmpP[0] - EYE[0], researchTmpP[1] - EYE[1], researchTmpP[2] - EYE[2]),
      closeness = Math.max(0, 1 - dist / 150),
      active = F.needState.wants == np.k ? 0.24 : 0,
      fearBonus = np.k == 'fear' ? 0.22 : 0,
      isCovered = researchCovered(researchTmpP[0], researchTmpP[1], researchTmpP[2]) ? -0.22 : 0.08;
    let holds = 0;
    for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) if (researchSlots[i].F === F) holds = 0.16;
    const score = np.v * 1.15 + closeness * 0.65 + active + fearBonus + isCovered + holds;
    researchAddCand(F, np.k, np.v, score, sx, sy, F.school || null);
  };
  for (let i = 0; i < FISH.length; i++) tryIt(FISH[i]);
  for (let j = 0; j < SCHOOLS.length; j++) {
    const S = SCHOOLS[j].F;
    for (let i = 0; i < S.length; i++) tryIt(S[i]);
  }
  if (MORAY) tryIt(MORAY);

  // We pick at most 3 candidates with a minimum gap on the screen and at most 1 from one school
  const chosen = [];
  for (let k = 0; k < RESEARCH_MAX_MARKERS; k++) {
    let best = null;
    for (let i = 0; i < researchCandN; i++) {
      const c = researchCand[i];
      if (!c.F) continue;
      let collision = false;
      for (let m = 0; m < chosen.length; m++) {
        const v = chosen[m];
        if (v.F === c.F || (c.school && v.school === c.school) || Math.hypot(v.sx - c.sx, v.sy - c.sy) < 74) {
          collision = true;
          break;
        }
      }
      if (!collision && (!best || c.score > best.score)) best = c;
    }
    if (!best) break;
    chosen.push(best);
  }

  // Keep the current slots for animals that stay, so that their DOM nodes do not flicker
  const wasUsed = [false, false, false];
  for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) {
    const sl = researchSlots[i];
    let finding = -1;
    for (let j = 0; j < chosen.length; j++) if (!wasUsed[j] && chosen[j].F === sl.F) finding = j;
    if (finding >= 0) {
      wasUsed[finding] = true;
      sl.pot = chosen[finding].pot;
      sl.power = chosen[finding].power;
    } else {
      sl.F = null;
    }
  }
  for (let j = 0; j < chosen.length; j++) {
    if (wasUsed[j]) continue;
    for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) {
      if (!researchSlots[i].F) {
        researchSlots[i].F = chosen[j].F;
        researchSlots[i].pot = chosen[j].pot;
        researchSlots[i].power = chosen[j].power;
        researchSlots[i].coverage = 0;
        break;
      }
    }
  }
}

function researchUpdateMarkers(dt) {
  if (!researchDom) return;
  const tx = researchT(),
    calm = RESEARCH_REDUCED_MOTION.matches,
    alphaStep = calm ? 1 : 1 - Math.exp(-dt * 9);
  for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) {
    const sl = researchSlots[i],
      F = sl.F;
    if (!F || !F.needState || F.outside || F.caught || F.leaving || F.gone || (F.eel && F.isHidden)) {
      if (sl.visibleNow) {
        sl.visibleNow = false;
        sl.el.hidden = true;
      }
      continue;
    }
    researchAnimalPosition(F, researchTmpP);
    const whereV = researchToScreen(researchTmpP[0], researchTmpP[1], researchTmpP[2]),
      sx = researchProj[0],
      sy = researchProj[1],
      limitX = Math.min(PL.vw, PL.w),
      inWindow = whereV && sx >= 24 && sx <= limitX - 24 && sy >= 56 && sy <= PL.vh - 30;
    if (!inWindow) {
      if (sl.visibleNow) {
        sl.visibleNow = false;
        sl.el.hidden = true;
      }
      continue;
    }
    const np = researchFindNeed(F);
    sl.pot = np.k || sl.pot || 'hunger';
    sl.power = np.v;
    const isCovered = researchCovered(researchTmpP[0], researchTmpP[1], researchTmpP[2]),
      targetCover = isCovered ? 0.2 : 1;
    sl.coverage = sl.visibleNow ? sl.coverage + (targetCover - sl.coverage) * alphaStep : targetCover;
    if (!sl.visibleNow) {
      sl.visibleNow = true;
      sl.el.hidden = false;
    }
    // If the label overflowed the right edge (or into the Safari strip on the Duo or under the panel), turn it to the left of the ring
    sl.el.dataset.left = sx > limitX - 145 ? '1' : '0';
    sl.el.style.transform = `translate3d(${sx.toFixed(1)}px,${sy.toFixed(1)}px,0)`;
    sl.el.style.opacity = sl.coverage.toFixed(3);
    sl.el.dataset.covered = isCovered ? '1' : '0';
    sl.el.dataset.demand = sl.pot;
    sl.el.dataset.species = F.eel ? 'moray' : F.n;

    const meta = RESEARCH_NEEDS[sl.pot] || RESEARCH_NEEDS.hunger,
      percentVal = Math.round(sl.power * 100),
      arc = Math.round(RESEARCH_CIRCUMFERENCE * (1 - e01(sl.power)) * 10) / 10;
    if (sl.colorKey != meta.color) {
      sl.colorKey = meta.color;
      sl.arc.setAttribute('stroke', meta.color);
      sl.ik.style.color = meta.color;
    }
    if (sl.iconKey != sl.pot) {
      sl.iconKey = sl.pot;
      sl.ik.innerHTML = meta.icon;
    }
    if (sl.skyKey != arc) {
      sl.skyKey = arc;
      sl.arc.setAttribute('stroke-dashoffset', arc);
    }
    const needTitle = tx.needs[sl.pot] || sl.pot,
      textKey = sl.pot + ':' + percentVal;
    if (sl.textKey != textKey) {
      sl.textKey = textKey;
      sl.label.innerHTML = `${needTitle} <i>${percentVal}&nbsp;%</i>`;
      const speciesName = tx.kinds[F.eel ? 'moray' : F.n] || F.n || '',
        stateName = tx.states[F.needState.state] || '';
      sl.el.setAttribute('aria-label', `${speciesName}: ${needTitle} ${percentVal} %${stateName ? ', ' + stateName : ''}`);
    }
  }
}

// ---------- drawing the upper summary and the graph with an explanation
function researchTrendClass(key, trend) {
  if (trend == 'steady') return 'research-tr-calm';
  const bad = RESEARCH_IND_MAP[key] && RESEARCH_IND_MAP[key].bad;
  const good = bad ? trend == 'downward' : trend == 'upward';
  return good ? 'research-tr-ok' : 'research-tr-var';
}

function researchDayText() {
  const timeline = researchTimeline();
  return timeline ? researchT().browsedDay(Math.round(timeline.day)) : '';
}

function researchUpdateSummary() {
  if (!researchDom) return;
  const tx = researchT(),
    describeDay = researchDayText(),
    onAxis = !!describeDay;
  if (researchDom.day) {
    researchDom.day.hidden = !onAxis;
    researchDom.day.textContent = describeDay;
  }
  if (researchDom.summary) researchDom.summary.setAttribute('aria-label', tx.summaryLabel + (onAxis ? ': ' + describeDay : ''));
  for (let i = 0; i < RESEARCH_MAIN.length; i++) {
    const k = RESEARCH_MAIN[i],
      b = researchDom.summaryButtons[k];
    if (!b) continue;
    const v = researchExplanation(k),
      percentVal = Math.round(v.value * 100),
      arrow = tx.trendArrow[v.trend],
      trendText = tx.trend[v.trend],
      ukText = tx.indicators[k];
    b.querySelector('.research-name').textContent = ukText.short;
    b.querySelector('.research-value').textContent = percentVal + ' %';
    const tr = b.querySelector('.research-tr');
    tr.textContent = arrow;
    tr.className = 'research-tr ' + researchTrendClass(k, v.trend);
    b.setAttribute('aria-label', `${ukText.n} ${percentVal} %, ${trendText}`);
    b.setAttribute('aria-expanded', researchOpened == k ? 'true' : 'false');
  }
  if (researchOpened) researchDrawGraph(researchOpened);
}

function researchDrawGraph(key) {
  if (!researchDom || !RESEARCH_IND_MAP[key]) return;
  const tx = researchT(),
    u = RESEARCH_IND_MAP[key],
    ukText = tx.indicators[key],
    v = researchExplanation(key),
    h = researchHistory(key, 60),
    percentVal = Math.round(v.value * 100),
    arrow = tx.trendArrow[v.trend],
    trendText = tx.trend[v.trend];

  researchDom.gTitle.textContent = ukText.n;
  researchDom.gNumber.textContent = percentVal + ' %';
  researchDom.gTrend.textContent = `${arrow} ${trendText}`;
  researchDom.gTrend.className = researchTrendClass(key, v.trend);

  if (researchDom.gOptions && researchDom.gOptions.children)
    for (const b of researchDom.gOptions.children) b.setAttribute('aria-pressed', b.dataset.k == key ? 'true' : 'false');

  // SVG graph (320 × 112)
  const W = 320,
    H_ = 112,
    pl = 30,
    pr = 10,
    pt = 12,
    pb = 16,
    gw = W - pl - pr,
    gh = H_ - pt - pb,
    Y = (value) => pt + (1 - e01(value)) * gh;

  const body = h.body;
  let filePath = '',
    areaOf = '',
    lastX = pl + gw,
    lastY = Y(v.value);
  if (body.length >= 2) {
    const t0 = body[0][0],
      t1 = body[body.length - 1][0],
      span = Math.max(1e-5, t1 - t0);
    for (let i = 0; i < body.length; i++) {
      const x = pl + ((body[i][0] - t0) / span) * gw,
        y = Y(body[i][1]);
      filePath += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      lastX = x;
      lastY = y;
    }
    areaOf = `${filePath}L${lastX.toFixed(1)} ${(pt + gh).toFixed(1)}L${pl} ${(pt + gh).toFixed(1)}Z`;
  } else {
    lastX = pl + gw * 0.5;
    lastY = Y(v.value);
    filePath = `M${pl} ${lastY.toFixed(1)}L${pl + gw} ${lastY.toFixed(1)}`;
  }

  let targetSvg = '';
  if (v.target !== null && isFinite(v.target)) {
    const cy = Y(v.target);
    targetSvg =
      `<line x1="${pl}" y1="${cy.toFixed(1)}" x2="${pl + gw}" y2="${cy.toFixed(1)}" stroke="rgba(255,210,63,.55)" stroke-width="1.2" stroke-dasharray="4 4"/>` +
      `<text x="${pl + gw - 2}" y="${Math.max(10, cy - 3).toFixed(1)}" text-anchor="end" fill="#ffd23f" font-size="9.5" font-weight="600">${tx.target} ${Math.round(v.target * 100)} %</text>`;
  }

  let eventSvg = '';
  if (h.events.length && body.length >= 2) {
    const t0 = body[0][0],
      span = Math.max(1e-5, body[body.length - 1][0] - t0);
    for (let i = 0; i < Math.min(20, h.events.length); i++) {
      const ux = pl + ((h.events[i][0] - t0) / span) * gw;
      eventSvg += `<circle cx="${ux.toFixed(1)}" cy="${(pt + gh + 6).toFixed(1)}" r="2" fill="rgba(255,210,63,.75)"/>`;
    }
  }

  const gradId = 'research_gr';
  researchDom.gSvg.innerHTML =
    `<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${u.color}" stop-opacity=".34"/><stop offset="1" stop-color="${u.color}" stop-opacity=".02"/></linearGradient></defs>` +
    [0, 0.5, 1]
      .map((f) => {
        const y = Y(f).toFixed(1);
        return `<line x1="${pl}" y1="${y}" x2="${pl + gw}" y2="${y}" stroke="rgba(218,244,250,.12)" stroke-width="1"/><text x="${pl - 5}" y="${(+y + 3).toFixed(1)}" text-anchor="end" fill="rgba(218,244,248,.65)" font-size="9.5">${Math.round(f * 100)}</text>`;
      })
      .join('') +
    targetSvg +
    (areaOf ? `<path d="${areaOf}" fill="url(#${gradId})"/>` : '') +
    `<path d="${filePath}" fill="none" stroke="${u.color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<circle cx="${lastX.toFixed(1)}" cy="${lastY.toFixed(1)}" r="4.2" fill="${u.color}" stroke="#041826" stroke-width="1.6"/>` +
    eventSvg;

  if (h.source == 'day') {
    const a = body.length ? Math.floor(body[0][0]) : Math.round(h.day),
      b = body.length ? Math.ceil(body[body.length - 1][0]) : Math.round(h.day);
    researchDom.gAxis.textContent = tx.historyDay(Math.round(h.day), a, b);
  } else if (h.source == 'history' && body.length >= 2) {
    researchDom.gAxis.textContent = tx.historyDays(Math.floor(body[0][0]), Math.ceil(body[body.length - 1][0]));
  } else if (body.length >= 2) {
    const secs = Math.max(1, Math.round(body[body.length - 1][0] - body[0][0]));
    researchDom.gAxis.textContent = tx.historyLive(secs);
  } else {
    researchDom.gAxis.textContent = tx.historyCollects;
  }

  researchDom.gSummary.textContent = v.recap;
  researchDom.gReasons.innerHTML = v.reasons
    .map(
      ([zn, t]) =>
        `<li><b class="${zn == '+' ? 'research-tr-ok' : 'research-tr-var'}" aria-hidden="true">${zn == '+' ? '+' : '−'}</b><span>${t}</span></li>`,
    )
    .join('');
}

// The timeline (#57) calls it on every change of the day: indicators, the day mark and an open graph refresh right away.
function researchRefresh() {
  if (!researchDom || researchMode != 'research') return;
  researchUpdateSummary();
}

function researchOpenGraph(key, trigger = null) {
  if (!researchDom || !RESEARCH_IND_MAP[key]) return;
  if (PL.layout === 'side') {
    researchOpened = key;
    if (trigger) researchLastTrigger = trigger;
    researchDom.graph.hidden = false;
    researchUpdateSummary();
    return;
  }
  if (researchOpened == key && !researchDom.graph.hidden) {
    researchCloseGraph();
    return;
  }
  researchOpened = key;
  if (trigger) researchLastTrigger = trigger;
  researchDom.graph.hidden = false;
  researchUpdateSummary();
}

function researchCloseGraph(returnFocus = false) {
  if (!researchDom) return;
  researchOpened = '';
  researchDom.graph.hidden = true;
  for (const k of RESEARCH_MAIN)
    if (researchDom.summaryButtons[k]) researchDom.summaryButtons[k].setAttribute('aria-expanded', 'false');
  if (returnFocus && researchLastTrigger && typeof researchLastTrigger.focus == 'function') researchLastTrigger.focus();
}

// In the wide layout the graph lives in the panel beside the reef, in the narrow one it is a slide-out graph under the summary.
function researchPanelEl() {
  return typeof document != 'undefined' ? document.getElementById('research-panel') : null;
}
function researchFitLayout(first = false) {
  if (!researchDom) return;
  const panel = researchPanelEl(),
    wideLayout = PL.layout === 'side';
  if (wideLayout && panel && researchDom.graph && typeof panel.append == 'function') {
    if (researchDom.graph.parentNode !== panel) panel.append(researchDom.graph);
    if (!researchOpened) researchOpened = 'k';
    researchDom.graph.hidden = false;
    if (typeof sideArrange == 'function') sideArrange();
    if (!first) researchUpdateSummary();
  } else if (researchDom.graph && researchDom.top && typeof researchDom.top.append == 'function') {
    if (researchDom.graph.parentNode !== researchDom.top) researchDom.top.append(researchDom.graph);
    if ((first || researchWide) && researchOpened) researchCloseGraph(false);
  }
  researchWide = wideLayout;
}

// ---------- creating the DOM layers (only when the menu exists or the Research mode is on)
function researchAddStyle() {
  if (researchStyleAdded) return;
  researchStyleAdded = true;
  const st = document.createElement('style');
  st.textContent = RESEARCH_CSS;
  document.head.append(st);
}

function researchBuildDom() {
  if (researchDom) return;
  researchAddStyle();
  const tx = researchT(),
    root = document.createElement('div');
  root.id = 'research';
  root.hidden = researchMode != 'research';
  root.innerHTML =
    `<div id="research-markers" role="region" aria-label="${tx.markersLabel}"></div>` +
    `<div id="research-top" data-research-top>` +
    `<div id="research-day" role="status" hidden></div>` +
    `<div id="research-summary" role="region" aria-label="${tx.summaryLabel}">` +
    RESEARCH_MAIN.map(
      (k) =>
        `<button type="button" data-k="${k}" aria-expanded="false" aria-controls="research-graph"><span class="research-name">${tx.indicators[k].short}</span><span class="research-ho"><span class="research-value">—</span><span class="research-tr" aria-hidden="true">→</span></span></button>`,
    ).join('') +
    `</div>` +
    `<section id="research-graph" role="region" aria-label="${tx.graphLabel}" hidden>` +
    `<div class="research-g-hl"><div class="research-g-hl-l"><span id="research-g-heading"></span><span id="research-g-number"></span><span id="research-g-trend"></span></div><button type="button" id="research-g-close" aria-label="${tx.closeLabel}">×</button></div>` +
    `<div id="research-g-choices" role="group" aria-label="${tx.pickIndicator}">${RESEARCH_INDICATORS.map(
      (u) => `<button type="button" data-k="${u.k}" aria-pressed="false">${tx.indicators[u.k].short}</button>`,
    ).join('')}</div>` +
    `<svg id="research-g-svg" viewBox="0 0 320 112" aria-hidden="true"></svg>` +
    `<div id="research-g-axis"></div>` +
    `<p id="research-g-recap"></p>` +
    `<ul id="research-g-reasons"></ul>` +
    `</section>` +
    `</div>` +
    `<div id="research-timeline"></div>`;
  document.body.append(root);

  const markers = root.querySelector('#research-markers');
  for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) {
    const el = document.createElement('div');
    el.className = 'research-mark';
    el.hidden = true;
    el.innerHTML =
      `<span class="research-mark-circle" aria-hidden="true"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" fill="rgba(4,24,38,.82)"/><circle cx="18" cy="18" r="14" fill="none" stroke="rgba(218,244,250,.22)" stroke-width="2.8"/><circle class="research-arc" cx="18" cy="18" r="14" fill="none" stroke="#ffbe55" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="${RESEARCH_CIRCUMFERENCE.toFixed(1)}" stroke-dashoffset="${RESEARCH_CIRCUMFERENCE.toFixed(1)}" transform="rotate(-90 18 18)"/></svg><svg class="research-mark-icon" viewBox="0 0 24 24"></svg></span>` +
      `<span class="research-mark-label"></span>`;
    markers.append(el);
    researchSlots[i].el = el;
    researchSlots[i].arc = el.querySelector('.research-arc');
    researchSlots[i].ik = el.querySelector('.research-mark-icon');
    researchSlots[i].label = el.querySelector('.research-mark-label');
  }

  const summary = root.querySelector('#research-summary'),
    graph = root.querySelector('#research-graph'),
    timelineSlot = root.querySelector('#research-timeline'),
    summaryButtons = {};
  for (const b of summary.querySelectorAll('button[data-k]')) {
    const k = b.dataset.k;
    summaryButtons[k] = b;
    b.onclick = () => researchOpenGraph(k, b);
  }
  const gOptions = graph.querySelector('#research-g-choices');
  for (const b of gOptions.querySelectorAll('button[data-k]')) {
    b.onclick = () => {
      researchOpened = b.dataset.k;
      researchUpdateSummary();
    };
  }
  graph.querySelector('#research-g-close').onclick = () => researchCloseGraph(true);

  // Touches and the wheel over the summary, graph or embedded tools do not feed the fish or move the wall
  const stopIt = (el, descendantsOnly) => {
    for (const ev of ['pointerdown', 'wheel', 'keydown'])
      el.addEventListener(ev, (e) => {
        if (descendantsOnly && e.target === el) return;
        e.stopPropagation();
      });
    for (const ev of ['pointermove', 'pointerup', 'pointercancel'])
      el.addEventListener(ev, (e) => {
        if (descendantsOnly && e.target === el) return;
        if (!dr) e.stopPropagation();
      });
  };
  stopIt(summary, false);
  stopIt(graph, false);
  stopIt(timelineSlot, true);

  addEventListener(
    'keydown',
    (e) => {
      if (
        e.key == 'Escape' &&
        !e.repeat &&
        researchMode == 'research' &&
        researchOpened &&
        !graph.hidden &&
        graph.parentNode === researchDom.top
      ) {
        e.stopPropagation();
        e.stopImmediatePropagation();
        researchCloseGraph(true);
      }
    },
    true,
  );

  researchDom = {
    root,
    top: root.querySelector('[data-research-top]'),
    day: root.querySelector('#research-day'),
    summary,
    summaryButtons,
    graph,
    gTitle: graph.querySelector('#research-g-heading'),
    gNumber: graph.querySelector('#research-g-number'),
    gTrend: graph.querySelector('#research-g-trend'),
    gOptions,
    gSvg: graph.querySelector('#research-g-svg'),
    gAxis: graph.querySelector('#research-g-axis'),
    gSummary: graph.querySelector('#research-g-recap'),
    gReasons: graph.querySelector('#research-g-reasons'),
    timelineSlot,
  };
}

// A switch of three modes at the top of the menu. The film only plays, the mode comes back after it
function researchSyncSwitch() {
  if (!researchMenuSwitch) return;
  const inputs = [...researchMenuSwitch.querySelectorAll('input[name=p_mode]')];
  let idx = inputs.findIndex((x) => x.value == researchMode);
  if (idx < 0) idx = 0;
  for (let i = 0; i < inputs.length; i++) inputs[i].checked = inputs[i].value == researchMode;
  researchMenuSwitch.style.setProperty('--i', String(idx));
}

function researchBuildSwitch() {
  const bar = document.getElementById('p_mode_bar');
  if (!bar) return;
  researchAddStyle();
  const tx = researchT();
  bar.innerHTML =
    `<div class="vy" id="p_mode" role="radiogroup" aria-label="${tx.modeLabel}" style="--n:3">` +
    `<label data-mode="reef"><input type="radio" name="p_mode" value="reef"><span>${tx.modes.reef}</span></label>` +
    `<label data-mode="research"><input type="radio" name="p_mode" value="research"><span>${tx.modes.research}</span></label>` +
    `<label data-mode="film"><input type="radio" name="p_mode" value="film"><span>${tx.modes.film}</span></label>` +
    `</div>`;
  researchMenuSwitch = document.getElementById('p_mode');
  researchMenuSwitch.onchange = () => {
    const selectedInput = researchMenuSwitch.querySelector('input:checked');
    if (!selectedInput) return;
    if (selectedInput.value == 'film') DIRECTOR.launch();
    else researchSetMode(selectedInput.value, true);
  };
  researchSyncSwitch();
}

// Called by the director (src/director.js) before setting the reef aside and after bringing it back. SETTINGS.mode does not change, so the film is never saved
let researchFilmFromMenu = false;
function researchFilmStarted() {
  const pn = document.getElementById('pn');
  researchFilmFromMenu = !!pn && pn.dataset.z == '0';
  menuClose();
  if (timelineBrowsing()) timelineReturn(); // the film sets aside the live reef, not the day being browsed
  creatureClose();
  researchBeforeFilm = researchMode;
  researchApplyMode('film');
}
function researchFilmEnded() {
  researchApplyMode(researchBeforeFilm);
  if (researchFilmFromMenu) document.getElementById('pb').focus({ preventScroll: true });
  researchFilmFromMenu = false;
}

function researchSetMode(isNew, save = true) {
  const r = researchGuardMode(isNew);
  SETTINGS.mode = r;
  researchApplyMode(r);
  if (save && PANEL) {
    try {
      localStorage.setItem('utes-panel', JSON.stringify(SETTINGS));
    } catch (e) {}
  }
}

function researchApplyMode(r) {
  researchMode = r;
  document.documentElement.dataset.mode = r;
  if (r == 'research') {
    researchBuildDom();
    researchDom.root.hidden = false;
    researchFitLayout(true);
    if (typeof sideResearchOn == 'function') sideResearchOn();
    researchRecord(T || 0, true);
    researchPickAnimals();
    researchUpdateSummary();
    researchUpdateMarkers(1);
    researchSummaryT = 0;
    researchPickT = 0;
  } else if (researchDom) {
    researchCloseGraph(false);
    if (researchDom.graph && researchDom.top && researchDom.graph.parentNode !== researchDom.top && typeof researchDom.top.append == 'function')
      researchDom.top.append(researchDom.graph);
    researchDom.root.hidden = true;
    if (typeof sideResearchOff == 'function') sideResearchOff();
    for (let i = 0; i < RESEARCH_MAX_MARKERS; i++) {
      researchSlots[i].F = null;
      researchSlots[i].visibleNow = false;
      if (researchSlots[i].el) researchSlots[i].el.hidden = true;
    }
  }
  researchSyncSwitch();
  if (typeof CustomEvent == 'function' && typeof dispatchEvent == 'function')
    dispatchEvent(new CustomEvent('utes-mode', { detail: { mode: r } }));
}

addEventListener('resize', () => {
  if (researchMode == 'research' && researchDom) researchFitLayout(false);
});
addEventListener('orientationchange', () => {
  if (researchMode == 'research' && researchDom) researchFitLayout(false);
});

// A step from the main loop (src/life.js): outside the Research mode it returns right on the first line
function researchStep(dt) {
  if (researchMode != 'research') return;
  if (!researchTimeline()) researchRecord(T || 0, false);
  researchPickT += dt;
  if (researchPickT >= 0.25) {
    researchPickT = 0;
    researchPickAnimals();
  }
  researchUpdateMarkers(dt);
  researchSummaryT += dt;
  if (researchSummaryT >= 0.5) {
    researchSummaryT = 0;
    researchUpdateSummary();
  }
}

// Initialisation after the panel has loaded: #research goes first, otherwise the remembered mode from utes-panel holds
{
  const fromAddress = H.get('mode') || (H.has('research') ? 'research' : '');
  const initial = fromAddress ? researchGuardMode(fromAddress) : PANEL ? researchGuardMode(SETTINGS.mode) : 'reef';
  if (PANEL) {
    researchBuildSwitch();
    researchBuildDom();
  }
  if (initial != 'reef') researchSetMode(initial, false);
  else {
    researchMode = 'reef';
    SETTINGS.mode = 'reef';
    document.documentElement.dataset.mode = 'reef';
    researchSyncSwitch();
  }
}
