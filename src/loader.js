// Stahování dat a obrázků. Běží před kódem útesu, takže se začne stahovat dřív, než dorazí zbytek stránky.
// Některé hostingy (třeba GitHub Pages) dají každému souboru po každém nasazení nový ETag, i když se nezměnil, a běžná cache prohlížeče ho pak stáhne celý znovu.
// Proto má stránka vlastní: soubor má v názvu otisk obsahu, takže co je jednou uložené, platí navždy.
// SOUBORY vkládá sestavení: jméno → [adresa, velikost], v jednom souboru (utes-web.html) rovnou data v base64.

// Pro načítací obrazovku dává na <html> proměnnou --nacteno (0 až 1 podle stažených bajtů) a třídu nestazeno, když se stahovat nedaří.
// načítací obrazovku sestavení napsalo česky
{
  const e = document.getElementById('nacitani');
  e.setAttribute('aria-label', tx('loading.label'));
  e.querySelector('p').innerHTML = `${tx('loading.failed')}<br>${tx('loading.retry')}`;
}

const STAZENO = (() => {
  const SKLAD = 'utes-data',
    webove = Object.values(SOUBORY).filter(Array.isArray),
    celkem = webove.reduce((s, [, b]) => s + b, 0);
  const html = document.documentElement;
  let mame = 0,
    podil = 0;
  const pribylo = (b) => {
    mame += b;
    podil = Math.max(podil, Math.min(1, mame / celkem)); // při opakování se nevrací
    html.style.setProperty('--nacteno', podil);
  };
  // bez https nebo v některých anonymních oknech sklad není, pak zbývá běžná cache
  const sklad = celkem ? (async () => caches.open(SKLAD))().catch(() => null) : null;

  const zBase64 = async (t) => {
    const s = atob(t),
      u = new Uint8Array(s.length);
    for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
    return u;
  };

  // Stará stránka z cache a na webu už nová data pod jinými názvy: pomůže jen nová stránka. Zkusí se to jednou, ať se netočí dokola.
  const novaStranka = (adresa) => {
    try {
      if (sessionStorage.getItem('utes-obnova') == adresa) return false;
      sessionStorage.setItem('utes-obnova', adresa);
    } catch (e) {
      return false;
    }
    location.reload();
    return true;
  };

  const zeSite = async (adresa, bajtu, c) => {
    for (let pokus = 0; ; pokus++) {
      let ted = 0;
      try {
        const o = await fetch(adresa, c ? { cache: 'no-store' } : {});
        if (o.status == 404 && novaStranka(adresa)) return new Promise(() => {});
        if (!o.ok) throw Error(adresa + ': ' + o.status);
        const u = new Uint8Array(bajtu);
        for (const r = o.body.getReader(); ;) {
          const { done, value } = await r.read();
          if (done) break;
          u.set(value, ted);
          ted += value.length;
          pribylo(value.length);
        }
        if (ted != bajtu) throw Error(adresa + ': přišlo jen ' + ted + ' bajtů');
        return u;
      } catch (e) {
        pribylo(-ted);
        if (pokus == 3) {
          html.classList.add('nestazeno');
          throw e;
        }
        await new Promise((r) => setTimeout(r, 500 * 3 ** pokus));
      }
    }
  };

  const zWebu = async ([adresa, bajtu]) => {
    const c = await sklad,
      m = c && (await c.match(adresa).catch(() => null));
    if (m) {
      const u = new Uint8Array(await m.arrayBuffer());
      if (u.length == bajtu) {
        pribylo(bajtu);
        return u;
      }
    }
    const u = await zeSite(adresa, bajtu, c);
    if (c) c.put(adresa, new Response(u)).catch(() => {}); // plný disk nevadí, příště se stáhne znovu
    return u;
  };

  const vse = Object.fromEntries(
    Object.entries(SOUBORY).map(([jm, s]) => [jm, Array.isArray(s) ? zWebu(s) : zBase64(s)]),
  );
  // až je všechno doma, vyhodí se soubory starších verzí
  if (sklad)
    Promise.all([sklad, ...Object.values(vse)])
      .then(async ([c]) => {
        const platne = new Set(webove.map(([a]) => new URL(a, document.baseURI).href));
        for (const k of (await c?.keys()) || []) if (!platne.has(k.url)) await c.delete(k);
      })
      .catch(() => {});
  return vse;
})();
