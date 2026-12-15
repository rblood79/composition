import { describe, expect, it, vi } from "vitest";
import {
  catalogFinalOutcome,
  executeInteractionRule,
  type DispatchDeps,
} from "../dispatcher";
import type { InteractionRule } from "../interactionRule.types";

describe("공용 업무 동작 dispatcher", () => {
  it("비동기 거절 이후 뒤의 동작을 실행하지 않는다", async () => {
    const navigate = vi.fn();
    const invokeCollectionAction = vi.fn(() => ({
      ok: true,
      settled: Promise.resolve({ ok: false, reason: "이미 출고됨" }),
    }));
    const rule: InteractionRule = {
      id: "r",
      type: "interaction",
      elementId: "button",
      trigger: "onPress",
      actions: [
        {
          kind: "invokeCollectionAction",
          collectionId: "orders",
          actionId: "ship",
          value: { id: "1" },
        },
        { kind: "navigate", params: { path: "/done" } },
      ],
    };
    const result = await catalogFinalOutcome(
      executeInteractionRule(rule, {
        invokeCollectionAction,
        navigate,
      } as unknown as DispatchDeps),
    );
    expect(result).toMatchObject({
      ok: false,
      reason: expect.stringContaining("이미 출고됨"),
    });
    expect(invokeCollectionAction).toHaveBeenCalledWith("orders", "ship", {
      id: "1",
    });
    expect(navigate).not.toHaveBeenCalled();
  });
});
