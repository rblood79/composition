import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * ADR-340 — the D1 exception for a layout's regions is closed: `useLandmark` and the skip link live in
 * `landmarks.components.tsx`, its rules name them (`ssot-d1-exceptions.md`), and only a layout slot is
 * a landmark.
 */
const repo = join(import.meta.dirname, "../../../../../..");
const runtime = join(repo, "packages/shared/src/catalog/runtime");
const read = (path: string) => readFileSync(path, "utf8");
const users = (pattern: RegExp) =>
  readdirSync(runtime)
    .filter((name) => /\.tsx?$/.test(name))
    .filter((name) => pattern.test(read(join(runtime, name))))
    .sort();

describe("ADR-340 D1 exception — layout landmarks", () => {
  it("one file talks to react-aria's landmarks", () => {
    expect(users(/react-aria\/useLandmark/)).toEqual([
      "landmarks.components.tsx",
    ]);
  });
  it("the landmark is a page layout slot's, with a box at this width", () => {
    const source = read(join(runtime, "landmarks.ts"));
    expect(source.replace(/\s+/g, " ")).toContain(
      "!node.slot || !inPageLayout(root, node) || !catalogHasDisplayedLayout(node, root.domInputs)",
    );
  });
  it("the element takes only useLandmark's role · name · tabIndex", () => {
    const source = read(join(runtime, "landmarks.components.tsx"));
    expect(source).not.toMatch(/aria-(?!label)[a-z]+["']?:/);
    expect(source).not.toMatch(/onKeyDown|addEventListener|setAttribute/);
  });
  it("the rules list the exception", () => {
    expect(read(join(repo, ".claude/rules/ssot-d1-exceptions.md"))).toContain(
      "레이아웃 랜드마크 · skip link 예외",
    );
    expect(read(join(repo, ".claude/rules/ssot-hierarchy.md"))).toContain(
      "레이아웃 랜드마크",
    );
  });
});
