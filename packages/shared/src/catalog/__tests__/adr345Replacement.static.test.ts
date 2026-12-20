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
import {
  CONTAINER_OWNED_PARTS,
  manualSheetPaintedNames,
} from "../designSystem/manualScope";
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
      const text = readFileSync(sheet, "utf8");
      const css = text.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const name of manualSheetPaintedNames(text, path.basename(sheet)))
        if (types.has(name)) painted.add(name);
      // (A sheet named after a type paints it — unless 2e-2 emptied it (no rule left) or scoped it to the
      //  parts without a catalog node: `.react-aria-<Type>:where(:not([data-catalog-id]))`.)
      const named = path.basename(sheet, ".css");
      // (A sheet named after a type whose only names of it are a container's part — the Toast region's.)
      const owned = CONTAINER_OWNED_PARTS.some(
        (part) => part.sheet === `${named}.css` && part.type === named,
      );
      const scoped = css.includes(
        `.react-aria-${named}:where(:not([data-catalog-id]))`,
      );
      if (types.has(named) && css.includes("{") && !scoped && !owned)
        painted.add(named);
    }
    expect([...MANUAL_SHEET_TYPES].sort()).toEqual([...painted].sort());
  });

  it("each container-owned part still has its names in its sheet", () => {
    for (const part of CONTAINER_OWNED_PARTS) {
      const css = readFileSync(path.join(STYLES, part.sheet), "utf8").replace(
        /\/\*[\s\S]*?\*\//g,
        "",
      );
      expect(
        css.match(part.name)?.length ?? 0,
        `${part.sheet} ${part.owner}`,
      ).toBeGreaterThan(0);
    }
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
