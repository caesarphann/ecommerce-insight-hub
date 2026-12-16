# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-16 PT · **Session 16:** Rebuild Milestone 1 (data) built, pending CP's local rebuild and merge. PR 6 (Milestone 5) is merged to main. ETL adds order hour, customer code, per-order payments, product weight and size, seller-to-customer distance and promised delivery days (DECISIONS #38).

## 1. Current objective
Rebuild plan (#37), milestone 1 of 6: data. Next: milestone 2 (shell, theme toggle, compare toggle), then Executive summary, Analyst Explorer, Funnel, Finance and Operations. One milestone per thread.

## 2. Recently modified files
`datasets/olist.yml`, `etl/{build,schema,export}.py`, `tests/{fakedata,test_build}.py`, `DECISIONS.md` (#38), `README.md`.

## 3. Active bugs / blockers
- Rebuilt by CP on real data: 14.7 MB raw, columns spot-checked OK (#39). Gzipped size not yet reported; shrink later only if the pages feel slow.
- Late-rate target (5% start; fixed value or 7/30/90-day average) is for Milestone 6, not built.
- Still open from before: commit `meta.json` and `insights.json`? (`orders.json` stays git-ignored, #14.) Licence unconfirmed. Cloudflare Workers Builds check on main to confirm.

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. #36 lifts the id, geolocation and payments limits for this public project; raw files are still never committed. Never print, ask for or commit the Kaggle token. Windows: use `npm.cmd` if PowerShell blocks `npm`.

## 5. Exact next step
CP: merge the Milestone 1 PR, then start Milestone 2 in a new thread.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) decide whether to commit `meta.json` and `insights.json`, (5) optional later: scheduled refresh (out for this repo, #10) or start Project 2.
