# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 13:** Milestone 3 DONE pending CP's merge of the PR: real data profiled, KPIs and five pages approved, SPEC v3 and `config/metrics.yml` updated.

## 1. Current objective
Milestone 3 complete (profile merged in PR 2; SPEC, metrics, funnel config and DECISIONS #21, #22 in the follow-up PR). Next: Milestone 4 (dashboard core: crossfilter store, filter bar, reset, URL state, Executive summary) in a NEW thread. Start of M4 also adds the optional `repeat` flag to the ETL and a re-run on CP's PC.

## 2. Recently modified files
`docs/SPEC.md` (v3), `config/metrics.yml` (6 KPIs plus freight share and returning share), `config/funnel.yml` (new; funnel ends at Delivered, #23), `DECISIONS.md` (#21, #22, #23), `etl/profile.py` and tests (PR 2).

## 3. Active bugs / blockers
- AOV is approximate under category or seller filters (no order id in the data); the page shows "≈". Measured inflation 3 to 21% by category.
- Cloudflare "Workers Builds" check failed on the Milestone 2 PR branch (GitHub CI passed); check whether `main` builds.
- Repo is PUBLIC; `orders.json` and `meta.json` stay git-ignored until CP confirms the CC BY-NC-SA 4.0 licence (#14). CP says privacy is not a concern for the demo, but the licence question is separate and still open.

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Payments analysis is OUT (#21). Never print, ask for or commit the Kaggle token. Build the optional repeat-customer view only after the core pages work.

## 5. Exact next step
CP: merge the Milestone 3 PR, then start Milestone 4 in a new thread (read STATE.md, DECISIONS.md, CLAUDE.md, docs/SPEC.md first).
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions or start Project 2 (scheduled refresh is out for this repo, #10).
