import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-342 G1 — one scope function (`treeAggregateScope.ts`) decides which rows of a hierarchy a
 * total · a group's aggregate · a parent row's sub-aggregate reads. The three readers go through
 * it; a reader that adds the rows up its own way fails here.
 */
const repo = resolve(__dirname, "../../../../../..");
const read = (path: string) =>
  readFileSync(resolve(repo, "packages/shared/src/catalog", path), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");
const count = (source: string, pattern: RegExp) =>
  (source.match(pattern) ?? []).length;

describe("ADR-342 G1 — the hierarchy's aggregate scope is one function", () => {
  const data = read("runtime/dataBinding.ts");
  const groups = read("runtime/tableGroupRows.ts");
  it("the tree's totals row and a parent row's sub-aggregate read their rows through `catalogTreeAggregateRows`", () => {
    // (the tree's totals · a parent's branch · a grouped hierarchy's totals)
    expect(count(data, /\bcatalogTreeAggregateRows\(/g)).toBe(3);
  });
  it("a group row's aggregates filter their rows through `catalogTreeScopeHolds`", () => {
    expect(count(groups, /\bcatalogTreeScopeHolds\(/g)).toBe(1);
  });
  it("a hierarchy's totals row never reads the rows it kept as paths (`kept`) — only those that passed (`hit`)", () => {
    const at = data.indexOf("function treeBoundRows(");
    const end = data.indexOf("function catalogPinnedRowOrder(", at);
    const tree = data.slice(at, end);
    expect(tree).toMatch(/hit\[index\] = 1|=\s*hit\[index\]\s*=\s*1/);
    expect(tree).not.toMatch(/catalogRowTotals\([^)]*kept/);
  });
  it("the scope is never decided per consumer: the `leaves` scope literal stays in the scope file", () => {
    for (const file of ["runtime/dataBinding.ts", "runtime/tableGroupRows.ts"])
      expect(read(file)).not.toMatch(/["']leaves["']/);
  });
});
