# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 11:** Milestone 1 foundation built (PR open on branch `claude/project-thread-h9zkkn`)

## 1. Current objective
Milestone 1 done once CP merges the PR to `main` and the Cloudflare build passes. Next: Milestone 2 (ETL: `python -m etl build`, `--zip` and optional Kaggle download) in a NEW thread. Spec: `docs/SPEC.md` v2; fixed pages Executive summary and Analyst Explorer (#9).

## 2. Recently modified files
Everything in the repo is new: Astro shell (`src/`), `wrangler.jsonc`, `.github/workflows/ci.yml`, `etl/` (config check only), `config/metrics.yml` (revenue, orders stub), `datasets/olist.yml` (stub), `.gitignore` guards, README, copies of CLAUDE/DECISIONS/STATE/SPEC. No data file committed.

## 3. Active bugs / blockers
- Cloudflare build: after merge to `main`, set build command `npm run build` (currently None) in the Worker settings, then confirm the build passes (CP's dashboard step). Earlier failure was an empty repo (probable).
- Repo is PUBLIC; data is CC BY-NC-SA 4.0: `src/data/orders.json` is git-ignored until CP reads the licence and confirms (#14).
- Waiting on CP: Kaggle token as env var only; dataset author and source URL; confirm payments out and insight rules in-if-small.
- Not verified: the base path `/dashboards/ecommerce-insight-hub/live/` (assumed); CI has not run on GitHub yet; Cloudflare build untested.

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Approved deps not yet installed: `crossfilter2`, `echarts`, `kaggle`, pandas stack. Ask before adding anything else.

## 5. Exact next step
CP: review and merge the PR, set the Cloudflare build command, check the build. Then Session 12: Milestone 2 in a new thread (read STATE.md, DECISIONS.md, CLAUDE.md, docs/SPEC.md first).
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions or start Project 2 (scheduled refresh is out for this repo, #10).
