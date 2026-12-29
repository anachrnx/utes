// Ověří rozhodování o rozložení (boční panel vs tabule zespodu): node tests/layout.mjs
// Spouští skutečný src/viewport.js bez prohlížeče pro oba displeje iPhonu Duo, běžný telefon, tablet i počítač.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/viewport.js'), 'utf8');

function vytvorProstredi({ ua, maxTouchPoints = 0, sw, sh, iw, ih, vw = iw, vh = ih }) {
  const tridy = new Set();
  const styly = new Map();
  const dataset = {};
  const listeners = new Map();
  const e = {
    clientWidth: vw,
    clientHeight: vh,
    dataset,
    classList: {
      toggle(k, force) {
        if (force === undefined) tridy.has(k) ? tridy.delete(k) : tridy.add(k);
        else force ? tridy.add(k) : tridy.delete(k);
        return tridy.has(k);
      },
      contains: (k) => tridy.has(k),
      add: (k) => tridy.add(k),
      remove: (k) => tridy.delete(k),
    },
    style: {
      backgroundColor: '',
      getPropertyValue: (k) => styly.get(k) || '',
      setProperty: (k, v) => styly.set(k, v),
    },
  };
  const body = { style: { backgroundColor: '' } };
  const stav = { sw, sh, iw, ih, vw, vh, scrolls: 0 };
  const api = new Function(
    'document',
    'navigator',
    'screen',
    'addEventListener',
    'scrollTo',
    'getInnerW',
    'getInnerH',
    `let scrollX = 0, scrollY = 0;
     Object.defineProperty(globalThis, '__utes_test_iw', { get: getInnerW, configurable: true });
     Object.defineProperty(globalThis, '__utes_test_ih', { get: getInnerH, configurable: true });
     ${src.replace(/\binnerWidth\b/g, '__utes_test_iw').replace(/\binnerHeight\b/g, '__utes_test_ih')}
     return { PL, vyberRozlozeni, zmerOkno };`,
  )(
    { documentElement: e, body },
    { userAgent: ua, maxTouchPoints },
    {
      get width() {
        return stav.sw;
      },
      get height() {
        return stav.sh;
      },
    },
    (typ, fn) => {
      if (!listeners.has(typ)) listeners.set(typ, []);
      listeners.get(typ).push(fn);
    },
    () => {
      stav.scrolls++;
    },
    () => stav.iw,
    () => stav.ih,
  );
  const nastav = ({ sw, sh, iw, ih, vw = iw, vh = ih }) => {
    stav.sw = sw;
    stav.sh = sh;
    stav.iw = iw;
    stav.ih = ih;
    stav.vw = vw;
    stav.vh = vh;
    e.clientWidth = vw;
    e.clientHeight = vh;
    for (const fn of listeners.get('resize') || []) fn();
  };
  return { ...api, e, stav, nastav };
}

let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};

const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const UA_IPAD = 'Mozilla/5.0 (iPad; CPU OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel Tablet) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const UA_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15';

// 1. Čistá funkce vyberRozlozeni pro oba displeje Dua (vnější i vnitřní), běžný telefon, tablet i počítač
const { vyberRozlozeni } = vytvorProstredi({ ua: UA_MAC, sw: 1440, sh: 900, iw: 1440, ih: 900 });
const PRIPADY = [
  // iPhone Duo vnější displej (složený, pruh Safari vpravo ~80 pt)
  ['Duo vnější na výšku', { vw: 386, vh: 669, sw: 466, sh: 669, duo: true, zar: 'duo' }, 'spodek', 'vyska'],
  ['Duo vnější na šířku (s pruhem)', { vw: 589, vh: 466, sw: 669, sh: 466, duo: true, zar: 'duo' }, 'spodek', 'sirka'],
  ['Duo vnější na šířku (bez pruhu)', { vw: 669, vh: 466, sw: 669, sh: 466, duo: false, zar: 'ipad' }, 'spodek', 'sirka'],
  ['Duo vnější na šířku (vyšší práh)', { vw: 700, vh: 510, sw: 700, sh: 510, duo: false, zar: 'ipad' }, 'spodek', 'sirka'],
  // iPhone Duo vnitřní displej (2007×2853 px @ 3× ≈ 669×951 pt)
  ['Duo vnitřní na výšku (669×951)', { vw: 669, vh: 951, sw: 669, sh: 951, duo: false, zar: 'ipad' }, 'spodek', 'vyska'],
  ['Duo vnitřní na šířku (951×669)', { vw: 951, vh: 669, sw: 951, sh: 669, duo: false, zar: 'ipad' }, 'bok', 'sirka'],
  // Běžný iPhone
  ['iPhone na výšku (390×844)', { vw: 390, vh: 844, duo: false, zar: 'iphone' }, 'spodek', 'vyska'],
  ['iPhone na šířku (844×390)', { vw: 844, vh: 390, duo: false, zar: 'iphone' }, 'spodek', 'sirka'],
  ['iPhone Pro Max na šířku (932×430)', { vw: 932, vh: 430, duo: false, zar: 'iphone' }, 'spodek', 'sirka'],
  // Tablet
  ['iPad na výšku (768×1024)', { vw: 768, vh: 1024, duo: false, zar: 'ipad' }, 'spodek', 'vyska'],
  ['iPad na šířku (1024×768)', { vw: 1024, vh: 768, duo: false, zar: 'ipad' }, 'bok', 'sirka'],
  ['iPad Pro na výšku (834×1194)', { vw: 834, vh: 1194, duo: false, zar: 'ipad' }, 'spodek', 'vyska'],
  ['iPad Pro na šířku (1194×834)', { vw: 1194, vh: 834, duo: false, zar: 'ipad' }, 'bok', 'sirka'],
  ['Android tablet na výšku (800×1280)', { vw: 800, vh: 1280, duo: false, zar: 'android-velky' }, 'spodek', 'vyska'],
  ['Android tablet na šířku (1280×800)', { vw: 1280, vh: 800, duo: false, zar: 'android-velky' }, 'bok', 'sirka'],
  // Počítač
  ['Desktop široký (1440×900)', { vw: 1440, vh: 900, duo: false, zar: 'mac' }, 'bok', 'sirka'],
  ['Desktop HD (1280×720)', { vw: 1280, vh: 720, duo: false, zar: 'win' }, 'bok', 'sirka'],
  ['Desktop malý s místem (800×600)', { vw: 800, vh: 600, duo: false, zar: 'linux' }, 'bok', 'sirka'],
  ['Desktop minimum (640×520)', { vw: 640, vh: 520, duo: false, zar: 'mac' }, 'bok', 'sirka'],
  ['Desktop těsně úzký (639×520)', { vw: 639, vh: 520, duo: false, zar: 'mac' }, 'spodek', 'sirka'],
  ['Desktop těsně nízký (900×519)', { vw: 900, vh: 519, duo: false, zar: 'mac' }, 'spodek', 'sirka'],
  ['Desktop úzký na výšku (599×900)', { vw: 599, vh: 900, duo: false, zar: 'mac' }, 'spodek', 'vyska'],
  ['Desktop velký na výšku (1080×1920)', { vw: 1080, vh: 1920, duo: false, zar: 'mac' }, 'spodek', 'vyska'],
  ['Desktop čtverec (800×800)', { vw: 800, vh: 800, duo: false, zar: 'mac' }, 'spodek', 'vyska'],
  // Zařízení se zákazem bočního panelu i při větších rozměrech
  ['Zar iphone zůstává spodek', { vw: 700, vh: 550, duo: false, zar: 'iphone' }, 'spodek', 'sirka'],
  ['Zar android zůstává spodek', { vw: 700, vh: 550, duo: false, zar: 'android' }, 'spodek', 'sirka'],
  ['Zar duo zůstává spodek', { vw: 951, vh: 669, duo: true, zar: 'duo' }, 'spodek', 'sirka'],
];

for (const [nazev, vstup, cekRezim, cekOri] of PRIPADY) {
  const r = vyberRozlozeni(vstup);
  const utes = vstup.vw - r.panelW;
  const polovina = utes >= vstup.vw / 2;
  over(
    nazev,
    r.rezim === cekRezim && r.orientace === cekOri && polovina && (cekRezim === 'bok' ? r.panelW > 0 : r.panelW === 0),
    `rezim=${r.rezim} ori=${r.orientace} panelW=${r.panelW} utes=${utes}/${vstup.vw}`,
  );
}

// 2. Kontrola zaručené poloviny šířky pro útes na mnoha rozměrech (včetně lichých šířek)
let pulOk = true;
let pulFail = '';
for (let vw = 280; vw <= 1920; vw += 37) {
  for (let vh = 320; vh <= 1440; vh += 111) {
    for (const zar of ['duo', 'iphone', 'ipad', 'android', 'android-velky', 'mac', 'win', 'linux']) {
      const r = vyberRozlozeni({ vw, vh, duo: zar === 'duo', zar });
      if (r.panelW < 0 || vw - r.panelW < vw / 2) {
        pulOk = false;
        pulFail = `vw=${vw} vh=${vh} zar=${zar} panelW=${r.panelW}`;
      }
      if (r.rezim === 'spodek' && r.panelW !== 0) {
        pulOk = false;
        pulFail = `spodek s panelW=${r.panelW} pro vw=${vw}`;
      }
    }
  }
}
over('útes není nikdy užší než polovina displeje', pulOk, pulFail);

// 3. Reálný běh zmerOkno(): složení, rozevření a otočení iPhonu Duo se zapnutým panelem
{
  const p = vytvorProstredi({ ua: UA_IPHONE, sw: 466, sh: 669, iw: 466, ih: 669, vw: 386, vh: 669 });
  over(
    'start: Duo složené na výšku',
    p.PL.duo && p.PL.zar === 'duo' && p.PL.roz === 'spodek' && p.e.dataset.roz === 'spodek' && p.PL.panelW === 0,
    `duo=${p.PL.duo} zar=${p.PL.zar} roz=${p.PL.roz} w=${p.PL.w}`,
  );
  // Otevřeme panel (třída bok-panel) a rozevřeme na vnitřní displej na šířku
  p.e.classList.add('bok-panel');
  p.nastav({ sw: 951, sh: 669, iw: 951, ih: 669 });
  over(
    'rozevření na vnitřní displej na šířku (s panelem)',
    !p.PL.duo && p.PL.roz === 'bok' && p.e.dataset.roz === 'bok' && p.PL.panelW === 384 && p.PL.w === 567,
    `duo=${p.PL.duo} roz=${p.PL.roz} panelW=${p.PL.panelW} w=${p.PL.w} --panel-w=${p.e.style.getPropertyValue('--panel-w')}`,
  );
  // Otočení na výšku — stejný panel se přepne dolů, útes má plnou šířku
  p.nastav({ sw: 669, sh: 951, iw: 669, ih: 951 });
  over(
    'otočení vnitřního displeje na výšku (panel zůstává otevřený)',
    !p.PL.duo && p.PL.roz === 'spodek' && p.e.dataset.roz === 'spodek' && p.PL.panelW === 0 && p.PL.w === 669,
    `roz=${p.PL.roz} panelW=${p.PL.panelW} w=${p.PL.w}`,
  );
  // Otočení zpět na šířku — panel je zase vedle útesu
  p.nastav({ sw: 951, sh: 669, iw: 951, ih: 669 });
  over(
    'otočení zpět na šířku vrátí boční panel',
    p.PL.roz === 'bok' && p.PL.panelW === 384 && p.PL.w === 567,
    `roz=${p.PL.roz} panelW=${p.PL.panelW} w=${p.PL.w}`,
  );
  // Skrytí panelu vrátí útes na plnou šířku
  p.e.classList.remove('bok-panel');
  p.zmerOkno();
  over(
    'skrytí panelu rozšíří útes na celé okno',
    p.PL.roz === 'bok' && p.PL.panelW === 0 && p.PL.w === 951 && p.PL.panelMax === 384,
    `panelW=${p.PL.panelW} panelMax=${p.PL.panelMax} w=${p.PL.w}`,
  );
  // Složení zpět na vnější displej
  p.e.classList.add('bok-panel');
  p.nastav({ sw: 466, sh: 669, iw: 466, ih: 669, vw: 386, vh: 669 });
  over(
    'složení zpět na vnější displej',
    p.PL.duo && p.PL.roz === 'spodek' && p.PL.panelW === 0 && p.PL.w === 466 && p.PL.vw === 386,
    `duo=${p.PL.duo} roz=${p.PL.roz} w=${p.PL.w} vw=${p.PL.vw}`,
  );
}

// 4. iPad a Android tablet přes zmerOkno()
{
  const p = vytvorProstredi({ ua: UA_IPAD, maxTouchPoints: 5, sw: 768, sh: 1024, iw: 768, ih: 1024 });
  p.e.classList.add('bok-panel');
  p.zmerOkno();
  over('iPad na výšku používá spodek', p.PL.zar === 'ipad' && p.PL.roz === 'spodek' && p.PL.w === 768);
  p.nastav({ sw: 1024, sh: 768, iw: 1024, ih: 768 });
  over('iPad na šířku používá bok', p.PL.roz === 'bok' && p.PL.panelW === 384 && p.PL.w === 640);
}
{
  const p = vytvorProstredi({ ua: UA_ANDROID, sw: 800, sh: 1280, iw: 800, ih: 1280 });
  over('Android tablet na výšku používá spodek', p.PL.zar === 'android-velky' && p.PL.roz === 'spodek');
  p.nastav({ sw: 1280, sh: 800, iw: 1280, ih: 800 });
  over('Android tablet na šířku používá bok', p.PL.roz === 'bok' && p.PL.panelMax === 384);
}
// 5. Desktop zmenšení a přesná polovina při 640 px
{
  const p = vytvorProstredi({ ua: UA_MAC, sw: 1440, sh: 900, iw: 1440, ih: 900 });
  p.e.classList.add('bok-panel');
  p.zmerOkno();
  over('desktop 1440×900 bok', p.PL.roz === 'bok' && p.PL.panelW === 384 && p.PL.w === 1056);
  p.nastav({ sw: 1440, sh: 900, iw: 641, ih: 520 });
  over('desktop 641×520 bok má útes ≥ 50 %', p.PL.roz === 'bok' && p.PL.panelW === 320 && p.PL.w === 321);
  p.nastav({ sw: 1440, sh: 900, iw: 639, ih: 520 });
  over('desktop 639×520 přepne na spodek', p.PL.roz === 'spodek' && p.PL.panelW === 0 && p.PL.w === 639);
}

// 6. Reálný běh src/layout.js: prázdný #vyzkum-panel, skrytí/zobrazení a otočení bez ztráty stavu
{
  const layoutSrc = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/layout.js'),
    'utf8',
  );
  const p = vytvorProstredi({ ua: UA_IPHONE, sw: 951, sh: 669, iw: 951, ih: 669 });
  const vytvorEl = (tag) => {
    const attrs = new Map();
    const handlers = new Map();
    return {
      tag,
      id: '',
      hidden: false,
      innerHTML: '',
      textContent: '',
      childNodes: [],
      scrollTop: 0,
      onclick: null,
      focused: false,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      getAttribute: (k) => attrs.get(k),
      addEventListener: (ev, fn) => {
        if (!handlers.has(ev)) handlers.set(ev, []);
        handlers.get(ev).push(fn);
      },
      focus() {
        this.focused = true;
      },
      dispatch(ev, obj) {
        for (const fn of handlers.get(ev) || []) fn(obj);
      },
    };
  };
  const hlava = [];
  const telo = [];
  const doc = {
    documentElement: p.e,
    head: { append: (x) => hlava.push(x) },
    body: { append: (x) => telo.push(x) },
    createElement: (tag) => vytvorEl(tag),
    getElementById: (id) => telo.find((x) => x.id === id) || null,
  };
  const rez = [];
  const api = new Function(
    'document',
    'window',
    'PL',
    'zmerOkno',
    'addEventListener',
    `${layoutSrc}; return { bokObnov, bokMenuStav, bokSkryj, BOK_EL, BOK_SKR };`,
  )(doc, {}, p.PL, p.zmerOkno, (t, fn) => rez.push({ t, fn }));
  const vyz = api.BOK_EL;
  const skr = api.BOK_SKR;
  over(
    'layout.js vytvoří prázdný skrytý #vyzkum-panel a skrytý #bok-skr',
    vyz.id === 'vyzkum-panel' && vyz.hidden && vyz.innerHTML === '' && skr.id === 'bok-skr' && skr.hidden,
  );
  over('bez otevřeného panelu je útes přes celé okno', !p.e.classList.contains('bok-panel') && p.PL.w === 951);

  // Menu v režimu bok zúží útes vedle panelu a zavření ho vrátí
  api.bokMenuStav(true);
  over(
    'otevřené menu na šířku zúží útes vedle panelu',
    p.e.classList.contains('bok-panel') && p.PL.panelW === 384 && p.PL.w === 567,
  );
  // Otočení na výšku: menu zůstává otevřené, útes zabere plnou šířku
  p.nastav({ sw: 669, sh: 951, iw: 669, ih: 951 });
  for (const r of rez) if (r.t === 'resize') r.fn();
  over(
    'otočení na výšku při otevřeném menu dá spodek a plnou šířku útesu',
    p.PL.roz === 'spodek' && !p.e.classList.contains('bok-panel') && p.PL.w === 669,
  );
  // Otočení zpět na šířku: menu se samo vrátí do bočního panelu
  p.nastav({ sw: 951, sh: 669, iw: 951, ih: 669 });
  for (const r of rez) if (r.t === 'resize') r.fn();
  over(
    'otočení zpět na šířku vrátí menu vedle útesu',
    p.PL.roz === 'bok' && p.e.classList.contains('bok-panel') && p.PL.w === 567,
  );
  api.bokMenuStav(false);
  over('zavření menu vrátí útes na 100 %', !p.e.classList.contains('bok-panel') && p.PL.w === 951);

  // Připravený #vyzkum-panel: jiný modul vloží obsah a odkryje ho
  vyz.childNodes.push({ tag: 'div' });
  vyz.hidden = false;
  vyz.scrollTop = 240;
  api.bokObnov();
  over(
    'obsah ve #vyzkum-panel ukáže přepínač a posadí panel vedle útesu',
    !skr.hidden && skr.getAttribute('aria-expanded') === 'true' && p.e.classList.contains('bok-panel') && p.PL.w === 567,
  );
  skr.onclick();
  over(
    'tlačítko skryje panel, rozšíří útes a zachová obsah i scrollTop',
    p.e.classList.contains('bok-skryto') &&
      !p.e.classList.contains('bok-panel') &&
      p.PL.w === 951 &&
      !vyz.hidden &&
      vyz.scrollTop === 240 &&
      skr.getAttribute('aria-expanded') === 'false',
  );
  skr.onclick();
  over(
    'opětovné zobrazení vrátí panel vedle útesu se stejným scrollTop',
    !p.e.classList.contains('bok-skryto') &&
      p.e.classList.contains('bok-panel') &&
      p.PL.w === 567 &&
      vyz.scrollTop === 240 &&
      skr.getAttribute('aria-expanded') === 'true',
  );
}

console.log(chyb ? `CELKEM CHYB: ${chyb}` : 'Všechny testy rozložení prošly.');
process.exit(chyb ? 1 : 0);
