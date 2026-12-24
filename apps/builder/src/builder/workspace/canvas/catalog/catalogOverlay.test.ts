import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { Canvas, CanvasKit } from "canvaskit-wasm";
import type { CatalogSelectionItem } from "../../../catalogRuntime/session";
import { COMPONENT_PAGE_VIEWS } from "../../../catalogRuntime/originViewNode";
import {
  catalogAiEffectBounds,
  catalogMeasureGuides,
  catalogOverlayNode,
  catalogSelectionBox,
  type CatalogOverlayInputs,
} from "./catalogOverlay";
import { renderHoverHighlight } from "../skia/hoverRenderer";
import {
  renderSelectionBox,
  renderTransformHandles,
} from "../skia/selectionRenderer";
import { renderSlotHatchPattern } from "../skia/slotMarkerRenderer";

vi.mock("../skia/hoverRenderer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../skia/hoverRenderer")>()),
  renderHoverHighlight: vi.fn(),
}));
vi.mock("../skia/selectionRenderer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../skia/selectionRenderer")>()),
  renderSelectionBox: vi.fn(),
  renderTransformHandles: vi.fn(),
  renderDimensionLabels: vi.fn(),
}));

vi.mock("../skia/slotMarkerRenderer", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../skia/slotMarkerRenderer")>()),
  renderSlotHatchPattern: vi.fn(),
}));

/** ADR-248 Phase 4e: the multi-selection box and Alt-measure of the Canvas overlay. */
const item = (identity: string) =>
  ({ identity }) as unknown as CatalogSelectionItem;
const bounds = new Map([
  ["a", { x: 0, y: 0, width: 10, height: 10 }],
  ["b", { x: 30, y: 20, width: 10, height: 10 }],
  ["c", { x: 60, y: 0, width: 10, height: 10 }],
]);

describe("catalogSelectionBox", () => {
  it("spans every selected box; nothing drawn selects no box", () => {
    expect(
      catalogSelectionBox({ selection: [item("a"), item("b")] }, bounds),
    ).toEqual({ x: 0, y: 0, width: 40, height: 30 });
    expect(catalogSelectionBox({ selection: [item("a")] }, bounds)).toEqual(
      bounds.get("a"),
    );
    expect(catalogSelectionBox({ selection: [item("x")] }, bounds)).toBeNull();
  });
});

describe("catalogMeasureGuides", () => {
  const hover = { identity: "c" } as never;
  it("measures from the selection's box to the hovered record while Alt is held", () => {
    const guides = catalogMeasureGuides(
      { selection: [item("a"), item("b")], hover },
      bounds,
      true,
    );
    expect(guides).toEqual([
      expect.objectContaining({ axis: "x", start: 40, end: 60, value: 20 }),
    ]);
  });
  it("shows nothing without Alt, a selection, or with the hovered record selected", () => {
    const state = { selection: [item("a")], hover };
    expect(catalogMeasureGuides(state, bounds, false)).toEqual([]);
    expect(
      catalogMeasureGuides({ selection: [], hover }, bounds, true),
    ).toEqual([]);
    expect(
      catalogMeasureGuides(
        { selection: [item("a"), item("c")], hover },
        bounds,
        true,
      ),
    ).toEqual([]);
  });
});

describe("catalog AI effect targets", () => {
  it("gives each drawn target its scene box and corner radius, and leaves out the undrawn", () => {
    const targets = catalogAiEffectBounds(["a", "b", "gone"], bounds, (id) =>
      id === "b" ? 6 : 0,
    );
    expect([...targets.values()]).toEqual([
      { elementId: "a", x: 0, y: 0, width: 10, height: 10, borderRadius: 0 },
      { elementId: "b", x: 30, y: 20, width: 10, height: 10, borderRadius: 6 },
    ]);
  });
});

describe("Builder 전용 Page 기본 테두리", () => {
  beforeEach(() => vi.clearAllMocks());

  const color = Float32Array.of(0.4, 0.5, 0.6, 1);
  const viewport = new DOMRect(0, 0, 800, 600);
  const inputs = (): CatalogOverlayInputs => ({
    session: () => ({
      pageId: undefined,
      selection: [],
      hover: undefined,
      editingContext: undefined,
      textEditing: undefined,
      breakpoint: "desktop",
    }),
    bounds: () => bounds,
    pageBorders: () => ({ roots: ["a", "b", "missing"], color }),
    recordsOf: () => [],
    zoom: () => 2,
    fontMgr: () => undefined,
  });
  const surface = () => {
    const paint = {
      setAntiAlias: vi.fn(),
      setStyle: vi.fn(),
      setColor: vi.fn(),
      setStrokeWidth: vi.fn(),
      delete: vi.fn(),
    };
    const Paint = vi.fn(function () {
      return paint;
    });
    const ck = {
      Paint,
      PaintStyle: { Stroke: 1 },
      ClipOp: { Difference: 0 },
      XYWHRect: (...rect: number[]) => rect,
    } as unknown as CanvasKit;
    const canvas = {
      drawRect: vi.fn(),
      save: vi.fn(),
      clipRect: vi.fn(),
      restore: vi.fn(),
    } as unknown as Canvas;
    return { ck, canvas, paint, Paint };
  };

  it("큰 페이지 좌표의 native 테두리가 수평 pan에서 달라지면 empty 판정을 거부한다", async () => {
    const require = createRequire(import.meta.url);
    const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
    const ck: CanvasKit = await require(join(bin, "canvaskit.js"))({
      locateFile: (file: string) => join(bin, file),
    });
    const edge = 2 ** 26;
    const page = { x: edge, y: -500, width: 1000, height: 1000 };
    const overlay = catalogOverlayNode(ck, {
      ...inputs(),
      zoom: () => 1,
      bounds: () => new Map([["page", page]]),
      pageBorders: () => ({ roots: ["page"], color }),
    });
    const surface = ck.MakeSurface(32, 32)!;
    const canvas = surface.getCanvas();
    const viewport = (x: number) =>
      ({ x: edge + x, y: 0, width: 32, height: 32 }) as DOMRect;
    const paintAt = (x: number) => {
      const area = viewport(x);
      canvas.clear(ck.TRANSPARENT);
      canvas.save();
      canvas.translate(-area.x, -area.y);
      overlay.renderSkia(canvas, area);
      canvas.restore();
      surface.flush();
      return canvas.readPixels(0, 0, {
        width: 32,
        height: 32,
        colorType: ck.ColorType.RGBA_8888,
        alphaType: ck.AlphaType.Unpremul,
        colorSpace: ck.ColorSpace.SRGB,
      }) as Uint8Array;
    };
    try {
      const before = paintAt(3);
      const after = paintAt(9);
      expect(before.filter((v, i) => i % 4 === 3 && v > 0)).toHaveLength(32);
      expect(after.some((v, i) => i % 4 === 3 && v > 0)).toBe(false);
      expect(overlay.isPaintEmpty!(viewport(3))).toBe(false);
    } finally {
      overlay.dispose();
      surface.delete();
    }
  });

  it("높이 없는 빈 slot 의 띠는 자르는 조상 안까지만 — 1px 이하로 남으면 그리지 않는다", () => {
    const input = inputs();
    input.pageBorders = undefined;
    const line = (y: number) => ({ x: 0, y, width: 100, height: 0 });
    input.slots = () => [
      // (a Table's footer on its bottom border · one with room · one the box ends 10 px under)
      { box: line(139), empty: true, role: "instance", room: 1 },
      { box: line(279), empty: true, role: "instance" },
      { box: line(300), empty: true, role: "instance", room: 10 },
    ];
    const { ck, canvas } = surface();
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    // zoom 2: the band is 24 scene px.
    expect(
      vi.mocked(renderSlotHatchPattern).mock.calls.map((call) => call[2]),
    ).toEqual([
      { ...line(279), height: 24 },
      { ...line(300), height: 10 },
    ]);
    node.dispose();
  });

  it("페이지 안쪽·바깥은 빈 오버레이이고 stroke, fold와 수동 가이드는 다시 그린다", () => {
    const input = inputs();
    input.pageBorders = () => ({ roots: ["a"], color, fold: 6 });
    const node = catalogOverlayNode(surface().ck, input);
    const empty = (x: number, y: number) =>
      node.isPaintEmpty!({ x, y, width: 1, height: 1 });
    expect(empty(3, 2)).toBe(true);
    expect(empty(20, 20)).toBe(true);
    expect(empty(0.5, 2)).toBe(false);
    expect(empty(3, 5.5)).toBe(false);
    input.guides = () => undefined;
    expect(empty(3, 2)).toBe(false);
    input.guidesEmpty = () => true;
    expect(empty(3, 2)).toBe(true);
    input.badgeHits = new Map([["old", {} as never]]);
    expect(empty(3, 2)).toBe(false);
    input.badgeHits.clear();
    input.session = () => ({ ...inputs().session(), hover: item("a") });
    expect(empty(3, 2)).toBe(false);
    node.dispose();
  });

  it("선택 role은 현재 render snapshot의 활성 정의를 사용한다", () => {
    const input = inputs();
    const { ck, canvas } = surface();
    let definitionView = "project:definition:first" as never;
    const initial = input.session();
    input.session = vi.fn(() => ({
      ...initial,
      selection: [item("a")],
      definitionView,
    }));
    input.roleOf = vi.fn(() => null);
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    expect(input.roleOf).toHaveBeenLastCalledWith("a", definitionView);
    definitionView = "project:definition:second" as never;
    node.renderSkia(canvas, viewport);
    expect(input.roleOf).toHaveBeenLastCalledWith("a", definitionView);
    expect(input.session).toHaveBeenCalledTimes(2);
    node.dispose();
  });

  it("그려진 Page에만 1px 선을 추가하고 일반 자식·없는 Page는 제외한다", () => {
    const input = inputs();
    const { ck, canvas, paint } = surface();
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    expect(canvas.drawRect).toHaveBeenCalledTimes(2);
    // (The line is outside the page: its path half a line out on every side — the stroke's inner
    //  half would cover the first device px of what stands on the page's edge.)
    expect(canvas.drawRect).toHaveBeenCalledWith(
      [-0.25, -0.25, 10.5, 10.5],
      paint,
    );
    expect(canvas.drawRect).toHaveBeenCalledWith(
      [29.75, 19.75, 10.5, 10.5],
      paint,
    );
    expect(paint.setStrokeWidth).toHaveBeenLastCalledWith(0.5);
    expect(paint.setColor).toHaveBeenLastCalledWith(color);

    vi.clearAllMocks();
    input.session = () => ({
      ...inputs().session(),
      definitionView: "project:definition:test" as never,
    });
    node.renderSkia(canvas, viewport);
    expect(canvas.drawRect).not.toHaveBeenCalled();
    node.dispose();
  });

  it("Layouts의 모든 프레임에 페이지와 같은 외곽선을 그리고 viewport fold는 생략한다", () => {
    const input = inputs();
    input.session = () => ({
      ...inputs().session(),
      definitionView: "project:definition:layout",
    });
    input.layoutView = () => true;
    input.pageBorders = () => ({ roots: ["a", "b"], color, fold: 6 });
    const { ck, canvas, paint } = surface();
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    expect(canvas.drawRect).toHaveBeenCalledTimes(2);
    expect(paint.setStrokeWidth).toHaveBeenCalledWith(0.5);
    node.dispose();
  });

  it.each(COMPONENT_PAGE_VIEWS)(
    "%s 활성 시 두 페이지의 외곽선만 1px로 그린다",
    (definitionView) => {
      const input = inputs();
      input.session = () => ({ ...inputs().session(), definitionView });
      input.pageBorders = () => ({ roots: ["a", "b"], color, fold: 6 });
      const { ck, canvas, paint } = surface();
      const node = catalogOverlayNode(ck, input);
      node.renderSkia(canvas, viewport);
      expect(canvas.drawRect).toHaveBeenCalledTimes(2);
      expect(paint.setStrokeWidth).toHaveBeenCalledWith(0.5);
      expect(paint.setColor).toHaveBeenCalledWith(color);
      node.dispose();
    },
  );

  it.each([undefined, ...COMPONENT_PAGE_VIEWS])(
    "%s에서 hover·선택이 기본 테두리를 대체하고 해제하면 기본 색으로 돌아온다",
    (definitionView) => {
      const input = inputs();
      const base = { ...input.session(), definitionView };
      const { ck, canvas } = surface();
      const node = catalogOverlayNode(ck, input);
      input.session = () => ({
        ...base,
        hover: item("a"),
        selection: [item("b")],
      });
      node.renderSkia(canvas, viewport);
      expect(canvas.drawRect).not.toHaveBeenCalled();
      expect(renderHoverHighlight).toHaveBeenCalledTimes(1);
      expect(renderSelectionBox).toHaveBeenCalledTimes(1);

      vi.clearAllMocks();
      input.session = () => ({
        ...base,
        hover: item("a"),
        selection: [item("a")],
      });
      node.renderSkia(canvas, viewport);
      expect(renderHoverHighlight).not.toHaveBeenCalled();
      expect(renderSelectionBox).toHaveBeenCalledTimes(1);
      expect(canvas.drawRect).toHaveBeenCalledTimes(1);

      vi.clearAllMocks();
      input.session = () => base;
      node.renderSkia(canvas, viewport);
      expect(canvas.drawRect).toHaveBeenCalledTimes(2);
      node.dispose();
    },
  );

  it("뒤 Page의 기본 선은 앞 Page에 가려진다", () => {
    const input = inputs();
    const { ck, canvas } = surface();
    input.occluders = (id) => (id === "a" ? [bounds.get("b")!] : []);
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    expect(canvas.clipRect).toHaveBeenCalledWith([30, 20, 10, 10], 0, true);
    expect(vi.mocked(canvas.save).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(canvas.drawRect).mock.invocationCallOrder[0],
    );
    expect(
      vi.mocked(canvas.restore).mock.invocationCallOrder[0],
    ).toBeGreaterThan(vi.mocked(canvas.drawRect).mock.invocationCallOrder[0]);
    node.dispose();
  });

  it("칸이 선택된 grid 는 선택선만 점선 — 모서리 핸들은 그대로 (Figma)", () => {
    const input = inputs();
    const base = input.session();
    const { ck, canvas } = surface();
    input.pageBorders = undefined;
    input.session = () => ({ ...base, selection: [item("a")] });
    input.dashedSelection = () => "a";
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    expect(vi.mocked(renderSelectionBox).mock.calls[0]?.[5]).toBe(true);
    expect(renderTransformHandles).toHaveBeenCalledTimes(1);
    vi.clearAllMocks();
    input.dashedSelection = () => undefined;
    node.renderSkia(canvas, viewport);
    expect(vi.mocked(renderSelectionBox).mock.calls[0]?.[5]).toBe(false);
    node.dispose();
  });

  it("grid 의 자식을 선택해도 부모 grid 의 칸 가이드를 그린다 (Figma)", () => {
    const input = inputs();
    const base = input.session();
    const { ck, canvas } = surface();
    const cells = [
      { x: 0, y: 0, width: 5, height: 5 },
      { x: 5, y: 0, width: 5, height: 5 },
    ];
    input.pageBorders = undefined;
    input.gridCells = (id) => (id === "a" ? cells : []);
    input.parentOf = (id) => (id === "b" ? "a" : undefined);
    input.childrenOf = (id) => (id === "a" ? ["b"] : []);
    input.session = () => ({ ...base, selection: [item("b")] });
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    for (const cell of cells)
      // Solid (Figma draws no dashed cell — 사용자 2026-10-16).
      expect(renderHoverHighlight).toHaveBeenCalledWith(ck, canvas, cell, 2);
    // Under the grid's elements (사용자 2026-10-16): the child's box is cut out before the lines.
    const cut = vi
      .mocked(canvas.clipRect)
      .mock.calls.findIndex(([rect]) => `${rect}` === "30,20,10,10");
    expect(cut).toBeGreaterThanOrEqual(0);
    expect(
      vi.mocked(canvas.clipRect).mock.invocationCallOrder[cut],
    ).toBeLessThan(
      vi.mocked(renderHoverHighlight).mock.invocationCallOrder[0]!,
    );
    // A resize drag of the child keeps them (the gesture carries its grid's cells).
    vi.clearAllMocks();
    input.gesture = () => ({ gridGuides: cells });
    node.renderSkia(canvas, viewport);
    for (const cell of cells)
      // Solid (Figma draws no dashed cell — 사용자 2026-10-16).
      expect(renderHoverHighlight).toHaveBeenCalledWith(ck, canvas, cell, 2);
    node.dispose();
  });

  it("화면 밖 grid 셀과 자식 가림을 건너뛰고 줌에 맞는 경계선과 그리기 순서를 보존한다", () => {
    const input = inputs();
    const base = input.session();
    const { ck, canvas } = surface();
    const edge = { x: 54, y: 25, width: 10, height: 5 };
    const cells = [bounds.get("a")!, bounds.get("b")!, edge, bounds.get("c")!];
    input.pageBorders = undefined;
    input.zoom = () => 0.5;
    input.viewport = () => ({ x: 30, y: 20, width: 20, height: 20 });
    input.gridCells = (id) => (id === "a" ? cells : []);
    input.childrenOf = vi.fn(() => ["b", "c"]);
    input.parentOf = (id) => (id === "b" ? "a" : undefined);
    input.session = () => ({ ...base, selection: [item("b")] });
    const node = catalogOverlayNode(ck, input);
    const drawn = () =>
      vi.mocked(renderHoverHighlight).mock.calls.map((call) => call[2]);
    node.renderSkia(canvas, viewport);
    expect(drawn()).toEqual([bounds.get("b"), edge]);
    expect(canvas.clipRect).toHaveBeenCalledTimes(1);
    expect(canvas.clipRect).toHaveBeenCalledWith([30, 20, 10, 10], 0, true);

    vi.clearAllMocks();
    input.zoom = () => 2;
    input.gesture = () => ({ gridGuides: cells });
    node.renderSkia(canvas, viewport);
    expect(drawn()).toEqual([bounds.get("b")]);
    expect(canvas.clipRect).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    input.gesture = () => ({ cells });
    node.renderSkia(canvas, viewport);
    expect(drawn()).toEqual([bounds.get("b")]);
    expect(canvas.clipRect).not.toHaveBeenCalled();

    vi.clearAllMocks();
    input.viewport = () => ({ x: 200, y: 200, width: 10, height: 10 });
    input.gesture = undefined;
    node.renderSkia(canvas, viewport);
    expect(drawn()).toEqual([]);
    expect(input.childrenOf).not.toHaveBeenCalled();
    node.dispose();
  });

  it("테마·줌이 바뀌어도 Paint 1개를 재사용하고 Canvas 종료 때 해제한다", () => {
    const input = inputs();
    const { ck, canvas, paint, Paint } = surface();
    const node = catalogOverlayNode(ck, input);
    node.renderSkia(canvas, viewport);
    const nextColor = Float32Array.of(0.7, 0.8, 0.9, 1);
    input.pageBorders = () => ({ roots: ["b"], color: nextColor });
    input.zoom = () => 0.5;
    node.renderSkia(canvas, viewport);
    expect(Paint).toHaveBeenCalledTimes(1);
    expect(paint.setColor).toHaveBeenLastCalledWith(nextColor);
    expect(paint.setStrokeWidth).toHaveBeenLastCalledWith(2);
    expect(paint.delete).not.toHaveBeenCalled();
    node.dispose();
    expect(paint.delete).toHaveBeenCalledTimes(1);
  });
});
