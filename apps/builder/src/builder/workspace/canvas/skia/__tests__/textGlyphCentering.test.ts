import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  baselineCorrection,
  cssLineBoxBaseline,
  expectsOneLine,
  rebreaksHintedLines,
  resolveCssBaselineCorrection,
  resolveNowrapAlignOffset,
  snapLineTopToDevice,
} from "../textGlyphCentering";

// Pretendard: ascent 0.952em · descent 0.241em. Painted = SkParagraph's rounded baseline, measured on
// a CanvasKit raster surface (2026-11-02): 15.6875 → 16 · 16.1875 → 16 · 16.6875 → 17 · 12.27 → 12.
const pretendard = (size: number) => ({
  fontAscent: 0.952 * size,
  fontDescent: 0.241 * size,
});

// (Chrome works in device px — the values below are a 2x screen's, where they were measured.)
const at2x = { devicePixelRatio: 2 };

describe("resolveCssBaselineCorrection — the painted baseline goes where the CSS line box puts it", () => {
  it("16px · line 20: CSS 15.5, painted 16 → 0.5px up", () => {
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 20,
        ...pretendard(16),
        paragraphBaseline: 15.6875,
        ...at2x,
      }),
    ).toBe(-0.5);
  });

  it("16px · line 22: CSS 16.5, painted 17 → 0.5px up", () => {
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 22,
        ...pretendard(16),
        paragraphBaseline: 16.6875,
        ...at2x,
      }),
    ).toBe(-0.5);
  });

  it("already the same: 16px · line 21 (16 · 16), 12px · line 16 (12 · 12)", () => {
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 21,
        ...pretendard(16),
        paragraphBaseline: 16.1875,
        ...at2x,
      }),
    ).toBe(0);
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 16,
        ...pretendard(12),
        paragraphBaseline: 12.2656,
        ...at2x,
      }),
    ).toBe(0);
  });

  it("the font's box and the half-leading are device px: a 12px label in a 13.2px line is 10.5 at 2x", () => {
    // (23 + floor((26.4 − 23 − 6) / 2)) / 2 — whole css px rounding gave 11 + (13.2 − 14) / 2 = 10.6.
    expect(
      cssLineBoxBaseline({ lineHeight: 13.2, ...pretendard(12), ...at2x }),
    ).toBe(10.5);
    // 1x: 11 + floor((13.2 − 11 − 3) / 2) = 10.
    expect(cssLineBoxBaseline({ lineHeight: 13.2, ...pretendard(12) })).toBe(
      10,
    );
    // 32px · line 40: 2x (61 + floor((80 − 61 − 15) / 2)) / 2 = 31.5 · 1x 30 + floor((40 − 30 − 8) / 2) = 31.
    expect(
      cssLineBoxBaseline({ lineHeight: 40, ...pretendard(32), ...at2x }),
    ).toBe(31.5);
    expect(cssLineBoxBaseline({ lineHeight: 40, ...pretendard(32) })).toBe(31);
  });

  it("no explicit line height, or a DOM font that is not the drawn one: no move", () => {
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 0,
        ...pretendard(16),
        paragraphBaseline: 15.14,
        ...at2x,
      }),
    ).toBe(0);
    expect(
      resolveCssBaselineCorrection({
        lineHeight: 20,
        fontAscent: 30,
        fontDescent: 2,
        paragraphBaseline: 15.6875,
        ...at2x,
      }),
    ).toBe(0);
  });

  it("a measured line box moves the baseline by a rounding difference only — a larger run's line keeps its own", () => {
    // 12px in a 13.2px line, measured in the DOM at 2x: 10.5 · painted 11
    expect(baselineCorrection(10.5, 11.02)).toBe(-0.5);
    expect(baselineCorrection(16, 15.6875)).toBe(0);
    // "Small BIG small" — an 18px line of 27 (its box says 19.5), a 32px run raised the line to 48:
    // the paragraph's first baseline is the large run's (the Canvas drew the words 15px up).
    expect(baselineCorrection(19.5, 34.7)).toBe(0);
  });
});

describe("snapLineTopToDevice — a line box's top is on the device px grid", () => {
  it("a 13.2px line centred in a 31.5px header: 9.15 → 9 at 2x, at 1x too", () => {
    expect(snapLineTopToDevice((31.5 - 13.2) / 2, 2)).toBe(9);
    expect(snapLineTopToDevice((31.5 - 13.2) / 2, 1)).toBe(9);
  });
  it("a top already on the grid stays · a half rounds up as Blink's LayoutUnit does", () => {
    expect(snapLineTopToDevice(11, 2)).toBe(11);
    expect(snapLineTopToDevice(6.5, 2)).toBe(6.5);
    expect(snapLineTopToDevice(6.25, 2)).toBe(6.5);
    expect(snapLineTopToDevice(6.5, 1)).toBe(7);
    expect(snapLineTopToDevice(6.2, undefined)).toBe(6);
  });
});

describe("resolveNowrapAlignOffset — a nowrap line keeps its text-align inside its band", () => {
  // An ActionButton's label: 40.99 wide in a 40.99 band, the paragraph laid out at ceil + 1 = 42.
  // The paragraph centres the line inside 42 (left 0.505) — the offset takes that back.
  it("a centred line as wide as its band starts at the band's start", () => {
    const offset = resolveNowrapAlignOffset({
      align: "center",
      band: 40.99,
      lineWidth: 40.99,
      layoutWidth: 42,
    });
    expect(offset + (42 - 40.99) / 2).toBeCloseTo(0, 6);
  });
  it("a wider band: the line is centred · right-aligned in it", () => {
    const centred = resolveNowrapAlignOffset({
      align: "center",
      band: 170,
      lineWidth: 40.99,
      layoutWidth: 42,
    });
    expect(centred + (42 - 40.99) / 2).toBeCloseTo((170 - 40.99) / 2, 6);
    const right = resolveNowrapAlignOffset({
      align: "right",
      band: 170,
      lineWidth: 40.99,
      layoutWidth: 42,
    });
    expect(right + (42 - 40.99)).toBeCloseTo(170 - 40.99, 6);
  });
  it("a right-aligned line as wide as its band, a band narrower than the line, no band: the start", () => {
    for (const band of [40.99, 30, undefined, 100000])
      for (const align of ["center", "right"] as const) {
        const offset = resolveNowrapAlignOffset({
          align,
          band,
          lineWidth: 40.99,
          layoutWidth: 42,
        });
        const inside = align === "center" ? (42 - 40.99) / 2 : 42 - 40.99;
        expect(offset + inside).toBeCloseTo(0, 6);
      }
  });
  it("a left-aligned line does not move", () => {
    expect(
      resolveNowrapAlignOffset({
        align: "left",
        band: 170,
        lineWidth: 40.99,
        layoutWidth: 42,
      }),
    ).toBe(0);
  });
});

/**
 * A single line in a padded box (Badge, Tag …) is centred by its line box like the DOM's — not by the
 * glyphs' ink. **Why (2026-11-02, user report)**: ink centring lifted "gButton" in a Badge above the
 * same text in a Button (the g's descender stretched the ink downwards); the Preview does not move it.
 * ADR-027 D3 (2026-09-20) had brought ink centring in with an alphabetic origin; the parity target is
 * the CSS line box.
 */
describe("nodeRendererText 는 한 줄을 글리프 잉크로 가운데 놓지 않는다 (static)", () => {
  it("ink 측정 · ideographic 원점 호출 0, CSS baseline 보정은 쓴다", () => {
    const source = readFileSync(
      resolve(__dirname, "../nodeRendererText.ts"),
      "utf8",
    );
    expect(source).not.toContain("getIdeographicBaseline");
    expect(source).not.toContain("containsIdeographicText(");
    expect(source).not.toContain("measureActualTextBounds(");
    expect(source).not.toContain("resolveSingleLineGlyphTop(");
    expect(source).toContain("resolveCssBaselineCorrection(");
  });

  // (The renderer needs CanvasKit and a Canvas 2D context — its wiring is read here, its result in
  //  the Builder: `.agent/runs/2026-12-24-remaining-parity-3/artifacts/after`.)
  it("the CSS line box is the DOM's own first, the line top is on the device grid, a nowrap line keeps its band", () => {
    const source = readFileSync(
      resolve(__dirname, "../nodeRendererText.ts"),
      "utf8",
    );
    const shift = source.slice(
      source.indexOf("const cssBaselineShift = "),
      source.indexOf("const cssBlockHeight = "),
    );
    // the DOM's measured line box before the font-box rule
    expect(shift.indexOf("measureCssLineBox(")).toBeGreaterThan(-1);
    expect(shift.indexOf("measureCssLineBox(")).toBeLessThan(
      shift.indexOf("resolveCssBaselineCorrection("),
    );
    // …through the same px guard as the rule's
    expect(shift).toContain(
      "if (measured) return baselineCorrection(measured.baseline, baseline);",
    );
    const drawY = source.slice(
      source.indexOf("const computeDrawY = "),
      source.indexOf("// G4: text-shadow 2-pass"),
    );
    // every place the line box is put goes through the device grid, and is sized by the CSS line
    expect(drawY).not.toContain("paragraph.getHeight()");
    expect(drawY.match(/lineTop\(/g)?.length).toBe(5);
    expect(drawY).toContain("cssBlockHeight(paragraph)");
    expect(source).toContain("snapLineTopToDevice(top, devicePixelRatio)");
    expect(source).toContain("alignOffset = resolveNowrapAlignOffset({");
  });

  it("hinted lines the paragraph broke again are broken by the paragraph's own measure — at the layout's width", () => {
    const source = readFileSync(
      resolve(__dirname, "../nodeRendererText.ts"),
      "utf8",
    );
    const start = source.indexOf("    if (\n      hinted &&");
    expect(start).toBeGreaterThan(-1);
    const block = source.slice(
      start,
      source.indexOf("// ADR-299 — the measure's wrap width"),
    );
    expect(block).toContain("rebreaksHintedLines({");
    expect(block).toContain('hintLines: renderableText.split("\\n").length');
    expect(block).toContain(
      "paragraphLines: paragraph.getLineMetrics().length",
    );
    expect(block).toContain("renderableText = preprocessBreakWordText(");
    // (the layout measured its lines at this width — `catalogTextMeasure`)
    expect(block).toContain(
      "effectiveLayoutWidth = layoutMaxWidth + CATALOG_LINE_FIT_SLACK;",
    );
    expect(block).toContain("rebroken = true;");
    // (the hint is Canvas 2D's — the flag is set where its breaks are taken)
    expect(source).toMatch(
      /hinted = true;\s+renderableText = c2dResult\.hintedText;/,
    );
    // those lines are not laid out again on one line (리뷰 2026-12-24)
    expect(source).toContain(
      "expectsOneLine(renderableText, processedText, rebroken)",
    );
  });

  it("rebreaksHintedLines: only a breaking text's several hinted lines, broken into more", () => {
    const breaking = { wordBreak: "normal", overflowWrap: "break-word" };
    expect(
      rebreaksHintedLines({ ...breaking, hintLines: 3, paragraphLines: 4 }),
    ).toBe(true);
    expect(
      rebreaksHintedLines({
        wordBreak: "normal",
        overflowWrap: "anywhere",
        hintLines: 2,
        paragraphLines: 3,
      }),
    ).toBe(true);
    // the hints held
    expect(
      rebreaksHintedLines({ ...breaking, hintLines: 3, paragraphLines: 3 }),
    ).toBe(false);
    // one hinted line: Canvas 2D says the text fits — the one-line correction's case
    expect(
      rebreaksHintedLines({ ...breaking, hintLines: 1, paragraphLines: 2 }),
    ).toBe(false);
    // `keep-all` breaks by its own rule (the re-break tokenizes as `normal`)
    expect(
      rebreaksHintedLines({
        wordBreak: "keep-all",
        overflowWrap: "break-word",
        hintLines: 3,
        paragraphLines: 4,
      }),
    ).toBe(false);
    // a text that does not break inside words keeps its hints
    expect(
      rebreaksHintedLines({
        wordBreak: "normal",
        overflowWrap: "normal",
        hintLines: 3,
        paragraphLines: 4,
      }),
    ).toBe(false);
  });

  it("expectsOneLine: a text as given with no break — not lines the paragraph broke again", () => {
    expect(expectsOneLine("one two three", "one two three", false)).toBe(true);
    // (a sentence broken again by the paragraph's measure: `preprocessBreakWordText` returns it as
    //  given when no word is wider than the box — its lines are the layout's)
    expect(expectsOneLine("one two three", "one two three", true)).toBe(false);
    expect(expectsOneLine("one two\nthree", "one two three", false)).toBe(
      false,
    );
    expect(expectsOneLine("o\u200Bn\u200Be", "one", false)).toBe(false);
  });
});
