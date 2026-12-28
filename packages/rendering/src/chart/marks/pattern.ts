import type { ChartMarkPattern } from "../types";

/**
 * ADR-352 Phase 7-B — 채우기 무늬의 기하. 한 칸 (`w` × `h` px) 의 채운 path 이고 그림의 원점에서 되풀이한다. DOM 은 SVG
 * `<pattern>` 의 mask 로, Skia 는 같은 칸을 되풀이하는 shader 로 그 자리에만 칠을 남긴다. `stripes` 는 이 표에 없다 —
 * 45° 로 돌린 띠라 `effects.ts` 의 식 (`chartStripeLines`) 을 그대로 쓴다.
 */
export interface ChartPatternTile {
  w: number;
  h: number;
  d: string;
}

const dot = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

export const CHART_PATTERN_TILES: Readonly<
  Record<Exclude<ChartMarkPattern, "stripes">, ChartPatternTile>
> = {
  lines: { w: 6, h: 6, d: "M0 2H6V3.5H0Z" },
  dots: { w: 7, h: 7, d: dot(3.5, 3.5, 1.5) },
  grid: { w: 7, h: 7, d: "M0 0H7V1H1V7H0Z" },
  checks: { w: 8, h: 8, d: "M0 0H4V4H0ZM4 4H8V8H4Z" },
  crosses: { w: 11, h: 11, d: "M5 3H6V5H8V6H6V8H5V6H3V5H5Z" },
  waves: {
    w: 12,
    h: 6,
    d: "M0 2Q3 -1 6 2T12 2V3.3Q9 6.3 6 3.3T0 3.3Z",
  },
  dashes: { w: 7, h: 7, d: "M1.5 5L4.5 1.5L5.4 2.2L2.4 5.7Z" },
};
