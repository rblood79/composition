import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const runtime = resolve(__dirname, "..");
const files = readdirSync(runtime).filter((file) =>
  file.endsWith(".components.tsx"),
);
const read = (file: string) => readFileSync(join(runtime, file), "utf8");

describe("ADR-332 문서 부품과 실행 제어", () => {
  it("열린 부품의 제어가 외형을 덮어쓰거나 RAC 필드를 새로 조립하지 않는다", () => {
    for (const file of files.filter(
      (file) =>
        file.endsWith("Origin.components.tsx") ||
        file === "editableCell.components.tsx",
    )) {
      const code = read(file);
      expect(code, file).not.toMatch(
        /(?:["']data-(?:variant|size|fill-style)["']|\b(?:className|style))\s*[:=]/,
      );
      for (const match of code.matchAll(
        /import\s*\{([^}]+)\}\s*from\s*"react-aria-components(?:\/[^"]+)?"/g,
      )) {
        for (const symbol of match[1]!
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean)) {
          expect(symbol, file).toMatch(
            /^(?:type\s|use[A-Z]|\w+Context$|DEFAULT_SLOT$|ListBoxLoadMoreItem$|Virtualizer$|ListLayout$)/,
          );
        }
      }
    }
  });
  it("RAC overlay의 직접 구현은 노드 renderer · Cascader 하위 단계 · 셀 계산 근거에 둔다", () => {
    for (const file of files) {
      const code = read(file);
      if (
        /import\s*\{[^}]*\b(?:Modal|Popover|Dialog)\b[^}]*\}\s*from\s*"react-aria-components(?:\/[^"]+)?"/.test(
          code,
        )
      )
        expect(
          [
            "delegatedDom.components.tsx",
            "cascaderMenu.components.tsx",
            "cascader.components.tsx",
            // (2026-12-16 data ontology: a derived cell's 「계산 근거」 popover — its content is the
            //  runtime value's provenance, not a document part a user could author.)
            "cellProvenance.components.tsx",
          ],
          file,
        ).toContain(file);
    }
  });
  it("이전 부품 조립과 전용 CSS가 제거됐다", () => {
    expect(existsSync(join(runtime, "dialogParts.components.tsx"))).toBe(false);
    expect(read("../../components/styles/Table.css")).not.toMatch(
      /data-gantt-task-dialog|catalog-dialog-actions|gantt-color-label/,
    );
  });
});
