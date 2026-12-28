import { beforeAll, describe, expect, it } from "vitest";
import { computeChartScene } from "../computeChartScene";
import { createChartInitialProps, getChartDescriptor } from "../authoring";
import { loadChartFamily } from "../families/registry";
import { CHART_DEFAULT_METRICS } from "../metrics";
import { approxTextWidth } from "../scales";
import type {
  ChartRow,
  ChartScene,
  ChartType,
  PathMark,
  TextMark,
} from "../types";

/** 참조 예제와 같은 데이터 · 크기 (688px) 로 놓았을 때 드러난 것 (ADR-352 G-Visual ②). */
const SIZE = { width: 688, height: 344 };
const FONT = CHART_DEFAULT_METRICS.fontSize;
const sceneOf = (
  type: ChartType,
  props: Record<string, unknown>,
  data: ChartRow[],
  size = SIZE,
): ChartScene =>
  computeChartScene(
    { ...createChartInitialProps(type), ...props, chartType: type } as never,
    data as never,
    size,
    CHART_DEFAULT_METRICS,
  );
const ticksOf = (scene: ChartScene, axis: "x" | "y") =>
  scene.axes.find((a) => a.axis === axis)!.ticks;
const insideX = (t: TextMark, width: number) => {
  const half = approxTextWidth(t.text, FONT) / 2;
  return t.x - half >= -0.01 && t.x + half <= width + 0.01;
};
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

describe("100% 누적 — 축은 100 에서 끝난다", () => {
  // 한 범주의 몫을 더하면 100.00000000000001 이 되는 값.
  const shares = {
    Organic: [5200, 5464, 5692, 5859, 5953],
    Paid: [3300, 3199, 3077, 2938, 2787],
    Social: [1800, 2095, 2323, 2447, 2474],
    Email: [1200, 1267, 1273, 1211, 1739],
    Referral: [700, 725, 750, 775, 800],
  };
  const rows = Object.entries(shares).flatMap(([series, values]) =>
    values.map((value, i) => ({ category: `W${i + 1}`, value, series })),
  );
  it.each(["area", "bar"] as const)("%s", (type) => {
    const y = ticksOf(sceneOf(type, { stackType: "expand" }, rows), "y");
    expect(y.map((t) => Number.parseFloat(t.text)).at(-1)).toBe(100);
  });
});

it("가로 막대 — 값 축의 끝 눈금 글자가 차트 상자 안에 든다", () => {
  const rows = [4250, 3120, 2100, 1480, 960, 640].map((value, i) => ({
    category: `S${i}`,
    value,
    series: "Visits",
  }));
  const x = ticksOf(sceneOf("bar", { orientation: "horizontal" }, rows), "x");
  expect(x.at(-1)!.text).toBe("5,000");
  expect(x.filter((t) => !insideX(t, SIZE.width)).map((t) => t.text)).toEqual(
    [],
  );
});

describe("시간 축 — 어느 달의 눈금인지", () => {
  const weekly = Array.from({ length: 24 }, (_, i) => ({
    category: iso(Date.UTC(2026, 4, 18 + i * 7)),
    value: 100 + i * 10,
    series: "Organic",
  }));
  it("주 눈금 — 첫 눈금과 달이 바뀌는 눈금마다 달 이름이 있고 상자 안에 든다", () => {
    // (글자 12px 에서 주 눈금이 드는 폭 — 좁으면 달 눈금이 된다.)
    const wide = { ...SIZE, width: SIZE.width * 1.2 };
    const x = ticksOf(sceneOf("scatter", {}, weekly, wide), "x");
    const first = Math.min(...x.map((t) => t.y));
    const months = x.filter((t) => t.y > first).map((t) => t.text);
    expect(months).toEqual(["May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov"]);
    expect(x.filter((t) => !insideX(t, wide.width)).map((t) => t.text)).toEqual(
      [],
    );
  });
});

describe("calendar — 해를 넘는 1년", () => {
  beforeAll(() => loadChartFamily("matrix"));
  const scene = (from: number, days: number) => {
    const rows = Array.from({ length: days }, (_, i) => ({
      date: iso(from + i * 86_400_000),
      n: 1 + (i % 5),
    }));
    return sceneOf("calendar", { dimension: "date", metric: "n" }, rows, {
      width: 688,
      height: 141,
    });
  };
  const cellOf = (s: ChartScene) => s.targets![0].rect!.w;
  it("한 해 안의 1년과 같은 크기의 한 줄로 놓는다", () => {
    const rolling = scene(Date.UTC(2025, 10, 2), 364);
    expect(rolling.targets).toHaveLength(364);
    const rowsY = new Set(rolling.targets!.map((t) => t.y));
    expect(rowsY.size).toBe(7);
    expect(cellOf(rolling)).toBeCloseTo(
      cellOf(scene(Date.UTC(2025, 0, 5), 360)),
      0,
    );
  });
  it("1년보다 길면 해마다 한 줄 (그대로)", () => {
    const long = scene(Date.UTC(2024, 0, 15), 500);
    expect(new Set(long.targets!.map((t) => t.y)).size).toBe(14);
  });
});

it("sunburst — 맨 위 바깥 이름이 조각과 겹치지 않는다", async () => {
  await loadChartFamily("network");
  const rows = [
    { a: "Product", b: "Direct", v: 30 },
    { a: "Product", b: "Pro", v: 400 },
    { a: "Other", b: "Events", v: 300 },
    { a: "Other", b: "Licensing", v: 30 },
  ];
  const s = sceneOf(
    "sunburst",
    // (새 차트는 이름을 조각 안에 적는다 — 바깥 이름표를 고른 차트.)
    { pathFields: ["a", "b"], metric: "v", labelInside: false },
    rows,
    { width: 688, height: 512 },
  );
  const { arc } = s.targets![0];
  const label = s.marks.find(
    (m): m is TextMark => m.kind === "text" && m.text.startsWith("Direct"),
  )!;
  const outer = Math.max(...s.targets!.map((t) => t.arc?.r1 ?? 0));
  expect(label.y + FONT / 2).toBeLessThanOrEqual(arc!.cy - outer + 0.5);
  expect(label.y - FONT / 2).toBeGreaterThanOrEqual(0);
});

it("bump — 맨 아래 순위의 점과 기간 글자가 떨어져 있다", async () => {
  const family = await loadChartFamily("category");
  const s = computeChartScene(
    {
      ...getChartDescriptor("bump").defaults,
      ...family.sampleProps?.("bump"),
      chartType: "bump",
    } as never,
    family.sample("bump") as never,
    SIZE,
    CHART_DEFAULT_METRICS,
  );
  const dots = s.marks.flatMap((m) =>
    m.kind === "path" && m.brighten?.[0]?.startsWith("col-")
      ? [m.bbox!.y + m.bbox!.h]
      : [],
  );
  const text = Math.min(...ticksOf(s, "x").map((t) => t.y)) - FONT / 2;
  expect(text - Math.max(...dots)).toBeGreaterThanOrEqual(4);
});

it("radial 막대 — 농담은 방향과 상관없이 중심이 옅고 끝이 진하다", async () => {
  const rows = Array.from({ length: 8 }, (_, i) => ({ c: `C${i}`, v: 40 }));
  await loadChartFamily("category");
  for (const curvedBars of [false, true]) {
    const s = sceneOf(
      "radialColumn",
      { dimension: "c", metric: "v", color: undefined, curvedBars },
      rows,
    );
    const { cx, cy } = s.targets![0].arc!;
    const bars = s.marks.filter(
      (m): m is PathMark => m.kind === "path" && m.fillGradient !== undefined,
    );
    expect(bars).toHaveLength(8);
    for (const { fillGradient: g } of bars) {
      expect(g).toMatchObject({ shape: "radial", x1: cx, y1: cy });
      expect(g!.stops[0].opacity).toBeLessThan(g!.stops.at(-1)!.opacity);
    }
  }
});

it("skyline — 앞줄이 없으면 기간 글자가 블록 앞면 가운데에 선다", async () => {
  await loadChartFamily("category");
  const s = sceneOf(
    "skyline",
    {
      dimension: "month",
      dataMode: "columns",
      valueFields: ["revenue"],
      frontFields: undefined,
    },
    ["Jan", "Feb", "Mar"].map((month, i) => ({ month, revenue: 100 + i })),
  );
  // 계열 칠 두 면 (앞면 · 옆면) 가운데 앞면 — 왼쪽 위 꼭짓점과 오른쪽 위 꼭짓점의 높이가 같다.
  const faces = s.marks.flatMap((m) => {
    if (m.kind !== "path" || m.fillSeries === undefined) return [];
    const [x0, y0, x1, y1] = m.d.match(/-?[\d.]+/g)!.map(Number);
    return y0 === y1 ? [(x0 + x1) / 2] : [];
  });
  const labels = ticksOf(s, "x").map((t) => t.x);
  expect(faces).toHaveLength(3);
  labels.forEach((x, i) => expect(Math.abs(x - faces[i])).toBeLessThan(1));
});

it("sunburst — 가로로 안 들어가는 이름은 조각을 따라 돌려 온전히 쓴다", async () => {
  await loadChartFamily("network");
  const s = sceneOf(
    "sunburst",
    { pathFields: ["a", "b", "c"], metric: "v" },
    [
      { a: "Product", b: "Enterprise", c: "Direct", v: 300 },
      { a: "Product", b: "Starter", v: 200 },
      { a: "Partners", b: "Affiliates", v: 200 },
      { a: "Partners", b: "Resellers", c: "Global", v: 200 },
    ],
    { width: 688, height: 512 },
  );
  const texts = s.marks.filter((m): m is TextMark => m.kind === "text");
  for (const name of ["Product", "Partners", "Enterprise", "Affiliates"])
    expect(texts.map((t) => t.text)).toContain(name);
  // 거꾸로 선 글자는 없다.
  for (const t of texts) expect(Math.abs(t.angle ?? 0)).toBeLessThanOrEqual(90);
});

describe("정사각형 상자 — 옆 이름이 상자 밖으로 나가지 않는다", () => {
  const square = { width: 480, height: 480 };
  beforeAll(() => loadChartFamily("art"));
  it("radar — 넘는 이름은 줄이고 전체 이름을 title 에 둔다", () => {
    const rows = [
      "Engagement",
      "Pages/Session",
      "Session Duration",
      "Conversion",
      "Retention",
    ].map((category, i) => ({ category, value: 50 + i, series: "A" }));
    const s = sceneOf("radar", {}, rows, square);
    const names = s.axes.find((a) => a.axis === "angular")!.ticks;
    for (const t of names) {
      const w = approxTextWidth(t.text, FONT);
      if (t.anchor === "start")
        expect(t.x + w).toBeLessThanOrEqual(square.width);
      if (t.anchor === "end") expect(t.x - w).toBeGreaterThanOrEqual(0);
    }
    expect(names.map((t) => t.title ?? t.text)).toEqual(
      rows.map((r) => r.category),
    );
    expect(names[1].text).not.toBe("");
  });
  it("marimekko — 좁은 끝 열의 이름", async () => {
    await loadChartFamily("category");
    const rows = [
      ["North America", 400],
      ["Europe", 300],
      ["Middle East", 40],
    ].map(([region, revenue]) => ({ region, segment: "SMB", revenue }));
    const s = sceneOf(
      "marimekko",
      { dimension: "region", color: "segment", metric: "revenue" },
      rows as ChartRow[],
      square,
    );
    const names = s.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "legend",
    );
    expect(names.map((t) => t.text)).toContain("Middle East");
    expect(
      names.filter((t) => !insideX(t, square.width)).map((t) => t.text),
    ).toEqual([]);
  });
});

describe("독립 확인에서 나온 겹침 · 넘침", () => {
  const overlaps = (texts: TextMark[]) => {
    const boxes = texts.map((t) => {
      const w = approxTextWidth(t.text, FONT);
      const x0 =
        t.anchor === "start" ? t.x : t.anchor === "end" ? t.x - w : t.x - w / 2;
      return { text: t.text, x0, x1: x0 + w, y: t.y };
    });
    return boxes.flatMap((a, i) =>
      boxes
        .slice(i + 1)
        .filter(
          (b) => Math.abs(a.y - b.y) < FONT * 0.9 && a.x0 < b.x1 && b.x0 < a.x1,
        )
        .map((b) => `${a.text} × ${b.text}`),
    );
  };

  it.each([400, 480])(
    "가로 막대 %i — 큰 숫자 눈금이 겹치지 않는다",
    (width) => {
      const rows = [10_000_000, 7_350_000, 990_000].map((value, i) => ({
        category: `S${i}`,
        value,
        series: "Visits",
      }));
      const x = ticksOf(
        sceneOf("bar", { orientation: "horizontal" }, rows, {
          width,
          height: 260,
        }),
        "x",
      );
      expect(overlaps(x)).toEqual([]);
      expect(x.at(-1)!.text).toBe("10,000,000");
    },
  );

  it("가로 막대 — 음수까지 걸친 축은 양 끝 숫자를 남긴다", () => {
    const rows = [9_500_000, -8_200_000].map((value, i) => ({
      category: `S${i}`,
      value,
      series: "Visits",
    }));
    const x = ticksOf(
      sceneOf("bar", { orientation: "horizontal" }, rows, {
        width: 480,
        height: 260,
      }),
      "x",
    );
    expect(overlaps(x)).toEqual([]);
    expect([x[0].text, x.at(-1)!.text]).toEqual(["-10,000,000", "10,000,000"]);
  });

  it("sunburst — 꼭대기 양옆의 바깥 이름이 포개지지 않는다", async () => {
    await loadChartFamily("network");
    const rows = [
      ["Alpha", "Analytics Platform Suite", 4.5],
      ["Alpha", "Payments", 24],
      ["Beta", "Messaging", 19.5],
      ["Beta", "Edge Gateway Service", 4],
      ["Gamma", "Consulting", 23],
      ["Gamma", "Support", 20.5],
      ["Delta", "Customer Success Operations", 4.5],
    ].map(([a, b, v]) => ({ a, b, v }));
    const s = sceneOf(
      "sunburst",
      { pathFields: ["a", "b"], metric: "v", labelInside: false },
      rows as ChartRow[],
      { width: 640, height: 480 },
    );
    const outside = s.marks.filter(
      (m): m is TextMark => m.kind === "text" && m.text.includes("%"),
    );
    expect(overlaps(outside)).toEqual([]);
    expect(outside.some((t) => t.text.startsWith("Analytics"))).toBe(true);
    expect(outside.some((t) => t.text.startsWith("Customer"))).toBe(true);
  });

  it("radar · marimekko — 긴 한글 이름도 상자 안에 든다 (한글 1em)", async () => {
    await loadChartFamily("category");
    const names = [
      "가동률",
      "평균 정비 소요 시간 지표",
      "항공전자 장비 고장 간격 시간",
      "조종사 훈련 이수율",
      "대한민국 공군 제11전투비행단 가동 현황",
    ];
    const size = { width: 480, height: 480 };
    // 한글 0.87em · 그 밖 0.6em (Pretendard 실측) — 근사 함수와 따로 센다.
    const wide = (t: string) =>
      [...t].reduce((a, c) => a + (/[가-힣]/.test(c) ? 0.87 : 0.6), 0) * FONT;
    const radar = sceneOf(
      "radar",
      {},
      names.map((category, i) => ({ category, value: 50 + i, series: "A" })),
      size,
    ).axes.find((a) => a.axis === "angular")!.ticks;
    for (const t of radar) {
      if (t.anchor === "start")
        expect(t.x + wide(t.text)).toBeLessThanOrEqual(size.width);
      if (t.anchor === "end")
        expect(t.x - wide(t.text)).toBeGreaterThanOrEqual(0);
    }
    const mekko = sceneOf(
      "marimekko",
      { dimension: "r", color: "s", metric: "v" },
      [
        { r: "북부 기지", s: "A", v: 1800 },
        { r: "대한민국 공군 제11전투비행단 정비대대", s: "A", v: 80 },
      ],
      size,
    ).marks.filter(
      (m): m is TextMark => m.kind === "text" && m.role === "legend",
    );
    expect(mekko).toHaveLength(2);
    for (const t of mekko)
      expect(t.x + wide(t.text) / 2).toBeLessThanOrEqual(size.width);
  });
});
