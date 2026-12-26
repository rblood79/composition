/** geo family 의 새 차트 표본 — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). */
import { familySamples } from "./samples";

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

const ROWS = { map: () => SAMPLE_ROWS.map((row) => ({ ...row })) };
const PROPS = {
  map: { dimension: "lng", metric: "lat", labelField: "city" },
};

export const SAMPLES = familySamples(ROWS, PROPS);
