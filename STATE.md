# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-16 PT · **Session 20:** Rebuild Milestone 4 (Analyst Explorer tab). PR open for CP to check on real data.

## 1. Current objective
Rebuild plan (#37), milestone 4 of 6 built: Analyst Explorer in layout C (#52). Merged earlier: shell, Executive summary, Funnel rework (#51). Next:  Finance and Operations (6). One milestone per thread.

## 2. Recently modified files
`src/scripts/explorer.ts`, `src/pages/explorer.astro`, `src/lib/bands.ts` (+ `bands.test.ts`), `src/lib/store.ts` (six new dimensions, `scan`, `toggleMany`, lazy groups, `Acc.it`), `src/lib/{charts,data}.ts`, `src/components/AppFrame.astro` (`top` slot), `src/styles/dashboard.css`, `package.json` (`npm test` runs both test files), `DECISIONS.md` (#52).

## 3. Active bugs / blockers
- Only tested on synthetic data here: CP should rebuild (`python -m etl build --kaggle`) and look at the Explorer with `npm run dev`. Check: redraw time at the bottom (112k rows; scans may be slow), the bubbles read sensibly, repeat grid values (real repeat rate is low, expect small percentages), band edges (#52), heat map click.
- Funnel asks (% of prior step; windows 1, 2, 3, 7, 14, 21, 30 days) belong to the Funnel thread, untouched here.
- Decisions for CP (#46, #52): tile-grid vs true state map, payment mix by orders, top-10 sellers limited to 15 named, waterfall not built on the Explorer.
- #51 (Session 19, funnel rework PR 10): funnel steps as % of the prior step, window toggle 1 to 30 days, month picker, segment filters. CP to check on real data and confirm product-size edges (3,000 / 12,000 cm³, my assumption) and instalment buckets. Files: `src/lib/{store,funnelview}.ts`, `src/pages/operations.astro`.
- #49: data committed to main by CP 2026-12-16 (orders.json 9.22 MB, 98,353 orders; full months 2017-02 to 2018-08). Remaining: check the live site fills in, then the hub card PR (hub repo not connected here).
- #48: Operations now shows the state map above the Milestone 6 placeholder (PR open). Publish plan awaiting CP's yes (data commit, hub card, README credit).
- #47: state map moved to Operations; month charts limited to 12 months. on-time vs review chart is now layout A (stacked), CP's pick.
- CP's new funnel asks (% of prior step; follow-up windows 1, 2, 3, 7, 14, 21, 30 days) go to a separate Funnel thread, not built here.
- Only tested on synthetic data here: CP should rebuild (`python -m etl build --kaggle`, so `meta.json` gets `attention`) and look at `npm run dev`. Check the cards read sensibly on real months, the tile map, and redraw time.
- Decisions for CP (#46): tile-grid state map vs a true map (needs GeoJSON, new asset), payment mix by orders not revenue, top-10 sellers limited to the 15 named sellers, no carrier-handoff card, compare toggle hidden on this tab.
- #42 default view (last full month) and #40 compare definitions still need CP's confirmation. Late-rate target is Milestone 6.
- Still open: commit `meta.json` and `insights.json`? (`orders.json` stays git-ignored, #14.) Licence unconfirmed.

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); `--zip` is only a fallback. Style: Bento, light = Ocean teal (#44), dark = Graphite emerald (#45). Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Never print, ask for or commit the Kaggle token. Windows: use `npm.cmd` if PowerShell blocks `npm`. Earlier views (delivery, products) stay until replaced.

## 5. Exact next step
CP: check the Explorer on real data and merge the Milestone 4 PR; then Funnel (PR 10 thread), then Finance and Operations in new threads.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README credit: done 2026-12-16 (Olist, CC BY-NC-SA 4.0, Kaggle URL), (4) decide whether to commit `meta.json` and `insights.json`, (5) optional later: scheduled refresh (out for this repo, #10) or start Project 2.
