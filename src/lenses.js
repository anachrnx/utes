// ---------- čočky (režim Výzkum): překryvová vrstva nad obrazem bez zásahu do vykreslování ani shaderů.
// Krok 1 (#59): čočka „Kdo koho“ s čarami skutečných živých vztahů (LOV, KLI, HON, potreby(F)).
// Registr COCKY_REGISTR je připravený tak, aby šlo později doplnit čočky Zdraví a Řasy beze změny přepínače.
const COCKY_TEXTY = {
  cs: {
    skupina: 'Čočky',
    zadna: 'Bez čočky',
    vztahy: 'Kdo koho',
    zdravi: 'Zdraví',
    rasy: 'Řasy',
    popisZadna: 'Vypnout čočku',
    popisVztahy: 'Kdo koho — čáry živých vztahů',
    popisZdravi: 'Zdraví — barví útes podle zdraví korálů',
    popisRasy: 'Řasy — barví útes podle pokrytí řas',
    legenda: 'Vztahy na útesu',
    legendaZdravi: 'Zdraví korálů',
    legendaRasy: 'Pokrytí řas',
    slabe: 'Slabé',
    zdrave: 'Zdravé',
    maloRas: 'Málo řas',
    hodneRas: 'Přerostlé',
    lov: 'Loví',
    cisteni: 'Čistí',
    ukryt: 'Schovává se',
    spory: 'Hájí řasy',
    nic: 'Právě neprobíhá žádný vztah',
  },
  en: {
    skupina: 'Lenses',
    zadna: 'Off',
    vztahy: 'Who eats whom',
    zdravi: 'Health',
    rasy: 'Algae',
    popisZadna: 'Turn the lens off',
    popisVztahy: 'Who eats whom — lines of live relationships',
    popisZdravi: 'Health — colours the reef by coral health',
    popisRasy: 'Algae — colours the reef by algae cover',
    legenda: 'Reef relationships',
    legendaZdravi: 'Coral health',
    legendaRasy: 'Algae cover',
    slabe: 'Weak',
    zdrave: 'Healthy',
    maloRas: 'Little algae',
    hodneRas: 'Overgrown',
    lov: 'Hunts',
    cisteni: 'Cleans',
    ukryt: 'Hides from',
    spory: 'Guards algae',
    nic: 'No active relationships right now',
  },
};
const cockyJazyk = () => (typeof JAZYK == 'string' && COCKY_TEXTY[JAZYK] ? JAZYK : 'cs'),
  cockyT = (k) => COCKY_TEXTY[cockyJazyk()][k];

// =====================================================================
// BARVY A SÍLA ČOČEK — jediné místo pro ladění vzhledu barevných čoček.
// barvy: stupně rampy od 0 (nejslabší / nejméně řas) do 1 (zdravé / přerostlé).
// Zdraví používá barevně bezpečnou rampu viridis, řasy cividis (zástupné hodnoty).
// =====================================================================
const COCKY_VZHLED = {
  zdravi: {
    sila: 0.78,
    barvy: ['#440154', '#414487', '#2a788e', '#22a884', '#7ad151', '#fde725'],
  },
  rasy: {
    sila: 0.78,
    barvy: ['#00204d', '#31446b', '#666970', '#9a8f6d', '#cdb96c', '#ffea46'],
  },
};
const COCKY_MAX_KOR = 66; // KOR.length včetně hlavního skenu (data/coral-sites.json + 1)
const cocyBarvaRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
function cockyRampaGlsl(jmeno, barvy) {
  const b = barvy.map(cocyBarvaRgb),
    f = (x) => x.toFixed(4);
  let s = `vec3 ${jmeno}(float t){t=clamp(t,0.,1.)*${f(b.length - 1)};vec3 c=vec3(${b[0].map(f).join(',')});`;
  for (let i = 1; i < b.length; i++)
    s += `c=mix(c,vec3(${b[i].map(f).join(',')}),clamp(t-${f(i - 1)},0.,1.));`;
  return s + 'return c;}';
}

// ---------- hodnoty pro barevné čočky: zdraví každého korálu a pokrytí řas na místě útesu.
// Čisté funkce: čtou jen skutečný stav ekosystému e (EKO/EKV) a korál c, nic nemění ani nevymýšlejí.
function cockyZdraviKoralu(c, e = EKO) {
  if (!c || !e) return 0;
  const i = c.i,
    zaklad = c.jm == 'sasanka' ? e.a : e.k;
  if (!(zaklad > 0)) return 0;
  const sn = (e.sn && e.sn[i]) || 0,
    st = (e.st && e.st[i]) || 0,
    oc = (e.oc && e.oc[i]) || 0,
    hl = e.hl || 0,
    jz = e.jz || [];
  let jzSoucet = 0;
  for (let k = 0; k < jz.length; k++) if (jz[k][0] == i) jzSoucet += jz[k][9] || 0;
  const olam = Math.min(1, 0.4 * jzSoucet),
    bel = Math.min(1, ((e.bel || 0) * (1.42 + ((c.b || 0) - 0.5) * 0.28))),
    silt = Math.min(1, hl * (1 - Math.min(1, oc)));
  let h = zaklad;
  h *= 1 - 0.6 * olam;
  h *= 1 - 0.6 * Math.min(1, sn);
  h *= 1 - 0.5 * Math.min(1, st);
  h *= 1 - 0.4 * silt;
  h *= 1 - 0.45 * bel;
  return e01(h);
}
function cockyRasyMista(y, e = EKO, p = null) {
  if (!e || !e.r || !e.r.length) return 0;
  const n = e.r.length,
    x = e01((56 - y) / 19 - 0.5, 0, n - 1.001),
    i = Math.floor(x),
    fr = x - i;
  let r = e.r[i] * (1 - fr) + e.r[Math.min(n - 1, i + 1)] * fr;
  if (p && e.sp && e.sp.length) {
    let b = 0;
    for (let k = 0; k < e.sp.length; k++) {
      const s = e.sp[k];
      if (!s || !(s[3] > 0.5)) continue;
      const d = Math.hypot(s[0] - p[0], s[1] - p[1], s[2] - p[2]),
        q = e01((d - s[3]) / (s[3] * 0.45 - s[3])),
        v = q * q * (3 - 2 * q);
      if (v > b) b = v;
    }
    r *= 1 - 0.92 * b;
  }
  return e01(r);
}

// ---------- překryvná vrstva barevné čočky: jen barví hotový obraz podle hloubky a světové polohy, útes znovu nekreslí.
const cockyOverlayFs = `#version 300 es
precision highp float;
in vec2 q;
out vec4 o;
uniform sampler2D uHl;
uniform mat4 uIVP;
uniform vec4 uKor[${COCKY_MAX_KOR}],uKorH[${COCKY_MAX_KOR}],uRs[3],uPas[8];
uniform float uCocka,uSila;
${cockyRampaGlsl('cockyBarvaZdravi', COCKY_VZHLED.zdravi.barvy)}
${cockyRampaGlsl('cockyBarvaRasy', COCKY_VZHLED.rasy.barvy)}
float cockyRasy(vec3 p){
  float x=clamp((56.-p.y)/19.-.5,0.,10.99);
  int i=int(x);
  float r=mix(uRs[i>>2][i&3],uRs[(i+1)>>2][(i+1)&3],fract(x)),b=0.;
  for(int k=0;k<8;k++){
    vec4 s=uPas[k];
    if(s.w>.5)b=max(b,smoothstep(s.w,s.w*.45,distance(p,s.xyz)));
  }
  return clamp(r*(1.-.92*b),0.,1.);
}
void main(){
  float z=textureLod(uHl,q,0.).r;
  if(z>=.99999){o=vec4(0.);return;}
  vec4 h=uIVP*vec4(q*2.-1.,z*2.-1.,1.);
  vec3 p=h.xyz/h.w;
  vec3 c=vec3(0.);
  float a=0.;
  if(uCocka<1.5){
    float nej=1e9,zd=0.;
    for(int i=0;i<${COCKY_MAX_KOR};i++){
      vec4 k=uKor[i];
      if(k.w<=0.)continue;
      float d=distance(p,k.xyz)/k.w;
      if(d<nej){nej=d;zd=uKorH[i].x;}
    }
    a=1.-smoothstep(.90,1.15,nej);
    c=cockyBarvaZdravi(zd);
  }else{
    a=1.;
    c=cockyBarvaRasy(cockyRasy(p));
  }
  o=vec4(c,a*uSila);
}`;
const pCocka = prog(VQ, cockyOverlayFs, 'čočka');
PREDEM.push(pCocka);

const cockyKorPole = new Float32Array(COCKY_MAX_KOR * 4),
  cockyKorHodnotyPole = new Float32Array(COCKY_MAX_KOR * 4),
  cockyRasyPole = new Float32Array(12),
  cockyPasyPole = new Float32Array(32);
function cockyNaplnPole(id, e = EKO) {
  const kor = id == 'zdravi';
  if (kor) {
    cockyKorPole.fill(0);
    cockyKorHodnotyPole.fill(0);
    const n = Math.min(KOR.length, COCKY_MAX_KOR);
    for (let i = 0; i < n; i++) {
      const c = KOR[i],
        o = i * 4,
        v = c.v || 0,
        r = v > 0 ? Math.max(2.2, (c.r || 5) * v * 1.55) : 0,
        posunY = v > 0 ? (c.r || 5) * v * 0.35 : 0;
      if (r > 0) {
        cockyKorPole[o] = c.p[0] + (c.u ? c.u[0] * posunY : 0);
        cockyKorPole[o + 1] = c.p[1] + (c.u ? c.u[1] * posunY : posunY);
        cockyKorPole[o + 2] = c.p[2] + (c.u ? c.u[2] * posunY : 0);
        cockyKorPole[o + 3] = r;
        cockyKorHodnotyPole[o] = cockyZdraviKoralu(c, e);
      }
    }
  } else {
    for (let i = 0; i < 12; i++) cockyRasyPole[i] = e.r ? e.r[i] || 0 : 0;
    cockyPasyPole.fill(0);
    const sp = e.sp || [];
    for (let i = 0; i < 8 && i < sp.length; i++) {
      const s = sp[i];
      if (!s) continue;
      cockyPasyPole[i * 4] = s[0];
      cockyPasyPole[i * 4 + 1] = s[1];
      cockyPasyPole[i * 4 + 2] = s[2];
      cockyPasyPole[i * 4 + 3] = s[3];
    }
  }
}
// překryv se kreslí jen dokud je barevná čočka zapnutá; bez čočky se nic neděje
function cockyKresli() {
  const id = cockyAktivni;
  if (id != 'zdravi' && id != 'rasy') return false;
  if (!W || !Hh || !R || !R.pd) return false;
  cockyNaplnPole(id);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, W, Hh);
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  post(null, W, Hh, pCocka, {
    uHl: R.pd,
    uIVP: IVP,
    uKor: cockyKorPole,
    uKorH: cockyKorHodnotyPole,
    uRs: cockyRasyPole,
    uPas: cockyPasyPole,
    uCocka: id == 'zdravi' ? 1 : 2,
    uSila: COCKY_VZHLED[id].sila,
  });
  gl.disable(gl.BLEND);
  return true;
}
// předehřátí programu jako pNad: na WebGPU se roura zaznamená při načítání a nevzniká až za běhu
{
  const ukol = () => {};
  ukol.zaznam = () => {
    cockyNaplnPole('zdravi');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, Hh);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    post(null, W, Hh, pCocka, {
      uHl: R.pd,
      uIVP: IVP,
      uKor: cockyKorPole,
      uKorH: cockyKorHodnotyPole,
      uRs: cockyRasyPole,
      uPas: cockyPasyPole,
      uCocka: 1,
      uSila: COCKY_VZHLED.zdravi.sila,
    });
    gl.disable(gl.BLEND);
  };
  KUZE_POZDEJI.push(ukol);
}

// Vzory čar a koncových značek jsou rozlišitelné i bez barev (různá čárkování, tloušťky a tvary).
const COCKY_STYLY = {
  lov: { barva: '#ff8c42', tl: 3, vzor: '', znak: 'sipka' },
  cisteni: { barva: '#5fe3d0', tl: 2.5, vzor: '9 6', znak: 'kruh' },
  ukryt: { barva: '#ffd84d', tl: 2.2, vzor: '10 4 2 4', znak: 'pricka' },
  spory: { barva: '#d4bfff', tl: 2.4, vzor: '2.5 5.5', znak: 'troj' },
};
const COCKY_PORADI = ['lov', 'cisteni', 'ukryt', 'spory'];
const COCKY_MAX_CAR = 5, // nejvýš hrstka čar najednou
  COCKY_MAX_KAND = 24,
  COCKY_SVG_NS = 'http://www.w3.org/2000/svg';

// Předem připravená pole: během kreslení snímku se nic nového nealokuje.
const cockyNovaPolozka = () => ({ typ: '', pr: 0, od: null, kam: null, op: 1, aktivni: false, zdroj: '' });
const cockyKand = Array.from({ length: COCKY_MAX_KAND }, cockyNovaPolozka);
const cockyVyber = Array.from({ length: COCKY_MAX_CAR }, () => ({
  typ: '',
  ax: 0,
  ay: 0,
  bx: 0,
  by: 0,
  op: 1,
}));
const cockyHejno = [null, null, null, null, null, null];
const cockyPa = [0, 0],
  cockyPb = [0, 0];
const cockyStavPrazdno = { lov: false, cisteni: false, ukryt: false, spory: false };
const cockyAktivniTypy = { lov: false, cisteni: false, ukryt: false, spory: false };
const cockyZapis = (pol, typ, pr, od, kam, op, aktivni, zdroj) => {
  pol.typ = typ;
  pol.pr = pr;
  pol.od = od;
  pol.kam = kam;
  pol.op = op;
  pol.aktivni = aktivni;
  pol.zdroj = zdroj;
};

// Světová poloha tvora (ryba nebo muréna); null pokud právě neexistuje nebo je snědený.
function cockyPozice(ent) {
  if (!ent || ent.snedena) return null;
  if (ent.had) return ent.hl || ent.p || null;
  return ent.p || null;
}

// Skutečná viditelnost zvířete: nesmí být mimo útes, schované posuvníkem ani snědené.
function cockyViditelne(ent) {
  if (!ent || ent.snedena || ent.mimo || ent.odch) return false;
  if (ent.had) return typeof EKO == 'undefined' || !EKO.n || EKO.n.mur >= 0.3;
  return typeof schovany != 'function' || !schovany(ent);
}

// Projekce světového bodu do pixelů CSS na plátně (PL.w × PL.h).
function cockyPromitni(p, out) {
  if (!p || !VP) return false;
  const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
  if (w <= 1) return false;
  const nx = (VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w;
  const ny = (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w;
  out[0] = (nx * 0.5 + 0.5) * PL.w;
  out[1] = (0.5 - ny * 0.5) * PL.h;
  return true;
}

// Najde nejbližší skutečnou hrozbu pro vystrašenou rybu (potreby(F).duvod == 'dravec').
function cockyHrozbaPro(F) {
  const fp = cockyPozice(F);
  if (!fp) return null;
  if (LOV && LOV.D && LOV.faze != 'mimo' && LOV.faze != 'polyka' && cockyViditelne(LOV.D)) {
    const dp = cockyPozice(LOV.D);
    if (dp && vzdal(dp, fp) < 55) return LOV.D;
  }
  let nej = null,
    nd = 35;
  for (let i = 0; i < RYBY.length; i++) {
    const G = RYBY[i];
    if (!G.drav || G === F || !cockyViditelne(G)) continue;
    const d = vzdal(G.p, fp);
    if (d < nd) {
      nd = d;
      nej = G;
    }
  }
  if (MUR && !MUR.skryta && MUR !== F && cockyViditelne(MUR)) {
    const d = vzdal(MUR.hl, fp);
    if (d < nd) nej = MUR;
  }
  return nej;
}

const cockyMaPar = (cil, n, a, b) => {
  for (let i = 0; i < n; i++) {
    const x = cil[i];
    if ((x.od === a && x.kam === b) || (x.od === b && x.kam === a)) return true;
  }
  return false;
};

// Sestaví seznam skutečně existujících živých vztahů (bez DOM a bez alokací), seřazený podle důležitosti.
function cockyVztahySber(cil = cockyKand, max = COCKY_MAX_KAND) {
  let n = 0;
  const pridej = (typ, pr, od, kam, op, aktivni, zdroj) => {
    if (n >= max || !od || !kam || od === kam || cockyMaPar(cil, n, od, kam)) return;
    cockyZapis(cil[n++], typ, pr, od, kam, op, aktivni, zdroj);
  };

  // 1) LOV: právě probíhající lov dravce na konkrétní kořist
  if (LOV && LOV.D && LOV.K && LOV.faze != 'mimo' && !LOV.K.snedena && !LOV.K.mimo) {
    const okD = LOV.D.had ? cockyViditelne(LOV.D) && (!LOV.D.skryta || LOV.faze == 'zpet') : cockyViditelne(LOV.D);
    if (okD) {
      const aktivni = LOV.faze == 'vypad' || LOV.faze == 'stisk' || LOV.faze == 'polyka' || LOV.faze == 'zpet';
      pridej('lov', aktivni ? 105 : 100, LOV.D, LOV.K, aktivni ? 1 : 0.9, aktivni, 'LOV');
    }
  }

  // 2) KLI: pyskoun čistič a ryba na čisticí stanici (nebo na cestě k ní)
  if (KLI && KLI.F && typeof CIST == 'function') {
    const C = CIST();
    if (C && cockyViditelne(C) && cockyViditelne(KLI.F))
      pridej('cisteni', KLI.tam ? 95 : 85, C, KLI.F, KLI.tam ? 1 : 0.72, !!KLI.tam, 'KLI');
  }

  // 3) HON + potreby(F): hájení řas mezi sousedy (ryba zahání jinou)
  if (
    HON &&
    HON.A &&
    HON.G &&
    HON.A.hon == 'lovi' &&
    HON.G.hon == 'prcha' &&
    cockyViditelne(HON.A) &&
    cockyViditelne(HON.G)
  ) {
    pridej('spory', 72, HON.A, HON.G, 0.92, true, 'potreby');
  }

  // 4) potreby(F): jednotlivé ryby, které se schovávají nebo prchají před dravcem
  if (typeof potreby == 'function') {
    for (let i = 0; i < RYBY.length && n < max; i++) {
      const F = RYBY[i];
      if (F.drav || !cockyViditelne(F) || (LOV && LOV.K === F)) continue;
      const pf = potreby(F);
      if (!pf || pf.duvod != 'dravec' || (pf.stav != 'utek' && pf.stav != 'kryt')) continue;
      const H_ = cockyHrozbaPro(F);
      if (!H_) continue;
      pridej(
        'ukryt',
        (pf.stav == 'utek' ? 60 : 50) + (pf.potreby.strach || 0) * 5,
        F,
        H_,
        pf.stav == 'utek' ? 0.95 : 0.85,
        true,
        'potreby',
      );
    }

    // Z každého hejna nejvýš jeden nejvíc ohrožený zástupce, aby se obraz nezahltil čarami.
    for (let j = 0; j < HEJNA.length && n < max; j++) {
      const h = HEJNA[j];
      if (j < cockyHejno.length) cockyHejno[j] = null;
      let nejF = null,
        nejH = null,
        nejS = -1,
        nejStav = '';
      for (let i = 0; i < h.F.length; i++) {
        const F = h.F[i];
        if (F.mimo || F.pryc || F.snedena || (LOV && LOV.K === F)) continue;
        const pf = potreby(F);
        if (!pf || pf.duvod != 'dravec' || (pf.stav != 'utek' && pf.stav != 'kryt' && pf.stav != 'hejno')) continue;
        const H_ = cockyHrozbaPro(F);
        if (!H_) continue;
        const d = vzdal(cockyPozice(H_), F.p);
        const s = (pf.potreby.strach || 0) * 10 - d * 0.1;
        if (s > nejS) {
          nejS = s;
          nejF = F;
          nejH = H_;
          nejStav = pf.stav;
        }
      }
      if (nejF && nejH) {
        if (j < cockyHejno.length) cockyHejno[j] = nejF;
        pridej('ukryt', (nejStav == 'utek' ? 58 : 48) + Math.max(0, nejS) * 0.3, nejF, nejH, 0.88, true, 'potreby');
      }
    }
  }

  // Seřazení na místě podle důležitosti (bez vytváření nového pole).
  for (let i = 1; i < n; i++) {
    const tmp = cil[i];
    let k = i - 1;
    while (k >= 0 && cil[k].pr < tmp.pr) {
      cil[k + 1] = cil[k];
      k--;
    }
    cil[k + 1] = tmp;
  }
  return n;
}

// ---------- styly a vrstva překryvu (vytvoří se až při prvním zapnutí nebo připojení do #vyzkum-panel)
const COCKY_CSS = `
#cocky-vrstva{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:7;overflow:hidden}
.duo #cocky-vrstva{position:absolute;inset:0 auto auto 0;width:var(--w);height:var(--h)}
#cocky-ui{position:fixed;inset:0;pointer-events:none;z-index:8;color:#eef8fa;font:13px/18px ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none}
.duo #cocky-ui{position:absolute;inset:0 auto auto 0;width:var(--vw);height:var(--vh)}
#cocky-ui[hidden],#cocky-vrstva[hidden],#cocky-ui [hidden]{display:none!important}
.cocky-box{position:absolute;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));display:grid;gap:8px;max-width:min(240px,calc(100% - 24px));pointer-events:none}
.cocky-prep{display:inline-flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:18px;pointer-events:auto;background:rgba(7,34,48,.76);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(214,242,248,.18),0 6px 20px rgba(0,12,24,.28)}
.cocky-prep button{font:inherit;font-size:12.5px;line-height:1;font-weight:500;min-height:44px;min-width:44px;padding:0 12px;border:0;border-radius:16px;background:none;color:rgba(226,243,247,.84);cursor:pointer;touch-action:manipulation;transition:background-color .16s,color .16s}
.cocky-prep button[aria-checked=true]{background:#eef8fa;color:#07344a;font-weight:600}
.cocky-prep button:focus-visible{outline:2px solid #ffd23f;outline-offset:2px}
#cocky-legenda{display:grid;gap:5px;padding:10px 12px;border-radius:16px;pointer-events:none;background:rgba(7,34,48,.76);-webkit-backdrop-filter:blur(16px) saturate(1.3);backdrop-filter:blur(16px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(214,242,248,.18),0 6px 20px rgba(0,12,24,.28)}
#cocky-legenda .c-nad{font-size:11.5px;line-height:14px;font-weight:600;letter-spacing:.02em;color:rgba(226,243,247,.76);margin-bottom:1px}
#cocky-legenda ul{list-style:none;margin:0;padding:0;display:grid;gap:4px}
#cocky-legenda li{display:flex;align-items:center;gap:8px;font-size:12.5px;line-height:16px;opacity:.62;transition:opacity .18s}
#cocky-legenda li[data-je="1"]{opacity:1;font-weight:600}
#cocky-legenda svg{width:34px;height:14px;flex:none;overflow:visible}
#cocky-legenda .c-barevna{display:grid;gap:4px}
#cocky-legenda .c-pruh{height:12px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(214,242,248,.22)}
#cocky-legenda .c-konce{display:flex;justify-content:space-between;gap:10px;font-size:11.5px;line-height:15px;color:rgba(226,243,247,.82)}
#cocky-prazdno{font-size:11.5px;line-height:15px;color:rgba(226,243,247,.72);margin-top:2px}
.cocky-stit{font:600 11px/1 ui-rounded,"SF Pro Rounded",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-anchor:middle;dominant-baseline:central}
#vyzkum-panel .cocky-prep{display:flex;width:100%;box-sizing:border-box;justify-content:flex-start}
#vyzkum-panel .cocky-prep button{flex:1 1 auto;text-align:center}
@media(max-width:420px){#cocky-legenda{padding:8px 10px;gap:3px}#cocky-legenda li{font-size:12px}}
@media(prefers-reduced-motion:reduce){#cocky-ui *,#cocky-vrstva *{transition-duration:.01s!important;animation:none!important}}
@media(prefers-reduced-transparency:reduce){.cocky-prep,#cocky-legenda{background:#092a3b;-webkit-backdrop-filter:none;backdrop-filter:none;border:1px solid rgba(226,248,252,.4)}}
`;

let cockyCss = null,
  cockySvg = null,
  cockyUi = null,
  cockyBox = null,
  cockyLegenda = null,
  cockyLegNad = null,
  cockyLegUl = null,
  cockyBarevna = null,
  cockyBarevnaPruh = null,
  cockyBarevnaL = null,
  cockyBarevnaR = null,
  cockyPrazdno = null,
  cockyPrep = null,
  cockyHost = null,
  cockySloty = [],
  cockyLegRadky = {},
  cockyAktivni = '',
  cockyVPosl = 0,
  cockyHPosl = 0,
  cockyPrazdnoBylo = null;

function cockyElSvg(tag, atr = {}) {
  const el = document.createElementNS(COCKY_SVG_NS, tag);
  for (const k in atr) el.setAttribute(k, atr[k]);
  return el;
}

function cockyZajistiCss() {
  if (cockyCss) return;
  cockyCss = document.createElement('style');
  cockyCss.id = 'cocky-css';
  cockyCss.textContent = COCKY_CSS;
  document.head.append(cockyCss);
}

function cockyZajistiUi() {
  cockyZajistiCss();
  if (!cockyUi) {
    cockyUi = document.createElement('div');
    cockyUi.id = 'cocky-ui';
    cockyUi.hidden = true;
    cockyBox = document.createElement('div');
    cockyBox.className = 'cocky-box';
    cockyUi.append(cockyBox);
    document.body.append(cockyUi);
  }
  if (!cockySvg) {
    cockySvg = cockyElSvg('svg', { id: 'cocky-vrstva', 'aria-hidden': 'true' });
    cockySvg.setAttribute('hidden', '');
    cockySloty = [];
    for (let i = 0; i < COCKY_MAX_CAR; i++) {
      const g = cockyElSvg('g');
      g.setAttribute('display', 'none');
      const lem = cockyElSvg('path', { fill: 'none', stroke: 'rgba(3,18,28,.76)', 'stroke-linecap': 'round' });
      const cara = cockyElSvg('path', { fill: 'none', 'stroke-linecap': 'round' });
      const zdroj = cockyElSvg('circle', { r: '4', stroke: 'rgba(3,18,28,.85)', 'stroke-width': '1.8' });
      const znak = cockyElSvg('path', { 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      const stitG = cockyElSvg('g', { display: 'none' });
      const stitR = cockyElSvg('rect', { rx: '8', ry: '8', fill: 'rgba(3,18,28,.82)', stroke: 'rgba(226,243,247,.25)', 'stroke-width': '1' });
      const stitT = cockyElSvg('text', { class: 'cocky-stit', fill: '#eef8fa' });
      stitG.append(stitR, stitT);
      g.append(lem, cara, zdroj, znak, stitG);
      cockySvg.append(g);
      cockySloty.push({
        g,
        lem,
        cara,
        zdroj,
        znak,
        stitG,
        stitR,
        stitT,
        stitW: 56,
        typ: '',
        vid: false,
        ax: -1e5,
        ay: -1e5,
        bx: -1e5,
        by: -1e5,
        op: -1,
        stitVid: false,
      });
    }
    document.body.append(cockySvg);
  }
  if (!cockyLegenda) {
    cockyLegenda = document.createElement('div');
    cockyLegenda.id = 'cocky-legenda';
    cockyLegenda.setAttribute('role', 'region');
    cockyLegenda.setAttribute('aria-label', cockyT('legenda'));
    cockyLegenda.hidden = true;
    const nad = document.createElement('div');
    nad.className = 'c-nad';
    nad.textContent = cockyT('legenda');
    cockyLegNad = nad;
    const ul = document.createElement('ul');
    cockyLegUl = ul;
    cockyLegRadky = {};
    for (const k of COCKY_PORADI) {
      const s = COCKY_STYLY[k];
      const li = document.createElement('li');
      li.dataset.je = '0';
      const sw = cockyElSvg('svg', { viewBox: '0 0 34 14', 'aria-hidden': 'true' });
      const lLem = cockyElSvg('line', {
        x1: '2',
        y1: '7',
        x2: '24',
        y2: '7',
        stroke: 'rgba(3,18,28,.8)',
        'stroke-width': String(s.tl + 2),
        'stroke-linecap': 'round',
      });
      const lCara = cockyElSvg('line', {
        x1: '2',
        y1: '7',
        x2: '24',
        y2: '7',
        stroke: s.barva,
        'stroke-width': String(s.tl),
        'stroke-linecap': 'round',
      });
      if (s.vzor) lCara.setAttribute('stroke-dasharray', s.vzor);
      sw.append(lLem, lCara);
      if (s.znak == 'sipka')
        sw.append(
          cockyElSvg('path', {
            d: 'M21 2.5 L31 7 L21 11.5 Z',
            fill: s.barva,
            stroke: 'rgba(3,18,28,.85)',
            'stroke-width': '1.2',
            'stroke-linejoin': 'round',
          }),
        );
      else if (s.znak == 'kruh')
        sw.append(
          cockyElSvg('circle', {
            cx: '27',
            cy: '7',
            r: '4',
            fill: 'rgba(7,34,48,.85)',
            stroke: s.barva,
            'stroke-width': '2.2',
          }),
        );
      else if (s.znak == 'pricka')
        sw.append(
          cockyElSvg('path', {
            d: 'M28 2 L28 12 M24 3.5 L20 7 L24 10.5',
            fill: 'none',
            stroke: s.barva,
            'stroke-width': '2.2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
          }),
        );
      else
        sw.append(
          cockyElSvg('path', {
            d: 'M21 2.5 L31 7 L21 11.5 Z',
            fill: 'rgba(7,34,48,.85)',
            stroke: s.barva,
            'stroke-width': '2',
            'stroke-linejoin': 'round',
          }),
        );
      const sp = document.createElement('span');
      sp.textContent = cockyT(k);
      li.append(sw, sp);
      ul.append(li);
      cockyLegRadky[k] = li;
    }
    cockyBarevna = document.createElement('div');
    cockyBarevna.className = 'c-barevna';
    cockyBarevna.hidden = true;
    cockyBarevnaPruh = document.createElement('div');
    cockyBarevnaPruh.className = 'c-pruh';
    const konce = document.createElement('div');
    konce.className = 'c-konce';
    cockyBarevnaL = document.createElement('span');
    cockyBarevnaR = document.createElement('span');
    konce.append(cockyBarevnaL, cockyBarevnaR);
    cockyBarevna.append(cockyBarevnaPruh, konce);
    cockyPrazdno = document.createElement('div');
    cockyPrazdno.id = 'cocky-prazdno';
    cockyPrazdno.setAttribute('aria-live', 'polite');
    cockyPrazdno.textContent = cockyT('nic');
    cockyPrazdno.hidden = true;
    cockyLegenda.append(nad, ul, cockyBarevna, cockyPrazdno);
    cockyBox.append(cockyLegenda);
  }
}

function cockyZajistiPrepinac() {
  cockyZajistiUi();
  if (cockyPrep) return cockyPrep;
  cockyPrep = document.createElement('div');
  cockyPrep.className = 'cocky-prep';
  cockyPrep.setAttribute('role', 'radiogroup');
  cockyPrep.setAttribute('aria-label', cockyT('skupina'));
  for (const e of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel'])
    cockyPrep.addEventListener(e, (x) => x.stopPropagation());
  cockyPrep.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k == 'Escape') return;
    e.stopPropagation();
    const tlacitka = [...cockyPrep.querySelectorAll('button[data-cocka]')];
    if (!tlacitka.length) return;
    const i = tlacitka.indexOf(document.activeElement);
    let j = -1;
    if (k == 'ArrowRight' || k == 'ArrowDown') j = (i + 1) % tlacitka.length;
    else if (k == 'ArrowLeft' || k == 'ArrowUp') j = (i - 1 + tlacitka.length) % tlacitka.length;
    else if (k == 'Home') j = 0;
    else if (k == 'End') j = tlacitka.length - 1;
    if (j >= 0) {
      e.preventDefault();
      tlacitka[j].focus();
      cockyNastav(tlacitka[j].dataset.cocka);
    }
  });
  cockyPrestavPrepinac();
  return cockyPrep;
}

function cockyPrestavPrepinac() {
  if (!cockyPrep) return;
  cockyPrep.innerHTML = '';
  const aktivniId = cockyAktivni || 'zadna';
  for (const def of COCKY_REGISTR) {
    if (!def.dostupna) continue;
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.dataset.cocka = def.id;
    const je = def.id == aktivniId;
    b.setAttribute('aria-checked', je ? 'true' : 'false');
    b.tabIndex = je ? 0 : -1;
    b.textContent = cockyT(def.nazev);
    b.setAttribute('aria-label', cockyT(def.popis || def.nazev));
    b.onclick = () => cockyNastav(def.id);
    cockyPrep.append(b);
  }
}

function cockySyncPrepinac() {
  if (!cockyPrep) return;
  const aktivniId = cockyAktivni || 'zadna';
  const tlacitka = cockyPrep.querySelectorAll('button[data-cocka]');
  for (let i = 0; i < tlacitka.length; i++) {
    const b = tlacitka[i],
      je = b.dataset.cocka == aktivniId;
    b.setAttribute('aria-checked', je ? 'true' : 'false');
    b.tabIndex = je ? 0 : -1;
  }
}

const cockyNajdiPanel = () => {
  const el = document.getElementById('vyzkum-panel');
  return el && el.id == 'vyzkum-panel' ? el : null;
};

// Připojí přepínač do prvku #vyzkum-panel (vytváří ho úkol #56), nebo při testu #vztahy do #cocky-ui.
function cockyPripoj(el) {
  const cil = el || cockyNajdiPanel();
  let ok = false;
  if (cil && cil.append) {
    cockyHost = cil;
    const prep = cockyZajistiPrepinac();
    if (prep.parentNode !== cil) cil.append(prep);
    ok = true;
  } else {
    if (cockyHost && !cockyHost.isConnected) cockyHost = null;
    if (COCKY_HASH && cockyBox) {
      const prep = cockyZajistiPrepinac();
      if (prep.parentNode !== cockyBox) cockyBox.insertBefore(prep, cockyBox.firstChild);
      ok = true;
    }
  }
  if (cockyUi) cockyUi.hidden = !(cockyAktivni || (cockyPrep && cockyPrep.parentNode === cockyBox));
  return ok;
}

function cockyUkaLegendy(id) {
  if (!cockyLegenda) return;
  const barevna = id == 'zdravi' || id == 'rasy';
  cockyLegenda.hidden = false;
  if (cockyLegNad) cockyLegNad.textContent = cockyT(id == 'zdravi' ? 'legendaZdravi' : id == 'rasy' ? 'legendaRasy' : 'legenda');
  if (cockyLegUl) cockyLegUl.hidden = barevna;
  if (cockyBarevna) cockyBarevna.hidden = !barevna;
  if (cockyPrazdno) cockyPrazdno.hidden = barevna;
  if (barevna) {
    const v = COCKY_VZHLED[id];
    if (cockyBarevnaPruh) cockyBarevnaPruh.style.background = `linear-gradient(90deg, ${v.barvy.join(', ')})`;
    if (cockyBarevnaL) cockyBarevnaL.textContent = cockyT(id == 'zdravi' ? 'slabe' : 'maloRas');
    if (cockyBarevnaR) cockyBarevnaR.textContent = cockyT(id == 'zdravi' ? 'zdrave' : 'hodneRas');
  }
}

function cockyBarevnaZapni() {
  cockyZajistiUi();
  if (cockySvg) cockySvg.setAttribute('hidden', '');
  for (let i = 0; i < cockySloty.length; i++) {
    const s = cockySloty[i];
    if (s.vid) {
      s.g.setAttribute('display', 'none');
      s.vid = false;
    }
  }
  if (cockyUi) cockyUi.hidden = false;
  cockyUkaLegendy(cockyAktivni);
  cockyNaplnPole(cockyAktivni);
}

function cockyBarevnaVypni() {
  if (cockyLegenda) cockyLegenda.hidden = true;
  if (cockyPrazdno) cockyPrazdno.hidden = true;
  if (cockyUi) cockyUi.hidden = !(cockyPrep && cockyPrep.parentNode === cockyBox);
}

// ---------- kreslení slotů čar pro čočku „Kdo koho“
function cockyVztahyZapni() {
  cockyZajistiUi();
  cockySvg.removeAttribute('hidden');
  cockyUi.hidden = false;
  cockyUkaLegendy('vztahy');
  cockyPrazdnoBylo = null;
  cockyVPosl = cockyHPosl = 0;
  for (let i = 0; i < cockySloty.length; i++) cockySloty[i].op = -1;
  cockyVztahyKrok(0);
}

function cockyVztahyVypni() {
  if (cockySvg) cockySvg.setAttribute('hidden', '');
  if (cockyLegenda) cockyLegenda.hidden = true;
  if (cockyUi) cockyUi.hidden = !(cockyPrep && cockyPrep.parentNode === cockyBox);
  for (let i = 0; i < cockySloty.length; i++) {
    const s = cockySloty[i];
    if (s.vid) {
      s.g.setAttribute('display', 'none');
      s.vid = false;
    }
  }
}

function cockyNastavZnak(sl, typ, s, bx, by, ux, uy) {
  const nx = -uy,
    ny = ux;
  if (s.znak == 'sipka' || s.znak == 'troj') {
    const lx = bx - ux * 11,
      ly = by - uy * 11;
    sl.znak.setAttribute(
      'd',
      `M${(lx + nx * 5.2).toFixed(1)} ${(ly + ny * 5.2).toFixed(1)}L${bx.toFixed(1)} ${by.toFixed(1)}L${(lx - nx * 5.2).toFixed(1)} ${(ly - ny * 5.2).toFixed(1)}Z`,
    );
  } else if (s.znak == 'kruh') {
    const r = 4.6;
    sl.znak.setAttribute(
      'd',
      `M${(bx - r).toFixed(1)} ${by.toFixed(1)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0`,
    );
  } else {
    // příčka + šipka zpět směrem od hrozby („schovává se před“)
    const p1x = bx + nx * 6,
      p1y = by + ny * 6,
      p2x = bx - nx * 6,
      p2y = by - ny * 6,
      kx = bx - ux * 8.5,
      ky = by - uy * 8.5,
      cx = bx - ux * 4.5,
      cy = by - uy * 4.5;
    sl.znak.setAttribute(
      'd',
      `M${p1x.toFixed(1)} ${p1y.toFixed(1)}L${p2x.toFixed(1)} ${p2y.toFixed(1)}M${(kx + nx * 4.2).toFixed(1)} ${(ky + ny * 4.2).toFixed(1)}L${cx.toFixed(1)} ${cy.toFixed(1)}L${(kx - nx * 4.2).toFixed(1)} ${(ky - ny * 4.2).toFixed(1)}`,
    );
  }
}

function cockyVztahyKrok() {
  if (!cockySvg) return;
  if (PL.w != cockyVPosl || PL.h != cockyHPosl) {
    cockyVPosl = PL.w;
    cockyHPosl = PL.h;
    cockySvg.setAttribute('viewBox', `0 0 ${PL.w} ${PL.h}`);
  }
  const pocet = cockyVztahySber(cockyKand, COCKY_MAX_KAND);
  for (let k in cockyAktivniTypy) cockyAktivniTypy[k] = false;

  let m = 0;
  for (let i = 0; i < pocet && m < COCKY_MAX_CAR; i++) {
    const r = cockyKand[i];
    if (!cockyPromitni(cockyPozice(r.od), cockyPa) || !cockyPromitni(cockyPozice(r.kam), cockyPb)) continue;
    const ax = cockyPa[0],
      ay = cockyPa[1],
      bx = cockyPb[0],
      by = cockyPb[1];
    const okraj = 48;
    const aV = ax >= -okraj && ax <= PL.w + okraj && ay >= -okraj && ay <= PL.h + okraj;
    const bV = bx >= -okraj && bx <= PL.w + okraj && by >= -okraj && by <= PL.h + okraj;
    if (!aV && !bV) continue;
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 12) continue;
    const v = cockyVyber[m++];
    v.typ = r.typ;
    v.ax = ax;
    v.ay = ay;
    v.bx = bx;
    v.by = by;
    v.op = r.op;
    cockyAktivniTypy[r.typ] = true;
  }

  for (let i = 0; i < COCKY_MAX_CAR; i++) {
    const sl = cockySloty[i];
    if (i >= m) {
      if (sl.vid) {
        sl.g.setAttribute('display', 'none');
        sl.vid = false;
      }
      continue;
    }
    const v = cockyVyber[i],
      s = COCKY_STYLY[v.typ];
    if (!sl.vid) {
      sl.g.setAttribute('display', '');
      sl.vid = true;
    }
    if (sl.typ != v.typ) {
      sl.typ = v.typ;
      sl.lem.setAttribute('stroke-width', String(s.tl + 2.4));
      sl.cara.setAttribute('stroke', s.barva);
      sl.cara.setAttribute('stroke-width', String(s.tl));
      if (s.vzor) sl.cara.setAttribute('stroke-dasharray', s.vzor);
      else sl.cara.removeAttribute('stroke-dasharray');
      sl.zdroj.setAttribute('fill', s.barva);
      if (s.znak == 'sipka') {
        sl.znak.setAttribute('fill', s.barva);
        sl.znak.setAttribute('stroke', 'rgba(3,18,28,.88)');
        sl.znak.setAttribute('stroke-width', '1.4');
      } else if (s.znak == 'pricka') {
        sl.znak.setAttribute('fill', 'none');
        sl.znak.setAttribute('stroke', s.barva);
        sl.znak.setAttribute('stroke-width', '2.5');
      } else {
        sl.znak.setAttribute('fill', 'rgba(7,34,48,.86)');
        sl.znak.setAttribute('stroke', s.barva);
        sl.znak.setAttribute('stroke-width', '2.2');
      }
      const txt = cockyT(v.typ);
      sl.stitT.textContent = txt;
      const w = Math.max(46, Math.round(txt.length * 7 + 16));
      sl.stitW = w;
      sl.stitR.setAttribute('width', String(w));
      sl.stitR.setAttribute('height', '19');
      sl.stitR.setAttribute('x', String(-w / 2));
      sl.stitR.setAttribute('y', '-9.5');
    }
    if (Math.abs(sl.op - v.op) > 0.02) {
      sl.op = v.op;
      sl.g.setAttribute('opacity', String(v.op));
    }
    if (
      Math.abs(sl.ax - v.ax) > 0.4 ||
      Math.abs(sl.ay - v.ay) > 0.4 ||
      Math.abs(sl.bx - v.bx) > 0.4 ||
      Math.abs(sl.by - v.by) > 0.4
    ) {
      sl.ax = v.ax;
      sl.ay = v.ay;
      sl.bx = v.bx;
      sl.by = v.by;
      const dx = v.bx - v.ax,
        dy = v.by - v.ay,
        len = Math.hypot(dx, dy) || 1;
      let nx = -dy / len,
        ny = dx / len;
      if (ny > 0) {
        nx = -nx;
        ny = -ny;
      }
      const ohyb = Math.min(30, len * 0.14);
      const cx = (v.ax + v.bx) * 0.5 + nx * ohyb,
        cy = (v.ay + v.by) * 0.5 + ny * ohyb;
      const padA = Math.min(10, len * 0.16),
        padB = Math.min(12, len * 0.18);
      const saX = cx - v.ax,
        saY = cy - v.ay,
        saL = Math.hypot(saX, saY) || 1;
      const sbX = v.bx - cx,
        sbY = v.by - cy,
        sbL = Math.hypot(sbX, sbY) || 1;
      const x1 = v.ax + (saX / saL) * padA,
        y1 = v.ay + (saY / saL) * padA,
        x2 = v.bx - (sbX / sbL) * padB,
        y2 = v.by - (sbY / sbL) * padB;
      const d = `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      sl.lem.setAttribute('d', d);
      sl.cara.setAttribute('d', d);
      sl.zdroj.setAttribute('cx', x1.toFixed(1));
      sl.zdroj.setAttribute('cy', y1.toFixed(1));
      cockyNastavZnak(sl, v.typ, s, x2, y2, sbX / sbL, sbY / sbL);
      const mx = 0.25 * x1 + 0.5 * cx + 0.25 * x2,
        my = 0.25 * y1 + 0.5 * cy + 0.25 * y2 - 11;
      const vw = PL.vw || PL.w,
        vh = PL.vh || PL.h,
        hw = sl.stitW * 0.5 + 8;
      const ukazStit = len >= 104 && mx >= -40 && mx <= vw + 40 && my >= -20 && my <= vh + 20;
      if (ukazStit) {
        if (!sl.stitVid) {
          sl.stitG.setAttribute('display', '');
          sl.stitVid = true;
        }
        const cmx = Math.max(hw, Math.min(vw - hw, mx)),
          cmy = Math.max(18, Math.min(vh - 18, my));
        sl.stitG.setAttribute('transform', `translate(${cmx.toFixed(1)} ${cmy.toFixed(1)})`);
      } else if (sl.stitVid) {
        sl.stitG.setAttribute('display', 'none');
        sl.stitVid = false;
      }
    }
  }

  for (let i = 0; i < COCKY_PORADI.length; i++) {
    const k = COCKY_PORADI[i],
      je = cockyAktivniTypy[k];
    if (cockyStavPrazdno[k] !== je) {
      cockyStavPrazdno[k] = je;
      cockyLegRadky[k].dataset.je = je ? '1' : '0';
    }
  }
  const prazdno = m === 0;
  if (cockyPrazdnoBylo !== prazdno) {
    cockyPrazdnoBylo = prazdno;
    cockyPrazdno.hidden = !prazdno;
  }
}

// ---------- registr čoček
const COCKY_REGISTR = [
  { id: 'zadna', nazev: 'zadna', popis: 'popisZadna', dostupna: true },
  {
    id: 'vztahy',
    nazev: 'vztahy',
    popis: 'popisVztahy',
    dostupna: true,
    zapni: cockyVztahyZapni,
    vypni: cockyVztahyVypni,
    krok: cockyVztahyKrok,
  },
  {
    id: 'zdravi',
    nazev: 'zdravi',
    popis: 'popisZdravi',
    dostupna: true,
    zapni: cockyBarevnaZapni,
    vypni: cockyBarevnaVypni,
  },
  {
    id: 'rasy',
    nazev: 'rasy',
    popis: 'popisRasy',
    dostupna: true,
    zapni: cockyBarevnaZapni,
    vypni: cockyBarevnaVypni,
  },
];

const cockyNajdi = (id) => {
  for (let i = 0; i < COCKY_REGISTR.length; i++) if (COCKY_REGISTR[i].id == id) return COCKY_REGISTR[i];
  return null;
};

// Veřejný vstup pro budoucí čočky (např. Zdraví, Řasy) a jejich napojení na panel.
function cockyRegistruj(def) {
  const stara = cockyNajdi(def.id);
  if (stara) Object.assign(stara, def);
  else COCKY_REGISTR.push(def);
  cockyPrestavPrepinac();
}

function cockyNastav(id) {
  const c = !id || id == 'zadna' ? null : cockyNajdi(id);
  if (c && !c.dostupna) return false;
  const novy = c ? c.id : '';
  if (novy == cockyAktivni) return true;
  if (cockyAktivni) {
    const pred = cockyNajdi(cockyAktivni);
    if (pred && pred.vypni) pred.vypni();
  }
  cockyAktivni = novy;
  if (c && c.zapni) c.zapni();
  cockySyncPrepinac();
  return true;
}

const cockyStav = () => cockyAktivni || 'zadna';

function cockyKrok(dt) {
  if (!cockyAktivni) return;
  const c = cockyNajdi(cockyAktivni);
  if (c && c.krok) c.krok(dt);
}

// ---------- zapnutí na #vztahy / #zdravi / #rasy nebo připojení do #vyzkum-panel
const COCKY_HASH_ID = ['vztahy', 'zdravi', 'rasy'].find((k) => H.has(k)) || '',
  COCKY_HASH = !!COCKY_HASH_ID;
if (cockyPripoj() && COCKY_HASH) cockyNastav(COCKY_HASH_ID);
else if (COCKY_HASH) {
  cockyNastav(COCKY_HASH_ID);
  cockyPripoj();
}
if (typeof MutationObserver == 'function' && document.body) {
  new MutationObserver(() => {
    const el = cockyNajdiPanel();
    if (el && el !== cockyHost) cockyPripoj(el);
    else if (!el && cockyHost) cockyPripoj(null);
  }).observe(document.body, { childList: true, subtree: true });
}
if (typeof addEventListener == 'function')
  addEventListener('utes-rezim', (e) => {
    if (e && e.detail && e.detail.rezim != 'vyzkum' && cockyAktivni) cockyNastav('zadna');
  });
