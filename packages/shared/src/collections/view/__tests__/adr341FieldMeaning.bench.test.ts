import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { runViewQueries } from "../evaluate";
import type { ViewQuery } from "../../../catalog/document/types";

/**
 * ADR-341 HC2 · G4 — the added cost of a choice field (`options`) on sort · group · candidate
 * values at 10,000 rows (run with `ADR341_BENCH=1`; `ADR341_BENCH_OUT=<file>` writes the table).
 * Conditions = ADR-284 G4: node · warm-up 10 · 100 runs, `runViewQueries` direct (no memo).
 *
 * Q1: synthetic rows (seeded, shuffled) — scale only. Q2: the unfavorable input is a shuffled
 * status column with many rows per code and values outside the choices. Q3: the control arm is the
 * same schema without the declaration (Phase 0 baseline); the choice arm is added in Phase 5.
 * Candidate values (`recordFacet`) run as a grouped view of the field with `count` — the same
 * evaluator call, so the `group` operation covers them.
 */
const RUN = !!process.env.ADR341_BENCH;
const SIZES = (process.env.ADR341_BENCH_ROWS ?? "10000").split(",").map(Number);
const RUNS = Number(process.env.ADR341_BENCH_RUNS ?? 100);
const WARM = 10;

const CODES = ["A", "B", "C", "D", "E", "F", "G", "H"] as const;
interface Row {
  id: string;
  status: string;
  serial: string;
  qty: number;
}
const CONTROL_SCHEMA = [
  { id: "f-id", key: "id", type: "string" },
  { id: "f-status", key: "status", type: "string" },
  { id: "f-serial", key: "serial", type: "string" },
  { id: "f-qty", key: "qty", type: "number" },
];
const f = (id: string) => [`data:field:${id}` as const];

/** mulberry32 — the same rows every run. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRows(count: number): Row[] {
  const next = seeded(count);
  return Array.from({ length: count }, (_, i) => {
    const pick = Math.floor(next() * (CODES.length + 1));
    return {
      id: `r${i}`,
      // (One in nine is a code outside the choices — the unfavorable case.)
      status: pick < CODES.length ? CODES[pick]! : `X${i % 7}`,
      serial: String(Math.floor(next() * 1e13)).padStart(13, "0"),
      qty: Math.floor(next() * 500),
    };
  });
}

const NO_WHERE = { id: "where", op: "and", items: [] } as const;
interface Operation {
  label: string;
  views: readonly [ViewQuery, ViewQuery];
}
const OPERATIONS: Operation[] = [
  {
    label: "sort — status",
    views: [
      {
        where: NO_WHERE,
        sort: [{ field: f("f-status"), direction: "ascending" }],
      },
      {
        where: NO_WHERE,
        sort: [{ field: f("f-status"), direction: "descending" }],
      },
    ] as unknown as readonly [ViewQuery, ViewQuery],
  },
  {
    label: "group — status · count (candidate values)",
    views: [0, 1].map(
      (i): ViewQuery =>
        ({
          where: i
            ? {
                id: "where",
                op: "and",
                items: [{ id: "c", fields: [f("f-qty")], op: "gt", value: 50 }],
              }
            : NO_WHERE,
          groupBy: [f("f-status")],
          aggregates: [{ fn: "count", as: "count" }],
        }) as unknown as ViewQuery,
    ) as unknown as readonly [ViewQuery, ViewQuery],
  },
];

const run = (
  rows: readonly Row[],
  view: ViewQuery,
  schema: readonly unknown[],
) =>
  runViewQueries(rows, {
    queries: [view],
    schema: schema as typeof CONTROL_SCHEMA,
    today: "2026-12-13",
    resolve: (value) => ({ value }),
  }).rows;

const quantile = (xs: number[], p: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))]!;
};
function time(body: (i: number) => void) {
  for (let i = 0; i < WARM; i += 1) body(i);
  const times: number[] = [];
  for (let i = 0; i < RUNS; i += 1) {
    const s = performance.now();
    body(i);
    times.push(performance.now() - s);
  }
  return { median: quantile(times, 0.5), p95: quantile(times, 0.95) };
}

/** The arms — `choice` is the same schema with `options` on `f-status` (Phase 5 — sorting by the choices' order). */
const CHOICE_SCHEMA = CONTROL_SCHEMA.map((field) =>
  field.id === "f-status"
    ? {
        ...field,
        options: CODES.map((value) => ({ value, label: `Code ${value}` })),
      }
    : field,
);
const ARMS: Record<string, readonly unknown[]> = {
  control: CONTROL_SCHEMA,
  choice: CHOICE_SCHEMA,
};

describe("ADR-341 field meaning — sort · group · candidate values cost", () => {
  it("each arm returns the same row counts", () => {
    const rows = makeRows(1000);
    for (const op of OPERATIONS)
      for (const i of [0, 1] as const) {
        const counts = Object.values(ARMS).map(
          (schema) => run(rows, op.views[i], schema).length,
        );
        expect(new Set(counts).size).toBe(1);
      }
  });

  it.runIf(RUN)(
    "bench",
    () => {
      const lines: string[] = [];
      for (const size of SIZES) {
        const rows = makeRows(size);
        for (const op of OPERATIONS)
          for (const [arm, schema] of Object.entries(ARMS)) {
            const t = time((i) => run(rows, op.views[i % 2]!, schema));
            lines.push(
              `| ${size} | ${op.label} | ${arm} | ${t.median.toFixed(2)} | ${t.p95.toFixed(2)} |`,
            );
          }
      }
      const table = [
        "| rows | operation | arm | median (ms) | p95 (ms) |",
        "| --- | --- | --- | --- | --- |",
        ...lines,
      ].join("\n");
      console.log(
        `\nADR-341 field meaning bench (node ${process.version}, warm-up ${WARM}, ${RUNS} runs)\n${table}\n`,
      );
      if (process.env.ADR341_BENCH_OUT)
        writeFileSync(process.env.ADR341_BENCH_OUT, `${table}\n`);
    },
    600_000,
  );
});
