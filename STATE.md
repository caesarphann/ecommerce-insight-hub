# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-24 PT · Tab order, Operations filters, Finance category and repeat views (#54, #55).

## 1. Current objective
Polish after the rebuild: CP picks views from sketches, then they are built.

## 2. Recently modified files
`src/scripts/finance.ts`, `src/pages/{finance,operations}.astro`, `src/components/Shell.astro`, `src/styles/dashboard.css`, `src/lib/{measures,store,data}.ts`, `etl/{build,schema,export}.py`, `config/funnel.yml`, `src/data/`.

## 3. Active bugs / blockers
- CP to pick: Operations lower-chart layout and chart types; Finance page layout.
- CP to confirm: compare definitions (#40), default last full month (#42), band edges (#51, #52).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43). Nothing touches the live site without CP's approval. Never print or commit the Kaggle token.

## 5. Exact next step
CP: check the live site, then pick the layouts.
**Open items (recap every session):** (1) CP to confirm on the live site that the hub card opens the dashboard, (2) hub thumbnail: done, (3) README credit: done, (4) optional later: start Project 3 (scheduled refresh is out, #10).
