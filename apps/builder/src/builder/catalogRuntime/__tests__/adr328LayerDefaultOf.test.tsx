import { describe, expect, it } from "vitest";
import { openAdr296 } from "../../../preview/catalog/__tests__/support/adr296Harness";
import {
  catalogEditContract,
  catalogPropertiesPatchCommand,
} from "../editContract";

/**
 * ADR-328 Phase 5 판독 M1 — 레이어 옵션 칸의 기준값. 편집 계약은 조건부 기준값 (`defaultWhen`) 을 **base 종류**로
 * 풀어 `currentValue` 에 싣는다: 레이어는 자기 종류로 다시 풀어야 하므로, 대상에 값이 없을 때만 그 정의
 * (`defaultOf`) 를 같이 싣는다. 값이 있으면 (저장 · 상속) 싣지 않는다 — 칸은 그 값을 보인다.
 */
describe("편집 계약의 조건부 기준값 정의 (`defaultOf`)", () => {
  it("값 없는 조건부 필드만 정의를 싣고, 값을 쓰면 싣지 않는다", async () => {
    const h = await openAdr296();
    h.add("Chart");
    const root = h.workspace.root;
    const chart = [...root.domInputs.values()].find(
      (n) => root.typeOf(n) === "Chart",
    )!;
    const target = h.workspace.positionOfRecord(chart.id)!.target;
    const fields = () =>
      catalogEditContract(h.graph(), h.workspace.readModel, target).fields;
    const field = (key: string) => fields().find((f) => f.key === key)!;

    // 조건부 기준값 (종류마다 다르다) — 정의가 실린다: 레이어 종류로 다시 푼다.
    expect(field("lineWidth").defaultOf?.defaultWhen).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 2 }),
        expect.objectContaining({ value: 3 }),
      ]),
    );
    // 고정 기준값 — 싣지 않는다 (칸의 `currentValue` 가 곧 기준값).
    expect(field("connectNulls").defaultOf).toBeUndefined();

    const all = fields();
    h.run(
      catalogPropertiesPatchCommand(
        h.graph(),
        [target],
        { lineWidth: 5 },
        (key) => all.find((f) => f.key === key)?.currentValue,
        new Set(),
      )!,
    );
    expect(field("lineWidth").currentValue).toBe(5);
    expect(field("lineWidth").defaultOf).toBeUndefined();
  });
});
