// Adresy webu: co se spustí pro danou část za #. Klíče jsou veřejné odkazy, proto se nepřekládají.
const DEN = 'cas=2026-12-26T11:30:00&mraky=0&dni=60';
const NOC = 'cas=2027-01-07T23:30:00&mraky=0&dni=60';
const PANEL = '&panel=1';

export const PRESETS = {
  vychozi: DEN + PANEL,
  adresy: {
    hra: 'panel=1',
    lahev: DEN + PANEL + '&nep=lahev',
    sit: DEN + PANEL + '&nep=sit',
    hvezda: DEN + PANEL + '&nep=hvezda',
    hlina: DEN + PANEL + '&nep=hlina',
    zpustly: DEN + PANEL + '&pust=45',
    hladina: DEN + PANEL + '&kam=0,36',
    cistic: DEN + PANEL + '&kam=0,-10',
    okus: DEN + PANEL + '&uskaly=okus',
    proplav: DEN + PANEL + '&uskaly=proplav',
    drbani: DEN + PANEL + '&uskaly=drbani',
    kryt: DEN + PANEL + '&uskaly=kryt',
    lov: DEN + PANEL + '&lov=vse',
    murena: DEN + PANEL + '&lov=murena',
    kanic: DEN + PANEL + '&lov=kanic&kam=0,-20',
    perutyn: DEN + PANEL + '&lov=perutyn',
    kranas: DEN + PANEL + '&lov=kranas',
    naraz: DEN + PANEL + '&uskaly=naraz',
    vztahy: DEN + PANEL + '&vztahy=1',
    slaby: DEN + PANEL + '&pust=60',
    cisto: DEN,
    zapad: 'cas=2026-12-26T18:00:00&mraky=.1&dni=60',
    den: 'stav=0&dni=60',
    noc: NOC + PANEL,
    hloubka: NOC + '&kam=0,-108' + PANEL,
    rust: 'stav=0&dni=190&kam=0,-20',
    zelva: 'stav=0&dni=190&zelva=.2',
    manta: DEN + PANEL + '&manta=1',
    treni: 'cas=2026-06-01T23:30:00&mraky=0&dni=60' + PANEL + '&vzac=treni',
    svit: NOC + PANEL + '&vzac=svit',
    velryba: DEN + PANEL + '&vzac=velryba',
    ukazka: 'stav=0&dni=12&ukaz=1',
    boure: 'cas=2026-06-20T14:00:00&mraky=1&dest=5&vitr=55&dni=60',
    prvni: 'stav=0&dni=0&uvod=1',
  },
};
