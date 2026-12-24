# DECISIONS_ARCHIVE.md: superseded entries, moved whole from DECISIONS.md

### #2 Row-level data file is allowed for this repo only [PENDING CP]
- 2026-12-12 · Proposed: commit one compact `src/data/orders.json` (about 100k order-item rows, dictionary-encoded, under 3 MB gzipped, size to be measured). Amends P1's "no data in git" for this repo.
- Why: the browser must filter rows, so aggregates cannot do click-to-cross-filter. Raw CSVs never enter git.
- Rule: no raw files, no geolocation, no personal ids (customer and seller ids are replaced by codes).

### #48 State map sits above the "More Operations charts" placeholder (CP, 2026-12-16; refines #47)
- CP (screenshot): on Operations, swap the two cards so "Where revenue comes from (by state)" comes before the "More Operations charts arrive in Milestone 6" card. Done in `src/pages/operations.astro` (move only, no logic change). The placeholder is now the last card, which is where new Milestone 6 charts will land.
- Publish plan: proposed to CP, not yet approved (see the thread). No data committed, hub untouched.

### #55 Finance: category distribution and first-time against repeat (CP picked, 2026-12-24; under #53)
- "Monthly revenue distribution by category" replaces "Price band mix over time": a heat table (top 10 categories each month, the rest in Other) with share trends (top 9 overall plus Other) beside it.
- First-time against repeat: stacked bars by month beside a donut with revenue, orders and average order value for the period.
- New item-level column `orep` (the order's repeat flag on every item row), so revenue counts all of an order's items. Needs a data rebuild.
- CP first wrote "#2" and "#4", which was wrongly read as the repeat set (trend panels and tiles); corrected the same day.
