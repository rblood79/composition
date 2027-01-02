import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  calendarBinding,
  calendarGridBinding,
  calendarHeaderBinding,
  calendarHeadingBinding,
  calendarMonthBinding,
  rangeCalendarBinding,
} from "../../../../../../packages/shared/src/catalog/bindings";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { migrateCatalogEntriesS2 } from "../../../../../../packages/shared/src/catalog/document/s2PropAlignment";
import type {
  CatalogEntry,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogCalendarGridSize } from "../../../../../../packages/shared/src/catalog/resolvers/resolveCatalogRuleCanvasBox";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { catalogRuleShapes } from "../ruleShapes";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * Calendar width (사용자 2026-10-13 「size 삭제하고 레퍼런스처럼 폭에 반응하는 크기까지」): RAC · S2
 * Calendar take no `size`. A month's grid is 7 cells of 30 (+ the tds' 2px padding — 238 wide) and
 * shrinks with its parent; a calendar given a width — wider or narrower (사용자 「캘린더 크기를 변경해도 캘린더
 * 폭은 고정이다」) — its grid fills it; the day cells follow (`W / 7 - 4`). The Canvas lays the grid out
 * and re-measures its height at that width; the DOM sheet does the same with a fixed-layout table of
 * square cells (2026-11-18 — the S2 grid row holds the grids directly, and a table is no size
 * container). The heading group (S2 `div.heading`) above it shares its width. An old document's
 * `size` is dropped on load.
 */
const FRAME = "project:node:frame" as NodeId;
const OWNER = "project:node:calendar" as NodeId;
const TYPES = ["Calendar", "RangeCalendar"] as const;
const set = <T>(value: T) => ({ kind: "set" as const, value });

async function open(
  type: (typeof TYPES)[number],
  frameWidth?: number,
  calendarWidth?: number,
) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:calendar-width" as const,
        name: "Calendar width",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `calendar-width-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
      locale: "en-US",
    },
  );
  const calendar = {
    kind: "node",
    id: OWNER,
    definitionId: catalogPaletteDefinitionId(library, type),
    children: [],
    props: {},
    visual: {},
    sizing: calendarWidth === undefined ? {} : { width: set(calendarWidth) },
    descendantOverrides: [],
  } as unknown as NodeEntry;
  const frame = {
    kind: "node",
    id: FRAME,
    definitionId: "lib:definition:type-frame",
    children: [OWNER],
    props: {},
    layout: { display: set("flex"), flexDirection: set("column") },
    visual: {},
    sizing: { width: set(frameWidth) },
    descendantOverrides: [],
  } as unknown as NodeEntry;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: "project:node:home-body" as NodeId },
      entries: frameWidth === undefined ? [calendar] : [frame, calendar],
      rootIds: [frameWidth === undefined ? OWNER : FRAME],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const records = [...root.canvasInputs.values()];
  const calendarRecord = records.find((item) => item.sourceId === OWNER)!;
  const under = (id: string, type: string): string[] =>
    root.canvasInputs
      .get(id)!
      .children.flatMap((child) => [
        ...(root.typeOf(root.canvasInputs.get(child)!) === type ? [child] : []),
        ...under(child, type),
      ]);
  const box = (id: string) => root.getGeometry([id]).get(id)!;
  const one = (type: string) => under(calendarRecord.id, type)[0]!;
  return { library, workspace, root, calendar: calendarRecord.id, one, box };
}

const gridShape = (rows: string[][]) => ({
  rows: rows.length,
  emptyRows: rows.filter((row) => row.every((cell) => cell === "")).length,
});

describe("Calendar · RangeCalendar width = the references' (no size)", () => {
  it("no calendar binding takes a size", () => {
    for (const binding of [
      calendarBinding,
      rangeCalendarBinding,
      calendarMonthBinding,
      calendarHeaderBinding,
      calendarHeadingBinding,
      calendarGridBinding,
    ])
      expect(Object.keys(binding.props.accepts)).not.toContain("size");
  });

  for (const type of TYPES)
    it(`${type}: 238 wide by itself — the month and its grid of 30 cells`, async () => {
      const { root, calendar, one, box } = await open(type);
      const grid = one("CalendarGrid");
      const model = JSON.parse(
        String(root.canvasInputs.get(grid)!.derivedProps?._calendarGrid),
      ) as { rows: string[][] };
      const { rows, emptyRows } = gridShape(model.rows);
      expect(box(calendar).width).toBe(238);
      expect(box(one("CalendarMonth")).width).toBe(238);
      expect([box(grid).width, box(grid).height]).toEqual([
        238,
        30 + (rows - emptyRows) * 34 + emptyRows * 4,
      ]);
    });

  for (const type of TYPES)
    it(`${type}: in a narrower parent it shrinks to it — cells a seventh less the td padding, the header row fixed`, async () => {
      const { root, calendar, one, box } = await open(type, 175);
      const grid = one("CalendarGrid");
      const model = JSON.parse(
        String(root.canvasInputs.get(grid)!.derivedProps?._calendarGrid),
      ) as { rows: string[][] };
      const { rows, emptyRows } = gridShape(model.rows);
      expect(box(calendar).width).toBe(175);
      expect(box(one("CalendarMonth")).width).toBe(175);
      const cell = 175 / 7 - 4;
      expect([box(grid).width, box(grid).height]).toEqual([
        175,
        30 + (rows - emptyRows) * (cell + 4) + emptyRows * 4,
      ]);
      expect(
        catalogCalendarGridSize(7, rows, emptyRows, 175)!.height,
      ).toBeCloseTo(box(grid).height);
      // The header row keeps its 30 squares at the ends (its heading group's nav Buttons).
      expect(box(one("CalendarHeader")).width).toBe(175);
      const navs = root.canvasInputs
        .get(one("CalendarMonth"))!
        .children.filter(
          (child) => root.typeOf(root.canvasInputs.get(child)!) === "Button",
        );
      expect(navs.map((nav) => box(nav).width)).toEqual([30, 30]);
    });

  for (const type of TYPES)
    it(`${type}: 칸이 글자 줄보다 좁으면 줄 높이는 글자 줄이다`, async () => {
      const { root, one, box } = await open(type, 110);
      const grid = one("CalendarGrid");
      const { rows, emptyRows } = gridShape(
        (
          JSON.parse(
            String(root.canvasInputs.get(grid)!.derivedProps?._calendarGrid),
          ) as { rows: string[][] }
        ).rows,
      );
      // (`{typography.text-sm--line-height}` — the sheet's CalendarCell line, 18.)
      expect(box(grid).height).toBeCloseTo(
        30 + (rows - emptyRows) * (18 + 4) + emptyRows * 4,
      );
    });

  for (const [type, width] of [
    ["Calendar", 400],
    ["RangeCalendar", 400],
    ["Calendar", 180],
  ] as const)
    it(`${type} given a width (${width}): its month fills it — the cells grow or shrink with it`, async () => {
      const { root, calendar, one, box } = await open(type, undefined, width);
      const grid = one("CalendarGrid");
      const model = JSON.parse(
        String(root.canvasInputs.get(grid)!.derivedProps?._calendarGrid),
      ) as { rows: string[][] };
      const { rows, emptyRows } = gridShape(model.rows);
      expect(box(calendar).width).toBe(width);
      expect(box(one("CalendarMonth")).width).toBe(width);
      expect(box(one("CalendarHeader")).width).toBe(width);
      const cell = width / 7 - 4;
      expect(box(grid).width).toBe(width);
      expect(box(grid).height).toBeCloseTo(
        30 + (rows - emptyRows) * (cell + 4) + emptyRows * 4,
      );
    });

  it("the Canvas grid draws its cells at its laid-out width", async () => {
    const { workspace, root, one } = await open("Calendar", 175);
    const grid = root.canvasInputs.get(one("CalendarGrid"))!;
    const shapes = (width: number) =>
      catalogRuleShapes({
        node: grid,
        rect: { width, height: 200 },
        rule: workspace.runtime.graph.library.rules.get(
          "CalendarGrid" as never,
        )!,
        type: "CalendarGrid",
        authoredVisual: {},
      }).filter((shape) => shape.type === "text") as Array<{
        x: number;
        maxWidth?: number;
      }>;
    // The weekday row: one column per seventh (cell + the tds' 4).
    const columns = (width: number) =>
      shapes(width)
        .slice(0, 7)
        .map((shape) => [Math.round(shape.x * 10) / 10, shape.maxWidth]);
    expect(columns(238)).toEqual(
      Array.from({ length: 7 }, (_, col) => [col * 34 + 2, 30]),
    );
    expect(columns(406)).toEqual(
      Array.from({ length: 7 }, (_, col) => [col * 58 + 2, 54]),
    );
    expect(columns(175)).toEqual(
      Array.from({ length: 7 }, (_, col) => [
        Math.round((col * 25 + 2) * 10) / 10,
        21,
      ]),
    );
  });

  it("the DOM sheet: a grid 7 cells of 30 by itself, filling a calendar given a width; its cells follow its width", () => {
    const styles = join(
      dirname(fileURLToPath(import.meta.url)),
      "../../../../../../packages/shared/src/components/styles",
    );
    const common = readFileSync(join(styles, "CalendarCommon.css"), "utf8");
    // ADR-345: a catalog grid's box · cells are the CalendarGrid rule's sheet; the cell side is the
    //   variable the renderer writes from that rule.
    const sheet = readFileSync(
      join(styles, "generated/CalendarGrid.css"),
      "utf8",
    );
    const grid = sheet.slice(
      sheet.indexOf(".react-aria-CalendarGrid:where([data-catalog-id]) {"),
    );
    expect(grid.slice(0, grid.indexOf("}"))).toMatch(
      /width: calc\(7 \* \(var\(--calendar-cell, 30px\) \+ 2 \* var\(--spacing-2xs\)\)\);\s*flex: 1 1 auto;\s*max-width: 100%;\s*min-width: 0;\s*table-layout: fixed;/,
    );
    // (a cell is its column less the td padding — a square)
    expect(sheet).toMatch(/\.react-aria-CalendarCell \{\s*aspect-ratio: 1;/);
    expect(common + sheet).not.toContain("cqw");
    for (const sheet of [
      "CalendarCommon.css",
      "Calendar.css",
      "RangeCalendar.css",
      "generated/Calendar.css",
      "generated/CalendarGrid.css",
      "generated/RangeCalendar.css",
    ])
      expect(readFileSync(join(styles, sheet), "utf8"), sheet).not.toContain(
        "[data-size",
      );
  });

  it("load migration: an old calendar's size and its parts' are dropped once", async () => {
    const { library, workspace } = await open("Calendar");
    const entries = JSON.parse(
      JSON.stringify(workspace.root.runtime.graph.exportDocument().entries),
    ) as Record<string, CatalogEntry>;
    type Writes = Record<string, { kind: string; value?: unknown }>;
    const owner = entries[OWNER] as NodeEntry & { props: Writes };
    owner.props.size = set("L");
    owner.props.firstDayOfWeek = set("mon");
    const parts = [...library.templates.values()].filter((template) =>
      template.definitionId === catalogPaletteDefinitionId(library, "Calendar")
        ? false
        : /type-Calendar(Month|Header|Heading|Grid)$/.test(
            template.definitionId,
          ),
    );
    expect(parts.length).toBeGreaterThan(0);
    owner.descendantOverrides = parts.map((template) => ({
      kind: "patch",
      address: { templatePath: [template.id] },
      props: { size: set("S") },
    })) as unknown as NodeEntry["descendantOverrides"];
    expect(migrateCatalogEntriesS2(entries, library)).toBe(true);
    // (a changed entry is a new object in its slot — ADR-359)
    const migrated = entries[OWNER] as typeof owner;
    expect(migrated.props.size).toBeUndefined();
    expect(migrated.props.firstDayOfWeek).toEqual(set("mon"));
    for (const override of migrated.descendantOverrides)
      expect(
        (override as { props?: Writes }).props?.size,
        String(override.address.templatePath),
      ).toBeUndefined();
  });
});
