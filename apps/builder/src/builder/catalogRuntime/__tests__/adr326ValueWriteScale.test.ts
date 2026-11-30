import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  detachInstances,
  groupNodes,
  insertCollectionItem,
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setProjectVariable } from "../../../../../../packages/shared/src/catalog/commands/data";
import { getPrimitiveBinding } from "../../../../../../packages/shared/src/catalog/bindings";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  DataBindingRef,
  EntryId,
  NodeEntry,
  NodeId,
  ProjectVariableId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogProjectVariableDefs } from "../catalogDataRead";
import type { CatalogTextMeasure } from "../compositionRoot";
import { catalogBoundRows } from "../dataBinding";
import { catalogBindingCommand } from "../dataBindingCommand";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { catalogSlotCommands } from "../slots";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-326 후속 (사용자 「별도 후속 작업 시작해」 2026-11-29) — a bound Cascader's value write. It
 * was a structure write (its start keys decide the sample's kept rows) and every record under the
 * field was derived again (its items' row state · check marks): 5,000 leaves (27,826 records) took
 * 1.25 s a write. Now: a structure write only when the kept rows change (a root past the window),
 * and only the items whose row state or check mark changes are derived again — the records stay a
 * fresh root's.
 */
const BODY = "project:node:home-body" as NodeId;
const PLACED = "project:node:placed" as NodeId;
const nested = (depth: number, width: number, prefix = "R"): unknown[] =>
  Array.from({ length: width }, (_, i) => ({
    id: `${prefix}${i}`,
    name: `${prefix}${i}`,
    ...(depth > 1 ? { sub: nested(depth - 1, width, `${prefix}${i}-`) } : {}),
  }));

interface Options {
  /** A second level's own table (`t2` — each row's `parent` = its root's key). */
  readonly level2?: unknown[];
  /** The Builder's height sample (`CatalogBuilderCore`). */
  readonly rowSample?: boolean;
  /** The run's variable values (the Preview's — `refreshState`). */
  readonly read?: (id: string) => unknown;
}
const col = (id: string) =>
  `data:collection:${id}` as DataBindingRef["collectionId"];
const ref = (id: string) => `data:field:${id}` as never;

async function open(
  rows: unknown[],
  props: Record<string, unknown> = {},
  options: Options = {},
) {
  const sources = [
    {
      id: "t",
      schema: [
        { id: "f-id", key: "id" },
        { id: "f-name", key: "name" },
        { id: "f-sub", key: "sub", type: "array" },
      ],
      mockData: rows,
      useMockData: true,
    },
    ...(options.level2
      ? [
          {
            id: "t2",
            schema: [
              { id: "f-id", key: "id" },
              { id: "f-name", key: "name" },
              { id: "f-parent", key: "parent" },
            ],
            mockData: options.level2,
            useMockData: true,
          },
        ]
      : []),
  ];
  const library = await buildCodeCatalogLibrary();
  const engine = await nodeLayoutEngine();
  const open = (graph: CatalogGraph) =>
    new CatalogWorkspace(
      graph,
      new CatalogStorage(indexedDB, `adr326-value-${Math.random()}`),
      {
        engine,
        viewport: { width: 1600, height: 900 },
        autosaveSchedule: () => {},
        root: {
          ...(options.rowSample ? { rowSample: true } : {}),
          rows: (binding, kind, _owner, _path, slices) =>
            catalogBoundRows(
              binding,
              sources as never,
              kind,
              undefined,
              undefined,
              slices,
            ),
          ...(options.read
            ? {
                state: {
                  projectVariables: () => catalogProjectVariableDefs(graph),
                  read: options.read,
                },
              }
            : {}),
        },
      },
    );
  const workspace = open(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr326-value" as EntryId<"project">,
        name: "ADR-326 value",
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
          definitionId: catalogPaletteDefinitionId(library, "Cascader"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootIds: [PLACED],
      newId: workspace.newId,
    }),
  );
  if (options.read)
    workspace.execute(
      setProjectVariable({
        entry: {
          kind: "projectVariable",
          id: "data:variable:chosen" as ProjectVariableId,
          name: "chosen",
          valueType: "string",
          defaultValue: "",
          persist: false,
        },
      }),
    );
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: PLACED }],
      {
        collectionId: col("t"),
        fieldMap: (options.level2
          ? { value: ref("f-id") }
          : {
              value: ref("f-id"),
              children: ref("f-sub"),
            }) as DataBindingRef["fieldMap"],
      },
      workspace.newId,
    ),
  );
  if (options.level2) {
    // (The level below: an item of the first level's own, bound to `t2` by its 「parent level」.)
    const graph = workspace.runtime.graph;
    const fill = (graph.getEntry(PLACED) as NodeEntry).descendantOverrides.find(
      (override) =>
        override.kind === "fillSlot" &&
        override.address.templatePath.at(-1) ===
          "lib:template:component-cascader__list",
    ) as { childIds: readonly NodeId[] };
    const level1 = fill.childIds[0]!;
    const level2 = "project:node:level2" as NodeId;
    workspace.execute(
      insertCollectionItem({
        host: { kind: "node", id: level1 },
        entries: [
          {
            kind: "node",
            id: level2,
            definitionId: (graph.getEntry(level1) as NodeEntry).definitionId,
            children: [],
            props: { id: { kind: "set", value: "level2" } },
            visual: {},
            sizing: {},
            descendantOverrides: [],
          },
        ],
        rootId: level2,
        key: "level2",
        newId: workspace.newId,
      }),
    );
    workspace.execute(
      catalogBindingCommand(
        [{ kind: "node", id: level2 }],
        {
          collectionId: col("t2"),
          fieldMap: {
            value: ref("f-id"),
            levelParent: ref("f-parent"),
          } as DataBindingRef["fieldMap"],
        },
        workspace.newId,
      ),
    );
  }
  write(workspace, props);
  /** A fresh root over the document `of` holds now. */
  const freshOf = (of: CatalogWorkspace) =>
    open(
      new CatalogGraph(
        structuredClone(of.runtime.graph.exportDocument()),
        library,
      ),
    );
  const fresh = () => freshOf(workspace);
  return { workspace, fresh, freshOf };
}

function write(workspace: CatalogWorkspace, props: Record<string, unknown>) {
  if (!Object.keys(props).length) return;
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: PLACED }],
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
    } as never),
  );
}

/**
 * What a record draws: its props, derived values, visual, layout, hidden and its box — its words'
 * wrap with it (a fresh root's).
 */
const drawn = (workspace: CatalogWorkspace) => {
  const boxes = workspace.root.getGeometry(workspace.root.canvasInputs.keys());
  return new Map(
    [...workspace.root.canvasInputs].map(([id, record]) => {
      const box = boxes.get(id);
      return [
        id,
        JSON.stringify([
          record.props,
          record.derivedProps,
          record.visual,
          record.layout,
          record.hidden,
          box && [box.x, box.y, box.width, box.height].map(Math.round),
        ]),
      ];
    }),
  );
};

/** The records the step's text wrap read again (`rewrap` — its candidates), counted. */
function rewraps(workspace: CatalogWorkspace): () => number {
  const root = workspace.root as unknown as {
    rewrap: (candidates: Iterable<string>) => void;
  };
  const original = root.rewrap.bind(root);
  let count = 0;
  root.rewrap = (candidates) => {
    const list = [...candidates];
    count += list.length;
    original(list);
  };
  return () => {
    const seen = count;
    count = 0;
    return seen;
  };
}

describe("ADR-326 후속 — a bound Cascader's value write derives what it changes", () => {
  for (const mode of ["columns", "tree", "drill"] as const)
    it(`${mode} · open: value writes across levels — records = a fresh root's, a few records planned`, async () => {
      const { workspace, fresh } = await open(nested(3, 6), {
        mode,
        defaultOpen: true,
        defaultValue: "R1-2-3",
      });
      const records = workspace.root.canvasInputs.size;
      expect(records).toBeGreaterThan(700);
      const wrapped = rewraps(workspace);
      for (const value of ["R4-0-5", "R1-2-4", "R0", "R5-5", ""]) {
        write(workspace, { defaultValue: value });
        // (The words of the rows the value does not touch keep their wrap.)
        expect(wrapped(), value).toBeLessThan(records / 4);
        {
          expect(drawn(workspace), value).toEqual(drawn(fresh()));
        }
        // (Not every item and part — the rows whose state or mark the value changes.)
        expect(workspace.root.metrics.layoutInputVisits, value).toBeLessThan(
          records / 4,
        );
      }
      workspace.undo();
      expect(drawn(workspace)).toEqual(drawn(fresh()));
      // (Closed, a value written, opened again · another size: the rows' words wrap as a fresh
      //  root's — the wrap kept under a hidden box is read when the box comes back.)
      write(workspace, { defaultOpen: false });
      write(workspace, { defaultValue: "R2-3-4" });
      write(workspace, { defaultOpen: true });
      expect(drawn(workspace)).toEqual(drawn(fresh()));
      write(workspace, { size: "XL" });
      expect(drawn(workspace)).toEqual(drawn(fresh()));
    }, 120000);

  it("a start value under a root past the sample window: still a structure write — its row is kept", async () => {
    const roots = Array.from({ length: 120 }, (_, i) => ({
      id: `P${i}`,
      name: `P${i}`,
      sub: [{ id: `P${i}-0`, name: `P${i}-0` }],
    }));
    const { workspace, fresh } = await open(roots, { mode: "drill" });
    write(workspace, { defaultValue: "P110-0" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    const kept = () =>
      [...workspace.root.canvasInputs.values()].some(
        (record) =>
          workspace.root.typeOf(record) === "CascaderItem" &&
          record.props.id === "P110-0",
      );
    expect(kept()).toBe(true);
    write(workspace, { defaultValue: "P1-0" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    expect(kept()).toBe(false);
  }, 120000);

  // (수리 검증 판독 h2 — the first start value kept the 101st root: the window's rows were all the
  //  roots, no `total` — the next value read them as uncut and kept the root.)
  it("101 roots (window 100) · tree open: a start value past the window, then one inside — the root goes", async () => {
    const roots = Array.from({ length: 101 }, (_, i) => ({
      id: `P${i}`,
      name: `P${i}`,
      sub: [{ id: `P${i}-0`, name: `P${i}-0` }],
    }));
    const { workspace, fresh } = await open(roots, {
      mode: "tree",
      defaultOpen: true,
    });
    write(workspace, { defaultValue: "P100-0" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    write(workspace, { defaultValue: "P1-0" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);

  // (판독 h1 — a level's own table cut by the Builder's height sample: its kept start row.)
  it("a level table of 110 rows a root, the height sample on: a start value past the sample is kept", async () => {
    const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
    const level2 = [0, 1].flatMap((i) =>
      Array.from({ length: 110 }, (_, j) => ({
        id: `R${i}-${j}`,
        name: `Child ${i}-${j}`,
        parent: `R${i}`,
      })),
    );
    const { workspace, fresh } = await open(
      roots,
      { mode: "drill" },
      { level2, rowSample: true },
    );
    write(workspace, { defaultValue: "R1-100" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    write(workspace, { defaultValue: "R0-1" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);

  // (수리 검증 판독 H2 — exactly the window's count of roots: every root read, none past it — a
  //  value write, not a structure write each time.)
  it("100 roots (the window's count) · tree open: value writes inside are value writes", async () => {
    const roots = Array.from({ length: 100 }, (_, i) => ({
      id: `P${i}`,
      name: `P${i}`,
      sub: [0, 1].map((j) => ({ id: `P${i}-${j}`, name: `P${i}-${j}` })),
    }));
    const { workspace, fresh } = await open(roots, {
      mode: "tree",
      defaultOpen: true,
    });
    const records = workspace.root.canvasInputs.size;
    for (const value of ["P99-1", "P3-0", "P50-1"]) {
      write(workspace, { defaultValue: value });
      expect(drawn(workspace), value).toEqual(drawn(fresh()));
      expect(workspace.root.metrics.layoutInputVisits, value).toBeLessThan(
        records / 4,
      );
    }
  }, 120000);

  // (수리 검증 판독 H1 — a level cut by the sample once, then its data fits: the cut is read again
  //  and value writes are value writes.)
  it("a level table cut by the sample, then its rows fit: value writes are value writes again", async () => {
    const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
    const level2 = [0, 1].flatMap((i) =>
      Array.from({ length: 110 }, (_, j) => ({
        id: `R${i}-${j}`,
        name: `Child ${i}-${j}`,
        parent: `R${i}`,
      })),
    );
    const { workspace, fresh } = await open(
      roots,
      { mode: "drill", defaultOpen: true },
      { level2, rowSample: true },
    );
    write(workspace, { defaultValue: "R1-100" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    write(workspace, { defaultValue: "R1-2" });
    // (The data now fits the sample — five rows a root; the value's row stays.)
    level2.splice(
      0,
      level2.length,
      ...[0, 1].flatMap((i) =>
        Array.from({ length: 5 }, (_, j) => ({
          id: `R${i}-${j}`,
          name: `Child ${i}-${j}`,
          parent: `R${i}`,
        })),
      ),
    );
    workspace.refreshRows(["t2"]);
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    // (A root that never saw the cut writes the same values as values: as many records planned.)
    for (const value of ["R0-1", "R1-3"]) {
      const uncut = fresh();
      write(workspace, { defaultValue: value });
      write(uncut, { defaultValue: value });
      expect(drawn(workspace), value).toEqual(drawn(uncut));
      expect(workspace.root.metrics.layoutInputVisits, value).toBe(
        uncut.root.metrics.layoutInputVisits,
      );
    }
  }, 120000);

  // (Stop 판독 — the level's rows cut under one parent, not under the next: the next one's read
  //  does not clear the first's cut — its start row is kept.)
  it("a level table cut under one parent only: a start value past its sample is kept", async () => {
    const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
    const level2 = [
      ...Array.from({ length: 150 }, (_, j) => ({
        id: `R0-${j}`,
        name: `Child 0-${j}`,
        parent: "R0",
      })),
      ...Array.from({ length: 5 }, (_, j) => ({
        id: `R1-${j}`,
        name: `Child 1-${j}`,
        parent: "R1",
      })),
    ];
    const { workspace, fresh } = await open(
      roots,
      { mode: "drill", defaultOpen: true },
      { level2, rowSample: true },
    );
    for (const value of ["R0-140", "R0-120", "R1-2"]) {
      write(workspace, { defaultValue: value });
      expect(drawn(workspace), value).toEqual(drawn(fresh()));
    }
  }, 120000);

  // (판독 h1 — the same with nested rows: a level's list under the height sample.)
  it("nested rows of 110 children a root, the height sample on: a start value past the sample is kept (three modes)", async () => {
    const roots = [0, 1].map((i) => ({
      id: `R${i}`,
      name: `Root ${i}`,
      sub: Array.from({ length: 110 }, (_, j) => ({
        id: `R${i}-${j}`,
        name: `C${i}-${j}`,
      })),
    }));
    for (const mode of ["tree", "drill", "columns"] as const) {
      const { workspace, fresh } = await open(
        roots,
        { mode, defaultOpen: true },
        { rowSample: true },
      );
      write(workspace, { defaultValue: "R1-100" });
      expect(drawn(workspace), mode).toEqual(drawn(fresh()));
      write(workspace, { defaultValue: "R0-1" });
      expect(drawn(workspace), mode).toEqual(drawn(fresh()));
    }
  }, 120000);

  // (수리 검증 판독 m3 — another field state written with the value: its trigger Button draws it.)
  it("drill, closed: a value written with isInvalid · isDisabled · isQuiet · isOpen — the trigger draws each, a few records planned", async () => {
    for (const state of ["isInvalid", "isDisabled", "isQuiet", "isOpen"]) {
      const { workspace, fresh } = await open(nested(3, 6), {
        mode: "drill",
        defaultValue: "R1-0-0",
      });
      const records = workspace.root.canvasInputs.size;
      write(workspace, { defaultValue: "R0-0-0", [state]: true });
      expect(drawn(workspace), state).toEqual(drawn(fresh()));
      // (Still the value's few records — not every item and part.)
      expect(workspace.root.metrics.layoutInputVisits, state).toBeLessThan(
        records / 4,
      );
    }
  }, 120000);

  // (A value from the top level (no trail drawn) to a level: the crumbs re-plan in order and the
  //  last shown one read its later siblings' `hidden` before they were re-planned.)
  it("drill, open, no value: a value written — the trail's last crumb is the last", async () => {
    const { workspace, fresh } = await open(nested(2, 3), {
      mode: "drill",
      defaultOpen: true,
    });
    write(workspace, { defaultValue: "R1-1" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);

  // (판독 h4 — a start value written as a variable: the run's value changes (the Preview's
  //  `setState`) — the field and its items follow it, as a fresh root reads it.)
  it("a start value `{{ chosen }}`: the variable's value changes — items follow (refreshState)", async () => {
    const values = new Map<string, unknown>([["chosen", "R1-1"]]);
    const read = (id: string) =>
      id.includes("chosen") ? values.get("chosen") : undefined;
    const { workspace, fresh } = await open(
      nested(2, 3),
      { mode: "tree", defaultOpen: true, defaultValue: "{{ chosen }}" },
      { read },
    );
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    values.set("chosen", "R2-1");
    workspace.root.refreshState(new Set(["chosen"]));
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);

  // (판독 h5 — opened with another value in one write: the trigger's open state too.)
  it("drill, closed: one write opens it and picks another leaf — the trigger draws open", async () => {
    const { workspace, fresh } = await open(nested(3, 3), {
      mode: "drill",
      defaultValue: "R0-0-0",
    });
    write(workspace, { isOpen: true, defaultValue: "R0-0-1" });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
    // (Closed again, alone: the trigger draws closed.)
    write(workspace, { isOpen: false });
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);
});

/** Words 10 px each, wrapped at the box's width (a fixed measure — `rewrapUsedBorder`'s). */
const measure: CatalogTextMeasure = (text, font, maxWidth) => {
  const line = font.fontSize * font.lineHeight;
  const words = text.split(" ");
  if (maxWidth === undefined)
    return {
      width: text.length * 10,
      exactWidth: text.length * 10,
      minWidth: Math.max(...words.map((word) => word.length)) * 10,
      height: line,
    };
  const perLine = Math.max(1, Math.floor(maxWidth / 10));
  let lines = 1;
  let used = 0;
  for (const word of words) {
    const need = used ? used + 1 + word.length : word.length;
    if (need <= perLine) used = need;
    else if (used) {
      lines += 1;
      used = word.length;
    } else used = word.length;
  }
  return { width: maxWidth, height: lines * line };
};

describe("ADR-326 후속 판독 h3 — an open overlay under a box shown again", () => {
  it("a Popover in a collapsed Disclosure, its text written: expanded again, the text wraps as a fresh root's", async () => {
    const library = await buildCodeCatalogLibrary();
    const engine = await nodeLayoutEngine();
    const make = (graph: CatalogGraph) =>
      new CatalogWorkspace(
        graph,
        new CatalogStorage(indexedDB, `adr326-h3-${Math.random()}`),
        {
          engine,
          viewport: { width: 1200, height: 900 },
          autosaveSchedule: () => {},
          textMeasure: measure,
        },
      );
    const graph = new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr326-h3" as EntryId<"project">,
        name: "ADR-326 h3",
      }),
      library,
    );
    const workspace = make(graph);
    const id = (name: string) => `project:node:${name}` as NodeId;
    const set = (value: unknown) => ({ kind: "set", value });
    const node = (
      name: string,
      definition: string,
      children: string[] = [],
      props: Record<string, unknown> = {},
    ) => ({
      kind: "node" as const,
      id: id(name),
      definitionId: `lib:definition:${definition}` as never,
      children: children.map(id),
      props: props as never,
      sizing: {},
      visual: {},
      descendantOverrides: [],
    });
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          node("disc", "type-Disclosure", ["panel"], {
            isExpanded: set(true),
          }),
          node("panel", "type-DisclosurePanel", ["pop"]),
          node("pop", "origin-component-popover", [], { isOpen: set(true) }),
        ],
        rootIds: [id("disc")],
        newId: workspace.newId,
      }),
    );
    const root = workspace.root;
    const typed = (ws: CatalogWorkspace, type: string) =>
      [...ws.root.canvasInputs.values()].find(
        (record) => ws.root.typeOf(record) === type,
      )!;
    const popover = typed(workspace, "Popover");
    const region = root.canvasInputs.get(popover.children.at(-1)!)!;
    workspace.execute(
      catalogSlotCommands.fill(
        workspace.itemOfRecord(region.id)!.target as never,
        "lib:definition:text" as never,
        workspace.newId,
        { children: set("abc") } as never,
      ),
    );
    const text = [...root.canvasInputs.values()].find(
      (record) => record.props.children === "abc",
    )!.sourceId as NodeId;
    const change = (target: unknown, fields: Record<string, unknown>) =>
      workspace.execute(setFields({ targets: [target], ...fields } as never));
    change(workspace.itemOfRecord(popover.id)!.target, {
      sizing: { width: set(180) },
    });
    const box = (ws: CatalogWorkspace) => {
      const record = [...ws.root.canvasInputs.values()].find(
        (each) => each.sourceId === text,
      )!;
      const rect = ws.root.getGeometry([record.id]).get(record.id)!;
      return [rect.width, rect.height].map(Math.round);
    };
    change(
      { kind: "node", id: id("disc") },
      { props: { isExpanded: set(false) } },
    );
    change(
      { kind: "node", id: text },
      { props: { children: set("Word ".repeat(38)) } },
    );
    change(
      { kind: "node", id: id("disc") },
      { props: { isExpanded: set(true) } },
    );
    const fresh = make(
      new CatalogGraph(structuredClone(graph.exportDocument()), library),
    );
    expect(box(fresh)[1]).toBeGreaterThan(100);
    expect(box(workspace)).toEqual(box(fresh));
  }, 60000);
});

// (2026-11-29 — found in the value-write follow-up, there since ADR-322: a level table's rows
//  refreshed re-resolved that level's list only; the value's row gone, renamed or its root a leaf,
//  the open Button kept the old value text and a `drill` box its old trail and 「Back」.)
describe("ADR-326 후속 — a level table's rows refreshed: the value text, trail, 「Back」 and notice follow", () => {
  const changed = (a: Map<string, string>, b: Map<string, string>) =>
    [...new Set([...a.keys(), ...b.keys()])].filter(
      (id) => a.get(id) !== b.get(id),
    );
  const rowsOf = (n: number) =>
    [0, 1].flatMap((i) =>
      Array.from({ length: n }, (_, j) => ({
        id: `R${i}-${j}`,
        name: `Child ${i}-${j}`,
        parent: `R${i}`,
      })),
    );
  for (const mode of ["columns", "tree", "drill"] as const)
    for (const isOpen of [true, false])
      it(`${mode} · ${isOpen ? "open" : "closed"}: the value's row gone, renamed, its root a leaf, a key repeated — records = a fresh root's`, async () => {
        const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
        const level2 = rowsOf(5);
        const { workspace, fresh } = await open(
          roots,
          { mode, defaultOpen: isOpen, defaultValue: "R1-3" },
          { level2 },
        );
        expect(changed(drawn(workspace), drawn(fresh()))).toEqual([]);
        for (const rows of [
          rowsOf(2),
          rowsOf(5).map((row) =>
            row.id === "R1-3" ? { ...row, name: "Renamed" } : row,
          ),
          rowsOf(5).filter((row) => row.parent === "R0"),
          // (A key repeated, then not: the repeated-key notice in the Description's place.)
          [...rowsOf(5), { id: "R1-3", name: "Again", parent: "R1" }],
          rowsOf(5),
        ]) {
          level2.splice(0, level2.length, ...rows);
          workspace.refreshRows(["t2"]);
          expect(changed(drawn(workspace), drawn(fresh()))).toEqual([]);
        }
      }, 60000);
  // (Stop 판독 — the Description in a Frame the author put around it: its notice too.)
  it("a Description in a Frame: a key repeated in the level table, then not — its notice follows", async () => {
    const roots = [0, 1].map((i) => ({ id: `R${i}`, name: `Root ${i}` }));
    const level2 = rowsOf(5);
    const { workspace, fresh } = await open(roots, {}, { level2 });
    const root = workspace.root;
    workspace.execute(
      detachInstances({ ids: [PLACED], newId: workspace.newId }),
    );
    const field = () =>
      [...root.canvasInputs.values()].find(
        (record) => root.typeOf(record) === "Cascader",
      )!;
    const description = field()
      .children.map((id) => root.canvasInputs.get(id)!)
      .find((record) => root.typeOf(record) === "Description")!;
    workspace.execute(
      groupNodes({
        ids: [description.sourceId as NodeId],
        group: {
          kind: "node",
          id: workspace.newId("node"),
          definitionId: "lib:definition:type-frame",
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
        } as unknown as NodeEntry,
        newId: workspace.newId,
      }),
    );
    const frame = field()
      .children.map((id) => root.canvasInputs.get(id)!)
      .find((record) => root.typeOf(record) === "frame")!;
    expect(
      frame.children.map((id) => root.typeOf(root.canvasInputs.get(id)!)),
    ).toEqual(["Description"]);
    for (const rows of [
      [...rowsOf(5), { id: "R1-3", name: "Again", parent: "R1" }],
      rowsOf(5),
    ]) {
      level2.splice(0, level2.length, ...rows);
      workspace.refreshRows(["t2"]);
      expect(changed(drawn(workspace), drawn(fresh()))).toEqual([]);
    }
  }, 60000);
});

// (ADR-326 후속 3 — a prop the Cascader's template binds re-resolved every record under the field:
//  its `label` on 5,000 bound leaves 27,807 records, 4.3 s a write. Now its rows re-resolve only
//  when they read the key (`bindingReaders`) and follow the field's own dependents for the rest.)
describe("ADR-326 후속 3 — a bound Cascader's own props: its rows resolve again only when they read the key", () => {
  it("5,000 leaves: a label · description write plans a few records, and they are a fresh root's", async () => {
    const { workspace, fresh } = await open(nested(4, 10).slice(0, 5), {
      mode: "columns",
    });
    const records = workspace.root.canvasInputs.size;
    expect(records).toBeGreaterThan(25000);
    for (const props of [
      { label: "Region" },
      { description: "Pick one" },
      { label: "" },
    ]) {
      write(workspace, props);
      expect(workspace.root.metrics.layoutInputVisits).toBeLessThan(100);
      expect(workspace.root.metrics.resolverVisits).toBeLessThan(200);
    }
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 300000);

  // (Its size reaches every row — queued while the step runs, after the field's parts resolved
  //  for the label: the rows resolve together once more, not one each.)
  it("a label and a size in one write: the rows queued late resolve together — records = a fresh root's", async () => {
    const { workspace, fresh } = await open(nested(3, 6), { mode: "tree" });
    const records = workspace.root.canvasInputs.size;
    expect(records).toBeGreaterThan(700);
    write(workspace, { label: "Region", size: "L" });
    expect(workspace.root.metrics.layoutInputVisits).toBeGreaterThan(700);
    expect(workspace.root.metrics.resolverVisits).toBeLessThan(records * 4);
    expect(drawn(workspace)).toEqual(drawn(fresh()));
  }, 120000);

  for (const mode of ["columns", "tree", "drill"] as const)
    for (const isOpen of [true, false])
      for (const levels of ["nested", "level table"] as const)
        it(`${mode} · ${isOpen ? "open" : "closed"} · ${levels}: every accepted key written — records = a fresh root's`, async () => {
          const rows =
            levels === "nested"
              ? nested(3, 3)
              : [0, 1, 2].map((i) => ({ id: `R${i}`, name: `R${i}` }));
          const opened = await open(
            rows,
            {
              mode,
              defaultOpen: isOpen,
              defaultValue: levels === "nested" ? "R1-2-0" : "R1-2",
            },
            levels === "nested"
              ? {}
              : {
                  level2: [0, 1, 2].flatMap((i) =>
                    [0, 1, 2].map((j) => ({
                      id: `R${i}-${j}`,
                      name: `R${i}-${j}`,
                      parent: `R${i}`,
                    })),
                  ),
                },
          );
          let workspace = opened.workspace;
          const graph = workspace.runtime.graph;
          const definition = graph.getDefinition(
            (graph.getEntry(PLACED) as NodeEntry).definitionId,
          )!;
          // (The keys its template binds — the origin's — and every prop of the type.)
          const typeProps = getPrimitiveBinding("Cascader")!.props
            .accepts as Record<string, { kind: string }>;
          const accepts = Object.entries({
            ...Object.fromEntries(
              Object.entries(typeProps).map(([key, prop]) => [key, prop.kind]),
            ),
            ...(definition as { accepts: Record<string, string> }).accepts,
          });
          expect(accepts.length).toBeGreaterThan(10);
          const differ: string[] = [];
          let writes = 0;
          for (const [key, valueType] of accepts) {
            // (Its mode · open state are the case's own.)
            if (["mode", "defaultOpen", "isOpen"].includes(key)) continue;
            const placed = [...workspace.root.canvasInputs.values()].find(
              (record) => record.sourceId === PLACED,
            )!;
            const current = placed.props[key];
            const options = (
              getPrimitiveBinding("Cascader")?.props.accepts[key] as
                { options?: readonly { value: unknown }[] } | undefined
            )?.options?.map((option) => option.value);
            const values: unknown[] = options
              ? options.filter((value) => value !== current)
              : valueType === "boolean"
                ? [current !== true, current === true]
                : valueType === "number"
                  ? [3]
                  : valueType === "string"
                    ? ["Zz 9", ""]
                    : [];
            for (const value of values) {
              try {
                write(workspace, { [key]: value });
              } catch {
                continue;
              }
              writes++;
              const next = opened.freshOf(workspace);
              const a = drawn(workspace);
              const b = drawn(next);
              const ids = [...new Set([...a.keys(), ...b.keys()])].filter(
                (id) => a.get(id) !== b.get(id),
              );
              if (ids.length)
                differ.push(
                  `${key}=${JSON.stringify(value)} — ${ids.length}: ${ids[0]!.split("::").at(-1)}`,
                );
              workspace = next;
            }
          }
          expect(writes).toBeGreaterThan(20);
          expect(differ).toEqual([]);
        }, 300000);
});
