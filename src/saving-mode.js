// ---------- úspory: co se smí ubrat z obrazu, paměti a práce procesoru. Zvířata, ekosystém a uložený postup jsou ve všech režimech stejné.
// plna: obraz bez úspor, na počítači výchozí.
// auto: výchozí na telefonu. Od začátku šetří jen to, co není vidět; viditelné úspory přidává po stupních, až když telefon opravdu vynechává snímky.
// uspora: všechno naráz, volí se v Menu.
// Všechny hodnoty jsou jen tady, ostatní soubory je čtou z REZ. Režim i stupeň se dá měnit za běhu (kromě textury), žádný shader na nich nezávisí
const PLNA = {
    uspora: false,
    hustota: 0, // nejvíc bodů plátna na bod CSS, 0 = bez stropu
    textury: 1, // velikost pečených textur korálu a kůží ryb; vznikají při startu, takže změna platí až po dalším načtení. Proto nesmí být ve stupních
    napul: false, // kaustika a stín ryb se střídají, každý vychází na druhý snímek
    okraj: 4, // o kolik bodů musí být skupina ryb menší než jejich plátno, aby ho směla sdílet
    rozhled: 1, // kolikrát delší dobu ryba pluje, než se znovu rozhodne, kudy je volno
    obkrok: 1, // medúzy v pozadí a dotyky s útesem se počítají jednou za tolik kroků
    dalKrok: 1, // zvířata mimo záběr žijí jednou za tolik kroků, s nasčítaným časem
    dalStin: false, // za zvíře mimo záběr platí jen to, jehož stín do záběru také nedopadne
    okno: 150, // z kolika snímků se pozná, že stroj nestíhá
    pomalych: 22, // kolik z nich smí být pomalých
    vRade: 1, // kolik špatných oken po sobě musí přijít, než se ubere: jedno zaseknutí ještě nic neznamená
    cil: 0, // nejkratší snímek v ms, který se po stroji chce; 0 = tolik, kolik umí displej
    skok: 1, // o kolik stupňů se smí sejít naráz, když je pomalá víc než polovina snímků
    cekani: 24, // po kolika klidných oknech se zkusí ostřejší obraz
    pamatuj: false, // příště začít na stupni, na kterém se to naposledy ustálilo
    klidFps: 0, // strop snímků, když se obrazu nikdo nedotýká; 0 = bez stropu
    klidPo: 0, // po kolika vteřinách bez dotyku
    stupne: [{ mer: 0.8 }, { mer: 0.68 }, { mer: 0.56 }, { mer: 0.45 }], // co se postupně ubírá, když stroj nestíhá; mer je rozlišení
  },
  HLIDAT = { okno: 60, pomalych: 9, vRade: 2, cil: 1000 / 60, skok: 2, pamatuj: true },
  VIDET = { napul: true, rozhled: 2, obkrok: 2, dalStin: false },
  REZIMY = {
    plna: PLNA,
    auto: {
      ...PLNA,
      ...HLIDAT,
      dalKrok: 4,
      dalStin: true,
      cekani: 180,
      // první stupeň nemění rozlišení, takže se kvůli němu útes nechystá znovu
      stupne: [
        { mer: 0.8 },
        { mer: 0.8, ...VIDET },
        { mer: 0.68, ...VIDET, okraj: -1 },
        { mer: 0.56, ...VIDET, okraj: -1 },
        { mer: 0.45, ...VIDET, okraj: -1 },
      ],
    },
    uspora: {
      ...PLNA,
      ...HLIDAT,
      ...VIDET,
      uspora: true,
      hustota: 1.5,
      textury: 0.625, // stejný poměr jako strop hustoty na 3× displeji: na bod obrazu připadne stejně detailu jako v plné kvalitě
      okraj: -1, // menší plátno ryb pokryje celý obraz, smí ho tedy zaplnit i jedna skupina; jinak by sasanka vyšla před rybu, která je blíž
      dalKrok: 4,
      cekani: 60,
      klidFps: 30,
      klidPo: 20,
    },
  },
  USP_URL = new URLSearchParams(location.search).get('uspora'); // ?uspora=1, 0 nebo auto platí nad zařízením i nad Menu, pro zkoušky
for (const [jm, r] of Object.entries(REZIMY)) {
  r.jm = jm;
  r.S = r.stupne.map((s) => ({ ...r, ...s }));
}
// v: '' automaticky podle zařízení, '1' úsporně, '0' plná kvalita; 'auto' chování telefonu i na počítači
const rezimZ = (v) => {
  const u = ['1', '0', 'auto'].includes(USP_URL) ? USP_URL : v;
  return u == '1'
    ? REZIMY.uspora
    : u == 'auto' || (!u && (JE_IPHONE || JE_ANDROID || JE_IPAD))
      ? REZIMY.auto
      : REZIMY.plna;
};
// volba z Menu je potřeba hned při startu, dřív než panel.js načte ostatní nastavení
const ulozenaUspora = () => {
  try {
    return (JSON.parse(localStorage.getItem('utes-panel')) || {}).uspora || '';
  } catch (e) {
    return '';
  }
};
let REZIM = rezimZ(ulozenaUspora()),
  REZ = REZIM.S[0]; // hodnoty režimu na právě platném stupni
// rozlišení plátna na stupni i; strop hustoty posune všechny stupně stejným poměrem
const stupen = (i) => {
  const m = REZIM.S[i].mer,
    m0 = REZIM.S[0].mer;
  return REZIM.hustota ? (Math.min(m0, REZIM.hustota / devicePixelRatio) * m) / m0 : m;
};
