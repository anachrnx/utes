// Přehledový list jednoho druhu, 4×3 políčka: úhly, pohyb a noc. npm run lab:sheet -- kanic [--out=soubor.png]
// Nepotřebuje sestavení, bere rovnou src/. Druhy: všechny ryby z útesu, zelva, manta a murena.
import { chromium, PREP } from '../tests/browser-pool.mjs';
import { spustDev } from './dev.mjs';
import { arch, vykresli } from './sheet.mjs';
const A = process.argv.slice(2),
  druh = A.find((a) => !a.startsWith('--')),
  soubor = (A.find((a) => a.startsWith('--out=')) || '').slice(6) || `tests/output/lab-${druh}.png`,
  SIRKA = 440,
  VYSKA = 320;
if (!druh) {
  console.error('npm run lab:sheet -- <druh>, třeba kanic, perutyn, zelva');
  process.exit(1);
}
const VELKE = { zelva: 1, manta: 1, murena: 1 }[druh],
  P = (yaw) => ({ popis: { 0: 'bok', 45: 'šikmo k nám', 90: 'zepředu', 180: 'druhý bok', '-90': 'zezadu', '-45': 'šikmo od nás' }[yaw], q: `&chovani=postoj&yaw=${yaw}&start=0,0,0`, s: 1 }),
  // rychlejší pohyb: ryba proplouvá středem, snímek se bere ve chvíli, kdy je uprostřed
  cesta = (popis, q, s) => ({ popis, q, s }),
  DEN = VELKE
    ? [0.3, 0.38, 0.46, 0.54, 0.62, 0.7, 0.78, 0.86].map((k) => ({ popis: `po ${(k * 20).toFixed(0)} s`, q: '&start=-8,0,0&cil=8,0,0', s: k * 20 }))
    : [P(0), P(45), P(90), P(180), cesta('plave', '&chovani=plave&start=-1.5,0,0&cil=4,0,0', 2), cesta('plave, o půl záběru dál', '&chovani=plave&start=-1.5,0,0&cil=4,0,0', 2.3), cesta('otáčí se', '&chovani=plave&start=0,0,0&yaw=180&cil=4,0,0', 0.8), cesta('útěk', '&chovani=utek&start=-1,0,0&cil=4,0,0', 0.4)],
  NOC = VELKE ? [0.38, 0.5, 0.62, 0.74].map((k) => ({ popis: `noc, po ${(k * 20).toFixed(0)} s`, q: '&start=-8,0,0&cil=8,0,0', s: k * 20 })) : [P(0), P(45), P(-90), cesta('plave', '&chovani=plave&start=-1.5,0,0&cil=4,0,0', 2)].map((c) => ({ ...c, popis: 'noc, ' + c.popis }));
const zac = Date.now(),
  dev = await spustDev(0),
  b = await chromium.launch({ args: PREP });
let kod = 0;
try {
  // den a noc jsou dvě stránky vedle sebe, každá projde svá políčka po řadě
  const radek = async (bunky, stav) => {
    const p = await b.newPage({ viewport: { width: SIRKA, height: VYSKA }, deviceScaleFactor: 2 });
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => console.error('CHYBA stránky: ' + e.message));
    const vychozi = druh == 'murena' ? '&skala=1' : '';
    await p.goto(`${dev.url}/#lab=${VELKE ? druh : 'ryba:' + druh}${vychozi}&stav=${stav}&semeno=1&pauza=1`);
    await p.waitForFunction(() => window.UTES_LAB);
    await p.addStyleTag({ content: 'body>:not(#c){display:none!important}' });
    const ven = [];
    for (const c of bunky) {
      const nic = await p.evaluate(
        ([adresa, s, druh]) => {
          const S = UTES_LAB.postav(adresa);
          if (S.neznam.length) return S.neznam.join(' ');
          UTES_LAB.skoc(s);
          const F = UTES_LAB.najdi(druh);
          UTES_LAB.lupa(druh, F && F.dl ? F.dl * 2 : druh == 'manta' ? 130 : 60, 0.8);
        },
        [`lab=${VELKE ? druh : 'ryba:' + druh}${vychozi}${c.q}&semeno=1`, c.s, druh],
      );
      if (nic) throw Error('laboratoř nezná: ' + nic);
      await vykresli(p);
      ven.push({ popis: c.popis, jpg: await p.screenshot({ type: 'jpeg', quality: 92 }) });
    }
    await p.close();
    return ven;
  };
  const pul = [DEN.slice(0, 4), DEN.slice(4)],
    radky = await Promise.all([radek(pul[0], 0), radek(pul[1], 0), radek(NOC, 4)]);
  const f = await arch(b, radky.flat(), { sloupcu: 4, sirka: SIRKA, vyska: VYSKA, nadpis: `${druh}: úhly, pohyb, noc`, soubor });
  console.log(`${f} (${((Date.now() - zac) / 1000).toFixed(1)} s)`);
} catch (e) {
  console.error(e.message);
  kod = 1;
} finally {
  await b.close();
  dev.zavri();
}
process.exit(kod);
