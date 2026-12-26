// ---------- panel: počítadlo snímků a základní nastavení. Existuje jen při spuštění s panelem, jinak se na obrazovku nic nepíše
const PANEL = H.has('panel');
let pocS = 0,
  pocT = 0,
  pocM = 0,
  pocKresli = () => {};
const pocitej = (d) => {
  if (!PANEL || d > 1000) return;
  pocS++;
  pocT += d;
  pocM = Math.max(pocM, d);
  if (pocT >= 500) {
    pocKresli((1000 * pocS) / pocT, pocM);
    pocS = pocT = pocM = 0;
  }
};
// obťuknutí skla: čtyři rohy po směru hodin od levého horního, do pěti vteřin; teprve pak se panel ukáže. Ťuknutí, které v obtahování pokračuje, už nekrmí
const TUK = { n: 0, t: 0, hotovo: null };
function tukni(x, y) {
  if (!TUK.hotovo) return false;
  const w = PL.vw,
    h = PL.vh,
    rx = Math.min(170, w * 0.27),
    ry = Math.min(170, h * 0.2),
    l = x < rx,
    p = x > w - rx,
    n = y < ry,
    d = y > h - ry,
    roh = l && n ? 0 : p && n ? 1 : p && d ? 2 : l && d ? 3 : -1,
    t = performance.now();
  if (TUK.n && t - TUK.t < 5000 && roh == TUK.n) {
    if (++TUK.n == 4) {
      TUK.n = 0;
      TUK.hotovo();
    }
    return true;
  }
  TUK.n = roh == 0 ? 1 : 0;
  TUK.t = t;
  return false;
}
if (PANEL) {
  try {
    Object.assign(NAS, JSON.parse(localStorage.getItem('utes-panel') || '{}'));
  } catch (e) {}
  const st = document.createElement('style');
  st.textContent = `#pn{position:fixed;z-index:9;top:max(10px,env(safe-area-inset-top));right:10px;width:min(300px,calc(100vw - 20px));color:#eaf6fb;font:15px/1.35 system-ui,sans-serif;cursor:default;touch-action:auto;user-select:none}
#pn button,#pn select{font:inherit;color:inherit;background:rgba(255,255,255,.13);border:0;border-radius:9px;min-height:44px;padding:0 12px}#pn select option{color:#000}#pn .h{display:flex;justify-content:flex-end}#pn .h button{background:rgba(4,22,34,.66);font-variant-numeric:tabular-nums;font-weight:600}
#pn .t{background:rgba(4,22,34,.82);border-radius:14px;margin-top:8px;padding:12px 14px;max-height:calc(100vh - 90px);overflow:auto}#pn label{display:grid;grid-template-columns:1fr auto;align-items:center;min-height:44px;gap:0 10px}#pn input[type=range]{grid-column:1/3;width:100%;height:28px;accent-color:#ffd23f;margin:0}#pn output{font-variant-numeric:tabular-nums;opacity:.8}#pn hr{border:0;border-top:1px solid rgba(255,255,255,.16);margin:12px 0 4px}#pn .d{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}#pn .d button{padding:0 6px}#ek{display:grid;grid-template-columns:auto 1fr;gap:5px 12px;align-items:center;font-size:14px;margin:4px 0 6px}#ek i{display:block;height:8px;border-radius:4px;background:rgba(255,255,255,.14);overflow:hidden}#ek b{display:block;height:100%;border-radius:4px;background:#ffd23f;transform-origin:0 50%}#pn small{display:block;opacity:.75;font-size:13px}#pn[data-z="1"] .t{display:none}#pb svg{display:none}
/* skrytá nabídka (panel=tajne): tlačítko je vidět jen s otevřenou nabídkou a zavírá ji; zavřenou znovu otevře gesto */
#pn[data-tajne][data-z="1"],html:not(.duo) #pn[data-tajne] #p_skr{display:none}
#pn[data-tajne] #pb,.duo #pb{width:48px;height:48px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;color:#fff;background:rgba(30,30,30,.6);-webkit-backdrop-filter:blur(18px) saturate(1.6);backdrop-filter:blur(18px) saturate(1.6);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.22),inset 0 1px 1px rgba(255,255,255,.12)}#pn[data-tajne] #pb:active,.duo #pb:active{background:rgba(90,90,90,.6)}#pn[data-tajne] #pb span,.duo #pb span{display:none}#pn[data-tajne] #pb svg.x,.duo #pn:not([data-tajne]) #pb svg.m{display:block}
/* vnější displej Dua: tlačítko sedí ve sloupci vedle tlačítek Safari, stejně velké a ve stejné ose, nad dvojicí + a panely. Nabídka zůstává v okně stránky. */
.duo #pn{position:absolute;top:0;left:0;right:auto;width:0}.duo #pb{position:absolute;left:calc(var(--w) - 72px);top:calc(var(--h) - 196px)}.duo #pn .t{position:absolute;box-sizing:border-box;margin:0;top:10px;width:min(300px,calc(var(--vw) - 20px));left:calc(var(--vw) - min(300px,var(--vw) - 20px) - 10px);max-height:calc(var(--vh) - 20px)}`;
  document.head.append(st);
  const p = document.createElement('div');
  p.id = 'pn';
  p.dataset.z = 1;
  p.hidden = H.get('panel') == 'tajne';
  if (p.hidden) p.dataset.tajne = 1;
  p.innerHTML = `<div class="h"><button id="pb" aria-label="Menu"><span id="pbt">Menu · – FPS</span><svg class="m" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 8h9M18 8h3M3 16h3M12 16h9"/><circle cx="15" cy="8" r="3"/><circle cx="9" cy="16" r="3"/></svg><svg class="x" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="t"><small id="pi"></small>
<label>Denní doba<output id="o_cas"></output><input type="range" id="p_cas" min="0" max="23.75" step=".25"></label>
<label>Měsíc<select id="p_mes"><option value="">Skutečný</option><option value="1">Úplněk</option><option value="0">Nov</option></select></label>
<label>Počasí<select id="p_poc"><option value="">Skutečné</option><option value="0">Jasno</option><option value="1">Zataženo</option><option value="2">Bouřka</option></select></label>
<label>Zvuk<output id="o_zv"></output><input type="range" id="p_zv" min="0" max="100" step="5"></label>
<label>Hudba<output id="o_hu"></output><input type="range" id="p_hu" min="0" max="100" step="5"></label>
<label>Stáří útesu<output id="o_den"></output><input type="range" id="p_den" min="0" max="800" step="1"></label>
<div class="d"><button id="p_zel">Přivolat karetu</button><button id="p_man">Přivolat mantu</button><button id="p_cis">Čištění ryb</button><button id="p_mra">Přihnat mrak</button><button id="p_oku">Okusování</button><button id="p_prp">Proplutí za korálem</button><button id="p_drb">Drbání o skálu</button><button id="p_kry">Úkryt hejna</button><button id="p_hv">Trnová koruna</button><button id="p_la">Shodit lahev</button><button id="p_si">Rybářská síť</button><button id="p_hl">Hlína po dešti</button></div><hr>
<label>Čas ekosystému<select id="p_ry"><option value="1">Skutečný</option><option value="3600">1 h za vteřinu</option><option value="43200">Půl dne za vteřinu</option></select></label>
<div id="ek"></div><div class="d"><button id="p_bez">Týden bez péče</button><button id="p_pec">Týden péče</button><button id="p_mes0">Měsíc bez péče</button><button id="p_mes1">Měsíc péče</button></div><hr>
<label>Strop FPS<select id="pf"><option value="0">Bez stropu</option><option>120</option><option>60</option><option>30</option></select></label>
<label>Rozlišení<select id="pm"><option value="0">Automaticky</option><option value="1">Plné</option><option value=".8">Vysoké</option><option value=".56">Střední</option><option value=".4">Nízké</option></select></label>
<div id="pr"></div><button id="pz" style="width:100%;margin-top:8px">Vrátit výchozí</button><button id="p_skr" style="width:100%;margin-top:8px">Skrýt menu</button><small style="margin-top:10px">Model karety: „Sea Turtle“, vinish.dev, CC BY 4.0, upraveno</small></div>`;
  document.body.append(p);
  if (p.dataset.tajne) p.querySelector('#pb').ariaLabel = 'Zavřít menu';
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'wheel', 'keydown'])
    p.addEventListener(e, (x) => x.stopPropagation());
  TUK.hotovo = () => {
    if (!p.hidden && !(p.dataset.tajne && p.dataset.z == '1')) return;
    try {
      navigator.vibrate && navigator.vibrate(18);
    } catch (e) {}
    setTimeout(() => {
      p.dataset.z = 0;
      p.hidden = false;
      ukaz();
    }, 150);
  };
  const $ = (i) => document.getElementById(i),
    R_ = [
      ['paprsky', 'Paprsky světla', 0, 2],
      ['odlesky', 'Odlesky od vln', 0, 2],
      ['ostrost', 'Rozostření v dálce', 0, 1.6],
      ['castice', 'Částice ve vodě', 0, 2],
      ['ryby', 'Počet ryb', 0.1, 1],
    ];
  $('pr').innerHTML = R_.map(
    ([k, n, a, b]) =>
      `<label>${n}<output id="o_${k}"></output><input type="range" id="r_${k}" min="${a}" max="${b}" step=".1"></label>`,
  ).join('');
  const ukaz = () => {
      for (const [k] of R_) {
        $('r_' + k).value = NAS[k];
        $('o_' + k).textContent = Math.round(NAS[k] * 100) + ' %';
      }
      $('p_zv').value = NAS.zvuk;
      $('o_zv').textContent = NAS.zvuk ? NAS.zvuk + ' %' : 'Ticho';
      $('p_hu').value = NAS.hudba;
      $('o_hu').textContent = NAS.hudba ? NAS.hudba + ' %' : 'Ticho';
      $('pf').value = NAS.fps;
      $('pm').value = NAS.mer;
      const t = TED();
      $('p_cas').value = t.getHours() + t.getMinutes() / 60;
      $('o_cas').textContent = t.getHours() + ':' + String(t.getMinutes()).padStart(2, '0');
      $('p_den').value = DNU;
      $('o_den').textContent = DNU + '. den';
    },
    uloz = () => {
      try {
        localStorage.setItem('utes-panel', JSON.stringify(NAS));
      } catch (e) {}
      ukaz();
    };
  const EK = [
    ['Korály', (e) => e.k],
    ['Řasy', ekoRas],
    ['Živiny', (e) => e.z],
    ['Plankton', (e) => e.p],
    ['Sytost ryb', (e) => e.s],
    ['Ryby na útesu', (e) => e.h],
    ['Sasanka', (e) => e.a],
    ['Zákal', (e) => e.kal],
    ['Hlína', (e) => e.hl],
    ['Zpustlost', (e) => e.zp],
  ];
  $('ek').innerHTML = EK.map(([n], i) => `<span>${n}</span><i><b id="e${i}"></b></i>`).join('');
  const ekUkaz = () => EK.forEach(([, f], i) => ($('e' + i).style.transform = `scaleX(${f(EKO).toFixed(3)})`));
  $('p_ry').onchange = (e) => (ekoRych = +e.target.value);
  const tyden = (pece, dn = 7) => {
    for (let i = 0; i < dn; i++) {
      if (pece) {
        ekoPece(0.6);
        for (let k = 0; k < 12; k++) ekoSnez();
      }
      ekoKrok(EKO, { sv: 0.8, bour: 0, klaun: DNU >= 6, rok: rocni() }, 1);
    }
    ekUkaz();
    ekoT = 0;
    noveSvetlo(1.5);
  };
  $('p_bez').onclick = () => tyden(0);
  $('p_pec').onclick = () => tyden(1);
  $('p_mes0').onclick = () => tyden(0, 30);
  $('p_mes1').onclick = () => tyden(1, 30);
  const vec = (t) => () => {
    UVOD = false;
    neporNova(t);
    p.dataset.z = 1;
  };
  $('p_hv').onclick = vec('hvezda');
  $('p_la').onclick = vec('lahev');
  $('p_si').onclick = vec('sit');
  $('p_hl').onclick = () => {
    EKO.kh = 0.75;
    EKO.hl = 0.85;
    EKO.oc = [];
    ekoT = 0;
    EKV = ekoVid();
    noveSvetlo(4);
    zadej(Ld, 3);
    p.dataset.z = 1;
  };
  $('p_zv').oninput = (e) => {
    NAS.zvuk = +e.target.value;
    zvukHlas(NAS.zvuk);
    uloz();
  };
  $('p_hu').oninput = (e) => {
    NAS.hudba = +e.target.value;
    hudbaHlas(NAS.hudba);
    uloz();
  };
  zvukUkaz = (v) => {
    NAS.zvuk = NAS.hudba = v;
    uloz();
  };
  if (NAS.zvuk) zvukHlas(NAS.zvuk);
  if (NAS.hudba) hudbaHlas(NAS.hudba);
  const pouzij = () => {
    FPS = +NAS.fps;
    MERPEV = +NAS.mer;
    MERIT = MERPEV || MERY[(merI = 0)];
  };
  NAS.scena = '';
  // čas, měsíc, počasí a stáří se mění jen tady na obrazovce, uložený útes zůstává, jak je
  const ROZ0 = ROZD,
    POC0 = { ...POC },
    DNU0 = DNU;
  let mp = 0;
  const svetlo = () => {
    clearTimeout(mp);
    mp = setTimeout(() => {
      SVIT = mesNoc();
      noveSvetlo(1.4);
      svT = 20;
    }, 140);
  };
  const cas = () => {
    const h = +$('p_cas').value,
      w = $('p_mes').value,
      d = new Date(Date.now() + ROZ0);
    d.setHours(h | 0, Math.round((h % 1) * 60), 0, 0);
    if (w !== '') {
      let b = null,
        bs = -9;
      for (let i = -15; i <= 15; i++) {
        const e = new Date(+d + i * 864e5),
          f = mesic(e).faze,
          s = w == '1' ? f : -f;
        if (s > bs) {
          bs = s;
          b = e;
        }
      }
      d.setTime(+b);
    }
    ROZD = +d - Date.now();
    $('o_cas').textContent = d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
    svetlo();
  };
  const vek = () => {
    DNU = +$('p_den').value;
    rust();
    KUL = KOUL();
    RYBY.length = HEJNA.length = 0;
    ZRNA.length = 0;
    UVOD = false;
    UKAZ = null;
    osazeni();
    if (!pohyb) zadej(Ld, 0.5);
  };
  $('p_cas').oninput = $('p_mes').onchange = cas;
  $('p_poc').onchange = (e) => {
    const v = e.target.value;
    POC =
      v === ''
        ? { ...POC0 }
        : { mraky: [0, 0.9, 1][v], dest: [0, 0, 6][v], vitr: [6, 14, 60][v], mam: true, pevne: true };
    svetlo();
  };
  $('p_den').oninput = () => ($('o_den').textContent = $('p_den').value + '. den');
  $('p_den').onchange = vek;
  const host = (k) => {
    HOST = null;
    hostKdo = k;
    hostKdy = T;
    p.dataset.z = 1;
  };
  $('p_zel').onclick = () => host('zelva');
  $('p_man').onclick = () => host('manta');
  $('p_cis').onclick = () => {
    if (DNU < 18) {
      $('p_den').value = 60;
      vek();
      ukaz();
    }
    if (!KLI) {
      kliT = 0;
      kam.cx = 0;
      kam.cy = mez(DOLE, NAHORE, STAN.p[1] + 2);
    }
    p.dataset.z = 1;
  };
  for (const [i, k] of [
    ['oku', 'okus'],
    ['prp', 'proplav'],
    ['drb', 'drbani'],
    ['kry', 'kryt'],
  ])
    $('p_' + i).onclick = () => {
      uskalyHned(k);
      p.dataset.z = 1;
    };
  $('p_mra').onclick = () => {
    mrakOd = T;
    p.dataset.z = 1;
  };
  for (const [k] of R_)
    $('r_' + k).oninput = (e) => {
      NAS[k] = +e.target.value;
      uloz();
    };
  $('r_ostrost').onchange = () => zadej(Ld, 0.4);
  $('pf').onchange = (e) => {
    NAS.fps = e.target.value;
    pouzij();
    uloz();
  };
  $('pm').onchange = (e) => {
    NAS.mer = e.target.value;
    pouzij();
    uloz();
  };
  $('pz').onclick = () => {
    Object.assign(NAS, NAS0);
    zvukHlas(0);
    hudbaHlas(0);
    NEPO = null;
    pouzij();
    ROZD = ROZ0;
    POC = { ...POC0 };
    $('p_mes').value = $('p_poc').value = '';
    EKO = EKO0();
    ekoRych = 1;
    $('p_ry').value = '1';
    ekoT = 0;
    uloz();
    if (DNU != DNU0) {
      $('p_den').value = DNU0;
      vek();
      ukaz();
    }
    svetlo();
  };
  $('p_skr').onclick = () => {
    p.dataset.z = 1;
    p.hidden = true;
  };
  $('pb').onclick = () => {
    p.dataset.z = p.dataset.z == '1' ? 0 : 1;
  };
  pocKresli = (f, m) => {
    if (p.hidden) return;
    ekUkaz();
    $('pbt').textContent = 'Menu · ' + Math.round(f) + ' FPS';
    $('pi').textContent =
      `${PL.duo || p.dataset.tajne ? Math.round(f) + ' FPS · ' : ''}Nejdelší snímek ${m.toFixed(0)} ms · obraz ${cv.width}×${cv.height}`;
  };
  ukaz();
  pouzij();
}
