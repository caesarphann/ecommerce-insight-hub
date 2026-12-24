# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-24 PT · Session 21: Milestone 6 and Finance polish (PRs 14 to 18, #53 to #60). All live once PR 18 is merged.

## 1. Current objective
Next session: the Operations tab, the cards below "Each step as a share of the step before, by month".

## 2. Recently modified files
`src/pages/finance.astro`, `src/scripts/finance.ts`, `src/styles/dashboard.css` (Finance layout D, trend panels in dollars); `etl/`, `src/data/` (`orep` column, rebuilt data).

## 3. Active bugs / blockers
- Operations: CP picked "Three questions, mixed sizes" (fewer bar charts), then asked for previews before building, so confirm first. Preview: project files `ecommerce-insight-hub/mockup/ops-layouts/layout-B.png`. Untested draft: `ecommerce-insight-hub/wip/ops-three-questions-untested.patch` (made before PRs 15 to 17, so it may not apply cleanly).
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- CP to confirm: compare definitions (#40), default last full month (#42), band edges (#51, #52).
- Cosmetic: at 390 px wide the page scrolls sideways by 6 px (header controls).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
New thread: "alpha2a for ecommerce-insight-hub: Operations tab layout". Show a preview before building.
**Open items (recap every session):** (1) CP to confirm on the live site that the hub card opens the dashboard, (2) hub thumbnail: done, (3) README credit: done, (4) optional later: start Project 3 (scheduled refresh is out, #10).
