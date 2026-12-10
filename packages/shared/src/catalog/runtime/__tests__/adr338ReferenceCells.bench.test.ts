import { writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { describe, expect, it } from "vitest";
import { catalogBoundRows } from "../dataBinding";

/**
 * ADR-338 G2 (b) — the reading cost of reference cells (`ADR338_BENCH=1`, `ADR338_BENCH_OUT=<file>`).
 * The same seeded rows with 2 reference columns (2 targets × 10 fields) and the control: the same
 * rows with the two columns declared as plain text. Miss = the source rows replaced · a target's
 * rows replaced (the unfavorable inputs), hit = the same rows read again. Warm-up 10 · 100 runs
 * (ADR-284 G4's conditions). Synthetic rows — scale only.
 */
const RUN = !!process.env.ADR338_BENCH;
const TARGETS = 50;
const FIELDS = Array.from({ length: 10 }, (_, at) => `v${at}`);

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rowsOf(count: number) {
  const next = seeded(count);
  return Array.from({ length: count }, (_, at) => ({
    id: `r${at}`,
    name: `Person ${Math.floor(next() * count * 4)}`,
    city: `City ${Math.floor(next() * 50)}`,
    amount: Math.floor(next() * 1_000_000) / 100,
    qty: Math.floor(next() * 500),
    team: `t${Math.floor(next() * TARGETS)}`,
    shop: `s${Math.floor(next() * TARGETS)}`,
  }));
}
const targetRows = (prefix: string) =>
  Array.from({ length: TARGETS }, (_, at) => ({
    id: `${prefix}${at}`,
    ...Object.fromEntries(FIELDS.map((key) => [key, `${prefix}-${key}-${at}`])),
  }));
const target = (id: string, prefix: string, rows = targetRows(prefix)) => ({
  id,
  name: id,
  useMockData: true,
  schema: [
    { id: `${prefix}-id`, key: "id", type: "string" },
    ...FIELDS.map((key) => ({ id: `${prefix}-${key}`, key, type: "string" })),
  ],
  mockData: rows,
});
const source = (rows: object[], references: boolean) => ({
  id: "orders",
  name: "orders",
  useMockData: true,
  schema: [
    ...["id", "name", "city"].map((key) => ({
      id: `o-${key}`,
      key,
      type: "string",
    })),
    { id: "o-amount", key: "amount", type: "number" },
    { id: "o-qty", key: "qty", type: "number" },
    ...(
      [
        ["team", "teams", "t-id"],
        ["shop", "shops", "s-id"],
      ] as const
    ).map(([key, collectionId, keyField]) =>
      references
        ? {
            id: `o-${key}`,
            key,
            type: "reference",
            reference: { collectionId, keyField },
          }
        : { id: `o-${key}`, key, type: "string" },
    ),
  ],
  mockData: rows,
});
const BINDING = { collectionId: "data:collection:orders", fieldMap: {} };

function percentile(values: number[], at: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[
    Math.min(sorted.length - 1, Math.ceil(at * sorted.length) - 1)
  ]!;
}

describe("ADR-338 G2 — reference cells' cost", () => {
  const sizes = RUN ? [100, 1_000, 10_000] : [20];
  const runs = RUN ? 100 : 1;
  const warm = RUN ? 10 : 0;
  it("reads the same rows with and without reference columns", () => {
    const table: Record<string, unknown>[] = [];
    for (const size of sizes) {
      const base = rowsOf(size);
      // (Arms interleaved — the two run in the same heap state.)
      for (const kind of ["rows", "target", "hit"] as const) {
        const times: Record<string, number[]> = { plain: [], reference: [] };
        const held = {
          plain: source(base, false),
          reference: source(base, true),
        };
        const shops = target("shops", "s");
        let teams = target("teams", "t");
        for (let run = 0; run < runs + warm; run += 1) {
          if (kind === "target") teams = target("teams", "t");
          for (const arm of ["plain", "reference"] as const) {
            const table =
              kind === "rows"
                ? source(
                    base.map((row) => ({ ...row })),
                    arm === "reference",
                  )
                : held[arm];
            const started = performance.now();
            const rows = catalogBoundRows(
              BINDING as never,
              [table, teams, shops] as never,
              "items",
              100,
              0,
              {
                sorts: [{ key: "amount", direction: "ascending" }],
              } as never,
            )!;
            const took = performance.now() - started;
            if (run >= warm) times[arm]!.push(took);
            expect(rows.length).toBe(Math.min(size, 100));
          }
        }
        const read = (arm: string) => ({
          p50: +percentile(times[arm]!, 0.5).toFixed(3),
          p95: +percentile(times[arm]!, 0.95).toFixed(3),
        });
        table.push({
          size,
          kind,
          plain: read("plain"),
          reference: read("reference"),
          deltaP95: +(
            percentile(times.reference!, 0.95) - percentile(times.plain!, 0.95)
          ).toFixed(3),
        });
      }
    }
    if (process.env.ADR338_BENCH_OUT)
      writeFileSync(
        process.env.ADR338_BENCH_OUT,
        JSON.stringify(
          {
            node: process.version,
            cpu: cpus()[0]?.model,
            heapUsedMB: Math.round(process.memoryUsage().heapUsed / 1e6),
            warm,
            runs,
            table,
          },
          null,
          2,
        ),
      );
  }, 600_000);
});
