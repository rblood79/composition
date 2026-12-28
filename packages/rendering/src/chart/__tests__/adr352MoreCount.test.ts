// ADR-352 — 자리가 없어 빠진 항목 수 「+N」: 줄 목록 · 이름 목록 · 낱말.
import { describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { CHART_DEFAULT_METRICS } from "../metrics";
import { getChartDescriptor } from "../authoring";
import { loadChartFamily } from "../families/registry";
import { moreByAxis } from "../families/shapes";
import { approxTextWidth } from "../scales";
import { CHART_FAMILY_OF } from "../types";
import type { ChartRow, ChartScene, TextMark } from "../types";

const SMALL = { width: 320, height: 180 };
const draw = async (
  chartType: keyof typeof CHART_FAMILY_OF,
  size = SMALL,
  props: Record<string, unknown> = {},
  rowsOf: (rows: readonly ChartRow[]) => readonly ChartRow[] = (r) => r,
): Promise<ChartScene> => {
  const family = await loadChartFamily(CHART_FAMILY_OF[chartType]);
  const row = getChartDescriptor(chartType);
  return computeChartScene(
    {
      ...row.defaults,
      ...row.initial,
      ...family.sampleProps(chartType),
      chartType,
      showTooltip: true,
      ...props,
    } as never,
    rowsOf(family.sample(chartType)) as never,
    size,
    CHART_DEFAULT_METRICS,
  );
};
const box = (m: TextMark) => {
  const fs = CHART_DEFAULT_METRICS.fontSize * (m.fontScale ?? 1);
  const w = approxTextWidth(m.text, fs);
  const x =
    m.anchor === "end" ? m.x - w : m.anchor === "middle" ? m.x - w / 2 : m.x;
  return { x, y: m.y - fs / 2, r: x + w, b: m.y + fs / 2 };
};
const textsOf = (s: ChartScene) => [
  ...s.marks.filter((m): m is TextMark => m.kind === "text"),
  ...s.axes.flatMap((a) => a.ticks),
];
const moreOf = (s: ChartScene) =>
  textsOf(s).filter((m) => m.role === "tick" && /^\+\d+$/.test(m.text));

/** 「+N」 이 하나 · 진단과 같은 수 · 차트 안 · 다른 글자와 겹치지 않는다. */
const expectMore = (scene: ChartScene) => {
  const message = scene.diagnostics?.find(
    (d) => d.code === "budget.rowsTruncated",
  )?.message;
  const rows = /showing (\d+) of (\d+)/.exec(message ?? "");
  const missing = rows
    ? Number(rows[2]) - Number(rows[1])
    : Number(/^(\d+) words/.exec(message ?? "")?.[1]);
  const more = moreOf(scene);
  expect(more.map((m) => m.text)).toEqual([`+${missing}`]);
  const a = box(more[0]!);
  expect(a.x).toBeGreaterThanOrEqual(0);
  expect(a.y).toBeGreaterThanOrEqual(0);
  expect(a.r).toBeLessThanOrEqual(scene.size.width);
  expect(a.b).toBeLessThanOrEqual(scene.size.height);
  for (const text of textsOf(scene)) {
    if (text === more[0]) continue;
    const b = box(text);
    const apart = a.r <= b.x || b.r <= a.x || a.b <= b.y || b.b <= a.y;
    expect(apart, `${more[0]!.text} ↔ ${text.text}`).toBe(true);
  }
  return missing;
};

/** 표본 행을 늘린다 — 이름 칸 (`field`) 만 새 값으로. */
const grow = (field: string, times: number) => (rows: readonly ChartRow[]) =>
  Array.from({ length: times }, (_, i) =>
    rows.map((row) => ({ ...row, [field]: `${String(row[field])} ${i}` })),
  ).flat();
const nameField = async (type: keyof typeof CHART_FAMILY_OF) => {
  const p = (await loadChartFamily(CHART_FAMILY_OF[type])).sampleProps(
    type,
  ) as Record<string, unknown>;
  return String(p.dimension ?? p.color);
};

describe("「+N」", () => {
  it.each(["barList", "segmented", "wordCloud", "dumbbell"] as const)(
    "%s — 표본이 320×180 에서 넘치면 하나, 640×360 에서는 없다",
    async (type) => {
      // (이름이 옆인 새 Bar List 는 작은 상자에도 다 든다 — 두 줄짜리로 본다.)
      const own =
        type === "barList" ? { itemLabelPosition: "top" as const } : {};
      expect(expectMore(await draw(type, SMALL, own))).toBeGreaterThan(0);
      expect(
        moreOf(await draw(type, { width: 640, height: 360 }, own)),
      ).toEqual([]);
    },
  );

  it.each([
    ["bullet", { independent: true }],
    ["bullet", { independent: false }],
    ["lollipop", { orientation: "horizontal" }],
    ["waterfall", { orientation: "horizontal" }],
    ["beeswarm", {}],
    ["ridgeline", {}],
  ] as const)("%s %o — 줄이 넘치면 하나", async (type, props) => {
    const field = await nameField(type);
    const scene = await draw(type, SMALL, props, grow(field, 12));
    expect(expectMore(scene)).toBeGreaterThan(0);
  });

  it.each(["top", "start", "end", "bottom", "none"])(
    "Bar List 이름 자리 %s",
    async (itemLabelPosition) => {
      for (const itemValuePosition of ["start", "end", "bottom"])
        for (const height of [90, 120, 150, 180])
          expectMore(
            await draw(
              "barList",
              { width: 320, height },
              { itemLabelPosition, itemValuePosition, showValueLabels: true },
              grow(await nameField("barList"), 4),
            ),
          );
    },
  );

  it("Bar List 이름 없음 — 항목이 글자 줄보다 낮아도 자리를 낸다", async () => {
    for (let height = 60; height <= 98; height += 2) {
      const scene = await draw(
        "barList",
        { width: 320, height },
        { itemLabelPosition: "none" },
      );
      if (scene.diagnostics?.length) expectMore(scene);
    }
  });

  it.each(["bullet", "dumbbell"] as const)(
    "%s — 긴 이름은 이름 열에서 말줄임한다",
    async (type) => {
      const field = await nameField(type);
      const scene = await draw(type, SMALL, {}, (rows) =>
        grow(
          field,
          6,
        )(rows).map((row, i) => ({
          ...row,
          [field]: `Squadron maintenance unit ${i}`,
        })),
      );
      expectMore(scene);
      const names = textsOf(scene).filter((m) => m.text.startsWith("Squadron"));
      expect(names.length).toBeGreaterThan(0);
      for (const name of names) expect(box(name).x).toBeGreaterThanOrEqual(0);
    },
  );

  it.each(["top", "bottom", "left", "right"])(
    "Segmented 목록 자리 %s (한 열 · 두 열)",
    async (legendPosition) => {
      for (const width of [320, 520])
        for (const height of [140, 160, 180, 200])
          expectMore(
            await draw(
              "segmented",
              { width, height },
              { legendPosition },
              grow(await nameField("segmented"), 4),
            ),
          );
    },
  );

  it("Segmented 목록을 끄면 빠진 것이 없다", async () => {
    expect(
      moreOf(await draw("segmented", SMALL, { showLegend: false })),
    ).toEqual([]);
  });

  it("Word Cloud — 구석이 다 차면 자리를 비우고 다시 놓고, 상한 밖 낱말도 센다", async () => {
    const field = await nameField("wordCloud");
    for (const size of [SMALL, { width: 480, height: 300 }]) {
      const scene = await draw("wordCloud", size, {}, grow(field, 20));
      const words = scene.marks.filter(
        (m) => m.kind === "text" && m.role === "value",
      ).length;
      const total = (await loadChartFamily("network")).sample(
        "wordCloud",
      ).length;
      const more = moreOf(scene);
      expect(more.map((m) => m.text)).toEqual([`+${total * 20 - words}`]);
      const a = box(more[0]!);
      for (const t of scene.targets) {
        const r = t.rect!;
        expect(
          a.r <= r.x || r.x + r.w <= a.x || a.b <= r.y || r.y + r.h <= a.y,
        ).toBe(true);
      }
    }
  });

  it("축 첫 눈금이 이름 열로 넘어오면 왼쪽으로 비키고, 자리가 없으면 그 눈금을 뺀다", () => {
    const tick = (x: number, text: string): TextMark => ({
      kind: "text",
      x,
      y: 10,
      text,
      anchor: "middle",
      baseline: "middle",
      role: "tick",
    });
    const wide = [tick(66, "$40,000"), tick(200, "$80,000")];
    const [moved] = moreByAxis(3, wide, [0, 60], 12);
    expect(moved!.x).toBeLessThan(60);
    expect(wide).toHaveLength(2);
    const tight = [tick(40, "$40,000,000"), tick(200, "$80,000,000")];
    expect(moreByAxis(12, tight, [0, 34], 12)[0]!.x).toBe(34);
    expect(tight).toHaveLength(1);
  });
});
