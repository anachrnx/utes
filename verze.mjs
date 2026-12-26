// Co o sobě útes říká v Menu: verzi, ze kterého commitu je sestavený, seznam změn, licenci a podmínky.
// Všechno se bere z package.json, CHANGELOG.md, LICENSE a PODMINKY.md, nic se tu nepíše ručně.
import fs from'fs';import{execSync}from'child_process';
const cti=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8');
export const VERZE=JSON.parse(cti('package.json')).version;
let commit='';try{commit=execSync('git rev-parse --short HEAD',{cwd:new URL('.',import.meta.url),stdio:['ignore','pipe','ignore']}).toString().trim()}catch(e){}

const bezpecne=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
// jen to z Markdownu, co se v těch třech souborech objevuje: nadpisy, odrážky a odstavce; z odkazů zůstane text
const html=md=>md.replace(/\r/g,'').replace(/ \(\[[0-9a-f]{7,}\]\([^)]*\)\)/g,'').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/[*_`]{2}|`/g,'')
 .split(/\n{2,}|\n(?=#|[*-] )/).map(b=>b.trim()).filter(b=>b&&!/^# /.test(b)).map(b=>{const t=bezpecne(b.replace(/^(#+|[*-]) +/,'').replace(/\s*\n\s*/g,' '));
  return/^#/.test(b)?`<h4>${t}</h4>`:/^[*-] /.test(b)?`<ul><li>${t}</li></ul>`:`<p>${t}</p>`}).join('').replace(/<\/ul><ul>/g,'');
// nahoře v Menu verze a tři tlačítka, každé otevře vlastní obrazovku místo Menu
const STRANKY=[['novinky','Co je nového','CHANGELOG.md'],['licence','Licence','LICENSE'],['podminky','Podmínky','PODMINKY.md']];

export const O_APLIKACI={
 nahore:`<div id="p_verze"><b>Útes ${VERZE}</b>${commit?`<small>sestavení ${commit}</small>`:''}</div><div class="n">${STRANKY.map(([k,n])=>`<button data-s="s_${k}">${n}</button>`).join('')}</div>`,
 stranky:STRANKY.map(([k,n,f])=>`<div class="s" id="s_${k}" hidden><button data-s="pd">‹ Zpět</button><h3>${n}</h3>${html(cti(f))}</div>`).join('')};
