// Před nasazením: soubory existují, skript jde přeložit a do webu se nedostalo osobní nastavení.
import fs from'fs';import vm from'vm';
const w=process.argv[2]||'web',s=fs.readFileSync(w+'/index.html','utf8');
for(const f of['data0.js','data1.js','data2.js'])if(!(fs.statSync(`${w}/${f}`).size>1e6))throw Error(f+' je podezřele malý');
const k=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];if(k.length!=1)throw Error('čekám právě jeden vložený skript, je jich '+k.length);
new vm.Script(k[0][1],{filename:'index.html'});
if(/"misto"\s*:/.test(s))throw Error('ve webu je osobní poloha');
const v=JSON.parse(fs.readFileSync('package.json')).version;if(!s.includes(`<meta name="version" content="${v}">`))throw Error('ve webu chybí verze '+v);
console.log('v pořádku, verze '+v);
