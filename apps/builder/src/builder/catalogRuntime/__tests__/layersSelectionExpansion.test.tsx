import "fake-indexeddb/auto";
import { act, render } from "@testing-library/react";
import { Profiler } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { I18nProvider } from "../../../i18n";
import { CatalogLayersSection } from "../../panels/navigator/catalog/CatalogLayersSection";
import { newCatalogProjectDocument } from "../project";
import { CatalogWorkspaceProvider } from "../react";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { getPaletteItems } from "../../panels/components/paletteItems";

/**
 * 2026-10-24 (사용자 「canvas 의 객체를 선택하면 navigator layer 트리가 깜빡이거나 떨리거나 이전대상과
 * 왔다갔다」): the Layers rows a Canvas selection opened stay open after the selection moves on
 * (Figma) — before, they followed the current selection alone, so every selection closed the last
 * one's ancestors and the rows jumped.
 */
const BODY = "project:node:home-body" as NodeId;
const PAGE = "project:page:home" as EntryId<"page">;

/** Commits of the Layers panel for one selection that opens a row. */
const COMMITS = 3;

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

const frame = (id: string, children: string[]): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId: "lib:definition:type-frame",
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as NodeEntry;
const text = (id: string, value: string): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId: "lib:definition:text",
    children: [],
    props: { children: { kind: "set", value } },
    visual: {},
    sizing: {},
    descendantOverrides: [],
  }) as NodeEntry;

async function open() {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:layers-expansion" as EntryId<"project">,
        name: "Layers",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `layers-expansion-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 800 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        frame("project:node:a", ["project:node:a-text"]),
        text("project:node:a-text", "Alpha"),
        frame("project:node:b", ["project:node:b-text"]),
        text("project:node:b-text", "Beta"),
        frame("project:node:c", [
          "project:node:c-inner",
          "project:node:c-last",
        ]),
        frame("project:node:c-inner", ["project:node:c-inner-text"]),
        text("project:node:c-inner-text", "Inner"),
        text("project:node:c-last", "Last"),
      ],
      rootIds: [
        "project:node:a",
        "project:node:b",
        "project:node:c",
      ] as NodeId[],
      newId: workspace.newId,
    }),
  );
  cleanups.push(() => act(() => workspace.dispose()));
  const record = (sourceId: string) =>
    [...workspace.root.domInputs.values()].find(
      (item) => item.sourceId === sourceId,
    )!.id;
  const commits = { count: 0 };
  const view = render(
    <I18nProvider initialLocale="en-US">
      <CatalogWorkspaceProvider workspace={workspace}>
        <Profiler id="layers" onRender={() => commits.count++}>
          <CatalogLayersSection ownerId={PAGE} />
        </Profiler>
      </CatalogWorkspaceProvider>
    </I18nProvider>,
  );
  cleanups.push(() => view.unmount());
  const select = (sourceId: string) =>
    act(() => workspace.selectRecords([record(sourceId)]));
  const row = (sourceId: string) =>
    document.querySelector<HTMLElement>(
      `.layer-tree [data-key="${CSS.escape(record(sourceId))}"]`,
    );
  const region = (sourceId: string) =>
    row(sourceId)
      ?.querySelector(".elementItem")
      ?.getAttribute("data-selection-region") ?? undefined;
  return { workspace, select, row, region, commits };
}

describe("Layers — rows a selection opened stay open", () => {
  it("Chart rows follow every palette icon when chartType changes", async () => {
    const { workspace, select, row } = await open();
    const chartId = "project:node:chart-icons" as NodeId;
    act(() => {
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: BODY },
          entries: [
            {
              ...frame(chartId, []),
              definitionId: catalogPaletteDefinitionId(
                workspace.runtime.graph.library,
                "Chart",
              ),
            },
          ],
          rootIds: [chartId],
          newId: workspace.newId,
        }),
      );
    });
    select(chartId);
    const variants = getPaletteItems().filter(
      (item) => item.componentType === "Chart",
    );
    // 제공 항목 36 (기존 7 + 프리셋 행 donut · bubble + ADR-306 kpi 3 + category 12 + distribution 4 +
    //   matrix 4 + network 4). Layers 는 chartType 으로 아이콘을 고른다 — 프리셋 행 (같은 chartType) 은
    //   그 종류의 첫 행 아이콘을 따르므로 종류마다 첫 행만 비교한다. + reaviz 에만 있던 종류 7 (2026-12-01)
    //   + Radial Bar (`radialColumn`, reaviz D6 2026-12-02) + ADR-352 Phase 6 의 10.
    expect(variants).toHaveLength(55);
    for (const item of variants) {
      const chartType = item.initialProps?.chartType;
      if (typeof chartType !== "string") throw new Error("Missing chartType");
      if (item.type !== `chart-${chartType}`) continue;
      act(() => {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: chartId }],
            props: {
              chartType: { kind: "set", value: chartType },
            },
          }),
        );
      });
      const Icon = item.icon;
      const expected = document.createElement("div");
      expected.innerHTML = renderToStaticMarkup(<Icon />);
      expect(
        row(chartId)?.querySelector('[data-layer-icon="component"]')?.innerHTML,
      ).toBe(expected.firstElementChild?.innerHTML);
    }
  });

  it("a selection that opens a row shows its rows in the selection's own commit", async () => {
    const { select, row, commits } = await open();
    select("project:node:a-text");
    const before = commits.count;
    select("project:node:b-text");
    expect(row("project:node:b-text")).toBeTruthy();
    // 2026-12-03: the opened rows came from a layout effect — one more commit of the whole panel
    // per selection (COMMITS + 1). What remains is RAC's own (the collection, then its rows).
    expect(commits.count - before).toBe(COMMITS);
  });

  it("selecting elsewhere keeps the last selection's ancestors open", async () => {
    const { select, row } = await open();
    select("project:node:a-text");
    expect(row("project:node:a")?.getAttribute("aria-expanded")).toBe("true");
    expect(row("project:node:a-text")).toBeTruthy();

    select("project:node:b-text");
    expect(row("project:node:b")?.getAttribute("aria-expanded")).toBe("true");
    // The first selection's frame stays open: its rows do not jump away.
    expect(row("project:node:a")?.getAttribute("aria-expanded")).toBe("true");
    expect(row("project:node:a-text")).toBeTruthy();
  });

  it("clearing the selection keeps the rows open", async () => {
    const { workspace, select, row } = await open();
    select("project:node:a-text");
    act(() => workspace.session.clearSelection());
    expect(row("project:node:a")?.getAttribute("aria-expanded")).toBe("true");
  });
});

/**
 * 2026-10-24 (사용자 「framer 왼쪽 Layers 탭 트리 — 선택한 메뉴 1차 child 만 열리고 영역표시가 된다」):
 * a single selection opens one level of its own, and the selected row with the rows shown under it
 * read as one area (Framer Layers).
 */
describe("Layers — a selection opens its first level and marks its area", () => {
  it("selecting a frame opens its children only, not theirs", async () => {
    const { select, row } = await open();
    select("project:node:c");
    expect(row("project:node:c")?.getAttribute("aria-expanded")).toBe("true");
    // Collapsed (a collapsed row is not read further — RAC leaves aria-expanded off).
    expect(row("project:node:c-inner")?.getAttribute("aria-expanded")).not.toBe(
      "true",
    );
    expect(row("project:node:c-inner-text")).toBeNull();
  });

  it("the selected row heads the area, its shown rows fill it, the last row ends it", async () => {
    const { select, region } = await open();
    select("project:node:c");
    expect(region("project:node:c")).toBe("head");
    expect(region("project:node:c-inner")).toBe("body");
    expect(region("project:node:c-last")).toBe("tail");
    expect(region("project:node:a")).toBeUndefined();

    // A leaf selection has no area.
    select("project:node:c-last");
    expect(region("project:node:c-last")).toBeUndefined();
    expect(region("project:node:c-inner")).toBeUndefined();
  });

  it("a row the user closed stays closed when selected again", async () => {
    const { workspace, select, row } = await open();
    select("project:node:c");
    act(() =>
      row("project:node:c")
        ?.querySelector<HTMLElement>(".layer-expand-button")
        ?.click(),
    );
    expect(row("project:node:c-inner")).toBeNull();
    act(() => workspace.session.clearSelection());
    select("project:node:c");
    expect(row("project:node:c-inner")).toBeNull();
  });
});
