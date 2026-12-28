import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeAll, describe, expect, it } from "vitest";
import {
  loadChartFamily,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  type ChartProps,
} from "@composition/rendering";
import { getCatalogEntry, type ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { evaluateVisibility } from "../generic/evaluateVisibility";
import { useChartPropertyExtras } from "../useChartPropertyExtras";

const rows = ["A", "B"].flatMap((series) =>
  [0, 1, 2].map((i) => ({
    series,
    category: String(i),
    value: i,
    lo: i - 1,
    hi: i + 1,
  })),
);
const base: ChartProps = {
  ...CHART_DEFAULT_PROPS,
  chartType: "area",
  color: "series",
  stackType: "stacked",
  lowerFields: ["lo"],
  upperFields: ["hi"],
  signColors: true,
};

function useVisibleFields(props: ChartProps) {
  const entry = getCatalogEntry("Chart");
  if (entry?.kind !== "primitive") throw new Error("Chart binding 없음");
  const values = { ...props, data: rows };
  const fields: ResolvedField[] = Object.entries(values).map(
    ([key, currentValue]) => ({
      ...entry.binding.props.accepts[key],
      key,
      currentValue,
      baseValue: undefined,
      label: key,
      section: "appearance",
      origin: "semantic",
      isOverridden: true,
    }),
  );
  const panel = useChartPropertyExtras({
    elementId: "chart",
    contractFields: fields,
    semanticFields: fields,
    onPatch: () => {},
    isRefInstance: false,
  });
  return new Set(
    panel.fields
      .filter(
        (field) =>
          !field.editorHidden && evaluateVisibility(field.visibleWhen, values),
      )
      .map((field) => field.key),
  );
}

describe("누적 면의 설정", () => {
  // (범위 띠의 그림은 켠 차트만 받는 묶음이다.)
  beforeAll(async () => {
    await loadChartFamily("look");
  });
  it("그림이 실제로 누적될 때만 손익 색·범위 띠·0 구간 선 설정을 감춘다", () => {
    const { result, rerender } = renderHook(useVisibleFields, {
      initialProps: base,
      wrapper: ({ children }: { children: ReactNode }) => (
        <I18nProvider initialLocale="en-US">{children}</I18nProvider>
      ),
    });
    const check = (patch: Partial<ChartProps>, band: boolean) => {
      const props = {
        ...base,
        ...patch,
        baseline: 1,
        outside: true,
        bandFrom: "start",
        showZeroStroke: true,
      } satisfies ChartProps;
      rerender(props);
      const scene = computeChartScene(props, rows, { width: 640, height: 360 });
      expect(
        scene.marks.some((m) => m.kind === "path" && m.fillOpacity === 0.18),
      ).toBe(band);
      for (const key of [
        "signColors",
        "baseline",
        "lowerFields",
        "upperFields",
        "outside",
        "bandFrom",
        "showZeroStroke",
      ])
        expect(result.current.has(key), key).toBe(band);
    };
    check({}, false);
    check({ stackType: "expand" }, false);
    check({ defaultHiddenSeries: ['["group","B"]'] }, false);
    check({ stackType: "dodged" }, true);
    check({ color: "" }, true);
    check({ chartType: "line" }, true);
    check({ dataMode: "columns", valueFields: ["value"] }, true);
    check({ dataMode: "columns", valueFields: ["lo", "hi"] }, false);
  });
});
