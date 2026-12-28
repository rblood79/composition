/**
 * ADR-352 Phase 6 — 지도 넷 (choropleth · bubble map · route map · globe) 과 방문자 조작. 기대값은 손으로 계산한 수이거나 이
 * 파일이 따로 적은 식이다 — 제품의 투영 · 통계 함수로 만들지 않는다.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../../computeChartScene";
import type {
  ChartProps,
  ChartRow,
  ChartScene,
  ChartTarget,
  PathMark,
} from "../../types";
import { greatCircleRuns } from "../atlas/greatCircle";
import { worldCountries } from "../geo/world";
import { chartItemFields, chartItemsOf } from "../../selection";
import { getChartFamily, loadChartFamily } from "../registry";
import type { ChartVisitInput, ChartVisitKit } from "../types";

const size = { width: 640, height: 360 };
/** 여백 12 를 뺀 그림 영역. */
const PLOT = { x: 12, y: 12, w: 616, h: 336 };
const MID = { x: 320, y: 180 };

const HUB = {
  dimension: "lng",
  metric: "lat",
  sizeField: "tons",
  labelField: "name",
};
const propsOf = (
  chartType: ChartProps["chartType"],
  patch: Partial<ChartProps> = {},
): ChartProps =>
  ({
    ...CHART_DEFAULT_PROPS,
    ...(chartType === "choropleth"
      ? { dimension: "country", metric: "days" }
      : chartType === "routeMap"
        ? {
            dimension: "x0",
            metric: "y0",
            longitudeField: "x1",
            latitudeField: "y1",
            sizeField: "flights",
          }
        : HUB),
    showLegend: false,
    showTooltip: true,
    chartType,
    ...patch,
  }) as ChartProps;
const scene = (props: ChartProps, rows: readonly ChartRow[]): ChartScene =>
  computeChartScene(props, rows, size, CHART_DEFAULT_METRICS);
const target = (own: ChartScene, id: string): ChartTarget =>
  own.targets!.find((t) => t.id === id)!;
const codes = (own: ChartScene) =>
  own.diagnostics?.map((d) => [d.code, d.value]) ?? [];
const paths = (own: ChartScene) =>
  own.marks.filter((m): m is PathMark => m.kind === "path");
const markOf = (own: ChartScene, id: string) =>
  paths(own).find((m) => (m.focus ?? m.brighten)?.[0] === id)!;

type Pt = [number, number];
/** path data (M · L · Z) → 고리들. */
const ringsOf = (d: string): Pt[][] =>
  d
    .split("M")
    .slice(1)
    .map((part) =>
      [...part.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m): Pt => [
        Number(m[1]),
        Number(m[2]),
      ]),
    );
/** 짝홀 규칙의 안쪽 판정 — 이 파일의 것. */
function inside(rings: readonly (readonly Pt[])[], x: number, y: number) {
  let hit = false;
  for (const ring of rings)
    for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) {
      const [ax, ay] = ring[i]!;
      const [bx, by] = ring[k]!;
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax)
        hit = !hit;
    }
  return hit;
}

let kit: ChartVisitKit;
const input = (props: ChartProps, rows: readonly ChartRow[]) =>
  [props, rows, size, CHART_DEFAULT_METRICS] as ChartVisitInput;

beforeAll(async () => {
  await loadChartFamily("atlas");
  await loadChartFamily("geo");
  kit = getChartFamily("atlas")!.visit!;
});

describe("Choropleth", () => {
  it("4 · 「4」 · 「004」 는 같은 나라 — 합치라고 하지 않으면 첫 행과 알림", () => {
    const rows = [
      { country: 4, days: 3 },
      { country: "4", days: 5 },
      { country: "004", days: 10 },
    ];
    const first = scene(propsOf("choropleth"), rows);
    const own = first.targets!.filter((t) => t.key === "004");
    expect(own).toHaveLength(1);
    expect(own[0]).toMatchObject({
      title: "Afghanistan",
      rows: [0, 1, 2],
      selectKey: '["004"]',
      item: { country: 4, days: 3 },
      entries: [{ label: "Value", text: "3" }],
    });
    expect(codes(first)).toEqual([["rows.duplicate", "004"]]);

    const sum = scene(propsOf("choropleth", { cellStat: "sum" }), rows);
    expect(sum.targets!.find((t) => t.key === "004")).toMatchObject({
      item: { days: 18 },
      entries: [{ text: "18" }],
    });
    const mean = scene(propsOf("choropleth", { cellStat: "mean" }), rows);
    expect(mean.targets!.find((t) => t.key === "004")!.entries[0]!.text).toBe(
      "6",
    );
    expect(codes(sum)).toEqual([]);
  });

  it("모르는 코드는 빼고 알린다", () => {
    const own = scene(propsOf("choropleth"), [
      { country: "840", days: 1 },
      { country: "999", days: 2 },
      { country: "KOR", days: 2 },
    ]);
    expect(codes(own)).toEqual([["geo.unknownCountry", "999, KOR"]]);
  });

  it("0 은 값의 단계, 결측과 데이터 없는 나라는 step-0", () => {
    const own = scene(propsOf("choropleth"), [
      { country: "840", days: 0 },
      { country: "124", days: 40 },
      { country: "076", days: null },
    ]);
    const paint = (title: string) =>
      markOf(own, own.targets!.find((t) => t.title === title)!.id).fillPaint;
    expect(paint("United States of America")).toBe("step-1");
    expect(paint("Canada")).toBe("step-4");
    expect(paint("Brazil")).toBe("step-0");
    expect(paint("Australia")).toBe("step-0");
  });

  it("상태만 있으면 계열 색, 고른 상태는 빗금 · 값도 상태도 없으면 모두 한 색", () => {
    const rows = [
      { country: "840", state: "Live" },
      { country: "076", state: "Beta" },
    ];
    const own = scene(
      propsOf("choropleth", { color: "state", stripedSeries: ["Beta"] }),
      rows,
    );
    const mark = (key: string) =>
      markOf(own, own.targets!.find((t) => t.key === key)!.id);
    expect(mark("840")).toMatchObject({ fillSeries: 0 });
    expect(mark("840").fillPattern).toBeUndefined();
    expect(mark("076")).toMatchObject({
      fillSeries: 1,
      fillPattern: "stripes",
    });
    const plain = scene(propsOf("choropleth", { metric: "" }), [
      { country: "840" },
    ]);
    expect(new Set(paths(plain).map((m) => m.fillSeries))).toEqual(
      new Set([0]),
    );
  });

  it("구멍과 섬 — 레소토는 남아프리카가 아니고 홋카이도는 일본이다", () => {
    const own = scene(
      propsOf("choropleth", {
        longitudeField: "lng",
        latitudeField: "lat",
        labelField: "name",
      }),
      [
        { country: "", lng: 28.2, lat: -29.6, name: "Lesotho" },
        { country: "", lng: 143, lat: 43.3, name: "Hokkaido" },
        { country: "710", days: 1 },
      ],
    );
    const at = (id: string): Pt => [target(own, id).x, target(own, id).y];
    const holds = (key: string, [x, y]: Pt) =>
      inside(ringsOf(own.targets!.find((t) => t.key === key)!.path!), x, y);
    expect(holds("710", at("marker-0"))).toBe(false);
    expect(holds("426", at("marker-0"))).toBe(true);
    expect(holds("392", at("marker-1"))).toBe(true);
  });

  it("코드 없는 셋도 이름을 가리킬 수 있고 서로 다른 key 다", () => {
    const own = scene(propsOf("choropleth"), [{ country: "840", days: 1 }]);
    expect(
      own
        .targets!.filter((t) => t.key === "")
        .map((t) => t.selectKey)
        .sort(),
    ).toEqual(['["","Kosovo"]', '["","N. Cyprus"]', '["","Somaliland"]']);
  });

  it("표에는 데이터가 있는 나라와 표식만 — 행 순서대로, 화면 밖과 그리지 않는 남극까지", () => {
    const rows = [
      { country: "076", days: 2 },
      { country: "010", days: 7 },
      { country: "840", days: 1 },
    ];
    const own = scene(
      propsOf("choropleth", {
        everyTarget: true,
        visit: { camera: { zoom: 8, longitude: 10, latitude: 50 } },
      }),
      rows,
    );
    expect(own.targets!.map((t) => [t.title, t.entries[0]!.text])).toEqual([
      ["Brazil", "2"],
      ["Antarctica", "7"],
      ["United States of America", "1"],
    ]);
  });

  it("행 순서를 바꿔도 같은 나라 · 같은 색", () => {
    const rows = [
      { country: "840", days: 9 },
      { country: "124", days: 5 },
      { country: "076", days: 1 },
      { country: "036", days: 3 },
    ];
    const look = (own: ChartScene) =>
      Object.fromEntries(
        own.targets!.map((t) => [t.title, markOf(own, t.id).fillPaint]),
      );
    expect(look(scene(propsOf("choropleth"), [...rows].reverse()))).toEqual(
      look(scene(propsOf("choropleth"), rows)),
    );
  });

  it("점 격자 — 나라마다 점이 있고 그림 영역을 넘지 않으며, 가리키는 모양은 나라다", () => {
    const own = scene(propsOf("choropleth", { landDots: true }), [
      { country: "840", days: 9 },
    ]);
    const us = own.targets!.find((t) => t.key === "840")!;
    expect(markOf(own, us.id).d).toContain("A");
    expect(us.path).not.toContain("A");
    for (const mark of paths(own))
      for (const [, x, y] of mark.d.matchAll(/M (-?[\d.]+) (-?[\d.]+)/g)) {
        expect(Number(x)).toBeGreaterThanOrEqual(PLOT.x - 0.01);
        expect(Number(y)).toBeGreaterThanOrEqual(PLOT.y - 0.01);
      }
  });

  it("빈 행은 안내, 나라도 표식도 못 읽으면 안내", () => {
    expect(scene(propsOf("choropleth"), []).empty).toBe(true);
    expect(
      scene(propsOf("choropleth"), [{ country: "999", days: 1 }]).empty,
    ).toBe(true);
  });
});

describe("평면 지도의 자리", () => {
  const spots = (...points: [string, number, number, number][]) =>
    points.map(([name, lng, lat, tons]) => ({ name, lng, lat, tons }));

  it("mercator — 경도 거리는 고르고 위도는 ln tan (45° + φ/2)", () => {
    const own = scene(
      propsOf("bubbleMap"),
      spots(["a", 0, 0, 1], ["b", 10, 0, 1], ["c", 0, 60, 1]),
    );
    const [a, b, c] = own.targets!;
    const k = (b!.x - a!.x) / (Math.PI / 18);
    // ln(tan 75°) = 1.3169578969.
    expect(a!.y - c!.y).toBeCloseTo(k * 1.3169578969, 1);
    expect(b!.y).toBe(a!.y);
  });

  it("natural earth — 적도의 끝에서 끝까지가 0.8707 · 2π, 극까지가 1.4222 의 비", () => {
    const own = scene(
      propsOf("bubbleMap", { projection: "naturalEarth" }),
      spots(["w", -180, 0, 1], ["e", 180, 0, 1], ["n", 0, 90, 1]),
    );
    const [w, e, n] = own.targets!;
    expect((e!.x - w!.x) / (w!.y - n!.y)).toBeCloseTo(5.470769 / 1.4222, 2);
    expect(e!.x - w!.x).toBeLessThanOrEqual(PLOT.w + 0.01);
  });

  it("지역에 맞추면 그 지역이 들어오고 그린 것은 그림 영역을 넘지 않는다", () => {
    const rows = [
      { country: "250", days: 1, lng: -0.1, lat: 51.5 },
      { country: "300", days: 2, lng: 23.7, lat: 38 },
    ];
    const own = scene(
      propsOf("choropleth", {
        mapRegion: "europe",
        longitudeField: "lng",
        latitudeField: "lat",
      }),
      rows,
    );
    expect(own.targets!.filter((t) => t.id.startsWith("marker"))).toHaveLength(
      2,
    );
    expect(own.targets!.some((t) => t.title === "Australia")).toBe(false);
    for (const mark of paths(own))
      if (!mark.d.includes("A"))
        for (const [x, y] of ringsOf(mark.d).flat()) {
          expect(x).toBeGreaterThanOrEqual(PLOT.x - 0.01);
          expect(x).toBeLessThanOrEqual(PLOT.x + PLOT.w + 0.01);
          expect(y).toBeGreaterThanOrEqual(PLOT.y - 0.01);
          expect(y).toBeLessThanOrEqual(PLOT.y + PLOT.h + 0.01);
        }
  });

  it("데이터에 맞추면 모든 점이 들어오고 점 하나도 12° 는 보인다", () => {
    const own = scene(
      propsOf("bubbleMap", { mapRegion: "data" }),
      spots(["Seoul", 127, 37.5, 5], ["Busan", 129, 35.2, 3]),
    );
    expect(own.targets).toHaveLength(2);
    const [a, b] = own.targets!;
    // 경도 2° 가 전체 폭의 1/6 을 넘지 않는다.
    expect(b!.x - a!.x).toBeGreaterThan(20);
    expect(b!.x - a!.x).toBeLessThanOrEqual(PLOT.w / 6 + 0.01);
  });
});

describe("지도의 방문자 조작", () => {
  const rows = [
    { name: "Seoul", lng: 127, lat: 37.5, tons: 5 },
    { name: "Paris", lng: 2.35, lat: 48.86, tons: 3 },
  ];
  const seoul = (props: ChartProps) => {
    const { x, y } = target(scene(props, rows), "spot-0");
    return { x, y };
  };

  for (const projection of ["mercator", "naturalEarth"] as const)
    it(`${projection} — 확대는 가리킨 땅을 제자리에 두고, 끌면 그만큼 움직인다`, () => {
      const props = propsOf("bubbleMap", { projection });
      const at = seoul(props);
      const camera = kit.zoom!(3, at, ...input(props, rows));
      expect(camera.zoom).toBe(3);
      const near = { ...props, visit: { camera } };
      expect(seoul(near).x).toBeCloseTo(at.x, 0);
      expect(seoul(near).y).toBeCloseTo(at.y, 0);
      const moved = kit.pan!(-30, 18, ...input(near, rows));
      const after = seoul({ ...props, visit: { camera: moved } });
      expect(after.x).toBeCloseTo(at.x - 30, 0);
      expect(after.y).toBeCloseTo(at.y + 18, 0);
    });

  it("배율은 1 ~ 12, 처음 자리로 돌아온다, 아무리 끌어도 땅이 남는다", () => {
    const props = propsOf("bubbleMap");
    const args = input(props, rows);
    expect(kit.zoom!(100, undefined, ...args).zoom).toBe(12);
    expect(kit.zoom!(0.01, undefined, ...args).zoom).toBe(1);
    const home = kit.home!(...args);
    expect(home.zoom).toBe(1);
    expect(home.longitude).toBeCloseTo(0, 6);
    const camera = kit.pan!(
      99999,
      99999,
      ...input(
        {
          ...props,
          visit: { camera: { zoom: 4, longitude: 0, latitude: 0 } },
        },
        rows,
      ),
    );
    const far = scene({ ...props, visit: { camera } }, rows);
    expect(paths(far).some((m) => m.fillPaint === "step-0")).toBe(true);
  });

  it("나라에 맞추기 — 본토만: 미국 · 프랑스 · 러시아가 세계로 넓어지지 않는다", () => {
    const props = propsOf("choropleth");
    const data = [{ country: "840", days: 1 }];
    const own = scene(props, data);
    const focus = (title: string) =>
      kit.focus!(
        own.targets!.find((t) => t.title === title)!.id,
        ...input(props, data),
      )!;
    const us = focus("United States of America");
    expect(us.zoom).toBeGreaterThan(3);
    expect(us.longitude).toBeGreaterThan(-100);
    expect(us.longitude).toBeLessThan(-92);
    const france = focus("France");
    expect(france.longitude).toBeGreaterThan(0);
    expect(france.longitude).toBeLessThan(5);
    expect(france.zoom).toBeGreaterThan(8);
    expect(focus("Russia").zoom).toBeGreaterThan(1.4);
    expect(kit.focus!("country-999", ...input(props, data))).toBeUndefined();
  });

  it("표식 · 경로 · 지구본의 대상에도 맞춘다", () => {
    const own = kit.focus!("spot-1", ...input(propsOf("bubbleMap"), rows))!;
    expect(own.longitude).toBeCloseTo(2.35, 1);
    expect(own.latitude).toBeCloseTo(48.86, 1);
    const route = kit.focus!(
      "route-0",
      ...input(propsOf("routeMap"), [
        { x0: 100, y0: 10, x1: 120, y1: 30, flights: 1 },
      ]),
    )!;
    expect(route.longitude).toBeCloseTo(110, 0);
    expect(kit.focus!("spot-0", ...input(propsOf("globe"), rows))).toEqual({
      zoom: 1,
      longitude: 127,
      latitude: 37.5,
    });
  });
});

describe("Bubble Map", () => {
  const rows = [
    { name: "one", lng: -60, lat: 0, tons: 1 },
    { name: "four", lng: 60, lat: 0, tons: 4 },
  ];
  const width = (own: ChartScene, id: string) => markOf(own, id).bbox.w;

  it("값 1 과 4 의 반지름은 1 : 2 — 크기 범위의 작은 쪽이 비례를 깨지 않는다", () => {
    const own = scene(propsOf("bubbleMap", { sizeRange: [15, 20] }), rows);
    expect(width(own, "spot-1")).toBe(40);
    expect(width(own, "spot-0")).toBe(20);
  });

  it("0 은 표에만, 음수 · 범위 밖은 빼고 알린다", () => {
    const more = [
      ...rows,
      { name: "zero", lng: 0, lat: 0, tons: 0 },
      { name: "minus", lng: 0, lat: 10, tons: -3 },
      { name: "away", lng: 200, lat: 0, tons: 3 },
      { name: "none", lng: 0, lat: 20, tons: null },
    ];
    const own = scene(propsOf("bubbleMap"), more);
    expect(own.targets!.map((t) => t.title)).toEqual(["one", "four"]);
    expect(codes(own)).toEqual([
      ["values.excluded", "1"],
      ["values.excluded", "2"],
    ]);
    const table = scene(propsOf("bubbleMap", { everyTarget: true }), more);
    expect(table.targets!.map((t) => [t.title, t.entries[0]!.text])).toEqual([
      ["one", "1"],
      ["four", "4"],
      ["zero", "0"],
    ]);
  });

  it("큰 원부터 그린다 · 크기 범례는 넓이 1 · 1/4 · 1/16", () => {
    const own = scene(
      propsOf("bubbleMap", { showLegend: true, sizeRange: [2, 24] }),
      [
        { name: "a", lng: 0, lat: 0, tons: 100 },
        { name: "b", lng: 1, lat: 0, tons: 1600 },
      ],
    );
    const drawn = paths(own).filter((m) => m.brighten);
    expect(drawn.map((m) => m.brighten![0])).toEqual(["spot-1", "spot-0"]);
    const samples = paths(own).slice(-3);
    expect(samples.map((m) => m.bbox.w)).toEqual([48, 24, 12]);
    expect(
      own.marks.flatMap((m) => (m.kind === "text" ? [m.text] : [])),
    ).toEqual(["tons", "1,600", "400", "100"]);
  });

  it("그룹을 숨기면 그 원이 사라지고 남은 원의 크기는 그대로다", () => {
    const grouped = rows.map((row, i) => ({ ...row, side: i ? "E" : "W" }));
    const props = propsOf("bubbleMap", { color: "side", showLegend: true });
    const all = scene(props, grouped);
    const id = all.legend!.items[1]!.id!;
    const left = scene({ ...props, defaultHiddenSeries: [id] }, grouped);
    expect(left.targets!.map((t) => t.title)).toEqual(["one"]);
    expect(width(left, "spot-0")).toBe(width(all, "spot-0"));
    expect(left.legend!.items[1]!.hidden).toBe(true);
    const none = scene(
      { ...props, defaultHiddenSeries: all.legend!.items.map((i) => i.id!) },
      grouped,
    );
    expect(none.empty).toBe(true);
    expect(none.legend!.items).toHaveLength(2);
  });
});

describe("Route Map", () => {
  const routesOf = (own: ChartScene) =>
    own.targets!.filter((t) => t.id.startsWith("route-"));
  const leg = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    flights = 1,
  ) => ({ x0, y0, x1, y1, flights });
  const identity = (lon: number, lat: number): Pt => [lon, lat];

  it("(0, 45) → (90, 45) 의 가운데는 북위 54.7356° (atan √2)", () => {
    const [run] = greatCircleRuns([0, 45], [90, 45], identity);
    const middle = run!.reduce((a, b) =>
      Math.abs(b[0] - 45) < Math.abs(a[0] - 45) ? b : a,
    );
    expect(middle[0]).toBeCloseTo(45, 3);
    expect(middle[1]).toBeCloseTo(54.7356, 3);
  });

  it("179° → −179° 는 대상 하나, 양 끝의 짧은 두 조각 — 화면을 가로지르지 않는다", () => {
    expect(greatCircleRuns([179, 0], [-179, 0], identity)).toEqual([
      [
        [179, 0],
        [180, 0],
      ],
      [
        [-180, 0],
        [-179, 0],
      ],
    ]);
    const own = scene(propsOf("routeMap"), [leg(179, 10, -179, 12)]);
    expect(routesOf(own)).toHaveLength(1);
    // 지점은 닿는 노선 수를 말하고, 가리키면 노선이 모두 물러난다.
    const stops = own.targets!.slice(1);
    expect(stops.map((t) => [t.rows, t.entries[0]!.text])).toEqual([
      [[], "1"],
      [[], "1"],
    ]);
    expect(markOf(own, "route-0").focus).toEqual([
      "route-0",
      "place-179,10",
      "place--179,12",
    ]);
    const runs = ringsOf(own.targets![0]!.path!);
    expect(runs).toHaveLength(2);
    for (const run of runs) {
      const xs = run.map((p) => p[0]);
      expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(4);
    }
    expect(markOf(own, "route-0").d).toBe(own.targets![0]!.path);
  });

  it("날짜변경선에 선 지점에서 떠나도 가로지르지 않는다", () => {
    for (const from of [180, -180])
      for (const to of [170, -170]) {
        const runs = greatCircleRuns([from, 0], [to, 0], identity);
        expect(runs).toHaveLength(1);
        expect(runs[0]![0]![0]).toBe(Math.sign(to) * 180);
      }
  });

  it("0° → 180° 는 적도를 따라 동쪽으로, 다시 계산해도 같다", () => {
    const runs = greatCircleRuns([0, 0], [180, 0], identity);
    expect(runs).toHaveLength(1);
    const run = runs[0]!;
    expect(run[0]).toEqual([0, 0]);
    expect(run.at(-1)).toEqual([180, 0]);
    run.forEach(([lon, lat], i) => {
      expect(Math.abs(lat)).toBeLessThan(1e-6);
      if (i) expect(lon).toBeGreaterThan(run[i - 1]![0]);
    });
    expect(greatCircleRuns([0, 0], [180, 0], identity)).toEqual(runs);
    // 서쪽 끝으로 적어도 같은 지점이다.
    expect(greatCircleRuns([0, 0], [-180, 0], identity)[0]!.at(-1)).toEqual([
      180, 0,
    ]);
  });

  it("화면 오차 — 표본 사이 어디서나 진짜 대권과 0.5 px 안쪽", () => {
    // (0, 60) → (120, 60) 의 대권: tan φ = 2 √3 cos (λ − 60°) (정점은 λ = 60° 에서 atan 2√3 = 73.9°).
    const k = 300;
    const y = (deg: number) =>
      -k * Math.log(Math.tan(Math.PI / 4 + (deg * Math.PI) / 360));
    const [run] = greatCircleRuns([0, 60], [120, 60], (lon, lat) => [
      (k * lon * Math.PI) / 180,
      y(lat),
    ]);
    for (let i = 1; i < run!.length; i++) {
      const [ax, ay] = run![i - 1]!;
      const [bx, by] = run![i]!;
      const lon = (ax + bx) / 2 / k;
      const lat =
        (Math.atan(2 * Math.sqrt(3) * Math.cos(lon - Math.PI / 3)) * 180) /
        Math.PI;
      expect(Math.abs((ay + by) / 2 - y(lat))).toBeLessThan(0.5);
    }
  });

  it("폭은 가중치에 비례하고 같은 점은 정지점이다", () => {
    const own = scene(
      propsOf("routeMap", {
        sizeRange: [1, 8],
        sourceField: "from",
        targetField: "to",
      }),
      [
        { ...leg(0, 0, 30, 0, 8), from: "A", to: "B" },
        { ...leg(0, 0, 0, 30, 4), from: "A", to: "C" },
        { ...leg(60, 0, 60, 0, 2), from: "D", to: "D" },
      ],
    );
    expect(markOf(own, "route-0").strokeWidth).toBe(8);
    expect(markOf(own, "route-1").strokeWidth).toBe(4);
    const [first, , stop] = own.targets!;
    expect(first).toMatchObject({ title: "A → B", rows: [0] });
    expect(stop).toMatchObject({ title: "D", rows: [2] });
    expect(stop!.path).toBeUndefined();
    // 지점은 넷 (A · B · C · D).
    expect(paths(own).filter((m) => m.fillPaint === "neutral")).toHaveLength(4);
  });

  it("범위 밖 · 결측 · 음수는 빼고 알린다", () => {
    const own = scene(propsOf("routeMap"), [
      leg(0, 0, 30, 0),
      leg(0, 95, 30, 0),
      { ...leg(0, 0, 30, 0), x1: null },
      leg(0, 0, 30, 0, -1),
    ]);
    expect(routesOf(own)).toHaveLength(1);
    expect(codes(own)).toEqual([
      ["values.excluded", "2"],
      ["values.excluded", "1"],
    ]);
  });
});

describe("Globe", () => {
  const RADIUS = PLOT.h / 2 - 1;
  const rows = [
    { name: "front", lng: 0, lat: 0, tons: 1 },
    { name: "back", lng: 180, lat: 0, tons: 1 },
    { name: "edge", lng: 90, lat: 0, tons: 1 },
    { name: "pole", lng: 0, lat: 90, tons: 1 },
    { name: "third", lng: 30, lat: 0, tons: 1 },
  ];
  const titles = (own: ChartScene) => own.targets!.map((t) => t.title);

  it("가운데 (0, 0) — 뒤의 (180, 0) 은 없고, 30° 는 반지름의 절반", () => {
    const own = scene(propsOf("globe"), rows);
    expect(titles(own)).toEqual(["front", "edge", "pole", "third"]);
    expect(target(own, "spot-0")).toMatchObject(MID);
    expect(target(own, "spot-2").x).toBeCloseTo(MID.x + RADIUS, 1);
    expect(target(own, "spot-3").y).toBeCloseTo(MID.y - RADIUS, 1);
    expect(target(own, "spot-4").x).toBeCloseTo(MID.x + RADIUS / 2, 1);
  });

  it("180° 돌리면 뒤집힌다 — 표에는 늘 다 있다", () => {
    const visit = { turn: { longitude: 180, latitude: 0 } };
    const own = scene(propsOf("globe", { visit }), rows);
    expect(titles(own)).toContain("back");
    expect(titles(own)).not.toContain("front");
    expect(titles(own)).not.toContain("third");
    expect(target(own, "spot-1")).toMatchObject(MID);
    expect(
      titles(scene(propsOf("globe", { visit, everyTarget: true }), rows)),
    ).toEqual(["front", "back", "edge", "pole", "third"]);
  });

  it("끌면 손을 따라 돈다 — 반지름만큼 끌면 57.3°, 위아래는 극에서 멈춘다", () => {
    const args = input(propsOf("globe"), rows);
    const turned = kit.turn!(RADIUS, 0, ...args);
    expect(turned.longitude).toBeCloseTo(-57.2958, 3);
    expect(turned.latitude).toBeCloseTo(0, 6);
    expect(kit.turn!(0, 9999, ...args).latitude).toBe(90);
    const wrapped = kit.turn!(RADIUS * 4, 0, ...args).longitude;
    expect(wrapped).toBeCloseTo(360 - 4 * 57.2958, 2);
  });

  /** 땅의 표식 하나에서 고리들. */
  const land = (longitude: number, latitude: number) => {
    const own = scene(
      propsOf("globe", { visit: { turn: { longitude, latitude } } }),
      rows,
    );
    return ringsOf(paths(own)[1]!.d);
  };

  it("돌리는 내내 — 모든 점이 원 안, 긴 가로지름 없음, 넓이가 튀지 않는다", () => {
    const area = (rings: readonly Pt[][]) =>
      Math.abs(
        rings.reduce(
          (sum, ring) =>
            sum +
            ring.reduce((s, [x, y], i) => {
              const [nx, ny] = ring[(i + 1) % ring.length]!;
              return s + (x * ny - nx * y) / 2;
            }, 0),
          0,
        ),
      );
    const disc = Math.PI * RADIUS * RADIUS;
    let worst = 0;
    let longest = 0;
    for (let latitude = -90; latitude <= 90; latitude += 15) {
      let last: number | null = null;
      for (let longitude = -180; longitude <= 180; longitude += 4) {
        const rings = land(longitude, latitude);
        for (const ring of rings)
          ring.forEach(([x, y], i) => {
            worst = Math.max(worst, Math.hypot(x - MID.x, y - MID.y));
            const [nx, ny] = ring[(i + 1) % ring.length]!;
            longest = Math.max(longest, Math.hypot(nx - x, ny - y));
          });
        const own = area(rings);
        if (last !== null)
          expect(Math.abs(own - last) / disc).toBeLessThan(0.05);
        last = own;
      }
    }
    expect(worst).toBeLessThan(RADIUS + 0.02);
    expect(longest).toBeLessThan(RADIUS * 0.35);
  });

  it("땅과 바다 — 화면의 점이 원본 경계 안팎과 맞는다 (여섯 방향 · 점 9,000)", () => {
    const flat = worldCountries().map(({ polygons }) =>
      polygons.map((rings) => rings as unknown as Pt[][]),
    );
    const rad = Math.PI / 180;
    let tried = 0;
    let wrong = 0;
    for (const [lon0, lat0] of [
      [0, 0],
      [100, 45],
      [-100, 40],
      [175, -10],
      [20, 85],
      [-60, -80],
    ] as const) {
      const rings = land(lon0, lat0);
      for (let i = 0; i < 3000; i++) {
        // 고르게 흩은 점 (황금각).
        const z = 1 - (2 * i + 1) / 3000;
        const lat = Math.asin(z) / rad;
        const lon = ((i * 137.50776405) % 360) - 180;
        // 남극 해안의 안쪽은 경위도 평면에서 닫히지 않는다 — 극 둘레는 따로 본다.
        if (lat < -60) continue;
        const c =
          Math.sin(lat0 * rad) * z +
          Math.cos(lat0 * rad) *
            Math.cos(lat * rad) *
            Math.cos((lon - lon0) * rad);
        if (c < 0.02) continue;
        const x =
          MID.x + RADIUS * Math.cos(lat * rad) * Math.sin((lon - lon0) * rad);
        const y =
          MID.y -
          RADIUS *
            (Math.cos(lat0 * rad) * z -
              Math.sin(lat0 * rad) *
                Math.cos(lat * rad) *
                Math.cos((lon - lon0) * rad));
        const real = flat.some((polygons) =>
          polygons.some(
            (own) =>
              inside(own, lon, lat) ||
              // (날짜변경선을 넘는 고리는 펴서 본다.)
              crossesHere(own, lon, lat),
          ),
        );
        tried++;
        if (real !== inside(rings, x, y)) wrong++;
      }
    }
    expect(tried).toBeGreaterThan(7000);
    // 110m 경계의 변은 길어서 평면의 직선과 구의 대권이 조금 다르다.
    expect(wrong / tried).toBeLessThan(0.02);
    // 남극점은 땅, 북극점은 바다.
    expect(inside(land(0, -90), MID.x, MID.y)).toBe(true);
    expect(inside(land(0, 90), MID.x, MID.y)).toBe(false);
  });
});

/** 날짜변경선을 넘는 다각형 — 경도를 이어 펴서 두 자리에서 본다. 넘지 않으면 false (평면 판정이 맡는다). */
function crossesHere(rings: readonly Pt[][], lon: number, lat: number) {
  const jumps = rings[0]!.some(
    (p, i) => i > 0 && Math.abs(p[0] - rings[0]![i - 1]![0]) > 180,
  );
  if (!jumps) return false;
  const flat = rings.map((ring) =>
    ring.map(([x, y]): Pt => [x < 0 ? x + 360 : x, y]),
  );
  return inside(flat, lon, lat) || inside(flat, lon + 360, lat);
}

describe("Map 의 표식 이름", () => {
  const props = propsOf("map", { showValueLabels: true });
  const texts = (own: ChartScene) =>
    own.marks.flatMap((m) =>
      m.kind === "text" ? [[m.text, m.anchor] as const] : [],
    );

  it("오른쪽에, 겹치면 왼쪽, 거기도 막히면 적지 않는다 — 끄면 이름이 없다", () => {
    const rows = [
      { name: "London", lng: -0.1, lat: 51.5 },
      { name: "Paris", lng: 1, lat: 50.5 },
      { name: "Lille", lng: 0.5, lat: 51 },
      { name: "Sydney", lng: 151, lat: -33.9 },
    ];
    expect(texts(scene(props, rows))).toEqual([
      ["London", "start"],
      ["Paris", "end"],
      ["Sydney", "start"],
    ]);
    expect(texts(scene({ ...props, showValueLabels: false }, rows))).toEqual(
      [],
    );
  });

  it("그림 영역을 넘으면 왼쪽에 적는다", () => {
    const wide = { ...props, projection: "naturalEarth" as const };
    const own = computeChartScene(
      wide,
      [{ name: "A long place name", lng: 170, lat: 0 }],
      { width: 400, height: 360 },
      CHART_DEFAULT_METRICS,
    );
    expect(texts(own)).toEqual([["A long place name", "end"]]);
  });
});

describe("많은 행 · 맞추기 · 항목", () => {
  const many = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      lng: ((i * 37) % 360) - 180,
      lat: ((i * 17) % 120) - 60,
      tons: i % 50,
      name: `B${i}`,
    }));

  it("행 · 표식이 상한을 넘으면 알리고 줄인다 — 15만 행도 예외 없이", () => {
    for (const type of ["bubbleMap", "globe"] as const) {
      const own = scene(propsOf(type), many(150_000));
      expect(codes(own).map(([code]) => code)).toEqual([
        "budget.rowsTruncated",
        "budget.pointsThinned",
      ]);
      expect(paths(own).length).toBeLessThan(
        CHART_DEFAULT_METRICS.pointBudget + 20,
      );
    }
  });

  it("같은 위도의 두 끝에 맞춘 노선은 화면에 남는다", () => {
    const rows = [{ x0: -122, y0: 37.5, x1: 127, y1: 37.5, flights: 1 }];
    const props = propsOf("routeMap");
    const kit = getChartFamily("atlas")!.visit!;
    const camera = kit.focus!(
      "route-0",
      props,
      rows,
      size,
      CHART_DEFAULT_METRICS,
    )!;
    const own = scene({ ...props, visit: { camera } }, rows);
    expect(target(own, "route-0")).toBeDefined();
    const short = [{ x0: 0, y0: -20, x1: 0, y1: 20, flights: 1 }];
    const near = kit.focus!(
      "route-0",
      props,
      short,
      size,
      CHART_DEFAULT_METRICS,
    )!;
    expect(near.zoom).toBeGreaterThan(1);
    const stops = scene({ ...props, visit: { camera: near } }, short).targets!;
    expect(stops.filter((t) => t.id.startsWith("place-"))).toHaveLength(2);
  });

  it("표식의 항목은 그 행이고, 모두 고르면 나라마다 그린 값이다", () => {
    const rows = [
      { country: "4", days: 10 },
      { country: "004", days: 30 },
      { country: "", days: "", name: "Base A", lng: 127, lat: 37 },
    ];
    const props = propsOf("choropleth", {
      cellStat: "mean",
      longitudeField: "lng",
      latitudeField: "lat",
      labelField: "name",
      selectionMode: "multiple",
    });
    const own = scene(props, rows);
    const key = target(own, "marker-2").selectKey!;
    expect(chartItemsOf(props, rows, [key], own.targets)).toEqual([rows[2]]);
    expect(chartItemsOf(props, rows, "all", own.targets)).toEqual([
      { country: "4", days: 20 },
      rows[2],
    ]);
  });

  it("나라의 합은 행 전체에서 낸다", () => {
    const rows = Array.from({ length: 30_000 }, (_, i) => ({
      country: i < 20_000 ? "840" : "410",
      days: 1,
    }));
    const own = scene(propsOf("choropleth", { cellStat: "sum" }), rows);
    const value = (title: RegExp) =>
      own.targets!.find((t) => title.test(t.title))!.entries[0]!.text;
    expect(value(/United States/)).toBe("20,000");
    expect(value(/South Korea/)).toBe("10,000");
  });

  it("key 가 같은 표식은 같이 골라지고 항목도 모두 온다 — 알리면서", () => {
    const rows = [
      { name: "Base 1", lng: 127, lat: 37, value: 7 },
      { name: "Base 2", lng: 128, lat: 36, value: 7 },
    ];
    const props = propsOf("choropleth", {
      dimension: "",
      metric: "",
      longitudeField: "lng",
      latitudeField: "lat",
      labelField: "name",
      selectionMode: "multiple",
    });
    const own = scene(props, rows);
    expect(chartItemsOf(props, rows, ["7"], own.targets)).toEqual(rows);
    expect(codes(own)).toContainEqual(["rows.duplicateKey", "7"]);
    expect(chartItemFields(props, Object.keys(rows[0]!))).toEqual(
      expect.arrayContaining(["name", "lng", "lat"]),
    );
  });
});
