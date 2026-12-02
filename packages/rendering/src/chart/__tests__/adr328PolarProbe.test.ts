/**
 * ADR-328 G0 — 극좌표 프로브 (본문 F4 · F9 · F10 · F11): radial 세 종류가 같은 행 · 같은 상자에서 좌표 (그림 영역 ·
 * 축 mark) 를 같이 쓰는가, 그리고 그대로 겹치면 어긋나는 곳 (각도 배치 · 값 범위 · 대상 id) 을 수치로 고정한다.
 * Phase 1 이 뒤의 셋을 묶음 규칙으로 맞춘다 — 그때 이 파일의 「어긋남」 기대 값은 레이어 없는 scene 의 사실로 남는다 (HC1).
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { radialAngles, radialColumnWindows } from "../families/category/radial";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

beforeAll(async () => {
  await loadChartFamily("category");
});

const SIZE = { width: 400, height: 400 };
const ROWS: ChartRow[] = Array.from({ length: 12 }, (_, k) => ({
  month: `M${k + 1}`,
  value: 10 + k * 5,
  target: 100 - k * 3,
}));
const TYPES = ["radialColumn", "radialArea", "radialScatter"] as const;

const scene = (
  chartType: (typeof TYPES)[number],
  patch: Partial<ChartProps> = {},
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor(chartType).defaults,
      chartType,
      dimension: "month",
      metric: "value",
      showLegend: false,
      showTooltip: true,
      ...patch,
    } as ChartProps,
    ROWS,
    SIZE,
    CHART_DEFAULT_METRICS,
  );

/** 축 mark — 고리 (점선 원) · 눈금 선 · 범주 이름. */
const axisMarks = (s: ChartScene): Mark[] =>
  s.marks.filter(
    (m) =>
      (m.kind === "path" && m.role === "grid") ||
      (m.kind === "line" && m.role === "grid") ||
      (m.kind === "text" && m.role === "tick"),
  );

describe("ADR-328 G0 — radial 세 종류의 좌표 공유 (F4)", () => {
  it("같은 행 · 같은 상자 — 그림 영역과 축 mark 37 개가 같다", () => {
    const [column, area, scatter] = TYPES.map((type) => scene(type));
    expect(area!.plot).toEqual(column!.plot);
    expect(scatter!.plot).toEqual(column!.plot);
    // 고리 13 (0 ~ 12) + 눈금 12 + 이름 12.
    expect(axisMarks(column!)).toHaveLength(37);
    expect(axisMarks(area!)).toEqual(axisMarks(column!));
    expect(axisMarks(scatter!)).toEqual(axisMarks(column!));
  });
});

describe("ADR-328 G0 — 그대로 겹치면 어긋나는 곳 (F9 · F10 · F11)", () => {
  it("각도 배치가 둘 — 칸 가운데 (막대) 와 범주 각도 (점) 가 반 칸 (15°) 다르다", () => {
    const [w0, w1] = radialColumnWindows(12, { start: 0, end: 360 }, false)[0]!;
    const point = radialAngles(12).angleOf(0);
    expect([(w0 + w1) / 2, point]).toEqual([15, 0]);
    // 대상 기준점도 같은 차이 — 막대 대상은 칸 가운데, 면 대상은 범주 각도.
    const cx = SIZE.width / 2;
    const column = scene("radialColumn").targets![0]!;
    const area = scene("radialArea").targets![0]!;
    expect(area.x).toBeCloseTo(cx, 1);
    expect(column.x).toBeGreaterThan(cx + 10);
  });

  it("값 범위를 scene 마다 정한다 — 값 필드가 다르면 같은 값의 반지름이 다르다", () => {
    // value 의 최대 65 · target 의 최대 100: 같은 행 M12 (value 65) 의 점 반지름이 두 범위에서 다르다.
    const own = scene("radialScatter").targets!.at(-1)!;
    const other = scene("radialScatter", { metric: "target" }).targets!.at(-1)!;
    const cx = SIZE.width / 2;
    const cy = SIZE.height / 2;
    const radius = (t: { x: number; y: number }) =>
      Math.hypot(t.x - cx, t.y - cy);
    // M12: value 65 = 범위 [0, 65] 의 끝 (바깥 반지름), target 67 = 범위 [0, 100] 의 안쪽.
    expect(radius(own)).toBeGreaterThan(radius(other) + 5);
  });

  it("대상 id 가 종류 사이에 겹친다 — 막대 · 면 둘 다 cat-k", () => {
    const ids = (type: (typeof TYPES)[number]) =>
      scene(type).targets!.map((t) => t.id);
    expect(ids("radialColumn").slice(0, 2)).toEqual(["cat-0", "cat-1"]);
    expect(ids("radialArea").slice(0, 2)).toEqual(["cat-0", "cat-1"]);
    expect(ids("radialScatter").slice(0, 2)).toEqual(["pt-0", "pt-1"]);
  });
});
