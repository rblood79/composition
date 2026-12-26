/**
 * ADR-352 Phase 2 (G1) — Code 보기가 상세 툴팁의 행과 새 설정을 적고 그대로 다시 읽는다. 어휘 밖의 키는 아무것도 쓰지 않는다.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AuthoredValue } from "../../../../../../packages/shared/src/catalog/document/types";
import { openAdr296 } from "./support/adr296Harness";

afterEach(() => vi.restoreAllMocks());

const FIELDS = [{ field: "cost", label: "비용", aggregate: "sum" }];

async function open() {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const h = await openAdr296();
  const chart = h.add("Chart");
  h.declare(chart, {
    chartType: "line",
    data: [{ category: "A", value: 1, cost: 2 }],
    tooltipFields: FIELDS,
    tooltipPin: true,
    guideLine: "point",
    hintText: "가리켜 보세요",
  } as unknown as Record<string, AuthoredValue>);
  const stored = (key: string) => {
    const value = h.node(chart).props[key];
    return value && "value" in value ? value.value : undefined;
  };
  return { h, stored };
}

describe("ADR-352 — code view: 상세 툴팁", () => {
  it("적은 코드를 그대로 붙이면 바뀌는 것이 없다", async () => {
    const { h, stored } = await open();
    const code = h.code();
    expect(code).toContain(
      "tooltipFields={[{field: 'cost', label: '비용', aggregate: 'sum'}]}",
    );
    const before = h.workspace.runtime.historyDepth.undo;
    expect(h.apply(code).rejected).toEqual([]);
    expect(h.workspace.runtime.historyDepth.undo).toBe(before);
    expect(stored("tooltipFields")).toEqual(FIELDS);
  });

  it("한 칸을 고치면 한 단계고 Undo 가 되돌린다", async () => {
    const { h, stored } = await open();
    const code = h.code();
    expect(
      h.apply(
        code
          .replace("aggregate: 'sum'", "aggregate: 'max'")
          .replace("가리켜 보세요", "눌러 보세요"),
      ),
    ).toMatchObject({ applied: true, rejected: [] });
    expect(stored("tooltipFields")).toEqual([
      { ...FIELDS[0], aggregate: "max" },
    ]);
    expect(stored("hintText")).toBe("눌러 보세요");
    h.workspace.undo();
    expect(stored("tooltipFields")).toEqual(FIELDS);
    expect(stored("hintText")).toBe("가리켜 보세요");
  });

  it.each([
    ["어휘 밖의 키", "aggregate: 'sum'", "html: 'x'"],
    ["모르는 집계", "'sum'", "'median'"],
  ])("거부 — %s: 아무것도 쓰지 않는다", async (_name, find, replace) => {
    const { h, stored } = await open();
    const result = h.apply(h.code().replace(find, replace));
    expect(result.applied, JSON.stringify(result)).toBe(false);
    expect(stored("tooltipFields")).toEqual(FIELDS);
  });
});
