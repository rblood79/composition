/**
 * ADR-328 Phase 5 (G5) — 패널 「Layers」 컨트롤 (`ChartLayerControls`).
 *
 * 1. 레이어를 받는 종류에만 선다 (묶음 표) · 더하기 = id · 종류 · 값 필드 · 다음 빈 색 토큰.
 * 2. 행의 칸 — 종류 · 값 필드 · 이름 · 색, base 가 읽는 칸 (둘째 축 · 반지름 띠 · 아래 값 · 계산).
 * 3. 옵션 칸은 레이어 옵션 표 (`CHART_LAYER_OPTIONS`) 의 키 전부 — Chart 계약의 그 필드로 그린다 (전수).
 * 4. 옵션마다 값을 바꾸면 scene 이 달라진다 (전수 — 패널에만 있는 칸이 없다).
 * 5. 재지정을 기다리는 슬롯 (`value: ""` · `valueLow: ""`) 의 안내 · 다시 고르기 (breakdown §3.1).
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
  loadChartFamily,
  type ChartProps,
  type ChartRow,
} from "@composition/rendering";
import {
  CHART_LAYER_BASES,
  CHART_LAYER_TYPES,
  type ChartLayerType,
} from "@composition/rendering/chart/layerGroups";
import {
  CHART_LAYERS_MAX,
  CHART_LAYER_OPTIONS,
} from "@composition/rendering/chart/layers";
import type { ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { chartBinding } from "../../../../../../../packages/shared/src/catalog/bindings/Chart.binding";
import {
  ChartLayerControls,
  chartLayerOptionValues,
} from "../ChartLayerControls";
import { appendedChartLayers } from "../ChartLayerControls";
import { moveItem } from "../chartPresentationPatch";
import {
  contractDefault,
  evaluateVisibility,
} from "../generic/evaluateVisibility";

afterEach(cleanup);
beforeAll(async () => {
  await loadChartFamily("category");
  await loadChartFamily("layers");
  await loadChartFamily("art");
});

/** 산점도 점의 고리까지 그리는 계산값 (기본 계산값에는 고리가 없다). */
const RINGED = { ...CHART_DEFAULT_METRICS, pointRing: 2 };
const ROWS: ChartRow[] = [
  { id: "r0", month: "A", sales: 10, plan: 40, lo: 5, hi: 20 },
  { id: "r1", month: "B", sales: 20, plan: null, lo: 10, hi: 40 },
  { id: "r2", month: "C", sales: 60, plan: 20, lo: 30, hi: 50 },
  { id: "r3", month: "D", sales: 30, plan: 10, lo: 20, hi: 40 },
];
const ACCEPTS = chartBinding.props.accepts as Record<string, object>;
const VALUE_OPTIONS = ["sales", "plan", "lo", "hi"].map((key) => ({
  value: key,
  label: key,
}));

const CHOICES = {
  options: [
    { value: "reset", label: "Default" },
    ...Array.from({ length: 6 }, (_, i) => ({
      value: `--chart-series-${i + 1}`,
      label: `Color ${i + 1}`,
    })),
  ],
  gridSections: [],
  swatches: {},
  swatchesWithDefault: [],
};

/**
 * Chart 계약 (binding `accepts`) 의 필드 — `catalogEditContract` 와 같은 모양: 값은 `props`, 없으면 계약의
 * 기준값 (조건부 기준값은 base 종류로 푼다), 값이 없는 조건부 필드는 그 정의 (`defaultOf`) 를 싣는다.
 */
function contractOf(props: Record<string, unknown>): ResolvedField[] {
  return Object.entries(ACCEPTS).map(([key, accept]) => {
    const contract = accept as NonNullable<ResolvedField["defaultOf"]>;
    const baseValue = contractDefault(contract, props);
    return {
      ...accept,
      key,
      origin: "semantic",
      isOverridden: Object.hasOwn(props, key),
      baseValue,
      currentValue: props[key] ?? baseValue,
      defaultOf:
        contract.defaultWhen && props[key] === undefined ? contract : undefined,
    } as unknown as ResolvedField;
  });
}

function mount(
  props: Record<string, unknown>,
  onPatch: (patch: Record<string, unknown>) => void = vi.fn(),
  valueOptions: typeof VALUE_OPTIONS = VALUE_OPTIONS,
) {
  const all = { dimension: "month", metric: "sales", ...props };
  const contract = contractOf(all);
  const ui = render(
    <I18nProvider initialLocale="en-US">
      <ChartLayerControls
        fields={contract.filter((field) =>
          [
            "chartType",
            "layers",
            "dimension",
            "metric",
            "color",
            "selectionMode",
            "dataMode",
            "valueFields",
          ].includes(field.key),
        )}
        contract={contract}
        rows={ROWS}
        valueOptions={valueOptions}
        moveItem={moveItem}
        evaluateVisibility={evaluateVisibility}
        paletteLength={6}
        choices={CHOICES}
        onPatch={onPatch}
      />
    </I18nProvider>,
  );
  mounted = { fields: contract, valueOptions, onPatch };
  return { ui, onPatch: onPatch as ReturnType<typeof vi.fn> };
}
let mounted: {
  fields: ResolvedField[];
  valueOptions: typeof VALUE_OPTIONS;
  onPatch: (patch: Record<string, unknown>) => void;
};
/** 구획 머리줄의 「+ 레이어」 가 하는 일. */
function addLayer() {
  const layers = appendedChartLayers(
    Object.fromEntries(
      mounted.fields.map((field) => [field.key, field.currentValue]),
    ),
    ROWS,
    mounted.valueOptions,
    6,
  );
  if (layers) mounted.onPatch({ layers });
  return layers;
}
const layersOf = (onPatch: ReturnType<typeof vi.fn>) =>
  (onPatch.mock.calls.at(-1)![0] as { layers?: Record<string, unknown>[] })
    .layers;
const row = (id = "L1") =>
  document.querySelector(`[data-chart-layer="${id}"]`) as HTMLElement;
/** 행 안의 칸 이름 (legend) 과 칩 (boolean) 이름 목록. */
const cells = (id = "L1") =>
  [
    ...row(id).querySelectorAll(
      "legend.fieldset-legend, .property-chips button",
    ),
  ].map((legend) => legend.textContent);
const chip = (name: RegExp) => screen.getByRole("button", { name });
/** 그 이름의 칸이 있는가 — 계약 라벨은 번역 조회 키라 화면 문구 (sentence case) 와 대소문자가 다르다. */
const hasCell = (label: string, id = "L1") =>
  cells(id).some((cell) => cell?.toLowerCase() === label.toLowerCase());
const trigger = (label: string, id = "L1") =>
  [...row(id).querySelectorAll("fieldset")]
    .find(
      (fieldset) =>
        fieldset.querySelector("legend.fieldset-legend")?.textContent === label,
    )!
    .querySelector("button") as HTMLElement;
function pick(label: string, option: string | RegExp, id = "L1") {
  fireEvent.click(trigger(label, id));
  fireEvent.click(screen.getByRole("option", { name: option }));
}
function menu(action: string, id = "L1") {
  fireEvent.click(
    row(id).querySelector(".fieldset-actions button") as HTMLElement,
  );
  fireEvent.click(screen.getByRole("menuitem", { name: action }));
}
const LINE = { id: "L1", type: "line", value: "plan" };

describe("ADR-328 G5 — Layers 컨트롤: 어디에 서는가 · 더하기", () => {
  it.each(Object.keys(CHART_LAYER_BASES))(
    "%s — 레이어를 받는 종류에만 칸이 있다 (묶음 표)",
    (chartType) => {
      const { ui } = mount({ chartType });
      const base = (CHART_LAYER_BASES as Record<string, object>)[chartType]!;
      const open =
        "group" in base && (base as unknown as { open: boolean }).open;
      expect(ui.container.querySelector("[data-chart-layers]") !== null).toBe(
        open,
      );
    },
  );

  it("더하기 — id · base 와 다른 첫 종류 · Chart 의 값 필드 · base 시리즈 뒤의 다음 빈 색", () => {
    const { onPatch } = mount({ chartType: "bar" });
    addLayer();
    expect(layersOf(onPatch)).toEqual([
      {
        id: "L1",
        type: "line",
        value: "sales",
        colorToken: "--chart-series-2",
      },
    ]);
  });

  // 판독 (2026-12-03) L1 — 값 열 여러 개 (columns) 인 Chart 는 `metric` 을 쓰지 않는다: 기본값 `value` 가 원천에 없는
  //   열인데 그대로 레이어의 값 필드가 됐다 (`layers.valueMissing` · 재지정 안내 없음).
  it("더하기 — 값 열 여러 개인 Chart 는 첫 값 열을 쓴다", () => {
    const { onPatch } = mount({
      chartType: "bar",
      metric: "value",
      dataMode: "columns",
      valueFields: ["plan", "sales"],
    });
    addLayer();
    expect(layersOf(onPatch)![0]).toMatchObject({ value: "plan" });
  });

  // 수리 검증 판독 (2026-12-03) — 선택지가 `#id` 인 원천에서 이름 (key) 으로 맞은 값 열을 key 그대로 저장해
  //   값 필드 목록에 같은 이름이 두 번 나왔다 (「사라진 열」 항목 + 선택지).
  it("더하기 — 이름으로 맞은 값 열은 선택지의 저장값 (#id) 으로 쓴다", () => {
    const { onPatch } = mount(
      {
        chartType: "bar",
        metric: "value",
        dataMode: "columns",
        valueFields: ["plan"],
      },
      vi.fn(),
      [
        { value: "#f1", label: "sales" },
        { value: "#f2", label: "plan" },
      ],
    );
    addLayer();
    expect(layersOf(onPatch)![0]).toMatchObject({ value: "#f2" });
  });

  it("더하기 — Chart 의 값 필드가 원천에 없는 열이면 비워 두고 고르게 한다", () => {
    const { onPatch } = mount({ chartType: "bar", metric: "value" });
    addLayer();
    expect(layersOf(onPatch)![0]).toMatchObject({ value: "" });
  });

  it("더하기 — 쓰인 id · 색 토큰을 건너뛴다", () => {
    const { onPatch } = mount({
      chartType: "bar",
      layers: [
        {
          id: "L2",
          type: "line",
          value: "plan",
          colorToken: "--chart-series-2",
        },
      ],
    });
    addLayer();
    expect(layersOf(onPatch)![1]).toEqual({
      id: "L3",
      type: "line",
      value: "sales",
      colorToken: "--chart-series-3",
    });
  });

  it.each([
    ["line", "bar"],
    ["radialColumn", "radialArea"],
    ["lollipop", "line"],
    ["radar", "radialArea"],
  ])("더하기 — %s base 의 첫 레이어는 %s", (chartType, type) => {
    const { onPatch } = mount({ chartType });
    addLayer();
    expect(layersOf(onPatch)![0]!.type).toBe(type);
  });

  it(`${CHART_LAYERS_MAX} 개면 더하기가 막히고 이유를 보인다`, () => {
    mount({
      chartType: "bar",
      layers: Array.from({ length: CHART_LAYERS_MAX }, (_, i) => ({
        ...LINE,
        id: `L${i + 1}`,
      })),
    });
    expect(addLayer()).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      `Up to ${CHART_LAYERS_MAX} layers.`,
    );
  });
});

describe("ADR-328 G5 — Layers 컨트롤: 행의 칸", () => {
  it("직교 base — 종류 · 값 필드 · 이름 · 색 · 축, 선이면 계산", () => {
    mount({ chartType: "bar", layers: [LINE] });
    expect(cells().slice(0, 7)).toEqual([
      "Mark",
      "Value field",
      "Display name",
      "Color",
      "Axis",
      "Number format",
      "Calculation",
    ]);
    expect(cells()).not.toContain("Lower value field");
    expect(cells()).not.toContain("Inner radius %");
  });

  it("면 레이어 — 아래 값 필드 · 계산 · family base 는 축 칸이 없다 · 극좌표는 반지름 띠", () => {
    mount({
      chartType: "bar",
      layers: [{ id: "L1", type: "area", value: "hi" }],
    });
    expect(cells()).toContain("Lower value field");
    expect(cells()).toContain("Calculation");
    expect(hasCell("Fill pattern")).toBe(true);
    cleanup();
    mount({ chartType: "lollipop", layers: [LINE] });
    expect(cells()).not.toContain("Axis");
    expect(cells()).toContain("Calculation");
    cleanup();
    mount({
      chartType: "radialColumn",
      layers: [{ id: "L1", type: "radialArea", value: "plan" }],
    });
    expect(cells()).toEqual(
      expect.arrayContaining(["Inner radius %", "Outer radius %"]),
    );
    expect(cells()).not.toContain("Axis");
  });

  it("종류 선택지 = base 가 받는 종류 · 바꾸면 새 종류가 받는 키만 남는다", () => {
    const { onPatch } = mount({
      chartType: "bar",
      layers: [
        {
          ...LINE,
          label: "Plan",
          axis: "secondary",
          lineGradient: true,
          curve: "step",
          derive: { kind: "trend" },
        },
      ],
    });
    fireEvent.click(trigger("Mark"));
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["Bar chart", "Line chart", "Area chart", "Scatter chart"]);
    fireEvent.click(screen.getByRole("option", { name: "Area chart" }));
    expect(layersOf(onPatch)).toEqual([
      {
        id: "L1",
        type: "area",
        value: "plan",
        label: "Plan",
        axis: "secondary",
        curve: "step",
        // 면도 계산을 받는다 (ADR-352 Phase 7-B).
        derive: { kind: "trend" },
      },
    ]);
  });

  it("값 필드 · 이름 · 색 · 축 — 그 키 하나를 쓴다 (기본값은 키를 지운다)", () => {
    const { onPatch } = mount({
      chartType: "bar",
      layers: [{ ...LINE, axis: "secondary", colorToken: "--chart-series-3" }],
    });
    pick("Value field", "hi");
    expect(layersOf(onPatch)![0]).toMatchObject({ value: "hi" });
    pick("Axis", "Primary axis");
    expect(layersOf(onPatch)![0]).not.toHaveProperty("axis");
    pick("Color", "Default");
    expect(layersOf(onPatch)![0]).not.toHaveProperty("colorToken");
    pick("Color", "Color 5");
    expect(layersOf(onPatch)![0]).toMatchObject({
      colorToken: "--chart-series-5",
    });
  });

  it("계산 — 이동 평균 (구간 3) · 추세 · 없음", () => {
    const { onPatch } = mount({ chartType: "bar", layers: [LINE] });
    pick("Calculation", "Moving average");
    expect(layersOf(onPatch)![0]!.derive).toEqual({
      kind: "movingAverage",
      window: 3,
    });
    pick("Calculation", "Trend");
    expect(layersOf(onPatch)![0]!.derive).toEqual({ kind: "trend" });
    cleanup();
    const next = mount({
      chartType: "bar",
      layers: [{ ...LINE, derive: { kind: "movingAverage", window: 4 } }],
    });
    expect(cells()).toContain("Periods");
    pick("Calculation", "None");
    expect(layersOf(next.onPatch)![0]).not.toHaveProperty("derive");
  });

  it("행 메뉴 — 위 · 아래 · 삭제 (마지막을 지우면 키를 지운다)", () => {
    const two = [LINE, { id: "L2", type: "scatter", value: "hi" }];
    const { onPatch } = mount({ chartType: "bar", layers: two });
    menu("Move down");
    expect(layersOf(onPatch)!.map((layer) => layer.id)).toEqual(["L2", "L1"]);
    menu("Remove", "L2");
    expect(layersOf(onPatch)!.map((layer) => layer.id)).toEqual(["L1"]);
    cleanup();
    const one = mount({ chartType: "bar", layers: [LINE] });
    menu("Remove");
    expect(one.onPatch).toHaveBeenLastCalledWith({ layers: undefined });
  });

  it("점 레이어 + 선택 — 표로 잇는 안내 (`!item`)", () => {
    const point = [{ id: "L1", type: "scatter", value: "plan" }];
    mount({ chartType: "bar", layers: point });
    expect(screen.queryByRole("status")).toBeNull();
    cleanup();
    mount({ chartType: "bar", layers: point, selectionMode: "single" });
    expect(screen.getByRole("status").textContent).toContain("!item");
    cleanup();
    mount({ chartType: "bar", layers: [LINE], selectionMode: "single" });
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("ADR-328 G5 — 재지정을 기다리는 슬롯 (breakdown §3.1)", () => {
  it('`value: ""` — 값 필드 칸이 「Choose a value field」, 고르면 그 참조', () => {
    const { onPatch } = mount({
      chartType: "bar",
      layers: [{ id: "L1", type: "area", value: "", valueLow: "lo" }],
    });
    expect(trigger("Value field").textContent).toContain(
      "Choose a value field",
    );
    pick("Value field", "hi");
    expect(layersOf(onPatch)).toEqual([
      { id: "L1", type: "area", value: "hi", valueLow: "lo" },
    ]);
  });

  it('`valueLow: ""` — 아래 값 칸이 「Choose a lower value field」: 고르면 띠, 「None」 이면 일반 면', () => {
    const awaiting = [{ id: "L1", type: "area", value: "hi", valueLow: "" }];
    const { onPatch } = mount({ chartType: "bar", layers: awaiting });
    expect(trigger("Lower value field").textContent).toContain(
      "Choose a lower value field",
    );
    pick("Lower value field", "lo");
    expect(layersOf(onPatch)![0]).toEqual({ ...awaiting[0], valueLow: "lo" });
    pick("Lower value field", "None");
    expect(layersOf(onPatch)![0]).toEqual({
      id: "L1",
      type: "area",
      value: "hi",
    });
  });

  it("처음부터 아래 필드가 없는 면 — 「None」 (고르기 안내 항목이 없다)", () => {
    mount({
      chartType: "bar",
      layers: [{ id: "L1", type: "area", value: "hi" }],
    });
    expect(trigger("Lower value field").textContent).toContain("None");
    fireEvent.click(trigger("Lower value field"));
    expect(
      screen.getAllByRole("option").map((option) => option.textContent),
    ).toEqual(["None", "sales", "plan", "lo", "hi"]);
  });

  it("사라진 열을 가리키는 값 — 그 이름이 한 항목으로 남는다 (조용히 다른 열로 보이지 않는다)", () => {
    mount({
      chartType: "bar",
      layers: [{ id: "L1", type: "line", value: "gone" }],
    });
    expect(trigger("Value field").textContent).toContain("gone");
  });
});

// ── 옵션 표 전수 ──────────────────────────────────────────────────────────────────────────────────────────────
/** 종류마다 그 레이어를 받는 base — 조립 경로가 다른 것을 모두 (직교 시리즈 · family · 극좌표 · radar). */
const BASES_OF: Record<ChartLayerType, readonly string[]> = {
  bar: ["line"],
  line: ["bar", "lollipop"],
  area: ["bar"],
  scatter: ["bar", "lollipop"],
  radialColumn: ["radialArea"],
  radialArea: ["radialColumn", "radar"],
  radialScatter: ["radialColumn", "radar"],
};
/** 옵션마다 두 값 — 그림이 달라지는 쌍 (다른 옵션에 달린 칸은 `with` 를 같이 둔다). */
const PAIRS: Record<
  string,
  { a: unknown; b: unknown; with?: Record<string, unknown> }
> = {
  barRadius: { a: 0, b: 8 },
  curve: { a: "linear", b: "monotone" },
  lineWidth: { a: 1, b: 5 },
  showDots: { a: false, b: true },
  dotPosition: { a: "all", b: "last", with: { showDots: true } },
  connectNulls: { a: false, b: true },
  lineGradient: { a: false, b: true },
  dotRadius: { a: 2, b: 7 },
  dotRing: { a: true, b: false },
  glow: { a: false, b: true },
  shapeGradient: { a: false, b: true },
  curvedBars: { a: false, b: true },
  fillArea: { a: true, b: false },
  showLine: { a: true, b: false },
  // ADR-352 Phase 7-B — 띠의 세 칸은 아래 값이 있을 때만 선다.
  edgeFade: { a: "none", b: "both" },
  bandFill: { a: "solid", b: "stripes", with: { valueLow: "lo" } },
  bandUpperLine: { a: "none", b: "dashed", with: { valueLow: "lo" } },
  bandLowerLine: { a: "none", b: "dashed", with: { valueLow: "lo" } },
};
const CELLS = CHART_LAYER_TYPES.flatMap((type) =>
  BASES_OF[type].flatMap((base) =>
    CHART_LAYER_OPTIONS[type].map((key) => [base, type, key] as const),
  ),
);

const sceneOf = (chartType: string, layer: Record<string, unknown>) =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      chartType,
      dimension: "month",
      metric: "sales",
      layers: [layer],
    } as unknown as ChartProps,
    ROWS,
    { width: 400, height: 300 },
    RINGED,
  );

describe("ADR-328 G5 — 옵션 칸 = 레이어 옵션 표 (전수)", () => {
  it("표의 키마다 두 값이 정해져 있다 (새 옵션은 이 검사에 든다)", () => {
    expect(new Set(CELLS.map(([, , key]) => key))).toEqual(
      new Set(Object.keys(PAIRS)),
    );
  });

  it.each(CELLS)(
    "%s base · %s · %s — 칸이 있고 (계약의 라벨), 값을 바꾸면 scene 이 달라진다",
    (base, type, key) => {
      const pair = PAIRS[key]!;
      const layer = {
        id: "L1",
        type,
        value: "plan",
        ...pair.with,
        [key]: pair.a,
      };
      mount({ chartType: base, layers: [layer] });
      const label = (ACCEPTS as Record<string, { label: string }>)[key]!.label;
      expect(hasCell(label), `${type}.${key} (${label})`).toBe(true);
      const before = sceneOf(base, layer);
      const after = sceneOf(base, { ...layer, [key]: pair.b });
      expect(before.diagnostics ?? []).toEqual([]);
      expect(JSON.stringify(after.marks)).not.toBe(
        JSON.stringify(before.marks),
      );
    },
  );

  // 판독 (2026-12-03) M1 — 칸의 기준값을 base 종류로 풀어 「Radial HUD」 의 면 레이어가 「Show Outline」 꺼짐으로
  //   보였고 (scene 은 선을 그린다) 막대 위 선 레이어의 「Line Width」 가 빈 칸이었다.
  it.each(CELLS)(
    "%s base · %s · %s — 레이어가 정하지 않은 칸은 scene 이 그리는 값을 보인다",
    (base, type, key) => {
      const pair = PAIRS[key]!;
      const layer = { id: "L1", type, value: "plan", ...pair.with };
      const contract = contractOf({
        dimension: "month",
        metric: "sales",
        chartType: base,
        layers: [layer],
      });
      const field = contract.find((item) => item.key === key)!;
      const shown = chartLayerOptionValues(
        layer,
        CHART_LAYER_OPTIONS[type],
        (name) => contract.find((item) => item.key === name),
        evaluateVisibility,
      )[key];
      // 스위치는 값이 없으면 꺼짐이다. 숫자 · 목록 칸은 값이 보여야 한다.
      const value = field.kind === "boolean" ? shown === true : shown;
      expect(value, `${base} · ${type}.${key}`).not.toBeUndefined();
      expect(
        JSON.stringify(sceneOf(base, { ...layer, [key]: value }).marks),
      ).toBe(JSON.stringify(sceneOf(base, layer).marks));
    },
  );

  it("「Radial HUD」 의 면 레이어 — 「Show Outline」 이 켜져 있고 한 번 누르면 끈다", () => {
    const { onPatch } = mount({
      chartType: "radialColumn",
      layers: [
        { id: "L1", type: "radialArea", value: "plan", radius: [0, 45] },
      ],
    });
    const outline = chip(/outline/i);
    expect(outline.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(outline);
    expect(layersOf(onPatch)![0]).toMatchObject({ showLine: false });
  });

  it("다른 옵션에 달린 칸 — 점을 끄면 「Dot Position」 이 없다 (계약의 노출 조건 그대로)", () => {
    mount({ chartType: "bar", layers: [{ ...LINE, showDots: false }] });
    expect(hasCell("Dot Position")).toBe(false);
    cleanup();
    mount({ chartType: "bar", layers: [{ ...LINE, showDots: true }] });
    expect(hasCell("Dot Position")).toBe(true);
  });

  it("추세 선 — 「Curve」 칸이 없다 (직선이다 — scene 이 곡선을 읽지 않는다), 이동 평균은 있다", () => {
    mount({
      chartType: "bar",
      layers: [{ ...LINE, derive: { kind: "trend" } }],
    });
    expect(hasCell("Curve")).toBe(false);
    expect(hasCell("Line Width")).toBe(true);
    cleanup();
    mount({
      chartType: "bar",
      layers: [{ ...LINE, derive: { kind: "movingAverage", window: 3 } }],
    });
    expect(hasCell("Curve")).toBe(true);
  });

  it("레이어가 정하지 않은 옵션은 Chart 의 값을 보인다 — 바꾸면 레이어에 쓴다", () => {
    const { onPatch } = mount({
      chartType: "bar",
      curve: "step",
      layers: [LINE],
    });
    expect(
      screen.getByRole("radio", { name: "Step" }).getAttribute("aria-checked"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("radio", { name: "Monotone" }));
    expect(layersOf(onPatch)![0]).toEqual({ ...LINE, curve: "monotone" });
    fireEvent.click(chip(/Line gradient/i));
    expect(layersOf(onPatch)![0]).toMatchObject({ lineGradient: true });
  });

  it("숫자 옵션 — 값을 쓰고, 비우면 키를 지운다 (Chart 의 값을 따른다)", () => {
    const { onPatch } = mount({
      chartType: "bar",
      layers: [{ id: "L1", type: "scatter", value: "plan", dotRadius: 5 }],
    });
    const input = screen.getByRole("textbox", { name: /Dot radius/i });
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "7" } });
    fireEvent.blur(input);
    expect(layersOf(onPatch)![0]).toMatchObject({ dotRadius: 7 });
  });

  it("반지름 띠 — 안쪽을 쓰면 바깥은 100, 0 ≤ 안 < 바깥 ≤ 100 을 지킨다", () => {
    const { onPatch } = mount({
      chartType: "radialColumn",
      layers: [{ id: "L1", type: "radialScatter", value: "plan" }],
    });
    const inner = screen.getByRole("textbox", { name: "Inner radius %" });
    fireEvent.focus(inner);
    fireEvent.change(inner, { target: { value: "40" } });
    fireEvent.blur(inner);
    expect(layersOf(onPatch)![0]!.radius).toEqual([40, 100]);
  });
});
