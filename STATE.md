# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 12:** Milestone 2 ETL built, tested (17 tests) and run once by CP on the real data via the Kaggle token route.

## 1. Current objective
Milestone 2 DONE pending merge of PR 1. Real run (CP's PC, 2026-12-15): 112,650 rows, 98,666 orders, orders.json 4.10 MB (0.70 MB gzipped, budget 3 MB), full-month window 2017-02 to 2018-08; partial months include 2016-09 to 2016-12 and 2017-01 (list was cut off on screen; full list is in meta.json). Next: Milestone 3 (profile data, propose KPIs and pages) in a NEW thread. Raw zip was never stored (temp download, deleted).

## 2. Recently modified files
`etl/build.py`, `etl/acquire.py`, `etl/schema.py`, `etl/__main__.py` (new `build` command), `datasets/olist.yml` (files, columns, statuses, stages, window rule, licence notice), `tests/fakedata.py`, `tests/test_build.py`, `requirements.txt` (+pandas, pandera, pyarrow, kaggle), `.env.example`, README, DECISIONS #16 and #17.

## 3. Active bugs / blockers
- Spec expected Jan 2017 as a full month; the 20%-of-median rule marks it partial, so the window starts Feb 2017. Revisit in Milestone 3 (threshold is `partial_month_ratio` in `datasets/olist.yml`).
- Cloudflare "Workers Builds" check fails on the PR branch (GitHub CI passes). Cause unknown, log not readable from here; PR touches no site files. Check the log or see if `main` builds after merge.
- Repo is PUBLIC; `orders.json` and `meta.json` stay git-ignored until CP confirms the CC BY-NC-SA 4.0 licence (#14).
- `kaggle` 2.2.5 needs `six` (pinned, #18).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Insight rules and payments stay out until CP confirms (#10). Never print or commit the Kaggle token.

## 5. Exact next step
CP: review and merge PR 1, then start Milestone 3 in a new thread (read STATE.md, DECISIONS.md, CLAUDE.md, docs/SPEC.md first). The generated files are in `C:\Users\caesa\ecommerce-insight-hub\src\data`; keep them there, uncommitted.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions or start Project 2 (scheduled refresh is out for this repo, #10).
