import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/**
 * The code font (Monoplex KR) ships one Regular face. SkParagraph emboldens a face 200 lighter than a
 * request of 600 or more (ink +59% at 16px), the DOM draws the face as it is (its `@font-face` answers
 * every weight). So the parts of a text the code font draws go in at the face's own weight, and the rest
 * (a glyph it lacks — another family's) keep the style's: every text a paragraph takes goes through
 * `addText` → `codeFontParts`. CanvasKit 없이 도는 정적 게이트 — 동작 게이트는 parity `codeFont.browser.test.ts`.
 */
describe("renderText — every text a paragraph takes goes through codeFontParts (static)", () => {
  it("no content is added to a paragraph beside the two code-font-aware adders", async () => {
    const src = await readFile(
      resolve(__dirname, "../nodeRendererText.ts"),
      "utf8",
    );
    expect(src).toContain(
      "codeFontParts(text, node.text!.fontFamilies, weight, {",
    );
    // the main paragraph's adder and the chip paragraph's — each adds a part's text, own weight pushed
    const direct = [...src.matchAll(/\b(\w+)\.addText\(([^)]*)\)/g)].map(
      ([, target, text]) => `${target}:${text}`,
    );
    expect(direct.sort()).toEqual(
      ["builder:part.text", "target:part.text", "target:text"].sort(),
    );
    expect(src).toContain(
      "if (part.own) pushRun(target, fontSize, run, CODE_FONT_WEIGHT);",
    );
    expect(src).toContain("if (part.own) push(CODE_FONT_WEIGHT);");
  });
});
