import { describe, expect, it } from "vitest";
import type { DataOp } from "@composition/shared";
import { buildSampleChange } from "../build";
import {
  chartTable,
  type ChartTableOptions,
  SAMPLE_CHART_TABLES,
} from "../chartTables";
import { SAMPLE_CONCEPT_TABLES } from "../concepts";
import { findSampleWorlds } from "../mark";
import type { SampleRow, SampleWorldInput } from "../types";

/** ADR-355 — the two tables made for a chart alone (breakdown §16 Phase 5-D, J1 ~ J5). */
const make = (
  name: string,
  input: Partial<SampleWorldInput> = {},
  options?: ChartTableOptions,
) => {
  const { ops } = buildSampleChange(
    {
      industry: "enterprise",
      size: "medium",
      seed: 1,
      refDate: "2026-12-31",
      locale: "ko",
      ...input,
    },
    [],
    { newId: () => "0123456789abcdef", base: chartTable(name, options) },
  );
  return ops as Extract<DataOp, { op: "create_collection" }>[];
};
const rowsOf = (name: string, input?: Partial<SampleWorldInput>) =>
  make(name, input)[0]!.rows as SampleRow[];
const WORLDS = (["small", "medium", "large"] as const).flatMap((size) =>
  (["ko", "en"] as const).flatMap((locale) =>
    // (A Thursday, a Sunday, a leap day.)
    ["2026-12-31", "2027-01-03", "2028-02-29"].flatMap((refDate) =>
      [1, 7, 20261231, 987654321].map((seed) => ({
        size,
        locale,
        refDate,
        seed,
      })),
    ),
  ),
);
const DAY = 86_400_000;

describe("ADR-355 — the tables for a chart", () => {
  it("J1 · J2 · J3 a day's prices: low to high, working days up to the date, from the day before", () => {
    for (const world of WORLDS) {
      const rows = rowsOf("prices", world) as Record<string, number>[];
      const at = rows.map((row) => Date.parse(`${row.date}T00:00:00Z`));
      const wrong = rows.filter((row, index) => {
        const { open, high, low, close, volume } = row as {
          [key: string]: number;
        };
        const week = new Date(at[index]!).getUTCDay();
        const before = rows[index - 1]?.close;
        return !(
          low! > 0 &&
          low! <= Math.min(open!, close!) &&
          high! >= Math.max(open!, close!) &&
          Number.isInteger(volume) &&
          volume! > 0 &&
          week > 0 &&
          week < 6 &&
          (index === 0 || at[index]! > at[index - 1]!) &&
          (before === undefined || Math.abs(open! / before - 1) < 0.01)
        );
      });
      expect([world, wrong]).toEqual([world, []]);
      const now = Date.parse(`${world.refDate}T00:00:00Z`);
      expect(at.at(-1)! <= now && now - at.at(-1)! <= 2 * DAY).toBe(true);
      // (Days went up, and days went down.)
      const up = rows.filter((row) => row.close! > row.open!).length;
      expect(up > rows.length * 0.2 && up < rows.length * 0.8).toBe(true);
      expect(rows).toHaveLength(
        { small: 30, medium: 60, large: 250 }[world.size],
      );
    }
  });

  it("J4 a group counts those in several: every part of it holds someone", () => {
    for (const world of WORLDS) {
      const rows = rowsOf("overlaps", world);
      const size = (...names: string[]) =>
        rows.find(
          (row) =>
            String(row.sets).split(" & ").sort().join() ===
            [...names].sort().join(),
        )!.size as number;
      const [a, b, c] = rows.slice(0, 3).map((row) => String(row.sets)) as [
        string,
        string,
        string,
      ];
      expect(rows).toHaveLength(7);
      const all = size(a, b, c);
      for (const [one, two, three] of [
        [a, b, c],
        [b, c, a],
        [c, a, b],
      ] as const) {
        expect(size(one, two) - all).toBeGreaterThan(0);
        expect(
          size(one) - size(one, two) - size(one, three) + all,
        ).toBeGreaterThan(0);
      }
      expect(all).toBeGreaterThan(0);
    }
  });

  it("J5 the same inputs make the same rows; the language changes the words and the currency", () => {
    for (const name of Object.keys(SAMPLE_CHART_TABLES))
      expect(make(name)).toEqual(make(name));
    expect(rowsOf("prices", { seed: 2 })).not.toEqual(rowsOf("prices"));
    expect(rowsOf("overlaps", { locale: "en" }).map((row) => row.size)).toEqual(
      rowsOf("overlaps").map((row) => row.size),
    );
    const volumes = (locale: "ko" | "en") =>
      rowsOf("prices", { locale }).map((row) => [row.date, row.volume]);
    expect(volumes("en")).toEqual(volumes("ko"));
    expect(
      /[가-힣]/.test(
        JSON.stringify(
          Object.keys(SAMPLE_CHART_TABLES).map((name) =>
            make(name, { locale: "en" }),
          ),
        ),
      ),
    ).toBe(false);
  });

  it("one table, found again by its name, and no world of it", () => {
    for (const name of Object.keys(SAMPLE_CHART_TABLES)) {
      const ops = make(name);
      expect(ops.map((op) => op.op)).toEqual(["create_collection"]);
      const tables = ops.map((op) => ({
        id: op.id!,
        keyField: op.keyField,
        schema: op.schema as never,
      }));
      expect(findSampleWorlds(tables, SAMPLE_CONCEPT_TABLES)).toEqual([]);
      expect(findSampleWorlds(tables, [name])[0]!.tables).toEqual({
        [name]: ops[0]!.id,
      });
      expect(make(name, { size: "structure" })[0]!.rows).toEqual([]);
    }
  });

  it("gaps and worst values leave the key, the rows' number and the types", () => {
    for (const name of Object.keys(SAMPLE_CHART_TABLES))
      for (const options of [
        { blankRate: 0.5 },
        { blankRate: 0.9 },
        { worstCase: true },
        { worstCase: true, blankRate: 0.5 },
      ]) {
        const plain = rowsOf(name);
        const rows = make(name, {}, options)[0]!.rows as SampleRow[];
        const key = name === "prices" ? "date" : "sets";
        expect(rows.map((row) => row[key])).toEqual(
          plain.map((row) => row[key]),
        );
        const values = rows.flatMap(({ [key]: _key, ...rest }) =>
          Object.values(rest).filter((value) => value !== null),
        );
        expect(values.every((value) => typeof value === "number")).toBe(true);
        expect(rows).not.toEqual(plain);
        expect(make(name, {}, options)).toEqual(make(name, {}, options));
      }
  });
});
