import { describe, expect, it } from "vitest";
import {
  businessActionRefusal,
  resolveBusinessActionFields,
} from "../businessAction";
import { validateCatalogEntry } from "../../catalog/document/validation";

/** A business action names fields by id (like periods · keyField), so renaming a field's key keeps it working. */
const action = {
  id: "ship",
  name: "Ship",
  endpointId: "ship",
  required: ["f-owner"],
  allowed: { field: "f-status", values: ["ready"] },
};
const schema = (owner: string) => [
  { id: "f-owner", key: owner, type: "string" },
  { id: "f-status", key: "status", type: "string" },
];

describe("업무 동작의 필드 참조", () => {
  it("필드 id 를 현재 key 로 바꿔 읽는다 — key 를 바꿔도 같은 판정", () => {
    const before = resolveBusinessActionFields(action, schema("owner"));
    expect(before.required).toEqual(["owner"]);
    expect(
      businessActionRefusal(before, { owner: "kim", status: "ready" }),
    ).toBeUndefined();
    const renamed = resolveBusinessActionFields(action, schema("assignee"));
    expect(renamed.required).toEqual(["assignee"]);
    expect(
      businessActionRefusal(renamed, { assignee: "kim", status: "ready" }),
    ).toBeUndefined();
    expect(
      businessActionRefusal(renamed, { assignee: "", status: "ready" }),
    ).toMatch(/assignee/);
  });
  it("`data:field:` 접두와 찾지 못한 id 는 그대로 둔다", () => {
    const resolved = resolveBusinessActionFields(
      { ...action, required: ["data:field:f-owner", "gone"] },
      schema("owner"),
    );
    expect(resolved.required).toEqual(["owner", "gone"]);
  });
  it("문서 검증은 스키마에 없는 필드 id 를 거절한다", () => {
    const entry = (actions: unknown) => ({
      kind: "collection",
      id: "data:collection:orders",
      name: "orders",
      schema: schema("owner"),
      mockData: [],
      useMockData: true,
      actions,
    });
    const codeOf = (actions: unknown) => {
      try {
        validateCatalogEntry(entry(actions));
        return undefined;
      } catch (error) {
        return (error as { code?: string }).code;
      }
    };
    expect(codeOf([action])).toBeUndefined();
    expect(codeOf([{ ...action, required: ["owner"] }])).toBe(
      "BUSINESS_ACTION_FIELD_MISSING",
    );
    expect(
      codeOf([{ ...action, allowed: { field: "status", values: ["ready"] } }]),
    ).toBe("BUSINESS_ACTION_FIELD_MISSING");
  });
});
