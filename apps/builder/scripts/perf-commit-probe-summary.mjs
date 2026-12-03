// ADR-330 Phase 0 — perf-commit-probe.js 결과 요약 (진단 전용). 뿌리 컴포넌트별 다시 그림 · mount · commit 합.
//   node apps/builder/scripts/perf-commit-probe-summary.mjs <out 디렉터리 또는 frame JSON> [부류=select]
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const [input, cls = "select"] = process.argv.slice(2);
const file = statSync(input).isDirectory()
  ? join(
      input,
      readdirSync(input).find((f) => f.endsWith(".json")),
    )
  : input;
const log = JSON.parse(readFileSync(file, "utf8")).results[cls]?.counts
  ?.fiberProbe?.log;
if (!log)
  throw new Error(`${cls}: fiberProbe 기록 없음 (PERF_INIT_SCRIPT 확인)`);
const commits = log.filter((e) => e.work != null);
const byRoot = new Map();
let work = 0;
let mounted = 0;
for (const e of commits) {
  work += e.work;
  mounted += e.mounted;
  for (const [key, [w, m]] of e.sub) {
    const root = key.split(">").pop().replace("(mount)", "") || "(top)";
    const row = byRoot.get(root) ?? { work: 0, mounted: 0, commits: 0 };
    row.work += w;
    row.mounted += m;
    row.commits += 1;
    byRoot.set(root, row);
  }
}
console.log(`commit ${commits.length} · 다시 그림 ${work} · mount ${mounted}`);
for (const [root, r] of [...byRoot]
  .sort((a, b) => b[1].work - a[1].work)
  .slice(0, 15))
  console.log(
    `${root.padEnd(32)} ${String(r.work).padStart(7)} (${((100 * r.work) / work).toFixed(1)}%) mount ${r.mounted} commit ${r.commits}`,
  );
