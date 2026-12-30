// Texts from src/texts.js and the local *_TEXTS tables for the build, and a check that every language has everything: a missing translation fails the build.
import fs from 'fs';
import vm from 'vm';

const SRC = new URL('../src/', import.meta.url);
const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const code = read('src/texts.js');
export const { TEXTS, chooseLang } = vm.runInNewContext(code + ';({ TEXTS, chooseLang })', {});

const forms = (v) => (typeof v == 'string' ? [v] : Object.values(v));
const values = (v) =>
  [
    ...new Set(
      forms(v)
        .join(' ')
        .match(/\{\w+\}/g),
    ),
  ]
    .sort()
    .join();

export function checkTexts(texts = TEXTS) {
  const errors = [],
    languages = Object.keys(texts),
    keys = [...new Set(languages.flatMap((l) => Object.keys(texts[l])))];
  for (const k of keys) {
    for (const l of languages) {
      const v = texts[l][k];
      if (v === undefined || forms(v).some((t) => !t.trim())) errors.push(`${l}: missing ${k}`);
      else if (typeof v != 'string') {
        const need = new Intl.PluralRules(l).resolvedOptions().pluralCategories;
        for (const c of need) if (!v[c]) errors.push(`${l}: ${k} has no form ${c}`);
      }
    }
    if (languages.every((l) => texts[l][k] !== undefined))
      if (new Set(languages.map((l) => values(texts[l][k]))).size > 1) errors.push(`${k}: different {values}`);
  }
  // keys the code asks for: those written whole and those built from ids in the atlas
  const used = new Set();
  for (const f of fs.readdirSync(SRC))
    for (const [, k] of read('src/' + f).matchAll(/\btx\(\s*'([\w.]+)'\s*[,)]/g)) used.add(k);
  for (const [, k] of read('src/atlas.js').matchAll(/^ {8}k: '(\w+)'/gm))
    for (const n of [`species.${k}`, `atlas.${k}.text`, `atlas.${k}.size`, `atlas.${k}.food`]) used.add(n);
  for (const k of used) if (!keys.includes(k)) errors.push('missing key ' + k);
  if (errors.length) throw Error('texts:\n' + errors.join('\n'));
}

// the end of an object literal that starts at start (the character {); it also counts brackets in templates and strings
function objectEnd(code, start) {
  let i = start,
    depth = 0;
  const stringLit = (q) => {
      i++;
      while (i < code.length) {
        if (code[i] == '\\') i += 2;
        else if (code[i] == q) return i++;
        else i++;
      }
      throw Error('missing end of string');
    },
    template = () => {
      i++;
      while (i < code.length) {
        if (code[i] == '\\') i += 2;
        else if (code[i] == '`') return i++;
        else if (code[i] == '$' && code[i + 1] == '{') {
          i += 2;
          let d = 1;
          while (d) {
            const c = code[i];
            if (c === undefined) throw Error('missing end of template');
            if (c == "'" || c == '"') stringLit(c);
            else if (c == '`') template();
            else if (c == '/' && code[i + 1] == '/') while (i < code.length && code[i] != '\n') i++;
            else if (c == '/' && code[i + 1] == '*') {
              i += 2;
              while (i < code.length && !(code[i] == '*' && code[i + 1] == '/')) i++;
              i += 2;
            } else {
              if (c == '{') d++;
              else if (c == '}') d--;
              i++;
            }
          }
        } else i++;
      }
      throw Error('missing end of template');
    };
  while (i < code.length) {
    const c = code[i];
    if (c == "'" || c == '"') stringLit(c);
    else if (c == '`') template();
    else if (c == '/' && code[i + 1] == '/') while (i < code.length && code[i] != '\n') i++;
    else if (c == '/' && code[i + 1] == '*') {
      i += 2;
      while (i < code.length && !(code[i] == '*' && code[i + 1] == '/')) i++;
      i += 2;
    } else {
      if (c == '{') depth++;
      else if (c == '}' && --depth == 0) return i + 1;
      i++;
    }
  }
  throw Error('missing end of object');
}

// finds every const/let/var NAME_TEXTS = { ... } in the code and reads it without running the rest of the file
export function tablesInCode(code) {
  const out = [];
  for (const m of code.matchAll(/\b(?:const|let|var)\s+(\w+_TEXTS)\s*=\s*\{/g)) {
    const from = m.index + m[0].length - 1,
      to = objectEnd(code, from);
    out.push({ name: m[1], table: vm.runInNewContext('(' + code.slice(from, to) + ')', {}) });
  }
  return out;
}

const isObject = (v) => v && typeof v == 'object' && !Array.isArray(v),
  placeholder = (s) =>
    [...new Set(s.match(/\{\w+\}/g))].sort().join();

function checkNode(u, where, errors) {
  if (typeof u == 'string') {
    if (!u.trim()) errors.push(`${where}: empty text`);
  } else if (typeof u == 'function') {
    if (!u.toString().trim()) errors.push(`${where}: empty function`);
  } else if (isObject(u)) {
    if (!Object.keys(u).length) errors.push(`${where}: empty object`);
    for (const k of Object.keys(u)) checkNode(u[k], `${where}.${k}`, errors);
  } else errors.push(`${where}: unexpected value`);
}

function compareNode(a, b, where, errors) {
  if (typeof a == 'string') {
    if (typeof b != 'string') return void errors.push(`${where}: should be a text`);
    if (!b.trim()) errors.push(`${where}: empty text`);
    if (placeholder(a) != placeholder(b)) errors.push(`${where}: different {values}`);
  } else if (typeof a == 'function') {
    if (typeof b != 'function') errors.push(`${where}: should be a function`);
  } else if (isObject(a)) {
    if (!isObject(b)) return void errors.push(`${where}: should be an object`);
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])];
    for (const k of keys) {
      if (!(k in b)) errors.push(`${where}.${k}: missing`);
      else if (!(k in a)) errors.push(`${where}.${k}: extra`);
      else compareNode(a[k], b[k], `${where}.${k}`, errors);
    }
  } else if (typeof b != typeof a) errors.push(`${where}: different type`);
}

export function checkLocalTexts(fileList) {
  const sources =
      fileList || Object.fromEntries(fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).map((f) => [f, read('src/' + f)])),
    errors = [];
  for (const [f, code] of Object.entries(sources)) {
    let tables;
    try {
      tables = tablesInCode(code);
    } catch (e) {
      errors.push(`${f}: ${e.message}`);
      continue;
    }
    for (const { name, table } of tables) {
      if (!isObject(table)) {
        errors.push(`${name}: is not an object`);
        continue;
      }
      for (const l of ['cs', 'en']) if (!isObject(table[l])) errors.push(`${name}: missing language ${l}`);
      if (!isObject(table.cs)) continue;
      checkNode(table.cs, `${name}.cs`, errors);
      for (const l of Object.keys(table)) {
        if (l == 'cs') continue;
        if (!isObject(table[l])) {
          if (l != 'en') errors.push(`${name}.${l}: is not an object`);
          continue;
        }
        compareNode(table.cs, table[l], `${name}.${l}`, errors);
      }
    }
  }
  if (errors.length) throw Error('local texts:\n' + errors.join('\n'));
}
