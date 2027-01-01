import "fake-indexeddb/auto";
import {
  CHART_FAMILY_OF,
  CHART_ROLE_KEYS,
  computeChartScene,
  loadChartFamily,
  type ChartProps,
} from "@composition/rendering";
import { beforeAll, describe, expect, it } from "vitest";
import { loadFormulaEngine } from "../../../../../../packages/shared/src/collections/formula/engine";
import { connectSample } from "../../panels/datatable/presets/world/connect";
import { SAMPLE_INDUSTRIES } from "../../panels/datatable/presets/world/types";
import type { DataField } from "../../../types/builder/data.types";
import type { SampleUse } from "../../panels/datatable/presets/world/types";
import {
  SAMPLE_USES,
  sampleUsesOf,
} from "../../panels/datatable/presets/world/uses";
import { openConnect, sampleFor, shown } from "./support/sampleConnect";
import { collectionsOf, tables } from "./support/sampleWorldHarness";

/** ADR-355 G5 — each declared connection in a document (breakdown §8 · §12). */
beforeAll(async () => {
  await loadFormulaEngine();
  await Promise.all(
    [...new Set([...Object.values(CHART_FAMILY_OF), "art" as const])].map(
      loadChartFamily,
    ),
  );
});
/** How a value is shown (written apart from the resolver's way). */
function nameOf(field: DataField): (value: unknown) => string {
  if (field.options)
    return (value) =>
      field.options!.find((option) => option.value === value)?.label ?? "";
  const target = tables().find(
    (table) => table.id === field.reference?.collectionId,
  );
  if (!target) return (value) => String(value ?? "");
  const [key, title] = [target.keyField, target.titleField].map(
    (id) => target.schema.find((item) => item.id === id)!.key,
  );
  return (value) =>
    String(target.mockData.find((row) => row[key!] === value)?.[title!] ?? "");
}

describe.each(SAMPLE_INDUSTRIES)("ADR-355 connect — %s", (industry) => {
  const offered = [
    ...new Set(
      SAMPLE_USES.flatMap((use) =>
        (use.charts ?? [undefined]).flatMap((type) =>
          sampleUsesOf(industry, use.component, type).filter(
            (one) => one === use,
          ),
        ),
      ),
    ),
  ];

  it("lists and date axes: one step, the declared roles, the rows' own names", async () => {
    const site = await openConnect("lists");
    const { workspace, host, add, connect, owner } = site;
    const empty: string[] = [];
    for (const use of offered.filter((one) => !one.charts)) {
      const at = `${use.component} ${use.table}`;
      const id = add(use.component);
      const depth = workspace.runtime.historyDepth.undo;
      const made = await connect(id, use, industry);
      expect([at, workspace.runtime.historyDepth.undo]).toEqual([
        at,
        depth + 1,
      ]);
      expect([at, host.readBack(id, made.id)]).toEqual([at, true]);
      const key = (ref: string) =>
        made.schema.find((field) => `data:field:${field.id}` === ref)?.key;
      expect([
        at,
        Object.fromEntries(
          Object.entries(owner(id).binding!.fieldMap).map(([role, ref]) => [
            role,
            key(ref),
          ]),
        ),
      ]).toEqual([
        at,
        Object.fromEntries(
          Object.entries(use.roles ?? {}).map(([role, path]) => [
            role,
            String(path).split(".")[1],
          ]),
        ),
      ]);
      const texts = shown(site, id);
      // (No `{field}` is left as it was written, and the rows are there.)
      expect([at, texts.filter((text) => text.includes("{#"))]).toEqual([
        at,
        [],
      ]);
      if (!texts.length) empty.push(at);
      // The item's own texts say the row's values: a choice by its label, a reference by its name.
      for (const path of Object.values(use.template ?? {})) {
        if (Array.isArray(path)) {
          // (Several fields in one text: 「request · decision」.)
          expect([at, texts.some((text) => text.includes(" · "))]).toEqual([
            at,
            true,
          ]);
          continue;
        }
        const key = String(path).split(".")[1]!;
        const field = made.schema.find((item) => item.key === key)!;
        const names = nameOf(field);
        const said = made.mockData
          .map((row) => names(row[key]))
          .filter((text) => text !== "");
        expect([at, key, said.some((text) => texts.includes(text))]).toEqual([
          at,
          key,
          true,
        ]);
      }
      if (use.take === "path")
        expect([at, texts.length > 1]).toEqual([at, true]);
      // One step back takes the tables and the connection together.
      workspace.undo();
      await workspace.runtime.settled();
      expect([at, collectionsOf(workspace).length]).toEqual([at, 0]);
      expect([at, host.readBack(id, made.id)]).toEqual([at, false]);
      workspace.undo();
      await workspace.runtime.settled();
    }
    expect(empty).toEqual([]);
  });

  it("every kind of Chart draws the declared table with the declared roles", async () => {
    const { workspace, add, connect, node } = await openConnect("charts");
    let drawn = 0;
    const wrong: unknown[] = [];
    for (const use of offered)
      for (const chartType of use.charts ?? []) {
        const at = `${chartType} ${use.table}`;
        const id = add("Chart", chartType);
        const made = await connect(id, use, industry);
        const props = node(id).props as Record<
          string,
          { kind: string; value?: unknown } | undefined
        >;
        const now = sampleFor(use, industry);
        // (It is there by now: nothing more would be made.)
        expect([at, now.made.ops]).toEqual([at, []]);
        const expected = connectSample(
          use,
          chartType,
          now.made,
          now.existing,
        ).chart!;
        for (const role of [...CHART_ROLE_KEYS, "dataMode"])
          if (
            JSON.stringify(props[role]?.value) !==
            JSON.stringify(expected[role])
          )
            wrong.push([at, role, props[role]?.value, expected[role]]);
        const record = workspace.root.canvasInputs.get(
          workspace.root.recordsOfSource(id)[0]!,
        )!;
        const values = record.props as unknown as ChartProps & {
          data?: readonly Record<string, unknown>[];
        };
        const rows = values.data ?? [];
        if (use.take === "first" && rows.length !== 1)
          wrong.push([at, "one row", rows.length]);
        const scene = computeChartScene(
          { ...values, isAnimationActive: false },
          rows as never,
          { width: 720, height: 420 },
        );
        const errors = (scene.diagnostics ?? []).filter(
          (item) =>
            item.severity === "error" ||
            // (A size of 0 has no mark; a place has one always.)
            (item.code === "values.excluded" &&
              /^(map|globe|bubbleMap|routeMap)$/.test(chartType)),
        );
        const marks = scene.marks.filter((mark) =>
          [
            "seriesIndex",
            "paint",
            "fillSeries",
            "strokeSeries",
            "fillPaint",
            "strokePaint",
          ].some((key) => key in mark),
        ).length;
        // (No rows: nothing to draw, and nothing wrong with the connection.)
        const none = computeChartScene(
          { ...values, isAnimationActive: false },
          [],
          { width: 720, height: 420 },
        );
        if (
          !none.empty ||
          none.pending ||
          none.diagnostics?.some((item) => item.severity === "error")
        )
          wrong.push([at, "no rows", none.empty, none.diagnostics]);
        if (errors.length || scene.empty || !marks || !rows.length)
          wrong.push([
            at,
            rows.length,
            scene.empty,
            marks,
            errors.map((e) => e.code),
          ]);
        else drawn += 1;
        expect(made.id).toBeTruthy();
      }
    expect(wrong).toEqual([]);
    expect(drawn).toBeGreaterThan(60);
  });
});
