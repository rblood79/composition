/**
 * 고친 버그를 속성으로 — Canvas 페이지 배치 (ADR-232). 실제 wasm 엔진을 돌린다.
 *
 * - 53d63e001: 명시 열 밖 칸에 고정한 페이지가 implicit 열을 만들어 「열 수」 를 줄여도 배치가
 *   그대로였다 → auto 방향의 페이지는 언제나 설정한 열 수 안에 놓인다.
 * - 53d63e001 · 74546fecf: 고정 칸이 겹치면 (clamp 뒤 같은 칸 · 같은 칸 두 번) 엔진이 페이지를
 *   겹쳐 그렸다 → 어떤 고정 · 열 수 · 방향에서도 두 페이지의 사각형은 겹치지 않는다.
 */
import fc from "fast-check";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { initEngineWasm, isEngineReady } from "../wasm-bindings/engineWasm";
import { __resetPagePlacementMemo, derivePagePositions } from "./pagePlacement";

const GAP = 80;
const W = 1920;
const H = 1080;

beforeAll(async () => {
  await initEngineWasm();
  expect(isEngineReady()).toBe(true);
});
beforeEach(() => __resetPagePlacementMemo());

const scene = fc
  .record({
    n: fc.integer({ min: 1, max: 9 }),
    columns: fc.integer({ min: 1, max: 6 }),
    direction: fc.constantFrom(
      "auto" as const,
      "vertical" as const,
      "horizontal" as const,
    ),
    pins: fc.array(
      fc.record({
        page: fc.nat(),
        column: fc.integer({ min: 1, max: 8 }),
        row: fc.integer({ min: 1, max: 4 }),
      }),
      { maxLength: 6 },
    ),
  })
  .map(({ n, columns, direction, pins }) => {
    const pages = Array.from({ length: n }, (_, i) => ({ id: `p${i}` }));
    const placements: Record<
      string,
      { style: { gridColumnStart: number; gridRowStart: number } }
    > = {};
    for (const pin of pins)
      placements[`p${pin.page % n}`] = {
        style: { gridColumnStart: pin.column, gridRowStart: pin.row },
      };
    return { pages, columns, direction, placements };
  });

const derive = (input: {
  pages: { id: string }[];
  columns: number;
  direction: "auto" | "vertical" | "horizontal";
  placements: object;
}) =>
  derivePagePositions({
    pages: input.pages,
    pageSizes: Object.fromEntries(
      input.pages.map((p) => [p.id, { width: W, height: H }]),
    ),
    pageLayout: {
      direction: input.direction,
      gap: GAP,
      columns: input.columns,
      placements: input.placements as never,
    },
    activeBreakpoint: "desktop",
  });

describe("page placement — properties of fixed bugs", () => {
  it("no two pages overlap, whatever is pinned (53d63e001 · 74546fecf)", () => {
    fc.assert(
      fc.property(scene, (input) => {
        const positions = derive(input);
        expect(positions).not.toBeNull();
        const rects = input.pages.map((p) => positions![p.id]!);
        for (let i = 0; i < rects.length; i += 1)
          for (let j = i + 1; j < rects.length; j += 1) {
            const a = rects[i]!;
            const b = rects[j]!;
            const apart =
              a.x + W <= b.x + 0.5 ||
              b.x + W <= a.x + 0.5 ||
              a.y + H <= b.y + 0.5 ||
              b.y + H <= a.y + 0.5;
            expect(apart, JSON.stringify({ input, a, b })).toBe(true);
          }
      }),
      { numRuns: 200 },
    );
  });

  it("auto pages stay within the set column count, pins included (53d63e001)", () => {
    fc.assert(
      fc.property(scene, (input) => {
        const positions = derive({ ...input, direction: "auto" });
        const stride = W + GAP;
        for (const page of input.pages) {
          const column = Math.round(positions![page.id]!.x / stride);
          expect(column).toBeGreaterThanOrEqual(0);
          expect(column).toBeLessThan(input.columns);
        }
      }),
      { numRuns: 200 },
    );
  });
});
