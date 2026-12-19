import { describe, it, expect } from "vitest";
import { generateCSS } from "../CSSGenerator";
import type { ComponentSpec } from "../../types/spec.types";

/**
 * ADR-345 — a `skipCSSGeneration` rule (its box is a manual sheet's or the Canvas record's inline style) still emits
 * its `composition.rootSelectors` (a type whose sheet moved into its rule), and a size block's padding may be a
 * spacing step (`{spacing.md}` → `var(--spacing-md)`, as the old sheet wrote it).
 */
function skipSpec(rootSelectors?: Record<string, unknown>): ComponentSpec {
  return {
    name: "SkipTest",
    archetype: "container",
    element: "div",
    skipCSSGeneration: true,
    variants: {},
    sizes: {},
    ...(rootSelectors
      ? { composition: { delegation: [], rootSelectors } }
      : {}),
  } as unknown as ComponentSpec;
}

describe("skipCSSGeneration rules", () => {
  it("emit their rootSelectors — and no base or size block", () => {
    const css = generateCSS(
      skipSpec({ "& .react-aria-Part": { styles: { color: "red" } } }),
      [],
      [".react-aria-SkipTest.react-aria-SkipTest:where([data-x]) { top: 0; }"],
    );
    expect(css).toContain(".react-aria-SkipTest .react-aria-Part");
    expect(css).toContain("color: red;");
    expect(css).not.toMatch(/display:\s*block/);
  });

  it("resolve a length ref in a state leaf to its device formula", () => {
    const css = generateCSS(
      skipSpec(),
      [],
      [
        ".react-aria-SkipTest.react-aria-SkipTest { min-height: {length.size.unit*40/1}; }",
      ],
    );
    expect(css).toContain(
      "min-height: calc(var(--catalog-token-size-unit) * 40 / 1);",
    );
    expect(css).not.toContain("{length.");
  });

  it("without state blocks or selectors emit nothing", () => {
    expect(generateCSS(skipSpec())).toBeNull();
  });
});

describe("a size block's spacing-step padding", () => {
  it("is the spacing variable, not `{spacing.md}px`", () => {
    const css = generateCSS({
      name: "PadTest",
      archetype: "container",
      element: "div",
      variants: {},
      sizes: {
        M: { paddingX: "{spacing.md}", paddingY: "{spacing.sm}" },
      },
    } as unknown as ComponentSpec);
    expect(css).toContain("padding: var(--spacing-sm) var(--spacing-md);");
  });
});
