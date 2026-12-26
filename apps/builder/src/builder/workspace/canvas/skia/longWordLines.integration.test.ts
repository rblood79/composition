// @vitest-environment node

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import type { Canvas, CanvasKit, Paragraph } from "canvaskit-wasm";
import { setBorderSnapRatio } from "@composition/rendering";
import { beforeAll, describe, expect, it } from "vitest";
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
  const node = {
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
  } as unknown as SkiaNodeData;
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
