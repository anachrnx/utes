// Malé zkoušky pohybu ryb v laboratoři (src/lab.js): node tests/lab.mjs [část názvu]
// Každý soubor tests/lab/*.json je jedna scéna: adresa (za #), kolik vteřin běží a meze, které nesmí překročit:
//   zasek     nejdéle vteřin bez pohybu, když má ryba plavat
//   hloubka   nejhlubší průnik těla do korálu nebo skály v cm
//   klid      nejvyšší rychlost na konci v cm/s (jestli ryba po úniku zpomalí)
//   yMax      nejvyšší poloha, hladina je kolem 74
//   dal       nejvyšší vzdálenost od středu scény v cm
//   dosla     kolikrát aspoň doplave k cíli
//   ulovena   true/false, jak dopadne lov
//   lovil     true: lov opravdu začal; dohrano true: a do konce scény skončil
// znamaChyba: číslo issue. Zkouška pak má selhat; až začne procházet, test to ohlásí a značka se smaže.
// Všechny scény běží v jednom útesu za sebou a celé se odehrají pod vteřinu. Každou jde otevřít v prohlížeči: npm run dev a adresa.
import fs from 'fs';
import { spustUtes } from './live-reef.mjs';
import { DEV } from './repro.mjs';
const SCENY = fs
  .readdirSync('tests/lab')
  .filter((f) => f.endsWith('.json') && f.includes(process.argv[2] || ''))
  .map((f) => ({ f, ...JSON.parse(fs.readFileSync('tests/lab/' + f, 'utf8')) }));
const V = await spustUtes(
  'lab=prazdno&semeno=1',
  `window.VEN=${JSON.stringify(SCENY)}.map((s)=>{
    const beh=()=>{
      const S=LAB.postav(s.adresa),F=LAB.vsechny(),n=Math.round(s.sekund*60),o=S.skala?[0,0,0]:[-5.5,-2.5,0];
      let dal=0,ulovena=false,lovil=!!LOV;
      for(let i=0;i<n;i++){LAB.krok(false);for(const f of F)dal=Math.max(dal,vzdal(f.p,o));lovil=lovil||!!LOV;if(F.some((f)=>f.chycen||f.pryc))ulovena=true}
      const M=F.map(LAB.mereni),x=(k)=>+Math.max(0,...M.map((m)=>m[k])).toFixed(2);
      return {neznam:S.neznam,ryb:F.length,zasek:x('nejZasek'),hloubka:x('hloubka'),yMax:+Math.max(...M.map((m)=>m.yMax)).toFixed(1),
        klid:+Math.max(...F.map((f)=>f.v)).toFixed(1),dal:+dal.toFixed(1),dosla:Math.min(...F.map((f)=>f.labDosla||0)),ulovena,lovil,dohrano:lovil&&!LOV,otisk:JSON.stringify([F.map((f)=>f.p),sR])};
    };
    const a=beh(),b=beh();
    return {...a,stejne:a.otisk==b.otisk,otisk:''};
  })`,
);
let chyb = 0;
SCENY.forEach((s, i) => {
  const v = V[i],
    zle = Object.entries(s.meze)
      .filter(([k, m]) => (typeof m == 'boolean' ? v[k] !== m : k == 'dosla' ? v[k] < m : !(v[k] <= m)))
      .map(([k, m]) => `${k} ${v[k]} (mez ${m})`);
  const ceka = s.znamaChyba && zle.length; // omlouvá jen překročené meze, ne to, co následuje
  if (s.znamaChyba && !zle.length) zle.push(`známá chyba #${s.znamaChyba} se už neprojevuje, smaž znamaChyba`);
  const mezi = zle.length;
  if (!v.stejne) zle.push('podruhé to dopadlo jinak');
  if (v.neznam.length) zle.push('laboratoř nezná ' + v.neznam);
  if (!v.ryb) zle.push('ve scéně nic neplave');
  const ok = !zle.length || (ceka && zle.length == mezi);
  if (!ok) chyb++;
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${s.nazev}${ok && ceka ? ` (známá chyba #${s.znamaChyba}: ${zle.join(', ')})` : zle.length ? ': ' + zle.join(', ') : ''}`);
  if (!ok) console.log(`  Repro: ${DEV}/#${s.adresa}&debug=vektory,stopa,hitbox`);
});
process.exit(chyb || !SCENY.length ? 1 : 0);
