/**
 * The product's fonts are files of the repository. Publish imports them, so its build writes them beside its
 * chunks (`fontFiles.ts`); the Builder · the Preview read the public folder. The Builder · the Preview · Publish declare them with one sheet (`catalogFontCss`), so a family has one
 * declaration and one file in each, and a published page asks no other host for a font (사용자 결정
 * 2026-12-30 — 1차 고객 대부분이 폐쇄망이다 · ADR-356 결정 6).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { catalogFontCss } from "../../../../packages/shared/src/catalog/runtime/fontDefaults";

const REPO = resolve(__dirname, "../../../..");
const read = (path: string) => readFileSync(resolve(REPO, path), "utf8");

it("the sheet declares each family once, from the app's own base", () => {
  const css = catalogFontCss((file) => `/composition/${file}`);
  const families = [...css.matchAll(/font-family: "([^"]+)"/g)].map(
    (m) => m[1],
  );
  expect(families).toEqual([
    "Pretendard",
    "Inter",
    "Inter Variable",
    "Monoplex KR",
  ]);
  expect(css).toContain("/composition/fonts/PretendardVariable.woff2");
  expect(css).not.toMatch(/https?:/);
});

it("Publish · Preview · Builder take that sheet and import no other declaration", () => {
  expect(read("apps/publish/src/App.tsx")).toContain(
    "catalogFontCss(publishFontUrl)",
  );
  expect(read("apps/builder/src/fonts/builtinFonts.ts")).toContain(
    "catalogFontCss(resolveFontUrl)",
  );
  for (const entry of [
    "apps/publish/src/App.tsx",
    "apps/builder/src/main.tsx",
    "apps/builder/src/preview/index.tsx",
    "apps/builder/src/publish/main.tsx",
  ])
    expect(read(entry)).not.toMatch(/import "pretendard|https?:\/\/fonts\./);
});
