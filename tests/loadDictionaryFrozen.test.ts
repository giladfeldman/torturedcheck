/**
 * The bundled dictionary is shared by every caller in the process, so it is frozen
 * (2026-12-22 review). Reads src/data through the same validation the loader applies.
 */
import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateDictionary } from '../src/loadDictionary.js';

const raw = () => JSON.parse(readFileSync(join(process.cwd(), 'src', 'data', 'tortured-phrases.json'), 'utf-8'));

describe('the loaded dictionary is validated and frozen', () => {
  it('a caller cannot add to or change the shared phrase list', () => {
    const d = validateDictionary(raw(), 'test');
    expect(() => (d.phrases as any).push({ tortured: 'zzz yyy', correct: 'x' })).toThrow(TypeError);
    expect(() => { (d.phrases[0] as any).correct = 'changed'; }).toThrow(TypeError);
    expect(d.phrases.length).toBe(7942);
  });
  it('a truncated file fails at load, by name', () => {
    const cut = raw(); cut.phrases = cut.phrases.slice(0, 100);
    expect(() => validateDictionary(cut, 'cut.json')).toThrow(/declares 7942 phrases and holds 100/);
  });
  it('a file without a phrase list, or with a malformed entry, fails at load', () => {
    expect(() => validateDictionary({ version: 'x' }, 'x.json')).toThrow(/no phrase list/);
    expect(() => validateDictionary({ phrases: [{ tortured: 'a b' }] }, 'x.json')).toThrow(/without a tortured and a correct form/);
  });
});
