import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = (file: string) =>
  readFileSync(resolve(__dirname, "..", file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/.*$/gm, "");

describe("ADR-323 G5 일정 끌기와 키보드 조작의 경계", () => {
  it("포인터 helper는 키 handler를 요소에 넘기지 않고 끄는 동안 문서의 Escape만 받는다", () => {
    const drag = source("scheduleDrag.ts");
    expect(drag).toContain("moveProps.onPointerDown");
    expect(drag).not.toMatch(/\.\.\.moveProps|onKeyDown|onKeyUp/);
    expect(
      [...drag.matchAll(/event\.key\s*!==\s*"([^"]+)"/g)].map((m) => m[1]),
    ).toEqual(["Escape"]);
    expect(drag).toContain('addEventListener("keydown", escape, true)');
    expect(drag).toContain('removeEventListener("keydown", escape, true)');
  });
  it("일정과 빈 시간 칸은 포인터를 지원하고 키보드용 새 격자 역할을 만들지 않는다", () => {
    const parts =
      source("eventCalendarDrag.components.tsx") +
      source("eventCalendarTimeGrid.components.tsx");
    expect(parts).not.toMatch(
      /\brole=|tabIndex|onKeyDown|onKeyUp|aria-selected/,
    );
    expect(parts).toMatch(/<Button\b/);
    expect(parts).toMatch(/<Group\b/);
    expect(parts.match(/aria-hidden="true"/g)).toHaveLength(1);
  });
  it("Gantt의 편집과 시간축 탐색은 RAC가 맡고, Ctrl/Cmd wheel은 확대하고 세로 wheel은 Table에 남긴다", () => {
    const gantt = source("tableTimelineColumn.components.tsx");
    const controls = source("ganttTaskEditorOrigin.components.tsx");
    const gesture = source("tableTimelineGesture.ts");
    // The baseline graphic has an accessible image role. DOM queries may also use role selectors.
    const nav = source("ganttNavigation.components.tsx");
    expect(gantt + controls + gesture + nav).not.toMatch(
      /\srole\s*=\s*(?!["']img["'])|tabIndex|onKeyDown|onKeyUp|aria-selected/,
    );
    expect(gantt).toMatch(
      /if\s*\(event.ctrlKey\s*\|\|\s*event.metaKey\)\s*\{\s*const zoom = tableTimelineZoomStep/,
    );
    expect(gantt).toMatch(
      /!dx\s*\|\|\s*\(!event.shiftKey && Math.abs\(dx\) < Math.abs\(event.deltaY\)\)\s*\)\s*return/,
    );
    expect(gantt).toContain('removeEventListener("wheel"');
    expect(gesture).toContain("useScheduleDrag");
    expect(controls).toContain("draw(context)");
  });
});
