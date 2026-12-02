/**
 * ADR-328 Phase 1 (contract 93) — Chart `layers` 의 저장 계약. 레이어 항목은 scalar 칸 외에 `radius` (수 둘) ·
 * `derive` (평평한 객체) 를 품으므로 값 종류 `chartLayers` (`catalogChartLayersFit`) 가 모양을 본다. 뜻 (종류 · 묶음 ·
 * id 중복 · 값 필드) 은 문서가 아니라 scene 이 진단한다 (`resolveChartLayers` — 그 레이어만 빼고 그린다).
 */
import { describe, expect, it } from "vitest";
import { CHART_LAYER_TYPES } from "@composition/rendering/chart/layerGroups";
import { chartLayerKeys } from "@composition/rendering/chart/layers";
import { chartBinding } from "../../bindings/Chart.binding";
import {
  CHART_LAYER_VALUE_KEYS,
  catalogChartLayersFit,
} from "../chartLayersValue";
import {
  buildCodeCatalogLibrary,
  catalogTypeDefinitionId,
} from "../codeCatalogLibrary";
import { createG1Fixture } from "../fixture";
import { CatalogGraph } from "../graph";
import type { CatalogDocument, CatalogEntry, NodeEntry } from "../types";
import { CatalogValidationError } from "../validation";

const documentWithChart = (props: NodeEntry["props"]) => {
  const { document } = createG1Fixture();
  const project = document.entries[document.projectId];
  const page = document.entries["project:page:main"] as Extract<
    CatalogEntry,
    { kind: "page" }
  >;
  const node: NodeEntry = {
    kind: "node",
    id: "project:node:chart",
    definitionId: catalogTypeDefinitionId("Chart"),
    children: [],
    props,
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  return {
    ...document,
    entries: {
      [project.id]: project,
      [page.id]: { ...page, children: [node.id] },
      [node.id]: node,
    },
  } as CatalogDocument;
};

const LAYERS = [
  { id: "L1", type: "radialArea", value: "target", radius: [40, 70] },
  {
    id: "L2",
    type: "radialScatter",
    value: "#f1",
    label: "Goal",
    dotRadius: 5,
  },
  {
    id: "L3",
    type: "line",
    value: "v",
    derive: { kind: "movingAverage", window: 3 },
  },
  { id: "L4", type: "area", value: "hi", valueLow: "lo", axis: "secondary" },
];

describe("ADR-328 — `layers` 값 모양 (`catalogChartLayersFit`)", () => {
  it("scalar 칸 · radius 수 둘 · derive 평평한 객체 · 빈 목록", () => {
    expect(catalogChartLayersFit(LAYERS)).toBe(true);
    expect(catalogChartLayersFit([])).toBe(true);
  });

  it.each([
    ["목록 아님", { id: "L1" }],
    ["항목이 객체 아님", ["L1"]],
    ["id 없음", [{ type: "line", value: "v" }]],
    ["type 이 글자 아님", [{ id: "L1", type: 1, value: "v" }]],
    ["value 가 글자 아님", [{ id: "L1", type: "line", value: 3 }]],
    [
      "radius 가 수 셋",
      [{ id: "L1", type: "radialArea", value: "v", radius: [1, 2, 3] }],
    ],
    [
      "radius 가 글자",
      [{ id: "L1", type: "radialArea", value: "v", radius: ["a", "b"] }],
    ],
    [
      "derive 가 중첩",
      [{ id: "L1", type: "line", value: "v", derive: { kind: { a: 1 } } }],
    ],
    [
      "그 밖의 칸이 객체",
      [{ id: "L1", type: "line", value: "v", label: { a: 1 } }],
    ],
    [
      "그 밖의 칸이 목록",
      [{ id: "L1", type: "line", value: "v", curve: ["a"] }],
    ],
    // HC5 — 닫힌 어휘: 목록에 없는 키 (Code 보기에서 적은 임의 키 포함).
    ["목록에 없는 키", [{ id: "L1", type: "line", value: "v", onClick: "x" }]],
    [
      "차트 전체의 옵션 키",
      [{ id: "L1", type: "line", value: "v", showLegend: true }],
    ],
  ])("거부 — %s", (_name, value) => {
    expect(catalogChartLayersFit(value)).toBe(false);
  });

  it("HC5 — 받는 키 목록 = 레이어 종류들의 키 (rendering `chartLayerKeys`) 의 합집합", () => {
    const union = new Set(
      CHART_LAYER_TYPES.flatMap((type) => chartLayerKeys(type)),
    );
    expect([...CHART_LAYER_VALUE_KEYS].sort()).toEqual([...union].sort());
    // 키마다 — 그 키 하나를 더한 항목이 선다 (값은 그 키의 모양).
    const sample: Record<string, unknown> = {
      radius: [0, 50],
      derive: { kind: "trend" },
    };
    for (const key of union)
      expect(
        catalogChartLayersFit([
          { id: "L1", type: "line", value: "v", [key]: sample[key] ?? "x" },
        ]),
        key,
      ).toBe(true);
  });
});

describe("ADR-328 — 문서가 Chart 의 `layers` 를 받는다", () => {
  it("binding 의 `layers` 는 값 종류 chart-layers · 일반 칸으로 내지 않는다 (레이어 컨트롤이 쓴다)", () => {
    expect(chartBinding.props.accepts.layers).toMatchObject({
      kind: "chart-layers",
      editorHidden: true,
    });
  });

  it("radius · derive 를 가진 레이어가 선다", async () => {
    const library = await buildCodeCatalogLibrary();
    expect(
      () =>
        new CatalogGraph(
          documentWithChart({
            chartType: { kind: "set", value: "radialColumn" },
            layers: { kind: "set", value: LAYERS },
          } as NodeEntry["props"]),
          library,
        ),
    ).not.toThrow();
  });

  it("모양이 틀린 레이어는 거부된다", async () => {
    const library = await buildCodeCatalogLibrary();
    for (const value of [
      [{ id: "L1", type: "radialArea", value: "v", radius: [1, 2, 3] }],
      [{ type: "line", value: "v" }],
      ["L1"],
    ])
      expect(
        () =>
          new CatalogGraph(
            documentWithChart({
              layers: { kind: "set", value },
            } as NodeEntry["props"]),
            library,
          ),
        JSON.stringify(value),
      ).toThrow(CatalogValidationError);
  });
});
