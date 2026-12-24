import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { GANTT_ID } from "../../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { CATALOG_GANTT_LIST_HEADER_LINE } from "../../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import type { CatalogTextMeasure } from "../compositionRoot";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

const measure: CatalogTextMeasure = (text, font) => ({
  width: text.length * font.fontSize * 0.5,
  exactWidth: text.length * font.fontSize * 0.5,
  minWidth: text.length * font.fontSize * 0.5,
  height: font.fontSize * (font.lineHeight || 1.2),
});

const BODY = "project:node:home-body" as NodeId;
const GANTT = "project:node:gantt-fit" as NodeId;

/**
 * The Gantt group stacks its toolbar over the Table. The Table takes the rest of a set height,
 * and a Fit content group is as tall as the toolbar plus the Table's content (user report
 * 2026-12-03: a `flex-basis: 0` Table collapsed to its 40px min-height on Canvas and in Preview).
 */
describe("Gantt group height", () => {
  it("fills a set height and fits its content under Fit content", async () => {
    const library = await buildCodeCatalogLibrary();
    const options = {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      textMeasure: measure,
    };
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:gantt-fit",
          name: "Gantt fit",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `gantt-fit-${Math.random()}`),
      options,
    );
    const entry: NodeEntry = {
      kind: "node",
      id: GANTT,
      definitionId: GANTT_ID,
      children: [],
      props: {},
      visual: {},
      sizing: {},
      descendantOverrides: [],
    };
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [entry],
        rootIds: [GANTT],
        newId: workspace.newId,
      }),
    );
    const root = workspace.root;
    const [group] = root.recordsOfSource(GANTT);
    const ofType = (type: string) =>
      [...root.canvasInputs.values()].find((n) => root.typeOf(n) === type)!.id;
    const [nav, table, body] = ["Toolbar", "Table", "TableBody"].map(ofType);
    const box = (id: string) => root.getGeometry([id]).get(id)!;
    const height = (value: number | string) =>
      setFields({
        targets: [{ kind: "node", id: GANTT }],
        ...(typeof value === "number"
          ? { sizing: { height: { kind: "set", value } } }
          : { visual: { height: { kind: "set", value } } }),
      });

    // The library default (user decision 2026-12-03): the parent's width, Fit content height.
    // (The page's content box: its padding either side of the group.)
    const page = box(root.recordsOfSource(BODY)[0]!);
    const inset = box(group).x - page.x;
    expect(box(group).width).toBeCloseTo(page.width - 2 * inset, 4);
    expect(box(group).width).toBeGreaterThan(720);
    const fitted = box(table);
    expect(fitted.y + fitted.height).toBeGreaterThanOrEqual(
      box(body).y + box(body).height,
    );
    expect(box(group).height).toBeCloseTo(box(nav).height + fitted.height, 4);
    const dom = document.createElement("div");
    dom.innerHTML = renderToStaticMarkup(renderCatalogDom(root, table));
    expect((dom.firstElementChild as HTMLElement).style.flexBasis).not.toBe(
      "0px",
    );

    // A saved Gantt (the default Fit content) reads back at its content height.
    const fresh = new CatalogWorkspace(
      new CatalogGraph(workspace.runtime.graph.exportDocument(), library),
      new CatalogStorage(indexedDB, `gantt-fit-load-${Math.random()}`),
      { ...options, engine: await nodeLayoutEngine() },
    );
    const [loaded] = fresh.root.recordsOfSource(GANTT);
    expect(fresh.root.getGeometry([loaded]).get(loaded)!.height).toBeCloseTo(
      box(group).height,
      4,
    );

    workspace.execute(height(600));
    expect(box(table).height).toBeCloseTo(600 - box(nav).height, 4);

    // The task Column is the Table's Column origin (its name wrapper — S2's column menu, since it
    // resizes): the wrapper stands in the middle of the Gantt's tall header above its bottom line,
    // as the DOM's `[data-gantt-list-header]` label — the span's content box (2026-12-24: in the
    // whole header it sat half a pixel low).
    const task = [...root.canvasInputs.values()].find(
      (n) => root.typeOf(n) === "Column" && n.props.isRowHeader === true,
    )!;
    expect(task.props.allowsResizing).toBe(true);
    const name = root.canvasInputs.get(task.children[0]!)!;
    expect(root.typeOf(name)).toBe("frame");
    const header = box(task.id);
    const wrapper = box(name.id);
    expect(header.height).toBeGreaterThan(wrapper.height * 2);
    expect(wrapper.y + wrapper.height / 2).toBeCloseTo(
      header.y + (header.height - CATALOG_GANTT_LIST_HEADER_LINE) / 2,
      4,
    );
  });
});
