# STATE.md: session handoff (overwrite at each milestone or handoff)
**Last updated:** 2026-12-15 PT · **Session 12:** Milestone 2 ETL code built and tested on FAKE data; waiting for CP to run it on the real dataset.

## 1. Current objective
Milestone 2 "done when": tests pass on a synthetic fixture (DONE, 17 tests, ruff clean) and CP ran it once on the real data and reports row count, size and sparse months (NOT DONE). Then Milestone 3 (profile data, propose KPIs and pages) in a new thread.

## 2. Recently modified files
`etl/build.py`, `etl/acquire.py`, `etl/schema.py`, `etl/__main__.py` (new `build` command), `datasets/olist.yml` (files, columns, statuses, stages, window rule, licence notice), `tests/fakedata.py`, `tests/test_build.py`, `requirements.txt` (+pandas, pandera, pyarrow, kaggle), `.env.example`, README, DECISIONS #16 and #17.

## 3. Active bugs / blockers
- Real run not done. A fake 100k-order sample gave about 156k rows, 6.1 MB raw, 1.14 MB gzipped (budget 3 MB); real numbers will differ.
- `--kaggle` path untested against the real service. Fallback: download the zip in a browser and use `--zip`.
- Repo is PUBLIC; `orders.json` and `meta.json` stay git-ignored until CP confirms the CC BY-NC-SA 4.0 licence (#14).
- Real-data surprises possible: unlisted status or odd timestamps make the build fail loudly (by design).

## 4. Temporary constraints
Nothing touches the live site without CP's approval. Sonnet 5.5 is enough. Insight rules and payments stay out until CP confirms (#10). Never print or commit the Kaggle token.

## 5. Exact next step
CP, on your own PC: `pip install -r requirements.txt`, set `KAGGLE_API_TOKEN` in your shell (or download the zip and use `--zip`), run `python -m etl build --kaggle` (or `--zip <path>`), then paste the three printed lines (rows and size, month window, wrote) into a new thread for Milestone 3.
**Open items (recap every session):** (1) hub card opens dashboard directly (hub repo), (2) real hub thumbnail, (3) README source URL, author, licence (needs CP), (4) optional later: scheduled refresh via GitHub Actions or start Project 2 (scheduled refresh is out for this repo, #10).
