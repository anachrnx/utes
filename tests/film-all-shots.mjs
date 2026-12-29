// Projde v Node všechny záběry filmu po skoku přes #lab=reziser a hlídá, že život útesu v žádném nespadne: node tests/film-all-shots.mjs
// Skok na záběr staví scénu jinak než celý film, takže najde ryby, které režisér vede samotné a hejno o nich ještě neví.
import { spustUtes } from './live-reef.mjs';
const v = await spustUtes(
  'lab=reziser&semeno=1',
  `const chyby=[];
  for(const z of LAB.zabery){try{LAB.zaber(z.cislo);LAB.film(z.sekund);
    // další skok ryby postaví znovu, poloha se proto hlídá hned
    const n=[...RYBY,...HEJNA.flatMap((h)=>h.F)].filter((F)=>!F.p.every(isFinite)).length;if(n)chyby.push(z.id+': '+n+' ryb bez polohy')}catch(e){chyby.push(z.id+': '+e.message)}}
  window.VEN={n:LAB.zabery.length,chyby}`,
  { okno: { history: { replaceState() {} } } },
);
const ok = v.n > 20 && !v.chyby.length;
console.log(`${ok ? 'ok   ' : 'CHYBA'} ${v.n} záběrů po skoku proběhne bez chyby${v.chyby.length ? ': ' + v.chyby.join(' | ') : ''}`);
process.exit(ok ? 0 : 1);
