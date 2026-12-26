/**
 * ADR-352 Phase 2 (contract 113, G1) — Chart `tooltipFields` 의 저장 계약: 닫힌 키 · 닫힌 어휘 · 최대 12 행. 데이터 원천에 없는
 * 필드는 문서가 아니라 툴팁이 말한다 (「계산할 수 없음」).
 */
import { describe, expect, it } from "vitest";
import { chartBinding } from "../../bindings/Chart.binding";
import {
  CHART_TOOLTIP_FIELDS_MAX,
  catalogChartTooltipFieldsFit,
} from "../chartTooltipFieldsValue";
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

const FIELDS = [
  { field: "cost", label: "비용", aggregate: "sum", format: "currency" },
  { field: "#f1", divideBy: "value", format: "percent" },
];

describe("ADR-352 — `tooltipFields` 값 모양", () => {
  it("아는 칸만 가진 행 · 빈 목록 · 상한까지", () => {
    expect(catalogChartTooltipFieldsFit(FIELDS)).toBe(true);
    expect(catalogChartTooltipFieldsFit([])).toBe(true);
    const rows = Array.from({ length: CHART_TOOLTIP_FIELDS_MAX }, () => ({
      field: "a",
    }));
    expect(catalogChartTooltipFieldsFit(rows)).toBe(true);
    expect(catalogChartTooltipFieldsFit([...rows, { field: "a" }])).toBe(false);
  });

  it.each([
    ["목록 아님", { field: "a" }],
    ["행이 글자", ["a"]],
    ["필드 없음", [{ label: "a" }]],
    ["빈 필드", [{ field: "" }]],
    ["모르는 집계", [{ field: "a", aggregate: "median" }]],
    ["모르는 형식", [{ field: "a", format: "date" }]],
    ["빈 나누는 필드", [{ field: "a", divideBy: "" }]],
    ["목록에 없는 키", [{ field: "a", html: "<b>" }]],
  ])("거부 — %s", (_name, value) => {
    expect(catalogChartTooltipFieldsFit(value)).toBe(false);
  });
});

describe("ADR-352 — 문서가 Phase 2 의 Chart 키를 받는다", () => {
  const open = async (props: Record<string, unknown>) =>
    new CatalogGraph(
      documentWithChart(
        Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set", value },
          ]),
        ) as NodeEntry["props"],
      ),
      await buildCodeCatalogLibrary(),
    );
  const ALL = {
    guideLine: "point",
    guideWidth: 3,
    hoverPoint: "ring",
    axisBadge: "both",
    tooltipFields: FIELDS,
    tooltipCompare: "previousDay",
    tooltipShare: true,
    tooltipPin: true,
    tooltipMotion: "spring",
    centerValue: "share",
    legendValues: "both",
    legendBar: true,
    gainLabel: "이익",
    lossLabel: "손실",
    groupEvents: true,
    valueLabelEnds: "both",
    pieSpan: "half",
    jitter: 12,
    previousField: "before",
    hintText: "가리켜 보세요",
    hoverStyle: "grow",
  };

  it("키 전부가 서고, 패널 칸이 있다", async () => {
    await expect(open(ALL)).resolves.toBeTruthy();
    for (const key of Object.keys(ALL))
      expect(chartBinding.props.accepts[key], key).toBeTruthy();
  });

  it.each([
    ["글자가 아닌 안내문", { hintText: 3 }],
    ["틀린 툴팁 행", { tooltipFields: [{ field: "a", html: "x" }] }],
    ["모르는 키", { tooltipHtml: "<b>" }],
  ])("거부 — %s", async (_name, props) => {
    await expect(open(props)).rejects.toThrow(CatalogValidationError);
  });
});
