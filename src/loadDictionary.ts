import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TorturedPhrasesDictionary } from './torturedPhrasesDetection.js';

// Lazy __dirname resolution to avoid import.meta.url at module level
// (matches the referencecheck/beallsList.ts pattern; keeps Jest happy).
let _cachedDirname: string | null = null;
function getDirname(): string {
  if (!_cachedDirname) {
    _cachedDirname = dirname(fileURLToPath(import.meta.url));
  }
  return _cachedDirname;
}

let cachedDictionary: TorturedPhrasesDictionary | null = null;

/**
 * Load the bundled PPS tortured-phrases dictionary (cached after first load).
 * Resolves `dist/data/tortured-phrases.json` relative to the compiled module.
 * The dictionary is copied into dist/data/ by the `copy-data` build step.
 */
export function loadDictionary(): TorturedPhrasesDictionary {
  if (cachedDictionary) return cachedDictionary;
  // Compiled module sits at dist/loadDictionary.js; the bundled dataset is
  // copied to dist/data/tortured-phrases.json by the copy-data build step.
  const dataPath = join(getDirname(), 'data', 'tortured-phrases.json');
  const raw = readFileSync(dataPath, 'utf-8');
  cachedDictionary = validateDictionary(JSON.parse(raw), dataPath);
  return cachedDictionary;
}

/**
 * The bundled file is checked before it is cached: a truncated or corrupted copy must fail
 * here, by name, and not later as a scan that finds nothing. The result is frozen, since
 * every caller in the process shares it: a caller that pushed to or sorted `phrases` used to
 * change every later scan.
 */
export function validateDictionary(parsed: unknown, dataPath: string): TorturedPhrasesDictionary {
  const d = parsed as TorturedPhrasesDictionary;
  if (!d || typeof d !== 'object' || !Array.isArray(d.phrases) || d.phrases.length === 0) {
    throw new Error(`loadDictionary: ${dataPath} holds no phrase list`);
  }
  for (const p of d.phrases) {
    if (!p || typeof p.tortured !== 'string' || typeof p.correct !== 'string' || !p.tortured.trim()) {
      throw new Error(`loadDictionary: ${dataPath} holds an entry without a tortured and a correct form`);
    }
    Object.freeze(p);
  }
  if (typeof d.totalPhrases === 'number' && d.totalPhrases !== d.phrases.length) {
    throw new Error(`loadDictionary: ${dataPath} declares ${d.totalPhrases} phrases and holds ${d.phrases.length}`);
  }
  Object.freeze(d.phrases);
  return Object.freeze(d);
}
