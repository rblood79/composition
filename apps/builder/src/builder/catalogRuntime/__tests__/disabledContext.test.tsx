import "fake-indexeddb/auto";
import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { resolveToken, type TokenRef } from "@composition/rendering";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogConsumerNode } from "../compositionRoot";
import { catalogCanvasNodeData } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { proportionalTextMeasure } from "./support/proportionalTextMeasure";

/**
 * An owner's `isDisabled` reaches its Buttons through RAC's context in the DOM; the Canvas derives the
 * same (`presence.ts` `contextDisabledButton`). Each Button's `data-disabled` = its record's, before and
 * after the owner's flag is written (the step's own dependents), and nothing is dimmed twice.
 */
const BODY = "project:node:home-body" as NodeId;
const NODE = "project:node:owner" as NodeId;

async function place(type: string) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:disabled-context" as EntryId<"project">,
        name: "Disabled context",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `disabled-context-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
      locale: "en-US",
      textMeasure: proportionalTextMeasure,
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: NODE,
          definitionId:
            `lib:definition:origin-component-${type}` as LibraryDefinitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [NODE],
      newId: workspace.newId,
    }),
  );
  const { root } = workspace;
  const write = (props: Record<string, unknown>) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: NODE }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set" as const, value: value as never },
          ]),
        ),
      }),
    );
  const of = (...types: string[]) =>
    [...root.canvasInputs.values()].filter((record) =>
      types.includes(root.typeOf(record)),
    );
  const isDisabled = (record: CatalogConsumerNode) =>
    record.props.isDisabled === true ||
    record.derivedProps?.isDisabled === true;
  /** The drawn Buttons' disabled state, `[record id, Canvas, DOM]`. */
  const buttons = async () => {
    const view = render(renderCatalogDom(root, root.recordsOfSource(NODE)[0]!));
    // (A FilterBar's DOM is a lazy chunk.)
    await waitFor(() =>
      expect(view.container.querySelector("button")).not.toBeNull(),
    );
    const rows = of("Button", "ActionButton").flatMap((record) => {
      const element = view.container.querySelector(
        `button[data-catalog-id="${record.id}"]`,
      );
      return element
        ? [
            {
              id: record.sourceId,
              canvas: isDisabled(record),
              dom: element.hasAttribute("data-disabled"),
            },
          ]
        : [];
    });
    view.unmount();
    return rows;
  };
  return { root, write, of, isDisabled, buttons };
}

const disabledText = () =>
  String(resolveToken("{color.disabled-content}" as TokenRef, "light"));

afterEach(cleanup);

describe("an owner's isDisabled reaches the same Buttons on both sides", () => {
  it.each([
    "filterbar",
    "accordion",
    "disclosure",
    "calendar",
    "rangecalendar",
  ])("%s", async (type) => {
    const { write, buttons } = await place(type);
    const rest = await buttons();
    expect(rest.length).toBeGreaterThan(0);
    for (const row of rest)
      expect(row).toMatchObject({ canvas: false, dom: false });
    write({ isDisabled: true });
    for (const row of await buttons())
      expect(row).toMatchObject({ canvas: true, dom: true });
    write({ isDisabled: false });
    expect(await buttons()).toEqual(rest);
  });

  it.each(["filterbar", "accordion", "disclosure", "calendar"])(
    "%s: the Buttons' glyphs · words take the disabled color",
    async (type) => {
      const { root, write, of, isDisabled } = await place(type);
      const colors = (on = false) =>
        of("Button", "ActionButton")
          // (A FilterBar's dialogs give their own Button context.)
          .filter((button) => !on || isDisabled(button))
          .flatMap((button) => button.children)
          .map((id) => root.canvasInputs.get(id)!)
          .filter(
            (child) =>
              !child.hidden && ["Icon", "Text"].includes(root.typeOf(child)),
          )
          .map((child) =>
            String(child.derivedProps?.color ?? child.visual.color),
          );
      const rest = colors();
      expect(rest).not.toContain(disabledText());
      write({ isDisabled: true });
      expect(new Set(colors(true))).toEqual(new Set([disabledText()]));
      write({ isDisabled: false });
      expect(colors()).toEqual(rest);
    },
  );

  it.each(["accordion", "disclosure", "calendar", "rangecalendar"])(
    "%s: its root is not dimmed (S2 — the disabled color only)",
    async (type) => {
      const { root, write } = await place(type);
      write({ isDisabled: true });
      const id = root.recordsOfSource(NODE)[0]!;
      expect(catalogCanvasNodeData(root, String(id)).effects ?? []).toEqual([]);
    },
  );

  it("Calendar: Min · Max close the way past them on both sides", async () => {
    const { write, buttons } = await place("calendar");
    write({ value: "2026-11-15", minValue: "2026-11-05" });
    const rows = await buttons();
    expect(rows.map((row) => row.canvas)).toEqual(rows.map((row) => row.dom));
    expect(rows.map((row) => row.canvas)).toEqual([true, false]);
    write({ maxValue: "2026-11-20" });
    const both = await buttons();
    expect(both.map((row) => [row.canvas, row.dom])).toEqual([
      [true, true],
      [true, true],
    ]);
  });

  it("Calendar: a disabled one shows every day disabled and none selected", async () => {
    const { write, of } = await place("calendar");
    write({ value: "2026-11-15" });
    const grid = () =>
      JSON.parse(String(of("CalendarGrid")[0]!.derivedProps?._calendarGrid));
    expect(grid().selected).toHaveLength(1);
    write({ isDisabled: true });
    expect(grid().selected).toBeUndefined();
    expect(grid().disabled).toHaveLength(30);
  });

  it("ColorSwatchPicker: its items take the rule's disabled opacity", async () => {
    const { write, of } = await place("colorswatchpicker");
    const opacity = () =>
      new Set(
        of("ColorSwatchPickerItem").map((item) => item.derivedProps?._opacity),
      );
    expect(opacity()).toEqual(new Set([undefined]));
    write({ isDisabled: true });
    expect(opacity()).toEqual(new Set([0.2]));
    write({ isDisabled: false });
    expect(opacity()).toEqual(new Set([undefined]));
  });
});

/**
 * S2 `Calendar` · `RangeCalendar` `errorMessage`: a node under the grid, shown while RAC finds the value
 * invalid, as wide as the calendar (S2 `contain: inline-size`) — before, the DOM alone added the text and
 * a long one widened the calendar.
 */
describe("a calendar's error text", () => {
  const LONG = "Choose a day the hangar is open for this aircraft. ".repeat(4);
  it.each(["calendar", "rangecalendar"])("%s", async (type) => {
    const { root, write, of } = await place(type);
    const calendar = root.recordsOfSource(NODE)[0]!;
    const rect = (id: string) => root.getGeometry([id]).get(id)!;
    const dom = () => {
      const view = render(renderCatalogDom(root, calendar));
      const text = view.container.querySelector(
        '[slot="errorMessage"]',
      )?.textContent;
      view.unmount();
      return text;
    };
    const errors = () => of("FieldError").filter((record) => !record.hidden);
    const rest = rect(String(calendar));
    write({ errorMessage: LONG });
    // (A valid calendar shows none.)
    expect(errors()).toHaveLength(0);
    expect(dom()).toBeUndefined();
    write({ isInvalid: true });
    expect(errors()).toHaveLength(1);
    expect(dom()).toBe(LONG);
    const error = rect(errors()[0]!.id);
    const now = rect(String(calendar));
    expect(now.width).toBe(rest.width);
    expect(error.width).toBe(rest.width);
    // (Wrapped at that width: more than one line, inside the calendar.)
    const line = 14 * 1.2857142857142858;
    expect(error.height).toBeGreaterThan(line * 3);
    expect(now.height).toBeGreaterThanOrEqual(rest.height + error.height);
    write({ isInvalid: false });
    expect(errors()).toHaveLength(0);
    expect(rect(String(calendar)).height).toBe(rest.height);
  });

  it("Calendar: a value past Min shows it without `isInvalid` (RAC `isValueInvalid`)", async () => {
    const { write, of } = await place("calendar");
    write({ errorMessage: "Too early", value: "2026-11-01" });
    const shown = () => of("FieldError").filter((record) => !record.hidden);
    expect(shown()).toHaveLength(0);
    write({ minValue: "2026-11-05" });
    expect(shown()).toHaveLength(1);
    write({ value: "2026-11-06" });
    expect(shown()).toHaveLength(0);
  });

  it("a picker shows its own error, not its calendar's", async () => {
    const { root, write, of } = await place("datepicker");
    write({ isInvalid: true, errorMessage: "Pick a day" });
    const shown = of("FieldError").filter((record) => !record.hidden);
    expect(
      shown.map((record) =>
        root.typeOf(root.canvasInputs.get(record.parentId)!),
      ),
    ).toEqual(["DatePicker"]);
  });
});
