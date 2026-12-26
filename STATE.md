# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-26 11:06 PT · Session 23: summary highlights link to supporting charts (#63, #64). Live and checked by CP.

## 1. Current objective
No open milestone. CP confirmed the highlight links work on the live site. Next goal not chosen.

## 2. Recently modified files
`src/lib/attention.ts` (+test), `src/scripts/evidence.ts` (new), `summary.ts`, `finance.ts`, `operations.ts`, `opscharts.ts`, `src/lib/page.ts`, `compare.ts`, the three pages and `dashboard.css`: each "Needs attention" card opens the chart that proves it (#63).

## 3. Active bugs / blockers
- No blockers.
- The seller card did not fire in any single month (Feb 2017 to Aug 2018), so its click-through was only checked by opening the link directly.
- CP's PC folder may hold uncommitted changes from the PC session: `git stash`, then `git pull`, before working there. Do not push them.
- At 390 px wide the funnel's day buttons and header switch run off the side (mobile is not a goal, #11).

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); kaggle.com is blocked in cloud sessions, so rebuild on CP's PC. Nothing touches the live site without CP's approval (#59). Never print or commit the Kaggle token.

## 5. Exact next step
CP picks the next goal and starts a new thread for it (`alpha1a` for Project 3, `alpha2a` for a change here).
**Open items (recap every session):** optional later: start Project 3 (scheduled refresh is out, #10).
