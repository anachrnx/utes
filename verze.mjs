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
const cast=(nazev,obsah)=>`<details><summary>${nazev}</summary><div>${obsah}</div></details>`;

export const O_APLIKACI=`<hr><small id="p_verze">Útes ${VERZE}${commit?` · sestavení ${commit}`:''}</small>`
 +cast('Co je nového',html(cti('CHANGELOG.md')))
 +cast('Licence',html(cti('LICENSE')))
 +cast('Podmínky a soukromí',html(cti('PODMINKY.md')));
