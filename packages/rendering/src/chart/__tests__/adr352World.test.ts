/**
 * ADR-352 Phase 6 — 짧은 글자로 옮긴 나라 경계 (`worldData.generated.ts`) 가 원본 (`world-atlas` JSON) 과 점 하나까지 같은가.
 * 기준은 원본 JSON 을 여기서 따로 푼 것이다 — 제품의 푸는 코드 (`world.ts`) 를 부르지 않는다.
 */
import { describe, expect, it } from "vitest";
import source from "world-atlas/countries-110m.json";
import { worldCountries } from "../families/geo/world";
import { WORLD_NAMES } from "../families/geo/worldNames.generated";

interface Source {
  transform: { scale: number[]; translate: number[] };
  arcs: number[][][];
  objects: {
    countries: {
      geometries: {
        id?: string;
        type: string;
        properties: { name: string };
        arcs: number[][] | number[][][];
      }[];
    };
  };
}
const topology = source as unknown as Source;
const { scale, translate } = topology.transform;
const arcs = topology.arcs.map((arc) => {
  let x = 0;
  let y = 0;
  return arc.map(([dx, dy]) => {
    x += dx!;
    y += dy!;
    return [x * scale[0]! + translate[0]!, y * scale[1]! + translate[1]!];
  });
});
const ring = (indexes: number[]) =>
  indexes.flatMap((index, k) => {
    const points = index < 0 ? [...arcs[~index]!].reverse() : arcs[index]!;
    return k === 0 ? points : points.slice(1);
  });
const { geometries } = topology.objects.countries;

describe("세계 나라 경계 데이터", () => {
  it("177 나라 — 다각형 · 구멍 · 점이 원본과 같다", () => {
    const expected = geometries.map((g) => ({
      id: g.id ?? "",
      polygons: (g.type === "Polygon"
        ? [g.arcs as number[][]]
        : (g.arcs as number[][][])
      ).map((polygon) => polygon.map(ring)),
    }));
    expect(expected).toHaveLength(177);
    expect(
      worldCountries().map(({ id, polygons }) => ({ id, polygons })),
    ).toEqual(expected);
  });

  it("구멍이 있는 나라는 구멍을 바깥 고리와 같은 다각형에 둔다 (남아프리카 — 레소토)", () => {
    const southAfrica = worldCountries().find((c) => c.id === "710")!;
    expect(southAfrica.polygons.map((p) => p.length)).toEqual([2]);
  });

  it("이름은 같은 순서다", () => {
    expect(WORLD_NAMES.split("|")).toEqual(
      geometries.map((g) => g.properties.name),
    );
  });
});
