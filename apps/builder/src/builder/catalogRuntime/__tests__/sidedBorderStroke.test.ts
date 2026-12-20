/**
 * 한 변 테두리 (사용자 2026-12-20 「GridList 행 구분선 Canvas 수정」): a row of the S2 ListView GridList
 * draws a 1px line under itself — the DOM did, the Canvas did not. Its definition writes a zero
 * uniform width with the side longhands, and the authored paint carried the side list but kept the
 * zero `strokeWidth` the box binding had, which draws nothing.
 */
import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import { applyCatalogAuthoredPaint } from "../authoredPaintCanvas";
import { bindCatalogCanvas } from "../canvasBinding";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

describe("a border on one side", () => {
  it("a GridList row's bottom line is drawn on the Canvas", async () => {
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:sided" as const,
          name: "Sided border",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `sided-border-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const id = "project:node:sided-list" as NodeId;
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "GridList"),
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          } as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
    const root = workspace.root;
    const canvas = bindCatalogCanvas(root, root.pageRootRecords());
    const rows = [...root.canvasInputs.values()].filter(
      (record) => root.typeOf(record) === "GridListItem",
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const box = (getSkiaNode(row.id) as SkiaNodeData).box;
      expect(box?.strokeWidths).toEqual([0, 0, 1, 0]);
      // (The renderer draws a border only with a positive `strokeWidth`.)
      expect(box?.strokeWidth).toBe(1);
    }
    canvas.dispose();
    workspace.dispose();
  });

  it("four equal side widths over a zero uniform width draw that width", () => {
    const painted = applyCatalogAuthoredPaint(
      {
        id: "project:node:equal-sides",
        visual: {
          borderColor: "var(--border)",
          borderWidth: 0,
          borderTopWidth: 2,
          borderRightWidth: 2,
          borderBottomWidth: 2,
          borderLeftWidth: 2,
        },
      } as never,
      {
        type: "box",
        elementId: "project:node:equal-sides",
        x: 0,
        y: 0,
        width: 100,
        height: 40,
        visible: true,
        box: {
          fillColor: Float32Array.of(0, 0, 0, 0),
          borderRadius: 0,
          strokeColor: Float32Array.of(0, 0, 0, 1),
          strokeWidth: 0,
        },
      },
      { x: 0, y: 0, width: 100, height: 40 },
    );
    expect(painted.box?.strokeWidth).toBe(2);
    expect(painted.box?.strokeWidths).toBeUndefined();
  });

  it("a black line on one side of a box with no stroke of its own is drawn", () => {
    const painted = applyCatalogAuthoredPaint(
      {
        id: "project:node:black-side",
        visual: { borderColor: "#000000", borderBottomWidth: 1 },
      } as never,
      {
        type: "box",
        elementId: "project:node:black-side",
        x: 0,
        y: 0,
        width: 100,
        height: 40,
        visible: true,
        box: { fillColor: Float32Array.of(0, 0, 0, 0), borderRadius: 0 },
      },
      { x: 0, y: 0, width: 100, height: 40 },
    );
    expect(Array.from(painted.box?.strokeColor ?? [])).toEqual([0, 0, 0, 1]);
    expect(painted.box?.strokeWidth).toBe(1);
  });

  it.each([
    ["bottom only", 0, [0, 0, 2, 0]],
    ["four equal sides", 0, [2, 2, 2, 2]],
    ["a thicker bottom over a uniform width", 2, [2, 2, 5, 2]],
  ] as const)(
    "authored side widths reach the DOM: %s",
    async (_, all, sides) => {
      const library = await buildCodeCatalogLibrary();
      const workspace = new CatalogWorkspace(
        new CatalogGraph(
          newCatalogProjectDocument({
            projectId: "project:project:sided-dom" as const,
            name: "Sided border DOM",
          }),
          library,
        ),
        new CatalogStorage(indexedDB, `sided-dom-${Math.random()}`),
        {
          engine: await nodeLayoutEngine(),
          viewport: { width: 1000, height: 800 },
          autosaveSchedule: () => {},
        },
      );
      const id = "project:node:sided-frame" as NodeId;
      const set = (value: string | number) => ({ kind: "set", value });
      workspace.execute(
        insertNodes({
          parent: { kind: "node", id: "project:node:home-body" as NodeId },
          entries: [
            {
              kind: "node",
              id,
              definitionId: catalogPaletteDefinitionId(library, "frame"),
              children: [],
              props: {},
              // (What the Design panel writes for 「Sides: Bottom」.)
              visual: {
                borderStyle: set("solid"),
                borderColor: set("#000000"),
                borderWidth: set(all),
                borderTopWidth: set(sides[0]),
                borderRightWidth: set(sides[1]),
                borderBottomWidth: set(sides[2]),
                borderLeftWidth: set(sides[3]),
              },
              sizing: {},
              descendantOverrides: [],
            } as unknown as NodeEntry,
          ],
          rootIds: [id],
          newId: workspace.newId,
        }),
      );
      const root = workspace.root;
      const record = [...root.domInputs.values()].find(
        (entry) => entry.sourceId === id,
      )!;
      const host = document.createElement("div");
      host.innerHTML = renderToStaticMarkup(renderCatalogDom(root, record.id));
      const style = (host.firstElementChild as HTMLElement).style;
      expect([
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ]).toEqual(sides.map((width) => `${width}px`));
      workspace.dispose();
    },
  );

  // React writes only the keys that changed: a removed side under a `border-width` shorthand that
  // did not change was left at the browser's `medium` (3px) — Preview after Undo, live 2026-12-20.
  it("the DOM follows side widths going back to one width on a live element", async () => {
    (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
    const library = await buildCodeCatalogLibrary();
    const workspace = new CatalogWorkspace(
      new CatalogGraph(
        newCatalogProjectDocument({
          projectId: "project:project:sided-live" as const,
          name: "Sided border live",
        }),
        library,
      ),
      new CatalogStorage(indexedDB, `sided-live-${Math.random()}`),
      {
        engine: await nodeLayoutEngine(),
        viewport: { width: 1000, height: 800 },
        autosaveSchedule: () => {},
      },
    );
    const id = "project:node:sided-live" as NodeId;
    const set = (value: string | number) => ({ kind: "set" as const, value });
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: "project:node:home-body" as NodeId },
        entries: [
          {
            kind: "node",
            id,
            definitionId: catalogPaletteDefinitionId(library, "frame"),
            children: [],
            props: {},
            visual: {
              borderColor: set("#000000"),
              borderWidth: set(1),
            },
            sizing: {},
            descendantOverrides: [],
          } as unknown as NodeEntry,
        ],
        rootIds: [id],
        newId: workspace.newId,
      }),
    );
    const host = document.createElement("div");
    const view = createRoot(host);
    const draw = () => {
      const record = [...workspace.root.domInputs.values()].find(
        (entry) => entry.sourceId === id,
      )!;
      act(() => view.render(renderCatalogDom(workspace.root, record.id)));
      const style = (host.firstElementChild as HTMLElement).style;
      return [
        style.borderTopWidth,
        style.borderRightWidth,
        style.borderBottomWidth,
        style.borderLeftWidth,
      ].join(" ");
    };
    expect(draw()).toBe("1px 1px 1px 1px");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id }],
        visual: {
          borderTopWidth: set(1),
          borderRightWidth: set(1),
          borderBottomWidth: set(1),
          borderLeftWidth: set(0),
        },
        label: "Edit style",
      }),
    );
    expect(draw()).toBe("1px 1px 1px 0px");
    workspace.undo();
    expect(draw()).toBe("1px 1px 1px 1px");
    act(() => view.unmount());
    workspace.dispose();
  });
});
