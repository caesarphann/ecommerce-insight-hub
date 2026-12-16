# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 15:** Milestone 5 built, pending CP's local check and merge: Delivery & experience, Order funnel (trapezoid funnel, lost/open on the side, by month), Products & regions, Analyst Explorer (filter panel, measure switch, linked charts), five insight rules. Funnel and Explorer reworked after CP's feedback (#30); funnel is now a 30-day window per order (#31, needs `appr`/`ship`/`data_end` from a rebuild); Sep to Dec 2016 and Sep 2018 are dropped in the ETL (#32).

## 1. Current objective
Milestone 5 in a PR. Next: Milestone 6 (publish: hub card and binding, real thumbnail, README source/licence, `DATA_LICENSE.md`), after CP verifies on real data.

## 2. Recently modified files
`etl/{insights,build,config,__main__}.py`, `config/{insights,metrics}.yml`, `tests/test_insights.py`; site: `src/lib/{store,data,charts,format,metrics,page,tiles}.ts`, `src/scripts/{summary,delivery,funnel,products,explorer}.ts`, `src/pages/{index,delivery,funnel,products,explorer}.astro`, `src/components/{AppFrame,ChartCard,Shell}.astro`, `src/styles/dashboard.css`, CI privacy check covers all pages. DECISIONS #27 to #29.

## 3. Active bugs / blockers
- CP must re-run `python -m etl build` on the Windows PC: `orders.json` gains `appr` and `ship` (30-day funnel), `meta.json` gains `funnel`, `funnel_totals`, `data_end` and metrics, and `insights.json` is new. Without it the pages still load but funnel tile labels show key names and the insights panel is hidden.
- Not tested on real data (only 40k synthetic orders in a browser: funnel and bucket counts matched a direct count; no console errors; redraw 10 to 90 ms). Real-data checks for CP are in the thread reply.
- Open question: commit `meta.json` and `insights.json` (aggregates, no rows, needed by the deployed site)? `orders.json` stays git-ignored (#14). Repo is public; licence unconfirmed. Cloudflare "Workers Builds" check still to be confirmed on main.
- Bucket and On time/Late filters make revenue and AOV first-item-only (#29, noted on the page).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Payments analysis is OUT (#21). Never print, ask for or commit the Kaggle token or any data file. Desktop-first. Windows: use `npm.cmd` if PowerShell blocks `npm`.

## 5. Exact next step
CP: merge the Milestone 5 PR, rebuild the data locally (`.venv\Scripts\python -m etl build --zip <zip>`), run `npm.cmd run dev`, check the five pages, then start Milestone 6 in a new thread.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail (take a screenshot of the local page), (3) README source URL, author, licence (needs CP), (4) decide whether to commit `meta.json` and `insights.json`, (5) optional later: scheduled refresh (out for this repo, #10) or start Project 2.
