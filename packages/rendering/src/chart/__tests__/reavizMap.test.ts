/**
 * Map (reaviz `Map` · `MapMarker` — 사용자 「새 종류 추가」 2026-12-01) — reaviz story 스냅샷 (`Map.story.tsx.snap`,
 * reaviz 16.2.2 — `Simple` · `NaturalEarthProjection` · `Markers`, 500 × 350, world-atlas `countries-110m`) 의 값과
 * 대조한다. 아래 리터럴은 그 스냅샷의 path · circle 좌표를 옮긴 것이다 (d3-geo 출력 — 소수 셋째 자리).
 */
import { beforeAll, describe, expect, it } from "vitest";
import { geoFamily, mapCountriesPath } from "../families/geo";
import { fitWorld, projectPoint } from "../families/geo/projection";
import { splitAntimeridian, worldCountries } from "../families/geo/world";
import { loadChartFamily } from "../families/registry";
import { getChartDescriptor } from "../authoring";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import type { ChartProps, ChartRow, PathMark } from "../types";

type Pt = readonly [number, number];

function ringsOf(d: string): Pt[][] {
  return d
    .split("M ")
    .filter((s) => s.trim() !== "")
    .map((s) =>
      s
        .replace(/\s*Z\s*$/, "")
        .split(" L ")
        .map((p) => p.split(" ").map(Number) as unknown as Pt),
    );
}

/** 두 점 집합이 서로 tol 안에 있는가 (점 순서 · 시작점과 무관 — d3 는 고리 시작점을 자른 자리에서 연다). */
function sameSet(a: readonly Pt[], b: readonly Pt[], tol: number): boolean {
  const near = (p: Pt, set: readonly Pt[]) =>
    set.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tol);
  return a.every((p) => near(p, b)) && b.every((p) => near(p, a));
}

const ORACLE = {
  mercator: {
    bbox: [67.734, 37.876, 432.266, 273.664],
    fiji: [
      [
        [430.366, 223.618],
        [430.618, 223.442],
        [430.968, 223.749],
        [430.8, 224.304],
        [430.173, 224.45],
        [429.615, 224.319],
        [429.517, 223.85],
        [429.907, 223.485],
      ],
      [
        [432.266, 222.613],
        [431.62, 222.872],
        [430.975, 223.094],
        [430.844, 222.7],
        [431.351, 222.484],
        [431.671, 222.425],
        [432.266, 222.097],
      ],
      [
        [67.734, 222.097],
        [67.942, 222.048],
        [67.818, 222.555],
        [67.734, 222.613],
      ],
    ],
    russiaFirst: [
      [344.96, 57.963],
      [354.131, 68.313],
      [390.577, 83.354],
      [67.734, 107.92],
      [432.266, 118.259],
      [432.266, 102.411],
      [67.734, 100.265],
    ],
    brazilFirst: [195.956, 241.973],
  },
  naturalEarth: {
    bbox: [0, 45.439, 500, 263.002],
    fiji: [
      [
        [496.827, 201.487],
        [497.239, 201.217],
        [497.598, 201.689],
        [497.148, 202.54],
        [496.232, 202.764],
        [495.523, 202.563],
        [495.574, 201.844],
        [496.249, 201.283],
      ],
      [
        [499.81, 199.938],
        [498.829, 200.338],
        [497.861, 200.681],
        [497.829, 200.073],
        [498.604, 199.739],
        [499.065, 199.648],
        [500, 199.139],
      ],
      [
        [0, 199.139],
        [0.268, 199.065],
        [0.283, 199.849],
        [0.19, 199.938],
      ],
    ],
    russiaFirst: [
      [337.942, 48.144],
      [348.673, 50.13],
      [57.683, 63.497],
      [449.128, 69.098],
      [439.019, 60.939],
      [62.206, 60.015],
    ],
    brazilFirst: [179.062, 228.1],
  },
} as const;

describe("Map — reaviz 스냅샷 대조 (500 × 350)", () => {
  it("표시점 = reaviz Markers story 의 circle cx · cy (mercator · center [0, 35])", () => {
    const fit = fitWorld("mercator", 500, 350);
    const cases: [number, number, number, number][] = [
      [-122.490402, 37.786453, 125.96783007387315, 164.2284887320041],
      [-58.3816, -34.6037, 190.88355974405923, 242.99684171431824],
      [-97.7437, 30.2711, 151.0260150210923, 173.42347351703677],
    ];
    for (const [lon, lat, cx, cy] of cases) {
      const [x, y] = projectPoint(fit, lon, lat);
      expect(x).toBeCloseTo(cx, 6);
      expect(y).toBeCloseTo(cy, 6);
    }
  });

  for (const projection of ["mercator", "naturalEarth"] as const) {
    describe(projection, () => {
      const oracle = ORACLE[projection];
      const fit = fitWorld(projection, 500, 350);
      const { d, bbox } = mapCountriesPath(fit, 0, 0);
      const all = ringsOf(d).flat();

      it("나라 전체의 둘레 상자 = reaviz (남극을 그리지 않는다 · 맞춤 범위에는 넣는다)", () => {
        expect(bbox.x).toBeCloseTo(oracle.bbox[0], 1);
        expect(bbox.y).toBeCloseTo(oracle.bbox[1], 1);
        expect(bbox.x + bbox.w).toBeCloseTo(oracle.bbox[2], 1);
        expect(bbox.y + bbox.h).toBeCloseTo(oracle.bbox[3], 1);
      });

      it("Fiji — 날짜변경선에서 잘린 세 고리가 reaviz 와 같은 점", () => {
        const fiji = worldCountries().find((c) => c.name === "Fiji")!;
        const mine = fiji.rings.map((ring) =>
          ring.map(([lon, lat]) => projectPoint(fit, lon, lat) as Pt),
        );
        expect(mine).toHaveLength(3);
        for (const ring of oracle.fiji)
          expect(mine.some((m) => sameSet(ring, m, 0.01))).toBe(true);
      });

      it("Russia 14 고리 · 고리 첫 점 · Brazil 첫 점이 그린 path 에 있다", () => {
        const russia = worldCountries().find((c) => c.name === "Russia")!;
        expect(russia.rings).toHaveLength(14);
        for (const p of [...oracle.russiaFirst, oracle.brazilFirst])
          expect(
            all.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= 0.01),
          ).toBe(true);
      });
    });
  }

  it("splitAntimeridian — 두 번 넘는 고리는 둘, 넘지 않거나 한 번 (극을 두른 고리) 은 그대로", () => {
    const crossing: Pt[] = [
      [179, 0],
      [-179, 0],
      [-179, 1],
      [179, 1],
      [179, 0],
    ];
    const parts = splitAntimeridian(crossing);
    expect(parts).toHaveLength(2);
    expect(parts.flat().every(([lon]) => Math.abs(lon) <= 180)).toBe(true);
    expect(
      splitAntimeridian([
        [0, 0],
        [1, 0],
        [1, 1],
      ]),
    ).toHaveLength(1);
  });
});

const props = (patch: Partial<ChartProps> = {}): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...getChartDescriptor("map").defaults,
    chartType: "map",
    ...geoFamily.sampleProps("map"),
    showTooltip: true,
    ...patch,
  }) as ChartProps;
const size = { width: 500, height: 350 };
const build = (p: ChartProps, rows: readonly ChartRow[]) =>
  computeChartScene(p, rows, size, CHART_DEFAULT_METRICS);

beforeAll(async () => {
  await loadChartFamily("geo");
});

describe("Map — scene", () => {
  const rows = geoFamily.sample("map");

  it("나라 칠 하나 (옅은 계열 색) + 행마다 표시점 (첫 팔레트 색 · 반지름 3) · 툴팁 = 이름", () => {
    const scene = build(props(), rows);
    const paths = scene.marks.filter((m): m is PathMark => m.kind === "path");
    expect(paths[0].fillSeries).toBe(0);
    expect(paths[0].fillOpacity).toBeLessThan(1);
    const markers = paths.slice(1);
    expect(markers).toHaveLength(rows.length);
    expect(markers.every((m) => m.fillSeries === 0 && m.bbox.w === 6)).toBe(
      true,
    );
    expect(scene.targets.map((t) => t.title)).toEqual(rows.map((r) => r.city));
    expect(scene.targets[0].entries[0]).toMatchObject({
      label: "Longitude",
      text: "-122.4904",
    });
  });

  it("dotRadius · projection 이 그림을 바꾼다", () => {
    const base = build(props(), rows);
    const big = build(props({ dotRadius: 8 }), rows);
    expect((big.marks[1] as PathMark).bbox.w).toBe(16);
    const ne = build(props({ projection: "naturalEarth" }), rows);
    expect((ne.marks[0] as PathMark).d).not.toBe((base.marks[0] as PathMark).d);
    expect(ne.targets[0].x).not.toBe(base.targets[0].x);
  });

  it("범위 밖 좌표는 빼고 진단 · 위도 역할이 비면 설정 오류", () => {
    const scene = geoFamily.buildScene(
      props(),
      [
        ...rows,
        { city: "Nowhere", lng: 10, lat: 120 },
        { city: "x", lng: "a", lat: 1 },
        { city: "East", lng: 200, lat: 10 },
      ],
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(scene.targets).toHaveLength(rows.length);
    expect(
      scene.diagnostics?.find((d) => d.code === "values.excluded")?.value,
    ).toBe("3");
    const missing = build(props({ metric: undefined }), rows);
    expect(missing.empty).toBe(true);
    expect(missing.diagnostics?.some((d) => d.code === "role.missing")).toBe(
      true,
    );
  });

  it("mercator 는 극의 표시점을 자르기 위도에 둔다 (무한대가 아님)", () => {
    const scene = geoFamily.buildScene(
      props(),
      [{ city: "Pole", lng: 0, lat: 90 }],
      size,
      CHART_DEFAULT_METRICS,
    );
    expect(Number.isFinite(scene.targets[0].y)).toBe(true);
  });

  it("geo family 는 지연 chunk 로 로드된다", async () => {
    const family = await loadChartFamily("geo");
    expect(family.id).toBe("geo");
  });
});
