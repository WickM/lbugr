# activeContext — lbugr

_Last updated: 2026-11-12. Current live state of the project — source of truth for "where are we right now". Durable lessons/decisions → Cognee (`projekt-lbugr`), not here._

## Project

- R package **lbugr** (v0.1.1) — R interface to the [Ladybug Graph Database](https://ladybugdb.com/).
- Architecture: R → `reticulate` → Python `ladybug` client. Ladybug is a fork of the no-longer-maintained Kuzu; lbugr is the successor of kuzuR.
- **Python 3.14+ required** (kuzu VirtualAlloc memory fix in the underlying engine).
- Published on CRAN (`install.packages("lbugr")`); pkgdown site; testthat (3e) suite; codecov CI.

## Current State (2026-09-22)

- `main` — clean tree. Last commit: `docs(brain): closeout graph-viewer (merged, [x])`.
- **Offener Branch `feature/graph-viewer-brand-e2e` (verifiziert + committed `c29fb13`, Merge/Review offen):** graph-viewer Folgearbeit — (a) Dark-Red-Branding via `inst/graph_viewer/brand.yaml` + `R/graph_viewer_brand.R`, (b) Vignette `vignettes/graph-viewer.Rmd` + Screenshots, (c) README-Update, (d) Node-Playwright-E2E (23/23) + `LBUGR_E2E`-getestetes testthat-Hook. Alles verifiziert (Playwright 23/23, E2E-Gate PASS, Full-Suite grün, Vignette/README rendern).
- **Geschlossen 2026-09-22:** `feature/graph-viewer` — interactive Shiny graph viewer, exportierte `graph_viewer(conn, …)` (g6R + reactable + bslib, lokal nur). DESCRIPTION dev `0.1.1.9000`, 5 neue Suggests (shiny, bslib, reactable, openxlsx, rlang). Verifiziert: testthat grün, R CMD check 0 Errors, Tarball DC8, Entry-Point-Sanity; DC9 via User-Approval.
- No other open work on `main`.

## Open Branches / Pending Decisions

| Branch | Last activity | Content | Status |
|---|---|---|---|
| `feature/graph-viewer-brand-e2e` | 2026-09-22 | Viewer-Branding + Vignette + README + Node-Playwright-E2E | Verifiziert, Commit + Merge offen |
| `feature/json-extension-check` | 2026-08-25 (1 commit ahead) | Gracefully handle missing Ladybug JSON extension | Unmerged |
| `rust-backend` | 2026-07-17 (2 commits ahead) | Migrate backend from Python/reticulate to Rust (`lbug` crate) | **Abgelehnt 2026-11-12.** Grund: Ladybug nutzt die falsche Toolchain — Rust-Migration setzt am falschen Backend an. Branch eingefroren (nicht gemergt, nicht gelöscht). |

## Repo Gotchas

- `README.md` is **generated from `README.Rmd`** — edit the `.Rmd`, never the `.md`.
- Agent files: `Agent.md` = local project spec (build-excluded, not gitignored); `.kilo/` gitignored. `AGENTS.md` and `docs/` are gitignored + build-ignored → local-only, do not commit.
- `brain/` **is committed** and excluded from the R build via `.Rbuildignore`.
- Dev loop: `devtools::load_all()` / `devtools::test()` / `devtools::document()` / `devtools::check()` — NAMESPACE is roxygen2-generated, never edit by hand.
- Tests: `tests/testthat/`; live-QA-style gating pattern (env var, skipped by default) established in sibling repos — check `tests/testthat/helpers.R` before adding new tests.
