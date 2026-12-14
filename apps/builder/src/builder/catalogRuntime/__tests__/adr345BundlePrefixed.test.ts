// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import autoprefixer from "autoprefixer";
import { preprocessCSS, resolveConfig } from "vite";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import {
  bundleSourceKey,
  bundleSourceKeys,
  designSystemBundleFor,
} from "../designSystem";

// ADR-345 Phase 2 · 2c — the bundle the Builder makes for a set at run time goes through the same
// prefixer the build runs: for the default set it equals the bundler's own `index.css` processed with
// the app's prefixer (autoprefixer — WebKit reads `user-select` · `text-decoration` prefixed).
// The oracle is Vite, outside the module under test.

const STYLES = path.resolve(
  __dirname,
  "../../../../../../packages/shared/src/components/styles",
);
const normalize = (css: string) =>
  css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, "");

describe("ADR-345 2c — the run-time bundle = the built bundle", () => {
  it("prefixes as the build does (default set)", async () => {
    const file = path.join(STYLES, "index.css");
    const config = await resolveConfig(
      {
        root: path.resolve(__dirname, "../../../.."),
        configFile: false,
        logLevel: "silent",
        // (The app's postcss config is Tailwind + autoprefixer; the Tailwind plugin cannot load in
        //  Vitest and these sheets hold no Tailwind directive — `@apply` · `@theme` · `@utility` 0.)
        css: { postcss: { plugins: [autoprefixer() as never] } },
      },
      "build",
    );
    const built = normalize(
      (await preprocessCSS(fs.readFileSync(file, "utf8"), file, config)).code,
    );
    // (Vitest loads `.css` as empty modules — the sheets are read from disk here, and the next test
    //  checks the Builder's loader names every one of them.)
    const read = (file: string) =>
      fs.readFileSync(path.join(STYLES, file), "utf8");
    const ours = normalize(
      await designSystemBundleFor(SPECTRUM2_DESIGN_SYSTEM, read),
    );
    // (not vacuous: the prefixer ran on both — a generated sheet's `user-select`)
    expect(built).toContain("-webkit-user-select:none");
    expect(ours).toContain("-webkit-user-select:none");
    expect(ours.length).toBe(built.length);
    expect(ours === built).toBe(true);
  }, 120_000);

  it("the Builder's loader names every sheet the bundle reads", async () => {
    const keys = new Set(bundleSourceKeys());
    const read: string[] = [];
    await designSystemBundleFor(SPECTRUM2_DESIGN_SYSTEM, (file) => {
      read.push(file);
      return fs.readFileSync(path.join(STYLES, file), "utf8");
    });
    expect(read.length).toBeGreaterThan(30);
    expect(read.filter((file) => !keys.has(bundleSourceKey(file)))).toEqual([]);
  }, 120_000);
});
