/**
 * ADR-352 Phase 6 — 평면 지도 (choropleth · bubble map · route map) 의 보기 하나. 처음 자리는 지역 맞춤 (`mapRegion`), 그
 * 위에 방문자의 자리 (`visit.camera`) 가 얹힌다. 나라 · 표식 · 경로 · 대상 · 끌기가 모두 이 변환을 쓴다.
 *
 * 화면 점 = 그림 영역의 가운데 + k (원시 좌표 − 보는 가운데), y 는 뒤집는다. 그림 영역 밖은 다각형을 잘라서 없앤다 — 그린
 * 모양과 가리키는 모양이 같다.
 */
import { r2 } from "../../scales";
import type {
  ChartMapRegion,
  ChartProps,
  ChartVisitView,
  Mark,
  PathMark,
  Rect,
} from "../../types";
import {
  MERCATOR_MAX_LATITUDE,
  rawProject,
  type MapProjection,
} from "../geo/projection";
import type { ChartCamera } from "../types";
import { emptyBox, growBox, type Box, type FlatCountry } from "./world";

export const MAX_ZOOM = 12;
/** 데이터에 맞출 때 둘레에 남기는 비율 · 가장 좁게 보는 폭 (도). */
const DATA_MARGIN = 0.12;
const DATA_MIN_SPAN = 12;

type Degrees = readonly [
  west: number,
  south: number,
  east: number,
  north: number,
];

const REGIONS: Record<Exclude<ChartMapRegion, "world" | "data">, Degrees> = {
  africa: [-20, -36, 54, 38],
  asia: [26, -11, 147, 55],
  europe: [-25, 34, 45, 71.5],
  northAmerica: [-168, 7, -52, 74],
  southAmerica: [-82, -56, -34, 13],
  oceania: [110, -48, 180, 1],
};
/** mercator 의 세계 — 땅이 거의 없는 남쪽 바다와 부풀려지는 북극을 뺀 위도. 옮겨 볼 수 있는 끝은 더 넓다. */
const MERCATOR_WORLD: Degrees = [-180, -56, 180, 72];
const MERCATOR_REACH: Degrees = [-180, -60, 180, 84];
const SPHERE: Degrees = [-180, -90, 180, 90];

export interface FlatView {
  projection: MapProjection;
  plot: Rect;
  zoom: number;
  k: number;
  /** 보는 가운데 (원시 좌표). */
  cx: number;
  cy: number;
  /** 처음 자리. */
  home: { k: number; cx: number; cy: number };
  /** 그림 영역이 덮는 원시 좌표. */
  window: Box;
}

export const flatProjectionOf = (
  props: Pick<ChartProps, "projection">,
): MapProjection =>
  props.projection === "naturalEarth" ? "naturalEarth" : "mercator";

/** 경위도 상자 → 원시 좌표 상자 (네 변을 따라 재어 휘는 투영도 덮는다). */
function rawBox(
  projection: MapProjection,
  [west, south, east, north]: Degrees,
): Box {
  const box = emptyBox();
  for (let i = 0; i <= 16; i++) {
    const lon = west + ((east - west) * i) / 16;
    const lat = south + ((north - south) * i) / 16;
    for (const [a, b] of [
      [lon, south],
      [lon, north],
      [west, lat],
      [east, lat],
    ] as const)
      growBox(box, ...rawProject(projection, a, b));
  }
  // (적도를 걸치면 가장 넓은 곳이 적도다.)
  if (south < 0 && north > 0) {
    growBox(box, ...rawProject(projection, west, 0));
    growBox(box, ...rawProject(projection, east, 0));
  }
  return box;
}

/** 원시 좌표 → 경위도. 구 밖의 자리는 가장 가까운 끝으로 묶는다. */
export function unproject(
  projection: MapProjection,
  x: number,
  y: number,
): [number, number] {
  const deg = 180 / Math.PI;
  const span = (lon: number) => Math.max(-180, Math.min(180, lon));
  if (projection === "mercator")
    return [span(x * deg), (2 * Math.atan(Math.exp(y)) - Math.PI / 2) * deg];
  // natural earth 의 y 는 위도만의 식이고 늘 커진다 — 반으로 나눠 찾는다. x 는 경도에 비례한다.
  let low = -90;
  let high = 90;
  for (let i = 0; i < 48; i++) {
    const mid = (low + high) / 2;
    if (rawProject(projection, 0, mid)[1] < y) low = mid;
    else high = mid;
  }
  const lat = (low + high) / 2;
  return [span((x / rawProject(projection, 180, lat)[0]) * 180), lat];
}

export type LonLat = readonly [longitude: number, latitude: number];

/** 데이터의 경위도 상자 — 점이 하나여도 둘레가 보인다. */
function dataRegion(points: readonly LonLat[]): Degrees | null {
  const box = emptyBox();
  for (const [lon, lat] of points) growBox(box, lon, lat);
  if (!(box.x1 >= box.x0)) return null;
  const spread = (low: number, high: number, limit: number) => {
    const span = Math.max(DATA_MIN_SPAN, (high - low) * (1 + DATA_MARGIN * 2));
    const mid = (low + high) / 2;
    return [
      Math.max(-limit, mid - span / 2),
      Math.min(limit, mid + span / 2),
    ] as const;
  };
  const [west, east] = spread(box.x0, box.x1, 180);
  const [south, north] = spread(box.y0, box.y1, MERCATOR_MAX_LATITUDE);
  return [west, south, east, north];
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(high, value));

type Base = Pick<FlatView, "projection" | "plot" | "home">;

/** 그 배율 · 가운데의 보기 — 땅이 화면 밖으로 나가지 않는 데까지 묶는다 (창이 세계보다 크면 그 축은 움직이지 않는다). */
function viewAt(base: Base, zoom: number, x: number, y: number): FlatView {
  const { projection, plot, home } = base;
  const own = clamp(Number.isFinite(zoom) ? zoom : 1, 1, MAX_ZOOM);
  const k = home.k * own;
  const w = plot.w / 2 / k;
  const h = plot.h / 2 / k;
  const world = rawBox(
    projection,
    projection === "mercator" ? MERCATOR_REACH : SPHERE,
  );
  const hold = (
    at: number,
    half: number,
    low: number,
    high: number,
    from: number,
  ) => clamp(at, Math.min(low + half, from), Math.max(high - half, from));
  const cx = hold(x, w, world.x0, world.x1, home.cx);
  const cy = hold(y, h, world.y0, world.y1, home.cy);
  return {
    projection,
    plot,
    home,
    zoom: own,
    k,
    cx,
    cy,
    window: { x0: cx - w, x1: cx + w, y0: cy - h, y1: cy + h },
  };
}

export function flatView(
  props: Pick<ChartProps, "projection" | "mapRegion" | "visit">,
  plot: Rect,
  /** 데이터의 자리 — `mapRegion: "data"` 가 맞춘다. */
  points: readonly LonLat[],
): FlatView {
  const projection = flatProjectionOf(props);
  const region = props.mapRegion ?? "world";
  const given =
    region === "data"
      ? dataRegion(points)
      : region === "world"
        ? null
        : REGIONS[region];
  const raw = rawBox(
    projection,
    given ?? (projection === "mercator" ? MERCATOR_WORLD : SPHERE),
  );
  const base: Base = {
    projection,
    plot,
    home: {
      k: Math.min(plot.w / (raw.x1 - raw.x0), plot.h / (raw.y1 - raw.y0)),
      cx: (raw.x0 + raw.x1) / 2,
      cy: (raw.y0 + raw.y1) / 2,
    },
  };
  const camera = props.visit?.camera;
  return leaning(
    camera
      ? viewAt(
          base,
          camera.zoom,
          ...rawProject(
            projection,
            clamp(camera.longitude, -180, 180),
            clamp(camera.latitude, -90, 90),
          ),
        )
      : viewAt(base, 1, base.home.cx, base.home.cy),
    props.visit?.tilt,
  );
}

/** 포인터를 따라 기운 만큼 옮긴다 — 처음 자리에서도 움직이도록 세계의 끝에 묶지 않는다. */
function leaning(
  view: FlatView,
  tilt: ChartVisitView["tilt"] | undefined,
): FlatView {
  if (!tilt) return view;
  const by = Math.PI / 180 / view.zoom;
  const dx = tilt.longitude * by;
  const dy = -tilt.latitude * by;
  const { x0, x1, y0, y1 } = view.window;
  return {
    ...view,
    cx: view.cx + dx,
    cy: view.cy + dy,
    window: { x0: x0 + dx, x1: x1 + dx, y0: y0 + dy, y1: y1 + dy },
  };
}

export const screenOf = (
  { plot, k, cx, cy }: FlatView,
  x: number,
  y: number,
): [number, number] => [
  plot.x + plot.w / 2 + k * (x - cx),
  plot.y + plot.h / 2 - k * (y - cy),
];
/** 경위도 → 화면 점. */
export const placeOf = (
  view: FlatView,
  lon: number,
  lat: number,
): [number, number] => screenOf(view, ...rawProject(view.projection, lon, lat));

export const inPlot = (plot: Rect, x: number, y: number): boolean =>
  x >= plot.x && x <= plot.x + plot.w && y >= plot.y && y <= plot.y + plot.h;

// ── 방문자 조작 ──

function cameraOf(view: FlatView): ChartCamera {
  const [longitude, latitude] = unproject(view.projection, view.cx, view.cy);
  return { zoom: view.zoom, longitude, latitude };
}
export const homeCamera = (view: FlatView): ChartCamera =>
  cameraOf(viewAt(view, 1, view.home.cx, view.home.cy));
export const panCamera = (
  view: FlatView,
  dx: number,
  dy: number,
): ChartCamera =>
  cameraOf(
    viewAt(view, view.zoom, view.cx - dx / view.k, view.cy + dy / view.k),
  );
export function zoomCamera(
  view: FlatView,
  factor: number,
  point: { x: number; y: number } | undefined,
): ChartCamera {
  const zoom = clamp(view.zoom * factor, 1, MAX_ZOOM);
  const shift = 1 / view.k - 1 / (view.home.k * zoom);
  const dx = point ? point.x - (view.plot.x + view.plot.w / 2) : 0;
  const dy = point ? point.y - (view.plot.y + view.plot.h / 2) : 0;
  return cameraOf(
    viewAt(view, zoom, view.cx + dx * shift, view.cy - dy * shift),
  );
}
/** 경위도 상자가 둘레에 틈을 두고 들어오는 자리. */
export function boxCamera(view: FlatView, box: Box): ChartCamera {
  const raw = rawBox(view.projection, [box.x0, box.y0, box.x1, box.y1]);
  const k =
    Math.min(view.plot.w / (raw.x1 - raw.x0), view.plot.h / (raw.y1 - raw.y0)) /
    1.3;
  return cameraOf(
    viewAt(view, k / view.home.k, (raw.x0 + raw.x1) / 2, (raw.y0 + raw.y1) / 2),
  );
}
/** 표식은 둘레의 나라가 보이는 배율로. */
export const pointCamera = (
  view: FlatView,
  lon: number,
  lat: number,
): ChartCamera =>
  cameraOf(
    viewAt(
      view,
      Math.max(view.zoom, 5),
      ...rawProject(view.projection, lon, lat),
    ),
  );

// ── 그리기 ──

/** 화면에서 이보다 가까운 점은 앞 점에 붙인다. */
const NEAR = 0.35;

/** 다각형 고리를 창 (원시 좌표) 으로 자른다 — Sutherland–Hodgman, 변마다 한 번. */
function clipRing(ring: Float64Array, w: Box): ArrayLike<number> {
  const limits = [w.x0, w.x1, w.y0, w.y1];
  let points: ArrayLike<number> = ring;
  for (let side = 0; side < 4 && points.length > 0; side++) {
    const axis = side >> 1;
    const sign = side % 2 ? -1 : 1;
    const limit = limits[side]!;
    const out: number[] = [];
    const n = points.length;
    let px = points[n - 2]!;
    let py = points[n - 1]!;
    let pd = sign * ((axis ? py : px) - limit);
    for (let i = 0; i < n; i += 2) {
      const x = points[i]!;
      const y = points[i + 1]!;
      const d = sign * ((axis ? y : x) - limit);
      if (d >= 0 !== pd >= 0) {
        const t = pd / (pd - d);
        out.push(px + t * (x - px), py + t * (y - py));
      }
      if (d >= 0) out.push(x, y);
      px = x;
      py = y;
      pd = d;
    }
    points = out;
  }
  return points;
}

export interface Drawn {
  d: string;
  bbox: Rect;
}

/** 화면 점 → path 글자. 모양 하나를 만드는 동안 상자를 같이 잰다. */
export class PathPen {
  private text = "";
  private box = emptyBox();

  /** 닫힌 고리 — `[x, y, x, y …]`. 이웃한 점이 한 자리면 하나만 남긴다. */
  polygon(points: ArrayLike<number>): void {
    // (작은 섬은 점을 솎으면 사라진다.)
    const near = points.length > 16 ? NEAR : 0;
    let text = "";
    let kept = 0;
    let lx = NaN;
    let ly = NaN;
    for (let i = 0; i < points.length; i += 2) {
      const x = points[i]!;
      const y = points[i + 1]!;
      if (Math.abs(x - lx) < near && Math.abs(y - ly) < near) continue;
      text += `${kept ? "L" : "M"}${r2(x)} ${r2(y)}`;
      growBox(this.box, x, y);
      lx = x;
      ly = y;
      kept++;
    }
    if (kept >= 3) this.text += `${text}Z`;
  }

  done(): Drawn | null {
    if (this.text === "") return null;
    const { x0, y0, x1, y1 } = this.box;
    return {
      d: this.text,
      bbox: { x: r2(x0), y: r2(y0), w: r2(x1 - x0), h: r2(y1 - y0) },
    };
  }
}

/** 나라 하나 — 보이는 땅이 없으면 null. */
export function drawCountry(
  view: FlatView,
  { rings, box }: FlatCountry,
): Drawn | null {
  const w = view.window;
  if (box.x1 < w.x0 || box.x0 > w.x1 || box.y1 < w.y0 || box.y0 > w.y1)
    return null;
  const whole =
    box.x0 >= w.x0 && box.x1 <= w.x1 && box.y0 >= w.y0 && box.y1 <= w.y1;
  const pen = new PathPen();
  for (const ring of rings) {
    const points = whole ? ring : clipRing(ring, w);
    const out = new Float64Array(points.length);
    for (let i = 0; i < points.length; i += 2) {
      const [x, y] = screenOf(view, points[i]!, points[i + 1]!);
      out[i] = x;
      out[i + 1] = y;
    }
    pen.polygon(out);
  }
  return pen.done();
}

/** 나라 사이의 선 — 바탕에 가까운 역할 색. */
export const BORDER = {
  strokePaint: "on-fill" as const,
  strokeWidth: 0.6,
};

/** 값을 싣지 않는 바탕 땅 (bubble map · route map) — 세계를 한 표식으로. */
export function landMark(
  view: FlatView,
  countries: readonly FlatCountry[],
): Mark[] {
  const d = countries.map((own) => drawCountry(view, own)?.d ?? "").join("");
  return d === ""
    ? []
    : [
        {
          kind: "path",
          d,
          bbox: { ...view.plot },
          fillRule: "evenodd",
          fillPaint: "step-0",
          ...BORDER,
        },
      ];
}

/** 위경선과 (natural earth) 구의 둘레선 — 격자 역할 색 한 표식. */
export function graticuleMark(
  view: FlatView,
  graticule: ChartProps["graticule"],
): PathMark[] {
  const step = Number(graticule);
  const round = view.projection === "naturalEarth";
  let d = "";
  const run = (points: readonly LonLat[]) => {
    points.forEach(([lon, lat], i) => {
      const [x, y] = placeOf(view, lon, lat);
      d += `${i ? "L" : "M"}${r2(x)} ${r2(y)}`;
    });
  };
  // (mercator 의 위경선은 곧다 — 점 둘이면 된다.)
  const pole = round ? 90 : 84;
  const lats = round
    ? Array.from({ length: 37 }, (_, i) => i * 5 - 90)
    : [-pole, pole];
  if (step > 0) {
    for (let lon = step - 180; lon < 180; lon += step)
      run(lats.map((lat): LonLat => [lon, lat]));
    for (let lat = step - 90; lat < pole; lat += step)
      if (lat > -pole)
        run([
          [-180, lat],
          [180, lat],
        ]);
  }
  if (round)
    run([
      ...lats.map((lat): LonLat => [-180, lat]),
      ...lats.map((lat): LonLat => [180, -lat]),
      [-180, -90],
    ]);
  return d === ""
    ? []
    : [
        {
          kind: "path",
          d,
          bbox: { ...view.plot },
          role: "grid",
          strokeWidth: 0.75,
          clip: { ...view.plot },
        },
      ];
}
