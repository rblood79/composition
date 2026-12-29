import { describe, expect, it } from "vitest";

import { getSkiaPrimitive, getSkiaPrimitiveMode } from "./catalogPaintFixture";
import type { FixtureVisual as ComponentVisualRule } from "./fixtureVisual";
import type { Shape, SizeSpec } from "../../types";
import { calendarCellHeight } from "../utils/calendarCell";

/**
 * ADR-912 (A/2D) CalendarGrid value — `calendar_month_grid` escape 회귀 게이트.
 *
 * CalendarGrid catalog 발효(calendar_month_grid replace) 후 Skia 시각 불변식 검증:
 *   요일 헤더 7 text + 날짜 셀 text(totalDays) + today circle dot 를 자체 생성(nav 없음).
 *
 * **calendar_grid(Calendar 부모, nav 포함)와 다른 점**: nav(chevron + 월/년 title) 미생성 —
 *   nav 는 CalendarHeader 자식(inline_icon_text)이 담당. 좌표 = CalendarGrid.spec.ts:132-233 1:1.
 *
 * 좌표: cellSize=iconSize+4, weekdayY=cellSize/2, gridStartY=cellSize,
 *   day x=col*(cellSize+gap), y=gridStartY+row*(cellSize+gap)+cellSize/2,
 *   today circle x=cellCenter, y=cy+cellSize/2-5 (the rule's `::after`: 6px, bottom 2px), radius:3.
 */

// CalendarGrid rule.sizes.M 미러 (iconSize 26 / gap 6 → cellSize 30).
const sizeMd: SizeSpec = {
  height: 0,
  iconSize: 26,
  gap: 6,
  paddingX: 0,
  paddingY: 0,
  fontSize: "{typography.text-sm}" as never,
  borderRadius: "{radius.none}" as never,
};

// CalendarGrid rule.variants.default 미러 (text neutral / transparent fill).
const visual: ComponentVisualRule = {
  fill: {
    default: {
      base: "{color.transparent}" as never,
      hover: "{color.transparent}" as never,
      pressed: "{color.transparent}" as never,
    },
  },
  text: "{color.neutral}" as never,
  border: "{color.transparent}" as never,
} as ComponentVisualRule;

const draw = getSkiaPrimitive("calendar_month_grid")!;

function texts(shapes: Shape[]): Shape[] {
  return shapes.filter((s) => s.type === "text");
}
function circles(shapes: Shape[]): Shape[] {
  return shapes.filter((s) => s.type === "circle");
}

describe("skiaPrimitive 'calendar_month_grid' — CalendarGrid value-fill (ADR-912 A/2D)", () => {
  it("registry 에 replace 모드로 등록 (2D grid box 자체 생성, buildCatalogShapes box 대체)", () => {
    expect(draw).toBeDefined();
    expect(getSkiaPrimitiveMode("calendar_month_grid")).toBe("replace");
  });

  it("nav 미생성 — chevron icon_font / nav title 없음 (calendar_grid 부모와 차이)", () => {
    const shapes = draw({
      props: { dayOffset: 1, totalDays: 31 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    // calendar_grid(부모)는 icon_font(chevron-left/right) 2개를 생성하지만 calendar_month_grid 는 0.
    expect(shapes.filter((s) => s.type === "icon_font")).toHaveLength(0);
  });

  it("요일 헤더 7 text + 날짜 셀 31 text (totalDays=31, today 미표시)", () => {
    const shapes = draw({
      props: { dayOffset: 1, totalDays: 31 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    // weekday 7 + day 31 = 38 text.
    expect(texts(shapes)).toHaveLength(38);
    // today 미표시(defaultToday 미설정) → circle 0.
    expect(circles(shapes)).toHaveLength(0);
  });

  it("defaultToday=true + todayDate → today circle dot 1개 (radius 3 accent)", () => {
    const shapes = draw({
      props: {
        dayOffset: 1,
        totalDays: 31,
        defaultToday: true,
        todayDate: 15,
      },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    const c = circles(shapes);
    expect(c).toHaveLength(1);
    expect((c[0] as { radius?: number }).radius).toBe(3);
    expect((c[0] as { fill?: string }).fill).toBe("{color.accent}");
    // (the Calendar rule's `[data-today]::after` — 6px across, 2px above the cell's bottom:
    //  the dot's center is 5 above it. cellSize 30 → the day's cy + 15 − 5.)
    const day15 = texts(shapes).find(
      (t) => (t as { text?: string }).text === "15",
    ) as { y: number };
    expect((c[0] as { y?: number }).y).toBe(day15.y + 10);
  });

  it("요일 헤더 y = cellSize/2 (cellSize=iconSize+4=30 → weekdayY=15)", () => {
    const shapes = draw({
      props: { dayOffset: 1, totalDays: 31 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    // 첫 7 text 가 요일 헤더 (y=15 모두 동일).
    const weekdayTexts = texts(shapes).slice(0, 7);
    weekdayTexts.forEach((t) => {
      expect((t as { y?: number }).y).toBe(15);
    });
  });

  it("날짜 셀 좌표 = DOM 셀 모델 1:1 (cellBox=cellSize+4, day 1 dayOffset=1 → col=1 row=0)", () => {
    const shapes = draw({
      props: { dayOffset: 1, totalDays: 31 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    // ADR-151 B1 (2026-07-16): gap 모델 → DOM `td { padding: 2px }` 셀 모델.
    //   cellBox = cellSize + CELL_PAD*2 = 34. day 1: idx=0+1=1 → col=1, row=0.
    //   cellLeft = 1*34 + 2 = 36. gridStartY=cellSize=30. cy = 30 + 0*34 + 2 + 30/2 = 47.
    const day1 = texts(shapes).find(
      (t) => (t as { text?: string }).text === "1",
    );
    expect(day1).toBeDefined();
    expect((day1 as { x?: number }).x).toBe(36);
    expect((day1 as { y?: number }).y).toBe(47);
  });

  it("today 날짜 text 도 다른 날과 같은 굵기 400 — rule · S2 에 오늘 굵기는 없다 (점이 표시)", () => {
    const shapes = draw({
      props: {
        dayOffset: 1,
        totalDays: 31,
        defaultToday: true,
        todayDate: 15,
      },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    const day15 = texts(shapes).find(
      (t) => (t as { text?: string }).text === "15",
    );
    const day14 = texts(shapes).find(
      (t) => (t as { text?: string }).text === "14",
    );
    expect((day15 as { fontWeight?: number }).fontWeight).toBe(400);
    expect((day14 as { fontWeight?: number }).fontWeight).toBe(400);
  });

  it("날짜 text 색 = rule visual.text (neutral), 요일 = neutral-subdued", () => {
    const shapes = draw({
      props: { dayOffset: 1, totalDays: 31 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    const weekday0 = texts(shapes)[0];
    const day1 = texts(shapes).find(
      (t) => (t as { text?: string }).text === "1",
    );
    expect((weekday0 as { fill?: string }).fill).toBe(
      "{color.neutral-subdued}",
    );
    expect((day1 as { fill?: string }).fill).toBe("{color.neutral}");
  });

  it("28일 월(dayOffset=0, totalDays=28) — 날짜 셀 28 text", () => {
    const shapes = draw({
      props: { dayOffset: 0, totalDays: 28 },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    // weekday 7 + day 28 = 35 text.
    expect(texts(shapes)).toHaveLength(35);
  });

  it("S2 firstDayOfWeek — `_weekStart` (Sunday = 0) rotates the weekday header and the day columns", () => {
    const shapes = draw({
      // The week starts on Wednesday (3); the grid shows the current month.
      props: { _weekStart: 3, locale: "en-US" },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
    const header = texts(shapes)
      .slice(0, 7)
      .map((shape) => (shape as { text?: string }).text);
    expect(header).toEqual(["Wed", "Thu", "Fri", "Sat", "Sun", "Mon", "Tue"]);
    // Day 1's column counts from Wednesday: x = column × cellBox (34) + CELL_PAD (2).
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
    const day1 = texts(shapes).find(
      (shape) => (shape as { text?: string }).text === "1",
    ) as { x?: number };
    expect(day1.x).toBe(((first - 3 + 7) % 7) * 34 + 2);
  });
});

describe("ADR-344 — 선택 칸의 면 · 글자 · 오늘 표시는 한 쌍이다", () => {
  const grid = (invalid: boolean) =>
    JSON.stringify({
      weekdays: ["S", "M", "T", "W", "T", "F", "S"],
      rows: [["1", "2", "3", "4", "5", "6", "7"]],
      today: [0, 2],
      selected: [[0, 2, "selected"]],
      ...(invalid && { invalid: true as const }),
    });
  const run = (invalid: boolean, extra: Record<string, unknown> = {}) =>
    draw({
      props: { _calendarGrid: grid(invalid), defaultToday: true, ...extra },
      size: sizeMd,
      visual,
      style: undefined,
    })!;
  const fillOfDay = (shapes: Shape[], day: string) =>
    (
      texts(shapes).find((s) => (s as { text?: string }).text === day) as {
        fill?: string;
      }
    ).fill;
  const filledCircle = (shapes: Shape[]) =>
    (circles(shapes).find((s) => (s as { radius?: number }).radius !== 3) ??
      {}) as { fill?: string };
  const todayDot = (shapes: Shape[]) =>
    (circles(shapes).find((s) => (s as { radius?: number }).radius === 3) ??
      {}) as { fill?: string };

  it("규칙 값이 없는 폴백도 버튼 계열 역할이다 (accent-fill · on-accent-fill)", () => {
    const shapes = run(false);
    expect(filledCircle(shapes).fill).toBe("{color.accent-fill}");
    expect(fillOfDay(shapes, "3")).toBe("{color.on-accent-fill}");
    expect(todayDot(shapes).fill).toBe("{color.on-accent-fill}");
  });

  it("invalid 는 negative-fill 면 위의 on-negative — 오늘 표시도 같다", () => {
    const shapes = run(true);
    expect(filledCircle(shapes).fill).toBe("{color.negative-fill}");
    expect(fillOfDay(shapes, "3")).toBe("{color.on-negative}");
    expect(todayDot(shapes).fill).toBe("{color.on-negative}");
  });

  it("규칙이 읽어 준 값이 있으면 그것을 쓴다 — invalid 는 invalid 쌍", () => {
    const paint = {
      _selectedFill: "#111111",
      _selectedText: "#222222",
      _selectedTodayDot: "#333333",
      _invalidFill: "#444444",
      _invalidText: "#555555",
      _invalidTodayDot: "#666666",
    };
    const ok = run(false, paint);
    expect(filledCircle(ok).fill).toBe("#111111");
    expect(fillOfDay(ok, "3")).toBe("#222222");
    expect(todayDot(ok).fill).toBe("#333333");
    const bad = run(true, paint);
    expect(filledCircle(bad).fill).toBe("#444444");
    expect(fillOfDay(bad, "3")).toBe("#555555");
    expect(todayDot(bad).fill).toBe("#666666");
  });
});

describe("칸이 글자 줄보다 좁은 달력", () => {
  const model = {
    weekdays: ["S", "M", "T", "W", "T", "F", "S"],
    rows: [
      ["1", "2", "3", "4", "5", "6", "7"],
      ["8", "9", "10", "11", "12", "13", "14"],
    ],
    selected: [[0, 1, "selected"]],
  };
  const run = (width: number) =>
    draw({
      props: { _calendarGrid: JSON.stringify(model), _containerWidth: width },
      size: { iconSize: 26, fontSize: 14, height: 0 } as never,
      visual,
      paint: {} as never,
      style: {},
    } as never)!;
  const dayY = (shapes: Shape[], day: string) =>
    (
      shapes.find(
        (shape) => shape.type === "text" && shape.text === day,
      ) as unknown as { y: number }
    ).y;

  it("날짜 줄은 글자 줄 높이보다 붙지 않고, 배치와 같은 간격으로 선다", () => {
    const line = calendarCellHeight(0);
    expect(line).toBeGreaterThan(110 / 7 - 4);
    const narrow = run(110);
    expect(dayY(narrow, "8") - dayY(narrow, "1")).toBeCloseTo(line + 4);
    // (넓으면 칸은 정사각형 그대로다.)
    const wide = run(238);
    expect(dayY(wide, "8") - dayY(wide, "1")).toBeCloseTo(34);
  });

  it("좁은 칸의 선택 면은 칸 폭 × 줄 높이의 알약이다", () => {
    const pill = run(110).find((shape) => shape.type === "roundRect") as
      { width: number; height: number } | undefined;
    expect(pill!.width).toBeCloseTo(110 / 7 - 4);
    expect(pill!.height).toBe(calendarCellHeight(0));
    expect(circles(run(238)).length).toBe(1);
  });
});
