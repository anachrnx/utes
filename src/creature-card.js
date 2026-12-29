// ---------- karta tvora: dlouhý stisk otevře poznámky, potřeby a historii
const CREATURE_TEXT = {
  cs: { close: 'Zavřít kartu', unnamed: 'Ryba', age: 'Na útesu', doing: 'Co právě dělá', needs: 'Potřeby', diary: 'Z deníku útesu', atlas: 'Otevřít v Atlase', coral: 'Korál', light: 'Světlo', health: 'Zdraví', algae: 'Řasy', growth: 'Růst', simple: 'Pozoruje útes' },
  en: { close: 'Close card', unnamed: 'Fish', age: 'On the reef', doing: 'What it is doing', needs: 'Needs', diary: 'Reef diary', atlas: 'Open in Atlas', coral: 'Coral', light: 'Light', health: 'Health', algae: 'Algae', growth: 'Growth', simple: 'Exploring the reef' },
};
const CREATURE_STATE = { target: null, element: null, chart: [], follow: 0, sampled: 0 };
const creatureEscape = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function creatureName(F) {
  const same = RYBY.filter((q) => q.n == F.n), i = Math.max(0, same.indexOf(F));
  const key = `${F.n}:${i}`;
  ST.tvorove ||= {};
  ST.tvorove.ryby ||= {};
  if (!ST.tvorove.ryby[key]) ST.tvorove.ryby[key] = { jmeno: `${creatureAtlas(F.n)?.n || F.n} ${i + 1}`, od: DNU };
  F.cardId = key;
  F.cardName = ST.tvorove.ryby[key].jmeno;
  return F.cardName;
}
const creatureType = (x) => x?.druh == 'koral' || x?.druh == 'sasanka' ? x.objekt.jm == 'sasanka' ? 'sasanka' : 'koral' : x?.druh == 'drobek' ? 'drobek' : 'zvire';
const creatureAtlasKey = (x) => {
  const F = x.objekt;
  if (x.druh == 'koral') return F.jm;
  if (x.druh == 'sasanka') return 'sasanka';
  if (F == MUR) return 'murena';
  if (F == HOST) return F.kdo || 'zelva';
  if (F.n) return F.n;
  if (JEZCI.includes(F)) return 'jezek';
  if (PLZI.includes(F)) return 'plz';
  if (KREV.includes(F)) return 'kreveta';
  if (LILIE.includes(F)) return 'lilie';
  if (F.typ == 'hvezda') return 'hvezda';
  return 'plankton';
};
const creatureAtlas = (k) => ATLAS_VSE.find((a) => a.k == k);
function creatureWords(x) {
  const F = x.objekt, kind = creatureType(x), a = creatureAtlas(creatureAtlasKey(x));
  if (kind == 'koral' || kind == 'sasanka') {
    const p = podminky(F);
    return { a, age: `${Math.max(0, DNU - (F.den || 0)).toFixed(0)} dní`, state: CREATURE_TEXT.cs.coral, needs: [[CREATURE_TEXT.cs.health, p.zdravi], [CREATURE_TEXT.cs.light, p.svetlo], [CREATURE_TEXT.cs.algae, p.rasy], [CREATURE_TEXT.cs.growth, p.rust]] };
  }
  if (kind == 'zvire' && F.po) {
    const P = potreby(F), stav = P.stav == 'pryc' ? 'Odplouvá z útesu' : P.stav == 'utek' ? 'Utíká' : P.stav == 'lov' ? 'Loví' : P.stav == 'spanek' ? 'Spí' : P.stav == 'jidlo' ? 'Hledá potravu' : P.stav == 'cisteni' ? 'Nechává se čistit' : P.stav == 'drbani' ? 'Drbe se o skálu' : P.stav == 'hejno' ? 'Drží se hejna' : 'Plave po útesu';
    const labels = { hlad: 'Hlad', strach: 'Strach', unava: 'Únava', paraziti: 'Paraziti', samota: 'Samota' };
    return { a, age: `${Math.max(0, DNU - (ST.tvorove.ryby[F.cardId]?.od ?? DNU)).toFixed(0)} dní v této záloze`, state: `${stav} · ${P.duvod == 'dravec' ? 'kvůli dravci' : P.duvod == 'hlad' ? 'má hlad' : P.duvod == 'unava' ? 'je unavená' : P.duvod == 'paraziti' ? 'má parazity' : P.duvod == 'noc' ? 'kvůli noci' : 'běžné chování'}`, needs: Object.entries(P.potreby).map(([k, v]) => [labels[k] || k, v]) };
  }
  return { a, age: '', state: CREATURE_TEXT.cs.simple, needs: [] };
}
function creatureOpen(x) {
  if (!x) return false;
  const t = creatureType(x), F = x.objekt;
  if (t == 'zvire' && F.n) creatureName(F);
  if (CREATURE_STATE.target?.objekt !== x.objekt) CREATURE_STATE.chart = [];
  CREATURE_STATE.sampled = 0;
  CREATURE_STATE.target = x;
  if (!CREATURE_STATE.element) {
    const e = document.createElement('section');
    e.id = 'creature-card'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'false'); e.setAttribute('aria-label', 'Karta tvora'); e.hidden = true;
    e.innerHTML = '<button type="button" class="cc-close" aria-label="Zavřít kartu">×</button><div class="cc-content"></div>';
    e.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    e.querySelector('button').addEventListener('click', creatureClose);
    const host = PL.vw >= 700 && document.getElementById('vyzkum-panel');
    (host || document.body).append(e); if (host) e.dataset.embed = 'true'; CREATURE_STATE.element = e;
  }
  const e = CREATURE_STATE.element, q = creatureWords(x), name = t == 'zvire' && F.n ? creatureName(F) : q.a?.n || q.state;
  e.hidden = false;
  e.dataset.kind = t;
  if (!CREATURE_STATE.chart.length) CREATURE_STATE.chart.push(q.needs.map(([,v]) => Math.max(0, Math.min(1, +v || 0))));
  const chart = creatureChart(q.needs.length);
  e.querySelector('.cc-content').innerHTML = `<header><small>${creatureEscape(q.a?.la || q.a?.n || '')}</small><h2>${creatureEscape(name)}</h2><p>${creatureEscape(q.a?.n || '')}${q.age ? ` · ${creatureEscape(q.age)}` : ''}</p></header><h3>${CREATURE_TEXT.cs.doing}</h3><p>${creatureEscape(q.state)}</p>${q.needs.length ? `<h3>${CREATURE_TEXT.cs.needs}</h3><div class="cc-needs">${q.needs.map(([n,v]) => `<label>${creatureEscape(n)}<meter min="0" max="1" value="${Math.max(0,Math.min(1,+v||0))}"></meter><span>${Math.round((+v||0)*100)}%</span></label>`).join('')}</div><svg class="cc-chart" viewBox="0 0 300 48" role="img" aria-label="Vývoj potřeb v posledních 24 měřeních">${chart}</svg>` : ''}<h3>${CREATURE_TEXT.cs.diary}</h3><ol class="cc-diary">${creatureDiary(x).map((s) => `<li>${creatureEscape(s)}</li>`).join('') || '<li>Ještě tu není žádná událost.</li>'}</ol>${q.a ? `<a class="cc-atlas" href="#atlas" data-atlas="${creatureEscape(q.a.k)}">${CREATURE_TEXT.cs.atlas} ↗</a>` : ''}`;
  const link = e.querySelector('[data-atlas]');
  if (link) link.addEventListener('click', (ev) => { ev.preventDefault(); const n = link.dataset.atlas; creatureClose(); document.getElementById('z_atlas')?.click(); setTimeout(() => document.getElementById(`a_${n}`)?.scrollIntoView({ block: 'center' }), 100); });
  if (t == 'zvire' && F.n) {
    const h = e.querySelector('h2'); h.contentEditable = 'true'; h.setAttribute('role','textbox'); h.setAttribute('aria-label','Jméno ryby'); h.addEventListener('blur', () => { const v = h.textContent.trim().slice(0,32); if (v) { ST.tvorove.ryby[F.cardId].jmeno = v; F.cardName = v; ulozST(); } });
  }
  e.querySelector('.cc-close').focus({ preventScroll: true });
  creatureFollow(); return true;
}
function creatureDiary(x) {
  const F = x.objekt, who = F.cardName || creatureAtlas(F.n || '')?.n || '';
  const events = { krmeni: 'Dostala potravu', okusovani: 'Spásala řasy', cisteni: 'Někdo očistil útes', lov: 'Lovila', ukryti: 'Schovala se', navrat: 'Vrátila se', nova_koral: 'Objevil se korál', bourka: 'Přečkala bouři' };
  return ekoHistorie(-Infinity, Infinity).udalosti.filter((u) => u[2] == who || u[3] == who || (F.n && (u[2] == F.n || u[3] == F.n))).slice(-8).reverse().map((u) => `${events[u[1]] || u[1]} · den ${Math.floor(u[0])}`);
}
function creatureChart(n) {
  return Array.from({ length: n }, (_, j) => `<path d="${CREATURE_STATE.chart.map((row, i) => `${i ? 'L' : 'M'}${i * 300 / Math.max(1, CREATURE_STATE.chart.length - 1)} ${44 - (row[j] || 0) * 40}`).join(' ')}"/>`).join('');
}
function creatureClose() { if (CREATURE_STATE.element) CREATURE_STATE.element.hidden = true; CREATURE_STATE.target = null; clearInterval(CREATURE_STATE.follow); }
function creatureFollow() {
  clearInterval(CREATURE_STATE.follow);
  CREATURE_STATE.follow = setInterval(() => {
    const x = CREATURE_STATE.target; if (!x || !CREATURE_STATE.element || CREATURE_STATE.element.hidden) return;
    if (performance.now() - CREATURE_STATE.sampled > 1800) {
      CREATURE_STATE.sampled = performance.now();
      const needs = creatureWords(x).needs;
      if (needs.length) {
        CREATURE_STATE.chart.push(needs.map(([,v]) => Math.max(0, Math.min(1, +v || 0))));
        if (CREATURE_STATE.chart.length > 24) CREATURE_STATE.chart.shift();
        const svg = CREATURE_STATE.element.querySelector('.cc-chart'); if (svg) svg.innerHTML = creatureChart(needs.length);
      }
    }
    const p = x.objekt.p || x.objekt.st; if (!p) return;
    const q = naObr(p), box = CREATURE_STATE.element.getBoundingClientRect(), bottom = CREATURE_STATE.element.dataset.embed ? PL.vh - 24 : box.top - 24;
    if (q && (q[1] > bottom || q[1] < 40)) kam.cy = mez(DOLE, NAHORE, kam.cy + (q[1] > bottom ? 1 : -1) * Math.min(8, Math.max(2.5, Math.abs(q[1] - (q[1] > bottom ? bottom : 40)) * 0.045)));
  }, 140);
}
function creatureCardInit() {
  if (document.getElementById('creature-card-style')) return;
  if (cv) { cv.tabIndex = 0; cv.setAttribute('aria-label', 'Útes. Stiskni Enter pro kartu tvora uprostřed obrazu.'); }
  const s = document.createElement('style'); s.id = 'creature-card-style'; s.textContent = `#creature-card{position:fixed;z-index:8;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));width:min(360px,calc(100vw - 24px));max-height:min(58vh,520px);overflow:auto;padding:20px;border-radius:22px;background:rgba(7,39,55,.91);color:#eff9fc;box-shadow:0 12px 40px #00131dbd;font:14px/1.45 system-ui,-apple-system,sans-serif;backdrop-filter:blur(18px);overscroll-behavior:contain}#creature-card[hidden]{display:none}#creature-card[data-embed=true]{position:relative;inset:auto;width:auto;max-height:100%;margin:12px}#creature-card h2{margin:2px 40px 0 0;font-size:25px;line-height:1.15}#creature-card h2[contenteditable=true]{outline:none;border-bottom:1px dashed #8ad5e2}#creature-card h3{margin:16px 0 4px;font-size:12px;color:#a8d1dc;font-weight:600}#creature-card p{margin:3px 0}#creature-card small{color:#abd2dc}#creature-card .cc-close{position:absolute;right:12px;top:10px;width:40px;height:40px;border:0;border-radius:50%;color:inherit;background:#ffffff20;font-size:25px}#creature-card .cc-needs label{display:grid;grid-template-columns:74px 1fr 38px;gap:8px;align-items:center;margin:5px 0;font-size:12px}#creature-card meter{width:100%;height:9px}#creature-card .cc-chart{width:100%;height:40px;margin-top:8px;overflow:visible}#creature-card .cc-chart path{fill:none;stroke:#80d7d0;stroke-width:2}#creature-card .cc-diary{margin:4px 0;padding-left:18px}#creature-card .cc-atlas{display:inline-block;margin-top:12px;color:#9be5df}@media(min-width:700px){#creature-card:not([data-embed=true]){left:auto;right:20px;bottom:20px;width:340px}}@media(prefers-reduced-motion:reduce){#creature-card{scroll-behavior:auto}}`;
  document.head.append(s);
  addEventListener('keydown', (ev) => {
    if ((ev.key == 'Enter' || ev.key == ' ') && !ev.repeat && (document.activeElement == document.body || document.activeElement == cv)) {
      ev.preventDefault(); const x = najdiPodPrstem(PL.vw / 2, PL.vh / 2); if (x) creatureOpen(x);
    }
    if (ev.key == 'Escape') creatureClose();
  });
}
creatureCardInit();
