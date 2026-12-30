/**
 * The monospace font the product ships (사용자 결정 2026-12-30 「빌더의 monospace 기본폰트는 Monoplex KR」 ·
 * 「Regular 하나로 적용」): one file in the repository, read by the Canvas, the Preview and the Publish —
 * a closed network has no font server to ask.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import {
  CODE_FONT_FACE,
  CODE_FONT_FAMILY,
  CODE_FONT_STACK,
  CODE_FONT_WEIGHT,
  codeFontFaceCss,
  codeFontParts,
  usesCodeFont,
  withCodeFontFamily,
} from "../codeFont";
import { SPECTRUM_FONT_FACES, SPECTRUM_SANS_FONT_CSS } from "../spectrumFonts";

const publicFile = (path: string) =>
  fileURLToPath(
    new URL(`../../../../../apps/builder/public/${path}`, import.meta.url),
  );

describe("code font", () => {
  it("is Monoplex KR, ahead of the generic it stands for", () => {
    expect(CODE_FONT_FAMILY).toBe("Monoplex KR");
    expect(CODE_FONT_STACK).toBe('"Monoplex KR", monospace');
    for (const generic of ["monospace", "ui-monospace"])
      expect(withCodeFontFamily(generic)).toBe(`"Monoplex KR", ${generic}`);
    expect(withCodeFontFamily("'SF Mono', Menlo, monospace")).toBe(
      "'SF Mono', Menlo, \"Monoplex KR\", monospace",
    );
  });

  it("leaves a list alone that has no monospace generic, or names the code font or the default first", () => {
    for (const list of [
      "Inter, sans-serif",
      CODE_FONT_STACK,
      "Pretendard, monospace",
    ])
      expect(withCodeFontFamily(list)).toBe(list);
  });

  it("knows the lists that draw it — a generic counts", () => {
    expect(usesCodeFont("monospace")).toBe(true);
    expect(usesCodeFont(CODE_FONT_STACK)).toBe(true);
    expect(usesCodeFont("Inter, sans-serif")).toBe(false);
    expect(usesCodeFont("Pretendard, monospace")).toBe(false);
  });

  it("is a file of this repository, with its license beside it", () => {
    expect(CODE_FONT_FACE.browserFile).toBe("fonts/MonoplexKR-Regular.woff2");
    expect(CODE_FONT_FACE.canvasFile).toBe("fonts/MonoplexKR-Regular.ttf");
    for (const path of [
      CODE_FONT_FACE.browserFile,
      CODE_FONT_FACE.canvasFile,
      "fonts/MonoplexKR-LICENSE.txt",
    ])
      expect(existsSync(publicFile(path)), path).toBe(true);
  });

  it("the DOM face reads that file under the app's base — no other host", () => {
    const css = codeFontFaceCss("/composition/");
    expect(css).toContain('font-family: "Monoplex KR"');
    expect(css).toContain(
      'url("/composition/fonts/MonoplexKR-Regular.woff2") format("woff2")',
    );
    expect(css).not.toMatch(/https?:/);
  });

  it("the one face answers every weight: the DOM does not embolden it", () => {
    // (A face declared 400 only is drawn with a synthetic bold at 700 — ink +17% at 16px, and the
    //  Canvas's own synthesis is +59%: the two would differ.)
    expect(CODE_FONT_FACE.weight).toBe("100 900");
    expect(CODE_FONT_FACE.keyWeight).toBe("400");
    expect(codeFontFaceCss("/")).toContain("font-weight: 100 900;");
  });

  it("the Canvas asks the code font's glyphs for its own weight — SkParagraph emboldens a lighter face", () => {
    const canvas = {
      loaded: (family: string) =>
        family === "Pretendard" || family === CODE_FONT_FAMILY,
      // (Greek is not in the code font: the default family draws it, bold in both consumers)
      draws: (char: string) => !/[α-ω]/.test(char),
    };
    const families = [CODE_FONT_FAMILY, "Pretendard"];
    expect(codeFontParts("재고 12", families, 700, canvas)).toEqual([
      { text: "재고 12", own: true },
    ]);
    expect(codeFontParts("αβ 재고 μm", families, 700, canvas)).toEqual([
      { text: "αβ", own: false },
      { text: " 재고 ", own: true },
      { text: "μ", own: false },
      { text: "m", own: true },
    ]);
    // a family the Canvas has not loaded is skipped, as the paragraph skips it
    expect(codeFontParts("a", ["SF Mono", ...families], 700, canvas)).toEqual([
      { text: "a", own: true },
    ]);
    expect(CODE_FONT_WEIGHT).toBe(400);
  });

  it("splits nothing where the paragraph emboldens nothing", () => {
    const canvas = { loaded: () => true, draws: () => true };
    const families = [CODE_FONT_FAMILY, "Pretendard"];
    // below SkParagraph's threshold (Kbd's 500): the face is drawn as it is
    expect(codeFontParts("a", families, 500, canvas)).toBeUndefined();
    // a loaded family ahead of the code font draws the text
    expect(
      codeFontParts("a", ["Pretendard", CODE_FONT_FAMILY], 700, canvas),
    ).toBeUndefined();
    expect(codeFontParts("a", ["Pretendard"], 700, canvas)).toBeUndefined();
    // the code font draws none of it (not loaded yet either): the style's weight for all
    expect(
      codeFontParts("αβ", families, 700, {
        loaded: () => true,
        draws: () => false,
      }),
    ).toBeUndefined();
  });

  it("is not among the faces of Adobe's server", () => {
    expect(SPECTRUM_FONT_FACES.map((face) => face.family)).not.toContain(
      "source-code-pro",
    );
    expect(SPECTRUM_SANS_FONT_CSS).not.toContain("source-code-pro");
    expect(SPECTRUM_SANS_FONT_CSS).not.toContain(CODE_FONT_FAMILY);
  });
});
