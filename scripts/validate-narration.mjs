// Check of the film narration: data/narration/narration.json and its files. An error in the files stops the build,
// a subtitle without a recording (and the other way round) is only a warning for now, while the film is still being written scene by scene (issue #110).
import fs from 'fs';
import path from 'path';

export const NARRATION_DIR = 'data/narration';
export const LANGUAGES = ['cs', 'en'];
export const SOURCE_KINDS = ['synthetic', 'author'];
export const LANGUAGE_LIMIT = 3e6; // bytes of recordings of one language together
export const ID_TO_FILE = (language, id) => `${language}/${String(id).padStart(2, '0')}.m4a`;

// Origin of a recording on the line: older lines without a source field come from synthesis (#110)
export const recordingSource = (row, language) =>
  !row || typeof row[language] != 'string' ? null : row.source?.[language] ?? 'synthetic';

// Subtitles wrap with a new line character in the script file, a recording is one sentence without wrapping
export const normalizePose = (t) =>
  String(t ?? '')
    .replace(/\s+/g, ' ')
    .trim();

// Fixed film lines in the order of the main film (the script outside the pilot goes first), with the shot and the length of the subtitle on screen.
// A sentence with {N} is not recorded, its number varies.
export function filmReplicas(file) {
  const found = [];
  const add = (obj, key, meta) => {
    const v = obj?.[key];
    if (!v || typeof v != 'object') return;
    const cs = normalizePose(v.cs),
      en = normalizePose(v.en);
    if ((!cs && !en) || (cs + en).includes('{N}')) return;
    const seconds = Number(obj.seconds ?? meta.seconds ?? 0);
    const from = Number(obj.subtitleFrom ?? 0);
    const to = Number(obj.subtitleTo ?? seconds);
    const lasting = Math.max(0, Math.round((to - from) * 100) / 100);
    found.push({
      cs,
      en,
      csText: String(v.cs ?? '').trim(),
      enText: String(v.en ?? '').trim(),
      script: meta.script,
      scene: meta.scene,
      shot: meta.shot,
      shotKey: key == 'subtitleNoReef' ? `${meta.shotKey}.withoutReef` : meta.shotKey,
      backup: !!meta.backup,
      withoutReef: key == 'subtitleNoReef',
      seconds,
      lasting,
    });
  };
  const scripts = Array.isArray(file?.scripts) ? [...file.scripts] : [];
  // The main film (one-day) goes before the pilot, so that the lines follow the order of the film
  scripts.sort((a, b) => (a?.id == 'pilot') - (b?.id == 'pilot'));
  for (const sc of scripts) {
    for (const sceneItem of sc?.scenes || []) {
      const scene = {
        id: sceneItem?.id || '',
        cs: normalizePose(sceneItem?.title?.cs || sceneItem?.title || sceneItem?.id || ''),
        en: normalizePose(sceneItem?.title?.en || sceneItem?.title || sceneItem?.id || ''),
      };
      for (const z of sceneItem?.shots || []) {
        const basis = { script: sc?.id || '', scene, shot: z?.id || '', shotKey: z?.id || '', seconds: z?.seconds || 0 };
        add(z, 'subtitle', basis);
        add(z, 'subtitleNoReef', basis);
        if (z?.wait?.backup) {
          const fallback = {
            ...basis,
            shot: `${z?.id || ''} (fallback)`,
            shotKey: `${z?.id || ''}.backup`,
            backup: true,
            seconds: z.wait.backup.seconds ?? z?.seconds ?? 0,
          };
          add(z.wait.backup, 'subtitle', fallback);
          add(z.wait.backup, 'subtitleNoReef', fallback);
        }
      }
    }
  }
  return found.filter((t, i) => found.findIndex((u) => u.cs == t.cs && u.en == t.en) == i);
}

// Fixed film subtitles (Czech and English together); a sentence with {N} is not recorded, its number varies
export function filmSubtitles(file) {
  return filmReplicas(file).map(({ cs, en }) => ({ cs, en }));
}

const error = (where, what) => {
  throw Error(`film narration, ${where}: ${what}`);
};

// Returns a list of warnings; errors in the files are thrown as an exception. A line may have a recording in one language only.
export function checkNarration(narration, scripts, folder = NARRATION_DIR) {
  if (!narration || typeof narration != 'object' || !Array.isArray(narration.rows) || !narration.rows.length)
    error('narration.json', 'the field rows is missing or empty');
  const id = new Set();
  const byteCount = Object.fromEntries(LANGUAGES.map((j) => [j, 0]));
  narration.rows.forEach((r, i) => {
    const where = `rows[${i}]`;
    if (!Number.isInteger(r.id) || r.id < 0) error(where, 'id must be an integer from 0');
    if (id.has(r.id)) error(where, `duplicate id ${r.id}`);
    id.add(r.id);
    if (r.source !== undefined && (!r.source || typeof r.source != 'object' || Array.isArray(r.source)))
      error(`${where}.source`, 'source must be an object with languages');
    let langCount = 0;
    for (const j of LANGUAGES) {
      if (r[j] === undefined) {
        if (r.source && r.source[j] !== undefined) error(`${where}.source.${j}`, 'source for a missing language');
        continue;
      }
      langCount++;
      if (typeof r[j] != 'string' || !normalizePose(r[j]) || r[j] != normalizePose(r[j]))
        error(`${where}.${j}`, 'the text must not be empty, must be without a line break and must not have spaces at the ends');
      if (r.source && r.source[j] !== undefined && !SOURCE_KINDS.includes(r.source[j]))
        error(`${where}.source.${j}`, `unknown source "${r.source[j]}" (allowed: ${SOURCE_KINDS.join(', ')})`);
      const f = path.join(folder, ID_TO_FILE(j, r.id));
      if (!fs.existsSync(f)) error(where, `missing file ${f}`);
      const size = fs.statSync(f).size;
      if (size < 1000) error(where, `${f} is empty or damaged (${size} B)`);
      byteCount[j] += size;
    }
    if (!langCount) error(where, 'a line must have a recording in at least one language');
  });
  for (const j of LANGUAGES)
    if (byteCount[j] > LANGUAGE_LIMIT) error(j, `recordings have ${byteCount[j]} B, limit is ${LANGUAGE_LIMIT} B per language`);

  const warnings = [];
  const subtitles = filmSubtitles(scripts);
  for (const t of subtitles) {
    const missing = LANGUAGES.filter((j) => t[j] && !narration.rows.some((r) => r[j] == t[j]));
    if (missing.length == LANGUAGES.length) warnings.push(`subtitle without a recording: "${t.cs || t.en}"`);
    else for (const j of missing) warnings.push(`subtitle without a recording (${j}): "${t[j]}"`);
  }
  for (const r of narration.rows) {
    const present = LANGUAGES.filter((j) => r[j]);
    const orphans = present.filter((j) => !subtitles.some((t) => t[j] == r[j]));
    if (orphans.length && orphans.length == present.length)
      warnings.push(`recording without a subtitle (did the text in the film change?): "${r.cs || r.en}"`);
    else for (const j of orphans) warnings.push(`recording without a subtitle (${j}, did the text in the film change?): "${r[j]}"`);
  }
  return warnings;
}
