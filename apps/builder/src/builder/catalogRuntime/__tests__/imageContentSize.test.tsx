// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  insertNodes,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import type {
  EntryId,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import { renderCatalogDom } from "../domBinding";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * An Image's content size is its picture's (2026-12-24) — as the browser sizes the `<img>` in its
 * box (`width: 100%` · `height: 100%`, the box clips). Chrome, a 300 × 200 picture:
 *
 *   width Fit content, height 200        → 300 × 200   (the ratio × the content height)
 *   width Fit content, height 100        → 150 × 100
 *   width Fit content, padding 10        → 290 × 200   (180 × 1.5 + 20)
 *   width · height Fit content           → 300 × 200   (its own size)
 *   width 400, height Fit content        → 400 × 266.7 (the width ÷ the ratio)
 *   a Fit content frame around it        → 300 × 200   (the Image's 100% is of the frame it sizes)
 *   no picture (no src · loading · failed) → no width
 *
 * The Canvas gave such an Image no content size: 0 wide, or 0 high.
 */
const BODY = "project:node:home-body" as NodeId;
const IMAGE = "project:node:image" as NodeId;
const FRAME = "project:node:frame" as NodeId;
const set = <T,>(value: T) => ({ kind: "set" as const, value });

const cleanups: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0).reverse()) cleanup();
});

type Fields = Partial<
  Pick<NodeEntry, "props" | "visual" | "sizing" | "layout">
>;
const entry = (
  id: NodeId,
  type: string,
  fields: Fields = {},
  children: NodeId[] = [],
): NodeEntry =>
  ({
    kind: "node",
    id,
    definitionId: `lib:definition:type-${type}`,
    children,
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    ...fields,
  }) as NodeEntry;

async function open(
  entries: NodeEntry[],
  rootId: NodeId,
  sizes: Map<string, { width: number; height: number }>,
  body?: NodeEntry["layout"],
) {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:image-size" as EntryId<"project">,
        name: "Image size",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `image-size-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1000, height: 800 },
      autosaveSchedule: () => {},
      root: { imageSize: (src) => sizes.get(src) },
    },
  );
  cleanups.push(() => workspace.dispose());
  if (body)
    workspace.execute(
      setFields({ targets: [{ kind: "node", id: BODY }], layout: body }),
    );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries,
      rootIds: [rootId],
      newId: workspace.newId,
    }),
  );
  const boxOf = (source: NodeId) => {
    const record = [...workspace.root.canvasInputs.values()].find(
      (item) => item.sourceId === source,
    )!;
    const box = workspace.root.getGeometry([record.id]).get(record.id)!;
    return [box.width, box.height].map((value) => Math.round(value * 10) / 10);
  };
  return { workspace, boxOf };
}

const PHOTO = "https://example.test/photo.png";
const loaded = () => new Map([[PHOTO, { width: 300, height: 200 }]]);
const photo = { src: set(PHOTO) };

describe("an Image's content size is its picture's", () => {
  it("a Fit content width is the picture's ratio × the box's content height", async () => {
    const fit = { width: set("fit-content") };
    const tall = await open(
      [entry(IMAGE, "Image", { props: photo, visual: fit })],
      IMAGE,
      loaded(),
    );
    expect(tall.boxOf(IMAGE)).toEqual([300, 200]);
    const short = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: fit,
          sizing: { height: set(100) },
        }),
      ],
      IMAGE,
      loaded(),
    );
    expect(short.boxOf(IMAGE)).toEqual([150, 100]);
    const padded = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: {
            ...fit,
            paddingTop: set(10),
            paddingRight: set(10),
            paddingBottom: set(10),
            paddingLeft: set(10),
          },
        }),
      ],
      IMAGE,
      loaded(),
    );
    expect(padded.boxOf(IMAGE)).toEqual([290, 200]);
  });

  it("a Fit content height follows the width; both Fit content is the picture's own size", async () => {
    const wide = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: { height: set("fit-content") },
          sizing: { width: set(400) },
        }),
      ],
      IMAGE,
      loaded(),
    );
    expect(wide.boxOf(IMAGE)).toEqual([400, 266.7]);
    // (the default width — the page.s 1920 ÷ 1.5)
    const full = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: { height: set("fit-content") },
        }),
      ],
      IMAGE,
      loaded(),
    );
    expect(full.boxOf(IMAGE)).toEqual([1920, 1280]);
    const own = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: { width: set("fit-content"), height: set("fit-content") },
        }),
      ],
      IMAGE,
      loaded(),
    );
    expect(own.boxOf(IMAGE)).toEqual([300, 200]);
  });

  it("a Fit content frame around a default Image is the picture's width — in a block and in a row", async () => {
    const entries = () => [
      entry(FRAME, "frame", { visual: { width: set("fit-content") } }, [IMAGE]),
      entry(IMAGE, "Image", { props: photo }),
    ];
    const block = await open(entries(), FRAME, loaded());
    expect(block.boxOf(FRAME)[0]).toBe(300);
    expect(block.boxOf(IMAGE)).toEqual([300, 200]);
    const row = await open(entries(), FRAME, loaded(), {
      display: set("flex"),
      flexDirection: set("row"),
    });
    expect(row.boxOf(FRAME)[0]).toBe(300);
    expect(row.boxOf(IMAGE)).toEqual([300, 200]);
  });

  it("without a picture there is no content size; when it loads the Image lays out again", async () => {
    const sizes = new Map<string, { width: number; height: number }>();
    const { workspace, boxOf } = await open(
      [
        entry(IMAGE, "Image", {
          props: photo,
          visual: { width: set("fit-content") },
        }),
      ],
      IMAGE,
      sizes,
    );
    expect(boxOf(IMAGE)).toEqual([0, 200]);
    // The picture finished loading: the consumer tells the root.
    sizes.set(PHOTO, { width: 300, height: 200 });
    workspace.root.refreshImageSizes();
    await Promise.resolve();
    expect(boxOf(IMAGE)).toEqual([300, 200]);
    // (no source at all)
    const empty = await open(
      [entry(IMAGE, "Image", { visual: { width: set("fit-content") } })],
      IMAGE,
      loaded(),
    );
    expect(empty.boxOf(IMAGE)).toEqual([0, 200]);
  });

  it("a clipping box shrinks in a row or column that overflows, as the DOM's does", async () => {
    // Two 200-high Images in a 300-high column: 150 each (a clipping box's automatic minimum is 0).
    const column = await open(
      [
        entry(
          FRAME,
          "frame",
          {
            layout: { display: set("flex"), flexDirection: set("column") },
            sizing: { height: set(300), width: set(400) },
          },
          [IMAGE, "project:node:image-2" as NodeId],
        ),
        entry(IMAGE, "Image", { props: photo }),
        entry("project:node:image-2" as NodeId, "Image", { props: photo }),
      ],
      FRAME,
      loaded(),
    );
    expect(column.boxOf(IMAGE)).toEqual([400, 150]);
  });

  it("the DOM: the box clips by its rule value, and the `img` has no size of its own until it loads", async () => {
    const { workspace } = await open(
      [entry(IMAGE, "Image", { props: photo })],
      IMAGE,
      new Map(),
    );
    const record = [...workspace.root.domInputs.values()].find(
      (item) => item.sourceId === IMAGE,
    )!;
    const { container, unmount } = render(
      renderCatalogDom(workspace.root, record.id),
    );
    cleanups.push(unmount);
    const box = container.querySelector<HTMLElement>(".react-aria-Image")!;
    expect(box.style.overflow).toBe("hidden");
    const img = box.querySelector("img")!;
    // loading: jsdom never loads it
    expect(img.style.contain).toBe("size");
  });
});
