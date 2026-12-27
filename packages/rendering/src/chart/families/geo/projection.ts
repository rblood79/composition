/**
 * 지도 투영 — reaviz `Map` `getProjection` 그대로 (d3-geo):
 *
 * - mercator (기본): `geoMercator().fitSize([w, h], world).center([0, 35])`
 * - naturalEarth: `geoNaturalEarth1().fitSize([w, h], world).center([0, 0])`
 *
 * `fitSize` = 원시 투영 좌표 (scale 1, y 위가 +) 의 범위가 상자에 들어가는 가장 큰 배율 k 와 가운데 맞춤 이동
 * (d3 `fit.js`), `center([λ, φ])` 는 그 뒤에 그 점이 이동 자리로 오게 한다 — 화면 점 = `[tx + k (x − xc),
 * ty − k (y − yc)]`. 범위는 그리지 않는 남극까지 넣는다 (reaviz 는 맞춤에 전체 data 를 넘긴다).
 *
 * mercator 는 d3 가 위도 ±85.0511° (정사각형 세계 — `clipExtent` 자동) 에서 자르므로 위도를 그 안으로 묶는다.
 * natural earth 는 남극 고리가 남극점을 두르므로 범위에 남극점 (−90°) 을 넣는다 (d3 가 극을 두른 고리를 그 점까지
 * 닫는다). d3 의 큰 원 재표본 (adaptive resampling) 은 이 데이터 (110m — 점 사이 9° 이하) 에서 점을 더하지 않아
 * 두지 않는다 — reaviz story 스냅샷 (500 × 350) 과 두 투영 모두 0.001px 안에서 같다 (`reavizMap.test.ts`).
 */
import { ANTARCTICA_ID, worldCountries } from "./world";

export type MapProjection = "mercator" | "naturalEarth";

/** d3 `geoMercator` 의 자르기 위도 — atan(sinh π). */
export const MERCATOR_MAX_LATITUDE =
  (Math.atan(Math.sinh(Math.PI)) * 180) / Math.PI;
/** reaviz `getProjection` 의 `center` 위도 (mercator 35° · natural earth 0°). */
const CENTER_LATITUDE: Record<MapProjection, number> = {
  mercator: 35,
  naturalEarth: 0,
};

const RAD = Math.PI / 180;

/** 원시 투영 (도 → scale 1 좌표, y 위가 +). 평면 지도 (`../atlas`) 도 이 식 하나를 쓴다. */
export function rawProject(
  projection: MapProjection,
  lon: number,
  lat: number,
): [number, number] {
  if (projection === "mercator") {
    const phi =
      Math.max(-MERCATOR_MAX_LATITUDE, Math.min(MERCATOR_MAX_LATITUDE, lat)) *
      RAD;
    return [lon * RAD, Math.log(Math.tan(Math.PI / 4 + phi / 2))];
  }
  // d3-geo `geoNaturalEarth1Raw`.
  const lambda = lon * RAD;
  const phi = lat * RAD;
  const phi2 = phi * phi;
  const phi4 = phi2 * phi2;
  return [
    lambda *
      (0.8707 -
        0.131979 * phi2 +
        phi4 * (-0.013791 + phi4 * (0.003971 * phi2 - 0.001529 * phi4))),
    phi *
      (1.007226 +
        phi2 *
          (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4))),
  ];
}

interface Bounds {
  x0: number;
  x1: number;
  /** 화면 방향 (아래가 +) — d3 `bounds` 와 같다. */
  y0: number;
  y1: number;
}

const boundsCache = new Map<MapProjection, Bounds>();

function worldBounds(projection: MapProjection): Bounds {
  const hit = boundsCache.get(projection);
  if (hit) return hit;
  const b: Bounds = {
    x0: Infinity,
    x1: -Infinity,
    y0: Infinity,
    y1: -Infinity,
  };
  const add = (x: number, y: number) => {
    b.x0 = Math.min(b.x0, x);
    b.x1 = Math.max(b.x1, x);
    b.y0 = Math.min(b.y0, -y);
    b.y1 = Math.max(b.y1, -y);
  };
  for (const country of worldCountries()) {
    for (const ring of country.rings)
      for (const [lon, lat] of ring) {
        const [x, y] = rawProject(projection, lon, lat);
        add(x, y);
      }
    if (country.id === ANTARCTICA_ID && projection === "naturalEarth") {
      const [x, y] = rawProject(projection, 0, -90);
      add(x, y);
    }
  }
  boundsCache.set(projection, b);
  return b;
}

export interface MapFit {
  projection: MapProjection;
  k: number;
  tx: number;
  ty: number;
  /** `center` 의 원시 y. */
  yc: number;
}

/** d3 `fitSize([w, h], world)` + reaviz `center`. 상자 원점 (0, 0) 기준. */
export function fitWorld(
  projection: MapProjection,
  w: number,
  h: number,
): MapFit {
  const b = worldBounds(projection);
  const k = Math.min(w / (b.x1 - b.x0), h / (b.y1 - b.y0));
  return {
    projection,
    k,
    tx: (w - k * (b.x1 + b.x0)) / 2,
    ty: (h - k * (b.y1 + b.y0)) / 2,
    yc: rawProject(projection, 0, CENTER_LATITUDE[projection])[1],
  };
}

/** 경위도 (도) → 상자 안 화면 점. */
export function projectPoint(
  fit: MapFit,
  lon: number,
  lat: number,
): [number, number] {
  const [x, y] = rawProject(fit.projection, lon, lat);
  return [fit.tx + fit.k * x, fit.ty - fit.k * (y - fit.yc)];
}
