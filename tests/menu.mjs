// Menu: každý tvor a každá akce jsou v něm jednou, tlačítka dělají, co slibují, a záložka Lab není na ostrém webu.
// node tests/menu.mjs (po npm run build). Útes se nekreslí, zkouší se jen ovládání, takže stačí pár vteřin.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, PREP, bezKresleni } from './browser-pool.mjs';
const W = path.join(path.dirname(fileURLToPath(import.meta.url)), '../web');
const TELEFON = { width: 390, height: 844 },
  SIROKY = { width: 1280, height: 800 },
  // proměnné hry jsou uvnitř jedné funkce, test si je nechá vystavit
  OKNO = `window.__hra=()=>({kdo:hostKdo,kdy:hostKdy,T,den:DNU,rezim:document.documentElement.dataset.rezim,mrak:mrakOd,krev:NAS.krev,vypravec:NAS.vypravec,lab:!!LAB,graf:vyzOtevreny,lov:LOV&&LOV.D.n});window.__atlas=menuAtlas;requestAnimationFrame(smycka)`;
let zle = 0;
const over = (jm, ok, co = '') => {
  if (!ok) zle++;
  console.log(
    `${ok ? 'ok   ' : 'CHYBA'} ${jm}${co === '' ? '' : ': ' + (typeof co == 'string' ? co : JSON.stringify(co))}`,
  );
};
const b = await chromium.launch({ args: PREP });
const otevri = async (viewport, adresa = 'http://localhost:4173/?webgl#hra') => {
  const c = await b.newContext({
      viewport,
      locale: 'cs-CZ',
      reducedMotion: 'reduce',
      permissions: ['clipboard-read', 'clipboard-write'],
    }),
    p = await c.newPage();
  p.setDefaultTimeout(45000);
  p.chyby = [];
  p.on('pageerror', (e) => p.chyby.push(e.message));
  // stejný web na jakémkoli jméně hostitele, bez sítě
  await c.route('**/*', (r) => {
    const u = new URL(r.request().url()).pathname,
      f = path.join(W, u == '/' ? 'index.html' : u);
    if (!f.startsWith(W) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f);
    if (u == '/')
      body = body.toString().replace('PEC = 4096', 'PEC=256').replace('requestAnimationFrame(smycka)', OKNO);
    return r.fulfill({
      status: 200,
      contentType: u == '/' ? 'text/html; charset=utf-8' : 'application/octet-stream',
      body,
    });
  });
  await bezKresleni(p);
  await p.goto(adresa);
  await hotovo(p);
  return p;
};
const hotovo = async (p) => {
  await p.waitForFunction(() => window.__hra && !document.getElementById('nacitani'));
};
// klepnutí, po kterém se stránka načte znovu: adresa se mění dřív, než stará stránka zmizí, proto se pozná podle značky
const nacte = async (p, f) => {
  await p.evaluate(() => (window.__stara = 1));
  await f();
  await p.waitForFunction(() => !window.__stara);
  await hotovo(p);
};
const stav = (p) => p.evaluate(() => __hra()),
  otevreno = (p) => p.evaluate(() => document.getElementById('pn').dataset.z == '0'),
  zalozka = (p) => p.evaluate(() => document.getElementById('pt').dataset.s);

const zkousky = {
  async 'každá věc je v menu jednou'(p) {
    await p.click('#pb');
    const m = await p.evaluate(() => {
      const vse = (q) => [...document.querySelectorAll(q)];
      const jmena = vse('#s_atlas summary b').map((x) => x.textContent),
        id = vse('#pn [id]').map((x) => x.id);
      return {
        jmena: jmena.filter((x, i) => jmena.indexOf(x) != i),
        id: id.filter((x, i) => id.indexOf(x) != i),
        tvoru: jmena.length,
        zalozky: vse('#pn nav button').map((x) => x.textContent),
        // co se dalo přivolat a spustit před sloučením Atlasu a Přivolat, jde pořád
        chybi: [
          'p_zel',
          'p_man',
          'p_cis',
          'p_hv',
          'p_mra',
          'p_la',
          'p_si',
          'p_hl',
          'p_oku',
          'p_prp',
          'p_drb',
          'p_kry',
          'p_nar',
          'p_v_treni',
          'p_v_svit',
          'p_v_velryba',
        ]
          .concat(
            ['zluty', 'modry', 'klaun', 'klipka', 'pomec', 'beloprsy', 'ploskozubec'].map((k) => 'p_f_' + k),
            ['kan', 'per', 'kra', 'mur'].map((k) => 'p_d_' + k),
          )
          .filter((i) => !document.getElementById(i) || !document.getElementById(i).onclick),
      };
    });
    over('tvorové ani prvky se neopakují', !m.jmena.length && !m.id.length && m.tvoru > 30, m);
    over('všechna přivolání a příhody zůstaly', !m.chybi.length, m.chybi);
  },
  async 'přivolání na telefonu zavře menu, vedle útesu ho nechá'(p) {
    for (const [okno, zustane] of [
      [TELEFON, false],
      [SIROKY, true],
    ]) {
      await p.setViewportSize(okno);
      if (!(await otevreno(p))) await p.click('#pb');
      await p.click('#z_atlas');
      await p.click('#p_sk label:nth-child(2)');
      await p.click(zustane ? '#p_man' : '#p_zel');
      await p.waitForTimeout(500);
      const s = await stav(p);
      over(
        `${okno.width} px: ${zustane ? 'manta, menu zůstane' : 'kareta, menu se zavře'}`,
        s.kdo == (zustane ? 'manta' : 'zelva') && (await otevreno(p)) == zustane,
        s.kdo,
      );
    }
  },
  async 'přepínač skupin zůstává pod prstem'(p) {
    await p.click('#pb');
    await p.click('#z_atlas');
    const y = [];
    for (const k of ['visitors', 'fish', 'corals', 'invertebrates']) {
      await p.locator(`#p_sk label:has([value=${k}])`).click();
      await p.waitForTimeout(700);
      y.push(await p.evaluate(() => Math.round(document.getElementById('p_sk').getBoundingClientRect().y)));
    }
    over('nehne se, ať je seznam jakkoli dlouhý', new Set(y).size == 1, y);
  },
  async 'karta tvora vede na jeho popis'(p) {
    await p.evaluate(() => __atlas('plz'));
    const m = await p.evaluate(() => {
      const d = document.getElementById('a_plz'),
        r = d.getBoundingClientRect(),
        o = document.querySelector('#pn .ob').getBoundingClientRect();
      return [
        d.open,
        r.height > 100 && r.top >= o.top - 1 && r.top < o.bottom,
        document.querySelector('#p_sk input:checked').value,
      ];
    });
    over('menu se otevře na popisu', (await otevreno(p)) && m.join() == 'true,true,invertebrates', m);
  },
  async 'nastavení, podrobnosti a návrat'(p) {
    await p.click('#pb');
    await p.click('#z_nast');
    await p.locator('#p_kr').check({ force: true });
    await p.locator('#p_vy').uncheck({ force: true });
    const s = await stav(p),
      u = await p.evaluate(() => JSON.parse(localStorage.getItem('utes-panel')));
    over('vypínače se projeví a uloží', s.krev == 1 && s.vypravec == 0 && u.krev == 1 && u.vypravec == 0, [
      s.krev,
      s.vypravec,
      u.krev,
      u.vypravec,
    ]);
    await p.locator('.od[data-s=podminky]').click();
    const pred = await zalozka(p),
      vybrana = await p.getAttribute('#z_nast', 'aria-selected');
    await p.click('#p_zpet');
    const po = await p.evaluate(() => [
      document.getElementById('pt').dataset.s,
      document.activeElement.dataset.s,
      document.querySelector('#pn .ob').scrollTop > 100,
    ]);
    over(
      'Zpět vede na řádek, ze kterého se odešlo',
      pred == 'podminky' && vybrana == 'true' && po.join() == 'nast,podminky,true',
      [pred, vybrana, ...po],
    );
    await p.click('#pz');
    const n = await stav(p);
    over(
      'výchozí nastavení se vrátí i ve vypínačích',
      !n.krev && !!n.vypravec && !(await p.isChecked('#p_kr')) && (await p.isChecked('#p_vy')),
    );
  },
  async 'výzkum ze záložky Stav'(p) {
    await p.click('#pb');
    await p.click('#z_koral');
    await p.click('#p_grafy');
    const g = await stav(p);
    over(
      'Grafy ve Výzkumu přepnou režim, zavřou menu a otevřou graf',
      g.rezim == 'vyzkum' && g.graf == 'k' && (await p.isVisible('#vyz-graf')) && !(await otevreno(p)),
      g.graf,
    );
    await p.waitForTimeout(400);
    await p.keyboard.press('Escape');
    await p.evaluate(() => document.getElementById('pb').click());
    over(
      'přepínač režimu to ví',
      (await p.evaluate(() => document.querySelector('#p_rez input:checked').value)) == 'vyzkum',
    );
  },
  async 'Lab: údaje, místa, scéna a smazání'(p) {
    await p.click('#pb');
    await p.click('#z_lab');
    await p.click('#d_kop');
    await p.waitForTimeout(200);
    const t = await p.evaluate(() => navigator.clipboard.readText());
    over(
      'údaje jdou zkopírovat',
      /^Útes \d/.test(t) && t.includes('localhost:4173') && t.includes('WebGL2') && t.includes('390×844'),
      t.split('\n')[0],
    );
    await nacte(p, () => p.click('[data-misto=noc]'));
    over('místo otevře ukázku', (await stav(p)).den == 60);
    await p.click('#pb');
    await p.click('#z_lab');
    await nacte(p, () => p.locator('#d_vyk').check({ force: true }));
    const mereni = await p.isVisible('#vykon-m');
    await nacte(p, () => p.evaluate(() => history.back()));
    over(
      'Zpět v prohlížeči vrátí stránku před měřením',
      mereni && !(await p.locator('#vykon-m').count()) && p.url().endsWith('?webgl#noc'),
      p.url(),
    );
    await p.click('#pb');
    await p.click('#z_lab');
    await p.selectOption('#d_kdo', 'kanic');
    await p.selectOption('#d_co', 'lov');
    await p.locator('#s_lab input[value=vektory]').check({ force: true });
    await nacte(p, () => p.click('#d_scena'));
    const h = await p.evaluate(() => decodeURIComponent(location.hash));
    over(
      'scéna se otevře v laboratoři i s menu',
      (await stav(p)).lab &&
        (await stav(p)).lov == 'kanic' &&
        (await p.isVisible('#lab-m')) &&
        (await p.isVisible('#pb')) &&
        /lab=ryba:kanic.ryba:klipka&koral=.*stav=lov.*debug=vektory/.test(h),
      h,
    );
    await p.evaluate(() => localStorage.setItem('utes', '{"dny":7}'));
    await p.click('#pb');
    await p.waitForTimeout(500);
    const nahore = await p.evaluate(() => {
      const r = document.getElementById('p_skr').getBoundingClientRect();
      return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#p_skr');
    });
    over('lišta laboratoře nezakrývá otevřené menu', nahore);
    await p.click('#z_lab');
    await p.click('#d_smaz');
    over('první klepnutí jen varuje', (await p.evaluate(() => localStorage.getItem('utes'))) == '{"dny":7}');
    await nacte(p, () => p.click('#d_smaz'));
    over('druhé smaže a začne první den', (await stav(p)).den < 1, (await stav(p)).den);
  },
};
await Promise.all([
  // zkoušky jdou za sebou ve dvou oknech, každá na čerstvé stránce
  ...[0, 1].map(async (o) => {
    for (const [jm, f] of Object.entries(zkousky).filter((_, i) => i % 2 == o)) {
      let p;
      try {
        p = await otevri(TELEFON);
        await f(p);
        over(`${jm}: bez chyb`, !p.chyby.length, p.chyby.slice(0, 2));
      } catch (e) {
        over(jm, false, e.message.slice(0, 300) + ((p && p.chyby[0]) || ''));
      }
      if (p) await p.context().close();
    }
  }),
  (async () => {
    for (const [host, lab] of [
      ['utes.mtesar.com', 0],
      ['utes.pages.dev', 0], // ostrý web na adrese hostingu
      ['utes-staging.mtesar.com', 1],
      ['pr-97.utes.pages.dev', 1],
    ]) {
      const p = await otevri(TELEFON, `https://${host}/?webgl`);
      const n = [
        await p.locator('#z_lab').count(),
        await p.locator('#s_lab').count(),
        await p.locator('#pn nav button').count(),
      ];
      over(
        `${host}: ${lab ? 'Lab je' : 'hráč Lab nevidí'}`,
        n.join() == [lab, lab, 4 + lab].join() && !p.chyby.length,
        n,
      );
      await p.context().close();
    }
  })(),
]);
await b.close();
process.exit(zle ? 1 : 0);
