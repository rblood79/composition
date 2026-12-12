import { describe, expect, it } from "vitest";
import { readFile, readdir } from "node:fs/promises";
import { resolve, relative } from "node:path";

/**
 * 컨트롤 · 위젯 규칙의 조상은 `:is(.section, [data-field-surface])` — `.section` 단독 금지.
 *
 * 팝오버는 패널 밖으로 portal 되어 `.section` 조상이 없다. 규칙이 `.section` 만 조상으로 두면 팝오버에서
 * 빠지고, 호출부가 `section` 클래스를 흉내 내거나 규칙을 복사해 왔다 (2026-12-12 정리).
 * 패널 구조 (`.section-header` 등 접두 클래스) 는 대상이 아니다.
 */
const PROPERTY_DIR = resolve(__dirname);
const STANDALONE_SECTION_ANCESTOR = /^\s*\.section(?![\w-])/;

describe("컨트롤 규칙 조상 스코프", () => {
  it("components/property/*.css 에서 `.section` 단독 조상 선택자 0건", async () => {
    const names = (await readdir(PROPERTY_DIR)).filter((n) =>
      n.endsWith(".css"),
    );
    const offenders: string[] = [];
    for (const name of names) {
      const file = resolve(PROPERTY_DIR, name);
      const source = await readFile(file, "utf8");
      let inComment = false;
      source.split("\n").forEach((line, index) => {
        if (inComment) {
          if (line.includes("*/")) inComment = false;
          return;
        }
        if (line.trimStart().startsWith("/*") && !line.includes("*/")) {
          inComment = true;
          return;
        }
        if (STANDALONE_SECTION_ANCESTOR.test(line))
          offenders.push(`${relative(PROPERTY_DIR, file)}:${index + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
