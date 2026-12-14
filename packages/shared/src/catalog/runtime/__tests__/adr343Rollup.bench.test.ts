import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";

/**
 * ADR-343 HC3 (`ADR343_BENCH=1`, `ADR343_BENCH_OUT=<file>`) — 부모 1,000 행 × 자식 10,000 행 표의 행 읽기.
 * 대조군 (집계 필드 없는 같은 표) 과, 같은 틀에 집계 필드 3 개 (개수 · 사용 합 · 사용 최대) 를 더한
 * arm (Phase 4) 을 잰다 — 게이트: 불리 입력 (`rows` · `children`) 의 증분 p95 ≤ 16 ms, `hit` 증분 ≤ 0.1 ms. 불리한 입력: `rows` = 부모 행 교체 · `children` = 자식 행 교체, `hit` = 같은 행 다시 읽기.
 * 조건은 ADR-338 bench 와 같다 (warm-up 10 · 100 회). 합성 행 — 규모 전용.
 */
const RUN = !!process.env.ADR343_BENCH;
const PARENTS = 1_000;
const CHILDREN = 10_000;

const parentRows = () =>
  Array.from({ length: PARENTS }, (_, at) => ({
    id: `p${at}`,
    name: `Engine ${(at * 7919) % PARENTS}`,
    hours: (at * 31) % 5_000,
  }));
const childRows = () =>
  Array.from({ length: CHILDREN }, (_, at) => ({
    id: `c${at}`,
    engine: `p${(at * 13) % PARENTS}`,
    used: (at * 17) % 900,
    cap: 1_000,
  }));
const ROLLUP_FIELDS = [
  {
    id: "e-parts",
    key: "parts",
    type: "number",
    rollup: { from: { collectionId: "parts", field: "c-engine" }, fn: "count" },
  },
  {
    id: "e-used",
    key: "usedSum",
    type: "number",
    rollup: {
      from: { collectionId: "parts", field: "c-engine" },
      fn: "sum",
      field: "c-used",
    },
  },
  {
    id: "e-peak",
    key: "usedMax",
    type: "number",
    rollup: {
      from: { collectionId: "parts", field: "c-engine" },
      fn: "max",
      field: "c-used",
    },
  },
];
const parents = (rows: object[], withRollups = false) => ({
  id: "engines",
  name: "engines",
  useMockData: true,
  schema: [
    { id: "e-id", key: "id", type: "string" },
    { id: "e-name", key: "name", type: "string" },
    { id: "e-hours", key: "hours", type: "number" },
    ...(withRollups ? ROLLUP_FIELDS : []),
  ],
  mockData: rows,
});
const children = (rows: object[]) => ({
  id: "parts",
  name: "parts",
  useMockData: true,
  schema: [
    { id: "c-id", key: "id", type: "string" },
    {
      id: "c-engine",
      key: "engine",
      type: "reference",
      reference: { collectionId: "data:collection:engines", keyField: "e-id" },
    },
    { id: "c-used", key: "used", type: "number" },
    { id: "c-cap", key: "cap", type: "number" },
  ],
  mockData: rows,
});
const BINDING = { collectionId: "data:collection:engines", fieldMap: {} };

function percentile(values: number[], at: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.ceil(at * sorted.length) - 1)
  ]!;
}

function measure(withRollups: boolean) {
  const runs = RUN ? 100 : 1;
  const warm = RUN ? 10 : 0;
  const table: { kind: string; p50: number; p95: number }[] = [];
  const baseParents = parentRows();
  const baseChildren = childRows();
  for (const kind of ["rows", "children", "hit"] as const) {
    const times: number[] = [];
    const heldParents = parents(baseParents, withRollups);
    const heldChildren = children(baseChildren);
    for (let run = 0; run < runs + warm; run += 1) {
      const parent =
        kind === "rows"
          ? parents(
              baseParents.map((row) => ({ ...row })),
              withRollups,
            )
          : heldParents;
      const child =
        kind === "children"
          ? children(baseChildren.map((row) => ({ ...row })))
          : heldChildren;
      const started = performance.now();
      const rows = catalogBoundRows(
        BINDING as never,
        [parent, child] as never,
        "items",
        100,
        0,
        { sorts: [{ key: "hours", direction: "ascending" }] } as never,
      )!;
      const took = performance.now() - started;
      if (run >= warm) times.push(took);
      expect(rows.length).toBe(100);
      if (withRollups && run === 0)
        expect(typeof rows[0]!.values.parts).toBe("number");
    }
    table.push({
      kind,
      p50: +percentile(times, 0.5).toFixed(3),
      p95: +percentile(times, 0.95).toFixed(3),
    });
  }
  return { warm, runs, table };
}

describe("ADR-343 HC3 — 부모 × 자식 표의 행 읽기", () => {
  it("대조군 (집계 필드 없는 같은 표) 과 집계 필드 3 개 arm", () => {
    const control = measure(false);
    const rollup = measure(true);
    const increment = rollup.table.map((row, at) => ({
      kind: row.kind,
      p50: +(row.p50 - control.table[at]!.p50).toFixed(3),
      p95: +(row.p95 - control.table[at]!.p95).toFixed(3),
    }));
    if (process.env.ADR343_BENCH_OUT)
      writeFileSync(
        process.env.ADR343_BENCH_OUT,
        JSON.stringify(
          {
            node: process.version,
            cpu: cpus()[0]?.model,
            warm: control.warm,
            runs: control.runs,
            control: control.table,
            rollup: rollup.table,
            increment,
          },
          null,
          2,
        ),
      );
    if (RUN) {
      const by = (kind: string) => increment.find((row) => row.kind === kind)!;
      expect(by("rows").p95).toBeLessThanOrEqual(16);
      expect(by("children").p95).toBeLessThanOrEqual(16);
      expect(by("hit").p95).toBeLessThanOrEqual(0.1);
    }
  }, 600_000);
});
