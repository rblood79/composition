// @vitest-environment node

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import type { Canvas, CanvasKit, Paragraph } from "canvaskit-wasm";
import { setBorderSnapRatio } from "@composition/rendering";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { catalogTextMeasure } from "../../../catalogRuntime/textMeasure";
import { skiaFontManager } from "./fontManager";
import { initCanvasKit } from "./initCanvasKit";
import { renderText } from "./nodeRendererText";
import { clearPaintGrid, setPaintGrid } from "./paintGrid";
import type { SkiaNodeData } from "./nodeRendererTypes";

/**
 * `overflow-wrap: normal` with a word wider than its box — the real CanvasKit + Pretendard, the
 * paint (`renderText`) and the layout measure (`catalogTextMeasure`).
 *
 * CSS lets that word out on a line of its own and breaks every other line at the box. A paragraph
 * has one width for all its lines: laid out wide enough for the word, every line was that wide —
 * "The word antidis… is very long and this box is narrow …" in 100 drew four lines of 166 ~ 181
 * (수리 검증 2026-12-24), and the measure had always counted lines that wide (a box shorter than
 * the lines drawn in it). Before that the paint kept Canvas 2D's lines and the paragraph dropped
 * the long word's last letter to a line of its own (173 + 12).
 *
 * Canvas 2D here is CanvasKit without the font's features — a little narrow, as a browser's is.
 */
const require = createRequire(import.meta.url);
let ck: CanvasKit;
const SIZE = 14;
const LINE = 21;

const widths = new Map<string, number>();
/** A paragraph without `cv11` · the `wght` axis' features: what Canvas 2D measures. */
function plainWidth(text: string, size: number): number {
  const key = `${size}|${text}`;
  const known = widths.get(key);
  if (known !== undefined) return known;
  const style = { fontFamilies: ["Pretendard"], fontSize: size };
  const builder = ck.ParagraphBuilder.MakeFromFontCollection(
    new ck.ParagraphStyle({ textStyle: style }),
    skiaFontManager.getFontCollection(),
  );
  builder.pushStyle(
    new ck.TextStyle({
      ...style,
      fontVariations: [{ axis: "wght", value: 400 }],
    }),
  );
  builder.addText(text);
  const paragraph = builder.build();
  builder.delete();
  paragraph.layout(100000);
  const width = /\s$/.test(text)
    ? paragraph.getMaxIntrinsicWidth()
    : (paragraph.getLineMetrics()[0]?.width ?? 0);
  paragraph.delete();
  widths.set(key, width);
  return width;
}
class Context2D {
  font = `400 ${SIZE}px Pretendard`;
  letterSpacing = "0px";
  fontVariantCaps = "normal";
  lang = "";
  measureText(text: string) {
    const size = Number(/([\d.]+)px/.exec(this.font)![1]);
    return {
      width: plainWidth(text, size),
      fontBoundingBoxAscent: size * 0.95,
      fontBoundingBoxDescent: size * 0.24,
      actualBoundingBoxAscent: size * 0.5,
      actualBoundingBoxDescent: 0,
    };
  }
}

beforeAll(async () => {
  const bin = dirname(require.resolve("canvaskit-wasm/bin/canvaskit.js"));
  ck = await (
    require(join(bin, "canvaskit.js")) as (options: {
      locateFile(file: string): string;
    }) => Promise<CanvasKit>
  )({ locateFile: (file) => join(bin, file) });
  Object.assign(globalThis, {
    window: { __composition_CANVASKIT_INSTANCE__: ck },
    OffscreenCanvas: class {
      getContext() {
        return new Context2D();
      }
    },
  });
  await initCanvasKit();
  const bytes = readFileSync(
    resolve(process.cwd(), "public/fonts/PretendardVariable.ttf"),
  );
  skiaFontManager.loadFontFromBuffer(
    "Pretendard",
    bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer,
  );
  expect(skiaFontManager.hasFont("Pretendard")).toBe(true);
}, 60_000);

const textNode = (
  content: string,
  width: number,
  extra: Record<string, unknown> = {},
): SkiaNodeData =>
  ({
    type: "text",
    x: 0,
    y: 0,
    width,
    height: LINE,
    visible: true,
    text: {
      content,
      fontFamilies: ["Pretendard"],
      fontSize: SIZE,
      fontWeight: 400,
      lineHeight: LINE,
      color: Float32Array.of(0, 0, 0, 1),
      paddingLeft: 0,
      paddingTop: 0,
      maxWidth: width,
      align: "left",
      ...extra,
    },
  }) as unknown as SkiaNodeData;

/** The lines `renderText` draws `content` on in a box `width` wide. */
function painted(
  content: string,
  width: number,
  extra: Record<string, unknown> = {},
): number[] {
  let lines: number[] = [];
  const recorder = new ck.PictureRecorder();
  const canvas = recorder.beginRecording(ck.LTRBRect(-1e4, -1e4, 1e4, 1e6));
  const seen = new Proxy(canvas, {
    get(target, key) {
      if (key === "drawParagraph")
        return (paragraph: Paragraph) => {
          lines = paragraph.getLineMetrics().map((line) => line.width);
        };
      const value = (target as unknown as Record<PropertyKey, unknown>)[key];
      return typeof value === "function" ? value.bind(target) : value;
    },
  }) as Canvas;
  const node = textNode(content, width, extra);
  renderText(ck, seen, node, skiaFontManager.getFontMgr());
  recorder.finishRecordingAsPicture().delete();
  recorder.delete();
  return lines;
}
/** The lines the layout measure counts for the same text in the same box. */
const measured = (
  content: string,
  width: number,
  extra: Record<string, unknown> = {},
): number =>
  catalogTextMeasure(
    content,
    {
      fontSize: SIZE,
      fontWeight: 400,
      lineHeight: LINE / SIZE,
      fontFamily: "Pretendard",
      ...extra,
    } as Parameters<typeof catalogTextMeasure>[1],
    width,
  ).height / LINE;

/** The same of a text with styled runs — their lines' heights are the paragraph's (14 / 21: whole px). */
const measuredRuns = (
  content: string,
  width: number,
  runs: Parameters<typeof catalogTextMeasure>[3],
  extra: Record<string, unknown> = {},
): number =>
  catalogTextMeasure(
    content,
    {
      fontSize: SIZE,
      fontWeight: 400,
      lineHeight: LINE / SIZE,
      fontFamily: "Pretendard",
      ...extra,
    } as Parameters<typeof catalogTextMeasure>[1],
    width,
    runs,
  ).height / LINE;

const LONG =
  "The word antidisestablishmentarianism is very long and this box is narrow so other lines must wrap at the box";
const WORD = "antidisestablishmentarianism";

describe("a word wider than its box — only that word is let out", () => {
  it("the other lines break at the box, the word is whole on its own line", () => {
    const word = painted(WORD, 400)[0]!;
    for (const width of [100, 120, 140, 160]) {
      const lines = painted(LONG, width);
      const past = lines.filter((line) => line > width + 1);
      expect(past, `box ${width}: ${lines.join(", ")}`).toHaveLength(1);
      // (whole — not its letters but the last, with that one on a line of its own)
      expect(past[0]).toBeCloseTo(word, 1);
      expect(lines[0]).toBeLessThanOrEqual(width + 1);
    }
  });

  it("at every width no second line leaves the box, and the measure counts the lines drawn", () => {
    for (let width = 80; width < 220; width += 3) {
      const lines = painted(LONG, width);
      expect(
        lines.filter((line) => line > width + 1).length,
        `box ${width}: ${lines.join(", ")}`,
      ).toBeLessThanOrEqual(1);
      expect(measured(LONG, width), `box ${width}`).toBe(lines.length);
    }
  });

  it("the word alone is one line, in the paint and the measure", () => {
    expect(painted(WORD, 60)).toHaveLength(1);
    expect(measured(WORD, 60)).toBe(1);
  });

  it("a hard break starts anew: each piece's long word alone, the rest at the box", () => {
    const text = `ab ${WORD}\ncd ef gh ij kl mn op qr st`;
    const lines = painted(text, 60, { whiteSpace: "pre-wrap" });
    expect(lines.filter((line) => line > 61)).toHaveLength(1);
    expect(measured(text, 60, { whiteSpace: "pre-wrap" })).toBe(lines.length);
  });

  it("Korean beside it folds between characters at the box", () => {
    const text = `가나다라마바사 ${WORD} 아자차카타파하`;
    const lines = painted(text, 60);
    expect(lines.filter((line) => line > 61)).toHaveLength(1);
    expect(measured(text, 60)).toBe(lines.length);
  });
});

describe("a URL wider than the box — one word to the paint's tokens, pieces to ICU", () => {
  const URL_TEXT =
    "See https://docs.example.com/guides/getting-started?section=line-wrapping&lang=ko-KR#token-field for details before the meeting";

  it("the measure counts the lines drawn (ICU would break it after a slash)", () => {
    for (const width of [160, 200, 240, 290, 330])
      expect(measured(URL_TEXT, width), `box ${width}`).toBe(
        painted(URL_TEXT, width).length,
      );
  });

  // (The layout wraps a text only when its box is wider than this: a text without white space
  //  answered its whole width, and stayed one line at any width.)
  it("min-content is the widest piece the browser keeps whole", () => {
    const widths = (text: string) => {
      const size = catalogTextMeasure(text, {
        fontSize: SIZE,
        fontWeight: 400,
        lineHeight: LINE / SIZE,
        fontFamily: "Pretendard",
      } as Parameters<typeof catalogTextMeasure>[1]);
      return { full: size.exactWidth!, min: size.minWidth! };
    };
    const close = (text: string, piece: string) =>
      expect(widths(text).min, text).toBeCloseTo(widths(piece).full, 0);
    close("https://x.io/aaaa?q=1", "https://x.io/aaaa?");
    close("See https://x.io/aaaa/bbbb now", "https://x.io/aaaa/bbbb");
    close("가나다라", "가");
    close("aaaa-bb", "aaaa-");
    close("aaaa/bbbb", "aaaa/bbbb");
    close("antidisestablishmentarianism", "antidisestablishmentarianism");
  });

  // (The paragraph floors its width: whether the "-" went down depended on the fraction.)
  it.each([13, 14, 15, 16, 17, 18, 20])(
    "at %d px, a box just as wide as a piece keeps its hyphen on the line",
    (fontSize) => {
      const [piece] = painted("Save-", 1000, { fontSize });
      for (const text of ["Save-as-copy", "Save-as copy"]) {
        const lines = painted(text, piece!, { fontSize });
        expect(lines, text).toHaveLength(3);
        expect(lines[0], text).toBeCloseTo(piece!, 1);
      }
    },
  );

  it("breaks after its ? as the browser does, and nowhere else", () => {
    const url =
      "https://example.com/very/long/path/segment?query=abcdefghijklmnop&x=1234567890";
    expect(painted(url, 160)).toHaveLength(2);
    expect(measured(url, 160)).toBe(2);
    expect(painted(url.replace("?", "/"), 160)).toHaveLength(1);
  });
});

/** One drawn line: where its ink starts · ends (from the text's box) and its painted baseline. */
interface DrawnLine {
  readonly left: number;
  readonly right: number;
  readonly baseline: number;
}
/** What `renderText` puts on the canvas for a text, drawn `times` times (the last one's calls). */
function drawn(
  content: string,
  width: number,
  extra: Record<string, unknown> = {},
  times = 1,
): {
  lines: DrawnLine[];
  rects: number[][];
  chips: number;
  clips: number[][];
} {
  const node = textNode(content, width, extra);
  let clips: number[][] = [];
  let lines: DrawnLine[] = [];
  let rects: number[][] = [];
  let chips = 0;
  for (let turn = 0; turn < times; turn++) {
    lines = [];
    rects = [];
    chips = 0;
    clips = [];
    const recorder = new ck.PictureRecorder();
    const canvas = recorder.beginRecording(ck.LTRBRect(-1e4, -1e4, 1e4, 1e6));
    const seen = new Proxy(canvas, {
      get(target, key) {
        if (key === "drawParagraph")
          return (paragraph: Paragraph, x: number, y: number) => {
            for (const line of paragraph.getLineMetrics())
              lines.push({
                left: x + line.left,
                right: x + line.left + line.width,
                baseline: y + Math.round(line.baseline),
              });
          };
        if (key === "drawRect")
          return (rect: ArrayLike<number>) => rects.push([...Array.from(rect)]);
        if (key === "drawRRect") return () => (chips += 1);
        if (key === "clipRect")
          return (rect: ArrayLike<number>) => clips.push([...Array.from(rect)]);
        const value = (target as unknown as Record<PropertyKey, unknown>)[key];
        return typeof value === "function" ? value.bind(target) : value;
      },
    }) as Canvas;
    renderText(ck, seen, node, skiaFontManager.getFontMgr());
    recorder.finishRecordingAsPicture().delete();
    recorder.delete();
  }
  return { lines, rects, chips, clips };
}
const near = (value: number) => expect.closeTo(value, 0) as number;

describe("range-formatted text — the lines the measure counts and the paint draws are CSS's", () => {
  const PATH =
    "https://example.com/verylongpathsegmentwithoutanybreakpoints/anotherverylongsegment";
  const text = `Read ${PATH} before we start the meeting`;
  const run = (part: string, marks: Record<string, unknown>, of = text) => ({
    start: of.indexOf(part),
    end: of.indexOf(part) + part.length,
    ...marks,
  });
  const bold = [run(PATH, { fontWeight: 700 })];

  it("a URL in a styled run is one line of its own, whatever its slashes", () => {
    for (const width of [160, 200, 240, 290, 330]) {
      const { lines } = drawn(text, width, { runs: bold });
      const past = lines.filter((line) => line.right > width + 1);
      expect(past, `box ${width}`).toHaveLength(1);
      expect(past[0]!.left).toBe(0);
      expect(measuredRuns(text, width, bold), `box ${width}`).toBe(
        lines.length,
      );
    }
    // Read | https://… | before we start the meeting
    expect(drawn(text, 290, { runs: bold }).lines).toHaveLength(3);
  });

  it("a path that fits the box but not its line goes down whole, with and without runs", () => {
    const path = "please choose one/another/third then go on with it";
    const runs = [run("choose", { fontWeight: 700 }, path)];
    const word = drawn("one/another/third", 400).lines[0]!.right;
    let whole = 0;
    for (let width = Math.ceil(word) + 2; width < 330; width += 3) {
      const { lines } = drawn(path, width, { runs });
      expect(measuredRuns(path, width, runs), `box ${width}`).toBe(
        lines.length,
      );
      expect(measured(path, width), `box ${width}, plain`).toBe(
        painted(path, width).length,
      );
      if (lines[1] && lines[1].right >= word) whole += 1;
    }
    expect(whole).toBeGreaterThan(10);
  });

  it("a run after the told breaks keeps its decoration under its own words, drawn again too", () => {
    // Korean breaks between characters: a break there is inserted and moves every index after it.
    const korean = `가나다라마바사아자차카타파하 ${PATH}  before the meeting`;
    const runs = [run("meeting", { decoration: 1 }, korean)];
    const first = drawn(korean, 120, { runs });
    const again = drawn(korean, 120, { runs }, 2);
    const last = first.lines.at(-1)!;
    const word = drawn("meeting", 400).lines[0]!.right;
    expect(first.rects).toHaveLength(1);
    const [left, top, right] = first.rects[0]!;
    expect(right! - left!).toBeCloseTo(word, 0);
    expect(right).toBeCloseTo(last.right, 0);
    expect(top).toBeGreaterThan(last.baseline - 1);
    expect(again).toEqual(first);
  });

  it("a larger run is measured by its own size: its long word is let out alone", () => {
    const big = "a bb/cccccccc dd ee ff";
    const runs = [run("bb/cccccccc", { fontSize: 42 }, big)];
    const { lines } = drawn(big, 120, { runs });
    expect(lines.filter((line) => line.right > 121)).toHaveLength(1);
    expect(lines).toHaveLength(3);
  });
});

describe("a text that may break inside words fills each line with the characters that fit", () => {
  const PATH =
    "https://example.com/verylongpathsegmentwithoutanybreakpoints/anotherverylongsegment";
  const value = `Read ${PATH} before @person joins`;
  const wrap = { overflowWrap: "break-word", whiteSpace: "pre-wrap" };
  const chip = {
    inset: 5,
    borderWidth: 1,
    radius: 4,
    fill: Float32Array.of(0, 0, 1, 1),
  };
  const chipAt = value.indexOf("@person");
  const chips = [{ start: chipAt, end: chipAt + 7, chip }];
  const fonts = [{ start: chipAt, end: chipAt + 7, inset: chip.inset }];
  const letter = () => drawn("m", 400).lines[0]!.right;

  it("a token field's URL: no line but the last piece's has room for another letter", () => {
    for (const width of [192, 220.4, 262, 302]) {
      const { lines, chips: boxes } = drawn(value, width, {
        ...wrap,
        runs: chips,
      });
      // (the token's own label is drawn first — the text's lines are the rest)
      const text = lines.slice(1);
      expect(boxes).toBe(1);
      expect(measuredRuns(value, width, fonts, wrap), `box ${width}`).toBe(
        text.length,
      );
      // (to a layout unit — `CATALOG_LINE_FIT_SLACK`)
      for (const line of text)
        expect(line.right).toBeLessThanOrEqual(width + 1 / 64);
      // Read | https://… filled … | last piece and the words after it
      for (const line of text.slice(1, -2))
        expect(line.right, `box ${width}`).toBeGreaterThan(width - letter());
    }
  });

  it("the token stays at its words after the breaks, drawn again too", () => {
    const once = drawn(value, 262, { ...wrap, runs: chips });
    expect(drawn(value, 262, { ...wrap, runs: chips }, 2)).toEqual(once);
    const [label] = once.lines;
    // "gsegment before @person joins": inside the last line
    expect(label!.baseline).toBe(once.lines.at(-1)!.baseline);
    expect(label!.left).toBeGreaterThan(40);
    expect(label!.right).toBeLessThan(once.lines.at(-1)!.right);
  });

  it("a plain text: the measure counts the lines drawn at every width", () => {
    const plain = { overflowWrap: "break-word" };
    for (let width = 60; width < 340; width += 7)
      expect(measured(value, width, plain), `box ${width}`).toBe(
        painted(value, width, plain).length,
      );
  });
});

describe("a line wider than its box starts at its start edge, the others stay aligned", () => {
  const long = "The word Pneumonoultramicroscopicsilicovolcanoconiosis is long";
  const widths = (width: number, extra: Record<string, unknown> = {}) =>
    drawn(long, width, extra).lines.map((line) => line.right - line.left);

  it.each([
    ["center", 0.5],
    ["right", 1],
  ] as const)("%s", (align, share) => {
    const [first, word, last] = widths(150);
    for (const times of [1, 2]) {
      const { lines } = drawn(long, 150, { align }, times);
      expect(lines).toHaveLength(3);
      expect(lines.map((line) => line.left)).toEqual([
        near((150 - first!) * share),
        near(0),
        near((150 - last!) * share),
      ]);
      expect(lines[1]!.right).toBeCloseTo(word!, 0);
      // the lines stand where one paragraph puts them
      expect(lines.map((line) => line.baseline)).toEqual(
        drawn(long, 150).lines.map((line) => line.baseline),
      );
    }
  });

  it("at an inset: from the content box's start, not the element's", () => {
    const { lines } = drawn(long, 150, { align: "center", paddingLeft: 24 });
    expect(lines[1]!.left).toBeCloseTo(24, 0);
  });

  it("a line as wide as its box to the px is no overflow: one paragraph draws all", () => {
    const text = "aaaa bbbbb cc";
    const width = Math.ceil(drawn("aaaa bbbbb", 400).lines[0]!.right);
    const { lines } = drawn(text, width, { align: "center" });
    expect(lines).toHaveLength(2);
    expect(lines[0]!.left).toBeCloseTo(0, 0);
    expect(lines[1]!.left).toBeGreaterThan(width / 4);
  });

  it("one long word alone · `pre` lines · a styled run", () => {
    const word = "Pneumonoultramicroscopicsilico";
    expect(drawn(word, 100, { align: "center" }).lines[0]!.left).toBeCloseTo(
      0,
      0,
    );
    const pre = `ab\n${word}\ncd`;
    const short = drawn("ab", 400).lines[0]!.right;
    const { lines } = drawn(pre, 100, { align: "right", whiteSpace: "pre" });
    expect(lines.map((line) => line.left)).toEqual([
      near(100 - short),
      near(0),
      near(100 - drawn("cd", 400).lines[0]!.right),
    ]);
    const at = long.indexOf("long");
    const marked = drawn(long, 150, {
      align: "right",
      runs: [{ start: at, end: at + 4, decoration: 1 }],
    });
    expect(marked.lines[1]!.left).toBeCloseTo(0, 0);
    // (its underline ends with the line, at the box's end)
    expect(marked.rects).toHaveLength(1);
    expect(marked.rects[0]![2]).toBeCloseTo(150, 0);
  });
});

describe("word-break: break-all — letters break like ideographs, marks stay with theirs", () => {
  const all = { wordBreak: "break-all" };
  const min = (text: string, extra: Record<string, unknown>) =>
    catalogTextMeasure(text, {
      fontSize: SIZE,
      fontWeight: 400,
      lineHeight: LINE / SIZE,
      fontFamily: "Pretendard",
      ...extra,
    } as Parameters<typeof catalogTextMeasure>[1]).minWidth!;
  const one = (text: string) => painted(text, 1000)[0]!;

  it("the measure counts the lines drawn, none past the box, at every width", () => {
    const text =
      "Works with laptops, tablets and devices. 한글 문장도 (2026) 같이 나눕니다.";
    for (let width = 30; width < 330; width += 3) {
      const lines = painted(text, width, all);
      expect(
        lines.every((line) => line <= width + 1),
        `box ${width}`,
      ).toBe(true);
      expect(measured(text, width, all), `box ${width}`).toBe(lines.length);
    }
  });

  it("a mark never starts a line: the letter before it goes down too", () => {
    const width = one("devices") + 0.5;
    expect(painted("devices.", width, all)).toEqual([
      near(one("device")),
      near(one("s.")),
    ]);
    // (its words, in runs, the same)
    const runs = [{ start: 0, end: 3, fontWeight: 400 }];
    expect(painted("devices.", width, { ...all, runs })).toHaveLength(2);
  });

  it("a line breaks after a slash, before a digit too, and never before it", () => {
    // (Chrome 실측 2026-12-30 — 「PNG • 2/3/2024」 in 48px: "PNG • 2/" · "3/2024".)
    const text = "PNG • 2/3/2024";
    expect(painted(text, one("PNG • 2/") + 0.5, all)).toEqual([
      near(one("PNG • 2/")),
      near(one("3/2024")),
    ]);
    expect(painted(text, one("PNG • 2") + 0.5, all)[0]).toEqual(
      near(one("PNG •")),
    );
  });

  it("a centred line leaves out the space it breaks at", () => {
    const text = "ab cd";
    const { lines } = drawn(text, one("ab ") + 1, { ...all, align: "center" });
    expect(lines[0]!.left).toBeCloseTo((one("ab ") + 1 - one("ab")) / 2, 0);
  });

  it("min-content: a letter with its mark · any character under `anywhere` · a word under `break-word`", () => {
    expect(min("Cancel", all)).toBeCloseTo(one("C"), 0);
    expect(min("is.", all)).toBeCloseTo(one("s."), 0);
    expect(min("is.", { overflowWrap: "anywhere" })).toBeCloseTo(one("s"), 0);
    expect(min("Cancel", { wordBreak: "break-word" })).toBeCloseTo(one("C"), 0);
    expect(min("Cancel it", { overflowWrap: "break-word" })).toBeCloseTo(
      one("Cancel"),
      0,
    );
  });
});

describe("a line cut short with an ellipsis", () => {
  const cut = {
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
    clipText: true,
  };

  // (CSS: a line too long for its box starts at its start edge; what is left of it was centred.)
  it.each(["center", "right"])(
    "%s: starts at its box's start, drawn again too",
    (align) => {
      for (const width of [60, 80, 101, 126])
        for (const times of [1, 2])
          expect(
            drawn(LONG, width, { ...cut, align, paddingLeft: 10 }, times)
              .lines[0]!.left,
            `box ${width}`,
          ).toBeCloseTo(10, 2);
      // (Not even its first letter fits: that letter, from the start.)
      expect(drawn("Width", 12, { ...cut, align }).lines[0]!.left).toBeCloseTo(
        0,
        2,
      );
    },
  );

  it("a line that fits keeps its place", () => {
    const short = drawn("ab", 400).lines[0]!.right;
    expect(
      drawn("ab", 100, { ...cut, align: "center" }).lines[0]!.left,
    ).toBeCloseTo((100 - short) / 2, 0);
  });

  it("lines that wrap: each one too long ends in an ellipsis at its box, from its start; the rest stay centred", () => {
    const text = `ab ${WORD} ${WORD}s cd`;
    for (const times of [1, 2]) {
      const { lines } = drawn(
        text,
        100,
        { align: "center", ellipsisLines: true },
        times,
      );
      expect(lines).toHaveLength(4);
      const short = drawn("ab", 400).lines[0]!.right;
      expect(lines[0]!.left).toBeCloseTo((100 - short) / 2, 0);
      for (const line of lines.slice(1, 3)) {
        expect(line.left).toBeCloseTo(0, 2);
        expect(line.right).toBeLessThanOrEqual(100);
        expect(line.right).toBeGreaterThan(80);
      }
      expect(lines.map((line) => line.baseline)).toEqual(
        drawn(text, 100).lines.map((line) => line.baseline),
      );
    }
    // one long word alone
    const [alone, ...rest] = drawn(WORD, 100, {
      align: "center",
      ellipsisLines: true,
    }).lines;
    expect(rest).toEqual([]);
    expect(alone!.left).toBeCloseTo(0, 2);
    expect(alone!.right).toBeLessThanOrEqual(100);
  });
});

describe("where a text is cut", () => {
  it("at its box's padding edge, inside the borders", () => {
    expect(drawn("ab", 100, { clipText: true }).clips).toEqual([
      [0, 0, 100, LINE],
    ]);
    expect(
      drawn("ab", 100, { clipText: true, clipTextInset: [1, 2, 3, 4] }).clips,
    ).toEqual([[4, 1, 98, LINE - 3]]);
  });

  it("at its own band in a drawing of many labels", () => {
    for (const times of [1, 2])
      expect(
        drawn(
          WORD,
          60,
          { clipBand: 4, paddingLeft: 20, whiteSpace: "nowrap" },
          times,
        ).clips,
      ).toEqual([[16, 0, 84, LINE]]);
  });
});

describe("a font the browser is still loading", () => {
  it.each([
    // (Chrome's own line boxes of Pretendard at 2x: 24px in 36 · 19px in 28.5 · 13px in 15.6 — measured 2026-12-29)
    [24, 1.5, 26.5],
    [19, 1.5, 21],
    [13, 1.2, 12.5],
  ])(
    "the layout reads %ipx / %f from the Canvas's font file, not from the DOM's fallback font",
    (fontSize, lineHeight, baseline) => {
      const holder = globalThis as unknown as Record<string, unknown>;
      const before = globalThis.devicePixelRatio;
      let ready = false;
      const read = vi.fn();
      holder.document = {
        fonts: { check: () => ready },
        get body() {
          read();
          return null;
        },
      };
      holder.devicePixelRatio = 2;
      try {
        const line = () =>
          catalogTextMeasure.lineMetrics!({
            fontFamily: "Pretendard",
            fontSize,
            fontWeight: 900,
            lineHeight,
          } as Parameters<typeof catalogTextMeasure>[1]);
        expect(line()).toEqual({
          height: fontSize * lineHeight,
          baseline: expect.closeTo(baseline, 5),
        });
        expect(read).not.toHaveBeenCalled();
        ready = true;
        line();
        expect(read).toHaveBeenCalled();
      } finally {
        delete holder.document;
        holder.devicePixelRatio = before;
      }
    },
  );
});

describe("no word wider than the box — the paragraph breaks its own lines", () => {
  it("the measure counts the lines drawn, at every width", () => {
    const text =
      "the quick brown fox jumps over a lazy dog and keeps running through many small green fields while clouds drift above";
    for (let width = 90; width < 330; width += 4) {
      const lines = painted(text, width);
      expect(lines.every((line) => line <= width + 1)).toBe(true);
      expect(measured(text, width), `box ${width}`).toBe(lines.length);
    }
  });
});

describe("a text snapped to the page's device px grid — not an overflow", () => {
  /** 16 / 24 lines in a box `height` tall, `y` down the page, their line box's `baseline` given. */
  const drawnAt = (
    y: number,
    height: number,
    ratio: number,
    baseline: number,
  ) => {
    const recorder = new ck.PictureRecorder();
    const canvas = recorder.beginRecording(ck.LTRBRect(-1e4, -1e4, 1e4, 1e6));
    const before = globalThis.devicePixelRatio;
    globalThis.devicePixelRatio = ratio;
    setBorderSnapRatio(ratio);
    setPaintGrid(0, y);
    try {
      const drawn = renderText(
        ck,
        canvas,
        {
          type: "text",
          x: 0,
          y: 0,
          width: 112,
          height,
          visible: true,
          text: {
            content: "Mobile sales search export",
            fontFamilies: ["Pretendard"],
            fontSize: 16,
            lineHeight: 24,
            baseline,
            color: Float32Array.of(0, 0, 0, 1),
            paddingLeft: 0,
            paddingTop: 0,
            maxWidth: 112,
          },
        } as unknown as SkiaNodeData,
        {} as never,
      );
      return drawn!;
    } finally {
      clearPaintGrid();
      setBorderSnapRatio(undefined);
      globalThis.devicePixelRatio = before;
      recorder.finishRecordingAsPicture().delete();
      recorder.delete();
    }
  };

  /** The DOM's line box puts the baseline a px above the paragraph's: the text starts at −1. */
  const raised = () => -drawnAt(914, 48, 1, 0).drawY - 1;

  it.each([1, 2])(
    "a text as tall as its lines fits at every place on the page (ratio %i)",
    (ratio) => {
      const baseline = raised();
      expect(drawnAt(914, 48, ratio, baseline).drawY).toBe(-1);
      const wrong = Array.from({ length: 64 }, (_, step) => step / 64).filter(
        (fraction) => drawnAt(914 + fraction, 48, ratio, baseline).overflows,
      );
      expect(wrong).toEqual([]);
    },
  );

  it("a line past the box is still an overflow", () => {
    expect(drawnAt(914.08, 24, 1, raised()).overflows).toBe(true);
    expect(drawnAt(914, 24, 1, raised()).overflows).toBe(true);
  });
});

describe("a token chip wider than its box (TokenField)", () => {
  const font = {
    fontFamily: "Pretendard",
    fontSize: SIZE,
    fontWeight: 400,
    lineHeight: LINE / SIZE,
    whiteSpace: "pre-wrap",
    overflowWrap: "anywhere",
  };
  const lines = (width: number) =>
    Math.round(
      catalogTextMeasure("Hello @person ", font as never, width, [
        { start: 6, end: 13, inset: 6, fontWeight: 700 },
      ] as never).height / LINE,
    );

  it("counts the lines the zero width spaces around it take, as the DOM (M at 60 · 80 · 110 wide)", () => {
    // Chrome (2026-12-30): content 32 → 4 lines, 52 → 3, 82 → 2; one line where all fits.
    expect([32, 52, 82, 400].map(lines)).toEqual([4, 3, 2, 1]);
    // A chip alone: a line before and after it.
    const alone = catalogTextMeasure("@person", font as never, 32, [
      { start: 0, end: 7, inset: 6, fontWeight: 700 },
    ] as never);
    expect(Math.round(alone.height / LINE)).toBe(3);
  });
});
