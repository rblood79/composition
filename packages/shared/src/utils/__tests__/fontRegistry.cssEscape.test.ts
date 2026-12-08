import { describe, expect, it } from "vitest";

import type { FontRegistryV2 } from "../../types/font.types";
import {
  buildRegistryFontFaceCss,
  sanitizeFontRegistry,
} from "../fontRegistry";

const face = (over: Record<string, unknown> = {}) => ({
  id: "x",
  family: "F",
  source: { type: "remote-url", url: "a.woff2" },
  ...over,
});
const css = (...faces: unknown[]) =>
  buildRegistryFontFaceCss({ version: 2, faces } as FontRegistryV2);

/** The text outside every CSS string — what the parser reads as rules and declarations. */
const outsideStrings = (text: string) =>
  text.replace(/"(?:\\[\s\S]|[^"\\\n\r\f])*"/g, '""');

describe("@font-face CSS from a project file's font registry", () => {
  it.each([
    [
      "url",
      { source: { type: "remote-url", url: 'a"); } body{x:y} @a{b:("' } },
    ],
    ["url newline", { source: { type: "remote-url", url: "a\n} body{x:y}" } }],
    ["family newline", { family: "F\n} body{x:y}" }],
    ["weight", { weight: "400; } body{x:y" }],
    ["style", { style: "italic; } body{x:y" }],
    ["format", { format: "woff2') ; } body{x:y" }],
    ["display", { display: "swap; } body{x:y" }],
  ])("%s cannot add a rule", (_, over) => {
    const out = outsideStrings(css(face(over)));
    expect(out).not.toContain("body");
    expect(out.match(/}/g)).toHaveLength(1);
  });

  it("keeps the values a font may have", () => {
    const out = css(
      face({
        weight: "100 900",
        style: "italic",
        format: "woff2",
        display: "block",
      }),
    );
    expect(out).toContain("font-weight: 100 900;");
    expect(out).toContain("font-style: italic;");
    expect(out).toContain("format('woff2')");
    expect(out).toContain("font-display: block;");
  });

  it("drops a face that is not shaped like one instead of failing", () => {
    const bad = [null, {}, face({ family: 3 }), face({ source: {} })];
    expect(css(...bad, face())).toContain('font-family: "F"');
    expect(
      sanitizeFontRegistry({ version: 2, faces: [...bad, face()] }).faces,
    ).toHaveLength(1);
    expect(sanitizeFontRegistry("x").faces).toEqual([]);
    expect(
      sanitizeFontRegistry({ version: 2, faces: Array(30).fill(face()) }).faces,
    ).toHaveLength(20);
  });
});
