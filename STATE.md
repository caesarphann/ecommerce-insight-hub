# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-16 PT · **Session 18:** Funnel rework on the Operations tab (#46): each step as % of the step before, window toggle (1, 2, 3, 7, 14, 21, 30 days), month picker and six segment filters. PR open for CP. (Session 17 shell, theme, compare, #40 to #45 merged.)

## 1. Current objective
Rebuild plan (#37), milestone 2 of 6 done: four tabs, light-default ☀/☾ toggle on every tab, compare toggle (#40). Next: milestone 3 Executive summary (layout B, map, insights panel), then Analyst Explorer, Funnel, Finance and Operations. One milestone per thread.

## 2. Recently modified files
`src/lib/compare.ts` (new), `src/lib/{store,tiles,page}.ts`, `src/components/Shell.astro`, `src/layouts/Base.astro`, `src/pages/{finance,operations}.astro`, `src/scripts/{finance,operations}.ts`, `src/lib/funnelview.ts` (funnel moved from `src/scripts/funnel.ts`; `/funnel/` removed), `src/styles/dashboard.css` (Bento B tokens), `DECISIONS.md` (#40 to #44).

## 3. Active bugs / blockers
- #46: CP to check the funnel on real data, and confirm the product-size edges (3,000 / 12,000 cm³, my assumption) and instalment buckets. Milestone 5 (funnel) is mostly covered by this PR.
- #42: compare period now scopes charts too (default view = last full month). CP to judge; an "All months" mode is the fallback.
- Compare definitions in #40 (esp. "Comparable period") need CP's confirmation.
- Only tested on synthetic data here; CP should look at it on the real data (`npm run dev`).
- Late-rate target (5% start; fixed or 7/30/90-day average) is for Milestone 6, not built.
- Still open: commit `meta.json` and `insights.json`? (`orders.json` stays git-ignored, #14.) Licence unconfirmed. Cloudflare Workers Builds check on main to confirm.

## 4. Temporary constraints
Data is pulled with the Kaggle API (`--kaggle`, #43); `--zip` is only a fallback. Style is decided: Bento layout; light = palette B Ocean teal (#44), dark = Graphite emerald (#45); both CSS tokens.
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. #36 lifts the id, geolocation and payments limits for this public project; raw files are still never committed. Never print, ask for or commit the Kaggle token. Windows: use `npm.cmd` if PowerShell blocks `npm`. Earlier views (delivery, products) stay until replaced.

## 5. Exact next step
CP: check the shell on real data and merge the Milestone 2 PR, then start Milestone 3 (Executive summary) in a new thread.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) decide whether to commit `meta.json` and `insights.json`, (5) optional later: scheduled refresh (out for this repo, #10) or start Project 2.
