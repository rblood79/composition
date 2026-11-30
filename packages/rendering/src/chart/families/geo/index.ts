/**
 * geo family — Map (reaviz `Map` · `MapMarker` — 사용자 「새 종류 추가」 2026-12-01). 행 = 지도 위 표시점 (경도 ·
 * 위도 · 이름). chunk 하나 (`registry.ts` 의 `import("./geo")`) — 나라 경계 데이터 (world-atlas 110m, gzip 약 38 KB)
 * 가 이 chunk 에만 들어 다른 family 가 받지 않는다.
 *
 * reaviz 그대로 옮긴 것:
 * - 나라 = `countries-110m` 의 모든 나라 (남극 제외 — `renderCountry` 의 `id === "010"`), 칠 하나 (`fill` — reaviz
 *   기본 `rgba(255, 255, 255, 0.3)` → 격자 칠 역할 `grid`, meter 의 꺼진 칸 · gauge 트랙과 같은 테마 색), 선 없음.
 * - 투영 = `projection` (mercator 기본 · natural earth), 화면 맞춤 · 가운데는 `projection.ts`.
 * - 표시점 = 반지름 3 (`MapMarker` `size` → 우리 `dotRadius`), 첫 팔레트 색 (`.marker { fill: var(--color-primary) }`),
 *   툴팁 = 이름 (`tooltip`).
 *
 * 다르게 둔 것: 표시점의 차례로 커지며 나타나는 animation (`delay: index × 0.3`) 은 두지 않는다 (Canvas · DOM 같은
 * 그림 — 다른 family 의 점도 그렇다). 범위 밖 좌표 (경도 ±180 · 위도 ±90 밖) 는 빼고 진단 — reaviz 는 d3 가 내는
 * 자리에 그대로 그린다.
 */
import { chartFrame } from "../../frame";
import { circlePath } from "../../marks/dots";
import { r2 } from "../../scales";
import {
  CHART_INVALID_SETTINGS_TEXT,
  chartEmptyScene,
} from "../../sceneStates";
import type { ChartProps, ChartTarget, Mark } from "../../types";
import {
  categoryContext,
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberOption,
  readLabel,
  readNumber,
  requireField,
} from "../fields";
import { withRowPolicy } from "../rowPolicy";
import type { ChartFamily } from "../types";
import {
  fitWorld,
  projectPoint,
  type MapFit,
  type MapProjection,
} from "./projection";
import { ANTARCTICA_ID, worldCountries } from "./world";

/** 표시점 반지름 기본 (reaviz `MapMarker` `size`). */
export const MAP_MARKER_RADIUS = 3;

export interface MapMarker {
  row: number;
  lon: number;
  lat: number;
  label: string;
}

export function mapProjectionOf(props: ChartProps): MapProjection {
  return props.projection === "naturalEarth" ? "naturalEarth" : "mercator";
}

export function mapModel(ctx: CategoryContext): MapMarker[] | null {
  const { props, rows, input } = ctx;
  const lonKey = requireField(input, "Longitude", props.dimension);
  const latKey = requireField(input, "Latitude", props.metric);
  if (!input.ok || lonKey === null || latKey === null) return null;
  const labelKey = fieldKey(props.labelField);
  const markers: MapMarker[] = [];
  let excluded = 0;
  rows.forEach((row, i) => {
    const lon = readNumber(row, lonKey);
    const lat = readNumber(row, latKey);
    if (
      !Number.isFinite(lon) ||
      !Number.isFinite(lat) ||
      Math.abs(lon) > 180 ||
      Math.abs(lat) > 90
    ) {
      excluded++;
      return;
    }
    markers.push({
      row: i,
      lon,
      lat,
      label: labelKey === null ? "" : readLabel(row, labelKey),
    });
  });
  if (excluded > 0)
    input.warning(
      "values.excluded",
      `${excluded} rows have no longitude · latitude in range`,
      String(excluded),
    );
  return markers;
}

/** 나라 경계 path (남극 제외 — 칠 하나) 와 그 둘레 상자. */
export function mapCountriesPath(
  fit: MapFit,
  ox: number,
  oy: number,
): { d: string; bbox: { x: number; y: number; w: number; h: number } } {
  const parts: string[] = [];
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const country of worldCountries()) {
    if (country.id === ANTARCTICA_ID) continue;
    for (const ring of country.rings) {
      const points = ring.map(([lon, lat]) => {
        const [x, y] = projectPoint(fit, lon, lat);
        const px = r2(ox + x);
        const py = r2(oy + y);
        x0 = Math.min(x0, px);
        y0 = Math.min(y0, py);
        x1 = Math.max(x1, px);
        y1 = Math.max(y1, py);
        return `${px} ${py}`;
      });
      parts.push(`M ${points.join(" L ")} Z`);
    }
  }
  return {
    d: parts.join(" "),
    bbox: { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0) },
  };
}

/** 좌표 글자 — 소수 넷째 자리까지 (끝 0 없음). */
function coordinate(value: number): string {
  return String(Math.round(value * 1e4) / 1e4);
}

export function mapScene(ctx: CategoryContext) {
  const markers = mapModel(ctx);
  if (markers === null) return invalidScene(ctx);
  const { outer } = ctx.frame;
  if (markers.length === 0 || outer.w <= 0 || outer.h <= 0)
    return noDataScene(ctx);
  const projection = mapProjectionOf(ctx.props);
  const fit = fitWorld(projection, outer.w, outer.h);
  const countries = mapCountriesPath(fit, outer.x, outer.y);
  const radius = numberOption(ctx.props.dotRadius, MAP_MARKER_RADIUS, 1, 40);
  const marks: Mark[] = [
    {
      kind: "path",
      d: countries.d,
      bbox: countries.bbox,
      fillRole: "grid",
    },
  ];
  const targets: ChartTarget[] = [];
  markers.forEach((marker, i) => {
    // mercator 는 투영이 위도를 자르기 위도 안으로 묶는다 (극의 표시점이 무한대로 가지 않게).
    const [x, y] = projectPoint(fit, marker.lon, marker.lat);
    const cx = outer.x + x;
    const cy = outer.y + y;
    const id = `marker-${i}`;
    marks.push({
      kind: "path",
      brighten: [id],
      d: circlePath(cx, cy, radius),
      bbox: {
        x: r2(cx - radius),
        y: r2(cy - radius),
        w: r2(radius * 2),
        h: r2(radius * 2),
      },
      fillSeries: 0,
      fillOpacity: 1,
    });
    targets.push({
      id,
      x: r2(cx),
      y: r2(cy),
      dotR: r2(radius),
      rows: [marker.row],
      title:
        marker.label !== ""
          ? marker.label
          : `${coordinate(marker.lat)}, ${coordinate(marker.lon)}`,
      entries: [
        { label: "Longitude", text: coordinate(marker.lon), series: 0 },
        { label: "Latitude", text: coordinate(marker.lat) },
      ],
    });
  });
  return sceneOf(ctx, { marks, targets });
}

/** 표본 — 도시 방문자 (reaviz `Map` story `Markers` 의 세 곳 + 대륙마다 하나). */
const SAMPLE_ROWS = [
  { city: "San Francisco", lng: -122.490402, lat: 37.786453 },
  { city: "Buenos Aires", lng: -58.3816, lat: -34.6037 },
  { city: "Austin", lng: -97.7437, lat: 30.2711 },
  { city: "London", lng: -0.1276, lat: 51.5072 },
  { city: "Lagos", lng: 3.3792, lat: 6.5244 },
  { city: "Seoul", lng: 126.978, lat: 37.5665 },
  { city: "Sydney", lng: 151.2093, lat: -33.8688 },
];

export const geoFamily: ChartFamily = {
  id: "geo",
  buildScene: withRowPolicy((props, rows, size, metrics) => {
    if (props.chartType !== "map") {
      const frame = chartFrame(size, metrics);
      return chartEmptyScene(
        frame.size,
        frame.outer,
        CHART_INVALID_SETTINGS_TEXT,
        [
          {
            code: "chartType.unsupported",
            severity: "error",
            message: `geo family does not draw ${String(props.chartType)}`,
            value: String(props.chartType),
          },
        ],
      );
    }
    return mapScene(categoryContext(props, rows, size, metrics));
  }),
  sample(type) {
    return type === "map" ? SAMPLE_ROWS.map((row) => ({ ...row })) : [];
  },
  sampleProps(type) {
    return type === "map"
      ? { dimension: "lng", metric: "lat", labelField: "city" }
      : {};
  },
};
