/**
 * ADR-352 Phase 6 — 그림을 옮기는 두 방향 입력: 지도의 Ctrl / Cmd + 휠 · 이동 모드 끌기, 지구본 돌리기, 노드 끌기. D1 예외
 * 목록은 ADR-327 breakdown §6 의 9 번 — 휠 · 보조 키는 이 모듈과 `chartPanZoom.ts` 에만 둔다 (게이트
 * `adr327D1List.static.test.ts`).
 *
 * 소비하지 않은 휠은 그대로 둔다 (페이지 스크롤 · 브라우저 확대). 움직인 거리가 4px 미만이면 끌기가 아니라 누르기다.
 */
interface Point {
  x: number;
  y: number;
}

export interface ChartVisitDrag {
  /** Ctrl / Cmd + 휠 확대를 받는가. */
  wheel: boolean;
  /** 화면 자리 → 그림 px. 그림 영역 밖이면 null. */
  at: (clientX: number, clientY: number) => Point | null;
  /** 이 자리의 누르기를 끌기가 갖는가. */
  owns: (at: Point) => boolean;
  /** 손가락으로 끄는 동안 페이지를 넘기지 않는다 (아니면 세로 넘기기가 먼저다). */
  grips: boolean;
  zoom: (factor: number, at: Point) => void;
  begin: (at: Point) => void;
  /** 누른 자리에서 옮긴 거리 (그림 px). */
  drag: (dx: number, dy: number) => void;
  /** 취소면 누른 때의 자리로 되돌린다. */
  end: (cancelled: boolean) => void;
}

const DRAG_PX = 4;
/** 휠 한 단계 (px) — 핀치의 작은 값은 모아서 한 단계가 된다. */
const WHEEL_STEP = 24;

export function attachChartVisit(
  surface: HTMLElement,
  latest: { readonly current: ChartVisitDrag },
): () => void {
  let wheel = 0;
  const onWheel = (event: WheelEvent) => {
    const input = latest.current;
    if (
      !input.wheel ||
      !(event.ctrlKey || event.metaKey) ||
      !surface.contains(surface.ownerDocument.activeElement)
    )
      return;
    const at = input.at(event.clientX, event.clientY);
    if (!at) return;
    const delta =
      event.deltaMode === 0
        ? event.deltaY
        : Math.sign(event.deltaY) * WHEEL_STEP;
    if (Math.sign(delta) !== Math.sign(wheel)) wheel = 0;
    wheel += delta;
    // (확대할 수 있는 그림 위의 핀치는 페이지를 키우지 않는다 — 한 단계가 차기 전에도.)
    event.preventDefault();
    const steps = Math.trunc(Math.abs(wheel) / WHEEL_STEP);
    if (steps === 0) return;
    const out = wheel > 0;
    wheel %= WHEEL_STEP;
    input.zoom((out ? 0.8 : 1.25) ** Math.min(steps, 4), at);
  };

  let drag: { pointer: number; x: number; y: number; moved: boolean } | null =
    null;
  let from: Point = { x: 0, y: 0 };
  const finish = (cancelled: boolean) => {
    const own = drag;
    drag = null;
    surface.ownerDocument.removeEventListener("keydown", onKey, true);
    if (own?.moved) latest.current.end(cancelled);
  };
  // 끄는 동안의 Escape 만 — 누른 때의 자리로 되돌리고 바깥 층으로 올리지 않는다.
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !drag?.moved) return;
    event.preventDefault();
    event.stopPropagation();
    finish(true);
  };
  const onDown = (event: PointerEvent) => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const at = latest.current.at(event.clientX, event.clientY);
    if (!at || !latest.current.owns(at)) return;
    from = at;
    drag = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
    };
    // 누른 때부터 받는다 — 빠르게 끌어 첫 이동이 그림 밖이어도 이동 · 놓기를 놓치지 않는다.
    try {
      surface.setPointerCapture(event.pointerId);
    } catch {
      /* no active pointer */
    }
    surface.ownerDocument.addEventListener("keydown", onKey, true);
  };
  const onMove = (event: PointerEvent) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    // (놓은 것을 듣지 못했다.)
    if (event.buttons === 0) return finish(true);
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < DRAG_PX) return;
      drag.moved = true;
      latest.current.begin(from);
    }
    latest.current.drag(dx, dy);
  };
  const onUp = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) finish(false);
  };
  const onCancel = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) finish(true);
  };
  const onTouch = (event: TouchEvent) => {
    const touch = event.touches.length === 1 ? event.touches[0]! : null;
    const at = touch && latest.current.at(touch.clientX, touch.clientY);
    if (at && latest.current.grips && latest.current.owns(at))
      event.preventDefault();
  };
  surface.addEventListener("wheel", onWheel, { passive: false });
  surface.addEventListener("touchstart", onTouch, { passive: false });
  surface.addEventListener("pointerdown", onDown);
  surface.addEventListener("pointermove", onMove);
  surface.addEventListener("pointerup", onUp);
  surface.addEventListener("pointercancel", onCancel);
  surface.addEventListener("lostpointercapture", onCancel);
  return () => {
    if (drag) finish(true);
    surface.removeEventListener("wheel", onWheel);
    surface.removeEventListener("touchstart", onTouch);
    surface.removeEventListener("pointerdown", onDown);
    surface.removeEventListener("pointermove", onMove);
    surface.removeEventListener("pointerup", onUp);
    surface.removeEventListener("pointercancel", onCancel);
    surface.removeEventListener("lostpointercapture", onCancel);
  };
}
