// Volná kamera: připravuje obrazy v místech, kam kamera míří, a prolíná je.
{
  const uhel = () => {
      const a = cv.width / cv.height;
      return a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a);
    },
    vychozi = () => ({
      c: [-5.5 + kam.x * 2.5, 3 + kam.y, 0],
      a: Math.atan((1.5 + 14.5 * kam.x) / 79),
      e: Math.atan(2.5 / 79),
      d: 79,
    }),
    kopie = (p) => ({ ...p, c: [...p.c] }),
    mezi = (a, b, t) => ({
      c: a.c.map((v, i) => v + (b.c[i] - v) * t),
      a: a.a + (b.a - a.a) * t,
      e: a.e + (b.e - a.e) * t,
      d: a.d * Math.pow(b.d / a.d, t),
    }),
    hladce = (t) => t * t * (3 - 2 * t),
    oko = (p) => [
      p.c[0] + p.d * Math.sin(p.a) * Math.cos(p.e),
      p.c[1] + p.d * Math.sin(p.e),
      p.c[2] + p.d * Math.cos(p.a) * Math.cos(p.e),
    ],
    ruzne = (a, b) =>
      Math.abs(a.a - b.a) + Math.abs(a.e - b.e) > 0.0002 ||
      Math.abs(a.d - b.d) > 0.02 ||
      a.c.some((v, i) => Math.abs(v - b.c[i]) > 0.02);
  let POZ = vychozi(),
    cil = kopie(POZ),
    minP = kopie(POZ),
    akt = null,
    pred = null,
    dela = null,
    prol = 1,
    prolD = 0.12,
    nova = null,
    cas = performance.now();
  kamera = (p = POZ) => {
    const a = cv.width / cv.height,
      f = uhel();
    TGY = Math.tan(f / 2);
    TGX = TGY * a;
    OKO = oko(p);
    const v = pohled(OKO, p.c),
      m = persp(f, a, NEAR, FAR);
    for (const c of [0, 4, 8, 12]) {
      m[c] *= PRES[0];
      m[c + 1] *= PRES[1];
    }
    VP = mul(m, v);
    IVP = inv(VP);
    let d = p.d;
    const s = norm(p.c.map((v, i) => v - OKO[i]));
    for (let t = 10; t < p.d * 1.6; t += 2)
      if (odstup(...posun(OKO, s, t)) < 3) {
        d = Math.max(t, p.d * 0.6);
        break;
      }
    OSTRE = d;
  };
  videt = (y0, y1, z = 0, dz = 14, x0 = -1e9, x1 = 1e9) => {
    let mimo = [0, 0, 0, 0, 0];
    for (const x of [Math.max(-160, x0), Math.min(175, x1)])
      for (const y of [y0 - 2, y1 + 2])
        for (const k of [z - dz - 6, z + dz + 6]) {
          const w = VP[3] * x + VP[7] * y + VP[11] * k + VP[15],
            h = VP[0] * x + VP[4] * y + VP[8] * k + VP[12],
            v = VP[1] * x + VP[5] * y + VP[9] * k + VP[13];
          if (h < VYR[0] * w) mimo[0]++;
          if (h > VYR[1] * w) mimo[1]++;
          if (v < VYR[2] * w) mimo[2]++;
          if (v > VYR[3] * w) mimo[3]++;
          if (w < 0) mimo[4]++;
        }
    return mimo.every((n) => n < 8);
  };
  sPohledem = (p, f) => {
    const puvodni = [VP, IVP, OKO, PRES];
    if (!p.pohled) {
      PRES = PRESAH;
      kamera(p.poza);
      p.pohled = [VP, IVP, OKO];
    }
    PRES = PRESAH;
    [VP, IVP, OKO] = p.pohled;
    f();
    [VP, IVP, OKO, PRES] = puvodni;
  };
  zadej = (l, dur) => {
    nova = { l: { ...l, S: [...l.S] }, dur: Math.max(0.12, dur || 0.12), jz: EKV.jz };
  };
  const zacniObraz = (poza) => {
      const m = OBRAZY.find((o) => o !== akt && o !== pred);
      if (!m) return null;
      m.hot = false;
      const svetlo = nova;
      return {
        l: svetlo ? svetlo.l : SVL,
        jz: svetlo ? svetlo.jz : JIZVY,
        svetlo,
        m,
        poza: kopie(poza),
        pohled: null,
        K: DILY(2),
        k: 0,
      };
    },
    kus = (p) => {
      sPohledem(p, () => p.K[p.k](p));
      return ++p.k >= p.K.length;
    },
    hotovo = (p) => {
      pred = akt;
      akt = p.m;
      akt.poza = p.poza;
      prol = pred ? 0 : 1;
      prolD = p.svetlo ? p.svetlo.dur : 0.12;
      if (p.svetlo) {
        SVL = p.l;
        JIZVY = p.jz;
        if (nova === p.svetlo) nova = null;
      }
    };
  odZacatku = () => {
    akt = pred = dela = null;
    prol = 1;
    nova = null;
    for (const m of OBRAZY) m.hot = false;
    SVL = { ...Ld, S: [...Ld.S] };
    JIZVY = EKV.jz;
  };
  pripravuj = () => {
    if (!stinyKrok(SVL)) return true;
    if (!akt) {
      if (!dela) dela = zacniObraz(POZ);
      if (dela && kus(dela)) {
        hotovo(dela);
        dela = null;
        return false;
      }
      return true;
    }
    return false;
  };
  pracuj = () => {
    const n = performance.now(),
      dt = Math.min(0.1, (n - cas) / 1000);
    cas = n;
    prol = Math.min(1, prol + dt / prolD);
    if (PROL) return true;
    if (prol < 1) return true;
    if (!dela && !nova && !ruzne(akt?.poza || POZ, POZ)) return true;
    if (!dela) {
      const q = kopie(POZ);
      if (!nova) {
        const k = 0.18 / Math.max(dt, 0.008);
        q.a += mez(-0.12, 0.12, (POZ.a - minP.a) * k);
        q.e += mez(-0.08, 0.08, (POZ.e - minP.e) * k);
        q.d *= Math.pow(mez(0.985, 1.015, POZ.d / minP.d), k);
        q.c = q.c.map((v, i) => v + mez(-6, 6, (POZ.c[i] - minP.c[i]) * k));
      }
      dela = zacniObraz(q);
    }
    if (dela) {
      if (!dela.st) {
        dela.st = stinyKrok(dela.l);
        return true;
      }
      if (kus(dela)) {
        hotovo(dela);
        dela = null;
      }
    }
    return true;
  };
  vrstvy = () =>
    pred && prol < 1
      ? [{ a: pred, b: akt, q: hladce(prol), al: 1 }]
      : akt
        ? [{ a: akt, b: akt, q: 0, al: 1 }]
        : [];

  const overlay = document.createElement('div');
  overlay.id = 'volna-kamera';
  overlay.innerHTML = '<button type="button" aria-label="Vrátit pohled na výchozí místo">Výchozí pohled</button>';
  const styl = document.createElement('style');
  styl.textContent =
    '#volna-kamera{position:fixed;z-index:8;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));pointer-events:none}#volna-kamera button{pointer-events:auto;min-height:44px;padding:0 16px;border:1px solid rgba(238,248,250,.35);border-radius:24px;background:rgba(9,56,76,.82);color:#eef8fa;font:500 14px/1 system-ui,-apple-system,sans-serif;touch-action:manipulation}#volna-kamera button:focus-visible{outline:2px solid #ffd23f;outline-offset:3px}';
  document.head.append(styl);
  document.body.append(overlay);
  const vystred = () => {
    cil = vychozi();
  };
  overlay.querySelector('button').addEventListener('click', vystred);
  const prsty = new Map(),
    nadOverlay = (e) =>
      e.target instanceof Node && (overlay.contains(e.target) || Boolean(e.target.closest('#pn')));
  const gesto = (typ, e) => {
    if (nadOverlay(e)) return;
    if (typ == 'pointerdown') {
      prsty.set(e.pointerId, [e.clientX, e.clientY, e.clientX, e.clientY]);
      e.stopImmediatePropagation();
      return;
    }
    const p = prsty.get(e.pointerId);
    if (!p) return;
    if (typ != 'pointermove') {
      prsty.delete(e.pointerId);
      if (typ == 'pointerup' && Math.hypot(e.clientX - p[2], e.clientY - p[3]) < 12 && !prsty.size)
        tukni(p[2], p[3]) || krm(p[2], p[3]);
      e.stopImmediatePropagation();
      return;
    }
    const predchozi = [...prsty.values()];
    let stare = 0,
      nove = 0;
    if (prsty.size == 2) {
      const i = predchozi.indexOf(p), q = predchozi[1 - i];
      stare = Math.max(20, Math.hypot(p[0] - q[0], p[1] - q[1]));
      nove = Math.max(20, Math.hypot(e.clientX - q[0], e.clientY - q[1]));
    }
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    prsty.set(e.pointerId, [e.clientX, e.clientY, p[2], p[3]]);
    if (prsty.size == 2) {
      cil.d = mez(24, 520, cil.d * Math.max(0.7, Math.min(1.4, stare / nove)));
    } else if (prsty.size == 1) {
      cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a - (dx / Math.max(1, PL.w)) * 1.8);
      cil.c[1] = mez(-119, 40, cil.c[1] + (dy / Math.max(1, PL.h)) * 2 * TGY * cil.d);
    }
    e.stopImmediatePropagation();
    e.preventDefault();
  };
  for (const typ of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
    addEventListener(typ, (e) => gesto(typ, e), true);
  addEventListener('wheel', (e) => {
    if (nadOverlay(e)) return;
    cil.d = mez(24, 520, cil.d * Math.exp(e.deltaY * 0.002));
    e.stopImmediatePropagation();
    e.preventDefault();
  }, { capture: true, passive: false });
  addEventListener('keydown', (e) => {
    if (nadOverlay(e) || e.target.closest?.('#pn,input,textarea,select,[contenteditable="true"]')) return;
    const krok = e.shiftKey ? 0.1 : 0.035;
    if (e.key == 'ArrowLeft') cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a - krok);
    else if (e.key == 'ArrowRight') cil.a = mez(-Math.PI / 4, Math.PI / 4, cil.a + krok);
    else if (e.key == 'ArrowUp') cil.e = mez(-0.35, 0.45, cil.e + krok);
    else if (e.key == 'ArrowDown') cil.e = mez(-0.35, 0.45, cil.e - krok);
    else if (e.key == '+' || e.key == '=') cil.d = mez(24, 520, cil.d * 0.9);
    else if (e.key == '-') cil.d = mez(24, 520, cil.d * 1.1);
    else return;
    e.preventDefault();
  });
  const krok0 = krok;
  krok = (dt) => {
    minP = kopie(POZ);
    const d = Math.min(0.05, dt),
      k = 1 - Math.exp(-d * 12);
    let q = matchMedia('(prefers-reduced-motion: reduce)').matches ? kopie(cil) : mezi(POZ, cil, k);
    let blocked = false;
    for (let i = 0; i < 16 && odstup(...oko(q)) < 9; i++) {
      q.d *= 1.06;
      blocked = true;
    }
    if (blocked && q.d > cil.d) cil.d = q.d;
    if (!ruzne(q, cil)) q = kopie(cil);
    pohyb = ruzne(q, POZ);
    POZ = q;
    krok0(dt);
    pohyb = ruzne(POZ, cil) || Boolean(dela) || prol < 1;
  };
}
