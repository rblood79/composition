/**
 * ADR-313 G4 — 스키마 가져오기. 기대 값은 손으로 쓴 Spring OpenAPI 표본 (`springSamples.ts`) 의 정답이다
 * (가져오기 출력으로 만들지 않았다).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SPRING_OPENAPI_30,
  SPRING_OPENAPI_31,
} from "../../../../../../../packages/shared/src/collections/intake/__tests__/fixtures/springSamples";
import {
  endpointDraftOf,
  endpointPresetSuggestionOf,
  readSchemaDocument,
  rowPathChoices,
  schemaColumns,
  type SchemaDocument,
} from "./schemaImport";

const read = (value: unknown) => {
  const doc = readSchemaDocument(JSON.stringify(value));
  if ("error" in doc) throw new Error(doc.error);
  return doc as SchemaDocument;
};
const summary = (columns: ReturnType<typeof schemaColumns>) =>
  columns.columns.map((c) => [
    c.key,
    c.type,
    c.format ?? null,
    columns.extras[c.key]?.required ?? false,
    c.keyCandidate,
    c.candidates.map((x) => x.encoding?.kind),
  ]);

describe("ADR-313 G4 — OpenAPI 3.0 (springdoc 1.x)", () => {
  const doc = read(SPRING_OPENAPI_30);

  it("고를 수 있는 스키마 — 응답 하나 + 객체 컴포넌트 (oneOf 대상 포함)", () => {
    expect(doc.kind).toBe("openapi-3.0");
    expect(doc.choices.map((c) => c.id)).toEqual([
      "GET /api/users",
      "#/components/schemas/BaseEntity",
      "#/components/schemas/UserDto",
      "#/components/schemas/Phone",
      "#/components/schemas/Address",
      "#/components/schemas/PageUserDto",
    ]);
  });

  it("페이지 응답 → 행 배열 경로 content · 전체 수 totalElements", () => {
    const rows = rowPathChoices(doc, doc.choices[0].node);
    expect(rows[0]).toMatchObject({
      path: "content",
      totalPath: "totalElements",
    });
  });

  it("UserDto (allOf 상속) → 열 · 필수 · key 후보 · 후보 · 보고", () => {
    const rows = rowPathChoices(doc, doc.choices[0].node);
    const result = schemaColumns(doc, rows[0].item);
    expect(summary(result)).toEqual([
      ["REG_DTM", "string", null, false, false, []],
      ["createdAt", "date", null, false, false, []],
      ["USER_ID", "number", null, true, true, ["bigInt"]],
      ["USER_NM", "string", null, true, false, []],
      ["USE_YN", "string", null, false, false, ["flag", undefined]],
      ["SALARY_AMT", "string", null, false, false, []],
      ["JOIN_DT", "string", null, false, false, []],
      ["ZIP_CD", "string", null, false, false, []],
      ["email", "string", "email", false, false, []],
      ["DEPT_ID", "number", null, false, false, []],
    ]);
    expect(result.extras.USER_ID.label).toBe("사용자 ID");
    expect(result.extras.REG_DTM.label).toBe("등록 일시");
    expect(result.report).toEqual([
      { kind: "constraint", path: "USER_NM", name: "maxLength" },
      { kind: "constraint", path: "SALARY_AMT", name: "pattern" },
      { kind: "constraint", path: "DEPT_ID", name: "minimum" },
      { kind: "construct", path: "contact", name: "oneOf" },
    ]);
  });

  it("endpoint 초안 (사용자 결정 2) — 경로 · 메서드 · 쿼리 · 행 경로 · 전체 수", () => {
    const rows = rowPathChoices(doc, doc.choices[0].node);
    expect(endpointDraftOf(doc, doc.choices[0], rows[0], "users")).toEqual({
      name: "users",
      method: "GET",
      baseUrl: "",
      path: "/api/users",
      queryParams: [
        { key: "page", value: "", type: "string", required: false },
        { key: "size", value: "", type: "string", required: false },
      ],
      dataPath: "content",
      totalPath: "totalElements",
    });
    // (컴포넌트 스키마에는 요청이 없다.)
    expect(endpointDraftOf(doc, doc.choices[2], rows[0], "x")).toBeUndefined();
  });

  it("ADR-342 — page + size + `content` · `totalElements` 응답은 Spring Data 를 제안하고, 받으면 초안에 서버 종류 설정이 든다", () => {
    expect(endpointPresetSuggestionOf(doc, doc.choices[0])).toEqual({
      id: "springPageable",
      paths: { totalPath: "totalElements" },
    });
    const rows = rowPathChoices(doc, doc.choices[0].node);
    const draft = endpointDraftOf(
      doc,
      doc.choices[0],
      rows[0],
      "users",
      "springPageable",
    )!;
    expect(draft.dataPath).toBe("content");
    expect(draft.totalPath).toBe("totalElements");
    // (표본 스키마에 `last` 칸이 없으면 마지막 쪽 경로도 없다 — 스키마가 말한 것만 따른다.)
    expect(draft.lastPath).toBeUndefined();
    expect(draft.querySerialization).toMatchObject({
      kind: "suffix",
      suffixes: {},
      pageBase: 0,
      sortStyle: "joined",
      preset: "springPageable",
    });
    // (제안은 고를 수 있는 한 줄 — 받지 않으면 초안은 그대로다.)
    expect(
      endpointDraftOf(doc, doc.choices[0], rows[0], "users")
        ?.querySerialization,
    ).toBeUndefined();
  });

  it("ADR-342 — 서버 종류를 받으면 쪽 · 크기 · 정렬 파라미터의 빈 사본은 초안에서 빠진다 (직렬화가 같은 이름을 보낸다 — 첫 값이 빈 값이면 Spring 이 첫 쪽으로 읽는다)", () => {
    const withSort = read({
      ...SPRING_OPENAPI_30,
      paths: {
        "/api/users": {
          get: {
            ...SPRING_OPENAPI_30.paths["/api/users"].get,
            parameters: [
              ...SPRING_OPENAPI_30.paths["/api/users"].get.parameters,
              { name: "sort", in: "query", schema: { type: "string" } },
              { name: "status", in: "query", schema: { type: "string" } },
            ],
          },
        },
      },
    });
    const rows = rowPathChoices(withSort, withSort.choices[0].node);
    const taken = endpointDraftOf(
      withSort,
      withSort.choices[0],
      rows[0],
      "users",
      "springPageable",
    )!;
    expect(taken.queryParams.map((p) => p.key)).toEqual(["status"]);
    // (받지 않으면 이전 그대로.)
    expect(
      endpointDraftOf(
        withSort,
        withSort.choices[0],
        rows[0],
        "users",
      )!.queryParams.map((p) => p.key),
    ).toEqual(["page", "size", "sort", "status"]);
  });

  it("ADR-342 — 응답 스키마가 보여 준 경로가 프리셋 표의 고정 경로보다 앞선다 (`PagedModel` 의 `page.totalElements` · `last` 없는 `Slice`)", () => {
    const response = (properties: Record<string, unknown>) =>
      read({
        ...SPRING_OPENAPI_30,
        components: {
          schemas: {
            ...SPRING_OPENAPI_30.components.schemas,
            PageUserDto: { type: "object", properties },
          },
        },
      });
    const draftOf = (doc: SchemaDocument) =>
      endpointDraftOf(
        doc,
        doc.choices[0],
        rowPathChoices(doc, doc.choices[0].node)[0],
        "users",
        "springPageable",
      )!;
    const content = {
      type: "array",
      items: { $ref: "#/components/schemas/UserDto" },
    };
    expect(draftOf(response({ items: content })).dataPath).toBe("items");
    const multiple = response({ content, items: content });
    const choice = multiple.choices[0];
    const selected = rowPathChoices(multiple, choice.node).find(
      (row) => row.path === "items",
    )!;
    expect(
      endpointDraftOf(multiple, choice, selected, "users", "springPageable")
        ?.dataPath,
    ).toBe("items");
    const paged = draftOf(
      response({ content, page: { type: "object", properties: {} } }),
    );
    expect(paged.dataPath).toBe("content");
    expect(paged.totalPath).toBe("page.totalElements");
    expect(paged.lastPath).toBeUndefined();
    const slice = draftOf(
      response({
        content,
        last: { type: "boolean" },
        number: { type: "integer" },
      }),
    );
    expect(slice.totalPath).toBeUndefined();
    expect(slice.lastPath).toBe("last");
  });

  it("ADR-342 — 해당 없는 표본 (요청 없는 스키마 · 쪽 파라미터 없음) 은 제안이 없다", () => {
    expect(endpointPresetSuggestionOf(doc, doc.choices[2])).toBeUndefined();
  });
});

describe("ADR-313 G4 — OpenAPI 3.1 (springdoc 2.x)", () => {
  const doc = read(SPRING_OPENAPI_31);
  it("type [T, null] · format date / uri · 배열 · additionalProperties", () => {
    const user = doc.choices.find((c) => c.label === "UserDto")!;
    const result = schemaColumns(doc, user.node);
    expect(summary(result)).toEqual([
      ["USER_ID", "number", null, true, true, ["bigInt"]],
      ["USER_NM", "string", null, true, false, []],
      ["USE_YN", "string", null, false, false, ["flag", undefined]],
      ["ZIP_CD", "string", null, false, false, []],
      ["DEPT_ID", "number", null, false, false, []],
      ["createdAt", "date", null, false, false, []],
      ["birthDate", "date", null, false, false, []],
      ["homepage", "string", "url", false, false, []],
      ["tags", "array", null, false, false, []],
      ["meta", "object", null, false, false, []],
    ]);
    expect(result.report).toEqual([
      { kind: "construct", path: "meta", name: "additionalProperties" },
    ]);
  });
});

describe("ADR-313 G4 — JSON Schema · 경계", () => {
  it("루트 · $defs · 외부 $ref · 순환 · 중첩 객체", () => {
    const doc = read({
      $schema: "https://json-schema.org/draft/2020-12/schema",
      title: "Order",
      type: "object",
      required: ["id", "customer"],
      properties: {
        id: { type: "integer" },
        customer: { $ref: "#/$defs/Customer" },
        remote: { $ref: "https://example.com/schemas/x.json" },
        parent: { $ref: "#" },
        "10": { type: "string" },
      },
      $defs: {
        Customer: {
          type: "object",
          properties: { name: { type: "string", title: "이름" } },
        },
      },
    });
    expect(doc.choices.map((c) => c.id)).toEqual(["#", "#/$defs/Customer"]);
    const result = schemaColumns(doc, doc.choices[0].node);
    expect(result.columns.map((c) => [c.key, c.type])).toEqual([
      ["10", "string"],
      ["id", "number"],
      ["customer", "object"],
      ["parent", "object"],
    ]);
    expect(result.extras.customer.children).toEqual([
      { key: "name", type: "string", required: false, label: "이름" },
    ]);
    expect(result.numericNames).toEqual(["10"]);
    expect(result.report).toContainEqual({
      kind: "construct",
      path: "remote",
      name: "$ref https://example.com/schemas/x.json",
    });
    expect(result.report.some((r) => r.name.startsWith("cycle"))).toBe(true);
  });

  it("JSON 이 아니거나 스키마가 아니면 거절 (YAML 은 받지 않는다 — 사용자 결정 3)", () => {
    expect(readSchemaDocument("openapi: 3.0.1\ninfo: {}")).toEqual({
      error: "not-json",
    });
    expect(readSchemaDocument("[1,2]")).toEqual({ error: "not-schema" });
  });

  it("HC1 — 가져오기 모듈은 네트워크를 쓰지 않는다 (정적)", () => {
    const source = readFileSync(resolve(__dirname, "schemaImport.ts"), "utf8");
    expect(source).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket|import\(/);
  });
});
