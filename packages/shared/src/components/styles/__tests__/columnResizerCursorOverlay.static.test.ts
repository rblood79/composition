import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * 2026-12-05 user 「task resize 드래그 시작시 커서가 변하지만 … 움직일때 범위를 벗어나면 커서가 기본으로
 * 돌아왔다가 좌우 리사이즈커서로 변한다」: RAC's `ColumnResizer` covers the screen with a cursor
 * overlay while a mouse drag resizes (`div[data-testid="cursor-overlay"]` in `body`, fixed, its
 * cursor the resizer's) — with no z-index, so the sticky header's cells (z-index 1 ~ 2) stood over it
 * and the pointer over the header row showed their cursor (auto). The sheet puts the overlay on top
 * (a top-level rule — the overlay is in `body`, outside every Table).
 */
const sheet = readFileSync(resolve(__dirname, "../Table.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

describe("Table — the column resize cursor overlay", () => {
  it("stands over the Table while a mouse drag resizes (a top-level rule)", () => {
    const rule =
      /(^|[{}])\s*body\s*>\s*\[data-testid="cursor-overlay"\]\s*\{([^}]*)\}/.exec(
        sheet,
      );
    expect(rule, "a top-level rule for RAC's cursor overlay").toBeTruthy();
    expect(rule![2]).toMatch(/z-index:\s*2147483647/);
  });
});
