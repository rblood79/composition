import "fake-indexeddb/auto";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  LibraryDefinitionId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { catalogLocaleWithCalendar } from "../../../../../../packages/shared/src/catalog/runtime/calendarFormat";
import type { CatalogTextMeasure } from "../compositionRoot";
import { renderCatalogDom } from "../domBinding";
import { editContractFixture } from "./support/editContractFixture";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A date component's locale and calendar system (react-aria.adobe.com Calendar "International
 * calendars"): one value on the component root — the Canvas header title, the Canvas grid and the
 * DOM (RAC Calendar in its `I18nProvider`) read it; unset = the environment's locale. Before, the
 * template bound a fixed `ko-KR` to the Canvas grid only, so the grid, the header and the Preview
 * showed three formats.
 */
const BODY = "project:node:home-body" as NodeId;
const FIELD = "project:node:field" as NodeId;
const FRAME = "project:node:frame" as NodeId;
const set = <T>(value: T) => ({ kind: "set" as const, value });
const measure: CatalogTextMeasure = (value, font) => ({
  width: value.length * font.fontSize * 0.5,
  exactWidth: value.length * font.fontSize * 0.5,
  minWidth: value.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

async function place(type: string, frame = false) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:date-locale" as EntryId<"project">,
        name: "Date locale",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `date-locale-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      locale: "en-US",
      textMeasure: measure,
    },
  );
  const parent = frame ? FRAME : BODY;
  if (frame)
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: FRAME,
            definitionId: "lib:definition:type-frame" as LibraryDefinitionId,
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: [FRAME],
        newId: workspace.newId,
      }),
    );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: parent },
      entries: [
        {
          kind: "node",
          id: FIELD,
          definitionId:
            `lib:definition:origin-component-${type}` as LibraryDefinitionId,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [FIELD],
      newId: workspace.newId,
    }),
  );
  const root = workspace.root;
  const part = (typeName: string) =>
    [...root.canvasInputs.values()].find(
      (record) => root.typeOf(record) === typeName,
    )!;
  const html = () =>
    renderToStaticMarkup(
      renderCatalogDom(root, root.recordsOfSource(frame ? FRAME : FIELD)[0]!),
    );
  const write = (props: Record<string, string | number>, id: NodeId = FIELD) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [key, set(value)]),
        ),
      }),
    );
  return { root, part, html, write };
}

const text = (markup: string) => markup.replace(/<[^>]*>/g, "");

describe("date locale — one value on the component, read by the Canvas and the DOM", () => {
  it("Calendar: header title, grid and DOM follow the Calendar's locale and calendar system", async () => {
    const { part, html, write } = await place("calendar");
    const canvas = () => ({
      // (ADR-256 Phase 9: RAC's CalendarHeading writes its month — the header row holds it.)
      title: part("CalendarHeading").derivedProps?.children,
      grid: {
        locale: part("CalendarGrid").derivedProps?.locale,
        calendarSystem: part("CalendarGrid").derivedProps?.calendarSystem,
      },
    });
    // The parts hold no locale of their own (the template bound a fixed `ko-KR` to them).
    for (const name of ["CalendarHeader", "CalendarHeading", "CalendarGrid"])
      expect(part(name).props.locale).toBeUndefined();
    // Unset: the environment's locale on both sides.
    expect(canvas().grid).toEqual({ locale: "en-US", calendarSystem: "" });
    expect(text(html())).toContain(String(canvas().title));
    write({ locale: "ko-KR" });
    expect(canvas().grid).toEqual({ locale: "ko-KR", calendarSystem: "" });
    expect(canvas().title).toMatch(/년/);
    expect(text(html())).toContain(String(canvas().title));
    // (RAC's weekday header in the Calendar's locale.)
    expect(html()).toMatch(/>일</);
    write({ calendarSystem: "buddhist" });
    expect(canvas().grid).toEqual({
      locale: "ko-KR",
      calendarSystem: "buddhist",
    });
    expect(canvas().title).toMatch(/불기/);
    expect(text(html())).toContain(String(canvas().title));
  });

  it("DateField: its locale reaches the Canvas segments and the DOM alike", async () => {
    const { root, part, html, write } = await place("datefield");
    const segments = () => {
      const id = part("DateInput").id;
      root.getGeometry([id]);
      return (root.dateSegmentPaint(id)?.runs ?? [])
        .map((run) => run.text)
        .join("");
    };
    const dom = () =>
      text(
        /<div[^>]*class="react-aria-DateInput"[^>]*>.*?<\/div><\/div>|<div[^>]*class="react-aria-DateInput"[^>]*>.*?<\/div>/.exec(
          html(),
        )?.[0] ?? "",
      ).replace(/[⁦-⁩]/g, "");
    expect(dom()).toContain(segments());
    write({ locale: "de-DE" });
    expect(segments()).not.toBe("mm/dd/yyyy");
    expect({ dom: dom(), canvas: segments() }).toEqual({
      dom: segments(),
      canvas: segments(),
    });
  });

  it("DatePicker: its locale reaches the Canvas segments of the DateInput in its control Group (ADR-256 Phase 6b)", async () => {
    const { root, part, write } = await place("datepicker");
    const segments = () => {
      const id = part("DateInput").id;
      root.getGeometry([id]);
      return (root.dateSegmentPaint(id)?.runs ?? [])
        .map((run) => run.text)
        .join("");
    };
    // (The DateInput sits in the picker's Group — the owner is the picker past it.)
    expect(
      root.typeOf(root.canvasInputs.get(part("DateInput").parentId)!),
    ).toBe("Group");
    const before = segments();
    write({ locale: "de-DE" });
    expect(segments()).not.toBe(before);
    expect(segments()).toMatch(/^tt\.mm\.jjjj$/);
  });

  // (RAC's `I18nProvider`: the nearest locale — a calendar system alone does not replace it.)
  it.each(["datefield", "datepicker", "daterangepicker"])(
    "%s: a frame's locale reaches both sides, with and without a calendar system",
    async (type) => {
      const { root, part, html, write } = await place(type, true);
      const segments = () => {
        const id = part("DateInput").id;
        root.getGeometry([id]);
        return (root.dateSegmentPaint(id)?.runs ?? [])
          .map((run) => run.text)
          .join("");
      };
      const dom = () => text(html()).replace(/[\u2066-\u2069]/g, "");
      const english = segments();
      expect(dom()).toContain(english);
      write({ locale: "de-DE" }, FRAME);
      expect(segments()).not.toBe(english);
      expect(dom()).toContain(segments());
      write({ calendarSystem: "gregory" });
      expect(segments()).toMatch(/^tt\.mm\.jjjj/);
      expect(dom()).toContain(segments());
      write({ locale: "" }, FRAME);
      expect(segments()).toBe(english);
      expect(dom()).toContain(english);
    },
  );

  it.each(["calendar", "rangecalendar"])(
    "%s: a frame's locale reaches its title with a calendar system alone",
    async (type) => {
      const { part, html, write } = await place(type, true);
      const title = () =>
        String(part("CalendarHeading").derivedProps?.children);
      write({ locale: "ko-KR" }, FRAME);
      write({ calendarSystem: "buddhist" });
      expect(title()).toMatch(/불기/);
      expect(text(html())).toContain(title());
    },
  );

  it("NumberField: a field locale overrides the frame until cleared on both sides", async () => {
    const { part, html, write } = await place("numberfield", true);
    const expectValue = (formatted: string) => {
      expect(part("Input").derivedProps?.placeholder).toBe(formatted);
      expect(/<input\b[^>]*\svalue="([^"]*)"/.exec(html())?.[1]).toBe(
        formatted,
      );
    };
    write({ value: "1234.5", maxValue: 5000, step: 0.5 });
    write({ locale: "de-DE" }, FRAME);
    expectValue("1.234,5");
    write({ locale: "en-US" }, FRAME);
    write({ locale: "de-DE" });
    expectValue("1.234,5");
    write({ locale: "" });
    expectValue("1,234.5");
    write({ locale: "de-DE" }, FRAME);
    expectValue("1.234,5");
    write({ locale: "en-US" });
    expectValue("1,234.5");
  });

  it.each([
    ["1234.5", "1.234,5", "1.235"],
    ["6000", "6.000", "5.000"],
    ["-1", "-1", "0"],
  ])(
    "NumberField: validate preserves %s and snap applies the bounds and step",
    async (value, raw, snapped) => {
      const { part, html, write } = await place("numberfield");
      write({ locale: "de-DE", minValue: 0, maxValue: 5000, step: 1, value });
      for (const [commitBehavior, expected] of [
        ["validate", raw],
        ["snap", snapped],
      ] as const) {
        write({ commitBehavior });
        expect(part("Input").derivedProps?.placeholder).toBe(expected);
        expect(/<input\b[^>]*\svalue="([^"]*)"/.exec(html())?.[1]).toBe(
          expected,
        );
      }
    },
  );

  it("Slider: a frame's locale formats the value text on both sides", async () => {
    const { part, html, write } = await place("slider", true);
    write({ value: 1234, maxValue: 9999 });
    expect(part("SliderOutput").props.children).toBe("1,234");
    write({ locale: "de-DE" }, FRAME);
    expect(part("SliderOutput").props.children).toBe("1.234");
    expect(text(html())).toContain("1.234");
  });

  it("a locale that already names a calendar takes the authored one", () => {
    expect(catalogLocaleWithCalendar("ko-KR-u-ca-buddhist", "gregory")).toBe(
      "ko-KR-u-ca-gregory",
    );
    expect(catalogLocaleWithCalendar("en-US", "not a calendar")).toBe("en-US");
  });

  it("the Properties panel offers the locale and the calendar system as choices", () => {
    for (const type of [
      "Calendar",
      "RangeCalendar",
      "DateField",
      "DatePicker",
      "DateRangePicker",
    ]) {
      const fields = editContractFixture(type).fields;
      const locale = fields.find((field) => field.key === "locale")!;
      const system = fields.find((field) => field.key === "calendarSystem")!;
      expect(locale.options?.map((option) => option.value)).toContain("ko-KR");
      expect(locale.options?.[0]?.value).toBe("");
      expect(system.options?.map((option) => option.value)).toContain(
        "buddhist",
      );
    }
    expect(
      editContractFixture("TimeField").fields.some(
        (field) => field.key === "locale",
      ),
    ).toBe(true);
  });
});
