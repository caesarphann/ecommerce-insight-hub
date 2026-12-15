# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 14:** Milestone 4 built, pending CP's check and merge: `repeat` flag in the ETL, crossfilter store, filter bar, URL state, Executive summary.

## 1. Current objective
Milestone 4 (dashboard core) done in a PR. Next: Milestone 5 (Delivery & experience, Order funnel, Products & regions, Analyst Explorer, insight rules). Needs `insights.json` from the pipeline and the other pages' charts, reusing `src/lib/store.ts`.

## 2. Recently modified files
`etl/build.py`, `etl/schema.py`, `datasets/olist.yml` (repeat flag, metrics in meta), `tests/*`; new `src/lib/{data,store,metrics,format,charts,filterbar}.ts`, `src/scripts/summary.ts`, `src/pages/index.astro`, `src/components/Shell.astro`, `src/styles/dashboard.css`; deps echarts and crossfilter2 added (approved #12). DECISIONS #25, #26.

## 3. Active bugs / blockers
- CP must re-run `python -m etl build` once on the Windows PC (`.venv\Scripts\python -m etl build ...`) so the real `orders.json` and `meta.json` carry `repeat` and the metric definitions; `meta.json` (now needed by the site) is not git-ignored, so it can be committed, `orders.json` stays ignored (#14).
- Without the data files the deployed site shows "data not built yet". Synthetic dev data was used for testing only and is not committed.
- Not tested on real data: late rate, delivery days and the month window will be checked when CP runs it locally (`npm run dev`).
- AOV is approximate under a category filter (shown with "≈"). Cloudflare "Workers Builds" check still to be confirmed on main. Repo is public; licence unconfirmed (#14).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Payments analysis is OUT (#21). Never print, ask for or commit the Kaggle token. Desktop-first; mobile not a goal.

## 5. Exact next step
CP: merge the Milestone 4 PR, re-run the ETL build locally, run `npm run dev`, check the six tiles against the profile output, then start Milestone 5 in a new thread.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions (out for this repo, #10) or start Project 2.
