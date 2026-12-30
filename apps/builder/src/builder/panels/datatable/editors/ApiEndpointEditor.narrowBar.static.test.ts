import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 2026-12-23 — 패널 최소 폭 (228) 에서 Method · URL · Send 한 줄은 URL 에 40px 쯤만 남긴다 (`https:` 까지
// 보였다). 편집기 자신의 폭이 좁으면 Method 가 한 줄을 갖고 URL 이 Send 옆 줄을 갖는다 — DOM 순서 그대로.
describe("the API editor's request bar in a narrow editor", () => {
  const css = readFileSync(resolve(__dirname, "ApiEndpointEditor.css"), "utf8");
  const block = (start: number) => {
    let depth = 0;
    let end = css.indexOf("{", start);
    do {
      if (css[end] === "{") depth += 1;
      if (css[end] === "}") depth -= 1;
      end += 1;
    } while (depth > 0);
    return css.slice(css.indexOf("{", start) + 1, end - 1);
  };

  it("the editor is the container the bar follows", () => {
    const editor = block(css.indexOf(".datatable-api-editor {"));
    expect(editor).toMatch(/container-type:\s*inline-size/);
    expect(editor).toMatch(/container-name:\s*datatable-api-editor/);
  });

  it("narrow: the method and the server take a row each, the URL the column beside Send", () => {
    const start = css.indexOf(
      "@container datatable-api-editor (max-width: 359px)",
    );
    expect(start).toBeGreaterThan(-1);
    const narrow = block(start).replace(/\s+/g, " ");
    expect(narrow).toMatch(
      /\.datatable-api-bar \{ display: grid; grid-template-columns: minmax\(0, 1fr\) auto; \}/,
    );
    expect(narrow).toMatch(
      /\.datatable-api-method, \.datatable-api-server \{ grid-column: 1 \/ -1; width: auto; \}/,
    );
    // (The tab row: icon tabs as wide as they are high, so the selected one's label is whole —
    //  「Response」 was cut at 228.)
    expect(narrow).toMatch(
      /\.datatable-api-tabs \.panel-tab \{ padding-inline: var\(--spacing-xs\); \}/,
    );
    // (No reordering: the bar is tabbed through as it is shown.)
    expect(narrow).not.toMatch(/\border:/);
  });
});
