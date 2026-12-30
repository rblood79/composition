/**
 * The code font (Monoplex KR) is a file beside the app (`fonts/` under the base — the Builder's public
 * folder, the same `dist`). Publish declares its `@font-face` from that base: a published page asks no
 * other host for it (사용자 결정 2026-12-30 — 1차 고객 대부분이 폐쇄망이다).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { codeFontFaceCss } from "../../../../packages/shared/src/catalog/runtime/fontDefaults";

it("Publish declares the code font from its own base", () => {
  const app = readFileSync(resolve(__dirname, "../App.tsx"), "utf8");
  expect(app).toContain("codeFontFaceCss(import.meta.env.BASE_URL)");
  const css = codeFontFaceCss("/composition/");
  expect(css).toContain("/composition/fonts/MonoplexKR-Regular.woff2");
  expect(css).not.toMatch(/https?:/);
});
