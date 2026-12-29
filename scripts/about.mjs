// Co o sobě útes říká v Menu: verze, commit sestavení, seznam změn, licence a podmínky.
// Všechno se bere z package.json, CHANGELOG.md, LICENSE, PODMINKY.md a PODMINKY.en.md, nic se tu nepíše ručně.
// Jména tlačítek a obrazovek jsou v src/texts.js.
import fs from 'fs';
import { execSync } from 'child_process';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');

function buildCommit() {
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
}

const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Jen to z Markdownu, co se v těch třech souborech objevuje: nadpisy, odrážky a odstavce; z odkazů zůstane text.
function toHtml(markdown) {
  const blocks = markdown
    .replace(/\r/g, '')
    .replace(/ \(\[(?:[0-9a-f]{7,}|#\d+)\]\([^)]*\)\)/g, '') // odkazy na commity a PR hráče nezajímají
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]{2}|`/g, '')
    .replace(/^\*(.+)\*$/gm, '$1') // celý odstavec kurzívou
    .split(/\n{2,}|\n(?=#|[*-] )/)
    .map((b) => b.trim())
    .filter((b) => b && !b.startsWith('# '));
  return blocks
    .map((b) => {
      const text = escape(b.replace(/^(#+|[*-]) +/, '').replace(/\s*\n\s*/g, ' '));
      if (b.startsWith('#')) return `<h4>${text}</h4>`;
      return /^[*-] /.test(b) ? `<ul><li>${text}</li></ul>` : `<p>${text}</p>`;
    })
    .join('')
    .replace(/<\/ul><ul>/g, '');
}

export const ABOUT = {
  verze: JSON.parse(read('package.json')).version,
  commit: buildCommit(),
  stranky: [
    { k: 'novinky', html: toHtml(read('CHANGELOG.md')) },
    { k: 'licence', html: toHtml(read('LICENSE')) },
    { k: 'podminky', html: toHtml(read('PODMINKY.md')), en: toHtml(read('PODMINKY.en.md')) },
  ],
};
