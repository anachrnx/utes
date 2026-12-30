// ---------- karta tvora: dlouhý stisk otevře poznámky, potřeby a historii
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
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// krátká neutrální jména ryb, která fungují česky i anglicky
const CREATURE_NAMES = [
  'Mango', 'Koral', 'Luna', 'Nori', 'Pip', 'Riki', 'Mio', 'Zuri',
  'Kito', 'Lumo', 'Tiko', 'Piko', 'Rumi', 'Fiki', 'Kiki', 'Lolo',
  'Momo', 'Dodo', 'Bibo', 'Coco', 'Fifi', 'Gigi', 'Koko', 'Lulu',
  'Mimi', 'Nana', 'Rara', 'Sasa', 'Toto', 'Vivi', 'Zaza', 'Yoyo',
  'Aki', 'Emi', 'Ivi', 'Oli', 'Ula', 'Eli', 'Ari', 'Neri',
  'Sol', 'Mar', 'Tali', 'Suni', 'Riva', 'Moka', 'Lomi', 'Kumi',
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
  if (typeof RYBY != 'undefined') for (const G of RYBY) add(G);
  if (typeof HEJNA != 'undefined') for (const h of HEJNA) for (const G of h.F) add(G);
  if (typeof MUR != 'undefined' && MUR) add(MUR);
  if (typeof HOST != 'undefined' && HOST) add(HOST);
  return used;
}
function creaturePickName(F, key, zakaz) {
  const used = creatureUsedNames(F),
    start = creatureHash(key) % CREATURE_NAMES.length;
  for (let i = 0; i < CREATURE_NAMES.length; i++) {
    const n = CREATURE_NAMES[(start + i) % CREATURE_NAMES.length];
    if (!used.has(n) && !(zakaz && zakaz.has(n))) return n;
  }
  let j = 2;
  while (used.has(`${CREATURE_NAMES[start]} ${j}`) || (zakaz && zakaz.has(`${CREATURE_NAMES[start]} ${j}`))) j++;
  return `${CREATURE_NAMES[start]} ${j}`;
}
function creatureStareJmeno(jm, base, idx) {
  if (typeof jm != 'string' || !jm.trim()) return true;
  for (const j of ['cs', 'en']) {
    const sp = typeof TEXTY != 'undefined' && TEXTY[j] && TEXTY[j]['species.' + base];
    if (typeof sp == 'string' && jm === `${sp} ${idx + 1}`) return true;
  }
  return false;
}
function creatureHasText(k) {
  return typeof TEXTY != 'undefined' && TEXTY[JAZYK] && typeof TEXTY[JAZYK][k] == 'string';
}
function creatureText(k, fallback) {
  return creatureHasText(k) ? tx(k) : tx(fallback);
}
function creatureSpeciesName(key) {
  if (!key) return tx('card.unnamed');
  if (key == 'koral' && creatureHasText('card.coralName')) return tx('card.coralName');
  const k = 'species.' + key;
  return creatureHasText(k) ? tx(k) : String(key);
}
const creatureType = (x) =>
  x?.druh == 'koral' || x?.druh == 'sasanka'
    ? x.objekt.jm == 'sasanka'
      ? 'sasanka'
      : 'koral'
    : x?.druh == 'drobek'
      ? 'drobek'
      : 'zvire';
const creatureAtlasKey = (x) => {
  const F = x.objekt;
  if (x.druh == 'koral') return F.jm;
  if (x.druh == 'sasanka') return 'sasanka';
  if (F == MUR || F?.had) return 'murena';
  if (F == HOST || (F?.kdo && !F.n && !F.jm)) return F.kdo || 'zelva';
  if (typeof F.n == 'string') return F.n; // drobní tvorové mají v n směr povrchu, na kterém sedí
  if (SMECKY.some((h) => h.M.includes(F))) return 'meduza';
  if (CERVI.some((g) => g.w.includes(F))) return 'cerv';
  if (JEZCI.includes(F)) return 'jezek';
  if (PLZI.includes(F)) return 'plz';
  if (KREV.includes(F)) return 'kreveta';
  if (LILIE.includes(F)) return 'lilie';
  if (F.typ == 'hvezda') return 'hvezda';
  return 'plankton';
};
const creatureAtlas = (k) =>
  ATLAS_VSE.find((a) => a.k == k) || (k == 'anthiasM' ? ATLAS_VSE.find((a) => a.k == 'anthias') : null);
// jména a identita zvířat: stejné klíče jako v dřívějších uloženích (druh:pořadí), takže stará jména platí dál
function creatureStored() {
  if (typeof ST == 'undefined' || !ST || typeof ST != 'object') return null;
  if (!ST.tvorove || typeof ST.tvorove != 'object') ST.tvorove = {};
  if (!ST.tvorove.ryby || typeof ST.tvorove.ryby != 'object' || Array.isArray(ST.tvorove.ryby)) ST.tvorove.ryby = {};
  return ST.tvorove.ryby;
}
function creaturePrepsatHistorii(stare, nove) {
  if (!stare || stare === nove) return;
  const o = String(stare).slice(0, 24),
    n = String(nove).slice(0, 24);
  const prepsat = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const u of arr) {
      if (!Array.isArray(u)) continue;
      if (String(u[2] ?? '') === o) u[2] = n;
      if (String(u[3] ?? '') === o) u[3] = n;
    }
  };
  if (typeof EKO_HIST != 'undefined') prepsat(EKO_HIST.u);
  if (typeof ST != 'undefined' && ST && ST.ekoHistorie && ST.ekoHistorie !== EKO_HIST)
    prepsat(ST.ekoHistorie.u);
}
// Ryba, kterou dravec sežral, si jméno i deník bere s sebou. Její místo v hejnu časem zaujme jiná a ta dostane nové jméno,
// jinak by v deníku živé ryby stálo, že byla ulovena.
function creatureUhyn(F) {
  const ryby = creatureStored();
  if (!ryby || !F || !F.cardId) return;
  const e = ryby[F.cardId];
  ryby[F.cardId] = { rod: ((e && +e.rod) || 0) + 1 };
}
function creatureJmenaZDeniku() {
  const s = new Set();
  if (typeof EKO_HIST != 'undefined') for (const u of EKO_HIST.u) (s.add(u[2]), s.add(u[3]));
  return s;
}
function creatureAssign(F, mela) {
  if (!F || typeof F != 'object') return '';
  if (F.snedena && F.cardName) return F.cardName; // klíč už může patřit rybě, která přišla na její místo
  if (!F.cardId) {
    let key = '';
    if (F.had) key = 'murena:' + (Number.isFinite(F.i) ? F.i : 0);
    else if (F.n) {
      const used = new Set();
      const scan = (G) => {
        if (G && G !== F && typeof G.cardId == 'string' && G.cardId.startsWith(F.n + ':')) used.add(G.cardId);
      };
      if (typeof RYBY != 'undefined') for (const G of RYBY) scan(G);
      if (typeof HEJNA != 'undefined') for (const h of HEJNA) for (const G of h.F) scan(G);
      let i = 0;
      while (used.has(F.n + ':' + i)) i++;
      key = F.n + ':' + i;
    } else if (F.kdo && !F.jm) key = String(F.kdo) + ':0';
    else return '';
    F.cardId = key;
  }
  const ryby = creatureStored();
  if (!ryby) return F.cardName || '';
  const base = F.had ? 'murena' : F.n || (F.kdo && !F.jm ? F.kdo : ''),
    idx = +(String(F.cardId).split(':').pop()) || 0;
  const znala =
    mela !== undefined
      ? !!mela
      : !!(
          typeof ST != 'undefined' &&
          ST &&
          ST.tvorove &&
          ST.tvorove.ryby &&
          typeof ST.tvorove.ryby == 'object' &&
          !Array.isArray(ST.tvorove.ryby)
        );
  let e = ryby[F.cardId];
  if (e && +e.rod > 0 && !e.jmeno) {
    e.jmeno = creaturePickName(F, F.cardId + '#' + e.rod, creatureJmenaZDeniku());
    e.od = denUtesu();
    e.odZnamy = true;
  } else if (!e || typeof e != 'object' || Array.isArray(e)) {
    e = ryby[F.cardId] = { jmeno: creaturePickName(F, F.cardId) };
    if (!NAHLED && znala) {
      e.od = denUtesu();
      e.odZnamy = true;
    }
  } else {
    if (creatureStareJmeno(e.jmeno, base, idx)) {
      const stare = e.jmeno;
      e.jmeno = creaturePickName(F, F.cardId);
      creaturePrepsatHistorii(stare, e.jmeno);
    }
    if (e.odZnamy !== true || !Number.isFinite(+e.od)) {
      delete e.od;
      delete e.odZnamy;
    }
  }
  F.cardName = e.jmeno;
  return F.cardName;
}
function creatureAssignAll() {
  const mela = !!(
    typeof ST != 'undefined' &&
    ST &&
    ST.tvorove &&
    typeof ST.tvorove == 'object' &&
    ST.tvorove.ryby &&
    typeof ST.tvorove.ryby == 'object' &&
    !Array.isArray(ST.tvorove.ryby)
  );
  if (typeof RYBY != 'undefined') for (const F of RYBY) creatureAssign(F, mela);
  if (typeof HEJNA != 'undefined') for (const h of HEJNA) for (const F of h.F) creatureAssign(F, mela);
  if (typeof MUR != 'undefined' && MUR) creatureAssign(MUR, mela);
  if (typeof HOST != 'undefined' && HOST) creatureAssign(HOST, mela);
}
function creatureRef(x) {
  if (x == null) return '';
  if (typeof x != 'object') return String(x);
  if (x.cardName) return x.cardName;
  if (x.n || x.had || (x.kdo && !x.jm)) return creatureAssign(x) || '';
  return String(x.jm || '');
}
function creatureLeave(F) {
  if (!F || F.cardLeft) return;
  F.cardLeft = true;
  if (typeof ekoUdalost == 'function') ekoUdalost('odchod', F, '', F.p || null, 0.55);
}
function creatureReturn(F) {
  if (!F || !F.cardLeft) return;
  F.cardLeft = false;
  if (typeof ekoUdalost == 'function') ekoUdalost('navrat', F, '', F.p || null, 0.4);
}
function creatureZmenaOdchodu(F, o) {
  if (o) creatureLeave(F);
  else creatureReturn(F);
}
function creatureJidlo(F) {
  if (!F) return;
  if (F.cardJedloT !== undefined && typeof T != 'undefined' && T - F.cardJedloT < 8) return;
  if (typeof T != 'undefined') F.cardJedloT = T;
  if (typeof ekoUdalost == 'function') ekoUdalost('jidlo', F, '', F.p || null, 0.35);
}
function creatureCisteni(F, kdo) {
  if (!F || typeof ekoUdalost != 'function') return;
  ekoUdalost('cisteni', kdo || '', F, F.p || null, 0.35);
}
function creatureIdentity(x) {
  const F = x.objekt,
    t = creatureType(x),
    a = creatureAtlas(creatureAtlasKey(x));
  if (t == 'zvire' && F && (F.n || F.had || (F.kdo && !F.jm))) {
    const name = creatureAssign(F) || '';
    const nm = String(name).slice(0, 24);
    return { name, match: nm ? [nm, String(F.cardId || '')].filter(Boolean) : [], strict: true };
  }
  const key = a?.k || creatureAtlasKey(x) || '';
  const name = key ? creatureSpeciesName(key) : '';
  return { name, match: [key, name, F?.jm].filter(Boolean).map((v) => String(v).slice(0, 24)), strict: false };
}
const CREATURE_EVENT_ACTOR = {
  krmeni: 'krmeni',
  jidlo: 'jidlo',
  okusovani: 'okusovani',
  lov: 'lov',
  uloveni: 'uloveni',
  uloven: 'uloveni',
  cisteni: 'cisteniActor',
  ukryti: 'ukryti',
  navrat: 'navrat',
  odchod: 'odchod',
  prichod: 'prichod',
  bourka: 'bourka',
  nova_koral: 'nova_koral',
  navstevnik: 'navstevnik',
  vzacne: 'vzacne',
  odpad: 'odpad',
  odpad_odstranen: 'odpad_odstranen',
  hvezda: 'hvezda',
  hvezda_pryc: 'hvezda_pryc',
};
const CREATURE_EVENT_TARGET = {
  krmeni: 'krmeni',
  jidlo: 'jidlo',
  okusovani: 'okusovani',
  lov: 'lovTarget',
  uloveni: 'uloveniTarget',
  uloven: 'uloveniTarget',
  cisteni: 'cisteni',
  ukryti: 'ukryti',
  navrat: 'navrat',
  odchod: 'odchod',
  prichod: 'prichod',
  bourka: 'bourka',
  nova_koral: 'nova_koral',
  navstevnik: 'navstevnik',
  vzacne: 'vzacne',
  odpad: 'odpad',
  odpad_odstranen: 'odpad_odstranen',
  hvezda: 'hvezda',
  hvezda_pryc: 'hvezda_pryc',
};
function creatureDiary(x) {
  if (typeof ekoHistorie != 'function') return [];
  let ud = [];
  try {
    const h = ekoHistorie(-Infinity, Infinity);
    ud = Array.isArray(h?.udalosti) ? h.udalosti : [];
  } catch (e) {}
  const id = creatureIdentity(x),
    kind = creatureType(x);
  if (!id.match.length) return [];
  const out = [];
  for (let i = ud.length - 1; i >= 0 && out.length < 8; i--) {
    const u = ud[i];
    if (!Array.isArray(u)) continue;
    const kdo = String(u[2] ?? ''),
      koho = String(u[3] ?? '');
    const isActor = !!kdo && id.match.includes(kdo),
      isTarget = !!koho && id.match.includes(koho);
    if (!isActor && !isTarget) continue;
    const typ = String(u[1] || '');
    let key = isActor ? CREATURE_EVENT_ACTOR[typ] || '' : '';
    if (!key && isTarget)
      key = typ == 'cisteni' && kind == 'zvire' ? 'cisteniTarget' : CREATURE_EVENT_TARGET[typ] || '';
    if (!key) key = 'other';
    const event = creatureText('card.event.' + key, 'card.event.other');
    const day = Math.max(0, Math.floor(+u[0] || 0));
    const radek = tx('card.diary.line', { event, day });
    if (!out.includes(radek)) out.push(radek);
  }
  return out;
}
function creatureReefArrival(F, a) {
  const id = F.cardId || F.osaId || '';
  if (typeof OSA_RYBY_PLAN != 'undefined' && Array.isArray(OSA_RYBY_PLAN)) {
    const p = OSA_RYBY_PLAN.find((q) => q.id === id || (F.osaId && q.id === F.osaId));
    if (p && p.od !== null && Number.isFinite(+p.od)) return +p.od;
  }
  if (F.hejno && typeof OSA_HEJNA_PLAN != 'undefined' && Array.isArray(OSA_HEJNA_PLAN)) {
    const p = OSA_HEJNA_PLAN.find((q) => q.j === F.hejno.j);
    if (p && p.od !== null && Number.isFinite(+p.od)) return +p.od;
  }
  if (a && typeof a.od == 'number' && Number.isFinite(a.od)) return a.od;
  return null;
}
function creatureWords(x) {
  const F = x.objekt,
    kind = creatureType(x),
    key = creatureAtlasKey(x),
    a = creatureAtlas(key),
    species = key ? creatureSpeciesName(key) : '',
    latin = a?.la ? (a.rad ? tx('latin.' + a.rad, { name: a.la }) : a.la) : '';
  if (kind == 'koral' || kind == 'sasanka') {
    const p = podminky(F),
      state = kind == 'sasanka' ? tx('card.state.sasanka') : tx('card.state.coral'),
      age = tx('card.age.onReef', { n: Math.max(0, Math.round(DNU - (F.den || 0))) });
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
        [tx('card.need.zdravi'), p.zdravi],
        [tx('card.need.svetlo'), p.svetlo],
        [tx('card.need.rasy'), p.rasy],
        [tx('card.need.rust'), p.rust],
      ],
      editable: false,
    };
  }
  if (kind == 'zvire' && F.po) {
    const P = potreby(F);
    let stateKey = P.stav,
      reasonKey = P.duvod;
    if (F.snedena) {
      stateKey = 'uloven';
      reasonKey = 'dravec';
    } else if (stateKey == 'uloven') reasonKey = 'dravec';
    const state = creatureText('card.state.' + stateKey, 'card.state.toulka'),
      reason = creatureText('card.reason.' + reasonKey, 'card.reason.pohoda'),
      editable = !!F.n,
      name = editable || F.had || (F.kdo && !F.jm) ? creatureAssign(F) || species : species;
    const ulozeno = F.cardId ? creatureStored()?.[F.cardId] : null;
    let od = ulozeno && ulozeno.odZnamy === true && Number.isFinite(+ulozeno.od) ? +ulozeno.od : null;
    if (od === null) od = creatureReefArrival(F, a);
    const age = od !== null && od <= DNU ? tx('card.age.onReef', { n: Math.max(0, Math.round(DNU - od)) }) : '';
    return {
      a,
      key,
      species,
      latin,
      name,
      age,
      state,
      reason,
      stateLine: stateKey == 'uloven' ? tx('card.caught') : tx('card.doingLine', { state, reason }),
      needs: Object.entries(P.potreby).map(([k, v]) => [
        creatureText('card.need.' + k, 'card.need.hlad'),
        v,
      ]),
      editable,
    };
  }
  const state = tx('card.state.simple');
  return { a, key, species, latin, name: species || state, age: '', state, stateLine: state, needs: [], editable: false };
}
function creatureIsGone(x) {
  const F = x?.objekt;
  if (!F) return true;
  if (F.snedena) return true;
  if (creatureType(x) != 'zvire') return false;
  if (F.odch && F.mimo) return true;
  if (F.pryc && F.mimo) return true;
  if (F.cardLeft && F.mimo) return true;
  if (F.host && typeof RYBY != 'undefined' && !RYBY.includes(F)) return true;
  if (F.maly && typeof HEJNA != 'undefined' && !HEJNA.some((h) => h.F.includes(F))) return true;
  if (F.had && typeof MUR != 'undefined' && F !== MUR) return true;
  if (F.kdo && !F.n && typeof HOST != 'undefined' && F !== HOST) return true;
  return false;
}
function creatureChart(n) {
  return Array.from({ length: n }, (_, j) =>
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
  for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel'])
    e.addEventListener(ev, stop);
  e.querySelector('.cc-scroll').addEventListener('scroll', creatureScrollStav, { passive: true });
  e.addEventListener('keydown', creatureKeydown);
  e.querySelector('.cc-close').addEventListener('click', creatureClose);
  const link = e.querySelector('.cc-atlas');
  link.addEventListener('click', (ev) => {
    ev.preventDefault();
    const n = link.dataset.atlas;
    if (!n) return;
    creatureClose();
    document.getElementById('z_atlas')?.click();
    setTimeout(() => document.getElementById(`a_${n}`)?.scrollIntoView({ block: 'center' }), 100);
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
function creatureScrollStav() {
  const e = CREATURE_STATE.element;
  if (!e) return;
  const sc = e.querySelector('.cc-scroll');
  if (!sc) return;
  e.dataset.vic = sc.scrollHeight - sc.clientHeight - sc.scrollTop > 4 ? 'true' : 'false';
}
function creaturePaint(x) {
  const e = CREATURE_STATE.element;
  if (!e) return;
  const q = creatureWords(x),
    t = creatureType(x),
    F = x.objekt;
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
            `<label><span class="cc-need-name">${creatureEscape(n)}</span><span class="cc-bar" role="progressbar" aria-label="${creatureEscape(n)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><b></b></span><span class="cc-need-val"></span></label>`,
        )
        .join('');
    }
    const rows = [...ne.querySelectorAll('label')],
      vysoka = t == 'zvire';
    q.needs.forEach(([, v], i) => {
      const val = Math.max(0, Math.min(1, +v || 0)),
        row = rows[i];
      if (!row) return;
      const pct = Math.round(val * 100),
        bar = row.querySelector('.cc-bar'),
        fill = bar?.querySelector('b');
      if (bar) {
        bar.setAttribute('aria-valuenow', String(pct));
        bar.setAttribute('aria-valuetext', tx('value.percent', { n: pct }));
      }
      if (fill) fill.style.transform = `scaleX(${val})`;
      row.classList.toggle('cc-high', vysoka && val >= 0.7);
      row.querySelector('.cc-need-val').textContent = tx('value.percent', { n: pct });
    });
    const g = chart.querySelector('g');
    g.innerHTML = CREATURE_STATE.chart.length && CREATURE_STATE.chart[0].length == q.needs.length ? creatureChart(q.needs.length) : '';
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
  creatureScrollStav();
}
function creatureRenameFromInput() {
  const x = CREATURE_STATE.target,
    e = CREATURE_STATE.element;
  if (!x || !e) return;
  const F = x.objekt;
  if (!(creatureType(x) == 'zvire' && F.n)) return;
  const h = e.querySelector('.cc-name'),
    v = (h.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32);
  if (!v) {
    h.textContent = F.cardName || creatureAssign(F) || '';
    return;
  }
  if (v === F.cardName) return;
  const old = String(F.cardName || '').slice(0, 24),
    neu = v.slice(0, 24),
    ryby = creatureStored();
  if (ryby && F.cardId && ryby[F.cardId] && typeof ryby[F.cardId] == 'object') ryby[F.cardId].jmeno = v;
  F.cardName = v;
  creaturePrepsatHistorii(old, neu);
  CREATURE_STATE.diarySig = '';
  if (typeof ekoUloz == 'function') ekoUloz();
  else if (typeof ulozST == 'function') ulozST();
}
function creatureHost() {
  if (typeof PL == 'undefined' || PL.roz != 'bok') return null;
  const els = typeof document.querySelectorAll == 'function' ? [...document.querySelectorAll('#vyzkum-panel')] : [];
  const videt = (el) => !el.hidden && !(el.closest && el.closest('[hidden]'));
  return (
    els.find(videt) ||
    els.find((el) => !el.closest || !el.closest('[hidden]')) ||
    els[0] ||
    document.getElementById('vyzkum-panel')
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
  if (!x || !x.objekt) return false;
  const t = creatureType(x),
    F = x.objekt;
  if (t == 'zvire' && (F.n || F.had || (F.kdo && !F.jm))) creatureAssign(F);
  if (!CREATURE_STATE.element) CREATURE_STATE.element = creatureCreate();
  const e = CREATURE_STATE.element,
    fresh = e.hidden,
    same = CREATURE_STATE.target?.objekt === x.objekt;
  if (fresh) {
    CREATURE_STATE.opener =
      document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    CREATURE_STATE.cameraY = kam.cy;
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
      if (
        CREATURE_STATE.host &&
        CREATURE_STATE.hostHidden &&
        CREATURE_STATE.host.childElementCount <= 1
      )
        CREATURE_STATE.host.hidden = true;
    }
    const opener = CREATURE_STATE.opener;
    CREATURE_STATE.opener = null;
    if (wasFocus) {
      if (opener && opener.isConnected && typeof opener.focus == 'function')
        opener.focus({ preventScroll: true });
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
    kam.cy = mez(DOLE, NAHORE, CREATURE_STATE.cameraY);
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
  if (gone && x.objekt && !x.objekt.snedena && !x.objekt.cardLeft) creatureLeave(x.objekt);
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
  const p = x.objekt.p || x.objekt.st || x.objekt.hl;
  if (!p) return;
  const q = naObr(p);
  if (!q) return;
  const box = e.getBoundingClientRect(),
    embedded = e.dataset.embed == 'true',
    top = 28,
    bottom = embedded ? PL.vh - 24 : Math.max(top + 40, box.top - 36);
  if (q[1] > bottom || q[1] < top) {
    const target = q[1] > bottom ? bottom : top,
      // o kolik pixelů se má tvor posunout zpět do volné části nad kartou
      deltaPx = q[1] - target,
      ppm = PL.h / Math.max(1, 2 * TGY * (OKO ? OKO[2] : 79));
    // poloha kamery se počítá z toho, kde kamera skutečně stojí (kam.y), ne z cíle, který ještě nedojela,
    // takže se nezapředení a nedojede až na doraz
    if (!VOLNA_POSUN || !VOLNA_POSUN(-deltaPx / ppm)) kam.cy = mez(DOLE, NAHORE, kam.y - deltaPx / ppm);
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
    '#creature-card{--pena:#eef8fa;--tlum:rgba(226,243,247,.78);--zluta:#ffd23f;--plo:rgba(214,240,247,.12);--klid:cubic-bezier(.22,.9,.24,1);box-sizing:border-box;position:fixed;z-index:8;left:max(12px,env(safe-area-inset-left));bottom:max(72px,env(safe-area-inset-bottom));right:auto;width:min(360px,calc(100vw - 24px));max-height:50vh;max-height:50dvh;display:flex;flex-direction:column;overflow:hidden;border-radius:28px;color:var(--pena);background:rgba(7,48,67,.88);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);box-shadow:0 18px 50px rgba(1,16,28,.42),inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;-webkit-text-size-adjust:100%}' +
    '#creature-card[hidden]{display:none!important}#creature-card *{box-sizing:border-box}#creature-card button{font:inherit;color:inherit;margin:0;border:0;background:none;cursor:pointer;touch-action:manipulation}' +
    '#creature-card :focus-visible{outline:2px solid var(--zluta);outline-offset:2px}' +
    '#creature-card .cc-close{position:absolute;z-index:2;right:12px;top:10px;width:44px;height:44px;display:grid;place-items:center;border-radius:50%;background:var(--plo);font-size:26px;line-height:1}' +
    '#creature-card .cc-close:active{background:rgba(214,240,247,.24)}' +
    '#creature-card .cc-scroll{position:relative;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:18px 20px 22px;touch-action:pan-y;scrollbar-width:none}' +
    '#creature-card .cc-scroll::-webkit-scrollbar{display:none}' +
    '#creature-card[data-vic=true] .cc-scroll{-webkit-mask-image:linear-gradient(#000 calc(100% - 44px),transparent);mask-image:linear-gradient(#000 calc(100% - 44px),transparent)}' +
    '#creature-card[data-vic=true]::after{content:"";position:absolute;z-index:2;left:50%;bottom:10px;width:9px;height:9px;margin-left:-4.5px;border-right:1.8px solid rgba(238,248,250,.78);border-bottom:1.8px solid rgba(238,248,250,.78);transform:rotate(45deg);pointer-events:none}' +
    '#creature-card .cc-content{min-width:0}' +
    '#creature-card .cc-latin{display:block;font-size:12px;line-height:16px;color:var(--tlum);font-style:italic;letter-spacing:.01em}' +
    '#creature-card h2{margin:2px 48px 0 0;font-size:24px;line-height:29px;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere}' +
    '#creature-card h2[contenteditable=true]{outline:none;border-bottom:1px dashed #8ad5e2;padding-bottom:2px;user-select:text;-webkit-user-select:text}' +
    '#creature-card .cc-sub{margin:4px 0 0;font-size:13px;line-height:18px;color:var(--tlum)}' +
    '#creature-card .cc-age:not(:empty)::before{content:" · "}' +
    '#creature-card h3{margin:16px 0 5px;font-size:13px;line-height:18px;font-weight:400;color:var(--tlum)}' +
    '#creature-card p{margin:3px 0}' +
    '#creature-card .cc-state{margin:0;font-size:15px;line-height:21px}' +
    '#creature-card .cc-needs label{display:grid;grid-template-columns:84px minmax(0,1fr) 42px;gap:8px;align-items:center;margin:6px 0;font-size:13px;line-height:18px}' +
    '#creature-card .cc-need-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#creature-card .cc-need-val{text-align:right;font-variant-numeric:tabular-nums;color:var(--tlum);font-size:12px}' +
    '#creature-card .cc-bar{display:block;height:6px;border-radius:3px;background:rgba(214,240,247,.18);overflow:hidden}' +
    '#creature-card .cc-bar b{display:block;width:100%;height:100%;border-radius:3px;background:#8fe0d2;transform-origin:0 50%;transform:scaleX(0);transition:transform .5s var(--klid),background-color .25s}' +
    '#creature-card .cc-needs label.cc-high .cc-bar b{background:#ff9a62}' +
    '#creature-card .cc-needs label.cc-high .cc-need-val{color:#ffb086}' +
    '#creature-card .cc-chart{display:block;width:100%;height:42px;margin-top:8px;overflow:visible}' +
    '#creature-card .cc-chart path{fill:none;stroke:#8fe0d2;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '#creature-card .cc-diary{margin:4px 0 0;padding:0;list-style:none;display:grid;gap:5px;font-size:13.5px;line-height:19px}' +
    '#creature-card .cc-diary li{overflow-wrap:anywhere}' +
    '#creature-card .cc-empty{color:var(--tlum)}' +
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
      const x = najdiPodPrstem(PL.vw / 2, PL.vh / 2);
      if (x) creatureOpen(x);
    }
  });
  const prekresli = () => {
    const e = CREATURE_STATE.element,
      x = CREATURE_STATE.target;
    if (!e || e.hidden || !x) return;
    creaturePlace(e);
    creaturePaint(x);
  };
  addEventListener('resize', prekresli);
  addEventListener('orientationchange', prekresli);
}
creatureAssignAll();
creatureCardInit();
