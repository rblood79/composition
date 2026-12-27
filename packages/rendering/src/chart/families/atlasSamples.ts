/** atlas family 의 새 차트 표본 (ADR-352 Phase 6) — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). */
import type { ChartProps, ChartRow, FamilyChartType } from "../types";
import { familySamples } from "./samples";

/** 연합 훈련 일수 — [ISO 3166-1 숫자 코드, 일수]. */
const TRAINING: readonly [string, number][] = [
  ["840", 96],
  ["410", 88],
  ["392", 61],
  ["036", 47],
  ["124", 38],
  ["826", 34],
  ["250", 29],
  ["276", 26],
  ["380", 22],
  ["616", 19],
  ["724", 17],
  ["578", 15],
  ["752", 14],
  ["246", 12],
  ["764", 21],
  ["608", 24],
  ["360", 13],
  ["458", 9],
  ["554", 11],
  ["356", 16],
  ["076", 10],
  ["152", 6],
  ["784", 18],
  ["682", 12],
  ["792", 20],
  ["818", 8],
];

/** 공수 거점 — [이름, 경도, 위도, 월간 화물 (톤), 권역]. */
const HUBS: readonly [string, number, number, number, string][] = [
  ["Seoul", 126.8, 37.56, 620, "Asia-Pacific"],
  ["Tokyo", 139.35, 35.75, 540, "Asia-Pacific"],
  ["Guam", 144.92, 13.58, 380, "Asia-Pacific"],
  ["Darwin", 130.88, -12.41, 170, "Asia-Pacific"],
  ["Singapore", 103.91, 1.36, 290, "Asia-Pacific"],
  ["Honolulu", -157.94, 21.33, 430, "Americas"],
  ["San Francisco", -121.93, 38.26, 510, "Americas"],
  ["Anchorage", -149.81, 61.25, 260, "Americas"],
  ["Washington", -76.87, 38.81, 470, "Americas"],
  ["Frankfurt", 7.6, 49.44, 560, "Europe"],
  ["London", -0.42, 51.75, 220, "Europe"],
  ["Rota", -6.35, 36.65, 180, "Europe"],
  ["Doha", 51.31, 25.12, 330, "Middle East"],
];
const at = (name: string) => HUBS.find((hub) => hub[0] === name)!;
/** 공수 노선 — [출발, 도착, 주간 편수, 부대]. */
const LEGS: readonly [string, string, number, string][] = [
  ["San Francisco", "Honolulu", 14, "Wing 1"],
  ["Honolulu", "Guam", 11, "Wing 1"],
  ["Guam", "Seoul", 8, "Wing 1"],
  ["San Francisco", "Anchorage", 6, "Wing 1"],
  ["Anchorage", "Tokyo", 9, "Wing 1"],
  ["Tokyo", "Seoul", 16, "Wing 2"],
  ["Guam", "Darwin", 4, "Wing 2"],
  ["Singapore", "Guam", 5, "Wing 2"],
  ["Washington", "Frankfurt", 13, "Wing 3"],
  ["Washington", "Rota", 5, "Wing 3"],
  ["Frankfurt", "Doha", 10, "Wing 3"],
  ["Doha", "Singapore", 6, "Wing 3"],
];

const hubs = (): ChartRow[] =>
  HUBS.map(([hub, lng, lat, tons, region]) => ({
    hub,
    lng,
    lat,
    tons,
    region,
  }));

const ROWS: Partial<Record<FamilyChartType, () => ChartRow[]>> = {
  choropleth: () => TRAINING.map(([country, days]) => ({ country, days })),
  bubbleMap: hubs,
  routeMap: () =>
    LEGS.map(([from, to, flights, wing]) => ({
      from,
      to,
      fromLng: at(from)[1],
      fromLat: at(from)[2],
      toLng: at(to)[1],
      toLat: at(to)[2],
      flights,
      wing,
    })),
  globe: hubs,
};

const HUB_PROPS: Partial<ChartProps> = {
  dimension: "lng",
  metric: "lat",
  sizeField: "tons",
  labelField: "hub",
};
const PROPS: Partial<Record<FamilyChartType, Partial<ChartProps>>> = {
  choropleth: { dimension: "country", metric: "days" },
  bubbleMap: { ...HUB_PROPS, color: "region" },
  routeMap: {
    dimension: "fromLng",
    metric: "fromLat",
    longitudeField: "toLng",
    latitudeField: "toLat",
    sizeField: "flights",
    color: "wing",
    sourceField: "from",
    targetField: "to",
  },
  globe: { ...HUB_PROPS, centerLongitude: 130, centerLatitude: 25 },
};

export const SAMPLES = familySamples(ROWS, PROPS);
