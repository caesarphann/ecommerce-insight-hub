# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-24 13:02 PT · Session 22: Operations tab layout (PR 19, #61, #62). Live.

## 1. Current objective
No open milestone. The Operations tab layout is live and CP has checked it. Next goal not chosen.

## 2. Recently modified files
`src/pages/operations.astro`, `src/scripts/opscharts.ts`, `src/lib/charts.ts`, `src/styles/dashboard.css`: cards grouped under three questions with fewer bar charts (#61).

## 3. Active bugs / blockers
- No blockers.
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- At 390 px wide the funnel's day buttons and header switch run off the side (measured 566 px; mobile is not a goal, #11).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
CP picks the next goal and starts a new thread for it (`alpha1a` for Project 3, `alpha2a` for a change here).
**Open items (recap every session):** optional later: start Project 3 (scheduled refresh is out, #10).
