import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-341 HC1 — 폐쇄망 · AI 꺼짐에서도 필드 의미 정의의 모든 기능이 동작한다. 정의를 읽고 쓰고 보이는 쪽 (읽는
 * 모듈 · 검증 · 패널 편집기 · 가져오기 · 표 편집 칸 · Chart 규칙) 은 AI 서비스를 import 하지 않는다 — AI 는
 * 정의를 읽고 제안할 뿐이다 (방향은 AI → 정의).
 */
const ROOT = join(__dirname, "../../../../..");
const FILES = [
  "packages/shared/src/collections/fieldMeaning.ts",
  "packages/shared/src/collections/optionToneWords.ts",
  "packages/shared/src/catalog/document/fieldMeaningValues.ts",
  "packages/shared/src/catalog/runtime/aggregateCell.ts",
  "packages/rendering/src/chart/fieldRules.ts",
  "apps/builder/src/builder/panels/datatable/grid/FieldMeaningSections.tsx",
  "apps/builder/src/builder/panels/datatable/grid/ColumnEditorPopover.tsx",
  "apps/builder/src/builder/panels/datatable/schemaImport/schemaImport.ts",
  "apps/builder/src/builder/catalogRuntime/tableEditableCell.ts",
  "apps/builder/src/builder/catalogRuntime/tableCellDisplay.ts",
];

describe("ADR-341 HC1 — no AI dependency", () => {
  it.each(FILES)("%s does not import the AI service", (file) => {
    const code = readFileSync(join(ROOT, file), "utf8");
    expect(code).not.toMatch(
      /from\s+["'][^"']*(services\/ai|@composition\/ai)/,
    );
  });
});
