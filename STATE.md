# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-26 PT · Session 23: summary highlights link to supporting charts (#63). PR 21 merged on CP's yes.

## 1. Current objective
No open milestone. The highlight links are merged; CP to check them on the live site.

## 2. Recently modified files
`src/lib/attention.ts` (+test), `src/scripts/evidence.ts` (new), `summary.ts`, `finance.ts`, `operations.ts`, `opscharts.ts`, `src/lib/page.ts`, `compare.ts`, the three pages and `dashboard.css`.

## 3. Active bugs / blockers
- No blockers.
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- At 390 px wide the funnel's day buttons and header switch run off the side (mobile is not a goal, #11).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
CP clicks each card on the live Executive summary, then picks the next goal.
**Open items (recap every session):** optional later: start Project 3 (scheduled refresh is out, #10).
