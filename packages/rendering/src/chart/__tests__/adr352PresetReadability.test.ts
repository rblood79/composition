// ADR-352 G-Visual — P1 실패 수리: 누적 틈 · 증감색 · 반원 눈금 · 주말 · 0 선 · 큰 상자 배율 · 낮은 상자의 띠.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { CHART_DEFAULT_METRICS } from "../metrics";
import { chartPresetPatch, getChartDescriptor } from "../authoring";
import { loadChartFamily } from "../families/registry";
import { roomScale } from "../families/shapes";
import { stackSegmentBox } from "../marks/bar";
import type { ChartScene, LineMark, PathMark, TextMark } from "../types";

type FamilyId = Parameters<typeof loadChartFamily>[0];
const draw = async (
  familyId: FamilyId,
  chartType: string,
  presetId = "default",
  size = { width: 640, height: 360 },
): Promise<ChartScene> => {
  const family = await loadChartFamily(familyId);
  const row = getChartDescriptor(chartType as never);
  const base = {
    ...row.defaults,
    ...row.initial,
    ...family.sampleProps?.(chartType as never),
    chartType,
    showTooltip: true,
  };
  const preset = row.presets.find((p) => p.id === presetId);
  return computeChartScene(
    { ...base, ...(preset ? chartPresetPatch(preset, base) : {}) } as never,
    family.sample(chartType as never) as never,
    size,
    CHART_DEFAULT_METRICS,
  );
};
const lines = (s: ChartScene) =>
  s.marks.filter((m): m is LineMark => m.kind === "line");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");

describe("누적 칸 사이 틈", () => {
  const extent = { lo: 10, hi: 110 };
  const v = (y: number, h: number, zero: number) =>
    stackSegmentBox({ x: 0, y, w: 20, h }, extent, "vertical", zero);
  it("양수 — 안쪽 칸의 위를 2px 줄이고, 바깥 끝 칸과 얇은 칸은 그대로다", () => {
    expect(v(60, 50, 110)).toMatchObject({ y: 62, h: 48 });
    expect(v(10, 50, 110)).toMatchObject({ y: 10, h: 50 });
    expect(v(60, 2, 110)).toMatchObject({ y: 60, h: 2 });
  });
  it("음수 — 0 선은 그대로 두고 안쪽 칸의 아래를 줄인다 (바깥 칸이 얇아도 틈이 있다)", () => {
    expect(v(10, 98, 10)).toMatchObject({ y: 10, h: 96 });
    expect(v(108, 2, 10)).toMatchObject({ y: 108, h: 2 });
  });
  it("가로 — 양수는 오른쪽, 음수는 왼쪽", () => {
    const h = (x: number, w: number, zero: number) =>
      stackSegmentBox({ x, y: 0, w, h: 20 }, extent, "horizontal", zero);
    expect(h(10, 40, 10)).toMatchObject({ x: 10, w: 38 });
    expect(h(60, 50, 110)).toMatchObject({ x: 62, w: 48 });
  });
  it("쌓지 않는 막대는 그대로다", () => {
    const box = { x: 0, y: 60, w: 20, h: 50 };
    expect(stackSegmentBox(box, undefined, "vertical", 110)).toBe(box);
  });
});

describe("종류별 읽기", () => {
  it("slope — 강조는 accent, 나머지는 오름 · 내림 색이고 툴팁 견본도 같다", async () => {
    const scene = await draw("category", "slope");
    const drawn = lines(scene).filter((m) => m.brighten);
    expect(drawn.length).toBeGreaterThan(1);
    for (const m of drawn)
      expect(m.paint).toBe(
        m.width === 2.8 ? "accent" : m.y2 > m.y1 ? "negative" : "positive",
      );
    const swatches = scene.targets.flatMap((t) => t.entries);
    expect(
      swatches.some((e) => e && "paint" in e && e.paint === "negative"),
    ).toBe(true);
  });

  it("gauge semi — 옅게 → 진하게 가는 반원 눈금", async () => {
    const lit = lines(await draw("kpi", "gauge", "semi")).filter(
      (m) => m.paint === "accent",
    );
    expect(lit.length).toBeGreaterThan(10);
    expect(lit[0]!.opacity).toBeLessThan(lit.at(-1)!.opacity!);
    expect(lit.at(-1)!.opacity).toBeLessThanOrEqual(1);
  });

  it("calendar monday — 일곱 요일 이름과 옅은 주말", async () => {
    const scene = await draw("matrix", "calendar", "monday");
    const days = texts(scene).filter(
      (t) => t.anchor === "end" && !/^(Less|More)$/.test(t.text),
    );
    expect(days.map((t) => t.text)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(paths(scene).some((m) => (m.fillOpacity ?? 1) < 1)).toBe(true);
    const sunday = await draw("matrix", "calendar");
    expect(paths(sunday).every((m) => (m.fillOpacity ?? 1) === 1)).toBe(true);
  });

  it("sonar — 0 선이 막대의 두 방향이 만나는 자리에 있다", async () => {
    const scene = await draw("category", "sonar");
    const zero = lines(scene).find((m) => m.role === "axis")!;
    expect(zero.y1).toBe(zero.y2);
    expect(scene.targets[0]!.y).toBe(zero.y1);
  });

  it("skyline strip — 320×180 에서는 띠를 빼고 640×360 에서는 둔다", async () => {
    const strip = async (width: number, height: number) =>
      texts(await draw("category", "skyline", "strip", { width, height })).some(
        (t) => t.text === "Front ÷ back",
      );
    expect(await strip(640, 360)).toBe(true);
    expect(await strip(320, 180)).toBe(false);
  });
});

describe("큰 상자 배율", () => {
  it("640×360 까지는 1, 그 위는 좁은 쪽 비율", () => {
    expect(roomScale({ w: 640, h: 360 })).toBe(1);
    expect(roomScale({ w: 320, h: 180 })).toBe(1);
    expect(roomScale({ w: 1920, h: 720 })).toBe(2);
  });

  it.each([
    ["kpi", "gauge"],
    ["category", "barList"],
    ["category", "segmented"],
    ["network", "wordCloud"],
  ] as const)("%s %s — 글자가 삽입 크기에서 커진다", async (family, type) => {
    const largest = (s: ChartScene) =>
      Math.max(...texts(s).map((t) => t.fontScale ?? 1));
    const small = await draw(family, type);
    const big = await draw(family, type, "default", {
      width: 1920,
      height: 1080,
    });
    expect(largest(big)).toBeGreaterThan(largest(small) * 2);
  });
});
