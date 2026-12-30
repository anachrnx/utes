// What the reef says about itself in the Menu: version, build commit, changelog, licence and terms.
// Everything comes from package.json, CHANGELOG.md, LICENSE, TERMS.cs.md and TERMS.en.md, nothing is written here by hand.
// The names of buttons and screens are in src/texts.js.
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

// Only the Markdown that appears in those files: headings, bullets and paragraphs; links keep just their text.
function toHtml(markdown) {
  const blocks = markdown
    .replace(/\r/g, '')
    .replace(/ \(\[(?:[0-9a-f]{7,}|#\d+)\]\([^)]*\)\)/g, '') // players do not care about links to commits and PRs
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]{2}|`/g, '')
    .replace(/^\*(.+)\*$/gm, '$1') // a whole paragraph in italics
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
  version: JSON.parse(read('package.json')).version,
  commit: buildCommit(),
  pages: [
    { k: 'news', html: toHtml(read('CHANGELOG.md')) },
    { k: 'licence', html: toHtml(read('LICENSE')) },
    { k: 'conditions', html: toHtml(read('TERMS.cs.md')), en: toHtml(read('TERMS.en.md')) },
  ],
};
