import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/**
 * ADR-256 Phase 6f — picker 항목의 선택 표시. 기본은 picker Popover 안 `[data-selected]::before`
 * 글리프이고, 작성자의 선택 표시 노드 (`showWhen: isSelected`) 가 있는 항목 (`data-selection-mark` —
 * `domBinding.tsx` `hasSelectionMark`) 은 글리프가 비킨다. 표시 노드의 자리는 그 노드의 Layout 이다 —
 * 시트는 항목 안 Icon 의 자리를 정하지 않는다 (2026-12-29: slot 없는 Icon 을 gutter 에 놓던 옛 블록이
 * 작성자가 넣은 Icon 을 체크 위에 겹쳤다). cascade 는 jsdom 으로 못 재므로 규칙만 고정하고 실제 자리는
 * `itemPartsParity.browser.test.ts` 가 잰다.
 */
const read = (rel: string) =>
  readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

// ADR-305 Phase 5 — 사용자 picker (Popover 가 `data-catalog-id` 를 가진다) 의 항목은 ListBox rule 의 생성 시트
// `&:is(.react-aria-Popover *)` 블록이 그린다. 수동 ListBox.css 의 같은 블록은 Builder 위젯 몫
// (`:not([data-catalog-id])`) 이었고 Builder 문서가 사용자 시트를 싣지 않게 되며 빠졌다.
const generated = read("../styles/generated/ListBox.css").replace(/\s+/g, " ");

describe("picker 항목 선택 표시 — 작성자 노드가 글리프를 대신한다", () => {
  it("picker Popover 안에서만: 표시 노드가 있는 항목은 글리프가 비키고, 넣은 아이콘은 자기 자리에 있다", () => {
    const P =
      ".react-aria-ListBox:is(.react-aria-Popover *) .react-aria-ListBoxItem";
    // 글리프는 표시 노드가 없는 선택 항목에만
    expect(generated).toContain(
      `${P}[data-selected]:not([data-selection-mark])::before {`,
    );
    // slot 없는 Icon (작성자가 넣은 것) 을 따로 놓는 규칙은 없다
    expect(generated).not.toContain(".react-aria-Icon:not([slot])");
  });
});
