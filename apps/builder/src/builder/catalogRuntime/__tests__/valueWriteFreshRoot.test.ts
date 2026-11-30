import "fake-indexeddb/auto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  addRecord,
  createComponent,
  duplicateNodes,
  insertNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  catalogInstancePropertyPlan,
  catalogInstancePropertyScope,
  catalogPropertyCommands,
  catalogPropertyView,
} from "../componentProperties";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A value write's records are the ones a fresh root draws (2026-11-29 — found by
 * `originKeyWriteSweep.test.ts`, the same before ADR-326):
 *
 * 1. A fresh root derived a record before its owner (`flatten` holds children first): a part that
 *    reads its owner's derived values drew without them until the next edit — a disabled
 *    SelectBoxGroup's check boxes enabled, an emphasized ActionBar's count badge without the bar's
 *    static scheme.
 * 2. A step derived a record after the parts that read its derived values: a ProgressBar turned
 *    from `staticColor: auto` to white kept a black label (the scheme `auto` had resolved to).
 * 3. A field's own button · TokenInput were not its dependents: a ComboBox disabled in the panel
 *    kept an enabled trigger.
 * 4. A Table projects its Columns onto its header, rows and cells: a record in it resolved on its
 *    own path had no other Column — the Table lost its column list, a later Column its place, a
 *    cell its range key. A prop of a Table, of one of its parts or of anything in its header
 *    resolves the Table's subtree again as a region (the projection can reorder the header and
 *    the rows); a style write keeps the record's props.
 */
const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;

type Library = Awaited<ReturnType<typeof buildCodeCatalogLibrary>>;
let library: Library;
let engine: Awaited<ReturnType<typeof nodeLayoutEngine>>;
beforeAll(async () => {
  library = await buildCodeCatalogLibrary();
  engine = await nodeLayoutEngine();
}, 120000);

const open = (graph: CatalogGraph) =>
  new CatalogWorkspace(
    graph,
    new CatalogStorage(indexedDB, `value-write-fresh-${Math.random()}`),
    {
      engine,
      viewport: { width: 1600, height: 900 },
      autosaveSchedule: () => {},
    },
  );
const reopened = (of: CatalogWorkspace) =>
  open(
    new CatalogGraph(
      structuredClone(of.runtime.graph.exportDocument()),
      library,
    ),
  );
const placed = (origin: string) => {
  const workspace = open(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:value-write-fresh" as EntryId<"project">,
        name: "value write",
      }),
      library,
    ),
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        {
          kind: "node",
          id: PLACED,
          definitionId: `lib:definition:origin-component-${origin}`,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [PLACED],
      newId: workspace.newId,
    } as never),
  );
  return workspace;
};
const setProp = (workspace: CatalogWorkspace, key: string, value: unknown) =>
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: PLACED }],
      props: { [key]: { kind: "set", value } },
    } as never),
  );
/** A record's values by key (their order in the object is not drawn). */
const byKey = (values: object | undefined) =>
  values &&
  Object.fromEntries(
    Object.entries(values).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
/** Every record as drawn — its values, its children in order, its box. */
const drawn = (workspace: CatalogWorkspace) => {
  const boxes = workspace.root.getGeometry(workspace.root.canvasInputs.keys());
  return new Map(
    [...workspace.root.canvasInputs].map(([id, record]) => {
      const box = boxes.get(id);
      return [
        id,
        JSON.stringify([
          byKey(record.props),
          byKey(record.derivedProps),
          byKey(record.visual),
          byKey(record.layout),
          record.hidden,
          record.children,
          box && [box.x, box.y, box.width, box.height].map(Math.round),
        ]),
      ];
    }),
  );
};
const ofType = (workspace: CatalogWorkspace, type: string) =>
  [...workspace.root.canvasInputs.values()].filter(
    (record) => workspace.root.typeOf(record) === type,
  );

describe("a fresh root derives an owner before its parts", () => {
  it("a disabled SelectBoxGroup: its SelectBoxes' check boxes are disabled — written or opened", () => {
    const workspace = placed("selectboxgroup");
    setProp(workspace, "isDisabled", true);
    const fresh = reopened(workspace);
    for (const root of [workspace, fresh]) {
      const boxes = ofType(root, "Checkbox");
      expect(boxes.length).toBeGreaterThan(0);
      expect(boxes.map((box) => box.derivedProps?.isDisabled)).toEqual(
        boxes.map(() => true),
      );
    }
    expect(drawn(workspace)).toEqual(drawn(fresh));
  }, 120000);

  it("a ListBox turned to `selectionMode: none`: each item's check box and its label turn disabled — written or opened", () => {
    const workspace = placed("listbox");
    setProp(workspace, "selectionMode", "none");
    const fresh = reopened(workspace);
    const labels = (root: CatalogWorkspace) =>
      ofType(root, "Label").map((label) => label.derivedProps?.color);
    expect(labels(workspace).length).toBeGreaterThan(0);
    expect(labels(workspace)).toEqual(labels(fresh));
    expect(drawn(workspace)).toEqual(drawn(fresh));
  }, 120000);

  it("an emphasized ActionBar: its buttons' count badges take the bar's static scheme — written or opened", () => {
    const workspace = placed("actionbar");
    setProp(workspace, "isEmphasized", true);
    const fresh = reopened(workspace);
    for (const root of [workspace, fresh]) {
      const badges = ofType(root, "Badge");
      expect(badges.length).toBeGreaterThan(0);
      expect(badges.map((badge) => badge.derivedProps?.staticColor)).toEqual(
        badges.map(() => "white"),
      );
    }
    expect(drawn(workspace)).toEqual(drawn(fresh));
  }, 120000);

  it("an ActionButton `staticColor: auto`: its badge reads the button's resolved scheme — written or opened", () => {
    const workspace = placed("actionbutton");
    setProp(workspace, "staticColor", "auto");
    const fresh = reopened(workspace);
    for (const root of [workspace, fresh]) {
      const [button] = ofType(root, "ActionButton");
      const [badge] = ofType(root, "Badge");
      expect(button!.derivedProps?._staticAuto).toBe(true);
      expect(badge!.derivedProps?.staticColor).toBe(
        button!.derivedProps?.staticColor,
      );
    }
    expect(drawn(workspace)).toEqual(drawn(fresh));
  }, 120000);
});

describe("a step derives a record before the parts that read it", () => {
  it("a ProgressBar · Meter turned from `staticColor: auto` to white: the label and the value text are white", () => {
    for (const origin of ["progressbar", "meter"]) {
      const workspace = placed(origin);
      setProp(workspace, "staticColor", "auto");
      setProp(workspace, "staticColor", "white");
      const schemes = [...workspace.root.canvasInputs.values()]
        .map((record) => record.derivedProps?.staticColor)
        .filter((scheme) => scheme !== undefined);
      expect(schemes.length).toBeGreaterThan(0);
      expect(schemes).toEqual(schemes.map(() => "white"));
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);
});

describe("a field's own parts follow its disabled state", () => {
  it("a ComboBox · DatePicker · DateRangePicker disabled: the trigger Button and its glyph are disabled — written or opened", () => {
    for (const origin of ["combobox", "datepicker", "daterangepicker"]) {
      const workspace = placed(origin);
      setProp(workspace, "isDisabled", true);
      const fresh = reopened(workspace);
      for (const root of [workspace, fresh])
        expect(
          ofType(root, "Button").filter(
            (button) => button.derivedProps?.fieldButton !== undefined,
          )[0]?.derivedProps?.isDisabled,
        ).toBe(true);
      expect(drawn(workspace)).toEqual(drawn(fresh));
    }
  }, 120000);

  it("a TokenField disabled: its input is disabled — written or opened", () => {
    const workspace = placed("tokenfield");
    setProp(workspace, "isDisabled", true);
    const fresh = reopened(workspace);
    for (const root of [workspace, fresh])
      expect(ofType(root, "TokenInput")[0]?.derivedProps?._fieldDisabled).toBe(
        true,
      );
    expect(drawn(workspace)).toEqual(drawn(fresh));
  }, 120000);
});

describe("a record in a Table that is not bound, written: the Table's column projection stands", () => {
  /** `cells`: the Table's viewers select cell ranges (each body Cell names its Column). */
  const table = (cells: boolean) => {
    const first = placed("table");
    if (cells) setProp(first, "allowsCellSelection", true);
    return reopened(first);
  };
  const writeLast = (
    workspace: CatalogWorkspace,
    type: string,
    fields: Record<string, unknown>,
  ) => {
    const record = ofType(workspace, type).at(-1)!;
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(record.id)!.target],
        ...fields,
      } as never),
    );
  };
  const opacity = { visual: { opacity: { kind: "set", value: 0.5 } } };
  const prop = (key: string, value: unknown) => ({
    props: { [key]: { kind: "set", value } },
  });

  it("the Table's own style · prop: it keeps its column list", () => {
    for (const fields of [opacity, prop("loadingState", "loading")]) {
      const workspace = table(false);
      writeLast(workspace, "Table", fields);
      const [record] = ofType(workspace, "Table");
      expect(typeof record!.props._tableColumns).toBe("string");
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);

  it("the Table's density (it reaches the Columns): each Column keeps its place", () => {
    const workspace = table(false);
    const places = () =>
      ofType(workspace, "Column").map((column) => column.props._columnPlace);
    const before = places();
    expect(new Set(before).size).toBe(before.length);
    writeLast(workspace, "Table", prop("density", "compact"));
    expect(places()).toEqual(before);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("the last Column's style · align: it keeps its place", () => {
    for (const fields of [opacity, prop("align", "center")]) {
      const workspace = table(false);
      const place = ofType(workspace, "Column").at(-1)!.props._columnPlace;
      expect(place).toBeGreaterThan(0);
      writeLast(workspace, "Column", fields);
      expect(ofType(workspace, "Column").at(-1)!.props._columnPlace).toBe(
        place,
      );
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);

  it("a Column's sort order: the Table's column list follows", () => {
    const workspace = table(false);
    const list = () => ofType(workspace, "Table")[0]!.props._tableColumns;
    const before = list();
    writeLast(workspace, "Column", prop("sortFirstDirection", "descending"));
    expect(list()).not.toBe(before);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("cell ranges on — the last Cell's style: it keeps its Column key", () => {
    const workspace = table(true);
    const key = ofType(workspace, "Cell").at(-1)!.props._columnKey;
    expect(typeof key).toBe("string");
    writeLast(workspace, "Cell", opacity);
    expect(ofType(workspace, "Cell").at(-1)!.props._columnKey).toBe(key);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("cell ranges on — a Cell's span: the Column keys of the cells after it follow", () => {
    const workspace = table(true);
    const keys = () =>
      ofType(workspace, "Cell").map((cell) => cell.props._columnKey);
    const before = keys();
    const cell = ofType(workspace, "Cell").at(-2)!;
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(cell.id)!.target],
        props: { colSpan: { kind: "set", value: 2 } },
      } as never),
    );
    expect(keys()).not.toEqual(before);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("a pinned Column — a Cell's span: the header and the rows are in a fresh root's order", () => {
    const first = placed("table");
    first.execute(
      setFields({
        targets: [
          first.positionOfRecord(ofType(first, "Column").at(-1)!.id)!.target,
        ],
        props: { defaultPinned: { kind: "set", value: "start" } },
      } as never),
    );
    const workspace = reopened(first);
    const header = () =>
      ofType(workspace, "TableHeader")[0]!.children.map((id) =>
        id.split("::").at(-1)!,
      );
    const before = header();
    writeLast(workspace, "Cell", prop("colSpan", 3));
    // (A row whose cells no longer line up with the Columns ends the projection: authored order.)
    expect(header()).not.toEqual(before);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("every Cell's align in one step: the records are a fresh root's", () => {
    const workspace = table(true);
    workspace.execute(
      setFields({
        targets: ofType(workspace, "Cell").map(
          (cell) => workspace.positionOfRecord(cell.id)!.target,
        ),
        props: { align: { kind: "set", value: "end" } },
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("row selection on — the header Checkbox's slot: the Table's records are a fresh root's", () => {
    const first = placed("table");
    setProp(first, "selectionMode", "multiple");
    const workspace = reopened(first);
    const inHeader = (record: { parentId: string }) => {
      for (
        let up = workspace.root.canvasInputs.get(record.parentId);
        up;
        up = workspace.root.canvasInputs.get(up.parentId)
      )
        if (workspace.root.typeOf(up) === "TableHeader") return true;
      return false;
    };
    const box = ofType(workspace, "Checkbox").find(inHeader)!;
    expect(box.props.slot).toBe("selection");
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(box.id)!.target],
        props: { slot: { kind: "set", value: "other" } },
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("a Cell's prop on a page with other components: the Table's region resolves again, not the page", () => {
    const first = placed("table");
    const others = ["listbox", "tabs", "tree", "calendar", "combobox"];
    first.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: others.map((origin, index) => ({
          kind: "node",
          id: `project:node:other-${index}`,
          definitionId: `lib:definition:origin-component-${origin}`,
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        })),
        rootIds: others.map((_, index) => `project:node:other-${index}`),
        newId: first.newId,
      } as never),
    );
    const workspace = reopened(first);
    const page = workspace.root.canvasInputs.size;
    writeLast(workspace, "Cell", prop("align", "center"));
    // (As a structure write of the page it was every record of the root — a large Cascader on
    //  the same page resolved again for one cell's alignment.)
    expect(workspace.root.metrics.resolverVisits).toBeLessThan(page * 0.75);
    expect(workspace.root.metrics.layoutInputVisits).toBeLessThan(page / 4);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("a cell's style in a Table of 100 rows: one record planned on its own path — and it keeps its Column key", () => {
    const first = placed("table");
    setProp(first, "allowsCellSelection", true);
    const bodyRows = () =>
      ofType(first, "Row")
        .filter(
          (row) =>
            first.root.typeOf(first.root.canvasInputs.get(row.parentId)!) ===
            "TableBody",
        )
        .map((row) => row.sourceId as NodeId);
    while (bodyRows().length < 100)
      first.execute(
        duplicateNodes({
          ids: bodyRows().slice(0, 100 - bodyRows().length),
          newId: first.newId,
        } as never),
      );
    const workspace = reopened(first);
    const cell = ofType(workspace, "Cell").at(-1)!;
    expect(typeof cell.props._columnKey).toBe("string");
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(cell.id)!.target],
        visual: { opacity: { kind: "set", value: 0.5 } },
      } as never),
    );
    // (A whole Table resolved for it was 2,138 resolver visits · 305 records planned.)
    expect(workspace.root.metrics.layoutInputVisits).toBe(1);
    expect(workspace.root.metrics.resolverVisits).toBeLessThan(30);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 2026-11-29, 여섯째 — a Table that stands in an instance through its component's
  //  instance property: its record's source is the node the property stands there, not a position
  //  a region is found by. The step threw `RESOLVED_REGION_MISSING` and was undone.)
  it("a Table an instance property stands in a component's instance: its prop is written", () => {
    const first = placed("table");
    const node = (id: string, definitionId: string, children: string[]) => ({
      kind: "node",
      id: `project:node:${id}`,
      definitionId,
      children: children.map((child) => `project:node:${child}`),
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    first.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("card", "lib:definition:type-frame", ["wrap"]),
          node("wrap", "lib:definition:type-frame", ["slot"]),
          node("slot", "lib:definition:origin-component-button", []),
        ],
        rootIds: ["project:node:card"],
        newId: first.newId,
      } as never),
    );
    const instance = first.execute(
      createComponent({
        id: "project:node:card" as NodeId,
        name: "Card",
        newId: first.newId,
      }),
    ).plan.selectAfter![0] as NodeId;
    const graph = first.runtime.graph;
    const view = catalogPropertyView(
      graph,
      "project:node:slot" as NodeId,
      undefined,
    )!;
    first.execute(
      catalogPropertyCommands.create(view.origin, "instance", "Slot", {
        id: "project:node:slot" as NodeId,
      }),
    );
    const key = catalogPropertyView(
      graph,
      "project:node:slot" as NodeId,
      undefined,
    )!.rows[0].key;
    first.execute(
      catalogInstancePropertyPlan(
        graph,
        catalogInstancePropertyScope(graph, { kind: "node", id: instance })!,
        key,
        "lib:definition:origin-component-table" as never,
        first.newId,
      ).command,
    );
    const workspace = reopened(first);
    const swapped = ofType(workspace, "Table").find((record) =>
      record.instancePath.includes(instance),
    )!;
    expect(swapped).toBeDefined();
    const page = workspace.root.canvasInputs.size;
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(swapped.id)!.target],
        ...prop("loadingState", "loading"),
      } as never),
    );
    expect(
      workspace.root.canvasInputs.get(swapped.id)!.props.loadingState,
    ).toBe("loading");
    // (Its own region — the other Table and the page stay as they are.)
    expect(workspace.root.metrics.layoutInputVisits).toBeLessThan(page / 4);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 여섯째 — the write is the inner Table's own: the Table above a record was the
  //  outermost one, so the inner Table read as a record in a cell, not a Table.)
  it("a Table in a cell of a Table — cell ranges turned on: its cells take their Column keys", () => {
    const first = placed("table");
    const cell = ofType(first, "Cell").at(-1)!;
    first.execute(
      insertNodes({
        parent: first.positionOfRecord(cell.id)!.target,
        entries: [
          {
            kind: "node",
            id: "project:node:inner",
            definitionId: "lib:definition:origin-component-table",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:inner"],
        newId: first.newId,
      } as never),
    );
    const workspace = reopened(first);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: "project:node:inner" }],
        ...prop("allowsCellSelection", true),
      } as never),
    );
    const inner = ofType(workspace, "Table").find(
      (record) => record.sourceId === "project:node:inner",
    )!;
    const under = (record: { parentId: string }) => {
      for (
        let up = workspace.root.canvasInputs.get(record.parentId);
        up;
        up = workspace.root.canvasInputs.get(up.parentId)
      )
        if (up.id === inner.id) return true;
      return false;
    };
    expect(
      ofType(workspace, "Cell")
        .filter(under)
        .filter((record) => typeof record.props._columnKey === "string").length,
    ).toBeGreaterThanOrEqual(3);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 여섯째 — a Column pinned · hidden, the Table's column reordering: the projection's
  //  inputs, resolved as the Table's region like its other props — they were the page's 302
  //  records with a Cascader beside the Table.)
  it("a Column pinned · hidden, the Table's column menu switch on a page with a Cascader: the Table's region, not the page", () => {
    const first = placed("table");
    first.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            kind: "node",
            id: "project:node:beside",
            definitionId: "lib:definition:origin-component-cascader",
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootIds: ["project:node:beside"],
        newId: first.newId,
      } as never),
    );
    for (const [type, key] of [
      ["Column", "defaultPinned"],
      ["Column", "defaultHidden"],
      ["Table", "allowsColumnReordering"],
    ] as const) {
      const workspace = reopened(first);
      const page = workspace.root.canvasInputs.size;
      const record = ofType(workspace, type).at(-1)!;
      const value =
        key === "defaultPinned" ? "start" : record.props[key] !== true;
      workspace.execute(
        setFields({
          targets: [workspace.positionOfRecord(record.id)!.target],
          ...prop(key, value),
        } as never),
      );
      expect([
        key,
        workspace.root.metrics.layoutInputVisits < page / 2,
      ]).toEqual([key, true]);
      expect([key, drawn(workspace)]).toEqual([
        key,
        drawn(reopened(workspace)),
      ]);
      if (key !== "defaultHidden") continue;
      // (The Column 「Hidden by default」 the Builder keeps, written again: its mark stands.)
      workspace.execute(
        setFields({
          targets: [workspace.positionOfRecord(record.id)!.target],
          ...prop("align", "end"),
        } as never),
      );
      expect(workspace.root.metrics.layoutInputVisits).toBeLessThan(page / 2);
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);

  // (차분 탐침 2026-11-29 — the same before ADR-326: a structure step's region was the parent the
  //  node went into. A Column · a Cell resolved as a region of its own had no other Column.)
  it("a node put in a Column · a Cell, and undone: the Table's projection stands", () => {
    const pinned = table(false);
    writeLast(pinned, "Column", prop("defaultPinned", "start"));
    for (const [seed, type, which] of [
      [table(false), "Column", -1],
      [table(true), "Cell", -1],
      [reopened(pinned), "Column", 0],
      [reopened(pinned), "Cell", 0],
    ] as const) {
      const record = ofType(seed, type).at(which)!;
      seed.execute(
        insertNodes({
          parent: seed.positionOfRecord(record.id)!.target,
          entries: [
            {
              kind: "node",
              id: "project:node:added",
              definitionId: "lib:definition:text",
              children: [],
              props: { children: { kind: "set", value: "x" } },
              visual: {},
              sizing: {},
              descendantOverrides: [],
            },
          ],
          rootIds: ["project:node:added"],
          newId: seed.newId,
        } as never),
      );
      expect([type, which, drawn(seed)]).toEqual([
        type,
        which,
        drawn(reopened(seed)),
      ]);
      seed.undo();
      expect([type, which, drawn(seed)]).toEqual([
        type,
        which,
        drawn(reopened(seed)),
      ]);
    }
  }, 120000);

  // (A template position's style undone is its owner put back — a structure step: the selection
  //  column's Checkbox part in a Table with a pinned Column left the column without its pin.)
  it("a pinned Column — the selection Checkbox's part styled and undone: the selection column keeps its pin", () => {
    const first = table(false);
    writeLast(first, "Column", prop("defaultPinned", "start"));
    const workspace = reopened(first);
    const part = ofType(workspace, "CheckboxButton")[0]!;
    workspace.execute(
      setFields({
        targets: [workspace.positionOfRecord(part.id)!.target],
        ...opacity,
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    workspace.undo();
    expect(ofType(workspace, "Column")[0]!.props._pinned).toBe("start");
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 여덟째 — a child leaving a frame was planned on the frame alone.)
  it("a selection Checkbox put in a frame in the last Column, and undone: the Column is a data column again", () => {
    const workspace = table(false);
    const column = ofType(workspace, "Column").at(-1)!;
    const node = (id: string, definitionId: string, props = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    workspace.execute(
      insertNodes({
        parent: workspace.positionOfRecord(column.id)!.target,
        entries: [node("project:node:holder", "lib:definition:type-frame")],
        rootIds: ["project:node:holder"],
        newId: workspace.newId,
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    const before = drawn(workspace);
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:holder" },
        entries: [
          node("project:node:box", "lib:definition:origin-component-checkbox", {
            slot: { kind: "set", value: "selection" },
          }),
        ],
        rootIds: ["project:node:box"],
        newId: workspace.newId,
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    workspace.undo();
    expect(drawn(workspace)).toEqual(before);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  // (Stop 판독 아홉째 — what a body cell holds is not read by the projection: its frame's edits
  //  stay the frame's.)
  it("a Text · a Checkbox that selects nothing put in a frame in a body cell, and undone: the frame alone is planned — not the Table", () => {
    const node = (id: string, definitionId: string, props = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    for (const added of [
      node("project:node:word", "lib:definition:text", {
        children: { kind: "set", value: "x" },
      }),
      node("project:node:word", "lib:definition:origin-component-checkbox"),
    ]) {
      const workspace = table(true);
      const cell = ofType(workspace, "Cell").at(-1)!;
      workspace.execute(
        insertNodes({
          parent: workspace.positionOfRecord(cell.id)!.target,
          entries: [node("project:node:holder", "lib:definition:type-frame")],
          rootIds: ["project:node:holder"],
          newId: workspace.newId,
        } as never),
      );
      const size = workspace.root.canvasInputs.size;
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: "project:node:holder" },
          entries: [added],
          rootIds: ["project:node:word"],
          newId: workspace.newId,
        } as never),
      );
      expect(workspace.root.metrics.resolverVisits).toBeLessThan(size / 2);
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
      workspace.undo();
      expect(workspace.root.metrics.resolverVisits).toBeLessThan(size / 2);
      expect(workspace.root.metrics.layoutInputVisits).toBeLessThanOrEqual(2);
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);

  // (Stop 판독 열째 — a Cell reads the selection checkbox one frame down: a Table that selects no
  //  rows hides the cell holding it. The frame alone resolved, the cell stayed 639 wide; undone,
  //  it kept its selection mark.)
  it("a selection Checkbox put in a frame in a body cell, and undone: the cell is the Table's selection part — and a data cell again", () => {
    const node = (id: string, definitionId: string, props = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props,
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    // (Its slot a literal, a `{{ }}` template that resolves to it, or the instance's override
    //  on its root — Stop 판독 열두째 · 열셋째: read on the resolved record.)
    for (const slot of ["selection", "{{ slotName }}", "override"]) {
      const workspace = table(false);
      workspace.execute(
        addRecord({
          entry: {
            kind: "stateVariable",
            id: "project:stateVariable:slot-name",
            ownerId: BODY,
            name: "slotName",
            valueType: "string",
            defaultValue: "selection",
          },
        } as never),
      );
      const cell = ofType(workspace, "Cell").at(-1)!;
      workspace.execute(
        insertNodes({
          parent: workspace.positionOfRecord(cell.id)!.target,
          entries: [node("project:node:holder", "lib:definition:type-frame")],
          rootIds: ["project:node:holder"],
          newId: workspace.newId,
        } as never),
      );
      const before = drawn(workspace);
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: "project:node:holder" },
          entries: [
            slot === "override"
              ? {
                  ...node(
                    "project:node:box",
                    "lib:definition:origin-component-checkbox",
                  ),
                  descendantOverrides: [
                    {
                      kind: "patch",
                      address: {
                        instances: ["project:node:box"],
                        templatePath: ["lib:template:component-checkbox"],
                      },
                      props: { slot: { kind: "set", value: "selection" } },
                    },
                  ],
                }
              : node(
                  "project:node:box",
                  "lib:definition:origin-component-checkbox",
                  { slot: { kind: "set", value: slot } },
                ),
          ],
          rootIds: ["project:node:box"],
          newId: workspace.newId,
        } as never),
      );
      expect([slot, workspace.root.canvasInputs.get(cell.id)!.hidden]).toEqual([
        slot,
        true,
      ]);
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
      workspace.undo();
      expect(drawn(workspace)).toEqual(before);
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
      workspace.redo();
      expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    }
  }, 120000);

  // (The slot written afterwards — a value write of the Checkbox.)
  it("a Checkbox in a frame in a body cell — its slot written `selection` and back: the cell follows", () => {
    const workspace = table(false);
    const cell = ofType(workspace, "Cell").at(-1)!;
    const node = (id: string, definitionId: string) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    });
    workspace.execute(
      insertNodes({
        parent: workspace.positionOfRecord(cell.id)!.target,
        entries: [
          {
            ...node("project:node:holder", "lib:definition:type-frame"),
            children: ["project:node:box"],
          },
          node("project:node:box", "lib:definition:origin-component-checkbox"),
        ],
        rootIds: ["project:node:holder"],
        newId: workspace.newId,
      } as never),
    );
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    for (const slot of ["selection", "other"]) {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: "project:node:box" }],
          ...prop("slot", slot),
        } as never),
      );
      expect([
        slot,
        workspace.root.canvasInputs.get(cell.id)!.hidden === true,
      ]).toEqual([slot, slot === "selection"]);
      expect([slot, drawn(workspace)]).toEqual([
        slot,
        drawn(reopened(workspace)),
      ]);
    }
  }, 120000);

  // (Stop 판독 열넷째 — each frame was read with the other still holding its checkbox.)
  it("the selection Checkboxes of two frames in one body cell deleted in one step: the cell is a data cell again", () => {
    const workspace = table(false);
    const cell = ofType(workspace, "Cell").at(-1)!;
    const node = (id: string, definitionId: string, extra = {}) => ({
      kind: "node",
      id,
      definitionId,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...extra,
    });
    const box = (id: string) =>
      node(id, "lib:definition:origin-component-checkbox", {
        props: { slot: { kind: "set", value: "selection" } },
      });
    workspace.execute(
      insertNodes({
        parent: workspace.positionOfRecord(cell.id)!.target,
        entries: [
          node("project:node:one", "lib:definition:type-frame", {
            children: ["project:node:box-one"],
          }),
          box("project:node:box-one"),
          node("project:node:two", "lib:definition:type-frame", {
            children: ["project:node:box-two"],
          }),
          box("project:node:box-two"),
        ],
        rootIds: ["project:node:one", "project:node:two"],
        newId: workspace.newId,
      } as never),
    );
    expect(workspace.root.canvasInputs.get(cell.id)!.hidden).toBe(true);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    workspace.execute(
      removeTargets({
        targets: [
          { kind: "node", id: "project:node:box-one" },
          { kind: "node", id: "project:node:box-two" },
        ],
        newId: workspace.newId,
      } as never),
    );
    expect(workspace.root.canvasInputs.get(cell.id)!.hidden).not.toBe(true);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    // (One of the two back: the cell hides again — and one gone leaves it hidden.)
    workspace.undo();
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    workspace.execute(
      removeTargets({
        targets: [{ kind: "node", id: "project:node:box-one" }],
        newId: workspace.newId,
      } as never),
    );
    expect(workspace.root.canvasInputs.get(cell.id)!.hidden).toBe(true);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
  }, 120000);

  it("cell ranges turned on · row selection turned on over them: every Cell's Column key follows", () => {
    const keys = (workspace: CatalogWorkspace) =>
      ofType(workspace, "Cell").filter(
        (cell) => cell.props._columnKey !== undefined,
      ).length;
    const workspace = table(false);
    expect(keys(workspace)).toBe(0);
    setProp(workspace, "allowsCellSelection", true);
    expect(keys(workspace)).toBeGreaterThan(0);
    expect(drawn(workspace)).toEqual(drawn(reopened(workspace)));
    // (Rows and cell ranges are not selected in one Table — 사용자 결정 5: the keys go.)
    const ranged = table(true);
    expect(keys(ranged)).toBeGreaterThan(0);
    setProp(ranged, "selectionMode", "multiple");
    expect(keys(ranged)).toBe(0);
    expect(drawn(ranged)).toEqual(drawn(reopened(ranged)));
  }, 120000);
});
