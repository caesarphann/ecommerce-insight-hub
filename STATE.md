# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-24 PT · Session 21: Milestone 6 and Finance polish (PRs 14 to 18, #53 to #60). All live once PR 18 is merged.

## 1. Current objective
Operations tab layout (#61): built on branch `claude/project-thread-ncbk3l`, waiting for CP's yes before merge.

## 2. Recently modified files
`src/pages/operations.astro`, `src/scripts/opscharts.ts`, `src/lib/charts.ts`, `src/styles/dashboard.css`.

## 3. Active bugs / blockers
- Waiting on CP to approve the screenshots (project files `ecommerce-insight-hub/previews/`).
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- CP to confirm: compare definitions (#40), default last full month (#42), band edges (#51, #52).
- At 390 px wide the funnel's day buttons and header switch run off the side (measured 566 px; mobile is not a goal, #11).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
On CP's yes, merge the Operations pull request and check the live tab.
**Open items (recap every session):** (1) CP to confirm on the live site that the hub card opens the dashboard, (2) hub thumbnail: done, (3) README credit: done, (4) optional later: start Project 3 (scheduled refresh is out, #10).
