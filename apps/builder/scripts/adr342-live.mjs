#!/usr/bin/env node
// ADR-342 G5 live — the whole series in a real Builder → Publish tab, one run:
//   g1  totals scope · parent sub-aggregates (Canvas · Preview)
//   g2  query-format presets against a fake Spring server
//   g3  top level first → a parent's children when it opens (30,000 rows)
//   g4  condition · totals row · units on every level's request
//   g5  a Tree over the same data · switching hierarchies
//   adr322-g6  Cascader regression (the shared level-by-level machinery)
//   hc8  production sort click and search input ratios (HC8 ≤ 1.10, CPU 1x · 4x)
// Each script is its own page session (its own project, its own fake server); this runner only
// runs them in order and sums their PASS / FAIL lines. Exit 1 if any line fails or a script dies.
//   BUILDER_URL=http://localhost:5173 node apps/builder/scripts/adr342-live.mjs
import { spawnSync } from "node:child_process";

const SCRIPTS = [
  "adr342-g1-live.mjs",
  "adr342-g2-live.mjs",
  "adr342-g3-live.mjs",
  "adr342-g4-live.mjs",
  "adr342-g5-live.mjs",
  "adr322-g6-live.mjs",
  "adr342-hc8-live.mjs",
];
const dir = new URL(".", import.meta.url).pathname;
let pass = 0;
let fail = 0;
const dead = [];
for (const script of SCRIPTS) {
  console.log(`\n== ${script}`);
  const run = spawnSync("node", [`${dir}${script}`], {
    cwd: process.cwd(),
    encoding: "utf8",
    env: process.env,
    timeout: 20 * 60 * 1000,
  });
  const out = `${run.stdout ?? ""}${run.stderr ?? ""}`;
  process.stdout.write(out);
  const lines = out.split("\n");
  pass += lines.filter((line) => /^PASS /.test(line)).length;
  const failed = lines.filter((line) => /^FAIL /.test(line)).length;
  fail += failed;
  if (run.status !== 0 && failed === 0) dead.push(script);
}
console.log(
  `\nADR-342 live: ${pass} PASS · ${fail} FAIL · scripts that stopped without a result: ${dead.length ? dead.join(", ") : "none"}`,
);
process.exit(fail === 0 && dead.length === 0 ? 0 : 1);
