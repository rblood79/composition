import { useContext, useLayoutEffect, useRef, type RefObject } from "react";
import { TooltipTriggerStateContext } from "react-aria-components/Tooltip";

/**
 * 가리킨 작업 강조 (2026-12-28 — shadcn.io `gantt-default`): 막대와 거기 닿는 의존선에 `data-gantt-lit`, 표에
 * `data-gantt-active` 를 붙이기만 한다. 흐리는 것은 CSS 다 (`rule/gantt.ts`). 포인터 · 키는 RAC Button 의
 * `isHovered` (터치 제외) · `isFocusVisible` 을 읽는다. React 상태나 scene 에 올리지 않아 표를 다시 풀지 않는다.
 */
const TABLE = '[role="treegrid"], [role="grid"]';
/** 표마다 지금 가리킨 · 초점이 있는 작업. 마지막 것이 보인다. */
const shown = new WeakMap<Element, string[]>();

function light(scope: Element, key: string | undefined) {
  for (const el of scope.querySelectorAll<HTMLElement | SVGElement>(
    "[data-gantt-bar], [data-gantt-link]",
  )) {
    const { ganttKey, ganttFrom, ganttTo } = el.dataset;
    el.toggleAttribute(
      "data-gantt-lit",
      key !== undefined && [ganttKey, ganttFrom, ganttTo].includes(key),
    );
  }
}

/** 막대 Button 안에, 강조할 동안만 그린다. */
export function GanttSpotlight({
  bar,
  itemKey,
}: {
  bar: RefObject<HTMLElement | null>;
  itemKey: string;
}) {
  useLayoutEffect(() => {
    const table = bar.current?.closest(TABLE);
    if (!table) return;
    const keys = shown.get(table) ?? [];
    shown.set(table, keys);
    const paint = () => {
      table.toggleAttribute("data-gantt-active", keys.length > 0);
      light(table, keys.at(-1));
    };
    keys.push(itemKey);
    paint();
    return () => {
      keys.splice(keys.lastIndexOf(itemKey), 1);
      paint();
    };
  }, [bar, itemKey]);
  return null;
}

/** 새로 그린 칸 (스크롤 · 가로 이동) 의 막대 · 의존선에 지금 강조를 잇는다. */
export function relightGanttCell(cell: Element | null | undefined) {
  const table = cell?.closest(TABLE);
  const keys = table && shown.get(table);
  if (cell && keys?.length) light(cell, keys.at(-1));
}

/** 스크롤이 이만큼의 프레임 동안 없으면 초점이 부른 스크롤이 끝난 것으로 본다. */
const QUIET_FRAMES = 3;

/**
 * 키보드로 화면 밖 막대에 가면 RAC 이 툴팁을 열고 막대를 화면 안으로 스크롤하는데, 그 스크롤이 막 연 툴팁을 닫는다
 * (`useCloseOnScroll`). 스크롤이 멎으면 RAC 의 상태로 한 번 다시 연다 — 자리도 멎은 뒤의 자리다. 초점이 온 직후의 스크롤만
 * 해당한다: 그 뒤의 스크롤 · Escape · 누르기에 닫히는 것은 RAC 그대로다. 막대 Button 안에, 키보드 초점이 있는 동안만 그린다.
 */
export function GanttFocusTooltip({
  bar,
}: {
  bar: RefObject<HTMLElement | null>;
}) {
  const state = useContext(TooltipTriggerStateContext);
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  });
  useLayoutEffect(() => {
    let scrolled = false;
    let quiet = 0;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("scroll", onScroll, true);
      for (const type of INPUT) document.removeEventListener(type, stop, true);
    };
    const onScroll = ({ target }: Event) => {
      if (!bar.current || !(target as Node).contains(bar.current)) return;
      scrolled = true;
      quiet = 0;
    };
    const tick = () => {
      if (++quiet <= QUIET_FRAMES) {
        frame = requestAnimationFrame(tick);
        return;
      }
      stop();
      if (scrolled && !latest.current?.isOpen) latest.current?.open(true);
    };
    document.addEventListener("scroll", onScroll, true);
    for (const type of INPUT) document.addEventListener(type, stop, true);
    frame = requestAnimationFrame(tick);
    return stop;
  }, [bar]);
  return null;
}
/** 방문자가 무엇이든 하면 다시 열지 않는다. */
const INPUT = ["keydown", "pointerdown", "wheel", "touchmove"] as const;
