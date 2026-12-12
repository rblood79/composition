// @vitest-environment jsdom
/**
 * ADR-344 Phase 5 — 규칙의 page 루트 colorScheme (ADR-281 Decision 6) 이 새 프로젝트의
 * adaptive-v1 Default 테마에서도 그 색 모드의 값 (accent-fill · 채움 위 전경) 을 적용한다.
 * Light 로 저장된 테마를 dark 로 재정의하면 CSS 변수가 Dark 열 값으로 바뀌고, 되돌리면 Light 값이다.
 */
import { expect, it } from "vitest";
import { buildCodeCatalogLibrary } from "../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { CatalogGraph } from "../../../../packages/shared/src/catalog/document/graph";
import { catalogProjectContent } from "../../../../packages/shared/src/catalog/runtime/exchange";
import { catalogThemeState } from "../../../../packages/shared/src/catalog/runtime/theme";
import { newCatalogProjectDocument } from "../../../builder/src/builder/catalogRuntime/project";
import { loadedCatalogContent } from "../catalogProject";
import { createPublishedSession } from "../catalogSession";

/** 테마 CSS 의 `selector { … }` 블록들 (미디어 쿼리 안 포함) 에서 변수 하나의 첫 값을 읽는다. */
const varIn = (selector: string, name: string): string | undefined => {
  const css = document.getElementById("runtime-theme-vars")?.textContent ?? "";
  const pattern = new RegExp(`--${name}:\\s*([^;]+);`);
  for (let at = css.indexOf(`${selector} {`); at >= 0;) {
    const end = css.indexOf("}", at);
    const found = pattern.exec(css.slice(at, end))?.[1]?.trim();
    if (found) return found;
    at = css.indexOf(`${selector} {`, end);
  }
  return undefined;
};

it("adaptive Default 테마를 규칙의 colorScheme 이 dark ↔ light 로 재정의한다", async () => {
  const library = await buildCodeCatalogLibrary();
  const graph = new CatalogGraph(
    newCatalogProjectDocument({
      projectId: "project:project:adr344-scheme",
      name: "Scheme",
    }),
    library,
  );
  const colors = catalogThemeState(graph).snapshot().colors;
  // 기본 Blue 채움은 두 모드에서 같을 수 있다 (원색 유지) — 모드를 가르는 것은 바탕이다.
  expect(colors.light["page-background"]).not.toBe(
    colors.dark["page-background"],
  );

  const project = loadedCatalogContent(
    catalogProjectContent(graph),
    library,
    new Map(),
  );
  const session = createPublishedSession(project, library);
  const documentTheme = catalogThemeState(graph).colorMode;
  expect(document.documentElement.getAttribute("data-theme")).toBe(
    documentTheme,
  );

  // 두 모드의 값은 항상 함께 나가고 (`:root` · `[data-theme="dark"]`) 규칙의 colorScheme 은 어느 쪽이
  // 쓰이는지만 가른다 — 변수 값이 스냅샷의 모드별 값과 같은지, 선택 속성이 따라 바뀌는지 본다.
  session.setColorScheme("dark");
  expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
  session.setColorScheme("light");
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(document.documentElement.style.colorScheme).toBe("light");

  const modes = [
    [":root", colors.light],
    ['[data-theme="dark"]', colors.dark],
  ] as const;
  for (const [selector, set] of modes) {
    expect(varIn(selector, "accent-fill")).toBe(set["accent-fill"]);
    expect(varIn(selector, "fg-on-accent-fill")).toBe(set["on-accent-fill"]);
    expect(varIn(selector, "bg")).toBe(set["page-background"]);
  }
  expect(varIn(":root", "bg")).not.toBe(varIn('[data-theme="dark"]', "bg"));
  project.dispose();
});
