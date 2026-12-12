import { afterEach, expect, it, vi } from "vitest";
import type { CanvasSceneNode } from "../scene/canvasSceneNodeTypes";
import type { ComputedLayout } from "../layout/engines/LayoutEngine";
import type { SkiaNodeData } from "./nodeRenderers";
import { clearSkiaRegistry, registerSkiaNode } from "./useSkiaNode";
import { buildRenderCommandStream } from "./renderCommands";
import { translateSubtree } from "./subtreeTranslate";
vi.mock("../wasm-bindings/spatialIndex", async (original) => ({
  ...(await original<typeof import("../wasm-bindings/spatialIndex")>()),
  batchUpdate: vi.fn(),
  updateElement: vi.fn(),
  removeElement: vi.fn(),
}));
afterEach(() => {
  clearSkiaRegistry();
  vi.restoreAllMocks();
});
function build() {
  const ids = ["body", "root", "parent", "leaf"];
  const children = new Map(
    ids.slice(0, -1).map((id, i) => [
      id,
      [
        {
          id: ids[i + 1],
          type: "Box",
          props: {},
        } as unknown as CanvasSceneNode,
      ],
    ]),
  );
  const layout = new Map(
    ids.map((id, i) => [
      id,
      {
        x: i === 0 ? 0 : 0.1,
        y: i === 0 ? 0 : -0.2,
        width: i === 3 ? 150 : 100,
        height: i === 3 ? 150 : 100,
      } as ComputedLayout,
    ]),
  );
  for (const id of ids)
    registerSkiaNode(id, {
      elementId: id,
      type: "container",
      visible: true,
      x: 0,
      y: 0,
      width: 100,
      height: 100,
      clipChildren: id === "parent",
      clipBorderInset: id === "parent" ? 0.1 : 0,
    } as SkiaNodeData);
  return buildRenderCommandStream(["body"], children, layout, {
    body: { x: 0, y: 0 },
  });
}
it("uses the parent's already-computed world bounds when its page has no offset", () => {
  const stream = build();
  const reads = vi.spyOn(stream.boundsMap, "get");
  expect(
    translateSubtree({
      stream,
      rootId: "root",
      x: 10.3,
      y: -20.7,
      context: stream.subtreeBuildContextByElement.get("root")!,
    }).applied,
  ).toBe(true);
  expect(reads.mock.calls.filter(([id]) => id === "parent")).toHaveLength(1);
  reads.mockRestore();
  const parent = stream.boundsMap.get("parent")!;
  expect(stream.clipContextByElement.get("leaf")?.x).toBe(parent.x + 0.1);
  expect(stream.hitBoundsMap.get("leaf")?.width).toBeCloseTo(99.8);
});
it("keeps canonical PageLocalMap set/get normalization on offset pages", () => {
  const stream = build();
  stream.pages.movePage("body", 1000.1, -1000.2);
  const stored = stream.boundsMap.get("parent")!;
  stream.boundsMap.set("parent", { ...stored, x: 0.3 });
  expect(stream.boundsMap.get("parent")!.x).not.toBe(0.3);
  const reads = vi.spyOn(stream.boundsMap, "get");
  expect(
    translateSubtree({
      stream,
      rootId: "root",
      x: -1000.05,
      y: 1000.27,
      context: stream.subtreeBuildContextByElement.get("root")!,
    }).applied,
  ).toBe(true);
  expect(reads.mock.calls.filter(([id]) => id === "parent")).toHaveLength(2);
  reads.mockRestore();
  const parent = stream.boundsMap.get("parent")!;
  const canonicalX = parent.x + 0.1 - 1000.1 + 1000.1;
  expect(stream.clipContextByElement.get("leaf")?.x).toBe(canonicalX);
});
