import { describe, expect, it } from "vitest";
import type { CatalogResolvedFillLayer } from "../../../../../../packages/shared/src/catalog/document/types";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { applyCatalogAuthoredPaint } from "../authoredPaintCanvas";
import type { CatalogConsumerNode } from "../compositionRoot";
import { catalogDomStyle } from "../domBinding";

/**
 * 작성 칠 (Fill 패널) 은 rule 바탕을 대신한다 — 두 consumer 가 같다 (D3 대칭, 2026-11-30 /fix).
 *
 * Canvas 는 칠이 있으면 상자 바탕 (`box.fillColor`) 을 칠의 값으로 바꾼다 (`authoredPaint` — 그라데이션 ·
 * 여러 층 · 모두 꺼진 칠이면 투명, 층은 그 위에). DOM 은 단층 단색만 `background-color` 를 내고 그 밖에는
 * `background-image` 만 내서, 생성 시트의 rule 바탕 (Chart `{color.layer-1}`) 이 투명 stop 아래로 보였다
 * (live: 검은 부모 안 Chart 의 투명 → 흰 그라데이션 — Canvas 는 투명 쪽이 검정, Publish 는 #f8f8f8).
 */
const rect = { x: 0, y: 0, width: 100, height: 40 };
const RULE_FILL = "#f8f8f8";
const node = (fills: CatalogResolvedFillLayer[]): CatalogConsumerNode => ({
  id: "n",
  sourceId: "project:node:n",
  definitionId: "lib:definition:frame",
  bindingId: "frame",
  definitionMode: "native",
  parentId: "",
  children: [],
  props: {},
  // rule 바탕 — resolver 가 record 에 싣는 휴지 칠 (DOM inline · Canvas fillColor 의 출처).
  visual: { fill: RULE_FILL },
  layout: {},
  sizing: {},
  slot: undefined,
  name: undefined,
  regions: undefined,
  placeholder: undefined,
  instancePath: ["project:node:n"],
  fills,
});
const ruleBox = (): SkiaNodeData => ({
  type: "box",
  elementId: "n",
  ...rect,
  visible: true,
  box: { fillColor: Float32Array.of(0.97, 0.97, 0.97, 1), borderRadius: 0 },
});
const gradient = (enabled = true): CatalogResolvedFillLayer => ({
  kind: "linear-gradient",
  id: "g",
  enabled,
  opacity: 1,
  blendMode: "normal",
  stops: [
    { color: "#00000000", position: 0 },
    { color: "#ffffffff", position: 1 },
  ],
  rotation: 90,
});
const color = (hex: string, enabled = true): CatalogResolvedFillLayer => ({
  kind: "color",
  id: `c${hex}`,
  enabled,
  opacity: 1,
  blendMode: "normal",
  color: hex,
});

/**
 * Canvas 가 칠하는 바탕 층 (아래 → 위) — `renderBox` 순서: `fillUnderlays`, 맨 위는 `box.fill` (shader · 단색)
 * 이고 없으면 `box.fillColor`. 맨 위가 shader 면 `fillColor` 는 칠해지지 않는다.
 */
const canvasLayers = (fills: CatalogResolvedFillLayer[]) => {
  const box = applyCatalogAuthoredPaint(node(fills), ruleBox(), rect).box!;
  return [
    ...(box.fillUnderlays ?? []),
    box.fill ?? { type: "color" as const, rgba: Array.from(box.fillColor) },
  ];
};
const paintsRuleFill = (fills: CatalogResolvedFillLayer[]) =>
  canvasLayers(fills).some(
    (layer) =>
      layer.type === "color" &&
      layer.rgba[3]! > 0 &&
      Math.abs(layer.rgba[0]! - 0.97) < 0.01,
  );

describe("작성 칠 = rule 바탕 대체 (Canvas · DOM)", () => {
  it.each([
    ["그라데이션 단층 (투명 stop)", [gradient()]],
    ["여러 층 (아래 반투명 단색 + 위 그라데이션)", [color("#ff000080"), gradient()]],
    ["모두 꺼진 칠", [gradient(false), color("#00ff00ff", false)]],
  ] as const)("%s — rule 바탕을 그리지 않는다", (_name, fills) => {
    // Canvas: rule 바탕 색을 칠하는 층이 없다 (층은 자기 알파로만).
    expect(paintsRuleFill([...fills])).toBe(false);
    // DOM: 시트의 rule 바탕을 inline 투명으로 덮는다.
    expect(catalogDomStyle(node([...fills])).backgroundColor).toBe(
      "transparent",
    );
  });

  it("단층 단색은 그 색이 바탕이다 (두 consumer)", () => {
    const fills = [color("#ff000080")];
    const layers = canvasLayers(fills);
    expect(layers).toHaveLength(1);
    const [top] = layers;
    expect(top?.type).toBe("color");
    expect((top as { rgba: ArrayLike<number> }).rgba[3]).toBeCloseTo(0.5, 2);
    expect(catalogDomStyle(node(fills)).backgroundColor).toBe(
      "rgba(255, 0, 0, 0.502)",
    );
  });

  it("칠이 없으면 rule 바탕이 남는다", () => {
    expect(catalogDomStyle(node([])).backgroundColor).not.toBe("transparent");
  });
});
