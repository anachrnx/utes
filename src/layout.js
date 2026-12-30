// ---------- layout: a single #research-panel beside the reef or as a bottom sheet, a switch to hide it and the Tools button
// Other files write the content of the research panel (graph, lenses, disturbances) here; this prepares the empty element, its position and opening.
const LAYOUT_TEXTS = {
  cs: {
    panel: 'Panel výzkumu',
    hideLabel: 'Skrýt panel',
    showLabelText: 'Zobrazit panel',
    tools: 'Nástroje',
    closeLabel: 'Zavřít nástroje',
  },
  en: {
    panel: 'Research panel',
    hideLabel: 'Hide panel',
    showLabelText: 'Show panel',
    tools: 'Tools',
    closeLabel: 'Close tools',
  },
};
const LAYOUT_CSS = `
[data-layout=side].side-panel #c{width:calc(100vw - var(--panel-w,384px))}
#research-panel{position:fixed;z-index:10;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;gap:12px;overflow:auto;overscroll-behavior:contain;color:#eef8fa;background:rgba(9,56,76,.82);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;pointer-events:auto;touch-action:pan-y;transition:transform .35s cubic-bezier(.22,.9,.24,1),opacity .22s}
#research-panel[hidden]{display:none!important}
#research-panel *{box-sizing:border-box}
#research-panel:focus-visible,#side-hide:focus-visible,#research-panel button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#research-panel .side-head{display:none}
#research-panel #research-graph{order:1}
#research-panel .lens-prep{order:2}
#research-panel #disturbances-box{order:3;margin-top:0}
#research-panel .side-head{order:0}
[data-layout=side] #research-panel{top:0;right:0;bottom:0;left:auto;width:var(--panel-w,384px);max-width:50vw;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) 16px;border-radius:0;box-shadow:inset 1px 0 0 rgba(214,242,248,.18)}
[data-layout=bottom] #research-panel{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));top:auto;width:auto;max-width:480px;max-height:min(55vh,calc(100% - 64px));margin:0 auto;padding:0 16px max(16px,env(safe-area-inset-bottom));border-radius:28px;box-shadow:0 18px 50px rgba(1,16,28,.38),inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28)}
[data-layout=bottom] #research-panel .side-head{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:2;margin:0 -16px;padding:14px 10px 10px 20px;background:rgba(9,56,76,.95);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);border-radius:28px 28px 0 0}
#research-panel .side-head b{font-size:17px;line-height:22px;font-weight:650}
#research-panel .side-close{flex:none;display:grid;place-items:center;width:44px;height:44px;margin:0 -4px 0 0;padding:0;border:0;border-radius:50%;background:rgba(214,240,247,.12);color:inherit;font:inherit;font-size:24px;line-height:1;cursor:pointer;touch-action:manipulation}
#research-panel .side-close:active{background:rgba(214,240,247,.24)}
.duo #research-panel{position:absolute;right:auto;left:8px;width:calc(var(--vw) - 16px);max-width:calc(var(--vw) - 16px);top:calc(var(--vh) - max(8px,env(safe-area-inset-bottom)));bottom:auto;transform:translateY(-100%);max-height:min(calc(var(--vh) * .55),calc(var(--vh) - 64px))}
html.side-hidden #research-panel{opacity:0;visibility:hidden;pointer-events:none}
[data-layout=side].side-hidden #research-panel{transform:translateX(100%)}
[data-layout=bottom].side-hidden #research-panel{transform:translateY(calc(100% + 24px))}
html.side-menu #research-panel,html.side-menu #research,html.side-menu #side-hide{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html[data-layout=bottom].side-research:not(.side-hidden) #pn #pb{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
[data-layout=bottom].side-research:not(.side-hidden) #research-timeline{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
[data-layout=bottom].side-research:not(.side-hidden) #research-graph{max-height:calc(45vh - 72px)}
#side-hide{position:fixed;z-index:9;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;height:44px;padding:0;margin:0;border:0;border-radius:999px;pointer-events:auto;cursor:pointer;touch-action:manipulation;color:rgba(244,251,255,.96);background:rgba(8,36,52,.64);-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);box-shadow:inset 0 0 0 1px rgba(214,242,248,.22),0 6px 20px rgba(0,12,24,.32);transition:transform .35s cubic-bezier(.22,.9,.24,1),right .35s cubic-bezier(.22,.9,.24,1),bottom .35s cubic-bezier(.22,.9,.24,1),opacity .22s}
#side-hide[hidden]{display:none!important}
#side-hide .side-t{display:none}
#side-hide svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;transition:transform .25s cubic-bezier(.22,.9,.24,1)}
[data-layout=side] #side-hide{top:max(16px,env(safe-area-inset-top));right:calc(var(--panel-w,384px) + 12px)}
[data-layout=side].side-hidden #side-hide{right:max(16px,env(safe-area-inset-right))}
[data-layout=side] #side-hide svg{transform:rotate(-90deg)}
[data-layout=side].side-hidden #side-hide svg{transform:rotate(90deg)}
[data-layout=bottom] #side-hide{left:max(12px,env(safe-area-inset-left));right:auto;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 94px);padding:0 16px 0 12px;font-size:14px;line-height:1;font-weight:600}
[data-layout=bottom] #side-hide .side-t{display:inline}
[data-layout=bottom] #side-hide svg{width:18px;height:18px;transform:rotate(180deg)}
.duo #side-hide{position:absolute;left:12px;right:auto;top:calc(var(--vh) - 148px);bottom:auto}
@media(max-height:480px){[data-layout=bottom] #side-hide{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 78px)}.duo #side-hide{top:calc(var(--vh) - 133px);bottom:auto}}
@media(hover:hover){#research-panel .side-close:hover{background:rgba(214,240,247,.22)}#side-hide:hover{background:rgba(12,48,66,.82)}}
@media(prefers-reduced-motion:reduce){#research-panel,#side-hide,#side-hide svg{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){#research-panel,#side-hide{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.45)}#research-panel .side-head{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none}}
`;

let sideMenuOpen = false,
  sideHidden = false,
  sideOpenNarrow = false,
  SIDE_EL = null,
  SIDE_HIDE_BTN = null,
  SIDE_HEAD = null;

function sideTexts() {
  return LAYOUT_TEXTS[typeof LANG == 'string' && LAYOUT_TEXTS[LANG] ? LANG : 'cs'];
}
function sideContent() {
  if (!SIDE_EL) return false;
  const childList = SIDE_EL.childNodes;
  if (!childList || !childList.length) return false;
  for (let i = 0; i < childList.length; i++) {
    const n = childList[i],
      classOf = n && n.classList;
    if (classOf && typeof classOf.contains == 'function' && classOf.contains('side-head')) continue;
    return true;
  }
  return false;
}
function sideResearchVisible() {
  return Boolean(SIDE_EL && !SIDE_EL.hidden && sideContent());
}
function sideState() {
  const wideLayout = PL.layout === 'side';
  return { wideLayout, hiddenBy: wideLayout ? sideHidden : !sideOpenNarrow };
}
function sideArrange() {
  if (!SIDE_EL || typeof SIDE_EL.querySelector != 'function' || typeof SIDE_EL.append != 'function') return;
  for (const sel of ['.side-head', '#research-graph', '.lens-prep', '#disturbances-box']) {
    const el = SIDE_EL.querySelector(sel);
    if (el) SIDE_EL.append(el);
  }
}
function sideEnsureChrome() {
  if (!SIDE_EL || SIDE_HEAD || typeof SIDE_EL.append != 'function' || typeof document == 'undefined') return;
  const t = sideTexts();
  SIDE_HEAD = document.createElement('div');
  SIDE_HEAD.className = 'side-head';
  SIDE_HEAD.innerHTML = `<b>${t.tools}</b><button type="button" class="side-close" aria-label="${t.closeLabel}">×</button>`;
  SIDE_EL.insertBefore(SIDE_HEAD, SIDE_EL.firstChild || null);
  const close = typeof SIDE_HEAD.querySelector == 'function' ? SIDE_HEAD.querySelector('.side-close') : null;
  if (close) close.onclick = () => sideHide(true);
}
function sideFocus(el) {
  if (!el || typeof el.focus != 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch (e) {
    el.focus();
  }
}
function sideRefresh() {
  if (SIDE_EL && !SIDE_EL.hidden && !sideContent()) SIDE_EL.hidden = true;
  const e = document.documentElement,
    research = sideResearchVisible(),
    { wideLayout, hiddenBy } = sideState(),
    researchOpen = research && !hiddenBy,
    sideActive = PL.layout === 'side' && (sideMenuOpen || researchOpen);
  e.classList.toggle('side-panel', sideActive);
  e.classList.toggle('side-hidden', research && hiddenBy);
  e.classList.toggle('side-menu', sideMenuOpen);
  e.classList.toggle('side-research', research);
  if (SIDE_HIDE_BTN) {
    const t = sideTexts(),
      buttonVisible = research && (wideLayout || hiddenBy);
    SIDE_HIDE_BTN.hidden = !buttonVisible;
    SIDE_HIDE_BTN.setAttribute('aria-expanded', String(researchOpen));
    SIDE_HIDE_BTN.setAttribute('aria-label', wideLayout ? (researchOpen ? t.hideLabel : t.showLabelText) : t.tools);
  }
  if (window.reefLensLegend) window.reefLensLegend(); // the legend of the lenses moves with the panel
  measureWindow();
}
function sideMenuState(opened) {
  sideMenuOpen = Boolean(opened);
  sideRefresh();
}
function sideFocusIntoPanel() {
  if (!SIDE_EL || typeof SIDE_EL.querySelector != 'function') return;
  if (typeof SIDE_EL.getBoundingClientRect == 'function') SIDE_EL.getBoundingClientRect();
  const close = SIDE_EL.querySelector('.side-close'),
    first = SIDE_EL.querySelector('button,input:not([type=hidden]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])');
  sideFocus(close || first || SIDE_EL);
  if (typeof setTimeout == 'function')
    setTimeout(() => {
      if (SIDE_EL && !sideState().hiddenBy && document.activeElement !== close && typeof SIDE_EL.contains == 'function' && !SIDE_EL.contains(document.activeElement))
        sideFocus(close || first || SIDE_EL);
    }, 0);
}
function sideHide(hideLabel) {
  const s = Boolean(hideLabel);
  if (PL.layout === 'side') {
    sideHidden = s;
    sideRefresh();
    return;
  }
  const wasOpen = sideOpenNarrow;
  sideOpenNarrow = !s;
  if (!s) sideEnsureChrome();
  sideRefresh();
  if (!s) sideFocusIntoPanel();
  else if (wasOpen && SIDE_HIDE_BTN && !SIDE_HIDE_BTN.hidden) sideFocus(SIDE_HIDE_BTN);
}
function sideResearchOn() {
  sideHidden = false;
  sideOpenNarrow = false;
  sideEnsureChrome();
  if (SIDE_EL) SIDE_EL.hidden = false;
  sideArrange();
  sideRefresh();
}
function sideResearchOff() {
  sideHidden = false;
  sideOpenNarrow = false;
  if (SIDE_EL) SIDE_EL.hidden = true;
  sideRefresh();
}
{
  const st = document.createElement('style');
  st.textContent = LAYOUT_CSS;
  document.head.append(st);

  const t = sideTexts();
  SIDE_EL = document.getElementById('research-panel');
  if (!SIDE_EL) {
    SIDE_EL = document.createElement('aside');
    SIDE_EL.id = 'research-panel';
    SIDE_EL.setAttribute('aria-label', t.panel);
    SIDE_EL.hidden = true;
    document.body.append(SIDE_EL);
  }
  SIDE_HIDE_BTN = document.createElement('button');
  SIDE_HIDE_BTN.type = 'button';
  SIDE_HIDE_BTN.id = 'side-hide';
  SIDE_HIDE_BTN.hidden = true;
  SIDE_HIDE_BTN.setAttribute('aria-controls', 'research-panel');
  SIDE_HIDE_BTN.setAttribute('aria-expanded', 'false');
  SIDE_HIDE_BTN.setAttribute('aria-label', t.tools);
  SIDE_HIDE_BTN.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg><span class="side-t">${t.tools}</span>`;
  document.body.append(SIDE_HIDE_BTN);

  SIDE_HIDE_BTN.onclick = () => {
    const { hiddenBy } = sideState();
    if (PL.layout === 'side') {
      sideHide(!hiddenBy);
      if (sideState().hiddenBy) sideFocus(SIDE_HIDE_BTN);
    } else {
      sideHide(false);
    }
  };
  for (const el of [SIDE_EL, SIDE_HIDE_BTN]) {
    for (const ev of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(ev, (x) => x.stopPropagation());
    for (const ev of ['pointermove', 'pointerup', 'pointercancel'])
      el.addEventListener(ev, (x) => {
        if (typeof dr == 'undefined' || !dr) x.stopPropagation();
      });
  }
  SIDE_EL.addEventListener('keydown', (e) => {
    const { hiddenBy } = sideState();
    if (e.key == 'Escape' && !e.repeat && !hiddenBy && sideContent()) {
      e.preventDefault();
      e.stopPropagation();
      sideHide(true);
      if (PL.layout === 'side' && SIDE_HIDE_BTN && !SIDE_HIDE_BTN.hidden) sideFocus(SIDE_HIDE_BTN);
      return;
    }
    if (e.key == 'Tab' && PL.layout !== 'side' && !hiddenBy && typeof SIDE_EL.querySelectorAll == 'function') {
      const f = [...SIDE_EL.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(
        (x) => !x.disabled && !x.hidden && x.offsetParent !== null,
      );
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        sideFocus(f[f.length - 1]);
      } else if (!e.shiftKey && (i < 0 || i == f.length - 1)) {
        e.preventDefault();
        sideFocus(f[0]);
      }
    }
  });
  if (typeof MutationObserver != 'undefined') {
    new MutationObserver(() => sideRefresh()).observe(SIDE_EL, {
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style'],
      childList: true,
    });
  }
  addEventListener('resize', sideRefresh);
  addEventListener('orientationchange', sideRefresh);
  window.reefSideRefresh = sideRefresh;
  window.reefSideArrange = sideArrange;
  sideRefresh();
}
