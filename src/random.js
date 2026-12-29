// ---------- náhoda: všechno náhodné vychází z jednoho semene, takže se dá stejný útes pustit znovu (#semeno=<n> v adrese).
// Každá část hry má vlastní řadu čísel: rng('zvuk')() nezmění, co si vylosují ryby. Nikde jinde v src/ se Math.random nevolá, hlídá to tests/random.mjs.
// ryby = život útesu, to je rn() z life.js (její stav sR si ukládá film i časová osa); ostatní řady jsou nezávislé:
// korali tření korálů, pocasi počasí, zvuk hudba a zvuky, vzacne zvuky vzácných událostí, hladina zvuky nad hladinou
const SEMENO_T0 = 1798000000000, // okamžik, ve kterém běží útes se semenem; stejný má tests/live-reef.mjs
  SEMENO_KROK = 7919,
  // nesmyslné nebo obří číslo by dalo neplatné datum
  semenoCislo = (v) => (isFinite(+v) ? Math.abs(Math.trunc(+v)) % 1e9 : 0),
  // laboratoř má semeno vždycky, i když v adrese není: jinak by zkopírovaná adresa dala jiný útes
  SEMENO = H.has('semeno') ? semenoCislo(H.get('semeno')) : LAB_ADRESA ? 1 + (window.Date.now() % 99991) : null,
  semenoCas = (n) => SEMENO_T0 + n * SEMENO_KROK,
  semenoZ = (ms) => (ms % 2147483646) + 1,
  SEMENO0 = SEMENO !== null ? semenoZ(semenoCas(SEMENO)) : H.has('t') ? 12345 : semenoZ(window.Date.now()),
  // se semenem stojí i hodiny: útes se ptá na datum (roční doba) a po pauze nebo přetočení by jinak dostal jiné. Totéž dělá tests/live-reef.mjs
  Date =
    SEMENO === null
      ? window.Date
      : class extends window.Date {
          constructor(...a) {
            a.length ? super(...a) : super(semenoCas(SEMENO));
          }
          static now() {
            return semenoCas(SEMENO);
          }
        };
// Prohlížeče a Node se v sin, exp a podobných liší v poslední číslici a útes z toho za pár sekund udělá jiný příběh.
// Se semenem se proto výsledek zaokrouhlí na 32 bitů, pak vyjde všude stejně. Totéž dělá tests/live-reef.mjs.
if (SEMENO !== null)
  for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'exp', 'expm1', 'log', 'log2', 'log10', 'pow', 'hypot', 'cbrt', 'sinh', 'cosh', 'tanh']) {
    const puvodni = Math[f];
    Math[f] = (a, b, ...c) => Math.fround(b === undefined ? puvodni(a) : puvodni(a, b, ...c));
  }
const RADY_NAHODY = {},
  // semeno řady: otisk jména (FNV-1a) smíchaný se společným semenem
  semenoRady = (jm, s = SEMENO0) => {
    let h = 2166136261 ^ s;
    for (let i = 0; i < jm.length; i++) h = Math.imul(h ^ jm.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h ^ (h >>> 13)) >>> 0) % 2147483646 + 1;
  },
  novaRada = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  rng = (jm) => (jm == 'ryby' ? rn : RADY_NAHODY[jm] || (RADY_NAHODY[jm] = novaRada(semenoRady(jm))));
