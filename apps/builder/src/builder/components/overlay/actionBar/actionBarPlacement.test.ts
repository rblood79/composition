import { describe, expect, it } from "vitest";
import {
  ACTION_BAR_BOTTOM_GAP,
  ACTION_BAR_EDGE_GAP,
  ACTION_BAR_PAGE_CLEARANCE,
  ACTION_BAR_PAGE_GAP,
  actionBarPageTransform,
  actionBarTransform,
  avoidActionBarObstacles,
  clampActionBarAnchor,
  clampActionBarOffset,
  defaultActionBarOrigin,
  offsetsEqual,
  pageActionBarAnchor,
  pageAnchorToManualOffset,
} from "./actionBarPlacement";
import { SELECTION_DIMENSION_LABEL_BOTTOM_EXTENT } from "../../../workspace/canvas/selectionOverlayGeometry";

const overlay = { width: 1000, height: 600 };
const bar = { width: 200, height: 40 };

describe("actionBarPlacement — ADR-192 Phase 3", () => {
  it("기본 원점은 하단 중앙 (bottom gap 16)", () => {
    expect(defaultActionBarOrigin(overlay, bar)).toEqual({
      x: 400,
      y: 600 - ACTION_BAR_BOTTOM_GAP - 40,
    });
  });

  it("clamp: 바 전체가 overlay 안에 남는 범위로 자른다", () => {
    // 왼쪽 끝: dx = edge - origin.x (edge = panel-workspace gap 4)
    expect(clampActionBarOffset({ dx: -9999, dy: 0 }, overlay, bar)).toEqual({
      dx: -396,
      dy: 0,
    });
    // 오른쪽 끝: overlay.width - bar.width - edge - origin.x = 396
    expect(clampActionBarOffset({ dx: 9999, dy: 0 }, overlay, bar)).toEqual({
      dx: 396,
      dy: 0,
    });
    // 위쪽 끝: edge - origin.y = -540, 아래쪽 끝: bottom gap 16 - edge = 12
    expect(clampActionBarOffset({ dx: 0, dy: -9999 }, overlay, bar)).toEqual({
      dx: 0,
      dy: -540,
    });
    expect(clampActionBarOffset({ dx: 0, dy: 9999 }, overlay, bar)).toEqual({
      dx: 0,
      dy: 12,
    });
    // 범위 안은 그대로 (새 객체)
    const inside = { dx: 10, dy: -20 };
    const out = clampActionBarOffset(inside, overlay, bar);
    expect(out).toEqual(inside);
    expect(out).not.toBe(inside);
  });

  it("뷰포트 축소 후 리로드: 저장된 offset 이 화면 밖이면 안으로 (R4)", () => {
    const small = { width: 300, height: 200 };
    expect(clampActionBarOffset({ dx: 380, dy: -500 }, small, bar)).toEqual({
      dx: 46,
      dy: -140,
    });
  });

  it("overlay 가 바보다 작으면 기본 위치", () => {
    expect(
      clampActionBarOffset({ dx: 5, dy: 5 }, { width: 100, height: 20 }, bar),
    ).toEqual({ dx: 0, dy: 0 });
  });

  it("자동 anchor clamp: 네 변 모두 바 전체가 overlay 안에 남는다", () => {
    // 중앙 anchor 는 [edge + bar/2, overlay - edge - bar/2], 윗변은 [edge, overlay - edge - bar]
    expect(clampActionBarAnchor({ x: -500, y: -500 }, overlay, bar)).toEqual({
      x: 104,
      y: 4,
    });
    expect(clampActionBarAnchor({ x: 5000, y: 5000 }, overlay, bar)).toEqual({
      x: 896,
      y: 556,
    });
    const inside = { x: 400, y: 300 };
    expect(clampActionBarAnchor(inside, overlay, bar)).toEqual(inside);
  });

  it("자동 anchor clamp: overlay 가 바보다 작으면 중앙 · 위쪽 끝", () => {
    expect(
      clampActionBarAnchor({ x: 9, y: 9 }, { width: 100, height: 20 }, bar),
    ).toEqual({ x: 50, y: ACTION_BAR_EDGE_GAP });
  });

  describe("avoidActionBarObstacles — 바 위층 패널 · 헤더 · 레일", () => {
    // 바 200×40, overlay 1000×600. 앵커 = 바 윗변 중앙.
    it("장애물이 없거나 겹치지 않으면 그대로", () => {
      const a = { x: 500, y: 300 };
      expect(avoidActionBarObstacles(a, overlay, bar, [])).toBe(a);
      const far = [{ x: 0, y: 0, width: 100, height: 100 }];
      expect(avoidActionBarObstacles(a, overlay, bar, far)).toEqual(a);
    });

    it("오른쪽 패널과 겹치면 같은 높이에서 패널 왼쪽 가장자리에 멈춘다", () => {
      const panel = [{ x: 800, y: 0, width: 200, height: 600 }];
      // 바 x0 = 650..850 → 패널과 겹침 → x0 = 800 - 4 - 200 = 596
      expect(
        avoidActionBarObstacles({ x: 750, y: 300 }, overlay, bar, panel),
      ).toEqual({ x: 696, y: 300 });
    });

    it("왼쪽 패널과 겹치면 패널 오른쪽 가장자리로 민다", () => {
      const panel = [{ x: 0, y: 0, width: 200, height: 600 }];
      expect(
        avoidActionBarObstacles({ x: 150, y: 300 }, overlay, bar, panel),
      ).toEqual({ x: 304, y: 300 });
    });

    it("장애물과 다른 높이면 가로로 피하지 않는다", () => {
      const panel = [{ x: 400, y: 0, width: 200, height: 100 }];
      const a = { x: 500, y: 300 };
      expect(avoidActionBarObstacles(a, overlay, bar, panel)).toEqual(a);
    });

    it("가로로 빈 곳이 없으면 헤더 같은 전폭 띠 아래로 내려간다", () => {
      const header = [{ x: 0, y: 0, width: 1000, height: 40 }];
      expect(
        avoidActionBarObstacles({ x: 500, y: 0 }, overlay, bar, header),
      ).toEqual({ x: 500, y: 44 });
    });

    it("빈 곳이 전혀 없으면 겹침을 허용하고 입력을 돌려준다", () => {
      const wall = [{ x: 0, y: 0, width: 1000, height: 600 }];
      const a = { x: 500, y: 300 };
      expect(avoidActionBarObstacles(a, overlay, bar, wall)).toEqual(a);
    });
  });

  it("transform: 기본은 translateX(-50%), offset 은 calc 로 합성", () => {
    expect(actionBarTransform(null)).toBe("translateX(-50%)");
    expect(actionBarTransform({ dx: -30, dy: -8 })).toBe(
      "translate(calc(-50% + -30px), -8px)",
    );
  });

  it("page anchor는 compositor-only translate3d로 합성한다", () => {
    expect(actionBarPageTransform({ x: 300, y: 390 })).toBe(
      "translate3d(300px, 390px, 0) translateX(-50%)",
    );
  });

  it("offsetsEqual", () => {
    expect(offsetsEqual(null, null)).toBe(true);
    expect(offsetsEqual({ dx: 1, dy: 2 }, { dx: 1, dy: 2 })).toBe(true);
    expect(offsetsEqual({ dx: 1, dy: 2 }, null)).toBe(false);
    expect(offsetsEqual({ dx: 1, dy: 2 }, { dx: 1, dy: 3 })).toBe(false);
  });

  it("page 하단 중앙을 viewport screen 좌표로 변환한다", () => {
    expect(
      pageActionBarAnchor({
        pagePosition: { x: 100, y: 80 },
        pageSize: { width: 400, height: 300 },
        panOffset: { x: 20, y: 30 },
        zoom: 0.5,
      }),
    ).toEqual({
      x: 170,
      y: 220 + ACTION_BAR_PAGE_GAP,
    });
  });

  it("page gap은 size info 전체 높이 아래에 별도 여백을 남긴다", () => {
    expect(ACTION_BAR_PAGE_GAP).toBe(
      SELECTION_DIMENSION_LABEL_BOTTOM_EXTENT + ACTION_BAR_PAGE_CLEARANCE,
    );
    expect(ACTION_BAR_PAGE_GAP).toBe(40);
  });

  it("page anchor를 기존 overlay 하단 중앙 수동 offset으로 변환한다", () => {
    expect(pageAnchorToManualOffset({ x: 300, y: 390 }, overlay, bar)).toEqual({
      dx: -200,
      dy: 390 - (600 - ACTION_BAR_BOTTOM_GAP - 40),
    });
  });
});
