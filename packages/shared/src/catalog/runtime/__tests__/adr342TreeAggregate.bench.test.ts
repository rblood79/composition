import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";
import type { CatalogRowSlices } from "../tableRowSlices";

/**
 * ADR-342 HC8 (data layer) — the cost of the 「Total over」 scope and the sub-aggregates on a
 * 10,000-row hierarchy, depth 6, read the way a sort click · a search keystroke reads it (one
 * `catalogBoundRows` call with the Table's slices). Run with `ADR342_BENCH=1`
 * (`ADR342_BENCH_OUT=<file>` writes the table). Alternating arms (A B A B …), median of 3 pairs.
 *
 * Q1: synthetic rows (a 5-way tree — row i's parent is (i − 1) / 5, depth 6) — scale only. Q2: the
 * unfavorable reads are every row open (all 10,000 row records built) and a search that keeps a
 * third of the rows (their paths stay). Q3: the control arm is `all` · sub-aggregates off (the
 * pre-ADR-342 read). This is the data layer's share; the frame cost (sort click · search input in
 * Chrome at 1x · 4x) is measured in the live harness, not here.
 */
const RUN = !!process.env.ADR342_BENCH;
const ROWS = Number(process.env.ADR342_BENCH_ROWS ?? 10000);
const READS = Number(process.env.ADR342_BENCH_READS ?? 20);
const SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-name", key: "name", type: "string" },
  { id: "f-parent", key: "parent", type: "string" },
  { id: "f-status", key: "status", type: "number" },
];
const DATA = Array.from({ length: ROWS }, (_, i) => ({
  id: `r${i}`,
  name: `Row ${(i * 7919) % ROWS}`,
  parent: i === 0 ? null : `r${Math.floor((i - 1) / 5)}`,
  // (Parents of the first three levels are empty — their sub-aggregates are drawn.)
  status: i < 31 ? null : (i * 31) % 97,
}));
const COLLECTION = [
  {
    id: "bench",
    name: "Bench",
    schema: SCHEMA,
    mockData: DATA,
    useMockData: true,
  },
] as never;
const BINDING = {
  collectionId: "bench",
  fieldMap: { parentId: "data:field:f-parent" },
} as never;
type Arm = { scope: "all" | "leaves"; sub: boolean };
const read = (arm: Arm, open: boolean, search: boolean) => {
  const slices: CatalogRowSlices = {
    tree: {
      expanded: open ? "all" : [],
      ...(arm.sub
        ? {
            parentAggregates: [
              { key: "status", fn: "sum" as const, tree: arm.scope },
            ],
          }
        : {}),
    },
    totals: [{ key: "status", fn: "sum", tree: arm.scope }],
    sorts: [{ key: "name", direction: "ascending" }],
    ...(search ? { search: { text: "1", keys: ["name"] } } : {}),
  };
  const start = performance.now();
  for (let i = 0; i < READS; i += 1)
    catalogBoundRows(BINDING, COLLECTION, "items", 100000, 0, slices);
  return (performance.now() - start) / READS;
};
const median = (values: number[]) =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

describe.runIf(RUN)(
  "ADR-342 HC8 — 계층 합계 범위 · 하위 집계의 읽기 비용 (데이터 층)",
  () => {
    it("교대 측정 — 비율 표", () => {
      const lines: string[] = [
        `rows ${ROWS} · reads/arm ${READS} · node ${process.version}`,
        "read | control (all · sub off) ms | leaves · off ms (ratio) | leaves · on ms (ratio)",
      ];
      const worst: number[] = [];
      for (const [label, open, search] of [
        ["collapsed", false, false],
        ["all open", true, false],
        ["search 「1」", false, true],
      ] as const) {
        // warm-up
        read({ scope: "all", sub: false }, open, search);
        const control: number[] = [];
        const leaves: number[] = [];
        const withSub: number[] = [];
        for (let pair = 0; pair < 3; pair += 1) {
          control.push(read({ scope: "all", sub: false }, open, search));
          leaves.push(read({ scope: "leaves", sub: false }, open, search));
          control.push(read({ scope: "all", sub: false }, open, search));
          withSub.push(read({ scope: "leaves", sub: true }, open, search));
        }
        const c = median(control);
        const l = median(leaves);
        const s = median(withSub);
        worst.push(l / c, s / c);
        lines.push(
          `${label} | ${c.toFixed(2)} | ${l.toFixed(2)} (${(l / c).toFixed(2)}) | ${s.toFixed(2)} (${(s / c).toFixed(2)})`,
        );
      }
      const table = lines.join("\n");
      console.log(table);
      if (process.env.ADR342_BENCH_OUT)
        writeFileSync(process.env.ADR342_BENCH_OUT, `${table}\n`);
      expect(worst.length).toBeGreaterThan(0);
    }, 600_000);
  },
);
