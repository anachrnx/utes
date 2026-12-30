// Dlouhý test rozdělený na nezávislé případy. Runner (scripts/test.mjs) je pouští po dílech vedle sebe, ručně jde pustit cokoli:
//   node tests/film-frame.mjs                 všechny případy
//   node tests/film-frame.mjs --jen=lišta     jen ty, které mají v názvu „lišta“ (víc názvů oddělí čárka)
//   node tests/film-frame.mjs --dil=2/4       druhý díl ze čtyř; díly dohromady dají vždycky všechno
//   node tests/film-frame.mjs --vypis         jen vypíše názvy
// Případ: { jm, s, beh }. s je zhruba kolik vteřin trvá, podle toho se díly vyváží; beh() smí selhat výjimkou.
import path from 'path';

const volba = (k, A = process.argv) => (A.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);

// rozdělí případy do n podobně dlouhých dílů: od nejdelšího vždy do dílu, který je zatím nejkratší. Uvnitř dílu zůstává původní pořadí
export function rozdel(pripady, n) {
  const dily = Array.from({ length: n }, () => ({ s: 0, i: [] }));
  for (const [i, s] of pripady.map((p, i) => [i, p.s || 1]).sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
    const d = dily.reduce((a, b) => (b.s < a.s ? b : a));
    d.s += s;
    d.i.push(i);
  }
  return dily.map((d) => d.i.sort((a, b) => a - b).map((i) => pripady[i]));
}

// které případy má tenhle běh projít. Překlep v názvu ani prázdný díl nesmí vypadat jako úspěch
export function vyberPripady(pripady, A = process.argv) {
  const jmena = pripady.map((p) => p.jm);
  if (new Set(jmena).size != jmena.length) throw Error('dva případy mají stejný název');
  if (A.includes('--vypis')) {
    console.log(jmena.join('\n'));
    process.exit(0);
  }
  let v = pripady;
  const jen = volba('jen', A),
    dil = volba('dil', A);
  if (jen) {
    const casti = jen.split(','),
      nic = casti.filter((j) => !jmena.some((x) => x.includes(j)));
    if (nic.length) throw Error(`--jen=${nic} nesedí na žádný případ, jsou: ${jmena.join(' | ')}`);
    v = v.filter((p) => casti.some((j) => p.jm.includes(j)));
  }
  if (dil) {
    const [k, n] = dil.split('/').map(Number);
    if (!(Number.isInteger(k) && Number.isInteger(n) && k >= 1 && k <= n)) throw Error(`nesmyslný --dil=${dil}, čekám třeba --dil=2/4`);
    v = rozdel(v, n)[k - 1];
  }
  if (!v.length) throw Error(`--dil=${dil} je prázdný, případů je méně než dílů`);
  return v;
}

export const prikazPripadu = (jm) => `node ${path.relative(process.cwd(), process.argv[1])} --jen=${/^[\w/.-]+$/.test(jm) ? jm : `'${jm.replace(/'/g, `'\\''`)}'`}`;

// Spustí vybrané případy, nejvýš `naraz` vedle sebe, a vrátí počet chyb. Každý případ dostane vlastní over(co, ok, podrobnosti)
// a jeho výpis se ukáže najednou, takže se souběžné případy nepomíchají. U chyby je příkaz, který pustí jen ten jeden.
export async function spustPripady(pripady, { naraz = 1 } = {}) {
  const fronta = [...vyberPripady(pripady)];
  let chyb = 0;
  const jeden = async (p) => {
    const radky = [],
      zac = Date.now();
    let zle = 0;
    const over = (jm, ok, co = '') => {
      radky.push(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co === '' ? '' : ': ' + (typeof co == 'string' ? co : JSON.stringify(co))}`);
      if (!ok) zle++;
      return ok;
    };
    try {
      await p.beh(over);
      if (!radky.length) over(p.jm, false, 'případ nic neověřil');
    } catch (e) {
      over(p.jm, false, String(e.stack || e).slice(0, 600));
    }
    chyb += zle;
    console.log(`— ${p.jm} (${((Date.now() - zac) / 1000).toFixed(1)} s)\n${radky.join('\n')}${zle ? '\n  Znovu: ' + prikazPripadu(p.jm) : ''}`);
  };
  await Promise.all(
    Array.from({ length: naraz }, async () => {
      while (fronta.length) await jeden(fronta.shift());
    }),
  );
  return chyb;
}
