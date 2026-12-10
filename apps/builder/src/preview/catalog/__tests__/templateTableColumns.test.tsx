/**
 * A Table that is a position of a project template (a page layout, a Local component) is a Table:
 * its column projection · state apply there too (사용자 보고 2026-12-10 — a layout's column chooser
 * listed 「Menu Item 1」).
 */
import { act, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createComponent,
  createLayout,
  createPage,
  insertNodes,
} from "../../../../../../packages/shared/src/catalog/commands";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import { setColumnChooser } from "../../../../../../packages/shared/src/catalog/commands/rowDisplay";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogBindingRef } from "../../../builder/catalogRuntime/dataBinding";
import { catalogBindingCommand } from "../../../builder/catalogRuntime/dataBindingCommand";
import { catalogPageCommands } from "../../../builder/catalogRuntime/pageSettings";
import { catalogPaletteDefinitionId } from "../../../builder/catalogRuntime/paletteInsert";
import { openAdr280Preview } from "./support/adr280Harness";

afterEach(() => {
  vi.restoreAllMocks();
});

const settle = () =>
  act(async () => {
    for (let i = 0; i < 20; i += 1) await new Promise((r) => setTimeout(r, 0));
  });

const USERS = {
  id: "users",
  name: "Users",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-name", key: "name", type: "string" },
    { id: "f-type", key: "type", type: "string" },
    { id: "f-status", key: "status", type: "number" },
  ],
  mockData: [
    { id: "p1", name: "Bora", type: "B", status: 2 },
    { id: "p2", name: "Aron", type: "A", status: 1 },
  ],
  useMockData: true,
};

const HOME = "project:page:home" as EntryId<"page">;
const B = "project:page:b" as EntryId<"page">;
const id = (name: string) => `project:node:${name}` as NodeId;
const frame = (
  name: string,
  children: NodeId[] = [],
  extra: Partial<NodeEntry> = {},
): NodeEntry => ({
  kind: "node",
  id: id(name),
  definitionId: "lib:definition:type-frame",
  children,
  props: {},
  visual: {},
  sizing: {},
  descendantOverrides: [],
  ...extra,
});
const MENU = id("menu");
const TABLE = id("table");

async function open(place: "layout" | "component") {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  const h = await openAdr280Preview([]);
  const { workspace } = h;
  const graph = workspace.runtime.graph;
  if (place === "layout") {
    workspace.execute(
      createPage({
        page: {
          kind: "page",
          id: B,
          route: "/b",
          name: "B",
          children: [id("body-b")],
        },
        entries: [
          {
            ...frame("body-b"),
            definitionId: (graph.getEntry(id("home-body")) as NodeEntry)
              .definitionId,
          },
        ],
      }),
    );
    workspace.execute(
      createLayout({
        name: "Shell",
        rootId: id("shell"),
        newId: workspace.newId,
        entries: [
          frame("shell", [id("side"), id("main")]),
          frame("side"),
          frame("main", [], { slot: { name: "content", required: false } }),
        ],
      }),
    );
  } else {
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: id("home-body") },
        entries: [frame("side")],
        rootIds: [id("side")],
        newId: workspace.newId,
      }),
    );
  }
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: id("side") },
      entries: (
        [
          [MENU, "Menu"],
          [TABLE, "Table"],
        ] as const
      ).map(([nodeId, type]) => ({
        ...frame("x"),
        id: nodeId,
        definitionId: catalogPaletteDefinitionId(graph.library, type),
      })),
      rootIds: [MENU, TABLE],
      newId: workspace.newId,
    }),
  );
  act(() => {
    h.session.receive({
      type: "CATALOG_DATA",
      version: 1,
      collections: [USERS],
      variables: [],
      apiEndpoints: [],
    } as never);
  });
  workspace.execute(
    catalogBindingCommand(
      [{ kind: "node", id: TABLE }],
      catalogBindingRef({
        source: "dataTable",
        collectionId: "users",
        name: "Users",
      })!,
    ),
  );
  workspace.execute(
    setFields({
      targets: [{ kind: "node", id: MENU }],
      props: { selectionMode: { kind: "set", value: "multiple" } },
    }),
  );
  workspace.execute(setColumnChooser(MENU, TABLE));
  if (place === "layout") {
    const layout = (
      graph.getEntry(graph.projectId) as {
        definitionIds: readonly EntryId<"definition">[];
      }
    ).definitionIds.at(-1)!;
    for (const page of [HOME, B])
      workspace.execute(
        catalogPageCommands.layout(page, layout, workspace.newId),
      );
  } else {
    workspace.execute(
      createComponent({
        id: id("side"),
        name: "Card",
        newId: workspace.newId,
      }),
    );
  }
  h.flush();
  await settle();

  const headers = () =>
    [
      ...(h.element(TABLE)?.querySelectorAll('[role="columnheader"]') ?? []),
    ].map((cell) => cell.textContent?.trim() ?? "");
  const items = () => [
    ...document.querySelectorAll('[role="menuitemcheckbox"]'),
  ];
  const openMenu = async () => {
    if (items().length) return;
    const trigger = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("aria-haspopup") === "true",
    )!;
    await act(async () => {
      fireEvent.pointerDown(trigger, { pointerType: "mouse", button: 0 });
      fireEvent.pointerUp(trigger, { pointerType: "mouse", button: 0 });
      fireEvent.click(trigger);
    });
    await settle();
  };
  const press = async (text: string) => {
    await openMenu();
    const item = items().find((i) => i.textContent?.trim() === text);
    expect(item, `menu item ${text}`).toBeTruthy();
    await act(async () => {
      fireEvent.click(item!);
    });
    await settle();
  };
  const checked = async () => {
    await openMenu();
    return items()
      .filter((i) => i.getAttribute("aria-checked") === "true")
      .map((i) => i.textContent?.trim());
  };
  const close = async () => {
    if (!items().length) return;
    await act(async () => {
      fireEvent.keyDown(document.activeElement!, { key: "Escape" });
      fireEvent.keyUp(document.activeElement!, { key: "Escape" });
    });
    await settle();
  };
  const go = async (page: EntryId<"page">) => {
    await close();
    await act(async () => h.session.navigate(page));
    await settle();
  };
  const canvasColumns = () =>
    workspace.root
      .recordsOfSource(TABLE)
      .map(
        (record) =>
          (
            workspace.root.domInputs.get(record)?.props as Record<
              string,
              unknown
            >
          )?._tableColumns !== undefined,
      );
  return { ...h, headers, press, checked, go, canvasColumns };
}

it("a Local component's Table: the Builder reads its columns, the chooser hides one", async () => {
  const h = await open("component");
  expect(h.canvasColumns()).not.toContain(false);
  expect(h.headers()).toEqual(["Name", "Type", "Status"]);
  await h.press("Type");
  expect(h.headers()).toEqual(["Name", "Status"]);
  expect(await h.checked()).toEqual(["Name", "Status"]);
});

it("a layout's Table: each page's chooser drives that page's table, and they agree on the way back", async () => {
  const h = await open("layout");
  expect(h.canvasColumns()).not.toContain(false);
  await h.press("Type");
  expect(h.headers()).toEqual(["Name", "Status"]);
  await h.go(B);
  expect(h.headers()).toEqual(["Name", "Type", "Status"]);
  expect(await h.checked()).toEqual(["Name", "Type", "Status"]);
  await h.press("Status");
  expect(h.headers()).toEqual(["Name", "Type"]);
  await h.go(HOME);
  expect(h.headers()).toEqual(["Name", "Status"]);
  expect(await h.checked()).toEqual(["Name", "Status"]);
});

it("a Local component's Table: a sort (what a header press writes) orders its rows", async () => {
  const h = await open("component");
  const names = () =>
    [...(h.element(TABLE)?.querySelectorAll('[role="rowheader"]') ?? [])].map(
      (cell) => cell.textContent?.trim(),
    );
  expect(names()).toEqual(["Bora", "Aron"]);
  const header = [
    ...h.element(TABLE)!.querySelectorAll('[role="columnheader"]'),
  ].find((cell) => cell.textContent?.trim() === "Name")!;
  await act(async () => {
    h.session.tables.sortTable(h.session.root!.recordsOfSource(TABLE)[0]!, {
      column: header.getAttribute("data-key")!,
      direction: "ascending",
    });
  });
  await settle();
  expect(names()).toEqual(["Aron", "Bora"]);
});
