import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import postcss, { type ChildNode, type Container } from "postcss";
import { describe, expect, it } from "vitest";

/**
 * ADR-297 Phase 3g (G4 ratchet) — 수동 sheet 의 selected · focus 규칙은 rule 트리 (`structure.stateStyles` ·
 * `partStateStyles` — 생성 CSS) 로 옮겼다. Preview 번들 (`styles/index.css`) 이 싣는 수동 sheet 에 남는 상태 규칙은
 * Builder 위젯 전용 (`[data-catalog-id]` 로 catalog 노드를 빼는 규칙) 이거나 아래 목록의 사유가 있는 것뿐이다.
 * 새 수동 상태 규칙이 catalog 노드에 닿으면 이 테스트가 막는다 — 값은 rule 트리에 적는다.
 */
const STYLES = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../../../../../packages/shared/src/components/styles",
);
const STATE = /data-selected|data-focus-visible|data-focused|:focus/;

/** 남는 규칙 — 파일 → 사유 (규칙 수). */
const REMAINING: Readonly<Record<string, { count: number; reason: string }>> = {
  // ADR-305 Phase 5: Builder 전용 sheet (ActionList · Chat · Event 계열) 는 Preview 번들에서 빠졌다.
  "ColorPicker.css": {
    count: 2,
    reason:
      "portal 된 팝오버 안 입력칸 (rule 루트 아래 선택자로 못 잡는다) · Builder 색 버튼 (`.color-swatch-button`)",
  },
  "Table.css": {
    count: 10,
    reason:
      "drag 손잡이 숨김 (`data-focus-visible-within-row` — 상태가 아니라 행 안 focus 의 구조 규칙) · ADR-315 머리글 끌기 손잡이의 focus 표시 (`catalog-column-drag-handle` — rule class 가 아닌 런타임 요소) · ADR-315 Phase 5 펼침 버튼의 focus 표시 (`table-tree-chevron` — 문서 노드가 아닌 RAC `Button slot=\"chevron\"`, `CatalogTableCell` 이 그린다) · ADR-315 Phase 5 증분 5f 행 메뉴 버튼의 보임 · focus 표시 셋 (`table-row-pin-button` — 문서 노드가 아닌 RAC `MenuTrigger` 의 Button, 행 hover · focus · 열린 메뉴 · 고정된 행에서만 그린다 — Canvas 는 쉴 때 모양이라 그리지 않음). resizer 목록의 Builder focus 몫은 ADR-305 Phase 5 에서 빠졌다 · ADR-323 Gantt 색 고르기 견본의 focus 표시 (`gantt-color-swatch` — 문서 노드가 아닌 작업 편집 칸의 RAC `ListBoxItem`, `ganttColorGrid.components.tsx` · `7ded0e8`) · ADR-323 Gantt 행의 키보드 focus 선 셋 (행 직계 자식의 `::after` — 칸이 행 outline 을 덮어 칸 위에 그린다, `9838afb09` · Canvas 는 focus 를 그리지 않는다)",
  },
  "Toast.css": {
    count: 5,
    reason:
      "앱 토스트 region (`catalog-toast*` — rule class 가 아닌 런타임 요소)",
  },
  "ToggleButtonGroup.css": {
    count: 2,
    reason:
      "indicator 의 static 비선택 글자 (`:not([data-selected])` — 트리는 「선택이면 값 없음」 을 적지 못한다)",
  },
};

function importedSheets(): string[] {
  const index = readFileSync(join(STYLES, "index.css"), "utf8");
  return [...index.matchAll(/@import\s+"\.\/([A-Za-z]+\.css)"/g)].map(
    (m) => m[1],
  );
}

function split(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of selector) {
    if (ch === "(" || ch === "[") depth += 1;
    if (ch === ")" || ch === "]") depth -= 1;
    if (ch === "," && depth === 0) {
      out.push(current.trim());
      current = "";
    } else current += ch;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

/** 상태 선택자가 있고 선언을 가진 규칙 중 catalog 노드를 빼지 않는 것 (선택자 목록). */
function catalogReachingStateRules(file: string): string[][] {
  const root = postcss.parse(readFileSync(join(STYLES, file), "utf8"));
  const out: string[][] = [];
  const visit = (node: Container<ChildNode>, parents: readonly string[]) => {
    node.each((child) => {
      if (child.type === "rule") {
        const resolved = parents.flatMap((parent) =>
          split(child.selector).map((s) =>
            s.includes("&")
              ? s.replaceAll("&", parent)
              : parent
                ? `${parent} ${s}`
                : s,
          ),
        );
        const hasDecls = child.nodes.some((n) => n.type === "decl");
        if (
          hasDecls &&
          resolved.some((s) => STATE.test(s)) &&
          !resolved.every((s) => s.includes("[data-catalog-id]"))
        )
          out.push(resolved);
        visit(child, resolved);
      } else if (child.type === "atrule") visit(child, parents);
    });
  };
  visit(root, [""]);
  return out;
}

describe("ADR-297 G4 — manual selected · focus CSS reaches no catalog node", () => {
  it("the Preview bundle's manual sheets keep only the listed state rules", () => {
    const counts: Record<string, number> = {};
    for (const file of importedSheets()) {
      const rules = catalogReachingStateRules(file);
      if (rules.length) counts[file] = rules.length;
    }
    const expected = Object.fromEntries(
      Object.entries(REMAINING)
        .filter(([, v]) => v.count > 0)
        .map(([file, v]) => [file, v.count]),
    );
    expect(counts).toEqual(expected);
  });

  it("every remaining entry names its reason", () => {
    for (const [file, { count, reason }] of Object.entries(REMAINING))
      if (count > 0) expect(reason, file).not.toBe("");
  });
});
