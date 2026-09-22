# Brand tokens: loader, fallback, CSS-var rendering.

test_that("viewer_brand_tokens returns full defaults when the file is missing", {
  t <- viewer_brand_tokens(brand_file = "no/such/file.yaml")
  expect_identical(t$colors$background, "#030712")
  expect_identical(t$colors$primary, "#dc2626")
  expect_true(length(t$graph$node_palette) >= 4L)
  expect_true(nzchar(t$gradient))
})

test_that("viewer_brand_tokens parses the shipped brand.yaml (via a modified copy)", {
  p <- system.file("graph_viewer", "brand.yaml", package = "lbugr")
  skip_if(!nzchar(p), "brand.yaml not found (package not installed?)")
  # A modified copy proves the file is actually parsed (shipped values equal
  # the defaults, so a parse regression would hide behind the fallback).
  f <- tempfile(fileext = ".yaml")
  on.exit(unlink(f), add = TRUE)
  lines <- readLines(p, warn = FALSE)
  lines <- sub("#030712", "#123456", lines)
  writeLines(lines, f)
  t <- viewer_brand_tokens(brand_file = f)
  expect_identical(t$colors$background, "#123456")
  expect_identical(t$colors$primary, "#dc2626")
})

test_that("viewer_brand_tokens falls back to defaults on malformed yaml", {
  f <- tempfile(fileext = ".yaml")
  writeLines("colors: [unclosed", f)
  on.exit(unlink(f), add = TRUE)
  t <- viewer_brand_tokens(brand_file = f)
  expect_identical(t$colors$background, "#030712")
})

test_that("partial yaml merges over defaults", {
  f <- tempfile(fileext = ".yaml")
  writeLines(c("colors:", '  background: "#123456"'), f)
  on.exit(unlink(f), add = TRUE)
  t <- viewer_brand_tokens(brand_file = f)
  expect_identical(t$colors$background, "#123456")   # overridden
  expect_identical(t$colors$primary, "#dc2626")      # default kept
  expect_true(length(t$graph$node_palette) >= 4L)    # default kept
})

test_that("viewer_brand_css_vars emits a :root block with all custom properties", {
  css <- viewer_brand_css_vars()
  expect_true(startsWith(css, ":root{"))
  expect_true(grepl("}", css, fixed = TRUE))
  for (v in c(
    "--lb-bg:", "--lb-surface:", "--lb-border:", "--lb-text:", "--lb-muted:",
    "--lb-primary:", "--lb-selection:", "--lb-hover-tint:", "--lb-gradient:",
    "--lb-font:", "--lb-canvas:", "--lb-node-label:", "--lb-edge:",
    "--lb-edge-label:"
  )) {
    expect_true(grepl(v, css, fixed = TRUE), info = paste("missing", v))
  }
})
