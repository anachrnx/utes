// ---------- rozložení: jediný #vyzkum-panel vedle útesu nebo jako spodní tabule, přepínač jeho skrytí a tlačítko Nástroje
// Obsah výzkumného panelu (graf, čočky, zásahy) sem zapisují jiné soubory; tady se připraví prázdný prvek, jeho pozice a otevírání.
const ROZ_TEXTY = {
  cs: {
    panel: 'Panel výzkumu',
    skryt: 'Skrýt panel',
    zobrazit: 'Zobrazit panel',
    nastroje: 'Nástroje',
    zavrit: 'Zavřít nástroje',
  },
  en: {
    panel: 'Research panel',
    skryt: 'Hide panel',
    zobrazit: 'Show panel',
    nastroje: 'Tools',
    zavrit: 'Close tools',
  },
};
const ROZ_CSS = `
[data-roz=bok].bok-panel #c{width:calc(100vw - var(--panel-w,384px))}
#vyzkum-panel{position:fixed;z-index:10;box-sizing:border-box;display:flex;flex-direction:column;align-items:stretch;gap:12px;overflow:auto;overscroll-behavior:contain;color:#eef8fa;background:rgba(9,56,76,.82);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);font:15px/20px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;pointer-events:auto;touch-action:pan-y;transition:transform .35s cubic-bezier(.22,.9,.24,1),opacity .22s}
#vyzkum-panel[hidden]{display:none!important}
#vyzkum-panel *{box-sizing:border-box}
#vyzkum-panel:focus-visible,#bok-skr:focus-visible,#vyzkum-panel button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#vyzkum-panel .bok-hl{display:none}
#vyzkum-panel #vyz-graf{order:1}
#vyzkum-panel .cocky-prep{order:2}
#vyzkum-panel #zasahy-box{order:3;margin-top:0}
#vyzkum-panel .bok-hl{order:0}
[data-roz=bok] #vyzkum-panel{top:0;right:0;bottom:0;left:auto;width:var(--panel-w,384px);max-width:50vw;padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) 16px;border-radius:0;box-shadow:inset 1px 0 0 rgba(214,242,248,.18)}
[data-roz=spodek] #vyzkum-panel{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom));top:auto;width:auto;max-width:480px;max-height:min(55vh,calc(100% - 64px));margin:0 auto;padding:0 16px max(16px,env(safe-area-inset-bottom));border-radius:28px;box-shadow:0 18px 50px rgba(1,16,28,.38),inset 0 0 0 1px rgba(214,242,248,.16),inset 0 1px 0 rgba(240,252,255,.28)}
[data-roz=spodek] #vyzkum-panel .bok-hl{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;z-index:2;margin:0 -16px;padding:14px 10px 10px 20px;background:rgba(9,56,76,.95);-webkit-backdrop-filter:blur(22px) saturate(1.35);backdrop-filter:blur(22px) saturate(1.35);border-radius:28px 28px 0 0}
#vyzkum-panel .bok-hl b{font-size:17px;line-height:22px;font-weight:650}
#vyzkum-panel .bok-zav{flex:none;display:grid;place-items:center;width:44px;height:44px;margin:0 -4px 0 0;padding:0;border:0;border-radius:50%;background:rgba(214,240,247,.12);color:inherit;font:inherit;font-size:24px;line-height:1;cursor:pointer;touch-action:manipulation}
#vyzkum-panel .bok-zav:active{background:rgba(214,240,247,.24)}
.duo #vyzkum-panel{position:absolute;right:auto;left:8px;width:calc(var(--vw) - 16px);max-width:calc(var(--vw) - 16px);top:calc(var(--vh) - max(8px,env(safe-area-inset-bottom)));bottom:auto;transform:translateY(-100%);max-height:min(calc(var(--vh) * .55),calc(var(--vh) - 64px))}
html.bok-skryto #vyzkum-panel{opacity:0;visibility:hidden;pointer-events:none}
[data-roz=bok].bok-skryto #vyzkum-panel{transform:translateX(100%)}
[data-roz=spodek].bok-skryto #vyzkum-panel{transform:translateY(calc(100% + 24px))}
html.bok-menu #vyzkum-panel,html.bok-menu #vyzkum,html.bok-menu #bok-skr{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
html[data-roz=spodek].bok-vyz:not(.bok-skryto) #pn #pb{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
[data-roz=spodek].bok-vyz:not(.bok-skryto) #vyzkum-osa{visibility:hidden!important;opacity:0!important;pointer-events:none!important}
[data-roz=spodek].bok-vyz:not(.bok-skryto) #vyz-graf{max-height:calc(45vh - 72px)}
#bok-skr{position:fixed;z-index:9;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;height:44px;padding:0;margin:0;border:0;border-radius:999px;pointer-events:auto;cursor:pointer;touch-action:manipulation;color:rgba(244,251,255,.96);background:rgba(8,36,52,.64);-webkit-backdrop-filter:blur(18px) saturate(1.5);backdrop-filter:blur(18px) saturate(1.5);box-shadow:inset 0 0 0 1px rgba(214,242,248,.22),0 6px 20px rgba(0,12,24,.32);transition:transform .35s cubic-bezier(.22,.9,.24,1),right .35s cubic-bezier(.22,.9,.24,1),bottom .35s cubic-bezier(.22,.9,.24,1),opacity .22s}
#bok-skr[hidden]{display:none!important}
#bok-skr .bok-t{display:none}
#bok-skr svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;transition:transform .25s cubic-bezier(.22,.9,.24,1)}
[data-roz=bok] #bok-skr{top:max(16px,env(safe-area-inset-top));right:calc(var(--panel-w,384px) + 12px)}
[data-roz=bok].bok-skryto #bok-skr{right:max(16px,env(safe-area-inset-right))}
[data-roz=bok] #bok-skr svg{transform:rotate(-90deg)}
[data-roz=bok].bok-skryto #bok-skr svg{transform:rotate(90deg)}
[data-roz=spodek] #bok-skr{left:max(12px,env(safe-area-inset-left));right:auto;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 94px);padding:0 16px 0 12px;font-size:14px;line-height:1;font-weight:600}
[data-roz=spodek] #bok-skr .bok-t{display:inline}
[data-roz=spodek] #bok-skr svg{width:18px;height:18px;transform:rotate(180deg)}
.duo #bok-skr{position:absolute;left:12px;right:auto;top:calc(var(--vh) - 148px);bottom:auto}
@media(max-height:480px){[data-roz=spodek] #bok-skr{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 78px)}.duo #bok-skr{top:calc(var(--vh) - 133px);bottom:auto}}
@media(hover:hover){#vyzkum-panel .bok-zav:hover{background:rgba(214,240,247,.22)}#bok-skr:hover{background:rgba(12,48,66,.82)}}
@media(prefers-reduced-motion:reduce){#vyzkum-panel,#bok-skr,#bok-skr svg{transition-duration:.01s!important}}
@media(prefers-reduced-transparency:reduce){#vyzkum-panel,#bok-skr{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.45)}#vyzkum-panel .bok-hl{background:#0a3a50;-webkit-backdrop-filter:none;backdrop-filter:none}}
`;

let bokMenuOtevreno = false,
  bokSkrytoBok = false,
  bokOtevrenoUzky = false,
  BOK_EL = null,
  BOK_SKR = null,
  BOK_HL = null;

function bokTexty() {
  return ROZ_TEXTY[typeof JAZYK == 'string' && ROZ_TEXTY[JAZYK] ? JAZYK : 'cs'];
}
function bokObsah() {
  if (!BOK_EL) return false;
  const deti = BOK_EL.childNodes;
  if (!deti || !deti.length) return false;
  for (let i = 0; i < deti.length; i++) {
    const n = deti[i],
      trida = n && n.classList;
    if (trida && typeof trida.contains == 'function' && trida.contains('bok-hl')) continue;
    return true;
  }
  return false;
}
function bokVyzkumViditelny() {
  return Boolean(BOK_EL && !BOK_EL.hidden && bokObsah());
}
function bokStav() {
  const siroky = PL.roz === 'bok';
  return { siroky, skryto: siroky ? bokSkrytoBok : !bokOtevrenoUzky };
}
function bokSerad() {
  if (!BOK_EL || typeof BOK_EL.querySelector != 'function' || typeof BOK_EL.append != 'function') return;
  for (const sel of ['.bok-hl', '#vyz-graf', '.cocky-prep', '#zasahy-box']) {
    const el = BOK_EL.querySelector(sel);
    if (el) BOK_EL.append(el);
  }
}
function bokZajistiChrome() {
  if (!BOK_EL || BOK_HL || typeof BOK_EL.append != 'function' || typeof document == 'undefined') return;
  const t = bokTexty();
  BOK_HL = document.createElement('div');
  BOK_HL.className = 'bok-hl';
  BOK_HL.innerHTML = `<b>${t.nastroje}</b><button type="button" class="bok-zav" aria-label="${t.zavrit}">×</button>`;
  BOK_EL.insertBefore(BOK_HL, BOK_EL.firstChild || null);
  const zav = typeof BOK_HL.querySelector == 'function' ? BOK_HL.querySelector('.bok-zav') : null;
  if (zav) zav.onclick = () => bokSkryj(true);
}
function bokFokus(el) {
  if (!el || typeof el.focus != 'function') return;
  try {
    el.focus({ preventScroll: true });
  } catch (e) {
    el.focus();
  }
}
function bokObnov() {
  if (BOK_EL && !BOK_EL.hidden && !bokObsah()) BOK_EL.hidden = true;
  const e = document.documentElement,
    vyz = bokVyzkumViditelny(),
    { siroky, skryto } = bokStav(),
    vyzOtevren = vyz && !skryto,
    bokAktivni = PL.roz === 'bok' && (bokMenuOtevreno || vyzOtevren);
  e.classList.toggle('bok-panel', bokAktivni);
  e.classList.toggle('bok-skryto', vyz && skryto);
  e.classList.toggle('bok-menu', bokMenuOtevreno);
  e.classList.toggle('bok-vyz', vyz);
  if (BOK_SKR) {
    const t = bokTexty(),
      tlacVidet = vyz && (siroky || skryto);
    BOK_SKR.hidden = !tlacVidet;
    BOK_SKR.setAttribute('aria-expanded', String(vyzOtevren));
    BOK_SKR.setAttribute('aria-label', siroky ? (vyzOtevren ? t.skryt : t.zobrazit) : t.nastroje);
  }
  if (window.utesCockyLegenda) window.utesCockyLegenda(); // legenda čoček se stěhuje s panelem
  zmerOkno();
}
function bokMenuStav(otevreno) {
  bokMenuOtevreno = Boolean(otevreno);
  bokObnov();
}
function bokFokusDoPanelu() {
  if (!BOK_EL || typeof BOK_EL.querySelector != 'function') return;
  if (typeof BOK_EL.getBoundingClientRect == 'function') BOK_EL.getBoundingClientRect();
  const zav = BOK_EL.querySelector('.bok-zav'),
    prvni = BOK_EL.querySelector('button,input:not([type=hidden]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])');
  bokFokus(zav || prvni || BOK_EL);
  if (typeof setTimeout == 'function')
    setTimeout(() => {
      if (BOK_EL && !bokStav().skryto && document.activeElement !== zav && typeof BOK_EL.contains == 'function' && !BOK_EL.contains(document.activeElement))
        bokFokus(zav || prvni || BOK_EL);
    }, 0);
}
function bokSkryj(skryt) {
  const s = Boolean(skryt);
  if (PL.roz === 'bok') {
    bokSkrytoBok = s;
    bokObnov();
    return;
  }
  const bylOtevren = bokOtevrenoUzky;
  bokOtevrenoUzky = !s;
  if (!s) bokZajistiChrome();
  bokObnov();
  if (!s) bokFokusDoPanelu();
  else if (bylOtevren && BOK_SKR && !BOK_SKR.hidden) bokFokus(BOK_SKR);
}
function bokVyzkumZap() {
  bokSkrytoBok = false;
  bokOtevrenoUzky = false;
  bokZajistiChrome();
  if (BOK_EL) BOK_EL.hidden = false;
  bokSerad();
  bokObnov();
}
function bokVyzkumVyp() {
  bokSkrytoBok = false;
  bokOtevrenoUzky = false;
  if (BOK_EL) BOK_EL.hidden = true;
  bokObnov();
}
{
  const st = document.createElement('style');
  st.textContent = ROZ_CSS;
  document.head.append(st);

  const t = bokTexty();
  BOK_EL = document.getElementById('vyzkum-panel');
  if (!BOK_EL) {
    BOK_EL = document.createElement('aside');
    BOK_EL.id = 'vyzkum-panel';
    BOK_EL.setAttribute('aria-label', t.panel);
    BOK_EL.hidden = true;
    document.body.append(BOK_EL);
  }
  BOK_SKR = document.createElement('button');
  BOK_SKR.type = 'button';
  BOK_SKR.id = 'bok-skr';
  BOK_SKR.hidden = true;
  BOK_SKR.setAttribute('aria-controls', 'vyzkum-panel');
  BOK_SKR.setAttribute('aria-expanded', 'false');
  BOK_SKR.setAttribute('aria-label', t.nastroje);
  BOK_SKR.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9.5 6 6 6-6"/></svg><span class="bok-t">${t.nastroje}</span>`;
  document.body.append(BOK_SKR);

  BOK_SKR.onclick = () => {
    const { skryto } = bokStav();
    if (PL.roz === 'bok') {
      bokSkryj(!skryto);
      if (bokStav().skryto) bokFokus(BOK_SKR);
    } else {
      bokSkryj(false);
    }
  };
  for (const el of [BOK_EL, BOK_SKR]) {
    for (const ev of ['pointerdown', 'wheel', 'keydown']) el.addEventListener(ev, (x) => x.stopPropagation());
    for (const ev of ['pointermove', 'pointerup', 'pointercancel'])
      el.addEventListener(ev, (x) => {
        if (typeof dr == 'undefined' || !dr) x.stopPropagation();
      });
  }
  BOK_EL.addEventListener('keydown', (e) => {
    const { skryto } = bokStav();
    if (e.key == 'Escape' && !e.repeat && !skryto && bokObsah()) {
      e.preventDefault();
      e.stopPropagation();
      bokSkryj(true);
      if (PL.roz === 'bok' && BOK_SKR && !BOK_SKR.hidden) bokFokus(BOK_SKR);
      return;
    }
    if (e.key == 'Tab' && PL.roz !== 'bok' && !skryto && typeof BOK_EL.querySelectorAll == 'function') {
      const f = [...BOK_EL.querySelectorAll('button,input:not([type=hidden]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter(
        (x) => !x.disabled && !x.hidden && x.offsetParent !== null,
      );
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        bokFokus(f[f.length - 1]);
      } else if (!e.shiftKey && (i < 0 || i == f.length - 1)) {
        e.preventDefault();
        bokFokus(f[0]);
      }
    }
  });
  if (typeof MutationObserver != 'undefined') {
    new MutationObserver(() => bokObnov()).observe(BOK_EL, {
      attributes: true,
      attributeFilter: ['hidden', 'class', 'style'],
      childList: true,
    });
  }
  addEventListener('resize', bokObnov);
  addEventListener('orientationchange', bokObnov);
  window.utesBokObnov = bokObnov;
  window.utesBokSerad = bokSerad;
  bokObnov();
}
