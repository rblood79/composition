import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 2026-12-23 — 좁은 패널에서 라벨을 숨기는 것은 아이콘이 있는 탭뿐이다 (숨긴 라벨의 자리는 아이콘과
// 그 title 이 맡는다). `.datatable-panel .panel-tab-label` 로 쓰면 본문 안의 탭 (API 편집기 — 글자뿐)
// 까지 숨어 그 줄이 빈 칸이 된다 (폭 228 실측: 다섯 탭의 라벨 폭 1px).
describe("the Data panel's narrow tab row", () => {
  it("hides a label only on a tab that has an icon", () => {
    const css = readFileSync(resolve(__dirname, "DataTablePanel.css"), "utf8");
    const start = css.indexOf("@container datatable-panel (max-width: 359px)");
    expect(start).toBeGreaterThan(-1);
    let depth = 0;
    let end = css.indexOf("{", start);
    do {
      if (css[end] === "{") depth += 1;
      if (css[end] === "}") depth -= 1;
      end += 1;
    } while (depth > 0);
    const selectors = [
      ...css
        .slice(css.indexOf("{", start) + 1, end - 1)
        .matchAll(/([^{}]+)\{[^{}]*\}/g),
    ]
      .map((rule) => rule[1]!.trim())
      .filter((selector) => selector.includes(".panel-tab"));
    expect(selectors.length).toBeGreaterThanOrEqual(2);
    for (const selector of selectors)
      expect(selector).toContain(".panel-tab:has(.panel-tab-icon)");
  });
});
