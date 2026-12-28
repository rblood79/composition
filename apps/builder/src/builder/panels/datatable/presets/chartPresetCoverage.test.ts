import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_TYPES,
  CHART_FAMILY_OF,
  chartFamilyOf,
  computeChartScene,
  getChartFamily,
  loadChartFamily,
  createChartInitialProps,
  type ChartProps,
  type ChartScene,
  type ChartType,
} from "@composition/rendering";
import {
  chartActiveForm,
  reconcileChartRoles,
  standardizeChartSampleProps,
} from "../../../../../../../packages/rendering/src/chart/roles";
import { DATATABLE_PRESETS } from "./dataTablePresets";
import { resolvePresetTranslate } from "./presetStrings";

beforeAll(async () => {
  await Promise.all(
    // (`art` — 새 radar 의 고리 값 글자.)
    [...new Set([...Object.values(CHART_FAMILY_OF), "art" as const])].map(
      loadChartFamily,
    ),
  );
});

/** The kinds that read coordinates — the profiles preset has them. */
const PLACES: ReadonlySet<ChartType> = new Set([
  "map",
  "choropleth",
  "bubbleMap",
  "routeMap",
  "globe",
]);

/** The same Data presets and authored role choices used by the Builder live exercise.
 * Roles are chosen by meaning (a product's price, not its numeric id). */
function fixture(type: ChartType) {
  const invoice = ["slope", "dumbbell", "gauge", "bullet", "meter"].includes(
    type,
  );
  const preset =
    DATATABLE_PRESETS[
      PLACES.has(type)
        ? "profiles"
        : ["calendar", "candlestick"].includes(type)
          ? "projects"
          : invoice
            ? "invoices"
            : "products"
    ]!;
  const rows = preset.generateSampleData(25, resolvePresetTranslate("en-US"), {
    seed: "chart-presets",
  });
  // (No preset has a hierarchy — the first product is made the parent of the rest.)
  if (type === "nodeTree")
    rows.forEach((row, i) => {
      row.parent = i === 0 ? "" : rows[0]!.title;
    });
  const columns = preset.schema.map((field) => ({
    key: field.key,
    type:
      field.type === "number"
        ? ("number" as const)
        : field.type === "date"
          ? ("date" as const)
          : ("string" as const),
  }));
  const family = chartFamilyOf(type);
  const module = family ? getChartFamily(family) : undefined;
  const initial = {
    ...createChartInitialProps(type),
    ...(module
      ? standardizeChartSampleProps(type, module.sampleProps(type as never))
      : {}),
    chartType: type,
    ...(type === "slope" ? { dataMode: "pair" as const } : {}),
  };
  const roles: Record<string, unknown> = {
    dimension: "category",
    metric: "price",
    color: "brand",
    pathFields: ["category", "brand"],
    sourceField: "brand",
    targetField: "category",
  };
  if (invoice)
    Object.assign(roles, {
      dimension: "customer",
      color: "customer",
      metric: "subtotal",
      goalField: "total",
      startField: "subtotal",
      endField: "total",
    });
  if (["calendar", "candlestick"].includes(type))
    Object.assign(roles, { dimension: "startDate", metric: "budget" });
  if (type === "scatter")
    Object.assign(roles, { dimension: "price", metric: "stock" });
  if (["hexbin", "density2d", "vectorField"].includes(type))
    Object.assign(roles, {
      dimension: "price",
      metric: "stock",
      uField: "price",
      vField: "stock",
      // (The new chart's sample is a map grid — a price is not a longitude.)
      coordinates: "plain",
    });
  if (type === "nodeTree")
    Object.assign(roles, { targetField: "title", sourceField: "parent" });
  if (PLACES.has(type))
    Object.assign(roles, {
      dimension: "longitude",
      metric: "latitude",
      labelField: "fullName",
      sizeField: "latitude",
      color: "",
    });
  if (type === "routeMap")
    Object.assign(roles, {
      longitudeField: "latitude",
      latitudeField: "latitude",
    });
  // (No country codes in the presets — the map draws the markers.)
  if (type === "choropleth")
    Object.assign(roles, {
      dimension: "",
      metric: "",
      longitudeField: "longitude",
      latitudeField: "latitude",
    });
  const active = new Set<string>(
    chartActiveForm(initial).roles.map((role) => role.role),
  );
  const authored = Object.fromEntries(
    Object.entries(roles).filter(
      ([key]) => active.has(key) || key === "coordinates",
    ),
  );
  const props = {
    ...initial,
    ...reconcileChartRoles({ props: initial, columns }),
    ...authored,
    // ADR-352 — 새 산점도는 시간 스케일로 시작한다. X 를 숫자 열 (price) 로 고르려면 패널에서 스케일을 「숫자」 로 바꾼다
    //   (시간 스케일의 X 칸은 날짜 열만 낸다).
    ...(type === "scatter" ? { dimensionScale: undefined } : {}),
    isAnimationActive: false,
  } as ChartProps;
  return { preset: preset.id, rows, props };
}

/** Excludes axes, labels, map land and empty-state text from the data-mark count. */
function dataMarkCount(scene: ChartScene): number {
  return scene.marks.filter(
    (mark) =>
      "seriesIndex" in mark ||
      "paint" in mark ||
      "fillSeries" in mark ||
      "strokeSeries" in mark ||
      "fillPaint" in mark ||
      "strokePaint" in mark,
  ).length;
}

const size = { width: 720, height: 420 };

describe("Data presets render every registered Chart type", () => {
  it.each(CHART_TYPES)("%s draws the connected preset's data", (type) => {
    const { preset, props, rows } = fixture(type);
    const scene = computeChartScene(props, rows, size);
    expect(rows).toHaveLength(25);
    expect(scene.pending, `${type}/${preset}`).not.toBe(true);
    expect(scene.empty, `${type}/${preset}`).toBe(false);
    expect(
      scene.diagnostics?.filter((entry) => entry.severity === "error") ?? [],
    ).toEqual([]);
    expect(dataMarkCount(scene), `${type}/${preset}`).toBeGreaterThan(0);
    if (type === "map") {
      expect(
        scene.diagnostics?.filter(
          (entry) => entry.code === "values.excluded",
        ) ?? [],
      ).toEqual([]);
      expect(scene.targets).toHaveLength(25);
    }
  });

  it.each(CHART_TYPES)(
    "%s renders an empty collection without a configuration error",
    (type) => {
      const { props } = fixture(type);
      const scene = computeChartScene(props, [], size);
      expect(scene.pending).not.toBe(true);
      expect(scene.empty).toBe(true);
      expect(
        scene.diagnostics?.filter((entry) => entry.severity === "error") ?? [],
      ).toEqual([]);
      expect(dataMarkCount(scene)).toBe(0);
    },
  );
});
