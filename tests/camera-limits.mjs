// Testy mezi volné kamery (#52) bez prohlížeče: node tests/camera-limits.mjs
// Hlídá výchozí pózu shodnou s originální kamerou, oddálení na celý útes, návrat k zamířenému bodu
// a klidný strop nad hladinou. Načítá skutečné src/whole-reef.js a src/camera-limits.js.
import assert from 'assert';
import fs from 'fs';
import vm from 'vm';

const cti = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const ctx = {
  H: new URLSearchParams(''),
  OKO: [-4, 5.5, 79],
  TGY: 0.2553,
  lerp: (a, b, t) => a + (b - a) * t,
  Math,
};
vm.createContext(ctx);
vm.runInContext(
  cti('src/whole-reef.js') +
    '\n' +
    cti('src/camera-limits.js') +
    '\nthis.__api={volnaVychozi,volnaOko,volnaVzdalMax,volnaVzhled,volnaOmezVysku,volnaPriblizNa,ostrostCely,mlhaCely,pasVidet,celyVzdalenost,CELY_Y,VYCHOZI_Z};',
  ctx,
  { filename: 'whole-reef+camera-limits.js' },
);
const {
  volnaVychozi,
  volnaOko,
  volnaVzdalMax,
  volnaVzhled,
  volnaOmezVysku,
  volnaPriblizNa,
  ostrostCely,
  mlhaCely,
  pasVidet,
  celyVzdalenost,
  CELY_Y,
  VYCHOZI_Z,
} = ctx.__api;
const NAD_HY = 74;

const blizko = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const uhel = (a) => (a > 1.25 ? 0.5 : 2 * Math.atan((Math.tan(0.25) * 1.25) / a));

// 1. Výchozí póza přesně odpovídá původní kameře (oko i cíl) a výchozí ostření je 77
{
  for (const [kx, ky] of [
    [0, 0],
    [-1, -119],
    [1, 36],
    [0.5, -12],
    [-0.5, 12],
  ]) {
    const p = volnaVychozi(kx, ky),
      o = volnaOko(p),
      staraOko = [-4 + kx * 17, 5.5 + ky, 79],
      staryCil = [-5.5 + kx * 2.5, 3 + ky, 0];
    for (let i = 0; i < 3; i++) {
      assert(blizko(o[i], staraOko[i], 1e-6), `oko ${i} pro kx=${kx}, ky=${ky}: ${o[i]} != ${staraOko[i]}`);
      assert(blizko(p.c[i], staryCil[i], 1e-6), `cíl ${i} pro kx=${kx}, ky=${ky}`);
    }
    // směr pohledu je přesně stejný jako u původní kamery
    const dx = p.c[0] - o[0],
      dy = p.c[1] - o[1],
      dz = p.c[2] - o[2],
      l = Math.hypot(dx, dy, dz);
    const sdx = staryCil[0] - staraOko[0],
      sdy = staryCil[1] - staraOko[1],
      sdz = staryCil[2] - staraOko[2],
      sl = Math.hypot(sdx, sdy, sdz);
    assert(blizko(dx / l, sdx / sl, 1e-6) && blizko(dy / l, sdy / sl, 1e-6) && blizko(dz / l, sdz / sl, 1e-6));
  }
  ctx.OKO = [-4, 5.5, 79];
  vm.runInContext('VOLNA_VZ = 0', ctx);
  const os = ostrostCely();
  assert.strictEqual(os.uOs, 77, 'výchozí ostření musí být 77');
  assert.strictEqual(os.uBl, 1, 'výchozí hloubka ostrosti musí být plná');
  const sig = [0.62, 0.17, 0.105];
  assert.strictEqual(mlhaCely(sig), sig, 'výchozí mlha se nesmí změnit');
  assert.strictEqual(pasVidet(24), 24, 'výchozí dosah živočichů zůstává 24');
  assert.strictEqual(volnaVzhled(volnaVychozi(0, 0), volnaVychozi(0, 0).d).c[1], 3);
}

// 2. Oddálení pojme celou výšku útesu na vysokých i širokých displejích
{
  const displeje = [
    ['telefon 390x844', 390 / 844],
    ['Duo vnější 430x620', 430 / 620],
    ['Duo vnitřní 860x620', 860 / 620],
    ['široký 960x600', 960 / 600],
    ['velmi široký 1280x540', 1280 / 540],
  ];
  for (const [jm, a] of displeje) {
    const tgy = Math.tan(uhel(a) / 2),
      d0 = volnaVychozi(0, 0).d,
      maxD = volnaVzdalMax(tgy);
    assert.strictEqual(maxD, celyVzdalenost(tgy), `${jm}: maximum musí být vzdálenost celého útesu`);
    assert(maxD >= celyVzdalenost(tgy));
    const p = { c: [-5.5, 3, 0], a: Math.atan(1.5 / 79), e: Math.asin(2.5 / d0), d: maxD },
      v = volnaVzhled(p, d0),
      pol = tgy * maxD;
    assert(v.c[1] - pol <= -160, `${jm}: spodek útesu se nevejde (${(v.c[1] - pol).toFixed(1)})`);
    assert(v.c[1] + pol >= 66, `${jm}: vršek útesu se nevejde (${(v.c[1] + pol).toFixed(1)})`);
    assert(blizko(v.c[1], CELY_Y - 2.5, 1e-6), `${jm}: střed záběru musí být uprostřed útesu`);
    // ostrání, opar i dosah živočichů jdou přes funkce whole-reef.js
    ctx.OKO = volnaOko(v);
    ctx.TGY = tgy;
    vm.runInContext(`VOLNA_VZ = ${maxD}`, ctx);
    const os = ostrostCely();
    assert(blizko(os.uOs, maxD - 2) && os.uBl < 0.05, `${jm}: oddálený útes musí být ostrý (${os.uOs}, ${os.uBl})`);
    const sig = [0.62, 0.17, 0.105],
      ms = mlhaCely(sig);
    assert(ms[0] < sig[0] && ms[0] > 0, `${jm}: opar se musí úměrně zeslabit`);
    assert(pasVidet(24) >= tgy * maxD + 24 - 1e-6, `${jm}: dosah živočichů musí pokrýt celý záběr`);
  }
  vm.runInContext('VOLNA_VZ = 0', ctx);
}

// 3. Návrat k bodu, kam hráč mířil: oddálení ho nezmění, přiblížení vrátí přesně
{
  const d0 = volnaVychozi(0, 0).d,
    tgy = Math.tan(uhel(960 / 600) / 2),
    maxD = volnaVzdalMax(tgy),
    puvodni = { c: [12.5, -24, 4], a: -0.3, e: 0.05, d: d0 },
    ven = { ...puvodni, d: maxD, c: [...puvodni.c] },
    vVen = volnaVzhled(ven, d0),
    zpet = { ...puvodni, d: d0, c: [...puvodni.c] },
    vZpet = volnaVzhled(zpet, d0);
  assert(blizko(vVen.c[1], CELY_Y - 2.5, 1e-6), 'při plném oddálení je střed v prostředku útesu');
  assert(blizko(vVen.c[0], -5.5, 1e-6) && blizko(vVen.c[2], puvodni.c[2]), 'i vodorovně je střed v prostředku útesu');
  assert(blizko(vZpet.c[1], puvodni.c[1], 1e-9), 'po přiblížení se cíl vrátí na zamířené místo');
  assert(blizko(vZpet.c[0], puvodni.c[0]) && blizko(vZpet.c[2], puvodni.c[2]));
  assert(blizko(vZpet.d, d0));
  // i mezikrok před plným oddálením se po návratu do d0 vrátí beze ztráty
  const stred = volnaVzhled({ ...puvodni, d: d0 + 30 }, d0);
  assert(
    stred.c[1] < puvodni.c[1] && stred.c[1] > CELY_Y - 2.5 && blizko(stred.c[1], puvodni.c[1] + (CELY_Y - 2.5 - puvodni.c[1]) * 0.5),
    'střed se posouvá plynule',
  );
  // přiblížení na místo u kraje: k prostředku obrazu se blíží celou cestu, u výchozí dálky v něm je
  const rozsah = maxD - d0,
    w = [35, 25, 4],
    z = { d: maxD, c: [...puvodni.c], v: volnaVzhled(ven, d0, 84, rozsah).c, w };
  let minule = Infinity;
  for (let d = maxD; d >= d0; d -= 1) {
    const v = volnaVzhled({ ...puvodni, d, c: volnaPriblizNa(z, d, d0, rozsah) }, d0, 84, rozsah),
      od = Math.hypot(v.c[0] - w[0], v.c[1] - w[1]) / d;
    assert(od <= minule + 1e-9, `místo pod prsty se při dálce ${d.toFixed(0)} vzdaluje od středu`);
    minule = od;
  }
  const u = volnaPriblizNa(z, d0, d0, rozsah);
  assert(blizko(u[0], w[0], 1e-6) && blizko(u[1], w[1], 1e-6), 'u výchozí dálky je místo pod prsty uprostřed');
  assert.deepStrictEqual([...volnaPriblizNa(z, maxD, d0, rozsah)], z.c, 'sevření tam a zpátky nic nezmění');
}

// 4. Pohyb nahoru projde hladinou a zastaví se v klidném stropu NAD_HY + 10 bez skoku
{
  const d0 = volnaVychozi(0, 0).d,
    strop = NAD_HY + 10,
    p = { c: [-5.5, 3, 0], a: Math.atan(1.5 / 79), e: Math.asin(2.5 / d0), d: d0 };
  let minY = Infinity,
    maxY = -Infinity,
    presla = false,
    predchozi = null,
    maxSkok = 0;
  for (let y = 3; y <= 120; y += 0.25) {
    p.c[1] = y;
    const q = volnaOmezVysku(p),
      ey = volnaOko(q)[1];
    if (ey >= NAD_HY && predchozi !== null && predchozi < NAD_HY) presla = true;
    assert(ey <= strop + 1e-9, `výška oka ${ey} překročila strop ${strop}`);
    if (predchozi !== null) maxSkok = Math.max(maxSkok, Math.abs(ey - predchozi));
    predchozi = ey;
    maxY = Math.max(maxY, ey);
    minY = Math.min(minY, ey);
  }
  assert(presla, 'kamera musí při pohybu nahoru projít přes HY=74');
  assert(maxY <= strop && maxY > strop - 1, `strop se má zastavit na ${strop}, skončil na ${maxY.toFixed(2)}`);
  assert(maxSkok < 0.6, `žádný skok při průchodu hladinou (${maxSkok.toFixed(3)})`);
  // vysoký cíl i při velkém sklonu a oddálení nikdy nepustí oko nad strop
  for (const e of [-0.35, 0, 0.2, 0.45])
    for (const d of [24, 79, 252, 520]) {
      const q = volnaVzhled({ c: [0, 60, 0], a: 0, e, d }, d0);
      assert(volnaOko(q)[1] <= strop + 1e-9, `strop při e=${e}, d=${d}`);
    }
}

console.log('OK    testy mezi volné kamery prošly');
