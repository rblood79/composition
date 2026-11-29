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
  it("Gantt의 편집과 시간축 탐색은 RAC가 맡고, 확대 wheel은 Ctrl/Cmd에서만 페이지를 막는다", () => {
    const gantt = source("tableTimelineColumn.components.tsx");
    const controls = source("tableTimelineControls.components.tsx");
    const gesture = source("tableTimelineGesture.ts");
    expect(gantt + controls + gesture).not.toMatch(
      /\brole=|tabIndex|onKeyDown|onKeyUp|aria-selected/,
    );
    expect(gantt).toMatch(
      /if\s*\(!event.ctrlKey\s*&&\s*!event.metaKey\)\s*return/,
    );
    expect(gantt).toContain('removeEventListener("wheel"');
    expect(gesture).toContain("useScheduleDrag");
    expect(controls).toMatch(/<Dialog\b/);
  });
});
