// ---------- creature card: a long press opens notes, needs and history
const CREATURE_STATE = {
  target: null,
  element: null,
  chart: [],
  follow: 0,
  sampled: 0,
  updated: 0,
  opener: null,
  host: null,
  hostHidden: false,
  needsSig: '',
  diarySig: '',
  editing: false,
  cameraY: null,
};
const creatureEscape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// short neutral fish names that work in both Czech and English
const CREATURE_NAMES = [
  'Mango',
  'Koral',
  'Luna',
  'Nori',
  'Pip',
  'Riki',
  'Mio',
  'Zuri',
  'Kito',
  'Lumo',
  'Tiko',
  'Piko',
  'Rumi',
  'Fiki',
  'Kiki',
  'Lolo',
  'Momo',
  'Dodo',
  'Bibo',
  'Coco',
  'Fifi',
  'Gigi',
  'Koko',
  'Lulu',
  'Mimi',
  'Nana',
  'Rara',
  'Sasa',
  'Toto',
  'Vivi',
  'Zaza',
  'Yoyo',
  'Aki',
  'Emi',
  'Ivi',
  'Oli',
  'Ula',
  'Eli',
  'Ari',
  'Neri',
  'Sol',
  'Mar',
  'Tali',
  'Suni',
  'Riva',
  'Moka',
  'Lomi',
  'Kumi',
];
function creatureHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
function creatureUsedNames(F) {
  const used = new Set();
  const add = (G) => {
    if (G && G !== F && typeof G.cardName == 'string' && G.cardName) used.add(G.cardName);
  };
  if (typeof FISH != 'undefined') for (const G of FISH) add(G);
  if (typeof SCHOOLS != 'undefined') for (const h of SCHOOLS) for (const G of h.F) add(G);
  if (typeof MORAY != 'undefined' && MORAY) add(MORAY);
  if (typeof HOST != 'undefined' && HOST) add(HOST);
  return used;
}
function creaturePickName(F, key, forbidden) {
  const used = creatureUsedNames(F),
    start = creatureHash(key) % CREATURE_NAMES.length;
  for (let i = 0; i < CREATURE_NAMES.length; i++) {
    const n = CREATURE_NAMES[(start + i) % CREATURE_NAMES.length];
    if (!used.has(n) && !(forbidden && forbidden.has(n))) return n;
  }
  let j = 2;
  while (used.has(`${CREATURE_NAMES[start]} ${j}`) || (forbidden && forbidden.has(`${CREATURE_NAMES[start]} ${j}`)))
    j++;
  return `${CREATURE_NAMES[start]} ${j}`;
}
function creatureOldName(kind, base, idx) {
  if (typeof kind != 'string' || !kind.trim()) return true;
  for (const j of ['cs', 'en']) {
    const sp = typeof TEXTS != 'undefined' && TEXTS[j] && TEXTS[j]['species.' + base];
    if (typeof sp == 'string' && kind === `${sp} ${idx + 1}`) return true;
  }
  return false;
}
function creatureHasText(k) {
  return typeof TEXTS != 'undefined' && TEXTS[LANG] && typeof TEXTS[LANG][k] == 'string';
}
function creatureText(k, fallback) {
  return creatureHasText(k) ? tx(k) : tx(fallback);
}
function creatureSpeciesName(key) {
  if (!key) return tx('card.unnamed');
  if (key == 'coral' && creatureHasText('card.coralName')) return tx('card.coralName');
  const k = 'species.' + key;
  return creatureHasText(k) ? tx(k) : String(key);
}
const creatureType = (x) =>
  x?.species == 'coral' || x?.species == 'anemone'
    ? x.object.kind == 'anemone'
      ? 'anemone'
      : 'coral'
    : x?.species == 'crumb'
      ? 'crumb'
      : 'animal';
const creatureAtlasKey = (x) => {
  const F = x.object;
  if (x.species == 'coral') return F.kind;
  if (x.species == 'anemone') return 'anemone';
  if (F == MORAY || F?.eel) return 'moray';
  if (F == HOST || (F?.who && !F.n && !F.kind)) return F.who || 'turtle';
  if (typeof F.n == 'string') return F.n; // small creatures have in n the direction of the surface they sit on
  if (JELLY_GROUPS.some((h) => h.M.includes(F))) return 'jellyfish';
  if (WORMS.some((g) => g.w.includes(F))) return 'worm';
  if (URCHINS.includes(F)) return 'urchin';
  if (SNAILS.includes(F)) return 'snail';
  if (SHRIMPS.includes(F)) return 'shrimp';
  if (CRINOIDS.includes(F)) return 'crinoid';
  if (F.type == 'starfish') return 'starfish';
  return 'plankton';
};
const creatureAtlas = (k) =>
  ATLAS_ALL.find((a) => a.k == k) || (k == 'anthiasM' ? ATLAS_ALL.find((a) => a.k == 'anthias') : null);
// names and identity of animals: the same keys as in earlier saves (species:order), so old names stay valid
function creatureStored() {
  if (typeof ST == 'undefined' || !ST || typeof ST != 'object') return null;
  if (!ST.creatures || typeof ST.creatures != 'object') ST.creatures = {};
  if (!ST.creatures.fishes || typeof ST.creatures.fishes != 'object' || Array.isArray(ST.creatures.fishes))
    ST.creatures.fishes = {};
  return ST.creatures.fishes;
}
function creatureRewriteHistory(old, fresh) {
  if (!old || old === fresh) return;
  const o = String(old).slice(0, 24),
    n = String(fresh).slice(0, 24);
  const rewrite = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const u of arr) {
      if (!Array.isArray(u)) continue;
      if (String(u[2] ?? '') === o) u[2] = n;
      if (String(u[3] ?? '') === o) u[3] = n;
    }
  };
  if (typeof ECO_HIST != 'undefined') rewrite(ECO_HIST.u);
  if (typeof ST != 'undefined' && ST && ST.ecoHistory && ST.ecoHistory !== ECO_HIST) rewrite(ST.ecoHistory.u);
}
// A fish eaten by a predator takes its name and diary with it. In time another one takes its place in the school and gets a new name,
// otherwise the diary of a living fish would say that it was caught.
function creatureDied(F) {
  const fishes = creatureStored();
  if (!fishes || !F || !F.cardId) return;
  const e = fishes[F.cardId];
  fishes[F.cardId] = { generation: ((e && +e.generation) || 0) + 1 };
}
function creatureNamesFromDiary() {
  const s = new Set();
  if (typeof ECO_HIST != 'undefined') for (const u of ECO_HIST.u) (s.add(u[2]), s.add(u[3]));
  return s;
}
function creatureAssign(F, hadName) {
  if (!F || typeof F != 'object') return '';
  if (F.eaten && F.cardName) return F.cardName; // the key may already belong to the fish that came to its place
  if (!F.cardId) {
    let key = '';
    if (F.eel) key = 'moray:' + (Number.isFinite(F.i) ? F.i : 0);
    else if (F.n) {
      const used = new Set();
      const scan = (G) => {
        if (G && G !== F && typeof G.cardId == 'string' && G.cardId.startsWith(F.n + ':')) used.add(G.cardId);
      };
      if (typeof FISH != 'undefined') for (const G of FISH) scan(G);
      if (typeof SCHOOLS != 'undefined') for (const h of SCHOOLS) for (const G of h.F) scan(G);
      let i = 0;
      while (used.has(F.n + ':' + i)) i++;
      key = F.n + ':' + i;
    } else if (F.who && !F.kind) key = String(F.who) + ':0';
    else return '';
    F.cardId = key;
  }
  const fishes = creatureStored();
  if (!fishes) return F.cardName || '';
  const base = F.eel ? 'moray' : F.n || (F.who && !F.kind ? F.who : ''),
    idx = +String(F.cardId).split(':').pop() || 0;
  const wasKnown =
    hadName !== undefined
      ? !!hadName
      : !!(
          typeof ST != 'undefined' &&
          ST &&
          ST.creatures &&
          ST.creatures.fishes &&
          typeof ST.creatures.fishes == 'object' &&
          !Array.isArray(ST.creatures.fishes)
        );
  let e = fishes[F.cardId];
  if (e && +e.generation > 0 && !e.name) {
    e.name = creaturePickName(F, F.cardId + '#' + e.generation, creatureNamesFromDiary());
    e.from = reefDay();
    e.sinceKnown = true;
  } else if (!e || typeof e != 'object' || Array.isArray(e)) {
    e = fishes[F.cardId] = { name: creaturePickName(F, F.cardId) };
    if (!PREVIEW && wasKnown) {
      e.from = reefDay();
      e.sinceKnown = true;
    }
  } else {
    if (creatureOldName(e.name, base, idx)) {
      const old = e.name;
      e.name = creaturePickName(F, F.cardId);
      creatureRewriteHistory(old, e.name);
    }
    if (e.sinceKnown !== true || !Number.isFinite(+e.from)) {
      delete e.from;
      delete e.sinceKnown;
    }
  }
  F.cardName = e.name;
  return F.cardName;
}
function creatureAssignAll() {
  const hadName = !!(
    typeof ST != 'undefined' &&
    ST &&
    ST.creatures &&
    typeof ST.creatures == 'object' &&
    ST.creatures.fishes &&
    typeof ST.creatures.fishes == 'object' &&
    !Array.isArray(ST.creatures.fishes)
  );
  if (typeof FISH != 'undefined') for (const F of FISH) creatureAssign(F, hadName);
  if (typeof SCHOOLS != 'undefined') for (const h of SCHOOLS) for (const F of h.F) creatureAssign(F, hadName);
  if (typeof MORAY != 'undefined' && MORAY) creatureAssign(MORAY, hadName);
  if (typeof HOST != 'undefined' && HOST) creatureAssign(HOST, hadName);
}
function creatureRef(x) {
  if (x == null) return '';
  if (typeof x != 'object') return String(x);
  if (x.cardName) return x.cardName;
  if (x.n || x.eel || (x.who && !x.kind)) return creatureAssign(x) || '';
  return String(x.kind || '');
}
function creatureLeave(F) {
  if (!F || F.cardLeft) return;
  F.cardLeft = true;
  if (typeof ecoEvent == 'function') ecoEvent('departure', F, '', F.p || null, 0.55);
}
function creatureReturn(F) {
  if (!F || !F.cardLeft) return;
  F.cardLeft = false;
  if (typeof ecoEvent == 'function') ecoEvent('return', F, '', F.p || null, 0.4);
}
function creatureLeaveChange(F, o) {
  if (o) creatureLeave(F);
  else creatureReturn(F);
}
function creatureFood(F) {
  if (!F) return;
  if (F.cardAteT !== undefined && typeof T != 'undefined' && T - F.cardAteT < 8) return;
  if (typeof T != 'undefined') F.cardAteT = T;
  if (typeof ecoEvent == 'function') ecoEvent('food', F, '', F.p || null, 0.35);
}
function creatureCleaning(F, who) {
  if (!F || typeof ecoEvent != 'function') return;
  ecoEvent('cleaning', who || '', F, F.p || null, 0.35);
}
function creatureIdentity(x) {
  const F = x.object,
    t = creatureType(x),
    a = creatureAtlas(creatureAtlasKey(x));
  if (t == 'animal' && F && (F.n || F.eel || (F.who && !F.kind))) {
    const name = creatureAssign(F) || '';
    const nm = String(name).slice(0, 24);
    return { name, match: nm ? [nm, String(F.cardId || '')].filter(Boolean) : [], strict: true };
  }
  const key = a?.k || creatureAtlasKey(x) || '';
  const name = key ? creatureSpeciesName(key) : '';
  return { name, match: [key, name, F?.kind].filter(Boolean).map((v) => String(v).slice(0, 24)), strict: false };
}
const CREATURE_EVENT_ACTOR = {
  feeding: 'feeding',
  food: 'food',
  nibbling: 'nibbling',
  hunt: 'hunt',
  capture: 'capture',
  hunted: 'capture',
  cleaning: 'cleaningActor',
  sheltering: 'sheltering',
  return: 'return',
  departure: 'departure',
  arrival: 'arrival',
  thunderstorm: 'thunderstorm',
  new_coral: 'new_coral',
  visitor: 'visitor',
  rarity: 'rarity',
  litter: 'litter',
  litter_removed: 'litter_removed',
  starfish: 'starfish',
  starfish_gone: 'starfish_gone',
};
const CREATURE_EVENT_TARGET = {
  feeding: 'feeding',
  food: 'food',
  nibbling: 'nibbling',
  hunt: 'huntTarget',
  capture: 'captureTarget',
  hunted: 'captureTarget',
  cleaning: 'cleaning',
  sheltering: 'sheltering',
  return: 'return',
  departure: 'departure',
  arrival: 'arrival',
  thunderstorm: 'thunderstorm',
  new_coral: 'new_coral',
  visitor: 'visitor',
  rarity: 'rarity',
  litter: 'litter',
  litter_removed: 'litter_removed',
  starfish: 'starfish',
  starfish_gone: 'starfish_gone',
};
function creatureDiary(x) {
  if (typeof ecoHistory != 'function') return [];
  let ud = [];
  try {
    const h = ecoHistory(-Infinity, Infinity);
    ud = Array.isArray(h?.events) ? h.events : [];
  } catch (e) {}
  const id = creatureIdentity(x),
    kind = creatureType(x);
  if (!id.match.length) return [];
  const out = [];
  for (let i = ud.length - 1; i >= 0 && out.length < 8; i--) {
    const u = ud[i];
    if (!Array.isArray(u)) continue;
    const who = String(u[2] ?? ''),
      whom = String(u[3] ?? '');
    const isActor = !!who && id.match.includes(who),
      isTarget = !!whom && id.match.includes(whom);
    if (!isActor && !isTarget) continue;
    const type = String(u[1] || '');
    let key = isActor ? CREATURE_EVENT_ACTOR[type] || '' : '';
    if (!key && isTarget)
      key = type == 'cleaning' && kind == 'animal' ? 'cleaningTarget' : CREATURE_EVENT_TARGET[type] || '';
    if (!key) key = 'other';
    const event = creatureText('card.event.' + key, 'card.event.other');
    const day = Math.max(0, Math.floor(+u[0] || 0));
    const row = tx('card.diary.line', { event, day });
    if (!out.includes(row)) out.push(row);
  }
  return out;
}
function creatureReefArrival(F, a) {
  const id = F.cardId || F.timelineId || '';
  if (typeof TIMELINE_FISH_PLAN != 'undefined' && Array.isArray(TIMELINE_FISH_PLAN)) {
    const p = TIMELINE_FISH_PLAN.find((q) => q.id === id || (F.timelineId && q.id === F.timelineId));
    if (p && p.from !== null && Number.isFinite(+p.from)) return +p.from;
  }
  if (F.school && typeof TIMELINE_SCHOOL_PLAN != 'undefined' && Array.isArray(TIMELINE_SCHOOL_PLAN)) {
    const p = TIMELINE_SCHOOL_PLAN.find((q) => q.j === F.school.j);
    if (p && p.from !== null && Number.isFinite(+p.from)) return +p.from;
  }
  if (a && typeof a.from == 'number' && Number.isFinite(a.from)) return a.from;
  return null;
}
function creatureWords(x) {
  const F = x.object,
    kind = creatureType(x),
    key = creatureAtlasKey(x),
    a = creatureAtlas(key),
    species = key ? creatureSpeciesName(key) : '',
    latin = a?.la ? (a.radius ? tx('latin.' + a.radius, { name: a.la }) : a.la) : '';
  if (kind == 'coral' || kind == 'anemone') {
    const p = conditions(F),
      state = kind == 'anemone' ? tx('card.state.anemone') : tx('card.state.coral'),
      age = tx('card.age.onReef', { n: Math.max(0, Math.round(DAYS - (F.day || 0))) });
    return {
      a,
      key,
      species,
      latin,
      name: species,
      age,
      state,
      stateLine: state,
      needs: [
        [tx('card.need.health'), p.health],
        [tx('card.need.light'), p.light],
        [tx('card.need.algae'), p.algae],
        [tx('card.need.growth'), p.growth],
      ],
      editable: false,
    };
  }
  if (kind == 'animal' && F.needState) {
    const P = needsOf(F);
    let stateKey = P.state,
      reasonKey = P.reason;
    if (F.eaten) {
      stateKey = 'hunted';
      reasonKey = 'predator';
    } else if (stateKey == 'hunted') reasonKey = 'predator';
    const state = creatureText('card.state.' + stateKey, 'card.state.wandering'),
      reason = creatureText('card.reason.' + reasonKey, 'card.reason.comfort'),
      editable = !!F.n,
      name = editable || F.eel || (F.who && !F.kind) ? creatureAssign(F) || species : species;
    const savedState = F.cardId ? creatureStored()?.[F.cardId] : null;
    let from =
      savedState && savedState.sinceKnown === true && Number.isFinite(+savedState.from) ? +savedState.from : null;
    if (from === null) from = creatureReefArrival(F, a);
    const age = from !== null && from <= DAYS ? tx('card.age.onReef', { n: Math.max(0, Math.round(DAYS - from)) }) : '';
    return {
      a,
      key,
      species,
      latin,
      name,
      age,
      state,
      reason,
      stateLine: stateKey == 'hunted' ? tx('card.caught') : tx('card.doingLine', { state, reason }),
      needs: Object.entries(P.needs).map(([k, v]) => [creatureText('card.need.' + k, 'card.need.hunger'), v]),
      editable,
    };
  }
  const state = tx('card.state.simple');
  return {
    a,
    key,
    species,
    latin,
    name: species || state,
    age: '',
    state,
    stateLine: state,
    needs: [],
    editable: false,
  };
}
function creatureIsGone(x) {
  const F = x?.object;
  if (!F) return true;
  if (F.eaten) return true;
  if (creatureType(x) != 'animal') return false;
  if (F.leaving && F.outside) return true;
  if (F.gone && F.outside) return true;
  if (F.cardLeft && F.outside) return true;
  if (F.host && typeof FISH != 'undefined' && !FISH.includes(F)) return true;
  if (F.small && typeof SCHOOLS != 'undefined' && !SCHOOLS.some((h) => h.F.includes(F))) return true;
  if (F.eel && typeof MORAY != 'undefined' && F !== MORAY) return true;
  if (F.who && !F.n && typeof HOST != 'undefined' && F !== HOST) return true;
  return false;
}
function creatureChart(n) {
  return Array.from(
    { length: n },
    (_, j) =>
      `<path d="${CREATURE_STATE.chart
        .map(
          (row, i) =>
            `${i ? 'L' : 'M'}${(i * 300) / Math.max(1, CREATURE_STATE.chart.length - 1)} ${44 - (row[j] || 0) * 40}`,
        )
        .join(' ')}"/>`,
  ).join('');
}
function creatureCreate() {
  const e = document.createElement('section');
  e.id = 'creature-card';
  e.setAttribute('role', 'dialog');
  e.setAttribute('aria-modal', 'false');
  e.setAttribute('aria-label', tx('card.label'));
  e.hidden = true;
  e.innerHTML =
    '<button type="button" class="cc-close">×</button>' +
    '<div class="cc-scroll"><div class="cc-content">' +
    '<header><small class="cc-latin"></small><h2 class="cc-name"></h2><p class="cc-sub"><span class="cc-species"></span><span class="cc-age"></span></p></header>' +
    '<div class="cc-doing"><h3></h3><p class="cc-state"></p></div>' +
    '<div class="cc-needs-box"><h3></h3><div class="cc-needs"></div><svg class="cc-chart" viewBox="0 0 300 48" role="img"><g></g></svg></div>' +
    '<div class="cc-diary-box"><h3></h3><ol class="cc-diary"></ol></div>' +
    '<a class="cc-atlas" href="#atlas"></a>' +
    '</div></div>';
  const stop = (ev) => ev.stopPropagation();
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel']) e.addEventListener(ev, stop);
  e.querySelector('.cc-scroll').addEventListener('scroll', creatureScrollState, { passive: true });
  e.addEventListener('keydown', creatureKeydown);
  e.querySelector('.cc-close').addEventListener('click', creatureClose);
  const link = e.querySelector('.cc-atlas');
  link.addEventListener('click', (ev) => {
    ev.preventDefault();
    const n = link.dataset.atlas;
    if (!n) return;
    creatureClose();
    menuAtlas(n);
  });
  const h = e.querySelector('.cc-name');
  h.addEventListener('focus', () => {
    CREATURE_STATE.editing = true;
  });
  h.addEventListener('blur', () => {
    CREATURE_STATE.editing = false;
    creatureRenameFromInput();
  });
  h.addEventListener('keydown', (ev) => {
    if (ev.key == 'Enter') {
      ev.preventDefault();
      h.blur();
    }
  });
  return e;
}
function creatureKeydown(ev) {
  const e = CREATURE_STATE.element;
  if (!e) return;
  if (ev.key == 'Escape') {
    ev.preventDefault();
    ev.stopPropagation();
    creatureClose();
    return;
  }
  if (ev.key == 'Tab') {
    const f = [...e.querySelectorAll('button,a[href],h2[contenteditable="true"]')].filter(
      (el) => !el.closest('[hidden]') && el.offsetParent !== null,
    );
    if (f.length) {
      const first = f[0],
        last = f[f.length - 1];
      if (ev.shiftKey && (document.activeElement === first || !e.contains(document.activeElement))) {
        ev.preventDefault();
        last.focus();
      } else if (!ev.shiftKey && (document.activeElement === last || !e.contains(document.activeElement))) {
        ev.preventDefault();
        first.focus();
      }
    }
  }
  ev.stopPropagation();
}
function creatureScrollState() {
  const e = CREATURE_STATE.element;
  if (!e) return;
  const sc = e.querySelector('.cc-scroll');
  if (!sc) return;
  e.dataset.more = sc.scrollHeight - sc.clientHeight - sc.scrollTop > 4 ? 'true' : 'false';
}
function creaturePaint(x) {
  const e = CREATURE_STATE.element;
  if (!e) return;
  const q = creatureWords(x),
    t = creatureType(x),
    F = x.object;
  e.dataset.kind = t;
  e.setAttribute('aria-label', tx('card.label'));
  const cid = F?.cardId || creatureAtlasKey(x) || '';
  if (cid) e.dataset.creature = cid;
  else delete e.dataset.creature;
  const close = e.querySelector('.cc-close');
  close.setAttribute('aria-label', tx('card.close'));
  const doingBox = e.querySelector('.cc-doing');
  doingBox.querySelector('h3').textContent = tx('card.doing');
  const needsBox = e.querySelector('.cc-needs-box');
  needsBox.querySelector('h3').textContent = tx('card.needs');
  const diaryBox = e.querySelector('.cc-diary-box');
  diaryBox.querySelector('h3').textContent = tx('card.diary');
  const chart = e.querySelector('.cc-chart');
  chart.setAttribute('aria-label', tx('card.chartAria'));
  const h = e.querySelector('.cc-name');
  if (!(CREATURE_STATE.editing || document.activeElement === h)) h.textContent = q.name;
  if (q.editable) {
    if (h.getAttribute('contenteditable') !== 'true') h.contentEditable = 'true';
    h.setAttribute('role', 'textbox');
    h.setAttribute('aria-label', tx('card.nameAria'));
    h.spellcheck = false;
  } else {
    h.removeAttribute('contenteditable');
    h.removeAttribute('role');
    h.removeAttribute('aria-label');
  }
  const latin = e.querySelector('.cc-latin');
  latin.textContent = q.latin || '';
  latin.hidden = !q.latin;
  e.querySelector('.cc-species').textContent = q.species || '';
  e.querySelector('.cc-age').textContent = q.age || '';
  e.querySelector('.cc-state').textContent = q.stateLine || q.state || '';
  if (q.needs.length) {
    needsBox.hidden = false;
    const sig = q.needs.map(([n]) => n).join('|'),
      ne = e.querySelector('.cc-needs');
    if (sig !== CREATURE_STATE.needsSig || !ne.children.length) {
      CREATURE_STATE.needsSig = sig;
      ne.innerHTML = q.needs
        .map(
          ([n]) =>
            `<label><span class="cc-need-name">${creatureEscape(n)}</span><span class="cc-bar" role="progressbar" aria-label="${creatureEscape(n)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><b></b></span><span class="cc-need-value"></span></label>`,
        )
        .join('');
    }
    const rows = [...ne.querySelectorAll('label')],
      tall = t == 'animal';
    q.needs.forEach(([, v], i) => {
      const value = Math.max(0, Math.min(1, +v || 0)),
        row = rows[i];
      if (!row) return;
      const pct = Math.round(value * 100),
        bar = row.querySelector('.cc-bar'),
        fill = bar?.querySelector('b');
      if (bar) {
        bar.setAttribute('aria-valuenow', String(pct));
        bar.setAttribute('aria-valuetext', tx('value.percent', { n: pct }));
      }
      if (fill) fill.style.transform = `scaleX(${value})`;
      row.classList.toggle('cc-high', tall && value >= 0.7);
      row.querySelector('.cc-need-value').textContent = tx('value.percent', { n: pct });
    });
    const g = chart.querySelector('g');
    g.innerHTML =
      CREATURE_STATE.chart.length && CREATURE_STATE.chart[0].length == q.needs.length
        ? creatureChart(q.needs.length)
        : '';
  } else {
    needsBox.hidden = true;
    CREATURE_STATE.needsSig = '';
  }
  const d = creatureDiary(x),
    dsig = d.join('\n');
  if (dsig !== CREATURE_STATE.diarySig) {
    CREATURE_STATE.diarySig = dsig;
    e.querySelector('.cc-diary').innerHTML = d.length
      ? d.map((s) => `<li>${creatureEscape(s)}</li>`).join('')
      : `<li class="cc-empty">${creatureEscape(tx('card.diary.empty'))}</li>`;
  }
  const link = e.querySelector('.cc-atlas');
  if (q.a && q.a.k) {
    link.hidden = false;
    link.dataset.atlas = q.a.k;
    link.textContent = `${tx('card.atlas')} ↗`;
  } else {
    link.hidden = true;
    link.removeAttribute('data-atlas');
    link.textContent = '';
  }
  creatureScrollState();
}
function creatureRenameFromInput() {
  const x = CREATURE_STATE.target,
    e = CREATURE_STATE.element;
  if (!x || !e) return;
  const F = x.object;
  if (!(creatureType(x) == 'animal' && F.n)) return;
  const h = e.querySelector('.cc-name'),
    v = (h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  if (!v) {
    h.textContent = F.cardName || creatureAssign(F) || '';
    return;
  }
  if (v === F.cardName) return;
  const old = String(F.cardName || '').slice(0, 24),
    newName = v.slice(0, 24),
    fishes = creatureStored();
  if (fishes && F.cardId && fishes[F.cardId] && typeof fishes[F.cardId] == 'object') fishes[F.cardId].name = v;
  F.cardName = v;
  creatureRewriteHistory(old, newName);
  CREATURE_STATE.diarySig = '';
  if (typeof ecoSave == 'function') ecoSave();
  else if (typeof saveState == 'function') saveState();
}
function creatureHost() {
  if (typeof PL == 'undefined' || PL.layout != 'side') return null;
  const els = typeof document.querySelectorAll == 'function' ? [...document.querySelectorAll('#research-panel')] : [];
  const visible = (el) => !el.hidden && !(el.closest && el.closest('[hidden]'));
  return (
    els.find(visible) ||
    els.find((el) => !el.closest || !el.closest('[hidden]')) ||
    els[0] ||
    document.getElementById('research-panel')
  );
}
function creaturePlace(e) {
  const host = creatureHost(),
    prev = CREATURE_STATE.host;
  if (host) {
    if (prev && prev !== host) {
      if (CREATURE_STATE.hostHidden && prev.contains(e) && prev.childElementCount <= 1) prev.hidden = true;
    }
    if (prev !== host) {
      CREATURE_STATE.host = host;
      CREATURE_STATE.hostHidden = !!host.hidden;
      if (host.hidden) host.hidden = false;
      host.append(e);
    } else if (host.hidden) {
      host.hidden = false;
      CREATURE_STATE.hostHidden = true;
    }
    e.dataset.embed = 'true';
  } else {
    if (prev) {
      if (CREATURE_STATE.hostHidden && prev.contains(e) && prev.childElementCount <= 1) prev.hidden = true;
      CREATURE_STATE.host = null;
      CREATURE_STATE.hostHidden = false;
    }
    if (e.parentElement !== document.body) document.body.append(e);
    delete e.dataset.embed;
  }
}
function creatureOpen(x) {
  if (!x || !x.object) return false;
  const t = creatureType(x),
    F = x.object;
  if (t == 'animal' && (F.n || F.eel || (F.who && !F.kind))) creatureAssign(F);
  if (!CREATURE_STATE.element) CREATURE_STATE.element = creatureCreate();
  const e = CREATURE_STATE.element,
    fresh = e.hidden,
    same = CREATURE_STATE.target?.object === x.object;
  if (fresh) {
    CREATURE_STATE.opener =
      document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    CREATURE_STATE.cameraY = whereTo.cy;
    e.hidden = false;
  }
  CREATURE_STATE.target = x;
  if (!same) {
    CREATURE_STATE.chart = [];
    CREATURE_STATE.sampled = 0;
    CREATURE_STATE.needsSig = '';
    CREATURE_STATE.diarySig = '';
    CREATURE_STATE.editing = false;
    const q = creatureWords(x);
    if (q.needs.length) CREATURE_STATE.chart.push(q.needs.map(([, v]) => Math.max(0, Math.min(1, +v || 0))));
    const sc = e.querySelector('.cc-scroll');
    if (sc) sc.scrollTop = 0;
  }
  creaturePlace(e);
  creaturePaint(x);
  CREATURE_STATE.updated = performance.now();
  if (fresh || !e.contains(document.activeElement)) {
    const c = e.querySelector('.cc-close');
    if (c && typeof c.focus == 'function') c.focus({ preventScroll: true });
  }
  creatureFollow();
  return true;
}
function creatureClose() {
  const e = CREATURE_STATE.element;
  if (e) {
    const wasFocus = e.contains(document.activeElement);
    if (wasFocus && document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!e.hidden) {
      e.hidden = true;
      if (CREATURE_STATE.host && CREATURE_STATE.hostHidden && CREATURE_STATE.host.childElementCount <= 1)
        CREATURE_STATE.host.hidden = true;
    }
    const opener = CREATURE_STATE.opener;
    CREATURE_STATE.opener = null;
    if (wasFocus) {
      if (opener && opener.isConnected && typeof opener.focus == 'function') opener.focus({ preventScroll: true });
      else if (typeof cv != 'undefined' && cv && typeof cv.focus == 'function' && !opener)
        document.activeElement?.blur?.();
      else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    }
  }
  CREATURE_STATE.target = null;
  CREATURE_STATE.editing = false;
  CREATURE_STATE.diarySig = '';
  CREATURE_STATE.needsSig = '';
  if (CREATURE_STATE.cameraY !== null) {
    whereTo.cy = clampTo(BOTTOM, TOP, CREATURE_STATE.cameraY);
    CREATURE_STATE.cameraY = null;
  }
  clearInterval(CREATURE_STATE.follow);
  CREATURE_STATE.follow = 0;
}
function creatureFollowTick() {
  const x = CREATURE_STATE.target,
    e = CREATURE_STATE.element;
  if (!x || !e || e.hidden) return;
  const now = performance.now(),
    gone = creatureIsGone(x);
  if (gone && x.object && !x.object.eaten && !x.object.cardLeft) creatureLeave(x.object);
  if (gone || now - CREATURE_STATE.updated > 400) {
    CREATURE_STATE.updated = now;
    creaturePaint(x);
  }
  if (!gone && now - CREATURE_STATE.sampled > 1800) {
    CREATURE_STATE.sampled = now;
    const q = creatureWords(x);
    if (q.needs.length) {
      CREATURE_STATE.chart.push(q.needs.map(([, v]) => Math.max(0, Math.min(1, +v || 0))));
      if (CREATURE_STATE.chart.length > 24) CREATURE_STATE.chart.shift();
      const svg = e.querySelector('.cc-chart');
      if (svg && svg.querySelector('g')) svg.querySelector('g').innerHTML = creatureChart(q.needs.length);
    }
  }
  if (gone) return;
  const p = x.object.p || x.object.st || x.object.hl;
  if (!p) return;
  const q = toImage(p);
  if (!q) return;
  const box = e.getBoundingClientRect(),
    embedded = e.dataset.embed == 'true',
    top = 28,
    bottom = embedded ? PL.vh - 24 : Math.max(top + 40, box.top - 36);
  if (q[1] > bottom || q[1] < top) {
    const target = q[1] > bottom ? bottom : top,
      // by how many pixels the creature should move back into the free area above the card
      deltaPx = q[1] - target,
      ppm = PL.h / Math.max(1, 2 * TGY * (EYE ? EYE[2] : 79));
    // the camera position is computed from where the camera really is (whereTo.y), not from the target it has not reached yet,
    // so it does not spin up and does not run into the stop
    if (!FREE_PAN || !FREE_PAN(-deltaPx / ppm)) whereTo.cy = clampTo(BOTTOM, TOP, whereTo.y - deltaPx / ppm);
  }
}
function creatureFollow() {
  clearInterval(CREATURE_STATE.follow);
  creatureFollowTick();
  CREATURE_STATE.follow = setInterval(creatureFollowTick, 140);
}
function creatureCardInit() {
  if (document.getElementById('creature-card-style')) return;
  if (cv) {
    cv.tabIndex = 0;
    cv.setAttribute('aria-label', tx('card.canvasAria'));
  }
  const s = document.createElement('style');
  s.id = 'creature-card-style';
  s.textContent =
    '#creature-card{--foam:#eef8fa;--mutedText:rgba(226,243,247,.78);--yellow:#ffd23f;--plate:rgba(214,240,247,.12);--calm:cubic-bezier(.22,.9,.24,1);box-sizing:border-box;position:fixed;z-index:8;left:max(12px,env(safe-area-inset-left));bottom:max(72px,env(safe-area-inset-bottom));right:auto;width:min(360px,calc(100vw - 24px));max-height:50vh;max-height:50dvh;display:flex;flex-direction:column;overflow:hidden;border-radius:28px;color:var(--foam);background:rgba(7,48,67,.88);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);box-shadow:0 18px 50px rgba(1,16,28,.42),inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-text-size-adjust:100%}' +
    '#creature-card[hidden]{display:none!important}#creature-card *{box-sizing:border-box}#creature-card button{font:inherit;color:inherit;margin:0;border:0;background:none;cursor:pointer;touch-action:manipulation}' +
    '#creature-card :focus-visible{outline:2px solid var(--yellow);outline-offset:2px}' +
    '#creature-card .cc-close{position:absolute;z-index:2;right:12px;top:10px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:var(--plate);font-size:26px;line-height:1}' +
    '#creature-card .cc-close:active{background:rgba(214,240,247,.24)}' +
    '#creature-card .cc-scroll{position:relative;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:18px 20px 22px;touch-action:pan-y;scrollbar-width:none}' +
    '#creature-card .cc-scroll::-webkit-scrollbar{display:none}' +
    '#creature-card[data-more=true] .cc-scroll{-webkit-mask-image:linear-gradient(#000 calc(100% - 44px),transparent);mask-image:linear-gradient(#000 calc(100% - 44px),transparent)}' +
    '#creature-card[data-more=true]::after{content:"";position:absolute;z-index:2;left:50%;bottom:10px;width:9px;height:9px;margin-left:-4.5px;border-right:1.8px solid rgba(238,248,250,.78);border-bottom:1.8px solid rgba(238,248,250,.78);transform:rotate(45deg);pointer-events:none}' +
    '#creature-card .cc-content{min-width:0}' +
    '#creature-card .cc-latin{display:block;font-size:12px;line-height:16px;color:var(--mutedText);font-style:italic;letter-spacing:.01em}' +
    '#creature-card h2{margin:2px 48px 0 0;font-size:24px;line-height:29px;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere}' +
    '#creature-card h2[contenteditable=true]{outline:none;border-bottom:1px dashed #8ad5e2;padding-bottom:2px;user-select:text;-webkit-user-select:text}' +
    '#creature-card .cc-sub{margin:4px 0 0;font-size:13px;line-height:18px;color:var(--mutedText)}' +
    '#creature-card .cc-age:not(:empty)::before{content:" · "}' +
    '#creature-card h3{margin:16px 0 5px;font-size:13px;line-height:18px;font-weight:400;color:var(--mutedText)}' +
    '#creature-card p{margin:3px 0}' +
    '#creature-card .cc-state{margin:0;font-size:15px;line-height:21px}' +
    '#creature-card .cc-needs label{display:grid;grid-template-columns:84px minmax(0,1fr) 42px;gap:8px;align-items:center;margin:6px 0;font-size:13px;line-height:18px}' +
    '#creature-card .cc-need-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#creature-card .cc-need-value{text-align:right;font-variant-numeric:tabular-nums;color:var(--mutedText);font-size:12px}' +
    '#creature-card .cc-bar{display:block;height:6px;border-radius:3px;background:rgba(214,240,247,.18);overflow:hidden}' +
    '#creature-card .cc-bar b{display:block;width:100%;height:100%;border-radius:3px;background:#8fe0d2;transform-origin:0 50%;transform:scaleX(0);transition:transform .5s var(--calm),background-color .25s}' +
    '#creature-card .cc-needs label.cc-high .cc-bar b{background:#ff9a62}' +
    '#creature-card .cc-needs label.cc-high .cc-need-value{color:#ffb086}' +
    '#creature-card .cc-chart{display:block;width:100%;height:42px;margin-top:8px;overflow:visible}' +
    '#creature-card .cc-chart path{fill:none;stroke:#8fe0d2;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '#creature-card .cc-diary{margin:4px 0 0;padding:0;list-style:none;display:grid;gap:5px;font-size:13.5px;line-height:19px}' +
    '#creature-card .cc-diary li{overflow-wrap:anywhere}' +
    '#creature-card .cc-empty{color:var(--mutedText)}' +
    '#creature-card .cc-atlas{display:inline-block;margin-top:14px;color:#9be5df;text-decoration:underline;text-underline-offset:2px;font-size:13.5px;line-height:19px}' +
    '#creature-card .cc-atlas[hidden]{display:none}' +
    '#creature-card[data-embed=true]{display:block;position:relative;inset:auto;left:auto;right:auto;top:auto;bottom:auto;width:auto;max-height:none;margin:0 0 12px;overflow:visible;background:rgba(6,38,54,.42);box-shadow:none;-webkit-backdrop-filter:none;backdrop-filter:none}' +
    '#creature-card[data-embed=true] .cc-scroll{overflow:visible;padding:18px 20px 20px;-webkit-mask-image:none;mask-image:none}' +
    '#creature-card[data-embed=true]::after{display:none}' +
    '.duo #creature-card:not([data-embed=true]){position:absolute;left:max(12px,env(safe-area-inset-left));bottom:max(72px,env(safe-area-inset-bottom));width:min(360px,calc(var(--vw) - 24px));max-width:calc(var(--vw) - 24px);max-height:calc(var(--vh) * .5)}' +
    '@media(prefers-reduced-motion:reduce){#creature-card{scroll-behavior:auto}#creature-card .cc-bar b{transition:none}}' +
    '@media(prefers-reduced-transparency:reduce){#creature-card:not([data-embed=true]){background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;box-shadow:0 18px 50px rgba(1,16,28,.42),inset 0 0 0 1px rgba(226,248,252,.45)}}';
  document.head.append(s);
  addEventListener('keydown', (ev) => {
    if (ev.key == 'Escape') {
      if (CREATURE_STATE.element && !CREATURE_STATE.element.hidden) {
        ev.preventDefault();
        creatureClose();
      }
      return;
    }
    if (
      (ev.key == 'Enter' || ev.key == ' ') &&
      !ev.repeat &&
      (document.activeElement == document.body || document.activeElement == cv)
    ) {
      ev.preventDefault();
      const x = findUnderFinger(PL.vw / 2, PL.vh / 2);
      if (x) creatureOpen(x);
    }
  });
  const redraw = () => {
    const e = CREATURE_STATE.element,
      x = CREATURE_STATE.target;
    if (!e || e.hidden || !x) return;
    creaturePlace(e);
    creaturePaint(x);
  };
  addEventListener('resize', redraw);
  addEventListener('orientationchange', redraw);
}
creatureAssignAll();
creatureCardInit();
