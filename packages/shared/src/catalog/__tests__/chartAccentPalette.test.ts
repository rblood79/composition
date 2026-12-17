import { expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_SERIES_COUNT,
  resolveChartMetrics,
  resolveChartPalette,
  resolveChartPresentation,
  seriesIdentity,
} from "@composition/rendering";
import { ADAPTIVE_ACCENT_V1 } from "@composition/rendering/primitives/accentPresets";
import { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";

const channel = COMPONENT_RULES_TABLE.Chart.chart!;

it("an appended accent reaches catalog slots and scene defaults without manual counts", async () => {
  vi.resetModules();
  const source = "../../../../rendering/src/primitives/accentPresets";
  vi.doMock(source, () => ({
    ADAPTIVE_ACCENT_V1: { ...ADAPTIVE_ACCENT_V1, added: "#123456" },
  }));
  try {
    const { COMPONENT_RULES_TABLE: rules } =
      await import("../generated/componentRulesTable");
    const { CHART_DEFAULT_SERIES_COUNT: count, resolveChartMetrics: metrics } =
      await import("@composition/rendering");
    const expected = Object.keys(ADAPTIVE_ACCENT_V1).length + 1;
    expect(rules.Chart.chart!.series).toHaveLength(expected);
    expect(count).toBe(expected);
    expect(metrics(rules.Chart.chart).seriesCount).toBe(expected);
    expect(rules.Chart.chart!.series.at(-1)).toBe(
      `{color.chart-categorical-${expected}}`,
    );
  } finally {
    vi.doUnmock(source);
    vi.resetModules();
  }
});

it("derives the default chart slots from every accent preset", () => {
  const count = Object.keys(ADAPTIVE_ACCENT_V1).length;
  expect(CHART_DEFAULT_SERIES_COUNT).toBe(count);
  expect(channel.series).toEqual(
    Object.keys(ADAPTIVE_ACCENT_V1).map(
      (_, i) => `{color.chart-categorical-${i + 1}}`,
    ),
  );
  expect(resolveChartMetrics(channel).seriesCount).toBe(count);
});

it("uses the selected palette length, including alternatives of a different size", () => {
  const custom = { ...channel, palettes: { alternate: ["red", "blue"] } };
  expect(resolveChartMetrics(custom, undefined, "alternate").seriesCount).toBe(
    2,
  );
  expect(resolveChartMetrics(channel, undefined, "mono").seriesCount).toBe(
    resolveChartPalette(channel, "mono").length,
  );
});

it("keeps out-of-range saved color choices nonfatal without changing the document", () => {
  const props = {
    seriesConfig: [11, 12].map((n) => ({
      key: seriesIdentity("field", `value${n}`),
      colorToken: `--chart-series-${n}`,
    })),
  };
  const before = JSON.stringify(props);
  const result = resolveChartPresentation(props, channel.series.length);
  expect(result.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
  expect(
    result.diagnostics.filter(
      (d) => d.code === "seriesConfig.colorToken.invalid",
    ),
  ).toHaveLength(2);
  expect(JSON.stringify(props)).toBe(before);
});
