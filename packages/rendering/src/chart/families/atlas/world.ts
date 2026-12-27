/**
 * ADR-352 Phase 6 — 나라 경계를 투영마다 한 번 미리 푼 것. 확대 · 이동은 프레임마다 도는 계산이라, 그때는 배율과 이동만 곱한다.
 *
 * 남극은 mercator 에서 그리지 않는다 (극이 무한대 — 기존 Map 과 같은 정책). natural earth 는 둥근 둘레선이 있어 남극까지
 * 그린다: 해안선이 ±180° 에서 끝나므로 그 양 끝을 남극점까지 이어 닫는다.
 */
import { rawProject, type MapProjection } from "../geo/projection";
import { ANTARCTICA_ID, worldCountries, type Position } from "../geo/world";
import { WORLD_NAMES } from "../geo/worldNames.generated";

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface FlatCountry {
  /** `worldCountries()` 의 자리 — 대상 id 가 쓴다. */
  index: number;
  id: string;
  name: string;
  /** [x, y, x, y …] — 원시 투영 좌표 (y 위가 +). */
  rings: readonly Float64Array[];
  box: Box;
}

const NAMES = WORLD_NAMES.split("|");
export const countryName = (index: number): string => NAMES[index]!;

let codes: ReadonlyMap<string, number> | undefined;
/** 나라 코드 → 자리 (코드 없는 셋은 들지 않는다). */
export function countryIndex(code: string): number | undefined {
  codes ??= new Map(
    worldCountries().flatMap(({ id }, i): [string, number][] =>
      id === "" ? [] : [[id, i]],
    ),
  );
  return codes.get(code);
}

export const emptyBox = (): Box => ({
  x0: Infinity,
  y0: Infinity,
  x1: -Infinity,
  y1: -Infinity,
});
export function growBox(box: Box, x: number, y: number): void {
  if (x < box.x0) box.x0 = x;
  if (x > box.x1) box.x1 = x;
  if (y < box.y0) box.y0 = y;
  if (y > box.y1) box.y1 = y;
}

/** 극을 두른 고리 (경도가 한 바퀴 돈다) 를 남극점까지 이어 닫는다. */
function closeAtPole(ring: readonly Position[]): readonly Position[] {
  // (원본의 고리는 [−180, …] 에서 시작해 [180, …] 를 지나 처음으로 돌아온다.)
  const end = ring.findIndex(([lon]) => lon === 180);
  return end < 0
    ? ring
    : [...ring.slice(0, end + 1), [180, -90], [-180, -90], ring[0]!];
}

const cache = new Map<MapProjection, readonly FlatCountry[]>();

export function flatCountries(
  projection: MapProjection,
): readonly FlatCountry[] {
  let out = cache.get(projection);
  if (!out) {
    out = worldCountries().flatMap((country, index): FlatCountry[] => {
      const south = country.id === ANTARCTICA_ID;
      if (south && projection === "mercator") return [];
      const box = emptyBox();
      const rings = country.rings.map((given) => {
        const ring = south ? closeAtPole(given) : given;
        const flat = new Float64Array(ring.length * 2);
        ring.forEach(([lon, lat], i) => {
          const [x, y] = rawProject(projection, lon, lat);
          flat[i * 2] = x;
          flat[i * 2 + 1] = y;
          growBox(box, x, y);
        });
        return flat;
      });
      return [{ index, id: country.id, name: countryName(index), rings, box }];
    });
    cache.set(projection, out);
  }
  return out;
}

/** 나라의 본토 (가장 큰 땅과 그 곁의 땅) 의 경위도 상자 — 먼 섬 · 해외 영토는 뺀다. */
export function mainlandBox(index: number): Box {
  const parts = worldCountries()[index]!.rings.map((ring) => {
    const box = emptyBox();
    let area = 0;
    for (let i = 0; i < ring.length; i++) {
      const [x, y] = ring[i]!;
      const [nx, ny] = ring[(i + 1) % ring.length]!;
      growBox(box, x, y);
      area += (x * ny - nx * y) * Math.cos((y * Math.PI) / 180);
    }
    return { box, area: Math.abs(area) };
  });
  const main = parts.reduce((a, b) => (b.area > a.area ? b : a)).box;
  const reach = Math.max(
    3,
    0.08 * Math.max(main.x1 - main.x0, main.y1 - main.y0),
  );
  const out = { ...main };
  for (const { box } of parts)
    if (
      box.x0 <= main.x1 + reach &&
      box.x1 >= main.x0 - reach &&
      box.y0 <= main.y1 + reach &&
      box.y1 >= main.y0 - reach
    ) {
      growBox(out, box.x0, box.y0);
      growBox(out, box.x1, box.y1);
    }
  return out;
}
