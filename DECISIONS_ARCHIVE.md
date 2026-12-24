# DECISIONS_ARCHIVE.md: superseded entries, moved whole from DECISIONS.md

### #2 Row-level data file is allowed for this repo only [PENDING CP]
- 2026-12-12 · Proposed: commit one compact `src/data/orders.json` (about 100k order-item rows, dictionary-encoded, under 3 MB gzipped, size to be measured). Amends P1's "no data in git" for this repo.
- Why: the browser must filter rows, so aggregates cannot do click-to-cross-filter. Raw CSVs never enter git.
- Rule: no raw files, no geolocation, no personal ids (customer and seller ids are replaced by codes).
