// Ověří logiku režimu Výzkum v Node bez prohlížeče: node tests/research.mjs
// Kontroluje preset #vyzkum, pamatování režimu a staré uložení, skrytý režim Film,
// adaptér historie (bez #55 i s #55), vysvětlení pro všechny ukazatele (cs/en),
// výběr nejvýše tří značek zvířat a zákryt za korálem.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PRESETS } from '../scripts/presets.mjs';
import { spustUtes } from './live-reef.mjs';

const TADY = path.dirname(fileURLToPath(import.meta.url));
let chyb = 0;
const over = (jm, ok, co) => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};

// 1. Preset #vyzkum a README
{
  const p = PRESETS.adresy.vyzkum || '';
  over('preset #vyzkum zapíná panel a režim výzkum', p.includes('panel=1') && p.includes('rezim=vyzkum'), p);
  const readme = fs.readFileSync(path.join(TADY, '../README.md'), 'utf8');
  over('README zmiňuje #vyzkum', readme.includes('#vyzkum'));
}

// 2. Výchozí režim Útes nic nespouští a staré uložení se načte beze změny
{
  const o = await spustUtes(
    'stav=0&dni=60',
    `window.VEN = { rezim: vyzkumRezim(), dom: !!vyzDom };`,
  );
  over('bez panelu a #vyzkum je režim Útes a DOM se nevytvoří', o.rezim === 'utes' && !o.dom, JSON.stringify(o));
}

// 3. Staré localStorage (utes-panel bez klíče rezim) a pamatování režimu mezi návštěvami
{
  const uloziste = { 'utes-panel': JSON.stringify({ paprsky: 1.2, zvuk: 40 }) };
  const ls = {
    getItem: (k) => (k in uloziste ? uloziste[k] : null),
    setItem: (k, v) => (uloziste[k] = String(v)),
    removeItem: (k) => delete uloziste[k],
  };
  const a = await spustUtes(
    'panel=1&dni=60',
    `const stary = vyzkumRezim();
     const paprsky = NAS.paprsky;
     vyzkumNastavRezim('vyzkum', true);
     window.VEN = { stary, paprsky, novy: vyzkumRezim() };`,
    { okno: { localStorage: ls } },
  );
  over('staré uložení utes-panel se načte v režimu Útes', a.stary === 'utes' && a.paprsky === 1.2, JSON.stringify(a));
  over('přepnutí na Výzkum uloží režim do utes-panel', JSON.parse(uloziste['utes-panel']).rezim === 'vyzkum');

  // Nová návštěva stejné stránky: režim Výzkum zůstane zapamatovaný
  const b = await spustUtes(
    'panel=1&dni=60',
    `window.VEN = { rezim: vyzkumRezim(), filmPred: vyzOsetriRezim('film') };`,
    { okno: { localStorage: ls } },
  );
  over('režim Výzkum se pamatuje mezi návštěvami', b.rezim === 'vyzkum', JSON.stringify(b));
  over('režim Film je nepřístupný, dokud film neexistuje', b.filmPred === 'utes', b.filmPred);

  // Poškozený / předčasný uložený režim film spadne bezpečně na Útes
  uloziste['utes-panel'] = JSON.stringify({ rezim: 'film' });
  const c = await spustUtes(
    'panel=1&dni=60',
    `const pred = vyzkumRezim(); vyzkumFilmZapni(); const po = vyzOsetriRezim('film'); window.VEN = { pred, po };`,
    { okno: { localStorage: ls } },
  );
  over('uložený neexistující Film spadne na Útes a po zapnutí funguje', c.pred === 'utes' && c.po === 'film', JSON.stringify(c));
}

// 4. Vysvětlení a trendy pro všech 10 ukazatelů, texty cs/en, reakce na stav útesu
{
  const o = await spustUtes(
    'panel=1&rezim=vyzkum&dni=60',
    `const klice = VYZ_UKAZATELE.map((u) => u.k);
     const vysledky = Object.fromEntries(klice.map((k) => [k, vyzkumVysvetleni(k)]));
     // Simulace zpustlého útesu se silnými řasami a bouřkou
     EKO.r = Array(12).fill(0.85);
     EKO.zp = 0.7;
     EKO.k = 0.85;
     BOUR = 0.9;
     EKO.kal = 0.1;
     const kZle = vyzkumVysvetleni('k');
     const kalBoure = vyzkumVysvetleni('kal');
     // Kontrola cs a en klíčů
     const csKlice = Object.keys(VYZ_TEXTY.cs.ukazatele).sort().join(',');
     const enKlice = Object.keys(VYZ_TEXTY.en.ukazatele).sort().join(',');
     const csPot = Object.keys(VYZ_TEXTY.cs.potreby).sort().join(',');
     const enPot = Object.keys(VYZ_TEXTY.en.potreby).sort().join(',');
     window.VEN = { klice, vysledky, kZle, kalBoure, shodaJazyku: csKlice === enKlice && csPot === enPot };`,
  );
  const vseOk = o.klice.every((k) => {
    const v = o.vysledky[k];
    return (
      v &&
      isFinite(v.hodnota) &&
      ['nahoru', 'dolu', 'stal'].includes(v.trend) &&
      v.shrnuti.length > 5 &&
      Array.isArray(v.duvody) &&
      v.duvody.length >= 1
    );
  });
  over('každý z 10 ukazatelů má výpočet trendu a vysvětlení', vseOk, `${o.klice.length} ukazatelů`);
  over(
    'vysvětlení korálů reaguje na řasy a zpustlost klesajícím trendem',
    o.kZle.trend === 'dolu' && o.kZle.duvody.some(([, t]) => t.toLowerCase().includes('řas')),
    `${o.kZle.trend}: ${o.kZle.duvody.map((d) => d[1]).join(' | ')}`,
  );
  over(
    'vysvětlení zákalu reaguje na bouřku stoupajícím trendem',
    o.kalBoure.trend === 'nahoru' && o.kalBoure.duvody.some(([, t]) => t.toLowerCase().includes('vítr')),
    `${o.kalBoure.trend}: ${o.kalBoure.duvody.map((d) => d[1]).join(' | ')}`,
  );
  over('texty cs a en mají shodné sady klíčů', o.shodaJazyku);
}

// 5. Adaptér historie bez #55 (živá záloha) i s #55 (ekoHistorie)
{
  const o = await spustUtes(
    'panel=1&rezim=vyzkum&dni=60',
    `T = 0; vyzkumZaznam(0, true);
     T = 2; EKO.k = 0.72; vyzkumZaznam(2, false);
     T = 4; EKO.k = 0.65; vyzkumZaznam(4, false);
     const bez55 = vyzkumHistorie('k', 20);
     // Připojení simulované historie z #55 (17 sloupců)
     const puvodniHistorie = ekoHistorie;
     ekoHistorie = () => ({
       vzorky: [
         [10, 0.4, 0.35, 0.88, 0.9, 0.95, 0, 0, 0.3, 1, 1, 1, 1, 1, 1, 1, 1],
         [11, 0.45, 0.42, 0.81, 0.88, 0.9, 0.1, 0.05, 0.42, 1, 1, 1, 1, 1, 1, 1, 1],
         [12, 0.5, 0.5, 0.74, 0.85, 0.85, 0.2, 0.1, 0.55, 1, 1, 1, 1, 1, 1, 1, 1],
       ],
       udalosti: [[11.5, 'bourka', '', '', null, 0.7]],
     });
     const s55 = vyzkumHistorie('k', 20);
     const s55Rasy = vyzkumHistorie('r', 20);
     const s55Sytost = vyzkumHistorie('s', 20); // s není v 17-sloupcovém záznamu #55 -> bezpečný fallback
     ekoHistorie = puvodniHistorie;
     window.VEN = { bez55, s55, s55Rasy, s55Sytost };`,
  );
  over(
    'adaptér historie funguje bez #55 (živý kruhový záznam)',
    o.bez55.zdroj === 'zive' && o.bez55.body.length >= 3 && Math.abs(o.bez55.body.at(-1)[1] - 0.65) < 1e-4,
    `${o.bez55.body.length} vzorků`,
  );
  over(
    'adaptér historie přečte ekoHistorie (#55) i události',
    o.s55.zdroj === 'historie' &&
      o.s55.body.length === 3 &&
      o.s55.body[2][1] === 0.74 &&
      o.s55.udalosti.length === 1 &&
      o.s55Rasy.body[2][1] === 0.55 &&
      o.s55Sytost.zdroj === 'zive',
    `k=${o.s55.body.map((b) => b[1]).join('→')}, ud=${o.s55.udalosti.length}`,
  );
}

// 6. Značky na zvířatech: nejvýše 3, priorita podle naléhavosti/blízkosti, nejvýš 1 z hejna a zákryt za korálem
{
  const o = await spustUtes(
    'panel=1&rezim=vyzkum&dni=60',
    `{ kamera();
     // Umístíme 5 ryb přímo před kameru na různá místa v obraze
     const ryby5 = RYBY.filter((F) => !F.mimo && !F.odch).slice(0, 5);
     const poz = [[-16, 4, 10], [-6, 8, 12], [6, 3, 14], [14, 10, 10], [-2, -6, 8]];
     ryby5.forEach((F, i) => {
       F.p = [...poz[i]];
       F.po.hlad = 0.4 + i * 0.05;
       F.po.strach = 0;
       F.po.unava = 0;
       F.po.paraziti = 0;
       F.po.chce = 'hlad';
     });
     // Pátou rybu silně vystrašíme — musí být vybraná i přesto, že je jich 5
     ryby5[4].po.strach = 0.95;
     ryby5[4].po.chce = 'strach';
     vyzkumVyberZvirata();
     const aktivni = vyzSloty.filter((s) => s.F);
     const maVystrasenou = aktivni.some((s) => s.F === ryby5[4] && s.pot === 'strach');

     // Zákryt za korálem: vložíme kouli korálu přesně mezi bod [0, 5, 0] a kameru OKO
     const bod = [0, 5, 0];
     const bezKoralu = vyzZakryto(...bod);
     KUL.push([OKO[0] * 0.4, 5 + (OKO[1] - 5) * 0.4, OKO[2] * 0.4, 6]);
     const zaKoralem = vyzZakryto(...bod);
     KUL.pop();
     window.VEN = { pocet: aktivni.length, maVystrasenou, bezKoralu, zaKoralem }; }`,
  );
  over('značky se zobrazí nejvýše u tří zvířat', o.pocet > 0 && o.pocet <= 3, `vybráno ${o.pocet}`);
  over('naléhavě vystrašená ryba dostane přednost', o.maVystrasenou);
  over('zákryt za korálem správně pozná volný výhled vs. korál před zvířetem', !o.bezKoralu && o.zaKoralem, `${o.bezKoralu} → ${o.zaKoralem}`);
}

// 7. Vybraný den časové osy: grafy i karty čtou jeho historii a UI řekne, který den se ukazuje
{
  const o = await spustUtes(
    'panel=1&rezim=vyzkum&dni=60',
    `{
      const h60 = vyzkumHistorie('k', 60);
      utesNaDen(30, { bezPrekresleni: true });
      const h = vyzkumHistorie('k', 60);
      const hS = vyzkumHistorie('s', 60);
      const hHl = vyzkumHistorie('hl', 60);
      const v = vyzkumVysvetleni('k');
      const denPopis = vyzkumDenPopis();
      const denPopisEn = VYZ_TEXTY.en.denProhlizeni(30);
      const osaText = VYZ_TEXTY.cs.historieDen(30, 0, 30);
      window.VEN = {
        h60, h, hS, hHl, v, denPopis, denPopisEn, osaText,
        ekoK: EKO.k, osaDen: OSA.den, prohlizi: OSA.prohlizi,
        denCs: VYZ_TEXTY.cs.denProhlizeni(30),
        denEn: VYZ_TEXTY.en.denProhlizeni(30),
      };
    }`,
  );
  const b = o.h.body;
  over(
    'vybraný den časové osy má vlastní historii od začátku do svého dne, ne živý záznam',
    o.h.zdroj === 'den' &&
      o.h.den === 30 &&
      b.length >= 20 &&
      b[0][0] === 0 &&
      b[b.length - 1][0] === 30 &&
      Math.abs(b[b.length - 1][1] - o.ekoK) < 1e-6,
    `zdroj ${o.h.zdroj}, ${b.length} vzorků, poslední ${b.at(-1)[0]} / ${b.at(-1)[1].toFixed(4)}, EKO ${o.ekoK.toFixed(4)}`,
  );
  over(
    'i sytost a hlína mají historii pro vybraný den časové osy',
    o.hS.zdroj === 'den' && o.hS.body.length >= 20 && o.hHl.zdroj === 'den' && o.hHl.body.length >= 20,
    `${o.hS.zdroj}/${o.hS.body.length}, ${o.hHl.zdroj}/${o.hHl.body.length}`,
  );
  over(
    'karta hodnoty i trend ukazují vybraný den',
    Math.abs(o.v.hodnota - o.ekoK) < 1e-6 && o.v.trend === 'stal' && o.v.cil < 1,
    `hodnota ${o.v.hodnota.toFixed(4)}, trend ${o.v.trend}, cíl ${o.v.cil.toFixed(4)}`,
  );
  over(
    'UI jasně říká, který den je zobrazený (česky i anglicky)',
    o.denPopis.includes('30') &&
      o.denPopisEn.includes('30') &&
      o.denPopis.includes('den') &&
      o.denPopisEn.toLowerCase().includes('day') &&
      o.denCs.includes('30') &&
      o.denEn.includes('30') &&
      o.osaText.includes('30'),
    `${o.denPopis} | ${o.denPopisEn}`,
  );
}

// 8. Vysvětlení, cíl a trend respektují aktivní zásah (stejný model jako simulace)
{
  const o = await spustUtes(
    'panel=1&rezim=vyzkum&dni=60',
    `{
      const pred = vyzkumVysvetleni('k');
      zasahSpust('otepleni', 1);
      for (let i = 0; i < 7; i++) ekoKrok(EKO, ekoVstup(), 1);
      const v = vyzkumVysvetleni('k');
      const vr = vyzkumVysvetleni('r');
      const k0 = EKO.k;
      ekoKrok(EKO, ekoVstup(), 0.05);
      const kPo = EKO.k;
      window.VEN = { pred, v, vr, k0, kPo, bel: EKO.bel };
    }`,
  );
  const teplo = o.v.duvody.find(([, t]) => t.includes('Oteplení'));
  const teploR = o.vr.duvody.find(([, t]) => t.includes('Oteplení'));
  over(
    'při oteplení korály klesají: trend, cíl i důvod odpovídají simulaci',
    o.k0 < 0.7 &&
      o.v.trend === 'dolu' &&
      o.v.zmena < 0 &&
      o.v.cil < 0.5 &&
      Math.sign(o.kPo - o.k0) === Math.sign(o.v.cil - o.k0) &&
      !!teplo &&
      teplo[0] === '-',
    `k ${o.k0.toFixed(2)} → ${o.kPo.toFixed(2)}, cíl ${o.v.cil.toFixed(2)}, trend ${o.v.trend}, důvody ${o.v.duvody.map((d) => d[0] + d[1]).join(' | ')}`,
  );
  over(
    'vysvětlení řas při oteplení pojmenuje oteplení kladnou příčinou',
    !!teploR && teploR[0] === '+',
    o.vr.duvody.map((d) => d[0] + d[1]).join(' | '),
  );
}

process.exit(chyb ? 1 : 0);
