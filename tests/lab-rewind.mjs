// Krok zpět v laboratoři (src/lab.js) vrátí úplně všechno, na čem další život závisí: node tests/lab-rewind.mjs
import { spustUtes } from './live-reef.mjs';
let chyb = 0;
const over = (jm, ok, co = '') => {
  console.log(`${ok ? 'ok   ' : 'CHYBA'} ${jm}${co ? ': ' + co : ''}`);
  if (!ok) chyb++;
};
// krok zpět v laboratoři (čárka): po návratu o dvě vteřiny musí tytéž dvě vteřiny dopadnout úplně stejně, i s červy, ježky a plži
const z = await spustUtes(
  'semeno=1798000000000&stav=0&dni=800', // obří číslo schválně, dřív rozbilo datum
  `const otisk=()=>JSON.stringify([sR,RYBY.map((F)=>[F.cislo,F.p]),HEJNA.map((h)=>h.F.map((F)=>F.p)),CERVI.map((g)=>g.w.map((w)=>[w.s,w.e])),JEZCI.map((J)=>J.u),PLZI.map((P)=>[P.t,P.a.p,P.b&&P.b.p])]);
  for(let i=0;i<120;i++)LAB.krok(false);
  const zac=otisk(),jdi=()=>{const V=[];for(let i=0;i<120;i++){LAB.krok();V.push(otisk())}return V},A=jdi();
  for(let i=0;i<120;i++)LAB.zpet();
  const zpatky=otisk()==zac,B=jdi();
  const cislo=()=>LAB.postav('lab=ryba:kanic&semeno=4')&&RYBY[0].cislo;
  window.VEN={datum:[+TED(),rocni()],zpatky,lisi:A.findIndex((x,i)=>x!=B[i]),cisla:[cislo(),cislo()]}`,
);
over('dvě vteřiny zpět a znovu vpřed dají totéž', z.zpatky && z.lisi < 0, z.lisi < 0 ? '' : 'liší se od kroku ' + z.lisi);
over('znovu postavená scéna čísluje ryby stejně', z.cisla[0] == z.cisla[1], z.cisla.join(', '));
over('obří semeno nerozbije datum', z.datum.every(Number.isFinite), z.datum.join(', '));
process.exit(chyb ? 1 : 0);
