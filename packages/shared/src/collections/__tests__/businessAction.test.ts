import { describe, expect, it, vi } from "vitest";
import {
  businessActionRefusal,
  executeBusinessAction,
} from "../businessAction";

describe("공용 업무 동작", () => {
  const action = {
    id: "ship",
    name: "출고",
    endpointId: "ship",
    allowed: { field: "status", values: ["ready"] },
    refresh: ["orders"],
  };
  it("호출 화면과 무관하게 같은 조건으로 거절한다", () => {
    expect(businessActionRefusal(action, { status: "done" })).toBeDefined();
    expect(businessActionRefusal(action, { status: "ready" })).toBeUndefined();
  });
  it("전원 실행 정책은 한 행이 불가능하면 요청하지 않는다", async () => {
    const submit = vi.fn();
    const result = await executeBusinessAction(
      action,
      [{ status: "ready" }, { status: "done" }],
      { submit, confirm: async () => true, reload: async () => {} },
    );
    expect(submit).not.toHaveBeenCalled();
    expect(result.every((row) => !row.ok && row.reason)).toBe(true);
  });
  it("서버의 부분 실패를 보존하고 최신 상태를 다시 읽는다", async () => {
    const reload = vi.fn(async () => {});
    const result = await executeBusinessAction(
      { ...action, partial: true },
      [
        { status: "ready", id: 1 },
        { status: "ready", id: 2 },
      ],
      {
        submit: async (_, row) => {
          if (row.id === 2) throw new Error("상태 변경됨");
        },
        confirm: async () => true,
        reload,
      },
    );
    expect(result.map((row) => row.ok)).toEqual([true, false]);
    expect(result[1].reason).toBe("상태 변경됨");
    expect(reload).toHaveBeenCalledWith("orders");
  });
});

it("빈 거절 문구가 상태 제한을 해제하지 않는다", async () => {
  const submit = vi.fn();
  const [result] = await executeBusinessAction(
    {
      id: "s",
      name: "Ship",
      endpointId: "ship",
      refusal: "",
      allowed: { field: "state", values: ["ready"] },
    },
    [{ state: "closed" }],
    { submit, confirm: vi.fn(), reload: vi.fn() },
  );
  expect(result?.ok).toBe(false);
  expect(submit).not.toHaveBeenCalled();
});
