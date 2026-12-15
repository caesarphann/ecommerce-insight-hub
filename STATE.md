# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 13:** Milestone 3 started: profiling command added, waiting for CP to run it and paste the output.

## 1. Current objective
Milestone 3 (data profiling and page design) IN PROGRESS. Milestones 1 and 2 are merged to `main`. Done this session: `python -m etl profile` (aggregate-only output, tested). Not done: KPI list and extra pages (need CP's pasted output), SPEC and `config/metrics.yml` updates.

## 2. Recently modified files
`etl/profile.py` (new), `etl/__main__.py` (+`profile` command), `tests/test_build.py` (+1 test), DECISIONS #20, this file.

## 3. Active bugs / blockers
- Spec expected Jan 2017 as a full month; the 20%-of-median rule marks it partial, so the window starts Feb 2017 (`partial_month_ratio` in `datasets/olist.yml`). Decide in Milestone 3 once the month table is seen.
- Cloudflare "Workers Builds" check failed on the Milestone 2 PR branch (GitHub CI passed); check whether `main` builds.
- Repo is PUBLIC; `orders.json` and `meta.json` stay git-ignored until CP confirms the CC BY-NC-SA 4.0 licence (#14).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Payments analysis and insight rules stay out until CP answers (#10). Never print, ask for or commit the Kaggle token. Never paste row-level data.

## 5. Exact next step
CP: merge the Milestone 3 PR, then on the Windows PC run `.venv\Scripts\python -m etl profile` from `C:\Users\caesa\ecommerce-insight-hub` and paste the full output into the thread. Claude then proposes the KPI list and extra pages for approval, asks about payments and insight rules (#10), and updates SPEC and `config/metrics.yml`.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions or start Project 2 (scheduled refresh is out for this repo, #10).
