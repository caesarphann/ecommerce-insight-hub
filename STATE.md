# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-16 PT · **Session 19:** Rebuild Milestone 4 (Analyst Explorer tab). PR open for CP to check on real data.

## 1. Current objective
Rebuild plan (#37), milestone 4 of 6 built: Analyst Explorer in layout C (#48). Merged earlier: shell, Executive summary. Next: Funnel rework (milestone 5, separate thread/PR 10), then Finance and Operations (6). One milestone per thread.

## 2. Recently modified files
`src/scripts/explorer.ts`, `src/pages/explorer.astro`, `src/lib/bands.ts` (+ `bands.test.ts`), `src/lib/store.ts` (six new dimensions, `scan`, `toggleMany`, lazy groups, `Acc.it`), `src/lib/{charts,data}.ts`, `src/components/AppFrame.astro` (`top` slot), `src/styles/dashboard.css`, `package.json` (`npm test` runs both test files), `DECISIONS.md` (#48).

## 3. Active bugs / blockers
- Only tested on synthetic data here: CP should rebuild (`python -m etl build --kaggle`) and look at the Explorer with `npm run dev`. Check: redraw time at the bottom (112k rows; scans may be slow), the bubbles read sensibly, repeat grid values (real repeat rate is low, expect small percentages), band edges (#48), heat map click.
- Funnel asks (% of prior step; windows 1, 2, 3, 7, 14, 21, 30 days) belong to the Funnel thread, untouched here.
- Decisions for CP (#46, #48): tile-grid vs true state map, payment mix by orders, top-10 sellers limited to 15 named, waterfall not built on the Explorer.
- #42 default view (last full month) and #40 compare definitions still need CP's confirmation. Late-rate target is Milestone 6.
- Still open: commit `meta.json` and `insights.json`? (`orders.json` stays git-ignored, #14.) Licence unconfirmed.

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); `--zip` is only a fallback. Style: Bento, light = Ocean teal (#44), dark = Graphite emerald (#45). Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Never print, ask for or commit the Kaggle token. Windows: use `npm.cmd` if PowerShell blocks `npm`. Earlier views (delivery, products) stay until replaced.

## 5. Exact next step
CP: check the Explorer on real data and merge the Milestone 4 PR; then Funnel (PR 10 thread), then Finance and Operations in new threads.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) decide whether to commit `meta.json` and `insights.json`, (5) optional later: scheduled refresh (out for this repo, #10) or start Project 2.
