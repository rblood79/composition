/**
 * ADR-352 Phase 3 — 그림 영역의 구간 입력: 초점과 포인터가 모두 안에 있을 때 Ctrl / Cmd + 휠 (트랙패드 핀치 포함) 확대,
 * 이동 모드 (또는 개요의 구간 안) 의 끌기. D1 예외 목록은 ADR-327 breakdown §6 의 6 번 — 이 모듈 밖에 휠 · 보조 키를
 * 두지 않는다 (게이트 `adr327D1List.static.test.ts`).
 *
 * React 의 `onWheel` 은 passive 로 등록돼 기본 동작을 막지 못한다 — 직접 등록한다. 소비하지 않은 휠은 그대로 둔다
 * (페이지 스크롤 · 브라우저 확대).
 */
export interface ChartPanZoomInput {
  /** Ctrl / Cmd + 휠 확대를 받는가. */
  wheel: boolean;
  /** 화면 자리가 그림 영역 안인가 — 안이면 진행축의 비율 (0 ~ 1), 아니면 null. */
  ratioAt: (clientX: number, clientY: number) => number | null;
  /** 이 자리의 누르기를 이동이 갖는가. */
  owns: (ratio: number) => boolean;
  /** 확대 (`factor` < 1) · 축소. 바뀌지 않으면 false. */
  zoom: (factor: number, anchor: number) => boolean;
  /** 누른 때의 구간에서 비율만큼 옮긴다. */
  pan: (by: number) => void;
  /** 끌기 시작 · 끝. 취소면 누른 때의 구간으로 되돌린다. */
  begin: () => void;
  end: (cancelled: boolean) => void;
  /** 누르기를 가졌다 · 놓았다 — 범위 선택이 읽는다. */
  take: (taken: boolean) => void;
}

/** 끌기로 치는 최대 이동 거리 (CSS px). */
const DRAG_PX = 4;
/** 휠 한 단계 (px) — 핀치의 작은 값은 모아서 한 단계가 된다. */
const WHEEL_STEP = 24;

/**
 * 도구 줄 · 개요 손잡이에 초점이 있을 때의 Escape — 구간이 있으면 전체로 되돌린다 (그림 영역의 Escape 와 같다). 되돌릴 것이
 * 없으면 바깥 층에 남긴다.
 */
export function attachChartRangeEscape(
  controls: HTMLElement,
  latest: { readonly current: { reset: () => boolean } },
): () => void {
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !latest.current.reset()) return;
    event.preventDefault();
    event.stopPropagation();
  };
  controls.addEventListener("keydown", onKey);
  return () => controls.removeEventListener("keydown", onKey);
}

export function attachChartPanZoom(
  surface: HTMLElement,
  latest: { readonly current: ChartPanZoomInput },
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
    const at = input.ratioAt(event.clientX, event.clientY);
    if (at === null) return;
    // (줄 · 쪽 단위 휠은 한 번이 한 단계다.)
    const delta =
      event.deltaMode === 0
        ? event.deltaY
        : Math.sign(event.deltaY) * WHEEL_STEP;
    if (Math.sign(delta) !== Math.sign(wheel)) wheel = 0;
    wheel += delta;
    // 확대할 수 있는 그림 위의 핀치는 페이지를 키우지 않는다 — 한 단계가 차기 전에도.
    event.preventDefault();
    const steps = Math.trunc(Math.abs(wheel) / WHEEL_STEP);
    if (steps === 0) return;
    const out = wheel > 0;
    wheel %= WHEEL_STEP;
    input.zoom((out ? 1.25 : 0.8) ** Math.min(steps, 4), at);
  };

  let drag: {
    pointer: number;
    x: number;
    y: number;
    ratio: number;
    moved: boolean;
  } | null = null;
  const finish = (cancelled: boolean) => {
    const own = drag;
    drag = null;
    latest.current.take(false);
    surface.ownerDocument.removeEventListener("keydown", onKey, true);
    if (own?.moved) latest.current.end(cancelled);
  };
  // 끄는 동안의 Escape 만 — 원래 구간으로 되돌리고 바깥 층으로 올리지 않는다.
  const onKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !drag?.moved) return;
    event.preventDefault();
    event.stopPropagation();
    finish(true);
  };
  const onDown = (event: PointerEvent) => {
    if (drag) return;
    const input = latest.current;
    if (!event.isPrimary || event.button !== 0) return;
    const ratio = input.ratioAt(event.clientX, event.clientY);
    if (ratio === null || !input.owns(ratio)) return;
    drag = {
      pointer: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      ratio,
      moved: false,
    };
    // 누른 때부터 받는다 — 빠르게 끌어 첫 이동이 그림 밖이어도 이동 · 놓기를 놓치지 않는다.
    try {
      surface.setPointerCapture(event.pointerId);
    } catch {
      /* no active pointer */
    }
    input.take(true);
    surface.ownerDocument.addEventListener("keydown", onKey, true);
  };
  const onMove = (event: PointerEvent) => {
    if (!drag || drag.pointer !== event.pointerId) return;
    // (놓은 것을 듣지 못했다.)
    if (event.buttons === 0) {
      finish(true);
      return;
    }
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_PX)
        return;
      drag.moved = true;
      latest.current.begin();
    }
    const at = latest.current.ratioAt(event.clientX, event.clientY);
    const box = surface.getBoundingClientRect();
    // (그림 밖으로 나가도 이어 간다 — 가장 가까운 안쪽 자리로 읽는다.)
    const inside =
      at ??
      latest.current.ratioAt(
        Math.min(box.right, Math.max(box.left, event.clientX)),
        drag.y,
      );
    if (inside !== null) latest.current.pan(drag.ratio - inside);
  };
  const onUp = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) finish(false);
  };
  const onCancel = (event: PointerEvent) => {
    if (drag?.pointer === event.pointerId) finish(true);
  };
  surface.addEventListener("wheel", onWheel, { passive: false });
  surface.addEventListener("pointerdown", onDown);
  surface.addEventListener("pointermove", onMove);
  surface.addEventListener("pointerup", onUp);
  surface.addEventListener("pointercancel", onCancel);
  surface.addEventListener("lostpointercapture", onCancel);
  return () => {
    if (drag) finish(true);
    surface.removeEventListener("wheel", onWheel);
    surface.removeEventListener("pointerdown", onDown);
    surface.removeEventListener("pointermove", onMove);
    surface.removeEventListener("pointerup", onUp);
    surface.removeEventListener("pointercancel", onCancel);
    surface.removeEventListener("lostpointercapture", onCancel);
  };
}
