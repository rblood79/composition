import { useLayoutEffect, type RefObject } from "react";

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
