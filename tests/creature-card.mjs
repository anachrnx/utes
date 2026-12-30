// Ověří kartu tvora v reálném prohlížeči: dlouhé stisky na viditelné tvory, gesta, deník a jména v #hra,
// staré uložení bez nových dat, anglickou stránku a umístění na širokém rozložení. node tests/creature-card.mjs (po npm run build)
// Potřebuje Playwright s Chromem a sestavený utes-web.html. Jednotlivé případy (--jen=, --dil=, --vypis) popisuje tests/pripady.mjs
import { chromium, bezKresleni, odlehci, PREP_SW } from './browser-pool.mjs';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PREP } from './compare-renderers.mjs';
import { spustPripady, vyberPripady } from './pripady.mjs';

const HTML = path.join(path.dirname(fileURLToPath(import.meta.url)), '../utes-web.html');

const HELPER = `
window.__cardTest = {
  targets() {
    const out = [], seen = new Set();
    const add = (druh, obj, p) => {
      if (!obj || seen.has(obj)) return;
      const q = naObr(p);
      if (!q || q[0] < 6 || q[1] < 6 || q[0] > PL.vw - 6 || q[1] > PL.vh - 6) return;
      if (document.elementFromPoint(q[0], q[1]) !== cv) return;
      const r = najdiPodPrstem(q[0], q[1]);
      if (!r || r.objekt !== obj) return;
      seen.add(obj);
      const id =
        obj.cardId ||
        (r.druh == 'zvire' && (obj.n || obj.had || (obj.kdo && !obj.jm)) ? creatureAssign(obj) : creatureAtlasKey(r)) ||
        '';
      out.push({
        x: Math.round(q[0] * 10) / 10,
        y: Math.round(q[1] * 10) / 10,
        id: String(id),
        kind: r.druh,
        n: obj.n || obj.jm || obj.kdo || obj.typ || '',
        hejno: !!obj.hejno,
      });
    };
    for (let i = 0; i < RYBY.length; i++) {
      const F = RYBY[i];
      if (F.mimo || (F.d && F.d.kuze === false) || (!F.host && i >= zobrazenych())) continue;
      add('zvire', F, F.p);
    }
    for (const h of HEJNA) {
      const n = Math.round(h.F.length * NAS.ryby);
      for (let i = 0; i < n; i++) {
        const F = h.F[i];
        if (F.mimo || (F.d && F.d.kuze === false) || Math.abs(F.p[1] - OKO[1]) >= 34) continue;
        add('zvire', F, F.p);
      }
    }
    if (MUR && EKO.n.mur > 0.3 && !MUR.skryta && MUR.st && Math.abs(MUR.st[1] - OKO[1]) < 32 + MUR.rr)
      add('zvire', MUR, MUR.st);
    if (HOST && HOST.kdo && HOST.p) add('zvire', HOST, HOST.p);
    for (const c of KOR) {
      if (!c.v || c.hl || c.jm == 'sasanka') continue;
      const k = c.r * c.v;
      add('koral', c, [c.p[0] + c.u[0] * k * 0.4, c.p[1] + c.u[1] * k * 0.4, c.p[2] + c.u[2] * k * 0.4]);
    }
    const sf = sasPriprav();
    if (sf) add('sasanka', SAS, sf.p);
    for (const J of JEZCI)
      if (DNU >= J.den) {
        const q = naCeste(J.C, J.u),
          p = q.p.map((v, i) => v + q.n[i] * J.k * 0.55);
        if (Math.abs(p[1] - OKO[1]) < 30) add('drobek', J, p);
      }
    for (const P of PLZI) if (DNU >= P.den && Math.abs(P.p[1] - OKO[1]) < 26) add('drobek', P, P.p);
    if (DNU >= 15)
      for (const K of KREV)
        if (Math.abs(K.a.p[1] - OKO[1]) < 28)
          add('drobek', K, K.a.p.map((v, i) => v + K.a.n[i] * 0.5));
    for (const l of LILIE)
      if (l && DNU >= l.den && Math.abs(l.a.p[1] - OKO[1]) < 28)
        add('drobek', l, [l.a.p[0], l.a.p[1] + 1.6 * l.k, l.a.p[2] + 0.6 * l.k]);
    if (NEPO && NEPO.typ == 'hvezda' && NEPO.st != 'pryc' && NEPO.M && Math.abs(NEPO.p[1] - OKO[1]) < 44)
      add('drobek', NEPO, NEPO.p);
    return out;
  },
  freeWater() {
    let best = null, bestD = -1;
    for (let y = 24; y < PL.vh - 24; y += 12)
      for (let x = 24; x < PL.vw - 24; x += 12) {
        if (document.elementFromPoint(x, y) !== cv) continue;
        if (najdiPodPrstem(x, y)) continue;
        const d = Math.min(x, PL.vw - x, y, PL.vh - y);
        if (d > bestD) { bestD = d; best = { x, y }; }
      }
    return best;
  },
  state() {
    const e = document.getElementById('creature-card');
    const r = e && !e.hidden ? e.getBoundingClientRect() : null;
    return {
      hidden: !e || e.hidden,
      visible: !!(e && !e.hidden && r.width > 0 && r.height > 0),
      rect: r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null,
      active: document.activeElement ? String(document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : '',
      inCard: !!(e && document.activeElement && e.contains(document.activeElement)),
      zrna: ZRNA.length,
      krmeni: EKO_HIST.u.filter((u) => u[1] == 'krmeni').length,
      kam: [kam.x, kam.y, kam.cx, kam.cy],
      roz: PL.roz,
      vw: PL.vw,
      vh: PL.vh,
      diary: e ? [...e.querySelectorAll('.cc-diary li')].map((x) => x.textContent) : [],
      name: e ? e.querySelector('.cc-name')?.textContent || '' : '',
      species: e ? e.querySelector('.cc-species')?.textContent || '' : '',
      age: e ? (e.querySelector('.cc-age')?.textContent || '').replace(/^\s*·\s*/, '') : '',
      stateText: e ? e.querySelector('.cc-state')?.textContent || '' : '',
      id: e ? e.dataset.creature || '' : '',
      scroll: e
        ? (() => {
            const sc = e.querySelector('.cc-scroll');
            return sc ? { sh: sc.scrollHeight, ch: sc.clientHeight, st: sc.scrollTop, vic: e.dataset.vic || '' } : null;
          })()
        : null,
      hasMeter: e ? !!e.querySelector('meter') : false,
      bars: e
        ? [...e.querySelectorAll('.cc-bar')].map((b) => {
            const r = b.getBoundingClientRect(),
              fill = b.querySelector('b');
            return {
              h: Math.round(r.height * 10) / 10,
              fill: fill ? fill.style.transform : '',
              color: fill ? getComputedStyle(fill).backgroundColor : '',
              high: !!b.closest('label')?.classList.contains('cc-high'),
            };
          })
        : [],
      hasChart: e ? !!e.querySelector('.cc-chart') : false,
      hasDiary: e ? !!e.querySelector('.cc-diary') : false,
      hasAtlas: e ? !!e.querySelector('.cc-atlas:not([hidden])') : false,
    };
  },
  follow() {
    const x = CREATURE_STATE.target,
      e = document.getElementById('creature-card');
    if (!x || !e || !x.objekt) return null;
    const p = x.objekt.p || x.objekt.st || x.objekt.hl,
      q = p ? naObr(p) : null,
      r = e.getBoundingClientRect();
    return {
      gone: !!creatureIsGone(x),
      q: q ? [q[0], q[1]] : null,
      y: q ? q[1] : null,
      cardTop: r.top,
      kamCy: kam.cy,
      kamY: kam.y,
      dole: DOLE,
      nahore: NAHORE,
      above: !!(q && q[1] < r.top && q[1] >= 0),
      atLimit: !!(q && q[1] >= r.top && kam.cy <= DOLE + 0.5),
    };
  },
  namesInfo() {
    const all = [];
    const add = (G) => {
      if (!G) return;
      if (!G.cardId || !G.cardName) creatureAssign(G);
      all.push(String(G.cardName || ''));
    };
    for (const G of RYBY) if (!G.mimo) add(G);
    for (const h of HEJNA) for (const G of h.F) if (!G.mimo) add(G);
    if (MUR) add(MUR);
    if (HOST) add(HOST);
    const dup = [...new Set(all.filter((n, i) => all.indexOf(n) !== i))],
      stare = all.filter((n) => /^.* \d+$/.test(n));
    return { count: all.length, empty: all.filter((n) => !n).length, dup, stare, names: all };
  },
  // co by karta napsala nad tvory, které nejde v obraze spolehlivě potkat
  smallNames() {
    const w = (druh, objekt) => objekt && creatureWords({ druh, objekt });
    return Object.fromEntries(
      Object.entries({
        plz: w('drobek', PLZI[0]),
        cerv: w('drobek', CERVI[0] && CERVI[0].w[0]),
        jezek: w('drobek', JEZCI[0]),
        meduza: w('zvire', SMECKY[0] && SMECKY[0].M[0]),
      }).map(([k, v]) => [k, v ? { key: v.key, name: v.name, species: tx('species.' + k) } : null]),
    );
  },
  placeFishCenter() {
    const F = RYBY.find((f) => f.n && !f.mimo) || RYBY[0];
    if (!F) return null;
    F.p = naPlose(PL.vw / 2, PL.vh / 2, 18);
    F.f = [1, 0, 0];
    F.mimo = false;
    F.odch = false;
    F.cil = null;
    F.zr = null;
    F.v = 0;
    return { x: PL.vw / 2, y: PL.vh / 2, id: F.cardId || creatureAssign(F), n: F.n };
  },
  eventForTarget(typ) {
    const x = CREATURE_STATE.target;
    if (!x) return false;
    ekoUdalost(typ, x.objekt, '', x.objekt.p || null, 0.4);
    return true;
  },
  clearFood() {
    ZRNA.length = 0;
  },
  // zastaví svět i kameru: mezi výběrem místa a dotykem pak nic nepřipluje pod prst
  stop(ano) {
    this.krok = this.krok || krok;
    krok = ano ? () => {} : this.krok;
  },
  // příští stisk se zasekne: snímek trvá od 300. do 1000. ms, takže puštění prstu předběhne časovač podržení
  jank() {
    const zasek = () => {
      const a = performance.now();
      while (performance.now() - a < 700);
    };
    addEventListener('pointerdown', () => setTimeout(zasek, 300), { capture: true, once: true });
  },
  focusCanvas() {
    cv.focus();
  },
  cardTexts() {
    const e = document.getElementById('creature-card');
    if (!e) return [];
    const out = [];
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) out.push(n.textContent.trim());
    for (const q of e.querySelectorAll('*'))
      for (const a of ['aria-label', 'title', 'alt', 'placeholder'])
        if (q.hasAttribute(a)) out.push(q.getAttribute(a));
    return out.filter(Boolean);
  },

};
`;

const SNIMKY = process.env.CARD_SHOTS; // složka na snímky karty pro ruční kontrolu
let b, URL_;
const DEN = 'cas=2026-12-26T11:30:00&mraky=0';
const NOC = 'cas=2027-01-07T23:30:00&mraky=0';

const stranka = async (kontext, adresa) => {
  const p = await kontext.newPage(),
    ch = [];
  p.setDefaultTimeout(110000);
  if (PREP === PREP_SW && !SNIMKY) await bezKresleni(p); // procesorem se útes kreslí minuty
  p.on('pageerror', (e) => ch.push(e.message));
  p.on('console', (m) => {
    if (m.type() == 'error' && !/404/.test(m.text())) ch.push(m.text().slice(0, 300));
  });
  await p.goto(URL_ + adresa + (SNIMKY ? '' : '&mer=.2'));
  await p.waitForFunction(() => window.__cardTest && window.__cardTest.targets().length > 0);
  return { p, ch };
};
const dlouhy = async (p, t, ms = 650) => {
  await p.mouse.move(t.x, t.y);
  await p.mouse.down();
  await p.waitForTimeout(ms);
  await p.mouse.up();
  await p.waitForTimeout(90);
};
const zavri = async (p) => {
  await p.keyboard.press('Escape');
  await p.waitForFunction(() => {
    const e = document.getElementById('creature-card');
    return !e || e.hidden;
  });
};
// posun: kolikátý nepoužitý tvor to má být; stránky vedle sebe tak nezkoušejí všechny toho prvního
const vyber = async (p, pouzite = new Set(), zvirata = true, posun = 0) => {
  const ts = await p.evaluate(() => __cardTest.targets());
  const podle = (t) => `${t.kind}:${t.id}:${t.n}`;
  let S = ts.filter((t) => (zvirata ? t.kind == 'zvire' : true));
  if (!S.length) S = ts;
  const velke = S.filter((t) => !t.hejno);
  if (velke.length) S = velke;
  const volne = S.filter((t) => !pouzite.has(podle(t)));
  const V = volne.length ? volne : S;
  return V[posun % V.length] || null;
};

// zapíše tvorovi s otevřenou kartou událost a počká, až ji karta ukáže
const zapisDoDeniku = async (p) => {
  const pred = await p.evaluate(() => __cardTest.state().diary.join());
  await p.evaluate(() => __cardTest.eventForTarget('okusovani'));
  await p.waitForFunction((x) => __cardTest.state().diary.join() != x, pred, { polling: 50, timeout: 10000 }).catch(() => {});
};

// i-tý z dvaceti dlouhých stisků: jestli otevřel správnou kartu a kde je tvor po třech vteřinách sledování
const jedenStisk = async (p, i, pouzite) => {
  const v = { i, trefa: false, kde: '' };
  // prvních šest z výchozího místa, dál střídavě o kus níž a výš, ať se vystřídá víc tvorů
  let t = await vyber(p, pouzite, true, i);
  if (!t || i >= 6) {
    await p.evaluate((d) => dispatchEvent(new WheelEvent('wheel', { deltaY: d })), i % 2 ? 90 : -90);
    await p.waitForTimeout(260);
  }
  // svět stojí jen od výběru po otevření karty, sledování tvora pak běží naživo
  await p.evaluate(() => __cardTest.stop(true));
  t = await vyber(p, pouzite, true, i);
  if (!t) {
    await p.evaluate(() => __cardTest.stop(false));
    v.selhani = `${i}: žádný viditelný tvor`;
    return v;
  }
  pouzite.add(`${t.kind}:${t.id}:${t.n}`);
  await dlouhy(p, t);
  const s = await p.evaluate(() => __cardTest.state());
  await p.evaluate(() => __cardTest.stop(false));
  v.trefa = s.visible && s.id === t.id;
  v.selhani = `${i}: cíl ${t.kind} ${t.id} na ${t.x},${t.y} -> ${s.visible ? 'karta ' + s.id : 'zavřeno'}`;
  if (s.visible) {
    v.karta = s;
    await p.waitForTimeout(3000);
    const f = await p.evaluate(() => __cardTest.follow());
    // tvora mezitím mohl někdo ulovit nebo odplaval pryč, pak není co sledovat a počítá se jako limit
    v.kde = f && f.above ? 'nad' : f && (f.atLimit || f.gone) ? 'limit' : 'jinde';
    v.sledovani = `${i}: ${t.kind} ${t.id} pryč=${f && f.gone} y=${f && f.y ? f.y.toFixed(0) : '?'} top=${f ? f.cardTop.toFixed(0) : '?'} cy=${f ? f.kamCy.toFixed(1) : '?'}`;
    await zavri(p);
  }
  await p.waitForTimeout(120);
  return v;
};

// případ dostane otevri(nastavení, adresa, příprava) = nová stránka ve vlastním kontextu; všechny se po něm zavřou, i když selže
const pripad = (jm, s, telo) => ({
  jm,
  s,
  async beh(over) {
    const okna = [];
    try {
      await telo(over, async (o, adresa, priprav) => {
        const c = await b.newContext({ locale: 'cs-CZ', viewport: { width: 430, height: 620 }, reducedMotion: 'reduce', ...o });
        okna.push(c);
        if (priprav) await c.addInitScript(priprav);
        return stranka(c, adresa);
      });
    } finally {
      for (const c of okna) await c.close();
    }
  },
});

const PRIPADY = [
  // Dlouhé stisky, sledování tvora nad kartou, jména, věty, pruhy a náznak posouvání
  pripad('dvacet dlouhých stisků', 25, async (over, otevri) => {
    const { p, ch } = await otevri({}, `/?webgl#${DEN}&dni=60&panel=1`);
    const jmena = await p.evaluate(() => __cardTest.namesInfo());
    over(
      'živé ryby mají krátká jména bez opakování',
      jmena.count > 0 && !jmena.empty && !jmena.dup.length && !jmena.stare.length,
      `${jmena.count} ryb, opakování ${jmena.dup.slice(0, 3).join(',') || 0}, stará jména ${jmena.stare.slice(0, 3).join(',') || 0}`,
    );
    const drobni = await p.evaluate(() => __cardTest.smallNames());
    over(
      'drobní tvorové a medúzy mají na kartě jméno druhu',
      Object.entries(drobni).every(([k, v]) => v && v.key === k && v.name === v.species),
      Object.entries(drobni).map(([k, v]) => `${k}: ${v ? v.name : 'chybí'}`).join(', '),
    );
    // na iPhonu Duo je dokument větší než okno; bez toho ho gesto v Safari zmenší a kolem útesu zůstanou pruhy
    const vp = await p.evaluate(() => document.querySelector('meta[name=viewport]').content);
    over('stránku nejde zmenšit pod její velikost', /minimum-scale=1(,|$)/.test(vp), vp);
    // 20 stisků na pěti stránkách vedle sebe (bez grafické karty jen na dvou, víc by se jich nenačetlo), počítají se dohromady. Pořadí i míchání tvorů i sjezdy kamery jsou stejné jako na jedné
    const STRANEK = PREP === PREP_SW ? 2 : 5,
      STISKU = 20;
    const stranky = [{ p, ch }, ...(await Promise.all(Array.from({ length: STRANEK - 1 }, () => otevri({}, `/?webgl#${DEN}&dni=60&panel=1`))))];
    const stisky = await Promise.all(
      stranky.map(async ({ p }, k) => {
        const pouzite = new Set(),
          out = [];
        for (let i = k; i < STISKU; i += STRANEK) out.push(await jedenStisk(p, i, pouzite));
        return out;
      }),
    );
    const V = stisky.flat().sort((a, b) => a.i - b.i),
      kolik = (co) => V.filter((v) => v.kde == co).length,
      trefy = V.filter((v) => v.trefa).length,
      nad = kolik('nad'),
      limitu = kolik('limit'),
      jinde = kolik('jinde'),
      selhani = V.filter((v) => !v.trefa).map((v) => v.selhani),
      sledovani = V.filter((v) => v.kde == 'jinde').map((v) => v.sledovani),
      prvni = V.find((v) => v.karta)?.karta;
    over('stisků bylo přesně 20', V.length == STISKU, V.length);
    over('20 dlouhých stisků otevře správnou kartu aspoň 18krát', trefy >= 18, `${trefy}/20${selhani.length ? ', ' + selhani.slice(0, 4).join(' | ') : ''}`);
    over(
      '3 s po otevření je tvor nad horní hranou karty aspoň 18krát (mimo limit kamery)',
      jinde === 0 && nad >= Math.min(18, 20 - limitu),
      `${nad}/20 nad kartou, ${limitu} na limitu kamery, ${jinde} jinde${sledovani.length ? ': ' + sledovani.slice(0, 3).join(' | ') : ''}`,
    );
    if (prvni) {
      const r = prvni.rect;
      over(
        'karta na telefonu je nejvýš v polovině výšky a celá v okně',
        prvni.visible && r.height <= 310.5 && r.left >= -1 && r.right <= 431 && r.top >= -1 && r.bottom <= 621,
        r ? `${Math.round(r.width)}×${Math.round(r.height)} z 430×620` : 'neviditelná',
      );
      over('po otevření má fokus uvnitř karty', prvni.inCard && prvni.active.includes('cc-close'), prvni.active);
      over('karta je na spodním rozložení mimo boční panel', prvni.roz === 'spodek');
      over(
        'věta stavu je celá a věk mluví o útesu',
        /\.$/.test(prvni.stateText) && !/běžné chování|kvůli/.test(prvni.stateText) && !/v této záloze/.test(prvni.age) && (!prvni.age || /^Na útesu \d+ (den|dny|dní)$/.test(prvni.age)),
        `${prvni.stateText} | ${prvni.age}`,
      );
      over(
        'pruhy potřeb nejsou výchozí meter, mají 6 px a číslo',
        !prvni.hasMeter && prvni.bars.length > 0 && prvni.bars.every((b) => b.h >= 5.5 && b.h <= 6.5 && b.fill.startsWith('scaleX')),
        `${prvni.bars.length} pruhů, výška ${prvni.bars.map((b) => b.h).join('/')}`,
      );
      over(
        'karta naznačuje posouvání a má graf, deník i odkaz do Atlasu',
        prvni.hasChart && prvni.hasDiary && prvni.hasAtlas && prvni.scroll && prvni.scroll.vic === 'true' && prvni.scroll.sh > prvni.scroll.ch,
        prvni.scroll ? `obsah ${prvni.scroll.sh}px, okno ${prvni.scroll.ch}px, fade ${prvni.scroll.vic}` : 'bez posouvání',
      );
    } else over('karta na telefonu je nejvýš v polovině výšky a celá v okně', false, 'žádný cíl');
    const chS = stranky.flatMap((x) => x.ch);
    over('bez chyb stránky při dlouhých stiscích', !chS.length, chS.slice(0, 3).join(' | '));
  }),
  // Klepnutí, tažení a Enter na plátně se nepletou s dlouhým stiskem
  pripad('klepnutí, tažení a klávesnice', 6, async (over, otevri) => {
    const { p, ch } = await otevri({}, `/?webgl#${DEN}&dni=60&panel=1`);
    let t = await vyber(p, new Set(), true);
    await p.evaluate(() => __cardTest.clearFood());
    const pred = await p.evaluate(() => __cardTest.state());
    // klepnutí na tvora nakrmí, ale neotevře kartu
    await p.mouse.move(t.x, t.y);
    await p.mouse.down();
    await p.waitForTimeout(45);
    await p.mouse.up();
    await p.waitForTimeout(160);
    const poTapu = await p.evaluate(() => __cardTest.state());
    over('klepnutí na tvora neotevře kartu a nakrmí', poTapu.hidden && (poTapu.zrna > pred.zrna || poTapu.krmeni > pred.krmeni), `zrna ${pred.zrna}→${poTapu.zrna}, krmení ${pred.krmeni}→${poTapu.krmeni}`);

    // tažení od tvora posune kameru, neotevře kartu a nenakrmí
    t = await vyber(p, new Set(), true);
    const predD = await p.evaluate(() => __cardTest.state());
    const dx = t.x < 300 ? 90 : -90;
    await p.mouse.move(t.x, t.y);
    await p.mouse.down();
    for (let i = 1; i <= 6; i++) {
      await p.mouse.move(t.x + (dx * i) / 6, t.y + i * 2);
      await p.waitForTimeout(22);
    }
    await p.waitForTimeout(520);
    await p.mouse.up();
    await p.waitForTimeout(120);
    const poDragu = await p.evaluate(() => __cardTest.state());
    over(
      'tažení neotevře kartu a posune kameru',
      poDragu.hidden && Math.abs(poDragu.kam[2] - predD.kam[2]) + Math.abs(poDragu.kam[1] - predD.kam[1]) > 0.01 && poDragu.krmeni === predD.krmeni,
      `karta ${poDragu.hidden ? 'zavřená' : 'otevřená'}, kam ${predD.kam.map((x) => x.toFixed(2)).join(',')} → ${poDragu.kam.map((x) => x.toFixed(2)).join(',')}`,
    );

    // klávesnice: Enter uprostřed obrazu otevře kartu a Esc vrátí fokus na plátno
    // před rybu uprostřed může vplout jiná, proto až tři pokusy
    let stred, poKl;
    for (let k = 0; k < 3; k++) {
      stred = await p.evaluate(() => __cardTest.placeFishCenter());
      await p.waitForTimeout(30);
      await p.evaluate(() => __cardTest.focusCanvas());
      await p.keyboard.press('Enter');
      await p.waitForTimeout(100);
      poKl = await p.evaluate(() => __cardTest.state());
      if (!poKl.visible || poKl.id === stred.id || k == 2) break;
      await p.keyboard.press('Escape');
      await p.waitForTimeout(80);
    }
    over('Enter na plátně otevře kartu tvora uprostřed', poKl.visible && poKl.id === stred.id && poKl.inCard, `${poKl.visible ? poKl.id : 'zavřeno'}, fokus ${poKl.active}`);
    await p.keyboard.press('Escape');
    await p.waitForTimeout(80);
    const poEsc = await p.evaluate(() => __cardTest.state());
    over('Esc zavře kartu a vrátí fokus na plátno', poEsc.hidden && poEsc.active === 'c', `fokus ${poEsc.active}`);
    over('bez chyb stránky při gestech', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // Dlouhý stisk na tvora a do volné vody, v původní i volné kameře
  pripad('dlouhý stisk a prázdná voda', 12, async (over, otevri) => {
    const { p, ch } = await otevri({}, `/?webgl#${DEN}&dni=60&panel=1`);
    // dlouhý stisk na tvora otevře jeho kartu, na volné vodě nic neudělá; ani když se obraz při držení zasekne
    const stisky = async (kde) => {
      await p.evaluate(() => __cardTest.stop(true));
      for (const zasek of [false, true]) {
        const jak = `${kde}${zasek ? ', zaseknutý obraz' : ''}`;
        const cil = await vyber(p, new Set(), true);
        if (zasek) await p.evaluate(() => __cardTest.jank());
        await dlouhy(p, cil);
        const poDl = await p.evaluate(() => __cardTest.state());
        over(`dlouhý stisk otevře správnou kartu (${jak})`, poDl.visible && poDl.id === cil.id, `${cil.kind} ${cil.id} → ${poDl.visible ? poDl.id : 'zavřeno'}`);
        if (poDl.visible) {
          await p.locator('#creature-card .cc-close').click();
          const poZav = await p.evaluate(() => __cardTest.state());
          over(`tlačítko Zavřít kartu zavře (${jak})`, poZav.hidden);
        }

        const w = await p.evaluate(() => __cardTest.freeWater());
        await p.evaluate(() => __cardTest.clearFood());
        const predW = await p.evaluate(() => __cardTest.state());
        if (w) {
          if (zasek) await p.evaluate(() => __cardTest.jank());
          await dlouhy(p, w);
          const poW = await p.evaluate(() => __cardTest.state());
          over(
            `dlouhý stisk volné vody nic neudělá (${jak})`,
            poW.hidden && poW.krmeni === predW.krmeni && poW.zrna === 0,
            `karta ${poW.hidden ? 'zavřená' : 'otevřená'}, krmení ${predW.krmeni}→${poW.krmeni}, zrna ${poW.zrna}`,
          );
          if (!poW.hidden) await zavri(p);
        } else over(`dlouhý stisk volné vody nic neudělá (${jak})`, false, 'nenašla se volná voda');
      }
      await p.evaluate(() => __cardTest.stop(false));
    };
    await stisky('původní kamera');

    // volná kamera má vlastní gesta; zapne ji sevření prstů na touchpadu (kolečko s ctrl)
    await p.evaluate(() => dispatchEvent(new WheelEvent('wheel', { deltaY: -12, ctrlKey: true, cancelable: true })));
    await p.waitForTimeout(1200);
    over('volná kamera je zapnutá', await p.locator('#volna-kamera button').isVisible());
    await stisky('volná kamera');
    await p.locator('#volna-kamera button').click();
    await p.locator('#volna-kamera').waitFor({ state: 'hidden' });
    over('bez chyb stránky při gestech', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // Přejmenovaná ryba v #hra má po obnovení stejné jméno i deník
  pripad('přejmenování v #hra', 7, async (over, otevri) => {
    const { p, ch } = await otevri({}, '/?webgl#hra');
    let t = await vyber(p, new Set(), true);
    if (!t) throw Error('#hra nemá viditelnou rybu');
    await dlouhy(p, t);
    const otevreno = await p.evaluate(() => __cardTest.state());
    const novy = 'Berta';
    await p.locator('#creature-card .cc-name').fill(novy);
    await p.keyboard.press('Enter');
    await p.waitForTimeout(150);
    // Zapsat skutečnou událost do deníku přes běžnou cestu historie
    await zapisDoDeniku(p);
    const pred = await p.evaluate(() => __cardTest.state());
    const diarPred = JSON.stringify(pred.diary);
    over('přejmenování a deník před obnovením', otevreno.visible && pred.visible && pred.name === novy && pred.diary.length > 0 && !pred.diary[0].includes('žádná'), `${pred.name}; ${pred.diary.join(' | ')}`);
    await zavri(p);
    await p.reload();
    await p.waitForFunction(() => window.__cardTest && window.__cardTest.targets().length > 0);
    t = await vyber(p, new Set(), true);
    if (!t) throw Error('po obnovení není viditelná ryba');
    await dlouhy(p, t);
    const po = await p.evaluate(() => __cardTest.state());
    over(
      'po obnovení má stejné jméno i deník',
      po.visible && po.name === novy && JSON.stringify(po.diary) === diarPred,
      `jméno ${po.name}; deník ${po.diary.join(' | ')}`,
    );
    over('bez chyb stránky při #hra', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // Staré uložení bez nových dat se načte
  pripad('staré uložení', 4, async (over, otevri) => {
    const stareUlozeni = () => {
      const d = new Date(),
        den = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (!sessionStorage.getItem('old-save-set')) {
        localStorage.setItem('utes', JSON.stringify({ dny: 60, den, prvni: false }));
        localStorage.setItem('utes-panel', JSON.stringify({ paprsky: 0.8, ryby: 0.5 }));
        sessionStorage.setItem('old-save-set', '1');
      }
    };
    const { p, ch } = await otevri({}, '/?webgl#hra', stareUlozeni);
    const t = await vyber(p, new Set(), true);
    if (t) await dlouhy(p, t);
    const s = await p.evaluate(() => ({
      state: __cardTest.state(),
      panel: JSON.parse(localStorage.getItem('utes-panel') || '{}'),
    }));
    over(
      'staré uložení bez nových dat se načte a karta se otevře',
      !ch.length && s.state.visible && s.state.name.length > 0 && !/undefined|null/.test(s.state.name) && s.panel.paprsky === 0.8,
      ch.length ? ch.slice(0, 2).join(' | ') : `${s.state.name}, panel ${JSON.stringify(s.panel)}`,
    );
  }),
  // Anglická stránka nemá v kartě žádnou češtinu
  pripad('anglická karta', 5, async (over, otevri) => {
    const { p, ch } = await otevri({ locale: 'en-US' }, `/?webgl#${DEN}&dni=60&panel=1`);
    const t = await vyber(p, new Set(), true);
    await dlouhy(p, t);
    await zapisDoDeniku(p);
    const texty = await p.evaluate(() => __cardTest.cardTexts());
    const cesky = (T) => [...new Set(T)].filter((x) => /[áčďéěíňóřšťúůýž]/i.test(x)).map((x) => x.slice(0, 80));
    const klice = (T) => T.filter((x) => /^(card|species|atlas|value)\.[\w.]+$/.test(x));
    over(
      'anglická karta neobsahuje češtinu ani klíče',
      !cesky(texty).length && !klice(texty).length && texty.includes('Close card'),
      [...cesky(texty), ...klice(texty)].slice(0, 3).join(' | ') || `anglicky: ${texty.slice(0, 6).join(' / ')}`,
    );
    if (texty.includes('Close card')) await zavri(p);
    // i karta korálu v angličtině
    const kor = (await p.evaluate(() => __cardTest.targets())).find((x) => x.kind == 'koral' || x.kind == 'sasanka');
    if (kor) {
      await dlouhy(p, kor);
      const t2 = await p.evaluate(() => __cardTest.cardTexts());
      over('anglická karta korálu neobsahuje češtinu', !cesky(t2).length && !klice(t2).length, [...cesky(t2), ...klice(t2)].slice(0, 3).join(' | '));
    }
    over('bez chyb stránky v angličtině', !ch.length, ch.slice(0, 3).join(' | '));
  }),
  // Široké rozložení vloží kartu do #vyzkum-panel
  pripad('široké rozložení', 4, async (over, otevri) => {
    const { p, ch } = await otevri({ viewport: { width: 960, height: 600 } }, `/?webgl#${DEN}&dni=60&panel=1`);
    const t = await vyber(p, new Set(), true);
    await dlouhy(p, t);
    const v = await p.evaluate(() => {
      const e = document.getElementById('creature-card'),
        st = __cardTest.state();
      return {
        roz: st.roz,
        visible: !!(e && !e.hidden && e.getBoundingClientRect().width > 0),
        parent: e && e.parentElement ? e.parentElement.id : '',
        inPanel: !!(e && e.closest('#vyzkum-panel')),
        vh: innerHeight,
      };
    });
    over('na širokém rozložení je karta ve #vyzkum-panel', v.roz === 'bok' && v.visible && v.parent === 'vyzkum-panel' && v.inPanel, JSON.stringify(v));
    over('bez chyb stránky na širokém rozložení', !ch.length, ch.slice(0, 3).join(' | '));
  }),
];
// Volitelně snímky karty na telefonu 430×620 (den, noc a korál)
if (SNIMKY)
  PRIPADY.push(
    pripad('snímky karty', 10, async (over, otevri) => {
      fs.mkdirSync(SNIMKY, { recursive: true });
      for (const [jm, adresa, druh] of [
        ['card-day', `/?webgl#${DEN}&dni=60&panel=1`, 'zvire'],
        ['card-night', `/?webgl#${NOC}&dni=60&panel=1`, 'zvire'],
        ['card-coral', `/?webgl#${DEN}&dni=60&panel=1`, 'koral'],
      ]) {
        const { p } = await otevri({}, adresa);
        const t =
          druh == 'koral'
            ? (await p.evaluate(() => __cardTest.targets())).find((x) => x.kind == 'koral' || x.kind == 'sasanka')
            : await vyber(p, new Set(), true);
        if (t) {
          await dlouhy(p, t);
          await p.waitForTimeout(350);
          await p.screenshot({ path: path.join(SNIMKY, jm + '.png') });
        }
        over('snímek ' + jm, !!t);
      }
    }),
  );
vyberPripady(PRIPADY); // --vypis tady skončí, bez prohlížeče

const cela = fs.readFileSync(HTML, 'utf8'),
  html = (SNIMKY ? cela.replace('PEC = 4096', 'PEC = 256') : odlehci(cela)).replace(
    'requestAnimationFrame(smycka)})</script>',
    () => HELPER + ';requestAnimationFrame(smycka)})</script>',
  );
if (!html.includes('window.__cardTest')) throw Error('sestavení se změnilo: chybí konec smyčky');
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u == '/stav' || u == '/zije') {
    r.setHeader('content-type', 'application/json');
    r.end('{}');
    return;
  }
  if (u != '/' && u != '/index.html') {
    r.statusCode = 404;
    r.end();
    return;
  }
  r.setHeader('content-type', 'text/html; charset=utf-8');
  r.end(html);
});
await new Promise((r) => srv.listen(0, r));
URL_ = `http://localhost:${srv.address().port}`;
b = await chromium.launch({ args: PREP });
let chyb = 1;
try {
  chyb = await spustPripady(PRIPADY);
} finally {
  await b.close();
  srv.close();
}
process.exit(chyb ? 1 : 0);
