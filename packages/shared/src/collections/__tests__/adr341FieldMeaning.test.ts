/**
 * ADR-341 Phase 1 — 읽기 모듈 `fieldMeaning.ts` (breakdown §4.3) 와 등급 제안 단어표.
 *
 * - 선택지 색인 · 순서 · 최소 · 최대 (`compareOptionOrder` — 첫 항목 = 최소, 선택지에 없는 값은
 *   정렬에서 끝 · 집계에서 빼고 셈)
 * - 붙여넣기 해석 `fieldOptionOfText` (G4 반례 — 검증 전 목록에 직접 넣는다)
 * - 등급 · 색 → variant 대응 (§4.2) 이 설치된 S2 의 `variant` 타입 안
 * - 형식 · 집계 · 객체 제목 · 맞춤 · 편집 입력 · 표시 범위의 기본값
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FIELD_OPTION_COLORS,
  FIELD_OPTION_TONES,
} from "../../catalog/document/fieldMeaningValues";
import type { CatalogDataField } from "../../catalog/document/types";
import {
  compareOptionOrder,
  fieldAggregateOf,
  fieldDisplayOf,
  fieldToneOf,
  fieldAlignOf,
  fieldEditorOf,
  fieldNumberFormatOf,
  fieldOptionOf,
  fieldOptionOfText,
  fieldOptionRankOf,
  fieldOptionsCompared,
  fieldOptionsForInput,
  fieldOptionsOf,
  fieldVariantOf,
  fieldVisibilityOf,
  objectTitleFieldOf,
} from "../fieldMeaning";
import { suggestOptionTone } from "../optionToneWords";

const status: CatalogDataField = {
  id: "f-status",
  key: "status",
  type: "string",
  options: [
    { value: "A", label: "사용 가능", tone: "positive" },
    { value: "B", label: "조건부", tone: "notice" },
    { value: "F", label: "사용 불가", tone: "negative", color: "red" },
    { value: "H", label: "폐기", inactive: true },
  ],
};

describe("ADR-341 — fieldMeaning 읽기 함수", () => {
  it("선택지 색인은 목록당 한 번 · 값 → 선택지", () => {
    expect(fieldOptionsOf(status)).toBe(fieldOptionsOf(status));
    const plain: CatalogDataField = { key: "x", type: "string" };
    expect(fieldOptionsOf(plain)).toBeUndefined();
    expect(fieldOptionOf(status, "F")?.label).toBe("사용 불가");
    expect(fieldOptionOf(status, "Z")).toBeUndefined();
    expect(fieldOptionOf(status, null)).toBeUndefined();
  });

  it("순서 — 첫 항목이 최소, 선택지에 없는 값은 정렬에서 끝", () => {
    expect(fieldOptionRankOf(status, "A")).toBe(0);
    expect(fieldOptionRankOf(status, "Z")).toBe(4);
    const sorted = ["F", "Z", "A", "B"].sort((a, b) =>
      compareOptionOrder(status, a, b),
    );
    expect(sorted).toEqual(["A", "B", "F", "Z"]);
  });

  it("최소 · 최대는 선택지 순서 — 선택지에 없는 값은 빼고 그 수를 낸다", () => {
    const { kept, outside } = fieldOptionsCompared(status, [
      "F",
      "Z",
      "B",
      null,
      "",
      "Y",
    ]);
    expect(kept).toEqual(["F", "B"]);
    expect(outside).toBe(2);
    const max = [...kept].sort((a, b) => compareOptionOrder(status, b, a))[0];
    expect(max).toBe("F"); // 「가장 급한 등급」 = max (ADR-343)
  });

  it("붙여넣기 해석 — 값 → 라벨, 둘이 다른 선택지면 ambiguous (사용자 결정 13)", () => {
    const unchecked: CatalogDataField = {
      key: "x",
      type: "string",
      options: [
        { value: "A", label: "B" },
        { value: "B", label: "완료" },
      ],
    };
    expect(fieldOptionOfText(unchecked, "B")).toEqual({
      ambiguous: [
        { value: "B", label: "완료" },
        { value: "A", label: "B" },
      ],
    });
    expect(fieldOptionOfText(unchecked, "완료")).toEqual({
      option: { value: "B", label: "완료" },
    });
    expect(fieldOptionOfText(unchecked, "A")).toEqual({
      option: { value: "A", label: "B" },
    });
    expect(fieldOptionOfText(unchecked, "없음")).toEqual({ missing: true });
    // 숫자 선택지 — 글자 「2」 는 값 2
    expect(
      fieldOptionOfText(
        { key: "n", type: "number", options: [{ value: 1 }, { value: 2 }] },
        "2",
      ),
    ).toEqual({ option: { value: 2 } });
    // 라벨이 같은 활성 · 비활성 — 활성 쪽
    expect(
      fieldOptionOfText(
        {
          key: "y",
          type: "string",
          options: [
            { value: "OLD", label: "사용", inactive: true },
            { value: "NEW", label: "사용" },
          ],
        },
        "사용",
      ),
    ).toEqual({ option: { value: "NEW", label: "사용" } });
  });

  it("새 입력의 목록 — 비활성은 빠지고 지금 값이면 남는다", () => {
    expect(fieldOptionsForInput(status).map((o) => o.value)).toEqual([
      "A",
      "B",
      "F",
    ]);
    expect(fieldOptionsForInput(status, "H").map((o) => o.value)).toEqual([
      "A",
      "B",
      "F",
      "H",
    ]);
  });

  it("등급 · 색 → variant (§4.2) — 모든 값이 설치된 S2 Badge · StatusLight 의 variant 안", () => {
    const s2 = (name: string) => {
      const file = readFileSync(
        resolve(
          __dirname,
          `../../../../../apps/builder/node_modules/@react-spectrum/s2/dist/types/src/${name}.d.ts`,
        ),
        "utf8",
      );
      const line = file.match(/variant\?:([^;]+);/)![1]!;
      return new Set([...line.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]));
    };
    const badge = s2("Badge");
    const light = s2("StatusLight");
    for (const tone of FIELD_OPTION_TONES) {
      expect(badge.has(fieldVariantOf("Badge", tone, undefined)!)).toBe(true);
      expect(light.has(fieldVariantOf("StatusLight", tone, undefined)!)).toBe(
        true,
      );
    }
    for (const color of FIELD_OPTION_COLORS) {
      expect(badge.has(fieldVariantOf("Badge", undefined, color)!)).toBe(true);
      expect(light.has(fieldVariantOf("StatusLight", undefined, color)!)).toBe(
        true,
      );
    }
    // 이름 색 19 = Badge 의 의미 6 을 뺀 전부 (사용자 결정 5)
    expect(new Set(FIELD_OPTION_COLORS)).toEqual(
      new Set(
        [...badge].filter(
          (name) => !["accent", ...FIELD_OPTION_TONES].includes(name!),
        ),
      ),
    );
    expect(fieldVariantOf("StatusLight", "positive", "red")).toBe("negative"); // (색이 이긴다)
    expect(fieldVariantOf("Badge", undefined, undefined)).toBeUndefined();
  });

  it("형식 · 집계 · 객체 제목 · 맞춤 · 편집 입력 · 표시 범위", () => {
    expect(
      fieldNumberFormatOf({
        key: "q",
        type: "number",
        numberFormat: { style: "percent" },
        unit: { text: "kg" },
      }),
    ).toEqual({ numberFormat: { style: "percent" }, unit: { text: "kg" } });
    expect(fieldNumberFormatOf({ key: "s", type: "string" })).toEqual({});
    expect(
      fieldAggregateOf({ key: "q", type: "number", aggregate: "none" }),
    ).toBe("none");
    const site: CatalogDataField = {
      key: "site",
      type: "object",
      titleField: "f-n",
      children: [
        { id: "f-c", key: "code", type: "string" },
        { id: "f-n", key: "name", type: "string" },
      ],
    };
    expect(objectTitleFieldOf(site)?.key).toBe("name");
    expect(
      objectTitleFieldOf({ ...site, titleField: undefined }),
    ).toBeUndefined();
    expect(fieldAlignOf({ key: "q", type: "number" })).toBe("end");
    expect(fieldAlignOf({ key: "s", type: "string", role: "identifier" })).toBe(
      "start",
    );
    expect(fieldAlignOf(status)).toBe("start");
    expect(fieldEditorOf(status)).toBe("select");
    expect(fieldEditorOf({ key: "q", type: "number" })).toBe("number");
    expect(
      fieldEditorOf({ key: "s", type: "string", role: "identifier" }),
    ).toBe("text");
    expect(fieldEditorOf({ key: "m", type: "string", role: "audit" })).toBe(
      undefined,
    );
    expect(fieldEditorOf({ key: "t", type: "number", formula: "1" })).toBe(
      undefined,
    );
    expect(fieldVisibilityOf({ key: "a", type: "string" })).toEqual({
      visibility: "list",
      filterable: true,
    });
    expect(
      fieldVisibilityOf({ key: "a", type: "string", role: "audit" }),
    ).toEqual({ visibility: "detail", filterable: false });
    expect(
      fieldVisibilityOf({ key: "a", type: "string", visibility: "hidden" }),
    ).toEqual({ visibility: "hidden", filterable: false });
    expect(
      fieldVisibilityOf({
        key: "a",
        type: "string",
        visibility: "hidden",
        filterable: true,
      }),
    ).toEqual({ visibility: "hidden", filterable: true });
  });

  it("등급 제안 — 닫힌 단어표 (제안만, 저장하지 않는다)", () => {
    expect(suggestOptionTone({ value: "pending" })).toBe("notice");
    expect(suggestOptionTone({ value: "F", label: "반려" })).toBe("negative");
    expect(suggestOptionTone({ value: "APPROVED" })).toBe("positive");
    expect(suggestOptionTone({ value: "in_progress" })).toBe("informative");
    expect(suggestOptionTone({ value: "reserved" })).toBeUndefined(); // (CBV — 이름으로 정하지 않는다)
  });

  it("fieldDisplayOf — label · grade, a value outside the choices (neutral · missing), format + unit, code-like, list", () => {
    expect(fieldDisplayOf(status, "F")).toEqual({
      kind: "choice",
      text: "사용 불가",
      tone: "negative",
      color: "red",
    });
    expect(fieldDisplayOf(status, "Z")).toEqual({
      kind: "choice",
      text: "Z",
      tone: "neutral",
      missing: true,
    });
    expect(fieldDisplayOf(status, null)).toEqual({ kind: "choice", text: "" });
    const qty: CatalogDataField = {
      id: "f-q",
      key: "qty",
      type: "number",
      numberFormat: { maximumFractionDigits: 1 },
      unit: { fieldId: "f-u" },
    };
    const uom: CatalogDataField = {
      id: "f-u",
      key: "uom",
      type: "string",
      options: [{ value: "EA", label: "개" }],
    };
    expect(
      fieldDisplayOf(qty, 1234.56, {
        row: { qty: 1234.56, uom: "EA" },
        fields: [qty, uom],
      })?.text,
    ).toBe("1,234.6 개");
    expect(
      fieldDisplayOf({ key: "w", type: "number", unit: { text: "kg" } }, 2)
        ?.text,
    ).toBe("2 kg");
    expect(
      fieldDisplayOf(
        { key: "sn", type: "string", role: "identifier" },
        "0012345678901",
      ),
    ).toEqual({ kind: "identifier", text: "0012345678901" });
    expect(
      fieldDisplayOf(
        { key: "tags", type: "array", options: [{ value: "A", label: "가" }] },
        ["A", "B"],
      ),
    ).toEqual({ kind: "choices", text: "가, B", missing: true });
    // (No declaration — undefined: the value as it is, HC6.)
    expect(fieldDisplayOf({ key: "n", type: "number" }, 3)).toBeUndefined();
    expect(fieldToneOf(status, "A")).toEqual({ tone: "positive" });
    expect(fieldToneOf({ key: "c", type: "string" }, "notice")).toEqual({
      tone: "notice",
    });
    expect(
      fieldToneOf({ key: "c", type: "string" }, "#ff0000"),
    ).toBeUndefined();
  });
});
