import { defineConfig } from "vitest/config";
import { nodePlugins, sharedResolve, unitTest } from "./vitest.config.ts";

// ADR-359 — the baseline and the failing samples its phases answer for (breakdown §17). Kept out of
// the default projects: they freeze what the code does now, failures included, and take minutes.
export default defineConfig({
  plugins: nodePlugins(),
  resolve: sharedResolve,
  test: {
    ...unitTest,
    include: ["tests/adr359/**/*.test.ts"],
    environment: "jsdom",
    testTimeout: 300_000,
    hookTimeout: 300_000,
  },
});
