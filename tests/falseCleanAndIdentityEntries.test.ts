/**
 * Regression tests for the 2026-12-22 review. Each case failed on v0.2.0 (de4c8da) before
 * the fix, except the cases marked "control", which passed before and must keep passing.
 */
import { describe, it, expect } from '@jest/globals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as tc from '../src/torturedPhrasesDetection.js';

const { scanForTorturedPhrases, buildFirstWordIndex, getRiskLevel } = tc;
const dictionaryCoverage = (phrases: any[]) => (tc as any).dictionaryCoverage(phrases);
const dict = (phrases: any[]) => ({
  version: 't', lastUpdated: '', source: 't', sourceUrl: '', license: 't', totalPhrases: phrases.length, phrases,
});
const shipped = (): tc.TorturedPhrasesDictionary =>
  JSON.parse(readFileSync(join(process.cwd(), 'src', 'data', 'tortured-phrases.json'), 'utf-8'));

describe('an entry whose tortured form is its own correct form is never matched', () => {
  const D = dict([
    { tortured: 'diabetic retinopathy', correct: 'diabetic retinopathy (dr)' },
    { tortured: 'supervised learning', correct: 'supervised (machine) learning' },
    { tortured: 'traffic patterns', correct: '[network] traffic patterns' },
    { tortured: 'higher income levels', correct: 'higher-income levels' },
    { tortured: 'counterfeit consciousness', correct: 'artificial intelligence' },
    { tortured: 'iot (web of things)', correct: 'iot (internet of things)' },
    { tortured: 'transfer (move) learning', correct: 'transfer learning' },
  ]);
  it.each([
    'Screening for diabetic retinopathy was offered to all patients.',
    'In supervised learning the labels are known.',
    'We modelled traffic patterns in the network.',
    'Households with higher income levels saved more.',
  ])('standard term is not flagged: %s', (text) => {
    expect(scanForTorturedPhrases(text, D).map((m) => m.tortured)).toEqual([]);
  });
  it('control: a real tortured phrase is still flagged', () => {
    expect(scanForTorturedPhrases('They call it counterfeit consciousness.', D).map((m) => m.tortured))
      .toEqual(['counterfeit consciousness']);
  });
  it('control: an entry whose tortured part is the bracketed expansion is still flagged', () => {
    expect(scanForTorturedPhrases('The IoT (web of things) is growing.', D).map((m) => m.tortured)).toEqual(['iot (web of things)']);
    expect(scanForTorturedPhrases('We used transfer (move) learning.', D).map((m) => m.tortured)).toEqual(['transfer (move) learning']);
  });
  it('coverage lists the identity entries and leaves them out of indexed', () => {
    const cov = dictionaryCoverage(D.phrases);
    expect(cov.identity).toEqual(['diabetic retinopathy', 'supervised learning', 'traffic patterns', 'higher income levels']);
    expect(cov.indexed).toBe(3);
    expect(cov.indexed + cov.identity.length + cov.skippedSingleWord.length + cov.unmatchable.length).toBe(cov.total);
  });
  it('the shipped dictionary: the standard terms it listed as tortured are not flagged', () => {
    const d = shipped();
    const index = buildFirstWordIndex(d.phrases);
    const text = 'We used supervised learning, mutual information, linear programming and a bag of words model. ' +
      'Patients with diabetic retinopathy were excluded. Document frequency and perceived use were recorded.';
    expect(scanForTorturedPhrases(text, d, index).map((m) => m.tortured)).toEqual([]);
    const cov = dictionaryCoverage(d.phrases);
    expect(cov.identity.length).toBe(20);
    expect(cov.identity).toEqual(expect.arrayContaining(['supervised learning', 'mutual information', 'diabetic retinopathy', 'linear programming', 'benign tumor', 'benign cancer']));
    // one of the alternatives a slash offers on the correct side ("benign cancer/tumor")
    expect(scanForTorturedPhrases('A benign tumor was removed; a benign cancer is a contradiction.', d, index).map((m) => m.tortured)).toEqual([]);
    // Control: the count of real entries is unchanged apart from the identity ones.
    expect(cov.indexed).toBe(d.phrases.length - cov.identity.length);
  });
});

describe('a scan that cannot check anything throws', () => {
  it('a dictionary of single words only', () => {
    expect(() => scanForTorturedPhrases('alpha beta gamma', dict([{ tortured: 'alpha', correct: 'a' }, { tortured: 'beta', correct: 'b' }])))
      .toThrow(/nothing can be checked/);
  });
  it('a dictionary of malformed entries only', () => {
    expect(() => scanForTorturedPhrases('alpha beta', dict([{}, { tortured: '', correct: '' }]))).toThrow(/nothing can be checked/);
  });
  it('a dictionary of identity entries only', () => {
    expect(() => scanForTorturedPhrases('mutual information', dict([{ tortured: 'mutual information', correct: 'mutual information (mi)' }])))
      .toThrow(/nothing can be checked/);
  });
  it('a dictionary of whitelisted entries only', () => {
    expect(() => scanForTorturedPhrases('machine learning is used', dict([{ tortured: 'machine learning', correct: 'x y' }])))
      .toThrow(/nothing can be checked/);
  });
  it('control: one matchable entry is enough', () => {
    expect(scanForTorturedPhrases('alpha beta', dict([{ tortured: 'alpha', correct: 'a' }, { tortured: 'bosom peril', correct: 'breast cancer' }]))).toEqual([]);
  });
});

describe('an index built from another phrase list is refused', () => {
  const A = dict([{ tortured: 'bosom peril', correct: 'breast cancer' }]);
  const B = dict([{ tortured: 'counterfeit consciousness', correct: 'artificial intelligence' }]);
  it('index of A with dictionary B throws', () => {
    expect(() => scanForTorturedPhrases('counterfeit consciousness and bosom peril', B, buildFirstWordIndex(A.phrases)))
      .toThrow(/different phrase list/);
  });
  it('an index over part of the dictionary is accepted: a filtered list, a copy, equal entries', () => {
    const both = dict([{ tortured: 'bosom peril', correct: 'breast cancer' }, { tortured: 'counterfeit consciousness', correct: 'artificial intelligence' }]);
    const text = 'counterfeit consciousness and bosom peril';
    expect(scanForTorturedPhrases(text, both, buildFirstWordIndex(both.phrases.filter((p) => p.tortured !== 'bosom peril'))).map((m) => m.tortured))
      .toEqual(['counterfeit consciousness']);
    expect(scanForTorturedPhrases(text, both, buildFirstWordIndex(both.phrases.slice())).length).toBe(2);
    expect(scanForTorturedPhrases(text, both, buildFirstWordIndex(structuredClone(both.phrases))).length).toBe(2);
  });
  it('an index of the dictionary with entries added is accepted, and scans both', () => {
    const more = buildFirstWordIndex([...B.phrases, { tortured: 'zorble quux', correct: 'foo bar' }]);
    expect(scanForTorturedPhrases('counterfeit consciousness and zorble quux', B, more).map((m) => m.tortured))
      .toEqual(['counterfeit consciousness', 'zorble quux']);
  });
  it('control: index of B with dictionary B scans B', () => {
    expect(scanForTorturedPhrases('counterfeit consciousness and bosom peril', B, buildFirstWordIndex(B.phrases)).map((m) => m.tortured))
      .toEqual(['counterfeit consciousness']);
  });
});

describe('getRiskLevel refuses counts that cannot be real', () => {
  it.each([
    [2.5, undefined], [2.5, 1000], [10, 5], [3, 2.5], [5, Infinity],
  ])('getRiskLevel(%s, %s) is not_checked', (n, w) => {
    expect(getRiskLevel(n as number, w as number | undefined).level).toBe('not_checked');
  });
  it.each([
    [0, 5000, 'clean'], [0, undefined, 'clean'], [1, 100, 'low'], [3, 400, 'suspicious'], [6, 4000, 'high'], [9, undefined, 'high'],
  ])('control: getRiskLevel(%s, %s) is %s', (n, w, level) => {
    expect(getRiskLevel(n as number, w as number | undefined).level).toBe(level);
  });
});

describe('coverage reports how many entries can actually be reported', () => {
  it('effective leaves out duplicates and whitelisted entries', () => {
    const cov = dictionaryCoverage([
      { tortured: 'bosom peril', correct: 'breast cancer' },
      { tortured: 'bosom peril', correct: 'breast cancer' },
      { tortured: 'machine learning', correct: 'discriminative learning' },
      { tortured: 'single', correct: 's' },
    ]);
    expect(cov.indexed).toBe(3);
    expect(cov.effective).toBe(1);
  });
  it('the shipped dictionary: effective = indexed - whitelisted - duplicates', () => {
    const cov = dictionaryCoverage(shipped().phrases);
    expect(cov.effective).toBe(cov.indexed - cov.whitelisted.length - cov.duplicates.length);
    expect(cov.effective).toBeGreaterThan(7800);
  });
});

describe('match-dense text is scanned in linear time and gives the same matches', () => {
  const D = dict([
    { tortured: 'profound learning', correct: 'deep learning' },
    { tortured: 'profound learning model', correct: 'deep learning model' },
    { tortured: 'learning model', correct: 'learning model x' },
    { tortured: 'machine learning', correct: 'discriminative learning' },
    { tortured: 'learning pipeline', correct: 'training pipeline' },
  ]);
  it('control: overlap handling is unchanged (longest first, no overlapping report, whitelist covers its span)', () => {
    const text = 'A profound learning model and machine learning pipeline, then profound learning.';
    expect(scanForTorturedPhrases(text, D).map((m) => m.matchedText)).toEqual(['profound learning model', 'profound learning']);
  });
  it('40,000 matches are found in well under the quadratic time', () => {
    const text = 'This used profound learning today. '.repeat(40000);
    const t0 = Date.now();
    const n = scanForTorturedPhrases(text, D).length;
    const ms = Date.now() - t0;
    expect(n).toBe(40000);
    // v0.2.0 compared every match with every earlier one: 800 million comparisons here.
    expect(ms).toBeLessThan(20000);
  });
});
