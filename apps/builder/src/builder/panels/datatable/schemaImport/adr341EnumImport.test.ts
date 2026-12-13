/**
 * ADR-341 Phase 6 · 결정 9 — OpenAPI `enum` → 선택지 후보. 선택지가 기본 선택이고 (`column.options`) 확정은
 * 미리보기의 사용자다. 값 둘의 `Y` / `N` 은 참 · 거짓 후보가 먼저고, 상한 (100) 을 넘으면 선택지로 만들지 않고
 * 보고에 적는다.
 */
import { describe, expect, it } from "vitest";
import { columnsToSchema, applyColumnChoice } from "../utils/columnDetector";
import { choiceId } from "../utils/encodingChoices";
import { readSchemaDocument, schemaColumns } from "./schemaImport";

const document = (version: "3.0.3" | "3.1.0", properties: object) => ({
  openapi: version,
  info: { title: "t", version: "1" },
  paths: {},
  components: {
    schemas: {
      Order: { type: "object", required: ["id"], properties },
    },
  },
});

const columnsOf = (version: "3.0.3" | "3.1.0", properties: object) => {
  const doc = readSchemaDocument(JSON.stringify(document(version, properties)));
  if ("error" in doc) throw new Error(doc.error);
  const choice = doc.choices.find((c) => c.label === "Order")!;
  return schemaColumns(doc, choice.node);
};
const column = (result: ReturnType<typeof schemaColumns>, key: string) =>
  result.columns.find((c) => c.key === key)!;

describe.each(["3.0.3", "3.1.0"] as const)(
  "OpenAPI %s enum → 선택지",
  (version) => {
    const nullable =
      version === "3.0.3"
        ? { type: "string", nullable: true, enum: ["A", "B", null] }
        : { type: ["string", "null"], enum: ["A", "B", null] };
    const result = columnsOf(version, {
      id: { type: "integer" },
      status: { type: "string", enum: ["OPEN", "WORKING", "DONE"] },
      level: { type: "integer", enum: [3, 1, 2] },
      use: { type: "string", enum: ["Y", "N"] },
      maybe: nullable,
    });

    it("글자 enum — 선택지가 기본 선택, 값은 문서 순서, 등급은 단어표가 제안", () => {
      const status = column(result, "status");
      expect(status.type).toBe("string");
      expect(status.options?.map((o) => o.value)).toEqual([
        "OPEN",
        "WORKING",
        "DONE",
      ]);
      expect(
        status.options?.find((o) => o.value === "DONE")?.tone,
      ).toBeDefined();
      expect(status.candidates.map(choiceId)).toContain(
        choiceId({ type: "string", options: status.options }),
      );
      // 저장되는 필드에 그대로 실린다
      expect(columnsToSchema([status])[0].options).toEqual(status.options);
    });

    it("숫자 enum — 숫자 값 그대로 · 문서 순서", () => {
      const level = column(result, "level");
      expect(level.type).toBe("number");
      expect(level.options?.map((o) => o.value)).toEqual([3, 1, 2]);
    });

    it("Y / N — 참 · 거짓 후보가 먼저, 선택지는 그다음 후보 (기본 선택 아님)", () => {
      const use = column(result, "use");
      expect(use.options).toBeUndefined();
      expect(use.candidates.map((c) => c.encoding?.kind ?? "options")).toEqual([
        "flag",
        "options",
      ]);
    });

    it("null 이 든 enum — null 은 값이 아니다", () => {
      expect(column(result, "maybe").options?.map((o) => o.value)).toEqual([
        "A",
        "B",
      ]);
    });

    it("미리보기에서 일반 글자를 고르면 선택지가 빠진다 (사용자가 확정)", () => {
      const status = column(result, "status");
      const plain = applyColumnChoice(status, { type: "string" });
      expect(plain.options).toBeUndefined();
      expect(columnsToSchema([plain])[0].options).toBeUndefined();
      const again = applyColumnChoice(
        plain,
        status.candidates.find((c) => c.options),
      );
      expect(again.options).toEqual(status.options);
    });
  },
);

describe("enum — 라벨 · 상한 · 못 만드는 경우", () => {
  it("x-enum-descriptions 가 x-enum-varnames 보다 먼저 라벨이 된다", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      grade: {
        type: "string",
        enum: ["G1", "G2", "G3"],
        "x-enum-varnames": ["GOLD", "SILVER", "BRONZE"],
        "x-enum-descriptions": ["골드", "", "브론즈"],
      },
    });
    expect(column(result, "grade").options?.map((o) => o.label)).toEqual([
      "골드",
      "SILVER",
      "브론즈",
    ]);
  });

  it("라벨이 다른 선택지의 값과 겹치면 라벨을 두지 않는다 (사용자 결정 13)", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      pick: {
        type: "string",
        enum: ["A", "B"],
        "x-enum-descriptions": ["B", "C"],
      },
    });
    // (A's label 「B」 names B's value — dropped; B's own label 「C」 is harmless and stays.)
    expect(column(result, "pick").options).toEqual([
      { value: "A" },
      { value: "B", label: "C" },
    ]);
  });

  it("100 개는 선택지, 101 개는 보고만", () => {
    const values = (n: number) => Array.from({ length: n }, (_, i) => `V${i}`);
    const ok = columnsOf("3.0.3", {
      id: { type: "integer" },
      v: { type: "string", enum: values(100) },
    });
    expect(column(ok, "v").options).toHaveLength(100);
    const over = columnsOf("3.0.3", {
      id: { type: "integer" },
      v: { type: "string", enum: values(101) },
    });
    expect(column(over, "v").options).toBeUndefined();
    expect(over.report).toContainEqual({
      kind: "constraint",
      path: "v",
      name: "enum",
    });
  });

  it("값 종류가 섞이거나 enum 이 값 없이 비면 선택지가 아니다 — 보고", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      mixed: { type: "string", enum: ["A", 1] },
      empty: { type: "string", enum: [] },
    });
    expect(column(result, "mixed").options).toBeUndefined();
    expect(column(result, "empty").options).toBeUndefined();
    expect(
      result.report
        .filter((r) => r.name === "enum")
        .map((r) => r.path)
        .sort(),
    ).toEqual(["empty", "mixed"]);
  });

  it("날짜 · 시각 형식의 글자 enum 은 선택지가 아니다 — 열 · 하위 필드 모두 보고 (문서 검증이 거절하는 모양을 만들지 않는다)", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      slot: { type: "string", format: "time", enum: ["09:00", "10:00"] },
      nested: {
        type: "object",
        properties: {
          d: {
            type: "string",
            format: "date",
            enum: ["2026-01-01", "2026-02-01"],
          },
        },
      },
    });
    expect(column(result, "slot").type).toBe("date");
    expect(column(result, "slot").options).toBeUndefined();
    expect(columnsToSchema(result.columns).every((f) => !f.options)).toBe(true);
    const nested = result.extras.nested.children?.[0] as
      { options?: unknown } | undefined;
    expect(nested?.options).toBeUndefined();
    expect(
      result.report
        .filter((r) => r.name === "enum")
        .map((r) => r.path)
        .sort(),
    ).toEqual(["nested.d", "slot"]);
  });

  it("겹치는 라벨은 겹친 선택지만 라벨을 잃는다", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      s: {
        type: "string",
        enum: ["A", "B", "C"],
        "x-enum-descriptions": ["열림", "열림", "완료"],
      },
    });
    expect(column(result, "s").options).toEqual([
      { value: "A", label: "열림" },
      { value: "B" },
      { value: "C", label: "완료", tone: "positive" },
    ]);
  });

  it("범위 · pattern · 길이는 지금처럼 보고만", () => {
    const result = columnsOf("3.0.3", {
      id: { type: "integer" },
      code: { type: "string", pattern: "^A", maxLength: 3, enum: ["A1"] },
    });
    expect(result.report.map((r) => r.name).sort()).toEqual([
      "maxLength",
      "pattern",
    ]);
    expect(column(result, "code").options).toHaveLength(1);
  });
});
