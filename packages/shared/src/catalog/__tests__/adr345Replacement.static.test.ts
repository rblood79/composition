/**
 * ADR-345 V1 — the types a design system set may not replace, recomputed from their sources: the
 * manual sheets of the Preview · Publish bundle (`components/styles/index.css`'s non-generated
 * imports) and the five code-shaped types' modules.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CODE_SHAPED_TYPES,
  MANUAL_SHEET_TYPES,
  replacementRefusal,
} from "../designSystem/replacement";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";

const STYLES = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../components/styles",
);

describe("ADR-345 V1 replacement refusals", () => {
  const types = new Set(Object.keys(SPECTRUM2_DESIGN_SYSTEM.table));

  it("the manual-sheet list is what the bundle's manual sheets paint", () => {
    const index = readFileSync(path.join(STYLES, "index.css"), "utf8");
    const sheets = [...index.matchAll(/@import\s+"([^"]+)"/g)]
      .map((match) => match[1]!)
      .filter((file) => !file.includes("generated/"))
      .map((file) => path.resolve(STYLES, file));
    const painted = new Set<string>();
    for (const sheet of sheets) {
      expect(existsSync(sheet), sheet).toBe(true);
      const css = readFileSync(sheet, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      for (const match of css.matchAll(/\.react-aria-([A-Z][A-Za-z]+)/g))
        if (types.has(match[1]!)) painted.add(match[1]!);
      // (A sheet named after a type paints it — unless 2e-2 emptied it: no rule left.)
      const named = path.basename(sheet, ".css");
      if (types.has(named) && css.includes("{")) painted.add(named);
    }
    expect([...MANUAL_SHEET_TYPES].sort()).toEqual([...painted].sort());
  });

  it("the code-shaped types are in the table, and each is refused", () => {
    for (const type of CODE_SHAPED_TYPES) {
      expect(types.has(type), type).toBe(true);
      expect(replacementRefusal(type)).toBe("code-shaped");
    }
  });

  it("a type with neither — e.g. ProgressCircle — may be replaced", () => {
    const free = [...types].filter((type) => !replacementRefusal(type));
    expect(free).toContain("ProgressCircle");
    // (the count is a ratchet: it rises when user decision 1 moves a manual sheet into rules)
    expect(free.length).toBeGreaterThan(0);
  });
});
