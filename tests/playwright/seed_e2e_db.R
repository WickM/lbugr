# E2E fixture: seed a deterministic 20-node in-memory graph and run the
# graph viewer on port 3987 (Playwright baseURL). Ported pattern from the
# metadata-mesh-viewer fixture (20 nodes).
#
# Shape:
#   TableA: a1..a6 (6), TableB: b1..b7 (7), TableC: c1..c7 (7)  -> 20 nodes
#   rel_ab (7): a1-b1, a1-b2, a2-b2, a3-b3, a4-b4, a5-b5, a6-b6
#   rel_bc (8): b1-c1, b2-c2, b2-c3, b3-c3, b4-c4, b5-c5, b6-c6, b7-c7
# Ego of TableA:a1 (ego_subgraph includes the center and is UNDIRECTED --
# the a2-b2 edge pulls a2 into the 2-hop ego):
#   1 hop  -> {a1, b1, b2}                    = 3 nodes
#   2 hops -> {a1, b1, b2, c1, c2, c3, a2}    = 7 nodes
#
# NOTE: devtools::load_all() — the app runs from the source tree, not from an
# installed package. run_e2e.ps1 starts this from the repo root.
suppressMessages(devtools::load_all(quiet = TRUE))
conn <- lb_connection(":memory:")
lb_execute(conn, "CREATE NODE TABLE TableA(name STRING, PRIMARY KEY (name))")
lb_execute(conn, "CREATE NODE TABLE TableB(name STRING, PRIMARY KEY (name))")
lb_execute(conn, "CREATE NODE TABLE TableC(name STRING, PRIMARY KEY (name))")
lb_execute(conn, "CREATE REL TABLE rel_ab(FROM TableA TO TableB)")
lb_execute(conn, "CREATE REL TABLE rel_bc(FROM TableB TO TableC)")
for (i in 1:6) lb_execute(conn, sprintf("CREATE (:TableA {name: 'a%d'})", i))
for (i in 1:7) lb_execute(conn, sprintf("CREATE (:TableB {name: 'b%d'})", i))
for (i in 1:7) lb_execute(conn, sprintf("CREATE (:TableC {name: 'c%d'})", i))
seed_rel <- function(rel, from, to, pairs) {
  for (p in pairs) {
    parts <- strsplit(p, "-")[[1]]
    lb_execute(conn, sprintf(
      "MATCH (x:%s {name: '%s'}), (y:%s {name: '%s'}) CREATE (x)-[:%s]->(y)",
      from, parts[1], to, parts[2], rel
    ))
  }
}
seed_rel("rel_ab", "TableA", "TableB",
         c("a1-b1", "a1-b2", "a2-b2", "a3-b3", "a4-b4", "a5-b5", "a6-b6"))
seed_rel("rel_bc", "TableB", "TableC",
         c("b1-c1", "b2-c2", "b2-c3", "b3-c3", "b4-c4", "b5-c5", "b6-c6", "b7-c7"))
cat("SEEDED (20 nodes, 15 edges), starting app on port 3987\n")
graph_viewer(conn, port = 3987, launch_browser = FALSE)
