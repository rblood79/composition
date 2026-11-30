/**
 * 세계 나라 경계 — `world-atlas` 2.0.2 `countries-110m.json` (Natural Earth 1:110m, TopoJSON). reaviz `Map` story 가
 * 쓰는 것과 같은 파일이다 (`feature(geojson, geojson.objects.countries)`). 이 파일은 geo family chunk 에만 든다
 * (`registry.ts` 의 `import("./geo")`) — 첫 화면 번들 밖.
 *
 * 해석 (topojson-client `feature` 와 같은 결과): 호 (arc) 는 정수 차분 + `transform` (scale · translate) 으로 되돌리고,
 * 음수 호 번호 `~i` 는 거꾸로 읽고, 고리는 이어 붙인 호의 첫 점을 뺀다.
 *
 * 날짜변경선 (±180°) 을 넘는 고리 (Fiji · Russia — 두 번 넘는다) 는 d3-geo 가 그릴 때 그 선에서 잘라 두 고리로
 * 나눈다 (`clipAntimeridian`). 같은 결과를 여기서 한 번 만든다 — 경도를 이어지게 펴고 ±180° 선에서 자른 뒤 넘은 쪽을
 * 360° 옮긴다. 남극 (한 번 넘는다 — 극을 두른 고리) 은 그리지 않으므로 (reaviz `renderCountry` 가 `id === "010"`
 * 을 뺀다) 자르지 않는다 — 화면 맞춤 범위에만 들어간다.
 *
 * 해석 · 자르기는 처음 쓸 때 한 번 (그림 크기와 무관) — 크기마다 하는 일은 투영의 선형 변환뿐이다.
 */
import topology from "world-atlas/countries-110m.json";

type Position = readonly [number, number];

interface TopoGeometry {
  type: string;
  id?: string;
  properties?: { name?: string };
  arcs?: number[][] | number[][][];
}

interface Topology {
  transform: { scale: [number, number]; translate: [number, number] };
  arcs: number[][][];
  objects: { countries: { geometries: TopoGeometry[] } };
}

export interface WorldCountry {
  /** ISO 3166-1 숫자 코드 (world-atlas `id`) — 남극 = "010". */
  id: string;
  name: string;
  /** 경위도 (도) 고리들 — 날짜변경선에서 자른 뒤. */
  rings: Position[][];
}

/** 남극 — 그리지 않는다 (reaviz `Map` `renderCountry`). */
export const ANTARCTICA_ID = "010";

/** 이어진 고리를 ±180° 선에서 자른다 (두 번 넘는 고리만 — 그 밖은 그대로). */
export function splitAntimeridian(ring: readonly Position[]): Position[][] {
  let jumps = 0;
  for (let i = 1; i < ring.length; i++)
    if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) jumps++;
  if (jumps === 0 || jumps % 2 === 1) return [ring.slice()];
  // 경도를 앞 점에 이어지게 편다 (넘는 곳에서 ±360).
  const unwrapped: [number, number][] = [[ring[0][0], ring[0][1]]];
  for (let i = 1; i < ring.length; i++) {
    const prev = unwrapped[i - 1][0];
    let lon = ring[i][0];
    while (lon - prev > 180) lon -= 360;
    while (prev - lon > 180) lon += 360;
    unwrapped.push([lon, ring[i][1]]);
  }
  const edge = unwrapped.some(([lon]) => lon > 180) ? 180 : -180;
  const within = (lon: number) => (edge > 0 ? lon <= edge : lon >= edge);
  const beyond = (lon: number) => (edge > 0 ? lon >= edge : lon <= edge);
  // 한 직선 (경도 = edge) 에 대한 Sutherland–Hodgman 자르기.
  const clip = (keep: (lon: number) => boolean): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < unwrapped.length; i++) {
      const a = unwrapped[i];
      const b = unwrapped[(i + 1) % unwrapped.length];
      const ka = keep(a[0]);
      if (ka) out.push(a);
      if (ka !== keep(b[0])) {
        const t = (edge - a[0]) / (b[0] - a[0]);
        out.push([edge, a[1] + t * (b[1] - a[1])]);
      }
    }
    return out;
  };
  const inside = clip(within);
  const outside = clip(beyond).map(
    ([lon, lat]) => [lon - 2 * edge, lat] as [number, number],
  );
  return [inside, outside].filter((r) => r.length >= 3);
}

function decode(topo: Topology): WorldCountry[] {
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  const arcs: Position[][] = topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty] as const;
    });
  });
  const arcAt = (i: number): readonly Position[] =>
    i < 0 ? arcs[~i].slice().reverse() : arcs[i];
  const ringOf = (indexes: readonly number[]): Position[] => {
    const out: Position[] = [];
    indexes.forEach((index, k) => {
      const points = arcAt(index);
      out.push(...(k === 0 ? points : points.slice(1)));
    });
    return out;
  };
  const countries: WorldCountry[] = [];
  for (const geometry of topo.objects.countries.geometries) {
    const polygons =
      geometry.type === "Polygon"
        ? [geometry.arcs as number[][]]
        : geometry.type === "MultiPolygon"
          ? (geometry.arcs as number[][][])
          : [];
    const id = String(geometry.id ?? "");
    const rings: Position[][] = [];
    for (const polygon of polygons)
      for (const ring of polygon) {
        const points = ringOf(ring);
        if (id === ANTARCTICA_ID) rings.push(points);
        else rings.push(...splitAntimeridian(points));
      }
    countries.push({ id, name: geometry.properties?.name ?? "", rings });
  }
  return countries;
}

let cache: readonly WorldCountry[] | null = null;

/** 나라 177 (남극 포함 — 그릴 때 뺀다). 처음 부를 때 한 번 해석한다. */
export function worldCountries(): readonly WorldCountry[] {
  cache ??= decode(topology as unknown as Topology);
  return cache;
}
