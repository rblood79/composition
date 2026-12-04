import "fake-indexeddb/auto";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogLibrary,
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type { CollectionDataSource } from "@composition/shared";
import { CatalogPreviewChannel } from "../../../builder/catalogRuntime/previewChannel";
import { NullLayoutEngine } from "../../../builder/catalogRuntime/nullLayoutEngine";
import { newCatalogProjectDocument } from "../../../builder/catalogRuntime/project";
import { CatalogStorage } from "../../../builder/catalogRuntime/storage";
import { CatalogWorkspace } from "../../../builder/catalogRuntime/workspace";
import { nodeLayoutEngine } from "../../../builder/catalogRuntime/__tests__/support/nodeLayoutEngine";
import {
  catalogBoundRows,
  catalogCollectionId,
} from "../../../builder/catalogRuntime/dataBinding";
import { catalogItemInsertChoices } from "../../../builder/catalogRuntime/itemInsert";
import {
  catalogInteractionsCommand,
  catalogNewInteraction,
} from "../../../builder/catalogRuntime/interactions";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { catalogColumnKeyRenameCommands } from "../../../builder/catalogRuntime/rowTemplate";
import { composeCommands } from "../../../../../../packages/shared/src/catalog/commands";
import {
  catalogPreviewRuntime,
  CatalogPreviewView,
} from "../catalogPreviewApp";
import { sendCatalogData } from "./support/catalogDataEntries";
import { CatalogPreviewSession } from "../catalogPreviewSession";

/**
 * ADR-257 Phase 4 — the RAC Table's Preview operations (S2 Column `allowsSorting` ·
 * `allowsResizing`). The sort and the widths a drag leaves are the Preview's runtime state
 * (사용자 결정 4 · 5): no history step, the Builder's records (the Canvas) keep the document's
 * order. An authored Table's Rows sort by their cell text; a bound Table's rows by their field
 * value over every row — before the rows its height shows are taken.
 */
const BODY = "project:node:home-body" as NodeId;
const HOME = "project:page:home" as EntryId<"page">;
const id = (name: string) => `project:node:${name}` as NodeId;
const node = (
  name: string,
  type: string,
  children: string[] = [],
  props: Record<string, unknown> = {},
) =>
  ({
    kind: "node",
    id: id(name),
    definitionId: `lib:definition:type-${type}` as NodeEntry["definitionId"],
    children: children.map(id),
    props: Object.fromEntries(
      Object.entries(props).map(([key, value]) => [
        key,
        { kind: "set", value },
      ]),
    ),
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as NodeEntry;

const unmounts: Array<() => void> = [];
afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount();
});

let library: CatalogLibrary | undefined;
async function open(
  entries: (library: CatalogLibrary) => NodeEntry[],
  collections: CollectionDataSource[] = [],
) {
  library ??= await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:adr257-ops" as EntryId<"project">,
        name: "ADR-257 operations",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `adr257-ops-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      root: {
        rows: (binding, kind) => catalogBoundRows(binding, collections, kind),
      },
    },
  );
  const list = entries(library);
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: list,
      rootIds: [list[0]!.id],
      newId: workspace.newId,
    }),
  );
  const flushes: (() => void)[] = [];
  const session: CatalogPreviewSession = new CatalogPreviewSession(library, {
    requestSnapshot: (request) =>
      channel.onPreviewMessage(structuredClone(request)),
    engine: () => new NullLayoutEngine(),
    viewport: { width: 1000, height: 800 },
    stateStorage: null,
  });
  const channel = new CatalogPreviewChannel(workspace.runtime, {
    post: (message) => session.receive(structuredClone(message)),
    schedule: (flush) => flushes.push(flush),
  });
  const flush = () => act(() => flushes.splice(0).forEach((run) => run()));
  channel.setView(HOME);
  channel.onReady();
  if (collections.length)
    sendCatalogData(workspace, session, structuredClone({ collections }), () =>
      flushes.splice(0).forEach((run) => run()),
    );
  const runtime = catalogPreviewRuntime(session, { show: () => {} });
  const view = render(
    <CatalogPreviewView session={session} runtime={runtime} />,
  );
  unmounts.push(() => view.unmount());
  return { workspace, session, view, flush };
}

/**
 * ADR-332 — a Table's column menu is its origin's part (`Popover > Menu > MenuItem > label Text`):
 * the hand-built Table owns a copy of it, as a detached origin does (`fixedPartOf`).
 */
const COLUMN_MENU = "lib:template:component-table__column-menu";
const columnMenuParts = (): NodeEntry[] => [
  { ...node("cm", "Popover", ["cm-list"]), fixedPartOf: COLUMN_MENU },
  {
    ...node("cm-list", "Menu", ["cm-row"]),
    fixedPartOf: `${COLUMN_MENU}__list`,
  },
  {
    ...node("cm-row", "MenuItem", ["cm-label"]),
    fixedPartOf: `${COLUMN_MENU}__row`,
  },
  {
    ...node("cm-label", "Text", [], { slot: "label" }),
    definitionId: "lib:definition:text",
    fixedPartOf: `${COLUMN_MENU}__label`,
  } as NodeEntry,
];

function authoredTable(
  columnProps: Record<string, unknown>,
  tableProps: Record<string, unknown> = {},
) {
  const values = ["b10", "a", "b9", "C"];
  return () => [
    node("t", "Table", ["th", "tb", "cm"], tableProps),
    node("th", "TableHeader", ["c0", "c1"]),
    node("c0", "Column", [], { children: "Name", width: 120, ...columnProps }),
    node("c1", "Column", [], { children: "Index" }),
    node(
      "tb",
      "TableBody",
      values.map((_, index) => `r${index}`),
    ),
    ...values.flatMap((value, index) => [
      node(`r${index}`, "Row", [`r${index}c0`, `r${index}c1`]),
      node(`r${index}c0`, "Cell", [], { children: value }),
      node(`r${index}c1`, "Cell", [], { children: String(index) }),
    ]),
    // (last — the cases destructure the Table, its header and first Column)
    ...columnMenuParts(),
  ];
}

/** Each body row's first cell text, in the DOM's order. */
const firstCells = (container: HTMLElement) =>
  [...container.querySelectorAll("tbody [role='row']")].map(
    (row) =>
      row.querySelector("[role='rowheader'], [role='gridcell']")?.textContent,
  );
const header = (container: HTMLElement, text: string) =>
  [...container.querySelectorAll("[role='columnheader']")].find((cell) =>
    cell.textContent?.includes(text),
  ) as HTMLElement;

describe("ADR-257 Phase 4a — Preview sort (S2 Column allowsSorting)", () => {
  it("an authored Table sorts its Rows by the column's cell text; the document keeps its order", async () => {
    const { view, workspace } = await open(
      authoredTable({ allowsSorting: true }),
    );
    const history = workspace.history.getSnapshot().labels.length;
    expect(firstCells(view.container)).toEqual(["b10", "a", "b9", "C"]);
    const name = header(view.container, "Name");
    // (S2 `ColumnContents`: no sort arrow at rest — `sortDirection != null &&`; while sorted, the
    // up · down arrow before the name.)
    const arrow = () => name.querySelector(".sort-indicator");
    expect(arrow()).toBeNull();
    expect(name.hasAttribute("data-sort-direction")).toBe(false);
    act(() => {
      fireEvent.click(name);
    });
    // Numeric-aware, case-insensitive text order (b9 before b10).
    expect(firstCells(view.container)).toEqual(["a", "b9", "b10", "C"]);
    expect(name.getAttribute("aria-sort")).toBe("ascending");
    expect(name.getAttribute("data-sort-direction")).toBe("ascending");
    expect(arrow()!.getAttribute("aria-hidden")).toBe("true");
    expect(arrow()!.getAttribute("data-sort-direction")).toBe("ascending");
    // (Before the name: the Column's first child — this Column has no content wrapper.)
    expect(name.firstElementChild).toBe(arrow());
    // (…and on the name's line: an `svg` is a block in the Preview's sheet, and this Column's
    //  content is a bare text — a block arrow took a line of its own, the sorted header 16px
    //  taller than the others. Live, 2026-11-20. A Column with a content wrapper is a flex row.)
    expect((arrow() as unknown as SVGElement).style.display).toBe(
      "inline-block",
    );
    expect((arrow() as unknown as SVGElement).style.verticalAlign).toBe(
      "middle",
    );
    const arrowUp = arrow()!.innerHTML;
    act(() => {
      fireEvent.click(name);
    });
    expect(firstCells(view.container)).toEqual(["C", "b10", "b9", "a"]);
    expect(name.getAttribute("aria-sort")).toBe("descending");
    expect(arrow()!.getAttribute("data-sort-direction")).toBe("descending");
    expect(arrow()!.innerHTML).not.toBe(arrowUp);
    // Nothing reached the document: no history step, the Builder's rows in document order.
    expect(workspace.history.getSnapshot().labels.length).toBe(history);
    const body = workspace.root.domInputs.get(
      workspace.root.recordsOfSource(id("tb"))[0]!,
    )!;
    expect(
      body.children.map(
        (rowId) => workspace.root.domInputs.get(rowId)!.sourceId,
      ),
    ).toEqual([id("r0"), id("r1"), id("r2"), id("r3")]);
  });

  it("S2 `ColumnContents`: a Column with its content wrapper sorts with the arrow inside it, before the name", async () => {
    const { view } = await open(() => {
      const [table, header, c0, ...rest] = authoredTable({
        allowsSorting: true,
      })();
      return [
        table!,
        header!,
        { ...c0!, children: [id("c0-content")] } as NodeEntry,
        node("c0-content", "frame", ["c0-name"]),
        {
          ...node("c0-name", "Text", [], { children: "Name" }),
          definitionId: "lib:definition:text",
        } as NodeEntry,
        ...rest,
      ];
    });
    const name = header(view.container, "Name");
    const wrapper = name.firstElementChild!;
    expect(wrapper.tagName).toBe("DIV");
    expect(wrapper.querySelector(".sort-indicator")).toBeNull();
    act(() => {
      fireEvent.click(name);
    });
    expect(firstCells(view.container)).toEqual(["a", "b9", "b10", "C"]);
    expect(wrapper.firstElementChild!.getAttribute("class")).toBe(
      "sort-indicator",
    );
    expect(wrapper.lastElementChild!.textContent).toBe("Name");
  });

  it("a column without allowsSorting does not sort", async () => {
    const { view } = await open(authoredTable({}));
    act(() => {
      fireEvent.click(header(view.container, "Name"));
    });
    expect(firstCells(view.container)).toEqual(["b10", "a", "b9", "C"]);
    expect(header(view.container, "Name").getAttribute("aria-sort")).toBeNull();
  });

  // (2026-11-19: the Preview keeps every row — only the Builder's sample is cut to its height.)
  it("a bound Table sorts every data row by value", async () => {
    // 30 rows; a fixed-height Table (the default 400) shows its first 14. The smallest and largest
    // values are past them, so sorting only the shown rows could not bring them up.
    const values = [
      ...Array.from({ length: 14 }, (_, index) => index + 10),
      ...Array.from({ length: 9 }, (_, index) => index + 1),
      ...Array.from({ length: 7 }, (_, index) => index + 24),
    ];
    const collections: CollectionDataSource[] = [
      {
        id: "c1",
        name: "Scores",
        schema: [{ key: "score" }],
        mockData: values.map((score, index) => ({ id: `row${index}`, score })),
        useMockData: true,
      },
    ];
    const TABLE = id("bound");
    const { view, workspace, flush } = await open(
      (lib) => [
        {
          kind: "node",
          id: TABLE,
          definitionId: catalogPaletteDefinitionId(lib, "Table"),
          children: [],
          props: {},
          visual: {},
          sizing: {},
          descendantOverrides: [],
          binding: { collectionId: catalogCollectionId("c1"), fieldMap: {} },
        } as NodeEntry,
      ],
      collections,
    );
    // The palette Table's header starts empty: Design "+" adds a Column; it reads `score` (its key)
    // and allows sorting.
    const root = workspace.root;
    const ofType = (type: string) =>
      [...root.domInputs.values()].filter(
        (record) => root.typeOf(record) === type,
      );
    workspace.execute(
      catalogItemInsertChoices(
        {
          graph: workspace.runtime.graph,
          readModel: workspace.readModel,
          newId: workspace.newId,
        },
        workspace.positionOfRecord(ofType("TableHeader")[0]!.id)!,
      )
        .find((choice) => choice.type === "Column")!
        .build(),
    );
    // (ADR-310 Phase 4: the key edit takes the Row template's cell along — the Properties write's
    // companion, `catalogColumnKeyRenameCommands`.)
    // (the first data Column — the origin's first is S2's selection column, 2026-11-18)
    const column = ofType("Column").find(
      (record) =>
        !record.children.some(
          (child) => root.domInputs.get(child)?.props.slot === "selection",
        ),
    )!;
    workspace.execute(() =>
      composeCommands(workspace.runtime.graph, "Column key", [
        setFields({
          targets: [workspace.positionOfRecord(column.id)!.target],
          props: {
            key: { kind: "set", value: "score" },
            allowsSorting: { kind: "set", value: true },
          },
        }),
        ...catalogColumnKeyRenameCommands(workspace, column.id, "score"),
      ]),
    );
    flush();
    const shown = () => firstCells(view.container);
    expect(shown()[0]).toBe("10");
    expect(shown()).toHaveLength(values.length);
    const scoreHeader = view.container.querySelector(
      "[role='columnheader']",
    ) as HTMLElement;
    act(() => {
      fireEvent.click(scoreHeader);
    });
    expect(shown().slice(0, 3)).toEqual(["1", "2", "3"]);
    act(() => {
      fireEvent.click(scoreHeader);
    });
    expect(shown().slice(0, 3)).toEqual(["30", "29", "28"]);
    // The Builder's rows keep the data's order.
    // (its first data Cell — after the selection cell)
    expect(
      ofType("Cell").find((cell) => cell.props.children !== undefined)!.props
        .children,
    ).toBe("10");
  });
});

describe("ADR-257 Phase 4b — Preview column resizing (S2 Column allowsResizing)", () => {
  it("a resizable Table is in RAC's container; its rows take RAC's widths as tracks; the width is where the drag starts", async () => {
    const { view } = await open(authoredTable({ allowsResizing: true }));
    const container = view.container.querySelector(
      ".react-aria-ResizableTableContainer[data-node-table-container]",
    ) as HTMLElement;
    expect(container).not.toBeNull();
    const table = container.querySelector(
      "table[data-node-table]",
    ) as HTMLElement;
    // (RAC's widths — jsdom measures 0, so the fr column is at its 75 floor; the 120 is kept.)
    expect(table.style.getPropertyValue("--table-resized-tracks")).toBe(
      "120px 75px",
    );
    const row = view.container.querySelector(
      "tbody [role='row']",
    ) as HTMLElement;
    expect(row.style.gridTemplateColumns).toContain(
      "var(--table-resized-tracks",
    );
    // Only the resizable column has RAC's resizer.
    expect(
      header(view.container, "Name").querySelector(".react-aria-ColumnResizer"),
    ).not.toBeNull();
    expect(
      header(view.container, "Index").querySelector(
        ".react-aria-ColumnResizer",
      ),
    ).toBeNull();
  });

  it("S2 `ColumnWithMenu`: a resizable column's content is a menu Button (name · ⋮); its menu sorts and starts a resize; the resizer sits in a `div` RAC focus skips", async () => {
    const { view } = await open(() => {
      const [table, header, c0, ...rest] = authoredTable({
        allowsSorting: true,
        allowsResizing: true,
      })();
      return [
        table!,
        header!,
        { ...c0!, children: [id("c0-content")] } as NodeEntry,
        node("c0-content", "frame", ["c0-name", "c0-menu"]),
        {
          ...node("c0-name", "Text", [], { children: "Name" }),
          definitionId: "lib:definition:text",
        } as NodeEntry,
        node("c0-menu", "Icon", [], { iconName: "ellipsis-vertical" }),
        ...rest,
      ];
    });
    const name = header(view.container, "Name");
    const button = name.querySelector("button") as HTMLElement;
    expect(button).not.toBeNull();
    expect(button.getAttribute("aria-haspopup")).toBe("true");
    expect(button.textContent).toBe("Name");
    // (the ⋮ after the name)
    expect(button.lastElementChild!.querySelector("svg")).not.toBeNull();
    const resizer = name.querySelector(".react-aria-ColumnResizer")!;
    expect(
      resizer.parentElement!.getAttribute("data-react-aria-prevent-focus"),
    ).toBe("true");
    act(() => {
      fireEvent.click(button);
    });
    const items = () =>
      [...document.querySelectorAll("[role='menuitem']")] as HTMLElement[];
    expect(items().map((item) => item.textContent)).toEqual([
      "Sort Ascending",
      "Sort Descending",
      "Resize column",
    ]);
    act(() => {
      fireEvent.click(items()[0]!);
    });
    expect(firstCells(view.container)).toEqual(["a", "b9", "b10", "C"]);
    expect(name.getAttribute("aria-sort")).toBe("ascending");
    // (the arrow opens the button's content, before the name)
    expect(button.firstElementChild!.getAttribute("class")).toBe(
      "sort-indicator",
    );
  });

  it("ADR-315 Phase 4 — S2 `isMenu` is one condition: a Column that hides (not resizable) is a menu Button without the resize item, and no resizer; the Table's 「Reorder columns」 gives every data Column one", async () => {
    const withContent = (
      columnProps: Record<string, unknown>,
      tableProps: Record<string, unknown> = {},
    ) => {
      const [table, header, c0, ...rest] = authoredTable(
        columnProps,
        tableProps,
      )();
      return [
        table!,
        header!,
        { ...c0!, children: [id("c0-content")] } as NodeEntry,
        node("c0-content", "frame", ["c0-name", "c0-menu"]),
        {
          ...node("c0-name", "Text", [], { children: "Name" }),
          definitionId: "lib:definition:text",
        } as NodeEntry,
        node("c0-menu", "Icon", [], { iconName: "ellipsis-vertical" }),
        ...rest,
      ];
    };
    const hiding = await open(() =>
      withContent({ allowsSorting: true, allowsHiding: true }),
    );
    const name = header(hiding.view.container, "Name");
    const button = name.querySelector("button") as HTMLElement;
    expect(button.getAttribute("aria-haspopup")).toBe("true");
    expect(name.querySelector(".react-aria-ColumnResizer")).toBeNull();
    expect(
      hiding.view.container.querySelector(
        ".react-aria-ResizableTableContainer",
      ),
    ).toBeNull();
    // (the column's side padding is its button's; the end line 1)
    expect(name.style.paddingLeft).toBe("0px");
    expect(name.style.borderRightWidth).toBe("1px");
    act(() => {
      fireEvent.click(button);
    });
    expect(
      [...document.querySelectorAll("[role='menuitem']")].map(
        (item) => item.textContent,
      ),
    ).toEqual(["Sort Ascending", "Sort Descending", "Hide column"]);
    act(() => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    });
    hiding.view.unmount();

    const sortOnly = await open(() => withContent({ allowsSorting: true }));
    expect(
      header(sortOnly.view.container, "Name").querySelector("button"),
    ).toBeNull();
    sortOnly.view.unmount();

    const reorder = await open(() =>
      withContent({}, { allowsColumnReordering: true }),
    );
    expect(
      header(reorder.view.container, "Name")
        .querySelector("button")
        ?.getAttribute("aria-haspopup"),
    ).toBe("true");
  });

  it("a Table without a resizable column is not wrapped", async () => {
    const { view } = await open(authoredTable({ allowsSorting: true }));
    expect(
      view.container.querySelector(".react-aria-ResizableTableContainer"),
    ).toBeNull();
    const row = view.container.querySelector(
      "tbody [role='row']",
    ) as HTMLElement;
    expect(row.style.gridTemplateColumns).toBe("120px minmax(75px, 1fr)");
  });
});

describe("ADR-257 Phase 5 · ADR-277 — the resizable Table in RAC's container", () => {
  it("a Builder edit of a Column width reaches RAC's widths (its container starts from them)", async () => {
    const { view, workspace, flush } = await open(
      authoredTable({ allowsResizing: true }),
    );
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("c0") }],
        props: { width: { kind: "set", value: 150 } },
      }),
    );
    flush();
    const table = view.container.querySelector(
      "table[data-node-table]",
    ) as HTMLElement;
    expect(table.style.getPropertyValue("--table-resized-tracks")).toBe(
      "150px 75px",
    );
  });
});

describe("ADR-295 후속 C1 — a resizable draggable Table's drag column (S2 useScale 16 · 20)", () => {
  afterEach(() =>
    document.documentElement.style.removeProperty("--catalog-token-size-unit"),
  );
  // The device unit is the theme sheet's `--catalog-token-size-unit` (desktop 1px · touch 1.25px —
  // S2 media / Preview touch view); RAC's column widths are px numbers, so the drag Column's
  // width is the unit × 16 in JS as S2's `useScale()` gives it.
  it.each([
    ["desktop", "", "16px"],
    ["touch", "1.25px", "20px"],
  ])("%s (unit %j): first width %s", async (_, unit, first) => {
    if (unit)
      document.documentElement.style.setProperty(
        "--catalog-token-size-unit",
        unit,
      );
    const { view, workspace, flush } = await open(
      authoredTable({ allowsResizing: true }),
    );
    const owner = { ownerId: id("t") };
    workspace.execute(
      catalogInteractionsCommand(
        owner,
        [
          catalogNewInteraction(
            owner,
            "onReorder",
            { opcode: "navigate", pageId: HOME },
            workspace.newId,
          ),
        ],
        "Rules",
      ),
    );
    flush();
    const table = view.container.querySelector(
      "table[data-node-table]",
    ) as HTMLElement;
    expect(table.style.getPropertyValue("--table-resized-tracks")).toBe(
      `${first} 120px 75px`,
    );
  });
});

describe("ADR-295 후속 — a resizable Table's selection column (S2 useScale 40 · 52)", () => {
  afterEach(() =>
    document.documentElement.style.removeProperty(
      "--catalog-token-size-table-selection-column",
    ),
  );
  /** A resizable Table whose first Column holds the select-all checkbox (S2's checkbox column). */
  const selectionTable = () => () => [
    node("t", "Table", ["th", "tb"], { selectionMode: "multiple" }),
    node("th", "TableHeader", ["c0", "c1", "c2"]),
    node("c0", "Column", ["c0x"]),
    node("c0x", "Checkbox", [], { slot: "selection" }),
    node("c1", "Column", [], {
      children: "Name",
      width: 120,
      allowsResizing: true,
    }),
    node("c2", "Column", [], { children: "Index" }),
    node("tb", "TableBody", ["r0"]),
    node("r0", "Row", ["r0c0", "r0c1", "r0c2"]),
    node("r0c0", "Cell", ["r0c0x"]),
    node("r0c0x", "Checkbox", [], { slot: "selection" }),
    node("r0c1", "Cell", [], { children: "a" }),
    node("r0c2", "Cell", [], { children: "0" }),
  ];
  // The device width is the theme sheet's `--catalog-token-size-table-selection-column` (40px ·
  // touch 52px); RAC's column widths are px numbers, so the selection Column's is read in JS as
  // S2's `useScale()` gives it — not RAC's default 1fr over a 75 floor.
  it.each([
    ["desktop", "", "40px"],
    ["touch", "52px", "52px"],
  ])("%s (%j): the selection column's width %s", async (_, width, first) => {
    if (width)
      document.documentElement.style.setProperty(
        "--catalog-token-size-table-selection-column",
        width,
      );
    const { view } = await open(selectionTable());
    const table = view.container.querySelector(
      "table[data-node-table]",
    ) as HTMLElement;
    expect(table.style.getPropertyValue("--table-resized-tracks")).toBe(
      `${first} 120px 75px`,
    );
  });
});
