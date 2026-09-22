# Graph viewer E2E (Node-Playwright), gated behind LBUGR_E2E.
#
# Default: skip (keeps R CMD check / devtools::test() fast and offline-safe).
# Opt in with:  LBUGR_E2E=true Rscript -e 'testthat::test_local(filter = "e2e")'
#
# The runner starts the fixture app (seeded in-memory LadybugDB + graph
# viewer on port 3987), waits for the port, runs `npm test` (Playwright,
# system Chrome), and stops the app.
#
# Runner choice: git-bash (run_e2e.sh) when available -- PRIMARY on this
# GPO host, where the Machine execution policy blocks .ps1 even with
# -ExecutionPolicy Bypass; otherwise PowerShell (run_e2e.ps1).
test_that("graph viewer E2E (Node-Playwright)", {
  skip_if_not(
    Sys.getenv("LBUGR_E2E", "false") %in% c("true", "TRUE", "1"),
    "set LBUGR_E2E=true to run the Node-Playwright E2E suite"
  )
  repo_root <- normalizePath(file.path(testthat::test_path(), "..", ".."),
                             mustWork = TRUE)
  pw <- file.path(repo_root, "tests", "playwright")

  log <- file.path(repo_root, "tmp", "e2e_run.log")
  bash <- Sys.which("bash")
  if (nzchar(bash)) {
    runner <- file.path(pw, "run_e2e.sh")
    skip_if(!file.exists(runner), "run_e2e.sh not found")
    cmd <- paste(dQuote(bash), dQuote(runner), ">", dQuote(log), "2>&1")
  } else {
    runner <- file.path(pw, "run_e2e.ps1")
    skip_if(!file.exists(runner), "run_e2e.ps1 not found")
    cmd <- paste("powershell", dQuote("-NoProfile"), dQuote("-ExecutionPolicy"),
                 "Bypass", dQuote("-File"), dQuote(runner), ">", dQuote(log), "2>&1")
  }
  # system(), NOT system2(): on this host system2() + git-bash either fails
  # to launch ("path not found", status NULL) or segfaults on pipe capture.
  # Output goes to a log file via shell redirection (system() has no capture).
  status <- system(cmd)
  if (file.exists(log)) writeLines(readLines(log, warn = FALSE))
  expect_equal(status, 0L, info = "E2E failed; output above")
})
