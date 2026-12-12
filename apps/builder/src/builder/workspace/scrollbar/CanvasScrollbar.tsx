/**
 * CanvasScrollbar
 *
 * Figma 스타일 캔버스 스크롤바.
 * React 리렌더 0회 설계 — mount 후 DOM 직접 조작만 수행.
 *
 * 변경 감지 소스 (ADR-035 Phase 2: ViewportController 단일 권한):
 *  1. ViewportController.addUpdateListener() — pan/zoom/setPosition (단일 소스)
 *  2. ResizeObserver(track) — 창/공통 workspace main track 리사이즈
 *  3. viewport sync store — actual Canvas-local containerSize
 *  4. content (페이지 사각형) — 문서 step · 선택 변경
 *
 * 스크롤바를 잠깐 보이는 것은 뷰포트가 움직일 때 (1) 와 thumb 조작뿐이다. 나머지 소스는 thumb 만
 * 조용히 맞춘다 — 편집 · 선택마다 스크롤바가 1 초씩 깜빡였다 (content 가 step · session 변경마다 알림).
 *
 * @since 2026-01-30
 */

import { useRef, useEffect } from "react";
import { useViewportSyncStore } from "../canvas/stores";
import { getViewportController } from "../canvas/viewport/ViewportController";
import type { ViewportInteractionSession } from "../canvas/viewport/ViewportInteractionSession";
import {
  applyViewportState,
  beginViewportInteraction,
} from "../canvas/viewport/viewportActions";
import {
  getScrollbarAxisMetrics,
  getScrollbarViewportMetrics,
} from "./viewportMetrics";
import type { ContentRect } from "./calculateWorldBounds";
import "./CanvasScrollbar.css";

// ============================================
// Types
// ============================================

/** The artboards the scroll range covers, from a Canvas that owns them (catalog page frames). */
export interface CanvasScrollbarContent {
  /** World rects of the artboards. */
  rects(): readonly ContentRect[];
  /** Calls `notify` when the artboards may have moved; returns the unsubscribe. */
  subscribe(notify: () => void): () => void;
}

interface CanvasScrollbarProps {
  direction: "horizontal" | "vertical";
  /** The artboards (the Canvas's page frames). Keep it stable (it re-binds on change). */
  content: CanvasScrollbarContent;
}

// ============================================
// Component
// ============================================

export function CanvasScrollbar({ direction, content }: CanvasScrollbarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const rafIdRef = useRef(0);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const isDraggingRef = useRef(false);

  useEffect(() => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;

    const isHorizontal = direction === "horizontal";
    let scrollbarSession: ViewportInteractionSession | null = null;

    // ========================================
    // DOM 직접 업데이트
    // ========================================

    const updateThumb = () => {
      const trackLength = isHorizontal ? track.clientWidth : track.clientHeight;
      const metrics = getScrollbarViewportMetrics(undefined, content.rects());
      if (!metrics) return;

      const axis = getScrollbarAxisMetrics(metrics, direction, trackLength);
      if (!axis) return;

      const ratio =
        axis.scrollableWorld > 0
          ? axis.viewportStart / axis.scrollableWorld
          : 0;
      const thumbPos = ratio * axis.scrollableTrack;

      if (isHorizontal) {
        thumb.style.width = `${axis.thumbSize}px`;
        thumb.style.transform = `translateX(${thumbPos}px)`;
      } else {
        thumb.style.height = `${axis.thumbSize}px`;
        thumb.style.transform = `translateY(${thumbPos}px)`;
      }
    };

    // ========================================
    // Fade 제어
    // ========================================

    const showScrollbar = () => {
      // 같은 토큰의 add도 class mutation을 만든다. fade 시간은 매 갱신마다 연장한다.
      if (!track.classList.contains("canvas-scrollbar--visible"))
        track.classList.add("canvas-scrollbar--visible");
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = setTimeout(() => {
        if (!isDraggingRef.current) {
          track.classList.remove("canvas-scrollbar--visible");
        }
      }, 1000);
    };

    // ========================================
    // RAF throttle wrapper
    // ========================================

    /** `reveal`: the viewport moved — show the scrollbar for a moment (the other sources only fit the thumb). */
    let revealPending = false;
    const scheduleUpdate = (reveal: boolean) => {
      revealPending ||= reveal;
      if (rafIdRef.current) return;
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = 0;
        updateThumb();
        if (revealPending) showScrollbar();
        revealPending = false;
      });
    };
    const revealUpdate = () => scheduleUpdate(true);
    const quietUpdate = () => scheduleUpdate(false);

    // ========================================
    // 리스너 연결
    // ========================================

    // ViewportController가 단일 권한 소유자 (ADR-035 Phase 2)
    // Zustand store의 zoom/panOffset은 mirror이므로 이중 구독하지 않는다.
    const removeVCListener =
      getViewportController().addUpdateListener(revealUpdate);

    // 소스 2: ResizeObserver (actual Canvas-local track 크기 변경)
    const trackResizeObserver = new ResizeObserver(quietUpdate);
    trackResizeObserver.observe(track);

    // 소스 3: viewport sync store (containerSize / canvasSize)
    //
    // 마운트 시점에는 containerSize 가 아직 0 이라 `getScrollbarViewportMetrics` 가
    // null 을 돌려주고 초기 `updateThumb()` 이 아무것도 그리지 못한다. 위 세 소스는
    // 전부 그 뒤의 **변화**만 알려주므로(뷰포트 조작 · track 리사이즈 · 패널 토글),
    // 첫 pan/zoom 전까지 thumb 이 크기 0 으로 남았다. containerSize 가 채워지는
    // 순간을 잡아야 초기 렌더가 완성된다. canvasSize 는 아트보드 크기라 world
    // 범위의 입력이기도 하다 (breakpoint 전환 시 재계산 필요).
    let lastSyncKey = "";
    const unsubViewportSync = useViewportSyncStore.subscribe((state) => {
      const key = `${state.containerSize.width}x${state.containerSize.height}|${state.canvasSize.width}x${state.canvasSize.height}`;
      if (key === lastSyncKey) return;
      lastSyncKey = key;
      quietUpdate();
    });

    // 소스 4: 페이지 위치 (world 범위의 content 입력)
    //
    // 페이지 추가/삭제/재배치는 뷰포트를 건드리지 않으므로 위 소스에 걸리지 않는다.
    // 갱신은 rAF 로 합쳐진다.
    const unsubPagePositions = content.subscribe(quietUpdate);

    // ========================================
    // Thumb 드래그 (Pointer Capture)
    // ========================================

    const handlePointerDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const session = beginViewportInteraction("scrollbar");
      if (!session) return;

      thumb.setPointerCapture(e.pointerId);
      isDraggingRef.current = true;
      thumb.classList.add("canvas-scrollbar__thumb--dragging");
      if (!track.classList.contains("canvas-scrollbar--visible"))
        track.classList.add("canvas-scrollbar--visible");

      const startPos = isHorizontal ? e.clientX : e.clientY;
      const vc = getViewportController();
      scrollbarSession = session;
      const startState = vc.getState();
      let queuedViewport = startState;
      const startMetrics = getScrollbarViewportMetrics(
        startState,
        content.rects(),
      );
      if (!startMetrics) {
        session.finish("interrupted");
        scrollbarSession = null;
        isDraggingRef.current = false;
        thumb.classList.remove("canvas-scrollbar__thumb--dragging");
        return;
      }

      const onMove = (me: PointerEvent) => {
        const delta = (isHorizontal ? me.clientX : me.clientY) - startPos;
        const trackLength = isHorizontal
          ? track.clientWidth
          : track.clientHeight;
        const axis = getScrollbarAxisMetrics(
          startMetrics,
          direction,
          trackLength,
        );
        if (!axis || axis.scrollableTrack <= 0) return;

        const worldDelta =
          (delta / axis.scrollableTrack) * axis.scrollableWorld;

        let newX: number;
        let newY: number;
        if (isHorizontal) {
          newX =
            -(startMetrics.visibleViewport.x + worldDelta) *
            startMetrics.viewportState.scale;
          newY = startState.y;
        } else {
          newX = startState.x;
          newY =
            -(startMetrics.visibleViewport.y + worldDelta) *
            startMetrics.viewportState.scale;
        }

        if (!session.isActiveKind("scrollbar")) return;
        const nextViewport = {
          scale: startMetrics.viewportState.scale,
          x: newX,
          y: newY,
        };
        session.queuePan({
          x: nextViewport.x - queuedViewport.x,
          y: nextViewport.y - queuedViewport.y,
        });
        queuedViewport = nextViewport;
      };

      const onUp = () => {
        if (session.isActiveKind("scrollbar")) {
          session.finish("pointerup");
        }
        if (scrollbarSession === session) {
          scrollbarSession = null;
        }
        isDraggingRef.current = false;
        thumb.classList.remove("canvas-scrollbar__thumb--dragging");
        thumb.removeEventListener("pointermove", onMove);
        thumb.removeEventListener("pointerup", onUp);
        thumb.removeEventListener("lostpointercapture", onUp);
        showScrollbar();
      };

      thumb.addEventListener("pointermove", onMove);
      thumb.addEventListener("pointerup", onUp);
      thumb.addEventListener("lostpointercapture", onUp);
    };

    thumb.addEventListener("pointerdown", handlePointerDown);

    // ========================================
    // Track 클릭
    // ========================================

    const handleTrackClick = (e: MouseEvent) => {
      if (e.target === thumb) return;
      if (isDraggingRef.current) return;

      const trackRect = track.getBoundingClientRect();
      const clickPos = isHorizontal
        ? e.clientX - trackRect.left
        : e.clientY - trackRect.top;
      const trackLength = isHorizontal ? track.clientWidth : track.clientHeight;

      const vc = getViewportController();
      const metrics = getScrollbarViewportMetrics(
        vc.getState(),
        content.rects(),
      );
      if (!metrics) return;

      const axis = getScrollbarAxisMetrics(metrics, direction, trackLength);
      if (!axis || axis.scrollableTrack <= 0) return;

      // 클릭 위치를 thumb 중앙으로
      const targetThumbStart = clickPos - axis.thumbSize / 2;
      const ratio = Math.max(
        0,
        Math.min(1, targetThumbStart / axis.scrollableTrack),
      );
      const targetWorldStart = axis.worldMin + ratio * axis.scrollableWorld;

      let newX: number;
      let newY: number;
      if (isHorizontal) {
        newX = -targetWorldStart * metrics.viewportState.scale;
        newY = metrics.viewportState.y;
      } else {
        newX = metrics.viewportState.x;
        newY = -targetWorldStart * metrics.viewportState.scale;
      }

      applyViewportState({
        scale: metrics.viewportState.scale,
        x: newX,
        y: newY,
      });
    };

    track.addEventListener("click", handleTrackClick);

    // ========================================
    // 초기화
    // ========================================

    updateThumb();

    // ========================================
    // Cleanup
    // ========================================

    return () => {
      removeVCListener();
      unsubViewportSync();
      unsubPagePositions();
      trackResizeObserver.disconnect();
      thumb.removeEventListener("pointerdown", handlePointerDown);
      track.removeEventListener("click", handleTrackClick);
      if (rafIdRef.current) cancelAnimationFrame(rafIdRef.current);
      if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current);
      if (scrollbarSession?.isActiveKind("scrollbar")) {
        scrollbarSession.finish("interrupted");
      }
    };
  }, [direction, content]);

  return (
    <div
      ref={trackRef}
      className={`canvas-scrollbar canvas-scrollbar--${direction}`}
    >
      <div ref={thumbRef} className="canvas-scrollbar__thumb" />
    </div>
  );
}
