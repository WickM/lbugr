# Graph viewer: brand tokens (README / vignette dark-red theme).
#
# inst/graph_viewer/brand.yaml is the single source of truth for the app's
# visual identity. viewer_brand_tokens() loads it (with built-in defaults as
# fallback for missing / malformed files); viewer_brand_css_vars() renders the
# tokens as a `:root { --lb-*: ... }` block that app.min.css consumes, and the
# g6R / reactable theming in the view module reads the same tokens directly.

# Built-in defaults — mirror of inst/graph_viewer/brand.yaml.
.default_brand_tokens <- list(
  name = "lbugr",
  colors = list(
    background = "#030712",
    surface = "#111827",
    border = "#1f2937",
    text = "#f3f4f6",
    muted = "#9ca3af",
    primary = "#dc2626",
    primary_light = "#ef4444",
    primary_dark = "#b91c1c",
    selection = "#facc15",
    hover_tint = "rgba(220, 38, 38, 0.15)"
  ),
  gradient = "linear-gradient(135deg, #dc2626 0%, #ef4444 50%, #b91c1c 100%)",
  font_family = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  graph = list(
    canvas = "#030712",
    node_label = "#f3f4f6",
    edge_stroke = "#9ca3af",
    edge_label = "#9ca3af",
    node_palette = c(
      "#dc2626", "#f97316", "#eab308", "#22c55e", "#06b6d4",
      "#6366f1", "#a855f7", "#ec4899", "#14b8a6", "#78716c"
    )
  )
)

# Shallow two-level merge: user tokens override defaults per sub-key, missing
# keys keep their defaults.
.merge_brand_tokens <- function(defaults, user) {
  out <- defaults
  for (top in names(defaults)) {
    u <- user[[top]]
    if (is.null(u)) next
    if (is.list(defaults[[top]]) && is.list(u)) {
      merged <- defaults[[top]]
      for (sub in names(u)) merged[[sub]] <- u[[sub]]
      out[[top]] <- merged
    } else {
      out[[top]] <- u
    }
  }
  out
}

# Load the brand tokens; `brand_file` overrides the shipped brand.yaml (used
# by tests). Any load/parse failure returns the built-in defaults so the app
# never breaks on a bad stylesheet.
viewer_brand_tokens <- function(brand_file = NULL) {
  defaults <- .default_brand_tokens
  path <- if (!is.null(brand_file)) brand_file else {
    system.file("graph_viewer", "brand.yaml", package = "lbugr")
  }
  if (is.null(path) || !nzchar(path) || !file.exists(path)) return(defaults)
  # yaml::yaml.load() parses a length-1 character vector as YAML CONTENT, not
  # as a file path -- passing the path would parse the path string itself
  # (and its backslashes can even segfault the C parser on Windows). Read the
  # lines explicitly so the file is what gets parsed.
  loaded <- tryCatch(
    yaml::yaml.load(readLines(path, warn = FALSE)),
    error = function(e) NULL
  )
  if (is.null(loaded) || !is.list(loaded)) return(defaults)
  .merge_brand_tokens(defaults, loaded)
}

# Render the tokens as a `:root { --lb-*: ... }` CSS block. app.min.css
# references only these custom properties.
viewer_brand_css_vars <- function(tokens = NULL) {
  t <- if (is.null(tokens)) viewer_brand_tokens() else tokens
  paste0(
    ":root{",
    "--lb-bg:", t$colors$background, ";",
    "--lb-surface:", t$colors$surface, ";",
    "--lb-border:", t$colors$border, ";",
    "--lb-text:", t$colors$text, ";",
    "--lb-muted:", t$colors$muted, ";",
    "--lb-primary:", t$colors$primary, ";",
    "--lb-primary-light:", t$colors$primary_light, ";",
    "--lb-primary-dark:", t$colors$primary_dark, ";",
    "--lb-selection:", t$colors$selection, ";",
    "--lb-hover-tint:", t$colors$hover_tint, ";",
    "--lb-gradient:", t$gradient, ";",
    "--lb-font:", t$font_family, ";",
    "--lb-canvas:", t$graph$canvas, ";",
    "--lb-node-label:", t$graph$node_label, ";",
    "--lb-edge:", t$graph$edge_stroke, ";",
    "--lb-edge-label:", t$graph$edge_label,
    "}"
  )
}
