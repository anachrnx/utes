// Checks the decision about the layout (side panel or a sheet from the bottom): node tests/layout.mjs
// Runs the real src/viewport.js without a browser for both displays of the iPhone Duo, an ordinary phone, a tablet and a computer.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const src = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/viewport.js'), 'utf8');

function createEnvironment({ ua, maxTouchPoints = 0, sw, sh, iw, ih, vw = iw, vh = ih }) {
  const classes = new Set();
  const styles = new Map();
  const dataset = {};
  const listeners = new Map();
  const e = {
    clientWidth: vw,
    clientHeight: vh,
    dataset,
    classList: {
      toggle(k, force) {
        if (force === undefined) classes.has(k) ? classes.delete(k) : classes.add(k);
        else force ? classes.add(k) : classes.delete(k);
        return classes.has(k);
      },
      contains: (k) => classes.has(k),
      add: (k) => classes.add(k),
      remove: (k) => classes.delete(k),
    },
    style: {
      backgroundColor: '',
      getPropertyValue: (k) => styles.get(k) || '',
      setProperty: (k, v) => styles.set(k, v),
    },
  };
  const body = { style: { backgroundColor: '' } };
  const state = { sw, sh, iw, ih, vw, vh, scrolls: 0 };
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
     return { PL, pickLayout, measureWindow };`,
  )(
    { documentElement: e, body },
    { userAgent: ua, maxTouchPoints },
    {
      get width() {
        return state.sw;
      },
      get height() {
        return state.sh;
      },
    },
    (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    () => {
      state.scrolls++;
    },
    () => state.iw,
    () => state.ih,
  );
  const setTo = ({ sw, sh, iw, ih, vw = iw, vh = ih }) => {
    state.sw = sw;
    state.sh = sh;
    state.iw = iw;
    state.ih = ih;
    state.vw = vw;
    state.vh = vh;
    e.clientWidth = vw;
    e.clientHeight = vh;
    for (const fn of listeners.get('resize') || []) fn();
  };
  return { ...api, e, state, setTo };
}

let errorCount = 0;
const over = (kind, ok, what = '') => {
  console.log(`${ok ? 'ok   ' : 'ERROR'} ${kind}${what ? ': ' + what : ''}`);
  if (!ok) errorCount++;
};

const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const UA_IPAD = 'Mozilla/5.0 (iPad; CPU OS 27_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel Tablet) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36';
const UA_MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_0) AppleWebKit/605.1.15 Safari/605.1.15';

// 1. The pure function pickLayout for both Duo displays (outer and inner), an ordinary phone, a tablet and a computer
const { pickLayout } = createEnvironment({ ua: UA_MAC, sw: 1440, sh: 900, iw: 1440, ih: 900 });
const CASES = [
  // iPhone Duo outer display (folded, Safari strip on the right ~80 pt)
  ['Duo outer portrait', { vw: 386, vh: 669, sw: 466, sh: 669, duo: true, device: 'duo' }, 'bottom', 'height'],
  ['Duo outer landscape (with the strip)', { vw: 589, vh: 466, sw: 669, sh: 466, duo: true, device: 'duo' }, 'bottom', 'width'],
  ['Duo outer landscape (without the strip)', { vw: 669, vh: 466, sw: 669, sh: 466, duo: false, device: 'ipad' }, 'bottom', 'width'],
  ['Duo outer landscape (higher threshold)', { vw: 700, vh: 510, sw: 700, sh: 510, duo: false, device: 'ipad' }, 'bottom', 'width'],
  // iPhone Duo inner display (2007×2853 px @ 3× ≈ 669×951 pt)
  ['Duo inner portrait (669×951)', { vw: 669, vh: 951, sw: 669, sh: 951, duo: false, device: 'ipad' }, 'bottom', 'height'],
  ['Duo inner landscape (951×669)', { vw: 951, vh: 669, sw: 951, sh: 669, duo: false, device: 'ipad' }, 'side', 'width'],
  // Ordinary iPhone
  ['iPhone portrait (390×844)', { vw: 390, vh: 844, duo: false, device: 'iphone' }, 'bottom', 'height'],
  ['iPhone landscape (844×390)', { vw: 844, vh: 390, duo: false, device: 'iphone' }, 'bottom', 'width'],
  ['iPhone Pro Max landscape (932×430)', { vw: 932, vh: 430, duo: false, device: 'iphone' }, 'bottom', 'width'],
  // Tablet
  ['iPad portrait (768×1024)', { vw: 768, vh: 1024, duo: false, device: 'ipad' }, 'bottom', 'height'],
  ['iPad landscape (1024×768)', { vw: 1024, vh: 768, duo: false, device: 'ipad' }, 'side', 'width'],
  ['iPad Pro portrait (834×1194)', { vw: 834, vh: 1194, duo: false, device: 'ipad' }, 'bottom', 'height'],
  ['iPad Pro landscape (1194×834)', { vw: 1194, vh: 834, duo: false, device: 'ipad' }, 'side', 'width'],
  ['Android tablet portrait (800×1280)', { vw: 800, vh: 1280, duo: false, device: 'android-large' }, 'bottom', 'height'],
  ['Android tablet landscape (1280×800)', { vw: 1280, vh: 800, duo: false, device: 'android-large' }, 'side', 'width'],
  // Computer
  ['Desktop wide (1440×900)', { vw: 1440, vh: 900, duo: false, device: 'mac' }, 'side', 'width'],
  ['Desktop HD (1280×720)', { vw: 1280, vh: 720, duo: false, device: 'win' }, 'side', 'width'],
  ['Desktop small with room (800×600)', { vw: 800, vh: 600, duo: false, device: 'linux' }, 'side', 'width'],
  ['Desktop minimum (640×520)', { vw: 640, vh: 520, duo: false, device: 'mac' }, 'side', 'width'],
  ['Desktop just too narrow (639×520)', { vw: 639, vh: 520, duo: false, device: 'mac' }, 'bottom', 'width'],
  ['Desktop just too low (900×519)', { vw: 900, vh: 519, duo: false, device: 'mac' }, 'bottom', 'width'],
  ['Desktop narrow portrait (599×900)', { vw: 599, vh: 900, duo: false, device: 'mac' }, 'bottom', 'height'],
  ['Desktop large portrait (1080×1920)', { vw: 1080, vh: 1920, duo: false, device: 'mac' }, 'bottom', 'height'],
  ['Desktop square (800×800)', { vw: 800, vh: 800, duo: false, device: 'mac' }, 'bottom', 'height'],
  // Devices that must not have the side panel even at larger sizes
  ['Device iphone stays at the bottom', { vw: 700, vh: 550, duo: false, device: 'iphone' }, 'bottom', 'width'],
  ['Device android stays at the bottom', { vw: 700, vh: 550, duo: false, device: 'android' }, 'bottom', 'width'],
  ['Device duo stays at the bottom', { vw: 951, vh: 669, duo: true, device: 'duo' }, 'bottom', 'width'],
];

for (const [title, input, waitMode, waitOrientation] of CASES) {
  const r = pickLayout(input);
  const reef = input.vw - r.panelW;
  const half = reef >= input.vw / 2;
  over(
    title,
    r.mode === waitMode && r.orientation === waitOrientation && half && (waitMode === 'side' ? r.panelW > 0 : r.panelW === 0),
    `mode=${r.mode} ori=${r.orientation} panelW=${r.panelW} reef=${reef}/${input.vw}`,
  );
}

// 2. Check of the guaranteed half of the width for the reef at many sizes (including odd widths)
let halfOk = true;
let halfFail = '';
for (let vw = 280; vw <= 1920; vw += 37) {
  for (let vh = 320; vh <= 1440; vh += 111) {
    for (const device of ['duo', 'iphone', 'ipad', 'android', 'android-large', 'mac', 'win', 'linux']) {
      const r = pickLayout({ vw, vh, duo: device === 'duo', device });
      if (r.panelW < 0 || vw - r.panelW < vw / 2) {
        halfOk = false;
        halfFail = `vw=${vw} vh=${vh} device=${device} panelW=${r.panelW}`;
      }
      if (r.mode === 'bottom' && r.panelW !== 0) {
        halfOk = false;
        halfFail = `bottom s panelW=${r.panelW} for vw=${vw}`;
      }
    }
  }
}
over('the reef is never narrower than half of the display', halfOk, halfFail);

// 3. A real run of measureWindow(): folding, unfolding and turning the iPhone Duo with the panel on
{
  const p = createEnvironment({ ua: UA_IPHONE, sw: 466, sh: 669, iw: 466, ih: 669, vw: 386, vh: 669 });
  over(
    'start: Duo folded in portrait',
    p.PL.duo && p.PL.device === 'duo' && p.PL.layout === 'bottom' && p.e.dataset.layout === 'bottom' && p.PL.panelW === 0,
    `duo=${p.PL.duo} device=${p.PL.device} layout=${p.PL.layout} w=${p.PL.w}`,
  );
  // Open the panel (class side-panel) and unfold to the inner display in landscape
  p.e.classList.add('side-panel');
  p.setTo({ sw: 951, sh: 669, iw: 951, ih: 669 });
  over(
    'unfolding to the inner display in landscape (with the panel)',
    !p.PL.duo && p.PL.layout === 'side' && p.e.dataset.layout === 'side' && p.PL.panelW === 384 && p.PL.w === 567,
    `duo=${p.PL.duo} layout=${p.PL.layout} panelW=${p.PL.panelW} w=${p.PL.w} --panel-w=${p.e.style.getPropertyValue('--panel-w')}`,
  );
  // Turning to portrait: the same panel moves to the bottom, the reef has the full width
  p.setTo({ sw: 669, sh: 951, iw: 669, ih: 951 });
  over(
    'turning the inner display to portrait (the panel stays open)',
    !p.PL.duo && p.PL.layout === 'bottom' && p.e.dataset.layout === 'bottom' && p.PL.panelW === 0 && p.PL.w === 669,
    `layout=${p.PL.layout} panelW=${p.PL.panelW} w=${p.PL.w}`,
  );
  // Turning back to landscape: the panel is beside the reef again
  p.setTo({ sw: 951, sh: 669, iw: 951, ih: 669 });
  over(
    'turning back to landscape returns the side panel',
    p.PL.layout === 'side' && p.PL.panelW === 384 && p.PL.w === 567,
    `layout=${p.PL.layout} panelW=${p.PL.panelW} w=${p.PL.w}`,
  );
  // Hiding the panel returns the reef to the full width
  p.e.classList.remove('side-panel');
  p.measureWindow();
  over(
    'hiding the panel widens the reef to the whole window',
    p.PL.layout === 'side' && p.PL.panelW === 0 && p.PL.w === 951 && p.PL.panelMax === 384,
    `panelW=${p.PL.panelW} panelMax=${p.PL.panelMax} w=${p.PL.w}`,
  );
  // Folding back to the outer display
  p.e.classList.add('side-panel');
  p.setTo({ sw: 466, sh: 669, iw: 466, ih: 669, vw: 386, vh: 669 });
  over(
    'folding back to the outer display',
    p.PL.duo && p.PL.layout === 'bottom' && p.PL.panelW === 0 && p.PL.w === 466 && p.PL.vw === 386,
    `duo=${p.PL.duo} layout=${p.PL.layout} w=${p.PL.w} vw=${p.PL.vw}`,
  );
}

// 4. iPad and Android tablet through measureWindow()
{
  const p = createEnvironment({ ua: UA_IPAD, maxTouchPoints: 5, sw: 768, sh: 1024, iw: 768, ih: 1024 });
  p.e.classList.add('side-panel');
  p.measureWindow();
  over('iPad portrait uses the bottom', p.PL.device === 'ipad' && p.PL.layout === 'bottom' && p.PL.w === 768);
  p.setTo({ sw: 1024, sh: 768, iw: 1024, ih: 768 });
  over('iPad landscape uses the side', p.PL.layout === 'side' && p.PL.panelW === 384 && p.PL.w === 640);
}
{
  const p = createEnvironment({ ua: UA_ANDROID, sw: 800, sh: 1280, iw: 800, ih: 1280 });
  over('Android tablet portrait uses the bottom', p.PL.device === 'android-large' && p.PL.layout === 'bottom');
  p.setTo({ sw: 1280, sh: 800, iw: 1280, ih: 800 });
  over('Android tablet landscape uses the side', p.PL.layout === 'side' && p.PL.panelMax === 384);
}
// 5. Shrinking a desktop and the exact half at 640 px
{
  const p = createEnvironment({ ua: UA_MAC, sw: 1440, sh: 900, iw: 1440, ih: 900 });
  p.e.classList.add('side-panel');
  p.measureWindow();
  over('desktop 1440×900 side', p.PL.layout === 'side' && p.PL.panelW === 384 && p.PL.w === 1056);
  p.setTo({ sw: 1440, sh: 900, iw: 641, ih: 520 });
  over('desktop 641×520 side has the reef ≥ 50 %', p.PL.layout === 'side' && p.PL.panelW === 320 && p.PL.w === 321);
  p.setTo({ sw: 1440, sh: 900, iw: 639, ih: 520 });
  over('desktop 639×520 switches to the bottom', p.PL.layout === 'bottom' && p.PL.panelW === 0 && p.PL.w === 639);
}

// 6. A real run of src/layout.js: an empty #research-panel, hiding/showing and turning without losing the state
{
  const layoutSrc = fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/layout.js'),
    'utf8',
  );
  const p = createEnvironment({ ua: UA_IPHONE, sw: 951, sh: 669, iw: 951, ih: 669 });
  const createEl = (tag) => {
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
  const head = [];
  const bodyShape = [];
  const doc = {
    documentElement: p.e,
    head: { append: (x) => head.push(x) },
    body: { append: (x) => bodyShape.push(x) },
    createElement: (tag) => createEl(tag),
    getElementById: (id) => bodyShape.find((x) => x.id === id) || null,
  };
  const cutView = [];
  const api = new Function(
    'document',
    'window',
    'PL',
    'measureWindow',
    'addEventListener',
    `${layoutSrc}; return { sideRefresh, sideMenuState, sideHide, SIDE_EL, SIDE_HIDE_BTN };`,
  )(doc, {}, p.PL, p.measureWindow, (t, fn) => cutView.push({ t, fn }));
  const research = api.SIDE_EL;
  const hide = api.SIDE_HIDE_BTN;
  over(
    'layout.js creates an empty hidden #research-panel and a hidden #side-hide',
    research.id === 'research-panel' && research.hidden && research.innerHTML === '' && hide.id === 'side-hide' && hide.hidden,
  );
  over('without an open panel the reef covers the whole window', !p.e.classList.contains('side-panel') && p.PL.w === 951);

  // The menu in the side mode narrows the reef beside the panel and closing it returns the reef
  api.sideMenuState(true);
  over(
    'an open menu in landscape narrows the reef beside the panel',
    p.e.classList.contains('side-panel') && p.PL.panelW === 384 && p.PL.w === 567,
  );
  // Turning to portrait: the menu stays open, the reef takes the full width
  p.setTo({ sw: 669, sh: 951, iw: 669, ih: 951 });
  for (const r of cutView) if (r.t === 'resize') r.fn();
  over(
    'turning to portrait with an open menu gives the bottom and the full width to the reef',
    p.PL.layout === 'bottom' && !p.e.classList.contains('side-panel') && p.PL.w === 669,
  );
  // Turning back to landscape: the menu returns to the side panel by itself
  p.setTo({ sw: 951, sh: 669, iw: 951, ih: 669 });
  for (const r of cutView) if (r.t === 'resize') r.fn();
  over(
    'turning back to landscape returns the menu beside the reef',
    p.PL.layout === 'side' && p.e.classList.contains('side-panel') && p.PL.w === 567,
  );
  api.sideMenuState(false);
  over('closing the menu returns the reef to 100 %', !p.e.classList.contains('side-panel') && p.PL.w === 951);

  // A prepared #research-panel: another module puts content in and uncovers it
  research.childNodes.push({ tag: 'div' });
  research.hidden = false;
  research.scrollTop = 240;
  api.sideRefresh();
  over(
    'content in #research-panel shows the switch and puts the panel beside the reef',
    !hide.hidden && hide.getAttribute('aria-expanded') === 'true' && p.e.classList.contains('side-panel') && p.PL.w === 567,
  );
  hide.onclick();
  over(
    'the button hides the panel, widens the reef and keeps the content and scrollTop',
    p.e.classList.contains('side-hidden') &&
      !p.e.classList.contains('side-panel') &&
      p.PL.w === 951 &&
      !research.hidden &&
      research.scrollTop === 240 &&
      hide.getAttribute('aria-expanded') === 'false',
  );
  hide.onclick();
  over(
    'showing it again returns the panel beside the reef with the same scrollTop',
    !p.e.classList.contains('side-hidden') &&
      p.e.classList.contains('side-panel') &&
      p.PL.w === 567 &&
      research.scrollTop === 240 &&
      hide.getAttribute('aria-expanded') === 'true',
  );
}

console.log(errorCount ? `ERRORS IN TOTAL: ${errorCount}` : 'All layout tests passed.');
process.exit(errorCount ? 1 : 0);
