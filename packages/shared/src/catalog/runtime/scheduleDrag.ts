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
        pointer: number;
        key?: string;
        dx: number;
        dy: number;
        moved: boolean;
        dispose: () => void;
      }
    | undefined
  >(undefined);
  const suppress = useRef(false);
  // 끌기가 누르기를 「열기가 아닌 것」 으로 만든 횟수 — 움직임 · 취소 · 요소 재사용으로 끝남.
  const voided = useRef(0);
  function end(commit: boolean) {
    const drag = active.current;
    if (!drag) return;
    active.current = undefined;
    drag.dispose();
    drag.gesture.restore();
    suppress.current = drag.moved || !commit;
    if (!commit) voided.current++;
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
      if (!drag.moved) voided.current++;
      drag.moved = true;
      drag.gesture.preview(drag.dx, drag.dy);
    },
    onMoveEnd() {
      end(true);
    },
  });
  function onPointerDown(
    e: PointerEvent<HTMLElement>,
    initiate = begin,
    key?: string,
  ) {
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
      pointer: id,
      key,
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
    /** 끄는 중인 요소가 다른 일정 (`key`) 을 그리게 됐으면 끌기를 쓰지 않고 끝낸다. 요소의 React 소유 style 은 호출자가 다시 정한다. */
    release(el: HTMLElement, key: string) {
      const drag = active.current;
      if (!drag || drag.element !== el || drag.key === key) return false;
      active.current = undefined;
      drag.dispose();
      drag.gesture.restore();
      suppress.current = true;
      voided.current++;
      cancelled?.();
      return true;
    },
    /** 끌기가 잡혀 있다 (움직이지 않았어도). `own` 을 주면 그 포인터의 끌기는 세지 않는다. */
    dragging: (own?: number) =>
      !!active.current && active.current.pointer !== own,
    /** press 시작 때 읽어 두고 끝날 때 비교한다 — 달라졌으면 그 사이에 끌기가 있었다. */
    voided: () => voided.current,
    pressed: () => {
      const yes = !suppress.current && !active.current?.moved;
      suppress.current = false;
      return yes;
    },
  };
}
