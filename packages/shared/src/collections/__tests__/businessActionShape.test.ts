/**
 * 문서 검증이 읽는 business action 모양 (`readBusinessAction` — zod 없음) 은 데이터 편집 op 의 정본
 * (`schemas/dataChange.ts` `BusinessActionSchema`) 과 같은 판정을 낸다.
 *
 * 문서 검증 (`catalog/document/validation.ts`) 은 Publish 방문자의 첫 로드에 실린다 — zod schema 를 직접 쓰면
 * 데이터 편집 schema 전체와 zod 가 같이 실린다 (2026-12-25 실측 gzip 27 kB). 그래서 검증은 이 함수를 읽고,
 * 두 판정이 갈리지 않는지를 여기서 잡는다: 한쪽에 필드를 더하거나 조건을 바꾸면 이 테스트가 실패한다.
 */
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { BusinessActionSchema } from "../../schemas/dataChange";
import { readBusinessAction } from "../businessAction";

const zod = (value: unknown) => {
  const parsed = BusinessActionSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
};

const VALID = {
  id: "approve",
  name: "Approve",
  endpointId: "ep-approve",
  required: ["f-owner", "data:field:f-amount"],
  allowed: { field: "f-status", values: ["draft", 2, true] },
  refusal: "Not ready",
  confirmation: "Approve the selected rows?",
  partial: true,
  refresh: ["orders"],
};

describe("readBusinessAction — zod schema 와 같은 판정", () => {
  it("모든 필드를 가진 action 을 같은 값으로 읽는다", () => {
    expect(readBusinessAction(VALID)).toEqual(zod(VALID));
    expect(readBusinessAction(VALID)).toEqual(VALID);
  });

  it("필수 셋만 있는 action 을 읽고, 모르는 키는 싣지 않는다", () => {
    const minimal = { id: "a", name: "A", endpointId: "e", extra: 1 };
    expect(readBusinessAction(minimal)).toEqual(zod(minimal));
    expect(readBusinessAction(minimal)).toEqual({
      id: "a",
      name: "A",
      endpointId: "e",
    });
  });

  it.each([
    ["객체가 아님", "approve"],
    ["null", null],
    ["배열", [VALID]],
    ["id 없음", { ...VALID, id: undefined }],
    ["빈 id", { ...VALID, id: "" }],
    ["빈 name", { ...VALID, name: "" }],
    ["빈 endpointId", { ...VALID, endpointId: "" }],
    ["required 가 배열 아님", { ...VALID, required: "f-owner" }],
    ["required 에 빈 글자", { ...VALID, required: ["f-owner", ""] }],
    ["required 에 숫자", { ...VALID, required: [1] }],
    ["allowed 가 null", { ...VALID, allowed: null }],
    [
      "allowed.field 빈 글자",
      { ...VALID, allowed: { field: "", values: [1] } },
    ],
    [
      "allowed.values 비어 있음",
      { ...VALID, allowed: { field: "f", values: [] } },
    ],
    [
      "allowed.values 에 객체",
      { ...VALID, allowed: { field: "f", values: [{}] } },
    ],
    [
      "allowed.values 에 null",
      { ...VALID, allowed: { field: "f", values: [null] } },
    ],
    [
      "allowed.values 에 NaN",
      { ...VALID, allowed: { field: "f", values: [Number.NaN] } },
    ],
    [
      "allowed.values 에 Infinity",
      { ...VALID, allowed: { field: "f", values: [Number.POSITIVE_INFINITY] } },
    ],
    ["refusal 이 숫자", { ...VALID, refusal: 1 }],
    ["confirmation 이 null", { ...VALID, confirmation: null }],
    ["partial 이 글자", { ...VALID, partial: "true" }],
    ["refresh 에 빈 글자", { ...VALID, refresh: [""] }],
    ["refresh 가 객체", { ...VALID, refresh: {} }],
  ])("%s — 두 판정이 같다", (_name, value) => {
    expect(readBusinessAction(value)).toEqual(zod(value));
  });

  it("값이 `undefined` 인 선택 키는 없는 것과 같다", () => {
    const value = {
      id: "a",
      name: "A",
      endpointId: "e",
      required: undefined,
      allowed: undefined,
      refusal: undefined,
      confirmation: undefined,
      partial: undefined,
      refresh: undefined,
    };
    expect(readBusinessAction(value)).toEqual({
      id: "a",
      name: "A",
      endpointId: "e",
    });
    expect(zod(value)).toBeDefined();
  });

  it("임의의 값에서 통과 여부와 읽은 값이 zod schema 와 같다", () => {
    const text = fc.oneof(fc.constant(""), fc.string({ maxLength: 4 }));
    const scalar = fc.oneof(
      text,
      fc.integer(),
      fc.double(),
      fc.boolean(),
      fc.constant(null),
      fc.constant(undefined),
    );
    const loose = fc.oneof(
      scalar,
      fc.array(scalar, { maxLength: 3 }),
      fc.dictionary(fc.string({ maxLength: 3 }), scalar, { maxKeys: 3 }),
    );
    // 맞는 모양에 가까운 값 (대부분 통과) 과 아무 값 (대부분 거절) 을 섞는다 — 한쪽만 보면 경계가 비지 않는다.
    const near = fc.record(
      {
        id: fc.oneof({ weight: 5, arbitrary: fc.constant("a") }, loose),
        name: fc.oneof({ weight: 5, arbitrary: fc.constant("A") }, loose),
        endpointId: fc.oneof({ weight: 5, arbitrary: fc.constant("e") }, loose),
        required: fc.oneof(fc.array(text, { maxLength: 3 }), loose),
        allowed: fc.oneof(
          fc.record(
            { field: text, values: fc.array(scalar, { maxLength: 3 }) },
            { requiredKeys: [] },
          ),
          loose,
        ),
        refusal: loose,
        confirmation: loose,
        partial: loose,
        refresh: fc.oneof(fc.array(text, { maxLength: 3 }), loose),
        other: loose,
      },
      { requiredKeys: [] },
    );
    fc.assert(
      fc.property(fc.oneof(near, loose), (value) => {
        expect(readBusinessAction(value)).toEqual(zod(value));
      }),
      { numRuns: 2000 },
    );
  });
});
