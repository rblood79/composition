import { describe, expect, it } from "vitest";
import { designSystemGeneratedSheets } from "../css";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { hydrateDesignSystem } from "../hydrate";

/**
 * ADR-345 — the X set writes its lengths as refs, and every sheet the generator makes from it holds their CSS.
 * A ref the generator takes for a token name (`var(--size.unit*2/1)`) is an invalid declaration the browser
 * drops: the DOM then stands apart from the Canvas, which reads the ref's number.
 */
describe("the X set's generated sheets", () => {
  it("leave no length ref unresolved", () => {
    const result = hydrateDesignSystem(
      JSON.parse(JSON.stringify(FORMULA_DESIGN_SYSTEM)),
    );
    if (!result.ok) throw new Error("design system invalid");
    const sheets = designSystemGeneratedSheets(result.set);
    const broken: string[] = [];
    for (const [name, css] of sheets)
      for (const line of css.split("\n"))
        if (/\{length\.|var\(--[\w-]+\.|\[object|undefined|NaN/.test(line))
          broken.push(`${name}: ${line.trim()}`);
    expect(broken).toEqual([]);
    // (the Timeline item's text stack — the set's 2 as a device length)
    expect(sheets.get("TimelineItem")).toContain(
      "gap: calc(var(--catalog-token-size-unit) * 2 / 1)",
    );
    // (a chip's line grows with its height — a fixed line left the word high and the field box taller)
    expect(sheets.get("Token")).toContain(
      "line-height: calc(var(--catalog-token-size-unit) * 16 / 1)",
    );
  });
});
