/**
 * 코드 서체 (Monoplex KR — 저장소의 Regular 파일 하나) 를 Canvas 와 DOM 이 같게 그린다.
 *
 * - 폭: 한글은 영문의 두 배 폭이고, Canvas paragraph 폭 = DOM 폭.
 * - 굵게: 굵은 face 가 없다. DOM 은 그 face 의 `@font-face` 가 모든 굵기에 답해 합성하지 않고, Canvas 는
 *   그 서체가 그리는 글자만 face 의 굵기로 청한다 (`codeFontParts`) — 그대로 700 을 청하면 SkParagraph 가
 *   굵게 합성한다 (2026-12-30 실측 16px: 잉크 +59%, 브라우저의 합성은 +17%).
 * - 그 서체에 없는 글자 (그리스 문자 · 가나 …) 는 기본 서체가 그린다 — 두 쪽 모두 청한 굵기로.
 */
import CanvasKitInit, { type CanvasKit, type Typeface } from "canvaskit-wasm";
import wasmUrl from "canvaskit-wasm/bin/canvaskit.wasm?url";
import { afterAll, beforeAll, expect, it } from "vitest";
import {
  CODE_FONT_FACE,
  CODE_FONT_FAMILY,
  CODE_FONT_WEIGHT,
  codeFontParts,
  cssFontVariations,
} from "@composition/rendering";
import { builtinSkiaFonts } from "@/canvasWarmup/canvasAssetUrls";
import { injectBuiltinFontStyle } from "@/fonts/builtinFonts";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";

const TEXT = "status = 재고수량 0123";
/** 그리스 문자는 코드 서체에 없다 — 기본 서체가 그린다. */
const MIXED = "αβγ 재고 Ωμ 12";
const SIZE = 16;
const DEFAULT_FAMILY = "Pretendard";
const FAMILIES = [CODE_FONT_FAMILY, DEFAULT_FAMILY];
const CSS_FAMILIES = FAMILIES.map((family) => `"${family}"`).join(", ");
let ck: CanvasKit;
let code: ArrayBuffer;
let fallback: ArrayBuffer;
let codeFace: Typeface;
beforeAll(async () => {
  ck = await CanvasKitInit({ locateFile: () => wasmUrl });
  const bytes = async (url: string) => {
    const response = await fetch(url);
    expect(response.ok).toBe(true);
    return response.arrayBuffer();
  };
  code = await bytes(`${import.meta.env.BASE_URL}${CODE_FONT_FACE.canvasFile}`);
  fallback = await bytes(
    builtinSkiaFonts().find((font) => font.family === DEFAULT_FAMILY)!.url,
  );
  codeFace = ck.Typeface.MakeFreeTypeFaceFromData(code)!;
  injectBuiltinFontStyle();
  injectPreviewBaseStyles();
  for (const weight of [400, 700])
    for (const family of FAMILIES)
      await document.fonts.load(`${weight} ${SIZE}px "${family}"`, MIXED);
}, 30000);
afterAll(() => codeFace?.delete());

const canvasFonts = {
  loaded: () => true,
  draws: (char: string) => codeFace.getGlyphIDs(char)[0] !== 0,
};

/**
 * The paragraph a weight makes, its width and its ink (the sum of the drawn darkness). `split`: the
 * code font's parts go in at its own weight, as the Canvas renderer adds a text.
 */
function canvasText(
  text: string,
  weight: number,
  split: boolean,
): { width: number; ink: number } {
  const provider = ck.TypefaceFontProvider.Make();
  provider.registerFont(code, CODE_FONT_FAMILY);
  provider.registerFont(fallback, DEFAULT_FAMILY);
  const collection = ck.FontCollection.Make();
  collection.setDefaultFontManager(provider);
  const styleAt = (weight: number) =>
    new ck.TextStyle({
      color: ck.BLACK,
      fontFamilies: FAMILIES,
      fontSize: SIZE,
      fontStyle: {
        weight:
          (Object.values(ck.FontWeight) as { value: number }[]).find(
            (entry) => entry?.value === weight,
          ) ?? ck.FontWeight.Normal,
      },
      fontVariations: cssFontVariations(weight, 100, SIZE),
    });
  const builder = ck.ParagraphBuilder.MakeFromFontCollection(
    new ck.ParagraphStyle({ textStyle: styleAt(weight) }),
    collection,
  );
  builder.pushStyle(styleAt(weight));
  const parts = (split
    ? codeFontParts(text, FAMILIES, weight, canvasFonts)
    : undefined) ?? [{ text, own: false }];
  for (const part of parts) {
    if (part.own) builder.pushStyle(styleAt(CODE_FONT_WEIGHT));
    builder.addText(part.text);
    if (part.own) builder.pop();
  }
  const paragraph = builder.build();
  paragraph.layout(1000);
  const surface = ck.MakeSurface(400, 40)!;
  const canvas = surface.getCanvas();
  canvas.clear(ck.WHITE);
  canvas.drawParagraph(paragraph, 2, 2);
  surface.flush();
  const pixels = canvas.readPixels(0, 0, {
    width: 400,
    height: 40,
    colorType: ck.ColorType.RGBA_8888,
    alphaType: ck.AlphaType.Unpremul,
    colorSpace: ck.ColorSpace.SRGB,
  }) as Uint8Array;
  let ink = 0;
  for (let i = 0; i < pixels.length; i += 4) ink += 255 - pixels[i]!;
  const width = paragraph.getMaxIntrinsicWidth();
  paragraph.delete();
  builder.delete();
  surface.delete();
  collection.delete();
  provider.delete();
  return { width, ink };
}

/** The DOM's text at a weight: its width, and its ink on a 2D canvas (the browser's own text). */
function domText(text: string, weight: number): { width: number; ink: number } {
  const span = document.body.appendChild(document.createElement("span"));
  span.textContent = text;
  Object.assign(span.style, {
    fontFamily: CSS_FAMILIES,
    fontSize: `${SIZE}px`,
    fontWeight: String(weight),
    whiteSpace: "nowrap",
    display: "inline-block",
  });
  const width = span.getBoundingClientRect().width;
  span.remove();
  const context = Object.assign(document.createElement("canvas"), {
    width: 400,
    height: 40,
  }).getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 400, 40);
  context.fillStyle = "#000";
  context.font = `${weight} ${SIZE}px ${CSS_FAMILIES}`;
  context.fillText(text, 2, 20);
  const pixels = context.getImageData(0, 0, 400, 40).data;
  let ink = 0;
  for (let i = 0; i < pixels.length; i += 4) ink += 255 - pixels[i]!;
  return { width, ink };
}

it("한글은 영문의 두 배 폭이고 Canvas 폭 = DOM 폭", () => {
  const latin = SIZE * 0.528;
  // 영문 · 숫자 · 공백 14 자 + 한글 4 자
  const expected = latin * 14 + latin * 2 * 4;
  const dom = domText(TEXT, 400);
  const canvas = canvasText(TEXT, 400, true);
  expect(Math.abs(dom.width - expected)).toBeLessThan(0.05);
  expect(Math.abs(canvas.width - dom.width)).toBeLessThan(0.05);
});

it("굵게를 청해도 두 쪽 모두 Regular 를 그린다 (합성 없음)", () => {
  const dom = { regular: domText(TEXT, 400), bold: domText(TEXT, 700) };
  expect(dom.bold.ink).toBe(dom.regular.ink);
  expect(dom.bold.width).toBe(dom.regular.width);

  const canvas = {
    regular: canvasText(TEXT, 400, true),
    bold: canvasText(TEXT, 700, true),
  };
  expect(canvas.bold.ink).toBe(canvas.regular.ink);
  expect(canvas.bold.width).toBe(canvas.regular.width);
  // (the request the Canvas must not make: SkParagraph emboldens the lighter face)
  expect(canvasText(TEXT, 700, false).ink).toBeGreaterThan(
    canvas.regular.ink * 1.2,
  );
});

it("코드 서체에 없는 글자는 기본 서체가 청한 굵기로 그린다 — 두 쪽의 폭이 같다", () => {
  const dom = { regular: domText(MIXED, 400), bold: domText(MIXED, 700) };
  // the default family's bold glyphs are wider and darker; the code font's stay as they are
  expect(dom.bold.width).toBeGreaterThan(dom.regular.width + 0.5);
  expect(dom.bold.ink).toBeGreaterThan(dom.regular.ink);

  const canvas = {
    regular: canvasText(MIXED, 400, true),
    bold: canvasText(MIXED, 700, true),
    whole: canvasText(MIXED, 700, false),
  };
  expect(Math.abs(canvas.bold.width - dom.bold.width)).toBeLessThan(0.05);
  expect(Math.abs(canvas.regular.width - dom.regular.width)).toBeLessThan(0.05);
  // bold where the default family draws, not where the code font does
  expect(canvas.bold.ink).toBeGreaterThan(canvas.regular.ink);
  expect(canvas.bold.ink).toBeLessThan(canvas.whole.ink);
});
