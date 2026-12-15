# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 14:** Milestone 4 DONE (PR 4 merged; CP ran the real-data build and checked the page, 'looks about right'): `repeat` flag in the ETL, crossfilter store, filter bar, URL state, Executive summary.

## 1. Current objective
Milestone 4 (dashboard core) merged and checked on real data. Next: Milestone 5 (Delivery & experience, Order funnel, Products & regions, Analyst Explorer, insight rules). Needs `insights.json` from the pipeline and the other pages' charts, reusing `src/lib/store.ts`.

## 2. Recently modified files
`etl/build.py`, `etl/schema.py`, `datasets/olist.yml` (repeat flag, metrics in meta), `tests/*`; new `src/lib/{data,store,metrics,format,charts,filterbar}.ts`, `src/scripts/summary.ts`, `src/pages/index.astro`, `src/components/Shell.astro`, `src/styles/dashboard.css`; deps echarts and crossfilter2 added (approved #12). DECISIONS #25, #26.

## 3. Active bugs / blockers
- Real data rebuilt on CP's PC with `repeat` (4.37 MB raw, 0.70 MB gzipped). Open question: commit `meta.json` (no rows, needed by the deployed site)? `orders.json` stays git-ignored (#14).
- Without the data files the deployed site shows "data not built yet". Synthetic dev data was used for testing only and is not committed.
- Not tested on real data: late rate, delivery days and the month window will be checked when CP runs it locally (`npm run dev`).
- AOV is approximate under a category filter (shown with "≈"). Cloudflare "Workers Builds" check still to be confirmed on main. Repo is public; licence unconfirmed (#14).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Payments analysis is OUT (#21). Never print, ask for or commit the Kaggle token. Desktop-first; mobile not a goal.

## 5. Exact next step
CP: start Milestone 5 in a new thread (read STATE.md, DECISIONS.md, CLAUDE.md, docs/SPEC.md first). Windows tip: use `npm.cmd` if PowerShell blocks `npm`.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions (out for this repo, #10) or start Project 2.
