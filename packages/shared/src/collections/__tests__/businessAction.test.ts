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

describe("공용 업무 동작 — 기본 문구는 사이트 언어를 따른다", () => {
  const action = {
    id: "ship",
    name: "Ship",
    endpointId: "ship",
    required: ["owner"],
    allowed: { field: "status", values: ["ready"] },
  };
  it("언어가 없으면 영어, ko 면 한국어, 작성자가 쓴 거절 문구는 그대로", () => {
    expect(businessActionRefusal(action, { status: "ready" })).toBe(
      "Required input is missing: owner",
    );
    expect(businessActionRefusal(action, { status: "ready" }, "ko-KR")).toBe(
      "필수 입력 없음: owner",
    );
    expect(
      businessActionRefusal(
        { ...action, required: undefined },
        { status: "done" },
        "ko",
      ),
    ).toBe("현재 상태에서는 실행할 수 없습니다");
    expect(
      businessActionRefusal(
        { ...action, refusal: "Not yet" },
        { status: "ready" },
        "ko",
      ),
    ).toBe("Not yet: owner");
  });
  it("확인 취소 · 다른 행 때문에 막힘도 같은 언어", async () => {
    const services = { submit: vi.fn(), reload: vi.fn() };
    const blocked = await executeBusinessAction(
      { ...action, required: undefined },
      [{ status: "ready" }, { status: "done" }],
      { ...services, confirm: async () => true, language: "ko" },
    );
    expect(blocked[0]?.reason).toBe("다른 항목의 실행 조건을 확인하세요");
    const cancelled = await executeBusinessAction(
      { ...action, required: undefined, confirmation: "Sure?" },
      [{ status: "ready" }],
      { ...services, confirm: async () => false },
    );
    expect(cancelled[0]?.reason).toBe("Cancelled");
  });
});
