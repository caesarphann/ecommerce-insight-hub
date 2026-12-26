# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-26 PT · Session 23: summary highlights link to supporting charts (#63). In a pull request, not merged.

## 1. Current objective
CP reviews the screenshots and says "merge" (#59).

## 2. Recently modified files
`src/lib/attention.ts` (+test), `src/scripts/evidence.ts` (new), `summary.ts`, `finance.ts`, `operations.ts`, `opscharts.ts`, `src/lib/page.ts`, `compare.ts`, the three pages and `dashboard.css`.

## 3. Active bugs / blockers
- No blockers.
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- At 390 px wide the funnel's day buttons and header switch run off the side (mobile is not a goal, #11).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
Merge the pull request on CP's yes, then CP clicks each card on the live site.
**Open items (recap every session):** optional later: start Project 3 (scheduled refresh is out, #10).
