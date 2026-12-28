/**
 * ADR-352 Phase 7-B 독립 확인 — 항목마다의 색 칸이 패널에 나온다. 항목 계산이 일부 필드만 읽어, 손익 색을 켠 막대에
 * 증가 · 감소의 색 칸이 없었고 열을 직접 고른 생키는 노드를 찾지 못했다.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CHART_DEFAULT_PROPS } from "@composition/rendering";
import { getCatalogEntry, type ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { useChartPropertyExtras } from "../useChartPropertyExtras";

afterEach(cleanup);

function Cells({ values }: { values: Record<string, unknown> }) {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  const accepts = entry.binding.props.accepts;
  const fields: ResolvedField[] = Object.entries({
    ...CHART_DEFAULT_PROPS,
    ...values,
  }).map(([key, currentValue]) => ({
    ...accepts[key],
    key,
    currentValue,
    baseValue: undefined,
    label: key,
    section: "appearance",
    origin: "semantic",
    isOverridden: true,
  }));
  const extras = useChartPropertyExtras({
    elementId: "chart",
    contractFields: fields,
    semanticFields: fields,
    onPatch: () => {},
    isRefInstance: false,
  });
  return (
    <>
      {extras.sectionInserts
        ?.filter((insert) => insert.section === "chartColor")
        .map((insert, i) => (
          <div key={i}>{insert.node}</div>
        ))}
    </>
  );
}
const show = (values: Record<string, unknown>) =>
  render(
    <I18nProvider initialLocale="en-US">
      <Cells values={values} />
    </I18nProvider>,
  );
const ROWS = [
  { c: "A", v: 4 },
  { c: "B", v: -2 },
];

it.each(["bar", "line", "area"])(
  "%s 의 손익 색을 켜면 증가 · 감소의 색 칸이 나온다",
  (chartType) => {
    const props = { chartType, dimension: "c", metric: "v", data: ROWS };
    show(props);
    expect(screen.queryByText("Increase")).toBeNull();
    cleanup();
    show({ ...props, signColors: true });
    expect(screen.getByText("Increase")).toBeTruthy();
    expect(screen.getByText("Decrease")).toBeTruthy();
  },
);

it("열을 직접 고른 생키도 노드마다의 색 칸이 나온다", () => {
  show({
    chartType: "sankey",
    sourceField: "from",
    targetField: "to",
    metric: "n",
    data: [
      { from: "Hangar", to: "Ramp", n: 3 },
      { from: "Hangar", to: "Depot", n: 2 },
    ],
  });
  for (const name of ["Hangar", "Ramp", "Depot"])
    expect(screen.getByText(name)).toBeTruthy();
});
