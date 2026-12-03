/**
 * ADR-328 Phase 5 (G5) — the code view writes a Chart's `layers` as an array literal attribute (Decision 14 ·
 * user decision 3 — the same shape as reference lines · annotations · series config) and reads it back:
 * document → code → document is the same, an edit of one cell is one layer's change, and a key outside the
 * layer vocabulary (HC5) is refused — nothing is written.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthoredValue } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr296 } from "./support/adr296Harness";

afterEach(() => vi.restoreAllMocks());

const LAYERS = [
  {
    id: "L1",
    type: "line",
    value: "plan",
    label: "Plan",
    axis: "secondary",
    curve: "monotone",
    derive: { kind: "movingAverage", window: 3 },
  },
  { id: "L2", type: "area", value: "hi", valueLow: "lo" },
  { id: "L3", type: "scatter", value: "plan", dotRadius: 5 },
];
const ROWS = [
  { month: "A", sales: 10, plan: 12, lo: 5, hi: 20 },
  { month: "B", sales: 20, plan: 18, lo: 10, hi: 40 },
];

async function open(layers: unknown = LAYERS) {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr296();
  const chart = h.add("Chart");
  h.declare(chart, {
    chartType: "bar",
    dimension: "month",
    metric: "sales",
    data: ROWS,
    layers,
  } as unknown as Record<string, AuthoredValue>);
  const stored = () => {
    const value = h.node(chart).props.layers;
    return value && "value" in value ? value.value : undefined;
  };
  return { h, chart, stored };
}

describe("ADR-328 G5 — code view: a Chart's `layers`", () => {
  it("`layers` is an array literal attribute — each layer an object of its keys", async () => {
    const { h } = await open();
    const code = h.code();
    expect(code).toContain("layers={[");
    expect(code).toContain(
      "{id: 'L1', type: 'line', value: 'plan', label: 'Plan', axis: 'secondary', curve: 'monotone', derive: {kind: 'movingAverage', window: 3}}",
    );
    expect(code).toContain(
      "{id: 'L2', type: 'area', value: 'hi', valueLow: 'lo'}",
    );
    expect(code).toContain(
      "{id: 'L3', type: 'scatter', value: 'plan', dotRadius: 5}",
    );
  });

  it("strict — the code pasted over itself plans nothing", async () => {
    const { h, stored } = await open();
    const before = h.workspace.runtime.historyDepth.undo;
    const result = h.apply(h.code());
    expect(result.rejected).toEqual([]);
    expect(h.workspace.runtime.historyDepth.undo).toBe(before);
    expect(stored()).toEqual(LAYERS);
  });

  it("an edited cell is that layer's change (one step) — and Undo restores it", async () => {
    const { h, stored } = await open();
    const code = h.code();
    const before = h.workspace.runtime.historyDepth.undo;
    const result = h.apply(
      code
        .replace("window: 3", "window: 5")
        .replace("valueLow: 'lo'", "valueLow: ''"),
    );
    expect(result, JSON.stringify(result)).toMatchObject({
      applied: true,
      rejected: [],
    });
    expect(h.workspace.runtime.historyDepth.undo).toBe(before + 1);
    expect(stored()).toEqual([
      { ...LAYERS[0], derive: { kind: "movingAverage", window: 5 } },
      // (명시한 빈 아래 필드 = 재지정을 기다리는 범위 띠 — 그대로 저장된다, breakdown §3.1.)
      { ...LAYERS[1], valueLow: "" },
      LAYERS[2],
    ]);
    h.workspace.undo();
    expect(stored()).toEqual(LAYERS);
  });

  it.each([
    [
      "a key outside the vocabulary",
      "dotRadius: 5",
      "dotRadius: 5, onClick: 'x'",
    ],
    ["잘못된 계산 속성", "window: 3", "window: 3, typo: 1"],
    ["추세에 허용되지 않는 window", "kind: 'movingAverage'", "kind: 'trend'"],
    ["유효하지 않은 이동평균 구간", "window: 3", "window: 1"],
    ["a chart-wide option", "dotRadius: 5", "dotRadius: 5, showLegend: true"],
    ["a function", "dotRadius: 5", "dotRadius: 5, label: () => 'x'"],
    ["a nested object cell", "label: 'Plan'", "label: {text: 'Plan'}"],
  ])("refused — %s: nothing is written", async (_name, find, replace) => {
    const { h, stored } = await open();
    const code = h.code();
    expect(code).toContain(find);
    const before = h.workspace.runtime.historyDepth.undo;
    const result = h.apply(code.replace(find, replace));
    expect(result.applied, JSON.stringify(result)).toBe(false);
    expect(result.rejected.length).toBeGreaterThan(0);
    expect(h.workspace.runtime.historyDepth.undo).toBe(before);
    expect(stored()).toEqual(LAYERS);
  });

  it("기존 문서의 잘못된 계산식을 열고 수정한 뒤 한 번에 Undo 한다", async () => {
    const legacy = [
      {
        id: "L1",
        type: "line",
        value: "plan",
        derive: { kind: "movingAverage", window: 3, typo: 1 },
      },
    ];
    const { h, stored } = await open(legacy);
    const code = h.code();
    expect(code).toContain(", typo: 1");
    expect(h.apply(code.replace(", typo: 1", ""))).toMatchObject({
      applied: true,
      rejected: [],
    });
    expect(stored()).toEqual([
      { ...legacy[0], derive: { kind: "movingAverage", window: 3 } },
    ]);
    h.workspace.undo();
    expect(stored()).toEqual(legacy);
  });

  it("refused — a free key on a layer of scalar cells only (no nested cell to trip the generic list check)", async () => {
    const flat = [{ id: "L1", type: "scatter", value: "plan", dotRadius: 5 }];
    const { h, stored } = await open(flat);
    const before = h.workspace.runtime.historyDepth.undo;
    const result = h.apply(
      h.code().replace("dotRadius: 5", "dotRadius: 5, onClick: 'x'"),
    );
    expect(result.applied, JSON.stringify(result)).toBe(false);
    expect(result.rejected.length).toBeGreaterThan(0);
    expect(h.workspace.runtime.historyDepth.undo).toBe(before);
    expect(stored()).toEqual(flat);
  });
});
