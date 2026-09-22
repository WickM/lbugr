# Shiny app factory for the local graph viewer.
#
# This file is loaded with sys.source() into an isolated environment whose
# parent is lbugr's namespace (see create_graph_viewer_env()), together with
# view/graph_module.R, so the module and lbugr's internal viewer_* functions
# share one scope without ':::'.
#
# create_graph_viewer_app() returns a shiny.appobj without launching it.
# graph_viewer() (R/graph_viewer.R) validates the connection and the app
# dependencies, sources this environment, and runs the app.

# Page assembly: bslib layout + branded header + module UI + inlined styles.
# Kept as its own function so the UI tree is constructible without a live app
# (smoke tests) and the shinyApp() ui closure stays trivial.
graph_viewer_page <- function(title, head_tags) {
  bslib::page_fluid(
    title = title,
    shiny::tags$head(head_tags),
    shiny::div(
      class = "lbugr-header",
      shiny::h1(class = "lbugr-header-title", title)
    ),
    graph_module_ui("graph_module")
  )
}

create_graph_viewer_app <- function(conn, page_size = 300L, load_step = 300L,
                                    title = "LadybugDB Graph Viewer") {
  # Inline via system.file instead of <link href>: a shinyApp object has no
  # stable document root when run through shiny::runApp(app), so static file
  # serving would depend on the user's working directory.
  #
  # One <style> tag: the :root brand variables rendered from brand.yaml by
  # viewer_brand_css_vars(), followed by app.min.css, which references only
  # those custom properties. Both chunks are combined into a single HTML
  # string: htmltools renders a LIST of tags passed as one argument as text
  # (not as tags), so the list form silently drops the styles.
  # viewer_brand_tokens() falls back to built-in defaults, so a
  # missing/malformed brand.yaml never breaks the app.
  css_file <- system.file("graph_viewer/app.min.css", package = "lbugr")
  css <- viewer_brand_css_vars()
  if (file.exists(css_file)) {
    css <- paste(
      css,
      paste(readLines(css_file, warn = FALSE), collapse = "\n"),
      sep = "\n"
    )
  }
  head_tags <- shiny::tags$style(shiny::HTML(css))
  shiny::shinyApp(
    ui = function(request) {
      graph_viewer_page(title, head_tags)
    },
    server = function(input, output, session) {
      graph_module_server("graph_module", conn, page_size, load_step)
    }
  )
}
