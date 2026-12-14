// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { preprocessCSS, resolveConfig } from "vite";
import {
  designSystemComponentsCss,
  THEME_SEED_SHEET,
} from "../../../../../../packages/shared/src/catalog/designSystem/css";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";

// ADR-345 Phase 2 · 2b — the default set's components bundle (`designSystemComponentsCss` — the same
// path another set takes) against the bundler's own resolution of `index.css` (Vite `preprocessCSS`
// inlines every `@import`, nested ones included — an oracle outside the module under test). No postcss
// plugin: the comparison is of the import order and the files, not of a prefixer's output.

const STYLES = path.resolve(
  __dirname,
  "../../../../../../packages/shared/src/components/styles",
);
const read = (file: string) => fs.readFileSync(path.join(STYLES, file), "utf8");
/** Comments and whitespace out — the bundler drops an `@import` line's trailing comment. */
const normalize = (css: string) =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "");

describe("ADR-345 components bundle — default set = the bundler's index.css", () => {
  it("has the same rules in the same order", async () => {
    const file = path.join(STYLES, "index.css");
    const config = await resolveConfig(
      {
        root: path.resolve(__dirname, "../../../.."),
        configFile: false,
        logLevel: "silent",
        css: { postcss: { plugins: [] } },
      },
      "build",
    );
    const bundler = normalize(
      (await preprocessCSS(read("index.css"), file, config)).code,
    );
    const ours = normalize(
      designSystemComponentsCss(SPECTRUM2_DESIGN_SYSTEM, read, {
        themeSeed: read(THEME_SEED_SHEET),
      }),
    );
    // (not vacuous: the bundle holds the generated and the manual sheets)
    expect(bundler.length).toBeGreaterThan(500_000);
    expect(bundler).toContain(".react-aria-LinkButton{");
    expect(ours.length).toBe(bundler.length);
    expect(ours === bundler).toBe(true);
  });
});
