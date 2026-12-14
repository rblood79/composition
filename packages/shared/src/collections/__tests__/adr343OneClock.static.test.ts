import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-343 Decision 5 — one clock. The view read paths (`collections/view/*`, `period.ts`, the
 * binding's clock) take time from the session's reference instant, with `sessionClock.ts` as the
 * one fallback to the wall clock. And the period judgment is `scheduleSpanOverlaps` — the evaluator
 * compares no span end itself.
 */
const COLLECTIONS = join(__dirname, "..");
const read = (...path: string[]) =>
  readFileSync(join(COLLECTIONS, ...path), "utf8");
const sources = [
  ...readdirSync(join(COLLECTIONS, "view"))
    .filter((name) => name.endsWith(".ts"))
    .map((name) => `view/${name}`),
  "period.ts",
];

describe("ADR-343 — one clock", () => {
  it.each(sources)("%s reads no wall clock of its own", (file) => {
    const code = read(file)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    expect(code).not.toMatch(/\bDate\.now\(\)/);
    expect(code).not.toMatch(/new Date\(\s*\)/);
  });

  it("the fallback is one line in sessionClock.ts", () => {
    expect(read("sessionClock.ts")).toMatch(/Date\.now\(\)/);
  });

  it("the period judgment is `scheduleSpanOverlaps` — no end compared outside it", () => {
    const period = read("period.ts");
    expect(period).toMatch(/scheduleSpanOverlaps\(span, window\)/);
    const evaluate = read("view/evaluate.ts");
    expect(evaluate).not.toMatch(/span\.(start|end)\s*[<>]/);
    expect(evaluate).not.toMatch(/period\.(start|end)\.\w+\s*[<>]/);
  });
});
