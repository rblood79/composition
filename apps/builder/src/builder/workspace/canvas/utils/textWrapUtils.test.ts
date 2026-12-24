import { describe, expect, it } from "vitest";
import {
  breakBeforeSplitWord,
  hintedLinesFit,
  tellNormalLines,
} from "./textWrapUtils";

/**
 * A word the box is too narrow for starts on its own line before it breaks (CSS `overflow-wrap:
 * break-word | anywhere`) — SkParagraph breaks it where it stands. 2026-12-24: a TokenField's
 * "Alpha antidisestablishmentarianism" at 240 was 5 lines on the Canvas, 7 in the Preview.
 */
describe("breakBeforeSplitWord", () => {
  const text = "Alpha antidisestablishmentarianism omega";
  //            0     6                            35

  it("a word the paragraph split after other words on its line moves to its own line", () => {
    // lines: "Alpha antidis" | "establishment" | "arianism omega"
    expect(breakBeforeSplitWord(text, [0, 13, 26])).toBe(
      "Alpha\nantidisestablishmentarianism omega",
    );
  });

  it("the space is replaced one for one: every index of the text stands", () => {
    const next = breakBeforeSplitWord(text, [0, 13, 26]);
    expect(next).toHaveLength(text.length);
    expect(next.indexOf("antidis")).toBe(text.indexOf("antidis"));
  });

  it("a split word that starts its line stays: the paragraph's own lines are CSS's", () => {
    // lines: "Alpha " | "antidisestabl" | "ishmentarianism " | "omega"
    expect(breakBeforeSplitWord(text, [0, 6, 19, 35])).toBe(text);
    // …and after a break already made
    const made = "Alpha\nantidisestablishmentarianism omega";
    expect(breakBeforeSplitWord(made, [0, 6, 19, 35])).toBe(made);
  });

  it("lines that break between words change nothing", () => {
    expect(breakBeforeSplitWord("one two three four", [0, 8])).toBe(
      "one two three four",
    );
    expect(breakBeforeSplitWord("one two", [0])).toBe("one two");
  });

  it("the first such word only — the next is asked for after the paragraph is laid out again", () => {
    const two = "a bbbbbbbbbbbbbbbb c dddddddddddddddd";
    //           0 2                19 21
    const first = breakBeforeSplitWord(two, [0, 10, 26]);
    expect(first).toBe("a\nbbbbbbbbbbbbbbbb c dddddddddddddddd");
    // (laid out again: "a" | "bbbbbbbb" | "bbbbbbbb c dd" | "dddddddddddddd")
    expect(breakBeforeSplitWord(first, [0, 2, 10, 23])).toBe(
      "a\nbbbbbbbbbbbbbbbb c\ndddddddddddddddd",
    );
  });

  it("a word that follows only white space on its line starts that line", () => {
    expect(breakBeforeSplitWord("  antidisestablishment", [0, 12])).toBe(
      "  antidisestablishment",
    );
  });

  it("Korean runs fold between characters — no word to move", () => {
    const korean = "가나다 라마바사아자차카타파하";
    expect(breakBeforeSplitWord(korean, [0, 9])).toBe(korean);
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

describe("breakBeforeSplitWord — a no-break space is no place to break", () => {
  it("the word after a no-break space stays with what is before it", () => {
    const text = "ab\u00a0antidisestablishmentarianism";
    expect(breakBeforeSplitWord(text, [0, 12, 24])).toBe(text);
  });
});

/**
 * `overflow-wrap: normal` with a word wider than the box: CSS lets that word out on a line of its
 * own and breaks every other line at the box. The paragraph laid out wide enough for the word
 * broke every line that wide (수리 검증 2026-12-24: four lines of 166 ~ 181 in a box of 100).
 */
describe("tellNormalLines", () => {
  /** Ten px a character. */
  const widthOf = (start: number, end: number) => (end - start) * 10;

  it("the long word is alone on its line, the other lines break at the box", () => {
    expect(
      tellNormalLines(
        "The word antidisestablishmentarianism is very long",
        100,
        widthOf,
      ),
    ).toBe("The word\nantidisestablishmentarianism\nis very\nlong");
  });

  it("no word wider than the box: the paragraph breaks its own lines", () => {
    expect(tellNormalLines("one two three four", 100, widthOf)).toBeUndefined();
  });

  it("a line that fits to the px stays whole — the next word goes down", () => {
    // "aaaa bbbbb" = 100, in 100.
    expect(tellNormalLines("aaaa bbbbb cc dddddddddddd", 100, widthOf)).toBe(
      "aaaa bbbbb\ncc\ndddddddddddd",
    );
  });

  it("a hard break starts its piece anew, with the text's own indices", () => {
    const seen: [number, number][] = [];
    const told = tellNormalLines(
      "ab cd\nefghijklmnopq rs",
      100,
      (start, end) => {
        seen.push([start, end]);
        return widthOf(start, end);
      },
    );
    expect(told).toBe("ab cd\nefghijklmnopq\nrs");
    expect(seen).toContainEqual([6, 19]);
    expect(seen).toContainEqual([20, 22]);
  });

  it("punctuation stays with its word, a URL is one word", () => {
    expect(
      tellNormalLines("see https://example.com/a/b, ok", 100, widthOf),
    ).toBe("see\nhttps://example.com/a/b,\nok");
  });

  it("a word goes down with its hyphen: it fits a line only with what sticks to it", () => {
    // "aaaa-" 50 · "bbbb" 40 fits 90 with it, "bbbb-" 50 does not
    expect(tellNormalLines("aaaa-bbbb-cc ddddddddddddddd", 90, widthOf)).toBe(
      "aaaa-\nbbbb-cc\nddddddddddddddd",
    );
  });

  it("Korean folds between characters — only the long Latin word is let out", () => {
    expect(
      tellNormalLines("가나다라마바사아자차카 abcdefghijklmno", 100, widthOf),
    ).toBe("가나다라마바사아자차\n카\nabcdefghijklmno");
  });
});
