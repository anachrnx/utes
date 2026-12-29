// ---------- oddálený pohled na celý útes (#53)
// Testovací parametr ?oddal=1 (nebo adresa #cely) oddálí kameru tak, aby se vešla celá výška útesu.
// ?oddal=<cm> nastaví vzdálenost kamery ručně. Při výchozím pohledu zůstává vše do posledního čísla stejné.
const VYCHOZI_Z = 79;
const CELY_Y = -46;
const CELY_POL = 116;
const ODDAL_PARAM = H.has('oddal') ? +H.get('oddal') : 0;

function oddalZ(tgy) {
  if (!ODDAL_PARAM) return VYCHOZI_Z;
  if (ODDAL_PARAM > 1) return Math.max(VYCHOZI_Z, ODDAL_PARAM);
  return Math.max(VYCHOZI_Z, Math.round(CELY_POL / Math.max(0.15, tgy)));
}

function oddalY(py, z) {
  if (z <= VYCHOZI_Z) return 5.5 + py;
  const k = Math.min(1, (z - VYCHOZI_Z) / 60);
  return lerp(5.5 + py, CELY_Y, k);
}

// 0 při výchozí vzdálenosti, 1 při plném oddálení
const oddalFaktor = (z = OKO ? OKO[2] : VYCHOZI_Z) =>
  z <= VYCHOZI_Z + 6 ? 0 : Math.min(1, (z - VYCHOZI_Z - 6) / 75);

// Při oddálení se posune rovina ostrosti ke středu útesu a zeslabí rozmazání hloubky ostrosti,
// aby korály, hejna i dravci na celém útesu zůstali ostří.
function ostrostCely(z = OKO ? OKO[2] : VYCHOZI_Z) {
  const f = oddalFaktor(z);
  if (!f) return { uOs: 77, uBl: 1 };
  return { uOs: z - 2, uBl: 1 - f };
}

// Při oddálení by se útes ztratil v modrém oparu počítaném ze skutečné vzdálenosti.
// Útlum vody se úměrně zmenší — hlavní stěna zůstane čitelná a vzdálené okraje dál mizí v mlze.
function mlhaCely(sig, z = OKO ? OKO[2] : VYCHOZI_Z) {
  if (z <= VYCHOZI_Z + 6) return sig;
  const k = Math.max(0.22, Math.pow(VYCHOZI_Z / z, 0.78));
  return [sig[0] * k, sig[1] * k, sig[2] * k];
}

// Svislý dosah pro zobrazování a simulaci živočichů kolem středu záběru:
// při výchozí kameře přesně pad, při oddálení pokryje celou viditelnou výšku útesu.
function pasVidet(pad = 24) {
  if (!OKO || OKO[2] <= VYCHOZI_Z + 6) return pad;
  return Math.max(pad, TGY * OKO[2] + pad);
}
