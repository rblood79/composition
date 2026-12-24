import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogGraph } from "../../../../../../packages/shared/src/catalog/document/graph";
import { buildCodeCatalogLibrary } from "../../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  EntryId,
  EntryKind,
  NodeEntry,
  NodeId,
} from "../../../../../../packages/shared/src/catalog/document/types";
import {
  insertNodes,
  moveNodes,
  removeTargets,
  setFields,
} from "../../../../../../packages/shared/src/catalog/commands";
import { getSkiaNode } from "../../workspace/canvas/skia/useSkiaNode";
import {
  scrollNodeOf,
  subscribePropertyNodes,
} from "../../workspace/canvas/skia/propertyNodes";
import { CatalogCanvasScene, catalogSyncDamage } from "../canvasScene";
import { CATALOG_SCROLLBAR_TIMING } from "../canvasOverflow";
import { renderDebug } from "../../workspace/canvas/skia/renderCounters";
import { newCatalogProjectDocument } from "../project";
import { CatalogStorage } from "../storage";
import { CatalogWorkspace } from "../workspace";
import { nodeLayoutEngine } from "./support/nodeLayoutEngine";

/**
 * ADR-248 Phase 4e: overflow on the catalog Canvas binding — every overflow but `visible` clips
 * (a rule-backed node too), a scroll/auto box keeps its scroll range, and an edit that changes the
 * range reaches the box through the patch path. Its scrollbar is an overlay one (2026-12-24): a
 * thumb drawn only from a scroll until the linger ends.
 */
const BODY = "project:node:home-body" as NodeId;
const id = (name: string) => `project:node:${name}` as NodeId;
const sized = (
  name: string,
  definitionId: string,
  width: number,
  height: number,
  children: NodeId[] = [],
  visual: NodeEntry["visual"] = {},
): NodeEntry => ({
  kind: "node",
  id: id(name),
  definitionId: definitionId as NodeEntry["definitionId"],
  children,
  props: {},
  visual,
  sizing: {
    width: { kind: "set", value: width },
    height: { kind: "set", value: height },
  },
  descendantOverrides: [],
});
const allocator = () => {
  let next = 0;
  return <K extends EntryKind>(kind: K) =>
    `project:${kind}:o${++next}` as EntryId<K>;
};

async function open(overflow: string, colorMode?: "light" | "dark") {
  const workspace = new CatalogWorkspace(
    new CatalogGraph(
      newCatalogProjectDocument({
        projectId: "project:project:overflow" as EntryId<"project">,
        name: "Overflow",
      }),
      await buildCodeCatalogLibrary(),
    ),
    new CatalogStorage(indexedDB, `adr248-overflow-${Math.random()}`),
    {
      engine: await nodeLayoutEngine(),
      viewport: { width: 1920, height: 1080 },
      autosaveSchedule: () => {},
      ...(colorMode
        ? {
            theme: () => ({
              key: colorMode,
              colorMode,
              install: () => {},
            }),
          }
        : {}),
    } as unknown as ConstructorParameters<typeof CatalogWorkspace>[2],
  );
  workspace.execute(
    insertNodes({
      parent: { kind: "node", id: BODY },
      entries: [
        sized("box", "lib:definition:type-frame", 200, 100, [id("tall")], {
          overflow: { kind: "set", value: overflow },
        }),
        sized("tall", "lib:definition:type-frame", 150, 300),
        sized("list", "lib:definition:type-ListBox", 200, 120),
      ],
      rootIds: [id("box"), id("list")],
      newId: allocator(),
    }),
  );
  const scene = new CatalogCanvasScene(workspace.root);
  const record = (name: string) => workspace.root.recordsOfSource(id(name))[0];
  return { workspace, scene, record };
}

/**
 * ADR-269: the scrollbar the executor draws at the box's children end — the box's property node,
 * not its node data or a command. There only while the box's scroll lingers.
 */
const scrollbarOf = (record: string) => scrollNodeOf(record)?.bar?.scrollbar;
const scrollOffsetOf = (record: string) => {
  const node = scrollNodeOf(record);
  return node && { scrollTop: node.scrollTop, scrollLeft: node.scrollLeft };
};

describe("ADR-248 Phase 4e catalog Canvas overflow binding", () => {
  it("removing overflowing content inside a fixed inner box refreshes the scroll ancestor without a scene rebind", async () => {
    const { workspace, scene, record } = await open("auto");
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: id("box") },
        entries: [sized("inner", "lib:definition:type-frame", 150, 50)],
        rootIds: [id("inner")],
        newId: allocator(),
      }),
    );
    scene.sync();
    workspace.execute(
      moveNodes({
        ids: [id("tall")],
        parent: { kind: "node", id: id("inner") },
        newId: allocator(),
      }),
    );
    scene.sync();
    expect(scene.scrollable(record("box"))).toBe(true);
    workspace.execute(
      removeTargets({ targets: [{ kind: "node", id: id("tall") }] }),
    );
    expect(scene.sync().kind).toBe("patched");
    expect(scene.scrollable(record("box"))).toBe(false);
    scene.dispose();
  });
  it("clips for clip / scroll / auto as for hidden, and not for visible", async () => {
    for (const overflow of ["hidden", "clip", "scroll", "auto", "visible"]) {
      const { record } = await open(overflow);
      expect([overflow, getSkiaNode(record("box"))?.clipChildren]).toEqual([
        overflow,
        overflow !== "visible",
      ]);
    }
  });

  it("clips the children to the box's rounded corners, and a radius edit reaches the clip", async () => {
    const { workspace, scene, record } = await open("hidden");
    const clip = () => {
      for (let at = 0; at < scene.stream.commands.length; at++) {
        const command = scene.stream.commands[at]!;
        if (command.type === 2 && command.ownerId === record("box"))
          return command.clipRRect && [...command.clipRRect];
      }
      throw new Error("NO_CHILDREN_BEGIN");
    };
    const radius = (value: number) => {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: id("box") }],
          visual: { radius: { kind: "set", value } },
        }),
      );
      scene.sync();
    };
    expect(clip()).toBeUndefined();
    radius(12);
    expect(clip()).toEqual([0, 0, 200, 100, ...Array(8).fill(12)]);
    radius(20);
    expect(clip()).toEqual([0, 0, 200, 100, ...Array(8).fill(20)]);
    radius(0);
    expect(clip()).toBeUndefined();
    scene.dispose();
  });

  it("clips to the padding box the layout gave — a transparent or per-side border, a rule without a background", async () => {
    const { workspace, scene } = await open("hidden");
    const at = (name: string) =>
      getSkiaNode(workspace.root.recordsOfSource(id(name))[0]!)!;
    const set = <T>(value: T) => ({ kind: "set" as const, value });
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          // (primary: its border is transparent — no stroke, 1 px of layout.)
          sized("card", "lib:definition:type-Card", 240, 200, [id("inCard")]),
          sized("inCard", "lib:definition:type-CardPreview", 238, 100),
          sized(
            "sides",
            "lib:definition:type-frame",
            200,
            100,
            [id("inSides")],
            {
              overflow: set("hidden"),
              borderColor: set("#000000"),
              borderWidth: set(4),
              borderTopWidth: set(20),
            },
          ),
          sized("inSides", "lib:definition:type-frame", 150, 50),
          sized(
            "track",
            "lib:definition:type-ResizablePanelGroup",
            200,
            100,
            [],
            {
              radius: set(20),
            },
          ),
        ],
        rootIds: [id("card"), id("sides"), id("track")],
        newId: allocator(),
      }),
    );
    scene.sync();
    expect(at("card")).toMatchObject({
      clipChildren: true,
      clipBorderInset: 1,
    });
    expect(at("sides").clipBorderInset).toEqual([20, 4, 4, 4]);
    expect(at("track")).toMatchObject({
      clipChildren: true,
      box: { borderRadius: 20 },
    });
    scene.dispose();
  });

  it("a ListBox is not a scroll box of its own (user 2026-11-13 — its rule has no overflow; the author sets one)", async () => {
    const { workspace, record } = await open("visible");
    const overflow = workspace.root.canvasInputs.get(record("list"))?.visual
      .overflow;
    expect(overflow).toBeUndefined();
    expect(getSkiaNode(record("list"))?.clipChildren).toBeFalsy();
  });

  it("gives a scroll/auto box the scroll range of its overflowing content (no bar at rest), and follows a range edit", async () => {
    const { workspace, scene, record } = await open("auto");
    // 300 px of content in a 100 px box: it scrolls, and draws no bar while it rests.
    expect(scene.scrollable(record("box"))).toBe(true);
    expect(scrollNodeOf(record("box"))).toEqual({
      scrollTop: 0,
      scrollLeft: 0,
    });
    // The child shrinks inside the box: nowhere to scroll (the box itself did not change).
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        sizing: { height: { kind: "set", value: 50 } },
      }),
    );
    scene.sync();
    expect(scene.scrollable(record("box"))).toBe(false);
    scene.dispose();
    // hidden clips but does not scroll.
    const hidden = await open("hidden");
    expect(hidden.scene.scrollable(hidden.record("box"))).toBe(false);
    expect(scrollNodeOf(hidden.record("box"))).toBeUndefined();
    hidden.scene.dispose();
  });

  it("scrolls a scroll/auto box by the wheel: children and scrollbar move, clamped, kept across a rebind", async () => {
    const { workspace, scene, record } = await open("auto");
    const box = record("box");
    const tallTop = () => scene.stream.boundsMap.get(record("tall"))!.y;
    const before = tallTop();
    expect(scene.scrollable(box)).toBe(true);
    expect(scene.scrollable(record("tall"))).toBe(false);
    // Range = 300 − 100 = 200; a wheel past the end stops at it.
    expect(scene.scrollBy(box, 0, 150)).toBe(true);
    scene.sync();
    expect(scrollOffsetOf(box)).toEqual({
      scrollTop: 150,
      scrollLeft: 0,
    });
    expect(tallTop()).toBe(before - 150);
    // (the browser's thumb at 150 of 200: 33 of the 100 px track, 50 down, painted 2 px inside)
    expect(scrollbarOf(box)?.vertical).toEqual({
      x: 191,
      y: 52,
      width: 7,
      height: 29,
    });
    expect(scene.scrollBy(box, 0, 500)).toBe(true);
    scene.sync();
    expect(scrollOffsetOf(box)?.scrollTop).toBe(200);
    expect(scene.scrollBy(box, 0, 10)).toBe(false);
    // A rebind keeps the position.
    scene.refresh();
    expect(scrollOffsetOf(box)?.scrollTop).toBe(200);
    expect(tallTop()).toBe(before - 200);
    // The content shrinks: the position is clamped into the new range (300 → 150: range 50).
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        sizing: { height: { kind: "set", value: 150 } },
      }),
    );
    scene.sync();
    expect(scrollOffsetOf(box)?.scrollTop).toBe(50);
    expect(tallTop()).toBe(before - 50);
    scene.dispose();
    // hidden clips but does not scroll.
    const hidden = await open("hidden");
    expect(hidden.scene.scrollable(hidden.record("box"))).toBe(false);
    hidden.scene.dispose();
  });
});

// 2026-12-24: the Preview's scrollbar is the browser's overlay one — nothing at rest, a thumb while
// the box scrolls. The Canvas shows the box's thumb from a scroll: whole for the hold after its last
// one, then fading out (`CATALOG_SCROLLBAR_TIMING` — nothing draws while it holds); a fade step and
// the linger's end go through the path a scroll takes (`propertyChanged` — nothing recorded, the
// box's area drawn again).
const { hold: HOLD, fade: FADE } = CATALOG_SCROLLBAR_TIMING;
describe("넘친 상자의 스크롤바 — 스크롤 직후에만 (overlay)", () => {
  afterEach(() => {
    vi.useRealTimers();
    renderDebug.propertyNodesOff = false;
  });
  const barOf = (record: string) => scrollNodeOf(record)?.bar;
  /**
   * The 200 × 100 box's vertical thumb as Chrome paints it at device scale 1 (the test window's):
   * 7 thick, 2 inside the right edge, its length and place from `catalogScrollbar`'s measured rule.
   */
  const thumb = (y: number, height: number) => ({
    x: 191,
    y,
    width: 7,
    height,
  });

  it("정지 상태에는 막대가 없다 — 넘쳐서 스크롤할 수 있어도", async () => {
    const { scene, record } = await open("auto");
    expect(scene.scrollable(record("box"))).toBe(true);
    expect(barOf(record("box"))).toBeUndefined();
    scene.dispose();
  });

  it("스크롤하면 thumb 이 생기고, hold 뒤 옅어지다 지워져 그 상자만 다시 그린다", async () => {
    const { scene, record } = await open("auto");
    const box = record("box");
    vi.useFakeTimers();
    const woken = vi.fn();
    const off = subscribePropertyNodes(woken);
    try {
      expect(scene.scrollBy(box, 0, 150)).toBe(true);
      scene.sync();
      // 100 of 300 at 150 of 200: a 33 px thumb 50 px down its track, painted 2 px inside.
      expect(barOf(box)).toEqual({
        colorMode: "light",
        scrollbar: { vertical: thumb(52, 29) },
      });
      const commands = scene.stream.commands.length;
      vi.advanceTimersByTime(HOLD - 1);
      // (whole while it holds: nothing told, nothing drawn)
      expect(barOf(box)).toEqual({
        colorMode: "light",
        scrollbar: { vertical: thumb(52, 29) },
      });
      expect(woken).not.toHaveBeenCalled();
      expect(scene.sync().kind).toBe("unchanged");
      vi.advanceTimersByTime(1);
      // The fade's first step: the same thumb at a share of its alpha, and the Canvas is told.
      const fading = barOf(box);
      expect(fading?.scrollbar).toEqual({ vertical: thumb(52, 29) });
      expect(fading?.opacity?.vertical).toBeLessThan(1);
      expect(fading?.opacity?.vertical).toBeGreaterThan(0.9);
      expect(woken).toHaveBeenCalledTimes(1);
      const stepped = scene.sync();
      if (stepped.kind !== "patched") throw new Error(stepped.kind);
      expect(stepped.update.propertyChanged).toEqual([box]);
      expect(stepped.update.commandWrites).toBe(0);
      vi.advanceTimersByTime(FADE / 2);
      expect(barOf(box)?.opacity?.vertical).toBeLessThan(0.6);
      vi.advanceTimersByTime(FADE / 2);
      // The linger's end: the entry loses its bar (the position stays) and the Canvas is told.
      expect(scrollNodeOf(box)).toEqual({ scrollTop: 150, scrollLeft: 0 });
      const synced = scene.sync();
      if (synced.kind !== "patched") throw new Error(synced.kind);
      expect(synced.update.propertyChanged).toEqual([box]);
      expect(synced.update.patchRoots).toEqual([]);
      expect(synced.update.rebound).toEqual([]);
      expect(synced.update.commandWrites).toBe(0);
      expect(catalogSyncDamage(synced)).toEqual(
        scene.stream.hitBoundsMap.get(box),
      );
      expect(scene.stream.commands.length).toBe(commands);
      expect(scene.sync().kind).toBe("unchanged");
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      off();
      scene.dispose();
    }
  });

  it("다시 스크롤하면 그때부터 다시 — 상자마다 타이머 하나", async () => {
    const { scene, record } = await open("auto");
    const box = record("box");
    vi.useFakeTimers();
    scene.scrollBy(box, 0, 50);
    scene.sync();
    vi.advanceTimersByTime(HOLD - 100);
    scene.scrollBy(box, 0, 50);
    scene.sync();
    expect(vi.getTimerCount()).toBe(1);
    expect(barOf(box)?.scrollbar).toEqual({ vertical: thumb(35, 29) });
    vi.advanceTimersByTime(HOLD - 1);
    expect(barOf(box)?.opacity).toBeUndefined();
    expect(barOf(box)).toBeDefined();
    vi.advanceTimersByTime(1 + FADE);
    expect(barOf(box)).toBeUndefined();
    scene.dispose();
  });

  it("다시 묶기 · root 교체 · dispose 는 타이머를 지운다 — 지워진 장면에 닿지 않는다", async () => {
    const { workspace, scene, record } = await open("auto");
    vi.useFakeTimers();
    const woken = vi.fn();
    const off = subscribePropertyNodes(woken);
    try {
      scene.scrollBy(record("box"), 0, 50);
      scene.sync();
      expect(vi.getTimerCount()).toBe(1);
      // A rebind draws in full from a new binding: no bar, no timer of the old one.
      scene.refresh();
      expect([vi.getTimerCount(), barOf(record("box"))]).toEqual([
        0,
        undefined,
      ]);
      expect(scrollNodeOf(record("box"))?.scrollTop).toBe(50);
      scene.scrollBy(record("box"), 0, 10);
      expect(vi.getTimerCount()).toBe(1);
      workspace.setBreakpoint("mobile");
      scene.replaceRoot(workspace.root);
      expect([vi.getTimerCount(), barOf(record("box"))]).toEqual([
        0,
        undefined,
      ]);
      const box = record("box");
      scene.scrollBy(box, 0, 10);
      scene.sync();
      expect([vi.getTimerCount(), !!barOf(box)]).toEqual([1, true]);
      scene.dispose();
      expect([vi.getTimerCount(), scrollNodeOf(box)]).toEqual([0, undefined]);
      vi.advanceTimersByTime(5000);
      expect(woken).not.toHaveBeenCalled();
      expect(scrollNodeOf(box)).toBeUndefined();
    } finally {
      off();
    }
  });

  it("남은 시간 동안 다시 등록돼도 (범위를 바꾼 편집) 막대는 남고, 넘침 · 상자가 사라지면 같이 사라진다", async () => {
    const { workspace, scene, record } = await open("auto");
    const box = record("box");
    vi.useFakeTimers();
    const woken = vi.fn();
    const off = subscribePropertyNodes(woken);
    const tall = (height: number) => {
      workspace.execute(
        setFields({
          targets: [{ kind: "node", id: id("tall") }],
          sizing: { height: { kind: "set", value: height } },
        }),
      );
      return scene.sync();
    };
    try {
      scene.scrollBy(box, 0, 50);
      scene.sync();
      // 300 → 200: the owner registers again with the new range — the thumb follows it.
      tall(200);
      // (100 of 200 at 50 of 100: a 50 px thumb 25 px down)
      expect(barOf(box)?.scrollbar).toEqual({ vertical: thumb(27, 46) });
      // Nothing overflows any more: no thumb, and the linger's end has nothing to clear.
      tall(50);
      expect(barOf(box)).toBeUndefined();
      vi.advanceTimersByTime(HOLD + FADE);
      expect(woken).not.toHaveBeenCalled();
      expect(scene.sync().kind).toBe("unchanged");
      // A box removed while its thumb lingers takes its timer with it.
      tall(300);
      scene.scrollBy(box, 0, 50);
      scene.sync();
      expect(vi.getTimerCount()).toBe(1);
      workspace.execute(
        removeTargets({ targets: [{ kind: "node", id: id("box") }] }),
      );
      scene.sync();
      expect([vi.getTimerCount(), scrollNodeOf(box)]).toEqual([0, undefined]);
      vi.advanceTimersByTime(HOLD + FADE);
      expect(woken).not.toHaveBeenCalled();
    } finally {
      off();
      scene.dispose();
    }
  });

  it("색 모드는 root 의 것 — dark root 의 thumb 은 dark", async () => {
    const { scene, record } = await open("auto", "dark");
    vi.useFakeTimers();
    scene.scrollBy(record("box"), 0, 50);
    scene.sync();
    expect(barOf(record("box"))?.colorMode).toBe("dark");
    scene.dispose();
  });

  it("thumb 은 테두리 안쪽 변에 붙는다 — 브라우저는 막대를 padding box 위에 그린다", async () => {
    const { workspace, scene, record } = await open("auto");
    const set = <T>(value: T) => ({ kind: "set" as const, value });
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("box") }],
        visual: {
          borderColor: set("#000000"),
          borderWidth: set(4),
          borderRightWidth: set(6),
        },
      }),
    );
    scene.sync();
    vi.useFakeTimers();
    scene.scrollBy(record("box"), 0, 50);
    scene.sync();
    // The box is 200 × 100, borders 4 · 6 · 4 · 4: the track is its 92 px padding box (92 of 300
    // at 50 of 208 — a 28 px thumb 15 px down), the thumb 2 px inside the right border.
    expect(barOf(record("box"))?.scrollbar).toEqual({
      vertical: { x: 185, y: 21, width: 7, height: 24 },
    });
    scene.dispose();
  });

  it("thumb 은 창의 device px 로 잡는다 — 2× 창에서는 0.5 px 단위 (브라우저와 같은 반올림)", async () => {
    const { scene, record } = await open("auto");
    vi.useFakeTimers();
    vi.stubGlobal("devicePixelRatio", 2);
    try {
      scene.scrollBy(record("box"), 0, 150);
      scene.sync();
      // 200 device px of 600 at 300 of 400: a 67 px thumb 99 px down, painted 4 px inside.
      expect(barOf(record("box"))?.scrollbar).toEqual({
        vertical: thumb(51.5, 29.5),
      });
    } finally {
      vi.unstubAllGlobals();
      scene.dispose();
    }
  });

  it("두 축이 다 넘치면 구석 (16 px) 만큼 track 이 짧다", async () => {
    const { workspace, scene, record } = await open("auto");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        sizing: { width: { kind: "set", value: 500 } },
      }),
    );
    scene.sync();
    vi.useFakeTimers();
    scene.scrollBy(record("box"), 60, 40);
    scene.sync();
    // (200 × 100 of 500 × 300 at 60 · 40 — tracks 184 · 84: thumbs 74 · 28 long, 22 · 11 along)
    expect(barOf(record("box"))?.scrollbar).toEqual({
      vertical: { x: 191, y: 13, width: 7, height: 24 },
      horizontal: { x: 24, y: 91, width: 70, height: 7 },
    });
    // (a timer an axis: both go with the scene)
    expect(vi.getTimerCount()).toBe(2);
    scene.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  // (measured on Publish 2026-12-24: a vertical wheel in a box that scrolls both ways shows the
  //  vertical thumb only — each axis's bar shows from its own scroll)
  it("스크롤한 축의 thumb 만 보인다 — 축마다 자기 스크롤부터 hold · fade", async () => {
    const { workspace, scene, record } = await open("auto");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        sizing: { width: { kind: "set", value: 500 } },
      }),
    );
    scene.sync();
    const box = record("box");
    vi.useFakeTimers();
    const vertical = { x: 191, y: 13, width: 7, height: 24 };
    const horizontal = { x: 24, y: 91, width: 70, height: 7 };
    scene.scrollBy(box, 0, 40);
    scene.sync();
    // (its track still ends at the corner: the other bar is there, not shown)
    expect(barOf(box)?.scrollbar).toEqual({ vertical });
    const LATER = HOLD - 100;
    vi.advanceTimersByTime(LATER);
    scene.scrollBy(box, 60, 0);
    scene.sync();
    expect(barOf(box)?.scrollbar).toEqual({ vertical, horizontal });
    expect(vi.getTimerCount()).toBe(2);
    // The vertical thumb's hold ends first: it fades, the horizontal one stays whole.
    vi.advanceTimersByTime(HOLD - LATER);
    expect(barOf(box)?.scrollbar).toEqual({ vertical, horizontal });
    expect(barOf(box)?.opacity?.vertical).toBeLessThan(1);
    expect(barOf(box)?.opacity?.horizontal).toBe(1);
    // …and is gone at the end of its fade: that thumb goes, the horizontal one still whole.
    vi.advanceTimersByTime(FADE);
    expect(barOf(box)).toEqual({
      colorMode: "light",
      scrollbar: { horizontal },
    });
    const first = scene.sync();
    if (first.kind !== "patched") throw new Error(first.kind);
    expect(first.update.propertyChanged).toEqual([box]);
    vi.advanceTimersByTime(LATER);
    expect(scrollNodeOf(box)).toEqual({ scrollTop: 40, scrollLeft: 60 });
    const second = scene.sync();
    if (second.kind !== "patched") throw new Error(second.kind);
    expect(second.update.propertyChanged).toEqual([box]);
    expect(vi.getTimerCount()).toBe(0);
    scene.dispose();
  });

  it("옛 길 (소유자를 다시 등록하는 스크롤) 도 같은 막대 · 같은 끝", async () => {
    const { scene, record } = await open("auto");
    const box = record("box");
    vi.useFakeTimers();
    renderDebug.propertyNodesOff = true;
    scene.scrollBy(box, 0, 150);
    scene.sync();
    expect(barOf(box)?.scrollbar).toEqual({ vertical: thumb(52, 29) });
    vi.advanceTimersByTime(HOLD + FADE);
    expect(scrollNodeOf(box)).toEqual({ scrollTop: 150, scrollLeft: 0 });
    const synced = scene.sync();
    if (synced.kind !== "patched") throw new Error(synced.kind);
    expect(synced.update.propertyChanged).toEqual([box]);
    scene.dispose();
  });
});

describe("ADR-263 Phase 4 — 스크롤 범위 증분 (binding)", () => {
  it("무작위 편집 300 회 동안 scroll 상자가 들고 있는 extent 는 매번 전체 재계산과 같다", async () => {
    const { workspace, scene, record } = await open("auto");
    const binding = () =>
      (
        scene as unknown as {
          binding: {
            scrollExtentCheck(id: string): {
              kept: { right: number; bottom: number } | null;
              fresh: { right: number; bottom: number };
            };
          };
        }
      ).binding;
    let seed = 263;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    const names: string[] = ["tall"];
    let made = 0;
    let kept = 0;
    for (let step = 0; step < 300; step += 1) {
      const pick = names[Math.floor(random() * names.length)]!;
      const roll = random();
      if (roll < 0.25) {
        const name = `r${made++}`;
        const parent = random() < 0.5 ? "box" : pick;
        workspace.execute(
          insertNodes({
            parent: { kind: "node", id: id(parent) },
            entries: [
              sized(
                name,
                "lib:definition:type-frame",
                10 + Math.floor(random() * 300),
                10 + Math.floor(random() * 300),
              ),
            ],
            rootIds: [id(name)],
            newId: allocator(),
          }),
        );
        names.push(name);
      } else if (roll < 0.35 && names.length > 2) {
        const index = 1 + Math.floor(random() * (names.length - 1));
        const [gone] = names.splice(index, 1);
        workspace.execute(
          removeTargets({ targets: [{ kind: "node", id: id(gone!) }] }),
        );
        // its descendants went with it
        for (let i = names.length - 1; i >= 0; i -= 1)
          if (!workspace.root.recordsOfSource(id(names[i]!)).length)
            names.splice(i, 1);
      } else if (roll < 0.45) {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: id(pick) }],
            visual: {
              overflow: {
                kind: "set",
                value: random() < 0.5 ? "hidden" : "visible",
              },
            },
          }),
        );
      } else {
        workspace.execute(
          setFields({
            targets: [{ kind: "node", id: id(pick) }],
            sizing: {
              [random() < 0.5 ? "width" : "height"]: {
                kind: "set",
                value: 5 + Math.floor(random() * 500),
              },
            },
          }),
        );
      }
      scene.sync();
      const check = binding().scrollExtentCheck(record("box"));
      if (check.kept) {
        kept += 1;
        expect([step, check.kept]).toEqual([step, check.fresh]);
      }
    }
    expect(kept).toBeGreaterThan(150);
    scene.dispose();
  });
});

// ADR-269 Phase 1 (r1 H2): a scroll writes no command, yet the scene must report it through
// `sync()` — the Canvas invalidates content · overlay · cells only for a sync that is not
// `unchanged` (`CatalogCanvas.tsx` reads `synced.kind` and `catalogSyncDamage`).
describe("ADR-269 Phase 1 — 스크롤은 명령을 쓰지 않고 sync 로 발행한다", () => {
  const commandsOf = (scene: CatalogCanvasScene) =>
    Array.from(
      { length: scene.stream.commands.length },
      (_, i) => scene.stream.commands[i],
    );
  const plain = <T>(map: ReadonlyMap<string, T>) =>
    Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b)));
  /** The stream's maps and commands — compared with a fresh bind of the same state. */
  const snapshot = (scene: CatalogCanvasScene) => ({
    commands: commandsOf(scene),
    bounds: plain(scene.stream.boundsMap),
    hit: plain(scene.stream.hitBoundsMap),
    clip: plain(scene.stream.clipContextByElement),
  });

  it("스크롤만: sync 가 patched · propertyChanged · damage, 명령 0, 다음 sync 는 unchanged", async () => {
    const { scene, record } = await open("auto");
    const box = record("box");
    const before = commandsOf(scene);
    expect(scene.scrollBy(box, 0, 50)).toBe(true);
    const synced = scene.sync();
    expect(synced.kind).toBe("patched");
    if (synced.kind !== "patched") throw new Error("unreachable");
    expect(synced.update.propertyChanged).toEqual([box]);
    expect(synced.update.patchRoots).toEqual([]);
    expect(synced.update.commandWrites).toBe(0);
    // The owner's box (its thumb and children) draws again — a part, not in full.
    expect(catalogSyncDamage(synced)).toEqual(
      scene.stream.hitBoundsMap.get(box),
    );
    expect(commandsOf(scene)).toEqual(before);
    expect(scene.sync().kind).toBe("unchanged");
    scene.dispose();
  });

  it("한 프레임의 wheel 3 회는 update 1 회에 합산된다 · 결과는 같은 상태를 처음부터 묶은 것과 같다", async () => {
    const { scene, record } = await open("auto");
    const box = record("box");
    for (const delta of [30, 40, 25]) scene.scrollBy(box, 0, delta);
    const synced = scene.sync();
    if (synced.kind !== "patched") throw new Error(synced.kind);
    expect(synced.update.propertyChanged).toEqual([box]);
    expect(scrollOffsetOf(box)?.scrollTop).toBe(95);
    const placed = snapshot(scene);
    scene.rebuild();
    expect(placed).toEqual(snapshot(scene));
    scene.dispose();
  });

  it("같은 프레임의 문서 편집 + 스크롤: 둘 다 반영되고 이중 적용이 없다", async () => {
    const { workspace, scene, record } = await open("auto");
    const box = record("box");
    scene.scrollBy(box, 0, 60);
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        sizing: { width: { kind: "set", value: 120 } },
      }),
    );
    const synced = scene.sync();
    if (synced.kind !== "patched") throw new Error(synced.kind);
    expect(synced.update.propertyChanged).toEqual([box]);
    expect(synced.update.patchRoots.length).toBeGreaterThan(0);
    expect(scene.stream.boundsMap.get(record("tall"))?.width).toBe(120);
    const placed = snapshot(scene);
    scene.rebuild();
    expect(placed).toEqual(snapshot(scene));
    scene.dispose();
  });

  it("자식이 hit 영역 밖으로 칠하면 full 이 우선한다 (damage 없음)", async () => {
    const { workspace, scene, record } = await open("auto");
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("tall") }],
        visual: { transform: { kind: "set", value: "rotate(5deg)" } },
      }),
    );
    scene.sync();
    expect(scene.stream.damageUnsafeElementIds.has(record("tall"))).toBe(true);
    scene.scrollBy(record("box"), 0, 40);
    const synced = scene.sync();
    expect(synced.kind).toBe("patched");
    expect(catalogSyncDamage(synced)).toBeUndefined();
    scene.dispose();
  });

  it("off 스위치 (옛 길 — 소유자 서브트리 재기록) 와 같은 결과", async () => {
    const placedRun = await open("auto");
    const recordedRun = await open("auto");
    const scrollEach = (run: typeof placedRun) => {
      for (const delta of [70, -20, 90]) {
        run.scene.scrollBy(run.record("box"), 0, delta);
        run.scene.sync();
      }
      return snapshot(run.scene);
    };
    const placed = scrollEach(placedRun);
    renderDebug.propertyNodesOff = true;
    try {
      const recorded = scrollEach(recordedRun);
      // Same document, two workspaces: compare by record position, not by id.
      expect(Object.values(placed.bounds)).toEqual(
        Object.values(recorded.bounds),
      );
      expect(Object.values(placed.hit)).toEqual(Object.values(recorded.hit));
    } finally {
      renderDebug.propertyNodesOff = false;
    }
    placedRun.scene.dispose();
    recordedRun.scene.dispose();
  });

  it("스크롤 뒤 무관한 편집은 소유자를 다시 기록하지 않는다 (scrollbar 판정 키 = 범위)", async () => {
    const { workspace, scene, record } = await open("auto");
    const box = record("box");
    scene.scrollBy(box, 0, 80);
    scene.sync();
    workspace.execute(
      setFields({
        targets: [{ kind: "node", id: id("list") }],
        sizing: { width: { kind: "set", value: 210 } },
      }),
    );
    const synced = scene.sync();
    if (synced.kind !== "patched") throw new Error(synced.kind);
    expect(synced.update.rebound).not.toContain(box);
    expect(scrollOffsetOf(box)?.scrollTop).toBe(80);
    scene.dispose();
  });

  it("sticky 머리가 있는 ListBox: 머리를 담은 자식만 다시 기록하고 나머지는 옮긴다 · 결과는 처음부터 묶은 것과 같다", async () => {
    const { workspace, scene, record } = await open("visible");
    const list = id("sticky-list");
    workspace.execute(
      insertNodes({
        parent: { kind: "node", id: BODY },
        entries: [
          {
            ...sized(
              "sticky-list",
              "lib:definition:type-ListBox",
              220,
              200,
              [0, 1, 2].map((k) => id(`sticky-section-${k}`)),
              // (The list scrolls when its author sets an overflow — its rule has none, 2026-11-13.)
              { overflow: { kind: "set", value: "auto" } },
            ),
          },
          ...[0, 1, 2].map((k): NodeEntry => ({
            kind: "node",
            id: id(`sticky-section-${k}`),
            definitionId:
              "lib:definition:origin-component-listbox-section" as NodeEntry["definitionId"],
            children: [],
            props: {},
            visual: {},
            sizing: {},
            descendantOverrides: [],
          })),
        ],
        rootIds: [list],
        newId: allocator(),
      }),
    );
    scene.sync();
    const owner = record("sticky-list");
    expect(scene.scrollable(owner)).toBe(true);
    expect(scene.scrollBy(owner, 0, 60)).toBe(true);
    const synced = scene.sync();
    if (synced.kind !== "patched") throw new Error(synced.kind);
    expect(synced.update.propertyChanged).toEqual([owner]);
    // The sections hold the sticky headers (placed by this owner's position): recorded again.
    const stickyIds = [...scene.stream.boundsMap.keys()].filter(
      (record) => getSkiaNode(record)?.sticky?.owner === owner,
    );
    expect(stickyIds.length).toBeGreaterThan(0);
    expect(synced.update.patchRoots.length).toBeGreaterThan(0);
    const placed = snapshot(scene);
    scene.rebuild();
    expect(placed).toEqual(snapshot(scene));
    scene.dispose();
  });
});
