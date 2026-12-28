// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { I18nProvider } from "../../../i18n";
import { createCatalogStylesHost } from "../../panels/styles/catalog/catalogStylesHost";
import { StylesTabBody } from "../../panels/styles/StylesPanel.components";
import { StylesHostContext } from "../../panels/styles/stylesHostContext";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A node RAC renders without an element of its own (MenuTrigger · DialogTrigger · TooltipTrigger ·
 * ContextualHelp · Autocomplete — the catalog rule's root `display: contents`) has no box: a
 * Layout · Style · Text value on it reaches neither the Canvas nor the DOM. The Design panel's
 * style views say so instead of offering fields (a click on a Menu's Button selects its
 * MenuTrigger first — the instance — and its Radius · Border edits looked lost, 2026-10-15). The
 * Button inside keeps its sections, and the edit there lands.
 */
const BODY = "project:node:home-body" as NodeId;

afterEach(cleanup);
(Element.prototype as { getAnimations?: () => Animation[] }).getAnimations ??=
  () => [];

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:elementless" as EntryId<"project">,
        name: "Elementless",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `elementless-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.session.clearSelection();
  workspace.execute(
    catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        get records() {
          return workspace.root.domInputs;
        },
        selection: () => workspace.session.getSnapshot().selection,
        itemOfRecord: (identity: string) => workspace.itemOfRecord(identity),
        pageContent: () => ({ kind: "node", id: BODY }),
        newId: workspace.newId,
      },
      "Menu",
    )!,
  );
  const menu = workspace.session.getSnapshot().selection[0]!.identity;
  const root = workspace.root;
  const under = (id: string) => {
    for (
      let parent = root.domInputs.get(root.domInputs.get(id)!.parentId);
      parent;
      parent = root.domInputs.get(parent.parentId)
    )
      if (parent.id === menu) return true;
    return false;
  };
  // (`71922bd0f` S2 Menu: the trigger is an ActionButton — `MenuTrigger > ActionButton + Popover > Menu`.)
  const button = [...root.domInputs.values()].find(
    (record) => root.typeOf(record) === "ActionButton" && under(record.id),
  )!.id;
  const host = createCatalogStylesHost(workspace);
  render(
    <I18nProvider initialLocale="en-US">
      <CatalogWorkspaceProvider workspace={workspace}>
        <StylesHostContext.Provider value={host}>
          <StylesTabBody view="style" />
        </StylesHostContext.Provider>
      </CatalogWorkspaceProvider>
    </I18nProvider>,
  );
  const select = (id: string) => act(() => workspace.selectRecords([id]));
  return { workspace, menu, button, host, select };
}

describe("a node without an element has no style fields", () => {
  it("MenuTrigger: the style view says it has no box; its Button keeps Border and takes the edit", async () => {
    const { workspace, menu, button, host, select } = await open();
    select(menu);
    expect(workspace.root.typeOf(workspace.root.domInputs.get(menu)!)).toBe(
      "MenuTrigger",
    );
    expect(screen.queryByText("Border")).toBeNull();
    expect(screen.getByText(/MenuTrigger/)).toBeTruthy();

    select(button);
    expect(screen.getByText("Border")).toBeTruthy();
    host.updateStyles({ borderRadius: "12px", borderWidth: "3px" });
    expect(workspace.root.domInputs.get(button)!.visual).toMatchObject({
      radius: 12,
      borderWidth: 3,
    });
  });
});

describe("an instance part's breakpoint and layout edits reach its record", () => {
  /**
   * The Menu's Button position is itself a Button origin instance: what the position resolves goes
   * on to the Button's template root (the record). Its breakpoint layers' visual keys and its own
   * layout were not passed on — a Mobile border edit and a margin were lost (2026-10-15 사용자
   * 「MenuTrigger 내의 Button 의 border width, style, color 여전히 변경안된다」 — the toolbar was on
   * Mobile).
   */
  it("Menu's Button at mobile: border width · style · color reach the record", async () => {
    const { workspace, button, host, select } = await open();
    select(button);
    workspace.setBreakpoint("mobile");
    host.updateStyles({
      borderWidth: "3px",
      borderStyle: "dashed",
      borderColor: "#ff0000",
    });
    expect(workspace.root.domInputs.get(button)!.visual).toMatchObject({
      borderWidth: 3,
      borderStyle: "dashed",
      borderColor: "#ff0000",
    });
    // (Desktop keeps the base value — the S2 ActionButton has no border: 0, `71922bd0f`.)
    workspace.setBreakpoint("desktop");
    expect(workspace.root.domInputs.get(button)!.visual.borderWidth).toBe(0);
  });

  it("Menu's Button: a margin (layout) reaches the record, at desktop and at tablet", async () => {
    const { workspace, button, host, select } = await open();
    select(button);
    host.updateStyles({ marginTop: "10px" });
    expect(workspace.root.domInputs.get(button)!.layout).toMatchObject({
      marginTop: "10px",
    });
    workspace.setBreakpoint("tablet");
    host.updateStyles({ marginTop: "20px" });
    expect(workspace.root.domInputs.get(button)!.layout).toMatchObject({
      marginTop: "20px",
    });
  });
});

describe("a border preview keeps the border's other axes", () => {
  /**
   * The border companion (`catalogBorderCompanionWrites`) fills an unset axis with its default —
   * the commit read the record's values, the drag preview did not: dragging the width showed the
   * default grey color, picking a color showed the default 1px width (2026-10-15 사용자).
   */
  it("width drag keeps the color; color pick keeps the width", async () => {
    const { workspace, button, host, select } = await open();
    select(button);
    host.updateStyles({ borderWidth: "4px", borderColor: "#ff0000" });
    const visual = () => workspace.root.domInputs.get(button)!.visual;
    host.previewStyle("borderWidth", "7px");
    expect(visual()).toMatchObject({ borderWidth: 7, borderColor: "#ff0000" });
    host.cancelPreview?.();
    host.previewStyle("borderColor", "#00ff00");
    expect(visual()).toMatchObject({ borderWidth: 4, borderColor: "#00ff00" });
  });

  // 2026-12-28: 끌기 미리보기가 기록에 색 · 선 종류를 이미 보여 준 탓에 커밋이 「있다」 고 읽고 두께만 저장했다 —
  // 색 없는 두께는 Canvas · DOM 이 거절해 프로젝트가 다시 열리지 않았다.
  it("a width drag on a box without a border commits the color and style with it", async () => {
    const { workspace, host, select } = await open();
    const frames = ["one", "two"].map((key) => `project:node:${key}` as NodeId);
    act(() => {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: frames.map(
            (id) =>
              ({
                kind: "node",
                id,
                definitionId: "lib:definition:type-frame",
                children: [],
                props: {},
                visual: {},
                sizing: {},
                descendantOverrides: [],
              }) as NodeEntry,
          ),
          rootIds: frames,
          newId: workspace.newId,
        }),
      );
    });
    const records = frames.map(
      (id) =>
        [...workspace.root.domInputs.values()].find((r) => r.sourceId === id)!
          .id,
    );
    const written = (index: number) =>
      (workspace.runtime.graph.getEntry(frames[index]!) as NodeEntry).visual;
    const border = {
      borderStyle: { kind: "set", value: "solid" },
      borderColor: {
        kind: "set",
        value: { kind: "token", tokenId: "lib:token:color_border" },
      },
    };
    select(records[0]!);
    act(() => {
      host.previewStyle("borderWidth", "2px");
      host.previewStyle("borderWidth", "4px");
      host.updateStyles({ borderWidth: "4px" });
    });
    expect(written(0)).toMatchObject({
      ...border,
      borderWidth: { kind: "set", value: 4 },
    });
    // Each selected box gets the axes it lacks (the first one's border does not stand for the rest).
    act(() => workspace.selectRecords(records));
    act(() => host.updateStyles({ borderWidth: "6px" }));
    expect(written(1)).toMatchObject({
      ...border,
      borderWidth: { kind: "set", value: 6 },
    });
  });
});
