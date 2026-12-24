# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-24 PT · Milestone 6 (Finance and Operations). PR open for CP to check.

## 1. Current objective
Rebuild plan (#37) complete once this PR is merged (#53).

## 2. Recently modified files
`src/scripts/{finance,opscharts}.ts`, `src/lib/{measures,dropdowns,charts,store}.ts`, `src/pages/{finance,operations}.astro`, `src/components/{Shell,Filters}.astro`, `etl/{build,schema,export}.py`, `datasets/olist.yml`.

## 3. Active bugs / blockers
- Data rebuild needed for the same-state chart and all-item late revenue: `python -m etl build --kaggle`, then commit `src/data/`.
- CP to confirm: compare definitions (#40), default last full month (#42), band edges (#51, #52).
- PR 5 (old STATE.md update) is stale and conflicting; close it.

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43). Nothing touches the live site without CP's approval. Sonnet is enough. Never print or commit the Kaggle token. Windows: use `npm.cmd` if PowerShell blocks `npm`.

## 5. Exact next step
CP: check the PR on the laptop, merge, rebuild the data, check the live site.
**Open items (recap every session):** (1) CP to confirm on the live site that the hub card opens the dashboard, (2) hub thumbnail: done, (3) README credit: done, (4) optional later: start Project 3 (scheduled refresh is out, #10).
