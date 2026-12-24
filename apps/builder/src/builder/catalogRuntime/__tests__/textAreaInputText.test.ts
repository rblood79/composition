import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { catalogCanvasNodeData } from "../canvasBinding";
import { catalogPaletteInsertCommand } from "../paletteInsert";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";

/**
 * A field's typed text as the DOM element draws it (2026-12-24 live — the Canvas ran a TextArea's
 * long value under its box and a long word out of its side; a TokenField's long word kept the box
 * one line tall where the DOM's wrapped to four, at the shape builder's 500 weight):
 *
 * - a `<textarea>` cuts what runs past its rows (the Input rule's `&:is(textarea)` block — the
 *   DOM scrolls it) and breaks a word wider than its box (the TextArea part rule's
 *   `overflow-wrap`);
 * - a TokenInput breaks anywhere (its rule's `overflow-wrap`) at the page's 400.
 */
const BODY = "project:node:home-body" as NodeId;

async function field(type: string, input: string, value: string | number) {
  const library = await buildCodeCatalogLibrary();
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:entry-text" as EntryId<"project">,
        name: "entry text",
      }),
      library,
    ),
    new CatalogStorage(indexedDB, `entry-text-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1200, height: 900 },
      autosaveSchedule: () => {},
    },
  );
  workspace.execute(
    catalogPaletteInsertCommand(
      {
        graph: workspace.runtime.graph,
        records: workspace.root.domInputs,
        selection: () => [],
        itemOfRecord: (id) => workspace.itemOfRecord(id),
        pageContent: () => ({ kind: "node", id: BODY }),
        newId: workspace.newId,
      },
      type,
      { value },
    )!,
  );
  const root = workspace.root;
  const record = [...root.canvasInputs.values()].find(
    (entry) => root.typeOf(entry) === input,
  )!;
  const find = (data: SkiaNodeData): SkiaNodeData["text"] | undefined =>
    data.text ?? (data.children ?? []).map(find).find(Boolean);
  return {
    record,
    text: find(catalogCanvasNodeData(root, record.id))!,
  };
}

describe("a field's typed text wraps and is cut as its DOM element's", () => {
  it("a TextArea's Input: cut at its box, a long word broken — a TextField's is neither", async () => {
    const area = await field("TextArea", "Input", "a\nb\nc\nd\ne\nf\ng\nh");
    expect(area.record.visual.overflowWrap).toBe("break-word");
    expect(area.text.overflowWrap).toBe("break-word");
    expect(area.text.clipText).toBe(true);
    // (cut, not marked: no ellipsis)
    expect(area.text.textOverflow).not.toBe("ellipsis");
    expect(area.text.whiteSpace).toBe("pre-wrap");

    const line = await field("TextField", "Input", "Hello");
    expect(line.record.visual.overflowWrap).toBeUndefined();
    expect(line.text.overflowWrap).toBeUndefined();
    // (its one line ends in an ellipsis — the `<input>` block)
    expect(line.text.textOverflow).toBe("ellipsis");
  }, 60_000);

  it("the Input sheet states the `<textarea>`: no resize grip, its overflow scrolled", () => {
    const sheet = readFileSync(
      resolve(
        process.cwd(),
        "../../packages/shared/src/components/styles/generated/Input.css",
      ),
      "utf8",
    );
    const block = /:is\(textarea\) \{([\s\S]*?)\}/.exec(sheet)?.[1] ?? "";
    expect(block).toMatch(/resize:\s*none/);
    expect(block).toMatch(/overflow:\s*auto/);
  });

  it("a TokenInput: its rule's `anywhere` on the record and the paragraph, at 400", async () => {
    const token = await field("TokenField", "TokenInput", "Hello");
    expect(token.record.visual.overflowWrap).toBe("anywhere");
    expect(token.text.overflowWrap).toBe("anywhere");
    expect(token.text.fontWeight).toBe(400);
  }, 60_000);
});

describe("a value label is the weight its DOM element draws", () => {
  // (독립 확인 2026-12-24: a FileUpload row's 「2.4 MB · 60%」 — a ProgressBar's value — drew 1.2
  //  times the Preview's ink: the rule stated no weight, the sheet none either (the page's 400),
  //  and the Canvas took the shape builder's fallback.)
  it.each([
    ["ProgressBar", "ProgressBarValue"],
    ["Meter", "MeterValue"],
    ["Slider", "SliderOutput"],
  ])(
    "a %s's %s: the weight of its sheet",
    async (type, part) => {
      const value = await field(type, part, 60);
      const sheet = readFileSync(
        resolve(
          process.cwd(),
          `../../packages/shared/src/components/styles/generated/${part}.css`,
        ),
        "utf8",
      );
      // (no weight of its own in the sheet: the page's, CSS `normal`)
      const stated = /font-weight:\s*(\d+)/.exec(sheet)?.[1];
      expect(value.text.fontWeight).toBe(stated ? Number(stated) : 400);
    },
    60_000,
  );
});
