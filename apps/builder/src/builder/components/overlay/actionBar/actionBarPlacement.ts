/**
 * ADR-192 Phase 3 — 바 위치 계산 (순수).
 *
 * 자동 위치 = 선택 대상이 속한 page 하단 중앙. 사용자 이동 뒤에는 기존 overlay
 * 하단 중앙 기준 offset `{dx, dy}` 를 유지해 저장 포맷과 수동 위치 계약을 보존한다.
 * clamp 는 수동 위치에서 바 전체가 overlay 안에 남도록 한다.
 */
import type { ActionBarOffset } from "../../../stores/utils/actionBarStorage";
import { PANEL_WORKSPACE_GAP } from "../../../layout/panelWorkspaceLayoutV2";
import { SELECTION_DIMENSION_LABEL_BOTTOM_EXTENT } from "../../../workspace/canvas/selectionOverlayGeometry";

export const ACTION_BAR_BOTTOM_GAP = 16;
/**
 * 바가 브라우저 (overlay) 가장자리에서 띄우는 최소 간격 — 패널 · 헤더 · 레일이 가장자리에서
 * 떨어진 값 (`.panel-workspace` 의 `--panel-workspace-gap`) 과 같아야 같은 여백으로 읽힌다.
 */
export const ACTION_BAR_EDGE_GAP = PANEL_WORKSPACE_GAP;
export const ACTION_BAR_PAGE_CLEARANCE = 10;
/** 바와 패널 · 헤더 · 레일 사이 최소 간격 */
export const ACTION_BAR_OBSTACLE_GAP = 4;
export const ACTION_BAR_PAGE_GAP =
  SELECTION_DIMENSION_LABEL_BOTTOM_EXTENT + ACTION_BAR_PAGE_CLEARANCE;

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** overlay 로컬 좌표의 사각형 (좌상단 + 크기) */
export interface Rect extends Point, Size {}

export interface PageActionBarAnchorInput {
  pagePosition: Point;
  pageSize: Size;
  panOffset: Point;
  zoom: number;
}

/** page 전체 높이 아래, page width 중앙의 overlay-local screen 좌표 */
export function pageActionBarAnchor({
  pagePosition,
  pageSize,
  panOffset,
  zoom,
}: PageActionBarAnchorInput): Point {
  return {
    x: (pagePosition.x + pageSize.width / 2) * zoom + panOffset.x,
    y:
      (pagePosition.y + pageSize.height) * zoom +
      panOffset.y +
      ACTION_BAR_PAGE_GAP,
  };
}

/** 기본 위치의 바 좌상단 (overlay 로컬 좌표) */
export function defaultActionBarOrigin(overlay: Size, bar: Size) {
  return {
    x: (overlay.width - bar.width) / 2,
    y: overlay.height - ACTION_BAR_BOTTOM_GAP - bar.height,
  };
}

/** 자동 page anchor에서 수동 drag 좌표계로 점프 없이 전환할 base offset */
export function pageAnchorToManualOffset(
  anchor: Point,
  overlay: Size,
  bar: Size,
): ActionBarOffset {
  const manualOrigin = defaultActionBarOrigin(overlay, bar);
  return {
    dx: anchor.x - overlay.width / 2,
    dy: anchor.y - manualOrigin.y,
  };
}

/**
 * offset 을 overlay 안으로 clamp. overlay 가 바보다 작으면 0 (기본 위치).
 * 반환은 항상 새 객체 — 호출부가 identity 로 변화를 판정할 수 있게.
 */
export function clampActionBarOffset(
  offset: ActionBarOffset,
  overlay: Size,
  bar: Size,
): ActionBarOffset {
  const origin = defaultActionBarOrigin(overlay, bar);
  const edge = ACTION_BAR_EDGE_GAP;
  const minDx = edge - origin.x;
  const maxDx = overlay.width - bar.width - edge - origin.x;
  const minDy = edge - origin.y;
  const maxDy = overlay.height - bar.height - edge - origin.y;
  if (maxDx < minDx || maxDy < minDy) return { dx: 0, dy: 0 };
  return {
    dx: Math.min(maxDx, Math.max(minDx, offset.dx)),
    dy: Math.min(maxDy, Math.max(minDy, offset.dy)),
  };
}

/**
 * 자동 page anchor (바 윗변 중앙) 를 바 전체가 overlay 안에 남도록 자른다.
 * 바가 overlay 보다 넓거나 높으면 그 축은 overlay 중앙 · 위쪽 끝에 붙인다.
 */
export function clampActionBarAnchor(
  anchor: Point,
  overlay: Size,
  bar: Size,
): Point {
  const edge = ACTION_BAR_EDGE_GAP;
  const minX = edge + bar.width / 2;
  const maxX = overlay.width - edge - bar.width / 2;
  const maxY = overlay.height - edge - bar.height;
  return {
    x:
      maxX < minX
        ? overlay.width / 2
        : Math.min(maxX, Math.max(minX, anchor.x)),
    y: maxY < edge ? edge : Math.min(maxY, Math.max(edge, anchor.y)),
  };
}

/**
 * 자동 anchor (바 윗변 중앙) 를 장애물 (떠 있는 패널 · 헤더 · 레일 — 바 위층이라 바를 덮는다)
 * 과 겹치지 않는 가장 가까운 자리로 민다. 먼저 같은 높이에서 가로로만 피하고 (page 를 밀 때
 * 패널 가장자리에서 멈춰 연속으로 움직인다), 가로로 빈 곳이 없으면 장애물 위 · 아래로 세로
 * 이동한다. 어디에도 빈 곳이 없으면 겹침을 허용하고 입력을 그대로 돌려준다.
 * 입력 anchor 는 `clampActionBarAnchor` 를 거친 값이다.
 */
export function avoidActionBarObstacles(
  anchor: Point,
  overlay: Size,
  bar: Size,
  obstacles: readonly Rect[],
): Point {
  if (obstacles.length === 0) return anchor;
  const gap = ACTION_BAR_OBSTACLE_GAP;
  const edge = ACTION_BAR_EDGE_GAP;
  const maxX0 = overlay.width - edge - bar.width;
  const maxY0 = overlay.height - edge - bar.height;
  if (maxX0 < edge || maxY0 < edge) return anchor;

  const desiredX0 = anchor.x - bar.width / 2;

  /** 높이 y0 에서 가로로 놓을 수 있는 가장 가까운 x0 (없으면 null) */
  const freeX0 = (y0: number): number | null => {
    const blocked: Array<readonly [number, number]> = [];
    for (const o of obstacles) {
      if (o.y - gap < y0 + bar.height && o.y + o.height + gap > y0) {
        blocked.push([o.x - gap - bar.width, o.x + o.width + gap]);
      }
    }
    const open = (x0: number): boolean =>
      x0 >= edge &&
      x0 <= maxX0 &&
      blocked.every(([lo, hi]) => x0 <= lo || x0 >= hi);
    if (open(desiredX0)) return desiredX0;
    let best: number | null = null;
    for (const [lo, hi] of blocked) {
      for (const x0 of [lo, hi]) {
        if (!open(x0)) continue;
        if (
          best === null ||
          Math.abs(x0 - desiredX0) < Math.abs(best - desiredX0)
        )
          best = x0;
      }
    }
    return best;
  };

  const sameRow = freeX0(anchor.y);
  if (sameRow !== null) return { x: sameRow + bar.width / 2, y: anchor.y };

  const rows: number[] = [];
  for (const o of obstacles) {
    rows.push(o.y + o.height + gap, o.y - gap - bar.height);
  }
  rows.sort((a, b) => Math.abs(a - anchor.y) - Math.abs(b - anchor.y));
  for (const y0 of rows) {
    if (y0 < edge || y0 > maxY0) continue;
    const x0 = freeX0(y0);
    if (x0 !== null) return { x: x0 + bar.width / 2, y: y0 };
  }
  return anchor;
}

export function offsetsEqual(
  a: ActionBarOffset | null,
  b: ActionBarOffset | null,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.dx === b.dx && a.dy === b.dy;
}

/** CSS transform — 기본 translateX(-50%) 에 offset 을 더한다 */
export function actionBarTransform(offset: ActionBarOffset | null): string {
  if (!offset) return "translateX(-50%)";
  return `translate(calc(-50% + ${offset.dx}px), ${offset.dy}px)`;
}

/** page 자동 배치는 좌표 속성을 바꾸지 않고 compositor transform만 갱신한다. */
export function actionBarPageTransform(anchor: Point): string {
  return `translate3d(${anchor.x}px, ${anchor.y}px, 0) translateX(-50%)`;
}
