/**
 * ADR-352 Phase 6 독립 확인 — 색을 칠하는 종류의 단계는 넷까지인데 패널은 16 까지 올라가, 넷을 넘으면 그림이
 * 그대로였다. 패널의 범위와 보이는 값이 그림이 쓰는 단계 수를 따른다.
 */
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { CHART_DEFAULT_PROPS } from "@composition/rendering";
import { getCatalogEntry, type ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { contractDefault } from "../generic/evaluateVisibility";
import { useChartPropertyExtras } from "../useChartPropertyExtras";

const accepts = () => {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  return entry.binding.props.accepts;
};

function panelField(key: string, values: Record<string, unknown>) {
  const fields: ResolvedField[] = Object.entries({
    ...CHART_DEFAULT_PROPS,
    ...values,
  }).map(([key, currentValue]) => ({
    ...accepts()[key],
    key,
    currentValue,
    baseValue: undefined,
    label: key,
    section: "appearance",
    origin: "semantic",
    isOverridden: true,
  }));
  const { result } = renderHook(
    () =>
      useChartPropertyExtras({
        elementId: "chart",
        contractFields: fields,
        semanticFields: fields,
        onPatch: () => {},
        isRefInstance: false,
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider>{children}</I18nProvider>
      ),
    },
  );
  return result.current.fields.find((field) => field.key === key)!;
}
const stepsField = (chartType: string, colorSteps: number) =>
  panelField("colorSteps", { chartType, colorSteps });

describe("ADR-352 — 색 단계 칸의 범위", () => {
  it.each(["hexbin", "choropleth", "vectorField"])(
    "%s 은 넷까지 — 넘친 저장값은 넷으로 보인다",
    (chartType) => {
      expect(stepsField(chartType, 12)).toMatchObject({
        max: 4,
        currentValue: 4,
      });
      expect(stepsField(chartType, 3)).toMatchObject({
        max: 4,
        currentValue: 3,
      });
    },
  );
  it("등고선은 열여섯까지", () => {
    expect(stepsField("density2d", 12)).toMatchObject({
      max: 16,
      currentValue: 12,
    });
  });
  it("값이 없으면 그림이 쓰는 수를 보여 준다", () => {
    const contract = accepts().colorSteps!;
    expect(contractDefault(contract, { chartType: "density2d" })).toBe(6);
    expect(contractDefault(contract, { chartType: "hexbin" })).toBe(4);
  });
});

describe("ADR-352 — 비우면 차트가 정하는 숫자 칸", () => {
  it.each([
    ["hexbin", "hexSize", "Auto"],
    ["vectorField", "arrowLength", "Auto"],
    ["density2d", "bandwidth", "Auto"],
    ["density2d", "bandwidthY", "Auto"],
    ["nodeTree", "openDepth", "All"],
  ])("%s %s 은 최솟값 대신 %s 를 보인다", (chartType, key, placeholder) => {
    expect(
      panelField(key, { chartType, [key]: undefined }).editorHint,
    ).toMatchObject({ placeholder });
  });
});
