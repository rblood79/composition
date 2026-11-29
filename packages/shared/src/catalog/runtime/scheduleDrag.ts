import { useEffect, useRef, type PointerEvent } from "react";
import { useMove } from "react-aria/useMove";

export interface ScheduleGesture {
  preview(dx: number, dy: number): void;
  finish(moved: boolean): void;
  restore(): void;
}

/** RAC owns the press and keyboard. useMove tracks only the pointer; its window listener runs after the target's pointerup. */
export function useScheduleDrag(
  begin?: (event: PointerEvent<HTMLElement>) => ScheduleGesture | undefined,
  cancelled?: () => void,
) {
  const active = useRef<
    | {
        gesture: ScheduleGesture;
        element: HTMLElement;
        dx: number;
        dy: number;
        moved: boolean;
        dispose: () => void;
      }
    | undefined
  >(undefined);
  const suppress = useRef(false);
  function end(commit: boolean) {
    const drag = active.current;
    if (!drag) return;
    active.current = undefined;
    drag.dispose();
    drag.gesture.restore();
    suppress.current = drag.moved || !commit;
    if (commit && drag.element.isConnected) drag.gesture.finish(drag.moved);
    else cancelled?.();
  }
  useEffect(
    () => () => {
      const drag = active.current;
      if (drag) {
        drag.dispose();
        drag.gesture.restore();
        active.current = undefined;
      }
    },
    [],
  );
  const { moveProps } = useMove({
    onMove(event) {
      const drag = active.current;
      if (!drag) return;
      drag.dx += event.deltaX;
      drag.dy += event.deltaY;
      if (Math.hypot(drag.dx, drag.dy) < 3 && !drag.moved) return;
      drag.moved = true;
      drag.gesture.preview(drag.dx, drag.dy);
    },
    onMoveEnd() {
      end(true);
    },
  });
  function onPointerDown(e: PointerEvent<HTMLElement>, initiate = begin) {
    if (e.button !== 0 || !e.isPrimary || active.current) return;
    suppress.current = false;
    const gesture = initiate?.(e);
    if (!gesture) return;
    const el = e.currentTarget,
      doc = el.ownerDocument,
      id = e.pointerId;
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      end(false);
    }
    function cancel(event: globalThis.PointerEvent) {
      if (event.pointerId === id) end(false);
    }
    function up(event: globalThis.PointerEvent) {
      if (event.pointerId === id) queueMicrotask(() => end(true));
    }
    active.current = {
      gesture,
      element: el,
      dx: 0,
      dy: 0,
      moved: false,
      dispose() {
        doc.removeEventListener("keydown", escape, true);
        doc.removeEventListener("pointercancel", cancel, true);
        doc.removeEventListener("pointerup", up, true);
        if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
      },
    };
    doc.addEventListener("keydown", escape, true);
    doc.addEventListener("pointercancel", cancel, true);
    doc.addEventListener("pointerup", up, true);
    moveProps.onPointerDown?.(e);
    queueMicrotask(() => {
      if (active.current && el.isConnected) {
        try {
          el.setPointerCapture(id);
        } catch {
          /* The pointer may already be up. */
        }
      }
    });
  }
  return {
    start: onPointerDown,
    pointerProps: begin ? { onPointerDown } : {},
    pressed: () => {
      const yes = !suppress.current && !active.current?.moved;
      suppress.current = false;
      return yes;
    },
  };
}
