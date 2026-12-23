# Changelog

## 0.3.0 — 2026-12-23

Found by an outside review of 0.2.0 (2026-12-22). Each item is pinned by a test that failed on 0.2.0
(`tests/falseCleanAndIdentityEntries.test.ts`, `tests/loadDictionaryFrozen.test.ts`).

### Fixed
- **Standard terms are no longer flagged.** 20 entries of the bundled dictionary have a tortured form
  that is their own correct form once a bracketed part is dropped, or one of the alternatives a
  slash offers there (`benign tumor` for `benign cancer/tumor`; `diabetic retinopathy` for
  `diabetic retinopathy (dr)`, `supervised learning` for `supervised (machine) learning`, `mutual
  information`, `linear programming`, `bag of words`, `traffic patterns`, and others). They were matched,
  so ordinary text was reported as a synonym-replaced version of the same words: on 80 open-access
  papers, 7 of 13 flags were of this kind. They are now left out of the index and listed in
  `dictionaryCoverage().identity`.
- **A dictionary with no matchable entry throws.** Single-word or malformed entries only used to give an
  empty index and `[]`, which reads as "nothing found".
- **An index built from another phrase list is refused.** `scanForTorturedPhrases(text, B, indexOfA)`
  scanned A and reported A's corrections; it now throws. An index of part of the dictionary (a filtered
  list) and an index of the dictionary with entries added are accepted.
- **`getRiskLevel` returns `not_checked` for counts that cannot be real**: a fractional match or word
  count, an infinite word count, or more matches than words (density above 1,000 per 1,000 words).
- **`loadDictionary` checks the bundled file and returns it frozen.** A truncated file fails at load, by
  name; a caller that pushed to the shared `phrases` array used to change every later scan in the process.
  **Such a caller now gets a `TypeError`: copy the list first (`[...loadDictionary().phrases, extra]`).**
- **Match-dense text is scanned in linear time.** Every candidate was compared with every earlier
  match; 0.37 MB of text with 3,200 matches took 2.5 s. The matches are the same.

### Added
- `DictionaryCoverage.identity` and `DictionaryCoverage.effective` (entries that can actually be
  reported: `indexed` minus whitelisted and duplicate entries).

### Documented, not changed
- The risk level counts occurrences, so one repeated legitimate term can give `high`; text in another
  language reads `clean`; reference lists and quoted examples are scanned like body text (README,
  Limitations).

## 0.2.0 — 2026-11-18

**Class sweep: one phrase, one reading, and positions in your own text.** This is a deliberate
behaviour change. Each item below is pinned by `tests/parityMatrix.test.ts`, which failed on 0.1.3
(181 of its 293 cells).

### Changed
- **Match positions are in the text you pass in.** `offset` and `length` used to be positions in the
  normalized text, so they drifted by every collapsed whitespace run, line break and ligature before
  the match; a consumer highlighting the document marked the wrong characters. Now
  `text.slice(offset, offset + length)` is the phrase as written, and `context` is taken from your text.
- **The dictionary and the text are read by one tokenizer.** Before, the text tokenizer kept only
  `[a-z]` letters, while dictionary entries were split on spaces and trimmed of non-letters. So entries
  written with a number, a digit inside a word, a slash or brackets (`walk 2020`, `f1-score`) never
  matched, and an entry such as `1/3-birthday party` was cut to `birthday party` and matched ordinary
  prose. Now every non-whitelisted entry of the bundled dictionary is found in a sentence of its own.
- **Equivalent shapes read the same.** Hyphenated, spaced and Unicode-hyphen forms (`man-made`,
  `man made`, `man‐made`), line breaks and double or non-breaking spaces, curly or straight apostrophes,
  and PDF ligatures (`ﬂuffy`) now give one match. `tokenize` treats a hyphen as a word separator
  (`self-organizing` is two words), so the word count it gives is slightly higher than before.
- **Word boundaries are enforced.** A match may not start inside a hyphenated compound
  (`self-regulated learning` is not the entry `regulated learning`), and the text between its words
  must match the entry's separators (no match across a full stop, slash or bracket the entry lacks).
- **`getRiskLevel(0, 0)` is `not_checked`, not `clean`.** A caller that passes a word count of 0 (an
  empty or failed text extraction), or `NaN`, no longer receives an all-clear. Calls without a word
  count keep their meaning. The README example counts words with `tokenize(normalizeText(text))`, so an
  empty text gives 0 (its old `text.split(/\s+/).length` gave 1 and so `clean`).
- **Shapes found by a second-model review** (each pinned by a test that failed before the fix): accents
  written as a letter plus a combining mark read like the precomposed letter; soft hyphens and zero-width
  characters inside a word are ignored; quotation marks between the words count as a space
  (`counterfeit "consciousness"`); a phrase after an en or em dash (`AI—fluffy logic`) is matched, since
  only a true hyphen makes a compound; the last word may carry a footnote number glued on by extraction
  (`consciousness12`, `consciousness¹`) or a possessive (`brainpower's`). The glued-number, zero-width and
  quotation-mark shapes were read by 0.1.3 and lost in an earlier draft of this release.
- `context` never cuts a surrogate pair (an emoji or mathematical letter) in half.
- **Shapes found by a second review of those fixes** (each reproduced, then pinned by a test that failed
  before the fix; 18 cells): an acute accent used as an apostrophe (`dulbecco´s`) read as a space;
  left-to-right and right-to-left marks and other invisible format characters split a word or a gap
  (a false clean); an accent written after the last letter fell outside the reported span; a phrase
  was matched across a paragraph break, an em dash or a spaced en dash.
- **A scan that could not run is no longer reported as clean.** `scanForTorturedPhrases` throws when
  `text` is not a string or the dictionary has no phrases (it returned no matches), and
  `getRiskLevel` gives `not_checked` for a match count that is NaN, infinite or negative (it gave
  `high` or `low`). **Callers that passed an empty dictionary now get an error.**
- The README's "How to cite" paragraph named version 0.1.2; it now points at the maintained citation.
- Dependencies: `npm audit fix` (no vulnerabilities in what the package installs; 3 moderate ones remain
  in development tools only).

### Added
- `matchedText` on each match: the phrase exactly as written.
- `normalizeWithMap(text)`: the normalisation plus the map back to the original characters.
- `dictionaryCoverage(phrases)` and the `DictionaryCoverage` type: what the scanner can and cannot see
  of a dictionary (indexed, single-word, unmatchable, whitelisted, and `duplicates`: entries that read
  exactly like an earlier entry).

### Licence
- Licensed AGPL-3.0-only, with citation metadata (changed after 0.1.3, first tagged here).

### Corpus check
Before/after scan of 8,773 full-text psychology articles (0.1.3 vs 0.2.0, same dictionary):
- Matches 955 -> 861. Reported positions point at the phrase as written in 0 of 955 matches before and
  861 of 861 after.
- Dictionary entries the scanner can reach: 7,916 -> 7,936 of 7,942 multi-word entries (the 6 left are
  whitelisted on purpose).
- Lost 122, all false matches in 0.1.3: entries whose digits or punctuation were stripped
  ("1/3-birthday party" read as "birthday party", 30; "center i7", 9; "preserved at 9.5", 9) and
  matches that crossed a comma, colon, bracket or slash ("education (16.8%), information",
  "green: money", "census.gov/.../education/data").
- Gained 28: hyphenated or line-broken forms the old reader missed ("search-engine", "speech-processing",
  "bag-of-words", "PC-assisted") and one possessive ("mutual information's"). One gain crosses a table
  line break ("exchange / Work").
- Kept as in 0.1.3: `computer-based "intelligence test"` still matches the entry `computer-based
  intelligence`, because quotation marks between words count as a space (see Limitations in the README).
- Risk level changed for 110 articles.
- The second-review fixes alone (measured against the build before them): 0 gained, 6 lost, all false
  matches across a blank line: five read "P esteem" from an "ACCEPTED MANUSCRIPT" watermark printed
  inside "self- ... esteem", one joined two table cells ("dispersed" / "age"). Risk level changed for 4
  articles (each low -> clean).

## 0.1.3 — 2026-09-30

**No behavioural change.** Documentation, tooling and source comments only.

### Added
- A full README covering the scientific basis (by DOI), a runnable quickstart, the API
  and types, the risk-level rules, the whitelist, and the limitations. The limitations
  include that 7 of the 7,942 dictionary entries are never indexed and 15 more can never
  match, and that match offsets refer to the normalized text.
- `scripts/check-docs-coverage.mjs`, a documentation-drift gate. It derives the public
  surface from `src/index.ts` with the TypeScript compiler API and fails on any
  undocumented token or on a version mismatch between `package.json`, `CHANGELOG.md`,
  `CITATION.cff` and the README install pin. It also builds the package and runs the
  README quickstart. `tests/docsCoverageGate.test.ts` pins the gate two-sided, and it
  runs as part of `npm test`.
- `CITATION.cff` and `CONTRIBUTING.md`.

### Fixed
- The README install example pinned `v0.1.1` instead of the current tag.

## 0.1.2 — 2026-09-11

**No behavioural change.** A documentation and naming release, tagged so that
consumers pinning by tag can install the current tree: three commits had
accumulated past v0.1.1 and were therefore invisible to anyone installing by
tag, which is what the fleet identity gate flags.

Measured before tagging: **0 non-comment lines changed in `src/`** across
`v0.1.1..HEAD` — the whole diff is comments, README and CHANGELOG prose.
Build clean, 1 suite / 37 tests passed.

### Changed
- The platform is referred to by its product name throughout, and local
  filesystem paths are no longer named in comments or docs.
- `DOWNSTREAM.md` records Scimeto as a downstream consumer.
- The distribution model is stated explicitly; a stale version claim is gone.

## 0.1.1 — 2026-06-08

Precision-first hardening (via the platform's hardening workflow). Verified against the
known-legitimate Scimeto corpus (6 real published papers, 74k words):
**0 false positives** both before and after — the existing `PHRASE_WHITELIST`
already held the line; this release locks that in and extends it for the
psych/neuro/medicine audience.

### Added
- **Whitelist regression coverage.** Before this release the `PHRASE_WHITELIST`
  precision guard had **zero** test coverage — deleting the
  `PHRASE_WHITELIST.has(...)` check still passed all 30 tests, so the guard could
  regress silently. New tests assert that whitelisted phrases are not flagged
  and that a genuine tortured phrase still fires (recall preserved). (+7 tests,
  30 → 37.)
- **Four domain terms added to `PHRASE_WHITELIST`**: `brain organization`,
  `feedback processing`, `facial expression processing`, `malignant growth`.
  Each is a PPS dictionary "tortured" entry but is also ordinary scientific prose
  in psychology / neuroscience / medicine (Scimeto's core audience), where
  it is an implausible paraphrase target. Whitelisting them prevents false
  accusations on legitimate papers at near-zero recall cost.

### Notes
- Deliberately **not** whitelisted (left detectable; add reactively on a real
  false-positive report): `component extraction` / `grouping methods` (legitimate
  PCA / cluster-analysis terms, and used as positive detection fixtures), plus
  `supply chain control`, `place of interest`, `area unit`, `vital determinant`,
  `information mining` (genuinely ambiguous or outside the core audience).

## 0.1.0

- Initial behavior-preserving extraction from the Scimeto platform.
