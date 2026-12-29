// ---------- vypravěč: přečte titulek filmu nahlas a na tu chvíli ztiší hudbu
// Jediný zvuk ve hře, který se stahuje (nahrávky z data/narace), a to až ve filmu se zapnutým zvukem. Titulek bez
// nahrávky, výpadek sítě nebo neznámý formát znamenají jen ticho; film na hlas nikdy nečeká a běží s ním i bez něj stejně.
const VYPRAVEC = (() => {
  const PREDSTIH = 0.6, // s; hudba se začne tišit s titulkem, hlas přijde, až je titulek vidět
    POZDE = 2.5, // s; nahrávka, která dorazí později, by už mluvila do dalšího děje
    NAVRAT = 0.25; // s; po pauze se zopakuje kousek, na kterém hlas skončil
  let zapnuto = true,
    titulek = '', // titulek, ke kterému hlas právě patří
    stoji = false,
    poradi = 0, // pozná nahrávku, která dorazila až po změně titulku
    kdy = 0, // čas zvukového kontextu, kdy se titulek objevil
    veta = null, // { zvuk, poz: kolik už zaznělo, od: kdy by zazněla od začátku, s: zdroj, g: jeho hlasitost }
    seznam = null, // Promise s mapou text → adresa
    dopredu = false,
    vystup = null;
  const soubory = new Map(), // adresa → Promise se zabalenou nahrávkou; rozbalí se až ta, která se má říct
    jednaRadka = (t) => (t || '').replace(/\s+/g, ' ').trim(),
    ted = () => AU.a.currentTime;

  async function stahni(url, jak) {
    const o = await fetch(url);
    if (!o.ok) throw Error(`${url}: ${o.status}`);
    return o[jak]();
  }
  const nactiSeznam = () =>
      (seznam ||= stahni(NARACE_SEZNAM, 'json')
        .then(
          (n) =>
            new Map(n.radky.filter((r) => r[JAZYK] && r.soubor?.[JAZYK]).map((r) => [r[JAZYK], r.soubor[JAZYK][0]])),
        )
        .catch((e) => {
          seznam = null; // příští titulek to zkusí znovu
          throw e;
        })),
    nactiSoubor = (url) => {
      if (!soubory.has(url))
        soubory.set(
          url,
          stahni(url, 'arrayBuffer').catch((e) => {
            soubory.delete(url);
            throw e;
          }),
        );
      return soubory.get(url);
    };
  // zbytek filmu se stáhne po jedné nahrávce na pozadí, ať hlas nečeká na síť
  async function nactiDopredu() {
    if (dopredu) return;
    dopredu = true;
    try {
      for (const url of (await nactiSeznam()).values()) await nactiSoubor(url);
    } catch (e) {
      dopredu = false;
    }
  }

  async function rekni(text) {
    const p = ++poradi;
    kdy = ted();
    try {
      const url = (await nactiSeznam()).get(text);
      if (!url) return;
      // dekodér si data vezme, proto kopie: stejná věta může zaznít znovu
      const zvuk = await AU.a.decodeAudioData((await nactiSoubor(url)).slice(0));
      if (p != poradi || ted() - kdy > POZDE) return;
      veta = { zvuk, poz: 0, od: 0, s: null, g: null };
      pust();
    } catch (e) {}
  }
  function pust() {
    if (!veta || veta.s || stoji) return;
    if (!vystup) {
      vystup = AU.a.createGain();
      vystup.gain.value = hlasitost();
      vystup.connect(AU.om);
    }
    const s = AU.a.createBufferSource(),
      g = AU.a.createGain(),
      t = Math.max(ted() + 0.02, kdy + PREDSTIH);
    s.buffer = veta.zvuk;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + 0.04);
    s.connect(g).connect(vystup);
    s.start(t, veta.poz);
    s.onended = () => {
      if (veta && veta.s == s) veta = null;
    };
    Object.assign(veta, { s, g, od: t - veta.poz });
  }
  function utni() {
    if (!veta || !veta.s) return;
    const { s, g } = veta,
      t = ted();
    veta.poz = Math.max(0, t - veta.od - NAVRAT);
    veta.s = veta.g = null;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0, t, 0.06);
    s.stop(t + 0.4);
  }
  // útes i hudba mají vlastní táhlo, hlas se drží toho hlasitějšího
  const hlasitost = () => Math.min(1.5, Math.max(hlasC, hudC) * 2.2);

  return {
    // Každý snímek: co film právě ukazuje, { titulek, pauza }, nebo null, když žádný neběží
    sleduj(film) {
      const pauza = !!(film && film.pauza),
        hraje = !!(film && zapnuto && NARACE_SEZNAM && AU && zvukHraje()),
        // při pauze film uspí i zvuk; věta přesto zůstává rozečtená, rozhodne se až po ní
        text = pauza ? titulek : hraje ? jednaRadka(film.titulek) : '';
      if (hraje) nactiDopredu();
      if (text != titulek) {
        titulek = text;
        poradi++;
        utni();
        veta = null;
        if (text) rekni(text);
      }
      if (pauza != stoji) {
        stoji = pauza;
        if (stoji) utni();
        else pust();
      }
      if (stoji && AU) kdy = ted(); // pauza se do zpoždění nepočítá
      if (vystup) vystup.gain.setTargetAtTime(hlasitost(), ted(), 0.1);
    },
    prepni(v) {
      zapnuto = v;
    },
    // čím se má během řeči násobit hlasitost hudby a útesu
    ztlum: (kolik) => (veta && veta.s ? kolik : 1),
    mluvi: () => !!(veta && veta.s && ted() >= veta.od + veta.poz),
  };
})();
