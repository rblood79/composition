import "fake-indexeddb/auto";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import {
  createComponent,
  insertNodes,
  moveNodes,
  setFields,
  unlockOrigin,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setDataEntries } from "../../../../../../packages/shared/src/catalog/commands/data";
import type {
  CatalogReader,
  DataBindingRef,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { CatalogRowBinding } from "../../../../../../packages/shared/src/catalog/resolution/resolver";
import { CATALOG_EVENT_CALENDAR_VIEWS } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendar";
import { eventCalendarScene } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendarScene";
import type { EventCalendarSource } from "../../../../../../packages/shared/src/catalog/runtime/eventCalendarSource";
import { catalogBuilderBoundRows } from "../catalogDataRead";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import type { CatalogWorkspace } from "../workspace";
import { openWorkspace } from "./support/sampleWorldHarness";

/**
 * ADR-355 G5 — a bound EventCalendar's Canvas draws the events of the period it opens on. It read
 * the collection's first 100 rows, so a month whose events stand later in the table was empty where
 * the Preview drew them all. The oracle is the same scene over every row.
 */
const BODY = "project:node:home-body" as NodeId;
const CALENDAR = "project:node:calendar" as NodeId;
const COLLECTION = "data:collection:jobs" as DataBindingRef["collectionId"];
const BINDING = {
  collectionId: COLLECTION,
  fieldMap: {
    start: "data:field:f-start",
    end: "data:field:f-end",
    title: "data:field:f-title",
  },
} as unknown as DataBindingRef;
const DAY = 86_400_000;
const dayAt = (from: string, days: number) =>
  new Date(Date.parse(from) + days * DAY).toISOString().slice(0, 10);

type Row = { id: string; title: string; start: unknown; end?: unknown };
const collection = (rows: readonly Row[]) =>
  setDataEntries({
    puts: [
      {
        kind: "collection",
        id: COLLECTION,
        name: "Jobs",
        keyField: "f-id",
        schema: [
          { id: "f-id", key: "id", type: "string" },
          { id: "f-title", key: "title", type: "string" },
          { id: "f-start", key: "start", type: "datetime" },
          { id: "f-end", key: "end", type: "datetime" },
        ],
        mockData: rows,
        useMockData: true,
      } as never,
    ],
  });

/** Five jobs a day for 200 days from 2026-06-01: the first 100 rows end on 06-20. */
const ROWS: Row[] = Array.from({ length: 1000 }, (_, at) => {
  const day = dayAt("2026-06-01", Math.floor(at / 5));
  return {
    id: `j${at}`,
    title: `Job ${at}`,
    start: `${day}T0${at % 5}:00:00Z`,
    end: `${day}T0${(at % 5) + 1}:00:00Z`,
  };
});

const sourceOf = (workspace: CatalogWorkspace): EventCalendarSource => {
  for (const record of workspace.root.canvasInputs.values()) {
    const view = record.derivedProps?._eventCalendarView;
    if (typeof view === "string") return JSON.parse(view);
  }
  throw new Error("no calendar view on the Canvas");
};
const shownOf = (source: EventCalendarSource, view?: string) =>
  [...eventCalendarScene(source, undefined, view).byKey.values()]
    .map(({ row }) => row.collectionKey!)
    .sort();
const expected = (from: string, until: string) =>
  ROWS.filter(({ start }) => {
    const day = String(start).slice(0, 10);
    return day >= from && day < until;
  })
    .map(({ id }) => id)
    .sort();

describe("ADR-355 — an EventCalendar's Canvas rows", () => {
  let workspace: CatalogWorkspace;
  const date = (value: string) =>
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: CALENDAR }],
        props: { defaultDate: { kind: "set", value } },
      }),
    );

  beforeAll(async () => {
    workspace = await openWorkspace("calendar-rows", {
      bind: false,
      rows: true,
    });
    workspace.execute(collection(ROWS));
    const node: NodeEntry = {
      kind: "node",
      id: CALENDAR,
      definitionId: catalogPaletteDefinitionId(
        workspace.runtime.graph.library,
        "EventCalendar",
      ),
      children: [],
      props: {
        defaultDate: { kind: "set", value: "2026-09-15" },
        timeZone: { kind: "set", value: "UTC" },
      } as never,
      visual: {},
      sizing: {},
      descendantOverrides: [],
      binding: BINDING,
    };
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [node],
        rootIds: [CALENDAR],
        newId: workspace.newId,
      }),
    );
  });

  it("draws every event of a month past the first 100 rows", () => {
    // (September 2026's grid: Sun 08-30 ~ Sat 10-03.)
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-08-30", "2026-10-04"),
    );
  });

  it("reads the rows near that month only", () => {
    expect(sourceOf(workspace).rows.length).toBeLessThan(450);
  });

  it("every view it can switch to is inside the rows read", () => {
    const all = { ...sourceOf(workspace) };
    const week = shownOf(all, "week");
    expect(week).toEqual(expected("2026-09-13", "2026-09-20"));
    expect(shownOf(all, "agenda")).toEqual(
      expected("2026-09-01", "2026-10-01"),
    );
  });

  it("follows the date it opens on, with undo and redo", () => {
    date("2026-11-10");
    const november = expected("2026-11-01", "2026-12-06");
    expect(shownOf(sourceOf(workspace))).toEqual(november);
    workspace.undo();
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-08-30", "2026-10-04"),
    );
    workspace.redo();
    expect(shownOf(sourceOf(workspace))).toEqual(november);
  });

  it("follows a project variable the date reads", () => {
    const variable = (defaultValue: string) =>
      workspace.execute(
        setDataEntries({
          puts: [
            {
              kind: "projectVariable",
              id: "data:variable:opens",
              name: "opens",
              valueType: "string",
              defaultValue,
              persist: false,
            } as never,
          ],
        }),
      );
    variable("2026-07-10");
    date("{{ opens }}");
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-06-28", "2026-08-02"),
    );
    variable("2026-11-10");
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-11-01", "2026-12-06"),
    );
  });

  it("any rows, date, view and zone: what every row would draw", () => {
    const graph = workspace.runtime.graph as CatalogReader;
    const day = fc
      .integer({ min: -90, max: 90 })
      .map((n) => dayAt("2026-09-15", n));
    const stored = fc
      .tuple(
        day,
        fc.constantFrom(
          "",
          "T00:00:00Z",
          "T23:30:00-12:00",
          "T00:30:00+14:00",
          "T12:00:00",
        ),
      )
      .map(([value, time]) => value + time);
    const row = fc.record({
      start: fc.oneof(
        { weight: 9, arbitrary: stored },
        { weight: 1, arbitrary: fc.constantFrom(null, "soon") },
      ),
      end: fc.oneof(
        { weight: 3, arbitrary: stored },
        { weight: 2, arbitrary: fc.constant(null) },
      ),
    });
    fc.assert(
      fc.property(
        fc.array(row, { minLength: 101, maxLength: 160 }),
        fc.option(day, { nil: undefined }),
        fc.constantFrom(...CATALOG_EVENT_CALENDAR_VIEWS),
        fc.constantFrom(
          "UTC",
          "Pacific/Kiritimati",
          "Etc/GMT+12",
          "Asia/Seoul",
        ),
        fc.constantFrom(undefined, "sun", "mon", "sat"),
        fc.constantFrom(undefined, "hebrew", "islamic-civil", "buddhist"),
        fc.constantFrom(1, 3, 31),
        (
          values,
          defaultDate,
          view,
          timeZone,
          firstDayOfWeek,
          calendarSystem,
          daysInView,
        ) => {
          workspace.execute(
            collection(
              values.map((value, at) => ({
                id: `r${at}`,
                title: `${at}`,
                ...value,
              })),
            ),
          );
          const source = (binding: CatalogRowBinding, limit?: number) => ({
            view,
            props: {
              defaultDate,
              timeZone,
              firstDayOfWeek,
              calendarSystem,
              daysInView,
            },
            rows: catalogBuilderBoundRows(graph, binding, "items")!
              .slice(0, limit)
              .map(({ key, dateAxis }) => ({
                key,
                collectionKey: key,
                label: key,
                start: dateAxis?.start,
                end: dateAxis?.end,
              })),
          });
          const read = source({ ...BINDING, opensOn: { date: defaultDate } });
          const every = {
            ...read,
            rows: values.map((value, at) => ({
              key: `r${at}`,
              collectionKey: `r${at}`,
              label: `r${at}`,
              ...value,
            })),
          };
          expect(shownOf(read)).toEqual(shownOf(every));
        },
      ),
      { numRuns: 60 },
    );
  });

  it("an instance of a component around it reads its own date's rows", () => {
    workspace.execute(collection(ROWS));
    date("2026-07-10");
    const frame = "project:node:frame" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: frame,
            definitionId: catalogPaletteDefinitionId(
              workspace.runtime.graph.library,
              "frame",
            ),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [frame],
        newId: workspace.newId,
      }),
    );
    workspace.execute(
      moveNodes({
        ids: [CALENDAR],
        parent: { kind: "node", id: frame },
        newId: workspace.newId,
      }),
    );
    const instance = workspace.execute(
      createComponent({ id: frame, name: "Plan", newId: workspace.newId }),
    ).plan.selectAfter![0]!;
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-06-28", "2026-08-02"),
    );
    workspace.execute(
      setFields({
        targets: [
          {
            kind: "descendant",
            ownerId: instance,
            address: { instances: [instance], templatePath: [frame, CALENDAR] },
          },
        ],
        props: { defaultDate: { kind: "set", value: "2026-11-10" } },
      }),
    );
    expect(shownOf(sourceOf(workspace))).toEqual(
      expected("2026-11-01", "2026-12-06"),
    );
  });

  describe("the date is written where the binding is not", () => {
    const calendar = (
      props: NodeEntry["props"],
      extra: Partial<NodeEntry> = {},
    ): NodeEntry =>
      ({
        kind: "node",
        id: CALENDAR,
        definitionId: catalogPaletteDefinitionId(
          workspace.runtime.graph.library,
          "EventCalendar",
        ),
        children: [],
        props: { timeZone: { kind: "set", value: "UTC" }, ...props },
        visual: {},
        sizing: {},
        descendantOverrides: [],
        binding: BINDING,
        ...extra,
      }) as NodeEntry;
    const open = async (name: string, node: NodeEntry, rows = ROWS) => {
      workspace = await openWorkspace(name, { bind: false, rows: true });
      workspace.execute(collection(rows));
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [node],
          rootIds: [CALENDAR],
          newId: workspace.newId,
        }),
      );
    };
    const write = (id: NodeId, value: string) =>
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id }],
          props: { defaultDate: { kind: "set", value } },
        }),
      );

    it("an instance of a component whose root is the calendar", async () => {
      await open(
        "calendar-root",
        calendar({ defaultDate: { kind: "set", value: "2026-07-10" } }),
      );
      const instance = workspace.execute(
        createComponent({ id: CALENDAR, name: "Plan", newId: workspace.newId }),
      ).plan.selectAfter![0]!;
      write(instance, "2026-11-10");
      expect(shownOf(sourceOf(workspace))).toEqual(
        expected("2026-11-01", "2026-12-06"),
      );
    });

    it("nowhere: the calendar opens on its origin's date, not today", async () => {
      const ahead = ROWS.map((row, at) => {
        const day = dayAt("2026-08-10", Math.floor(at / 5));
        return { ...row, start: day, end: day };
      });
      await open("calendar-library-date", calendar({}), ahead);
      const source = sourceOf(workspace);
      const on = source.props.defaultDate as string;
      expect(on).toBe("2026-11-23");
      // (Every row read is near that date — not near the day the test runs.)
      const days = source.rows.map(({ start }) => String(start)).sort();
      expect([days[0], days.at(-1)]).toEqual(["2026-10-12", "2027-01-05"]);
    });

    it("an unlocked origin's root the calendar follows", async () => {
      await open("calendar-origin", calendar({}));
      const definitionId = catalogPaletteDefinitionId(
        workspace.runtime.graph.library,
        "EventCalendar",
      );
      workspace.execute(
        unlockOrigin({ definitionId, newId: workspace.newId } as never),
      );
      const root = (
        workspace.runtime.graph.getDefinition(definitionId) as {
          templateRootId: NodeId;
        }
      ).templateRootId;
      write(root, "2026-07-10");
      expect(shownOf(sourceOf(workspace))).toEqual(
        expected("2026-06-28", "2026-08-02"),
      );
    });

    it("an end only the event's template reads keeps the long event", async () => {
      const long: Row = {
        id: "long",
        title: "Long",
        start: "2026-06-01",
        end: "2026-12-01",
      };
      const { end: _end, ...fieldMap } = BINDING.fieldMap as Record<
        string,
        string
      >;
      await open(
        "calendar-template-end",
        calendar(
          { defaultDate: { kind: "set", value: "2026-09-15" } },
          { binding: { ...BINDING, fieldMap } as unknown as DataBindingRef },
        ),
        [long, ...ROWS.slice(1)],
      );
      const event = Object.values(
        workspace.runtime.graph.exportDocument().entries,
      ).find(
        (entry) =>
          entry.kind === "node" &&
          entry.repeat === true &&
          entry.definitionId === "lib:definition:type-EventCalendarEvent",
      ) as NodeEntry;
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: event.id }],
          props: { end: { kind: "set", value: "{end}" } },
        }),
      );
      expect(shownOf(sourceOf(workspace))).toContain("long");
    });
  });
});
