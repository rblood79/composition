/**
 * ADR-194 Phase 1 — `PathShape` → SkiaNodeData `path` 노드 변환 계약.
 *
 * G1: fill / stroke / evenodd / bbox(offset 포함) 4축.
 *
 * bbox 가 필수인 이유 (R9): `renderCommands.ts` 의 AABB 컬링은
 * `cmd.width > 0 || cmd.height > 0` 일 때만 동작하고, 노드 좌표계 원점에서
 * 재는 extent 로 판정한다. `d` 만 있는 노드는 0 크기로 취급돼 컬링·Picture 캐시
 * 키가 무너진다. 따라서 converter 는 `x + width` / `y + height` 를 노드
 * width/height 로 실어 실제 그려지는 영역의 **상위집합** AABB 를 만든다.
 */
import { describe, expect, it } from "vitest";
import { specShapesToSkia } from "./specShapeConverter";

const TRIANGLE = "M 0 0 L 10 0 L 5 8 Z";

describe("specShapesToSkia — PathShape (ADR-194 Phase 1)", () => {
  it("fill 만 있는 path 는 fillColor 를 싣고 strokeColor 는 비운다", () => {
    const root = specShapesToSkia(
      [{ type: "path", d: TRIANGLE, width: 10, height: 8, fill: "#ff0000" }],
      "light",
      100,
      100,
    );
    const node = root.children?.[0];
    expect(node?.type).toBe("path");
    expect(node?.path?.d).toBe(TRIANGLE);
    expect(node?.path?.fillColor).toBeInstanceOf(Float32Array);
    expect(Array.from(node!.path!.fillColor!)).toEqual([1, 0, 0, 1]);
    expect(node?.path?.strokeColor).toBeUndefined();
  });

  it("stroke 만 있는 path 는 strokeColor/strokeWidth/cap/join 을 싣는다", () => {
    const root = specShapesToSkia(
      [
        {
          type: "path",
          d: TRIANGLE,
          width: 10,
          height: 8,
          stroke: "#0000ff",
          strokeWidth: 3,
          strokeCap: "square",
          strokeJoin: "bevel",
        },
      ],
      "light",
      100,
      100,
    );
    const node = root.children?.[0];
    expect(Array.from(node!.path!.strokeColor!)).toEqual([0, 0, 1, 1]);
    expect(node?.path?.strokeWidth).toBe(3);
    expect(node?.path?.strokeCap).toBe("square");
    expect(node?.path?.strokeJoin).toBe("bevel");
    expect(node?.path?.fillColor).toBeUndefined();
  });

  // Chart 면 (2026-11-29) — 같은 색에 stop 마다 다른 alpha (× fillAlpha), 두 점은 `d` 좌표계 그대로.
  it("fillGradient 는 stop 마다 색 4 채널 · 위치를 싣는다 (alpha = fillAlpha × stop)", () => {
    const root = specShapesToSkia(
      [
        {
          type: "path",
          d: TRIANGLE,
          width: 10,
          height: 8,
          fill: "#ff0000",
          fillAlpha: 0.5,
          fillGradient: {
            x1: 0,
            y1: 8,
            x2: 0,
            y2: 0,
            stops: [
              { offset: 0, alpha: 0.3 },
              { offset: 0.8, alpha: 1 },
            ],
          },
        },
      ],
      "light",
      100,
      100,
    );
    const gradient = root.children?.[0]?.path?.fillGradient;
    expect(gradient?.start).toEqual([0, 8]);
    expect(gradient?.end).toEqual([0, 0]);
    expect(gradient?.positions).toEqual([0, 0.8]);
    const colors = Array.from(gradient!.colors);
    expect(colors.slice(0, 3)).toEqual([1, 0, 0]);
    expect(colors[3]).toBeCloseTo(0.15, 5);
    expect(colors.slice(4, 7)).toEqual([1, 0, 0]);
    expect(colors[7]).toBeCloseTo(0.5, 5);
  });

  it("fillGradient 가 없으면 gradient 필드도 없다", () => {
    const root = specShapesToSkia(
      [{ type: "path", d: TRIANGLE, width: 10, height: 8, fill: "#ff0000" }],
      "light",
      100,
      100,
    );
    expect(root.children?.[0]?.path?.fillGradient).toBeUndefined();
  });

  it("fillRule evenodd 를 그대로 운반한다 (기본은 미지정)", () => {
    const evenodd = specShapesToSkia(
      [
        {
          type: "path",
          d: TRIANGLE,
          width: 10,
          height: 8,
          fill: "#000000",
          fillRule: "evenodd",
        },
      ],
      "light",
      100,
      100,
    );
    expect(evenodd.children?.[0]?.path?.fillRule).toBe("evenodd");

    const nonzero = specShapesToSkia(
      [{ type: "path", d: TRIANGLE, width: 10, height: 8, fill: "#000000" }],
      "light",
      100,
      100,
    );
    expect(nonzero.children?.[0]?.path?.fillRule).toBeUndefined();
  });

  it("bbox — 노드 width/height 는 offset 을 포함한 원점 기준 extent (R9 컬링)", () => {
    const root = specShapesToSkia(
      [
        {
          type: "path",
          d: TRIANGLE,
          x: 40,
          y: 25,
          width: 10,
          height: 8,
          fill: "#000000",
        },
      ],
      "light",
      200,
      200,
    );
    const node = root.children?.[0];
    // 노드 자체는 부모 좌표계 원점에 서고(라인 shape 동형), 그려지는 위치는 offset 이 만든다.
    expect(node?.x).toBe(0);
    expect(node?.y).toBe(0);
    expect(node?.path?.offsetX).toBe(40);
    expect(node?.path?.offsetY).toBe(25);
    // AABB 는 [0,0,50,33] — 실제 그려지는 [40,25,50,33] 의 상위집합이라 오컬링이 없다.
    expect(node?.width).toBe(50);
    expect(node?.height).toBe(33);
    expect(node!.width > 0 || node!.height > 0).toBe(true);
  });

  it("offset 미지정 시 0 이고 width/height 는 bbox 그대로", () => {
    const root = specShapesToSkia(
      [{ type: "path", d: TRIANGLE, width: 10, height: 8, fill: "#000000" }],
      "light",
      100,
      100,
    );
    const node = root.children?.[0];
    expect(node?.path?.offsetX).toBe(0);
    expect(node?.path?.offsetY).toBe(0);
    expect(node?.width).toBe(10);
    expect(node?.height).toBe(8);
  });
});

// ADR-352 Phase 1-C — 격자 끝 흐림: 선 도형의 `fade` (두 점 + stop) 가 노드까지 닿는다 (path 의 `fade` 와 같은 모양).
describe("specShapesToSkia — LineShape 의 끝 흐림 (ADR-352)", () => {
  const line = {
    type: "line" as const,
    x1: 10,
    y1: 40,
    x2: 90,
    y2: 40,
    stroke: "#ff0000",
    strokeWidth: 1,
    strokeDasharray: [2, 5],
  };
  it("fade 가 있으면 두 점 · 배율 · 자리로 싣고, 없으면 키가 없다", () => {
    const faded = specShapesToSkia(
      [
        {
          ...line,
          fade: {
            x1: 10,
            y1: 40,
            x2: 90,
            y2: 40,
            stops: [
              { offset: 0, alpha: 0 },
              { offset: 0.1, alpha: 1 },
              { offset: 0.9, alpha: 1 },
              { offset: 1, alpha: 0 },
            ],
          },
        },
      ],
      "light",
      100,
      100,
    ).children?.[0];
    expect(faded?.type).toBe("line");
    expect(faded?.line?.fade).toEqual({
      start: [10, 40],
      end: [90, 40],
      alphas: [0, 1, 1, 0],
      positions: [0, 0.1, 0.9, 1],
    });
    expect(faded?.line?.strokeDasharray).toEqual([2, 5]);
    const plain = specShapesToSkia([line], "light", 100, 100).children?.[0];
    expect(plain?.line && "fade" in plain.line).toBe(false);
  });
});
