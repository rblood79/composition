import { useEffect, useRef, type PointerEvent } from "react";

/**
 * 터치로 가리키기 — 손가락을 떼면 브라우저가 이탈 (`pointerleave`) 을 보내, 톡 친 자리의 툴팁이 읽기 전에 사라졌다. 톡 치면
 * 그 자리를 가리킨 채로 두고 (참조의 Recharts 와 같다), 그림 밖을 누르거나 마우스가 그림 밖에서 움직이면 지운다. 이탈에
 * 기대지 않는다: 누른 표식이 다시 그려지면 (선택) 오지 않는다. 화면을 미는 손짓은 브라우저가 `pointercancel` 로 끊으므로
 * 남지 않는다.
 */
export function useTouchPoint(
  /** 가리킨 것이 있다. */
  held: boolean,
  /** 포인터가 가리킨 것을 지운다. */
  release: () => void,
  /** 무엇이 가리켰든 지운다 — 고정을 풀면 초점이 가리킨 것으로 남는다. */
  clear: () => void,
) {
  /** 마지막으로 톡 친 그림. 마우스가 그림을 벗어나면 비운다. */
  const plot = useRef<HTMLElement | null>(null);
  const lifted = useRef(false);
  const latest = useRef(clear);
  useEffect(() => {
    latest.current = clear;
  });
  useEffect(() => {
    if (!held) return;
    const onOutside = (event: globalThis.PointerEvent) => {
      if (!plot.current || plot.current.contains(event.target as Node)) return;
      if (event.type === "pointermove" && event.pointerType === "touch") return;
      latest.current();
    };
    document.addEventListener("pointerdown", onOutside, true);
    document.addEventListener("pointermove", onOutside, true);
    return () => {
      document.removeEventListener("pointerdown", onOutside, true);
      document.removeEventListener("pointermove", onOutside, true);
    };
  }, [held]);
  return {
    /** 다른 입력 (키보드) 이 가리킴을 넘겨받았다 — 밖에서 움직이는 마우스가 그것을 지우지 않는다. */
    forget: () => {
      plot.current = null;
    },
    /** 손가락을 뗐다 — 터치면 `point` 로 그 자리를 가리킨다 (톡 치기는 이동 이벤트가 없다). */
    up: (event: PointerEvent<HTMLElement>, point: () => void) => {
      if (event.pointerType !== "touch") return;
      plot.current = event.currentTarget;
      lifted.current = true;
      point();
    },
    /** 이탈 — 방금 뗀 터치면 남긴다. */
    leave: (event: PointerEvent<HTMLElement>) => {
      const touch = event.pointerType === "touch";
      const keep = lifted.current && touch;
      lifted.current = false;
      if (keep) return;
      if (!touch) plot.current = null;
      release();
    },
  };
}
