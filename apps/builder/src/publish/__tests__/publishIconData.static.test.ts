import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

// Publish 는 아이콘 전체 (2,020 개 · gzip 98 kB) 를 싣지 않는다. 전체는 두 파일에만 있다 —
// `icons/lucideIconData.generated.ts` (데이터) 와 그것을 설치하는 `icons/lucideIcons.ts`.
// Publish 가 닿는 소스가 이 둘을 정적으로 import 하면 (barrel 의 재수출 포함) 방문자 첫 로드에 전체가
// 다시 실린다 — tree-shaking 은 설치 (부수 효과) 를 지우지 못한다.
const REPO = resolve(import.meta.dirname, "../../../../..");
/** Publish 문서가 import 할 수 있는 소스 (`coreIconNames.mjs` 의 범위와 같다). */
const PUBLISH_REACHABLE = [
  "packages/shared/src",
  "packages/rendering/src",
  "apps/publish/src",
];
const FULL = /icons\/(?:lucideIcons|lucideIconData\.generated)(?:\.ts)?["']/;
/** 정적 import · 재수출 (`import x from "…"` · `import "…"` · `export … from "…"`). */
const STATIC = /^\s*(?:import|export)\b(?!\s*\()[^;]*?["'][^"']+["']/gm;

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(REPO, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!["__tests__", "node_modules", "dist"].includes(entry.name))
        sources(path, out);
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.(test|stories|d)\.tsx?$/.test(entry.name)
    ) {
      out.push(path);
    }
  }
  return out;
}

describe("Publish 는 아이콘 전체를 정적으로 싣지 않는다", () => {
  it("Publish 가 닿는 소스에 전체 아이콘 모듈의 정적 import · 재수출이 없다", () => {
    const offenders: string[] = [];
    for (const root of PUBLISH_REACHABLE) {
      for (const file of sources(root)) {
        // 전체를 설치하는 모듈 자신 (Builder 쪽이 직접 import 한다).
        if (file === join("packages/rendering/src/icons", "lucideIcons.ts"))
          continue;
        const text = readFileSync(join(REPO, file), "utf8");
        for (const statement of text.match(STATIC) ?? [])
          if (FULL.test(statement))
            offenders.push(
              `${relative(REPO, join(REPO, file))}: ${statement.trim()}`,
            );
      }
    }
    expect(offenders).toEqual([]);
  });

  it("전체는 동적 import 한 곳 (필요할 때 부르는 loader) 에서만 부른다", () => {
    const callers: string[] = [];
    for (const root of PUBLISH_REACHABLE) {
      for (const file of sources(root)) {
        const text = readFileSync(join(REPO, file), "utf8");
        if (
          /import\(\s*["'][^"']*icons\/lucideIconData\.generated["']/.test(text)
        )
          callers.push(file);
      }
    }
    expect(callers).toEqual([
      join("packages/shared/src/catalog/runtime", "coreIconData.ts"),
    ]);
  });

  it("Builder · Preview 진입은 다른 모듈보다 먼저 전체를 설치한다", () => {
    for (const entry of ["src/main.tsx", "src/preview/index.tsx"]) {
      const text = readFileSync(join(REPO, "apps/builder", entry), "utf8");
      const first = text.match(/^import\b.*$/m)?.[0];
      expect(first, entry).toBe(
        'import "@composition/rendering/icons/lucideIcons";',
      );
    }
  });
});
