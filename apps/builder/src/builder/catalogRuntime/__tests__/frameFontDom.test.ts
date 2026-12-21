import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { insertNodes } from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type { NodeEntry } from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { catalogPaletteDefinitionId } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * A frame's written font size · line height is the font its words inherit (`text-font.md` §1 층 3) and the
 * size its own `em` lengths read. The Canvas takes it as declared (`compositionRoot.ts` `declaredFont`); the
 * DOM must write it on the frame element, as an inherited Text writes no size of its own (`2a922dd9b3` —
 * the parent's value, so a touch device's token can grow it). The frame wrote none: its Text was 24 on
 * the Canvas and 16 in the Preview.
 */
const set = <T>(value: T) => ({ kind: "set" as const, value });
const BODY = "project:node:home-body" as NodeEntry["id"];

async function framedText(visual: Record<string, unknown>) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:frame-font" as const,
        name: "Frame font",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `frame-font-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  const library = workspace.runtime.graph.library;
  const frame = "project:node:frame" as NodeEntry["id"];
  const text = "project:node:words" as NodeEntry["id"];
  const entry = (
    id: NodeEntry["id"],
    type: string,
    children: NodeEntry["id"][],
    props: Record<string, unknown>,
    values: Record<string, unknown>,
  ) =>
    ({
      kind: "node",
      id,
      definitionId: catalogPaletteDefinitionId(library, type),
      children,
      props: Object.fromEntries(
        Object.entries(props).map(([key, value]) => [key, set(value)]),
      ),
      visual: Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, set(value)]),
      ),
      sizing: {},
      layout: {},
      descendantOverrides: [],
    }) as unknown as NodeEntry;
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        entry(frame, "frame", [text], {}, visual),
        entry(text, "Text", [], { children: "Words" }, {}),
      ],
      rootIds: [frame],
      newId: workspace.newId,
    }),
  );
  const recordOf = (id: string) =>
    [...workspace.root.domInputs.values()].find(
      (record) => record.sourceId === id,
    )!;
  const markup = renderToStaticMarkup(
    renderCatalogDom(workspace.root, recordOf(frame).id),
  );
  const styleOf = (catalogId: string) =>
    new RegExp(`data-catalog-id="[^"]*${catalogId}"[^>]*style="([^"]*)"`).exec(
      markup,
    )?.[1] ?? "";
  const canvasText = [...workspace.root.canvasInputs.values()].find(
    (record) => record.sourceId === text,
  )!;
  return {
    frameStyle: styleOf("project:node:frame::project:node:frame"),
    textStyle: styleOf("project:node:words::project:node:words"),
    canvasTextSize: Number(
      canvasText.derivedProps?.fontSize ?? canvasText.visual.fontSize,
    ),
  };
}

describe("a frame's written font reaches its DOM element", () => {
  it("font size: the frame element carries it, its Text inherits it (the Canvas's 24)", async () => {
    const { frameStyle, textStyle, canvasTextSize } = await framedText({
      fontSize: 24,
    });
    expect(canvasTextSize).toBe(24);
    expect(frameStyle).toContain("font-size:24px");
    // (The Text writes none — it is the frame's by inheritance.)
    expect(textStyle).not.toContain("font-size");
  });

  it("line height and weight go on the frame too", async () => {
    const { frameStyle } = await framedText({
      fontSize: 20,
      lineHeight: 2,
      fontWeight: 700,
    });
    expect(frameStyle).toContain("font-size:20px");
    expect(frameStyle).toContain("line-height:2");
    expect(frameStyle).toContain("font-weight:700");
  });

  it("a frame without a font writes none", async () => {
    const { frameStyle } = await framedText({});
    expect(frameStyle).not.toContain("font-size");
    expect(frameStyle).not.toContain("line-height");
  });
});
