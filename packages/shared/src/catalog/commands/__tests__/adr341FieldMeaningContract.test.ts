/**
 * ADR-341 Phase 1 (G1 · contract 103) — 필드 의미 정의의 저장 계약.
 *
 * - entry 검증이 표의 `titleField` 와 필드의 `options` · `numberFormat` · `unit` · `aggregate` ·
 *   `role` · `visibility` · `filterable` · `titleField` 를 받는다.
 * - 거절 표 (breakdown §4.1): 중복 값 · 상한 초과 · 타입이 다른 값 · 숫자 필드의 코드형 · 형식과
 *   단위의 이중 선언 · 없는 제목 필드 · 객체 필드의 `children` 에 없는 `titleField` · 라벨이 다른
 *   선택지의 값과 같음 · 활성 선택지끼리 라벨이 겹침 (사용자 결정 1 · 4 · 5 · 13).
 */
import { describe, expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../document/codeCatalogLibrary";
import { createG1Fixture } from "../../document/fixture";
import { CatalogGraph } from "../../document/graph";
import {
  LIBRARY_CONTRACT_VERSION,
  type CatalogDataField,
  type CatalogDocument,
  type CollectionEntry,
} from "../../document/types";
import { FIELD_OPTION_LIMIT } from "../../document/fieldMeaningValues";
import { setDataEntries } from "../data";
import { code, graphOf, run, snapshot, text, undo } from "./fixture";
import { exportCatalogJson, importCatalogJson } from "../../runtime/exchange";
import { library } from "./fixture";

const status: CatalogDataField = {
  id: "f-status",
  key: "status",
  type: "string",
  options: [
    { value: "A", label: "사용 가능", tone: "positive" },
    { value: "F", label: "사용 불가", tone: "negative", color: "red" },
    { value: "H", label: "폐기", inactive: true },
  ],
};
const parts = (
  patch: Partial<CollectionEntry> = {},
  schema: readonly CatalogDataField[] = [],
): CollectionEntry => ({
  kind: "collection",
  id: "data:collection:parts",
  name: "parts",
  schema: [
    { id: "f-id", key: "id", type: "string" },
    { id: "f-name", key: "name", type: "string" },
    status,
    {
      id: "f-serial",
      key: "serial",
      type: "string",
      role: "identifier",
      visibility: "list",
      filterable: true,
    },
    {
      id: "f-qty",
      key: "qty",
      type: "number",
      numberFormat: { maximumFractionDigits: 1 },
      unit: { fieldId: "f-uom" },
      aggregate: "sum",
    },
    { id: "f-uom", key: "uom", type: "string" },
    {
      id: "f-weight",
      key: "weight",
      type: "number",
      unit: { text: "kg" },
      aggregate: "none",
    },
    {
      id: "f-made",
      key: "made",
      type: "string",
      role: "audit",
      visibility: "detail",
    },
    {
      id: "f-site",
      key: "site",
      type: "object",
      titleField: "f-site-name",
      children: [
        { id: "f-site-code", key: "code", type: "string" },
        { id: "f-site-name", key: "name", type: "string" },
      ],
    },
    ...schema,
  ],
  mockData: [{ id: "p1", name: "부품 A", status: "A", qty: 2, uom: "EA" }],
  useMockData: true,
  titleField: "f-name",
  ...patch,
});
const withField = (field: Partial<CatalogDataField>) =>
  parts({}, [{ id: "f-x", key: "x", type: "string", ...field }]);

const put = (entry: CollectionEntry) => {
  const graph = graphOf([text("a", "A")], ["a"]);
  return code(() => run(graph, setDataEntries({ puts: [entry] })));
};

describe("ADR-341 Phase 1 — 필드 의미 정의 저장 계약 (contract 103)", () => {
  it("contract 103 — 102 문서는 거부된다", async () => {
    expect(LIBRARY_CONTRACT_VERSION).toBeGreaterThanOrEqual(103);
    const library = await buildCodeCatalogLibrary();
    const { document } = createG1Fixture();
    let failure: unknown;
    try {
      new CatalogGraph(
        {
          ...document,
          libraryContractVersion: 102,
        } as unknown as CatalogDocument,
        library,
      );
    } catch (error) {
      failure = error;
    }
    expect((failure as { code?: string })?.code).toBe(
      "UNSUPPORTED_LIBRARY_CONTRACT",
    );
  });

  it("왕복 — 설정 · undo · redo · 내보내기 · 가져오기에서 새 속성이 그대로", () => {
    const graph = graphOf([text("a", "A")], ["a"]);
    const before = snapshot(graph);
    const { result } = run(graph, setDataEntries({ puts: [parts()] }));
    const after = snapshot(graph);
    const entry = graph.getEntry("data:collection:parts") as CollectionEntry;
    expect(entry.titleField).toBe("f-name");
    expect(entry.schema.find((field) => field.id === "f-status")).toEqual(
      status,
    );
    expect(entry.schema.find((field) => field.id === "f-qty")).toMatchObject({
      numberFormat: { maximumFractionDigits: 1 },
      unit: { fieldId: "f-uom" },
      aggregate: "sum",
    });
    const redo = undo(graph, result.inverse);
    expect(snapshot(graph)).toBe(before);
    undo(graph, redo.inverse);
    expect(snapshot(graph)).toBe(after);
    const imported = importCatalogJson(exportCatalogJson(graph), library());
    expect(imported.entries["data:collection:parts"]).toEqual(entry);
  });

  it("새 속성 전부를 받는다", () => {
    expect(put(parts())).toBe("ACCEPTED");
    // 숫자 선택지 · 여러 값 (array) 선택지 · 계산 필드의 형식
    expect(
      put(
        withField({
          type: "number",
          options: [{ value: 1 }, { value: 2, label: "둘" }],
        }),
      ),
    ).toBe("ACCEPTED");
    expect(
      put(
        withField({
          type: "array",
          options: [{ value: "x" }, { value: "y" }],
        }),
      ),
    ).toBe("ACCEPTED");
    expect(
      put(
        withField({
          type: "number",
          formula: "1",
          numberFormat: { style: "percent" },
          aggregate: "mean",
        }),
      ),
    ).toBe("ACCEPTED");
  });

  it("표의 제목 필드 — 없는 id · 배열 · 객체 · 참조 · Page 필드는 거절", () => {
    expect(put(parts({ titleField: "f-missing" }))).toBe(
      "COLLECTION_TITLE_FIELD_INVALID",
    );
    expect(put(parts({ titleField: "f-site" }))).toBe(
      "COLLECTION_TITLE_FIELD_INVALID",
    );
    expect(put(parts({ titleField: "name" }))).toBe(
      "COLLECTION_TITLE_FIELD_INVALID",
    ); // (key 이름이 아니라 id)
    expect(
      put(
        parts({ titleField: "f-x" }, [{ id: "f-x", key: "x", type: "array" }]),
      ),
    ).toBe("COLLECTION_TITLE_FIELD_INVALID");
    expect(
      put(
        parts({ titleField: "f-x" }, [
          {
            id: "f-x",
            key: "x",
            type: "reference",
            reference: {
              collectionId: "data:collection:parts",
              keyField: "id",
            },
          },
        ]),
      ),
    ).toBe("COLLECTION_TITLE_FIELD_INVALID");
  });

  it("선택지 — 빈 목록 · 상한 초과 · 중복 값 · 타입이 다른 값 · 닫힌 집합 밖 · 받지 않는 타입", () => {
    expect(put(withField({ options: [] }))).toBe("FIELD_OPTIONS_INVALID");
    const many = Array.from({ length: FIELD_OPTION_LIMIT + 1 }, (_, i) => ({
      value: `v${i}`,
    }));
    expect(FIELD_OPTION_LIMIT).toBe(100); // 사용자 결정 4
    expect(put(withField({ options: many }))).toBe("FIELD_OPTIONS_LIMIT");
    expect(put(withField({ options: many.slice(0, FIELD_OPTION_LIMIT) }))).toBe(
      "ACCEPTED",
    );
    expect(put(withField({ options: [{ value: "A" }, { value: "A" }] }))).toBe(
      "FIELD_OPTIONS_INVALID",
    );
    expect(put(withField({ options: [{ value: 1 }] }))).toBe(
      "FIELD_OPTIONS_TYPE_MISMATCH",
    );
    expect(put(withField({ type: "number", options: [{ value: "1" }] }))).toBe(
      "FIELD_OPTIONS_TYPE_MISMATCH",
    );
    expect(
      put(
        withField({
          options: [{ value: "A", tone: "accent" as never }],
        }),
      ),
    ).toBe("FIELD_OPTIONS_INVALID"); // (accent 는 상태의 뜻이 아니다)
    expect(
      put(withField({ options: [{ value: "A", color: "#ff0000" as never }] })),
    ).toBe("FIELD_OPTIONS_INVALID"); // 사용자 결정 5 — S2 이름 색 19 만
    expect(
      put(withField({ options: [{ value: "A", extra: 1 } as never] })),
    ).toBe("FIELD_OPTIONS_INVALID");
    for (const type of ["boolean", "date", "object"])
      expect(put(withField({ type, options: [{ value: "A" }] }))).toBe(
        "FIELD_OPTIONS_TYPE_MISMATCH",
      );
  });

  it("선택지 — 라벨이 다른 선택지의 값과 같거나 활성 라벨이 겹치면 거절 (사용자 결정 13)", () => {
    // 값 A 라벨 「B」 + 값 B 라벨 「완료」 — 붙인 「B」 가 둘로 읽힌다
    expect(
      put(
        withField({
          options: [
            { value: "A", label: "B" },
            { value: "B", label: "완료" },
          ],
        }),
      ),
    ).toBe("FIELD_OPTION_LABEL_AMBIGUOUS");
    // 숫자 값 1 과 라벨 「1」 도 겹침 (글자로 비교)
    expect(
      put(
        withField({
          type: "number",
          options: [{ value: 1 }, { value: 2, label: "1" }],
        }),
      ),
    ).toBe("FIELD_OPTION_LABEL_AMBIGUOUS");
    // 활성 선택지 둘의 라벨이 같음
    expect(
      put(
        withField({
          options: [
            { value: "A", label: "사용" },
            { value: "B", label: "사용" },
          ],
        }),
      ),
    ).toBe("FIELD_OPTION_LABEL_AMBIGUOUS");
    // 비활성과의 라벨 겹침은 허용 (옛 코드를 비활성으로 두고 같은 이름의 새 코드)
    expect(
      put(
        withField({
          options: [
            { value: "OLD", label: "사용", inactive: true },
            { value: "NEW", label: "사용" },
          ],
        }),
      ),
    ).toBe("ACCEPTED");
  });

  it("숫자 형식 · 단위 — 숫자가 아닌 필드 · 이중 선언 · 없는 · 자기 자신 · 글자가 아닌 단위 필드", () => {
    expect(put(withField({ numberFormat: { style: "percent" } }))).toBe(
      "FIELD_NUMBER_FORMAT_INVALID",
    );
    expect(
      put(withField({ type: "number", numberFormat: { bogus: 1 } as never })),
    ).toBe("FIELD_NUMBER_FORMAT_INVALID");
    expect(put(withField({ unit: { text: "kg" } }))).toBe("FIELD_UNIT_INVALID");
    expect(
      put(
        withField({
          type: "number",
          numberFormat: { style: "unit", unit: "kilogram" },
          unit: { text: "kg" },
        }),
      ),
    ).toBe("FIELD_UNIT_INVALID");
    expect(
      put(withField({ type: "number", unit: { fieldId: "f-missing" } })),
    ).toBe("FIELD_UNIT_INVALID");
    expect(put(withField({ type: "number", unit: { fieldId: "f-x" } }))).toBe(
      "FIELD_UNIT_INVALID",
    );
    expect(put(withField({ type: "number", unit: { fieldId: "f-qty" } }))).toBe(
      "FIELD_UNIT_INVALID",
    ); // (단위 필드는 글자)
    expect(put(withField({ type: "number", unit: { text: "" } }))).toBe(
      "FIELD_UNIT_INVALID",
    );
  });

  it("기본 집계 — 11 종 · none 밖 · 숫자가 아닌 필드의 수 집계", () => {
    expect(put(withField({ aggregate: "applied" as never }))).toBe(
      "FIELD_AGGREGATE_INVALID",
    );
    expect(put(withField({ aggregate: "sum" }))).toBe(
      "FIELD_AGGREGATE_INVALID",
    );
    expect(put(withField({ aggregate: "mean" }))).toBe(
      "FIELD_AGGREGATE_INVALID",
    );
    // 개수 · 최소 · 최대는 글자 필드도 받는다
    expect(put(withField({ aggregate: "count" }))).toBe("ACCEPTED");
    expect(
      put(withField({ aggregate: "max", options: [{ value: "A" }] })),
    ).toBe("ACCEPTED");
  });

  it("역할 · 표시 범위 — 숫자 필드의 코드형 · 코드형 + 선택지 · 필수 감사 열 · 닫힌 집합 밖", () => {
    expect(put(withField({ type: "number", role: "identifier" }))).toBe(
      "FIELD_ROLE_INVALID",
    );
    expect(
      put(withField({ role: "identifier", options: [{ value: "A" }] })),
    ).toBe("FIELD_ROLE_INVALID");
    expect(put(withField({ role: "audit", required: true }))).toBe(
      "FIELD_ROLE_INVALID",
    );
    expect(put(withField({ role: "owner" as never }))).toBe(
      "FIELD_ROLE_INVALID",
    );
    expect(put(withField({ visibility: "secret" as never }))).toBe(
      "FIELD_VISIBILITY_INVALID",
    );
    expect(put(withField({ filterable: "yes" as never }))).toBe(
      "FIELD_VISIBILITY_INVALID",
    );
    // key 필드의 숨김은 허용
    expect(
      put(
        parts({ keyField: "f-x" }, [
          { id: "f-x", key: "x", type: "string", visibility: "hidden" },
        ]),
      ),
    ).toBe("ACCEPTED");
  });

  it("객체 · 배열 필드의 제목 필드 — 객체가 아닌 필드 · children 없음 · children 에 없는 id · 글자 · 숫자가 아닌 하위 필드", () => {
    expect(put(withField({ titleField: "f-x" }))).toBe(
      "FIELD_TITLE_FIELD_INVALID",
    );
    expect(put(withField({ type: "object", titleField: "f-a" }))).toBe(
      "FIELD_TITLE_FIELD_INVALID",
    );
    expect(
      put(
        withField({
          type: "object",
          titleField: "f-missing",
          children: [{ id: "f-a", key: "a", type: "string" }],
        }),
      ),
    ).toBe("FIELD_TITLE_FIELD_INVALID");
    expect(
      put(
        withField({
          type: "array",
          titleField: "f-a",
          children: [{ id: "f-a", key: "a", type: "boolean" }],
        }),
      ),
    ).toBe("FIELD_TITLE_FIELD_INVALID");
    expect(
      put(
        withField({
          type: "array",
          titleField: "f-a",
          children: [{ id: "f-a", key: "a", type: "number" }],
        }),
      ),
    ).toBe("ACCEPTED");
  });
});
