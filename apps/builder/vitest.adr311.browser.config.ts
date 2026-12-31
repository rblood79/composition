import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";
import {
  browserPlugins,
  chromium,
  parityTest,
  sharedResolve,
} from "./vitest.config.ts";

// ADR-311 — illustration scene measurements (G0). Kept out of the default projects: they write
// reports instead of judging a frozen baseline.
export default defineConfig({
  plugins: browserPlugins(),
  resolve: sharedResolve,
  test: {
    ...parityTest,
    setupFiles: ["./tests/adr311/clock.ts", ...(parityTest.setupFiles ?? [])],
    include: ["tests/adr311/**/*.browser.test.ts"],
    testTimeout: 60_000,
    browser: {
      ...chromium(playwright({ launchOptions: { channel: "chrome" } })),
      viewport: { width: 1440, height: 900 },
    },
  },
});
