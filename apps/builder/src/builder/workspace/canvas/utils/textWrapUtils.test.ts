import { describe, expect, it } from "vitest";
import type { CanvasKit, Paragraph } from "canvaskit-wasm";
import {
  breaksInsideWord,
  hintedLinesFit,
  tellLines,
  tellParagraphLines,
} from "./textWrapUtils";
import { alignTextRuns } from "./textRunAlign";

/**
 * Where a paragraph's own lines are not CSS's: SkParagraph breaks a URL after its "/" and a word too
 * long for the box where it stands (2026-12-24: a TokenField's "Alpha antidisestablishmentarianism"
 * at 240 was 5 lines on the Canvas, 7 in the Preview · 2026-12-29: a URL was a line more).
 */
describe("breaksInsideWord", () => {
  const text = "Alpha antidisestablishmentarianism omega";
  //            0     6                            35

  it("a line that starts inside a word, wherever the word stands", () => {
    expect(breaksInsideWord(text, [0, 13, 26])).toBe(true);
    expect(breaksInsideWord(text, [0, 6, 19, 35])).toBe(true);
    //                        "see https://a.io/" | "docs now"
    expect(breaksInsideWord("see https://a.io/docs now", [0, 17])).toBe(true);
  });

  it("lines that break between words, after a hyphen or a hard break", () => {
    expect(breaksInsideWord(text, [0, 6, 35])).toBe(false);
    expect(breaksInsideWord(text, [0])).toBe(false);
    expect(breaksInsideWord("state-of-the-art", [0, 9])).toBe(false);
    expect(breaksInsideWord("one\ntwo", [0, 4])).toBe(false);
  });

  it("Korean runs fold between characters", () => {
    expect(breaksInsideWord("가나다 라마바사아자차카타파하", [0, 9])).toBe(
      false,
    );
  });
});

/** The lines both the measure and the paint tell a paragraph — asked of a stub of ten px a character. */
describe("tellParagraphLines", () => {
  const ck = {
    RectHeightStyle: { Tight: 0 },
    RectWidthStyle: { Tight: 0 },
  } as unknown as CanvasKit;
  const paragraph = (lineStarts: number[], min = 0) =>
    ({
      layout: () => {},
      getMinIntrinsicWidth: () => min,
      getLineMetrics: () => lineStarts.map((startIndex) => ({ startIndex })),
      getRectsForRange: (start: number, end: number) => [
        { rect: [start * 10, 0, end * 10, 10] },
      ],
    }) as unknown as Paragraph;

  it("the paragraph's own lines stand when they are CSS's", () => {
    expect(
      tellParagraphLines(ck, paragraph([0, 8]), "one two three four", 100),
    ).toBeUndefined();
  });

  it("a word that fits the box but not its line goes down whole (a path)", () => {
    // the paragraph's: "aaaa bbb/" | "ccc dd"
    expect(
      tellParagraphLines(ck, paragraph([0, 9]), "aaaa bbb/ccc dd", 100),
    ).toBe("aaaa\nbbb/ccc dd");
  });

  it("breaking words: a line of its own, filled to the box, the text goes on after the last piece", () => {
    expect(
      tellParagraphLines(
        ck,
        paragraph([0, 7]),
        "ab cccc/ccccccccccccccccc dd ee",
        100,
        { breaksWords: true },
      ),
    ).toBe("ab\ncccc/ccccc\ncccccccccc\ncc dd ee");
  });

  it("a break inside a word is between characters, never inside one", () => {
    const text = "👍🏽".repeat(4) + "x".repeat(9);
    const told = tellParagraphLines(ck, paragraph([0, 3]), "x" + text, 100, {
      breaksWords: true,
    })!;
    expect(told.replaceAll("\n", "")).toBe("x" + text);
    for (const line of told.split("\n"))
      expect(line.replaceAll("👍🏽", "").replaceAll("x", "")).toBe("");
  });

  it("a no-break space is no place to break", () => {
    expect(
      tellParagraphLines(ck, paragraph([0, 12]), "zz ab\u00a0antidisest", 100, {
        breaksWords: true,
      }),
    ).toBe("zz\nab\u00a0antidis\nest");
  });

  it("white space before a break keeps its place — the runs' indices stand", () => {
    const text = "aa  bbbbbbbbbbbb  cc";
    const told = tellParagraphLines(ck, paragraph([0], 120), text, 100)!;
    expect(told).toBe("aa \nbbbbbbbbbbbb \ncc");
    expect(told).toHaveLength(text.length);
  });

  it("a chip wider than the box stays whole, its places read through the paragraph's", () => {
    // "go [John Smithson] and xxxxxxxxxxxxxxx": the chip is one placeholder
    const text = "go John Smithson and xxxxxxxxxxxxxxx";
    const chip = { start: 3, end: 16 };
    const indices = Array.from({ length: text.length + 1 }, (_, at) =>
      at < chip.start ? at : at < chip.end ? 3 : at - 12,
    );
    const wide = {
      ...paragraph([0, 3, 4, 20]),
      getRectsForRange: (start: number, end: number) => [
        {
          rect: [
            0,
            0,
            (end - start) * 10 + (start <= 3 && end > 3 ? 120 : 0),
            0,
          ],
        },
      ],
    } as unknown as Paragraph;
    expect(
      tellParagraphLines(ck, wide, text, 100, {
        breaksWords: true,
        atoms: [chip],
        indices,
      }),
      // (The zero width space after the chip goes down, and the words' own space with it — `chipLineUnits`.)
    ).toBe("go \nJohn Smithson\n and\nxxxxxxxxxx\nxxxxx");
  });
});

/**
 * A hinted text (Canvas 2D's breaks) whose lines the paragraph draws wider than their box is broken
 * by the paragraph's own measure. 2026-12-24: a TextArea at 150 drew "lazy dog and keeps" where the
 * Preview breaks after "and" — Canvas 2D measures without the font's features, a little narrow.
 */
describe("hintedLinesFit", () => {
  const hinted =
    "the quick brown fox \njumps over the \nlazy dog and keeps \ngoing";

  it("every hinted line within the box: the hints stand", () => {
    expect(hintedLinesFit(hinted, [120, 100, 150, 40], 150)).toBe(true);
    expect(hintedLinesFit("one line", [60], 150)).toBe(true);
  });

  it("a hinted line of several words wider than the box: the hints do not fit", () => {
    expect(hintedLinesFit(hinted, [120, 100, 150.4, 40], 150)).toBe(false);
    expect(hintedLinesFit("lazy dog and keeps", [150.4], 150)).toBe(false);
  });

  it("the paragraph broke a hinted line again — other lines than the hints'", () => {
    expect(hintedLinesFit(hinted, [120, 100, 110, 40, 40], 150)).toBe(false);
  });

  it("a line of one word wider than the box has nowhere to go: it does not undo the hints", () => {
    expect(
      hintedLinesFit("antidisestablishment \nalpha beta", [180, 80], 150),
    ).toBe(true);
    expect(
      hintedLinesFit("antidisestablishment \nalpha beta", [180, 151], 150),
    ).toBe(false);
  });

  it("a long word with its hyphen is one word — a URL's piece has nowhere to go", () => {
    // "https://x.io/guides/getting-" 302 in 290: the hints stand
    expect(
      hintedLinesFit(
        "See \nhttps://x.io/guides/getting-\nstarted?a=b",
        [27, 302, 90],
        290,
      ),
    ).toBe(true);
    // …while a hyphenated line of two words can still give its second
    expect(hintedLinesFit("state-of-\nthe-art", [300, 60], 290)).toBe(false);
  });

  it("Korean folds between characters: a line of several is several words", () => {
    expect(hintedLinesFit("가나다라\n마바", [151, 60], 150)).toBe(false);
    expect(hintedLinesFit("가\n나", [151, 60], 150)).toBe(true);
  });
});

/**
 * `overflow-wrap: normal` with a word wider than the box: CSS lets that word out on a line of its
 * own and breaks every other line at the box. The paragraph laid out wide enough for the word
 * broke every line that wide (수리 검증 2026-12-24: four lines of 166 ~ 181 in a box of 100).
 */
describe("tellLines", () => {
  /** Ten px a character. */
  const widthOf = (start: number, end: number) => (end - start) * 10;

  it("the long word is alone on its line, the other lines break at the box", () => {
    expect(
      tellLines(
        "The word antidisestablishmentarianism is very long",
        100,
        widthOf,
      ),
    ).toBe("The word\nantidisestablishmentarianism\nis very\nlong");
  });

  it("no word wider than the box: every line breaks at it", () => {
    expect(tellLines("one two three four", 100, widthOf)).toBe(
      "one two\nthree four",
    );
  });

  it("a line that fits to the px stays whole — the next word goes down", () => {
    // "aaaa bbbbb" = 100, in 100.
    expect(tellLines("aaaa bbbbb cc dddddddddddd", 100, widthOf)).toBe(
      "aaaa bbbbb\ncc\ndddddddddddd",
    );
  });

  it("a hard break starts its piece anew, with the text's own indices", () => {
    const seen: [number, number][] = [];
    const told = tellLines("ab cd\nefghijklmnopq rs", 100, (start, end) => {
      seen.push([start, end]);
      return widthOf(start, end);
    });
    expect(told).toBe("ab cd\nefghijklmnopq\nrs");
    expect(seen).toContainEqual([6, 19]);
    expect(seen).toContainEqual([20, 22]);
  });

  it("punctuation stays with its word, a URL is one word", () => {
    expect(tellLines("see https://example.com/a/b, ok", 100, widthOf)).toBe(
      "see\nhttps://example.com/a/b,\nok",
    );
  });

  it("a word goes down with its hyphen: it fits a line only with what sticks to it", () => {
    // "aaaa-" 50 · "bbbb" 40 fits 90 with it, "bbbb-" 50 does not
    expect(tellLines("aaaa-bbbb-cc ddddddddddddddd", 90, widthOf)).toBe(
      "aaaa-\nbbbb-cc\nddddddddddddddd",
    );
  });

  it("Korean folds between characters — only the long Latin word is let out", () => {
    expect(
      tellLines("가나다라마바사아자차카 abcdefghijklmno", 100, widthOf),
    ).toBe("가나다라마바사아자차\n카\nabcdefghijklmno");
  });
});

/** RAC's TokenField: a zero width space on each side of a chip (Chrome, S2 TokenField at 60 · 80 · 110). */
describe("tellLines — token chips", () => {
  const widthOf = (start: number, end: number) => (end - start) * 10;
  const value = "Hello @person ";
  const atoms = [{ start: 6, end: 13 }];

  it("a chip wider than the box takes a line, the zero width spaces around it theirs", () => {
    // "Hello" fills the box: its space hangs, so the zero width space goes down.
    expect(tellLines(value, 50, widthOf, { atoms })).toBe(
      "Hello\n\n@person\n ",
    );
    // Room left after "Hello ": the zero width space stays there.
    expect(tellLines(value, 65, widthOf, { atoms })).toBe("Hello \n@person\n ");
    expect(
      tellLines("@person", 50, widthOf, { atoms: [{ start: 0, end: 7 }] }),
    ).toBe("\n@person\n");
  });

  it("a chip that fits takes no line more", () => {
    expect(tellLines(value, 80, widthOf, { atoms })).toBe("Hello \n@person ");
    expect(tellLines(value, 200, widthOf, { atoms })).toBe(value);
  });

  it("the told breaks are not the chip's: its run stays the chip", () => {
    const text = "Hi @person now";
    const chip = [{ start: 3, end: 10, chip: true }];
    const told = tellLines(text, 50, widthOf, { atoms: chip })!;
    expect(told).toBe("Hi \n@person\n now");
    expect(
      alignTextRuns(text, chip, told).map((run) =>
        told.slice(run.start, run.end),
      ),
    ).toEqual(["@person"]);
    // (A value that starts with its chip: the first break is before it.)
    expect(
      alignTextRuns(
        "@person",
        [{ start: 0, end: 7, chip: true }],
        "\n@person\n",
      ),
    ).toEqual([{ start: 1, end: 8, chip: true }]);
  });
});
