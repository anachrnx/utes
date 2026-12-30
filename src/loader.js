// Downloading data and images. It runs before the code of the reef, so the download starts before the rest of the page arrives.
// Some hostings (such as GitHub Pages) give every file a new ETag after every deploy even if it has not changed, and the ordinary browser cache then downloads it all again.
// That is why the page has its own: a file has a content hash in its name, so what is stored once is valid forever.
// FILES is inserted by the build: name → [address, size], in the single file (utes-web.html) directly the data in base64.

// For the loading screen it sets the variable --loaded (0 to 1 by downloaded bytes) on <html> and the class not-downloaded when the download fails.
// the build wrote the loading screen in Czech
{
  const e = document.getElementById('loading');
  e.setAttribute('aria-label', tx('loading.label'));
  e.querySelector('p').innerHTML = `${tx('loading.failed')}<br>${tx('loading.retry')}`;
}

const DOWNLOADED = (() => {
  const STORE = 'utes-data',
    webTests = Object.values(FILES).filter(Array.isArray),
    total = webTests.reduce((s, [, b]) => s + b, 0);
  const html = document.documentElement;
  let haveBytes = 0,
    ratio = 0;
  const added = (b) => {
    haveBytes += b;
    ratio = Math.max(ratio, Math.min(1, haveBytes / total)); // does not go back on a retry
    html.style.setProperty('--loaded', ratio);
  };
  // without https or in some private windows there is no storage, the ordinary cache is what is left
  const store = total ? (async () => caches.open(STORE))().catch(() => null) : null;

  const zBase64 = async (t) => {
    const s = atob(t),
      u = new Uint8Array(s.length);
    for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
    return u;
  };

  // An old page from the cache while the web already has new data under other names: only a new page helps. It is tried once so that it does not loop.
  const newPage = (address) => {
    try {
      if (sessionStorage.getItem('utes-recover') == address) return false;
      sessionStorage.setItem('utes-recover', address);
    } catch (e) {
      return false;
    }
    location.reload();
    return true;
  };

  const fromNetwork = async (address, byteCount, c) => {
    for (let attempt = 0; ; attempt++) {
      let nowState = 0;
      try {
        const o = await fetch(address, c ? { cache: 'no-store' } : {});
        if (o.status == 404 && newPage(address)) return new Promise(() => {});
        if (!o.ok) throw Error(address + ': ' + o.status);
        const u = new Uint8Array(byteCount);
        for (const r = o.body.getReader(); ;) {
          const { done, value } = await r.read();
          if (done) break;
          u.set(value, nowState);
          nowState += value.length;
          added(value.length);
        }
        if (nowState != byteCount) throw Error(address + ': only ' + nowState + ' bytes arrived');
        return u;
      } catch (e) {
        added(-nowState);
        if (attempt == 3) {
          html.classList.add('not-loaded');
          throw e;
        }
        await new Promise((r) => setTimeout(r, 500 * 3 ** attempt));
      }
    }
  };

  const fromWeb = async ([address, byteCount]) => {
    const c = await store,
      m = c && (await c.match(address).catch(() => null));
    if (m) {
      const u = new Uint8Array(await m.arrayBuffer());
      if (u.length == byteCount) {
        added(byteCount);
        return u;
      }
    }
    const u = await fromNetwork(address, byteCount, c);
    if (c) c.put(address, new Response(u)).catch(() => {}); // a full disk does not matter, it downloads again next time
    return u;
  };

  const all = Object.fromEntries(
    Object.entries(FILES).map(([kind, s]) => [kind, Array.isArray(s) ? fromWeb(s) : zBase64(s)]),
  );
  // once everything is home, files of older versions are thrown away
  if (store)
    Promise.all([store, ...Object.values(all)])
      .then(async ([c]) => {
        const valid = new Set(webTests.map(([a]) => new URL(a, document.baseURI).href));
        for (const k of (await c?.keys()) || []) if (!valid.has(k.url)) await c.delete(k);
      })
      .catch(() => {});
  return all;
})();
