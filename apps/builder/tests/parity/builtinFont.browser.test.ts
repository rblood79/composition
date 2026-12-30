import CanvasKitInit, { type CanvasKit } from "canvaskit-wasm";
import wasmUrl from "canvaskit-wasm/bin/canvaskit.wasm?url";
import { beforeAll, expect, it } from "vitest";
import { BUILTIN_FONT_FACES, cssFontVariations } from "@composition/rendering";
import { DEFAULT_FONT_FEATURES } from "@/builder/workspace/canvas/layout/engines/cssResolver";
import { injectBuiltinFontStyle } from "@/fonts/builtinFonts";
import { injectPreviewBaseStyles } from "@/preview/baseStyles";

/**
 * The fonts the product ships, each from its one source (ADR-356 결정 6): the DOM draws the sheet's woff2, the
 * Canvas the same font uncompressed — equal widths at each weight, and one declaration per family.
 */
let ck: CanvasKit;
const buffers = new Map<string, ArrayBuffer>();
const canvasFile = (face: (typeof BUILTIN_FONT_FACES)[number]) =>
  `/${face.browserFile.replace(".woff2", ".ttf")}`;
beforeAll(async () => {
  ck = await CanvasKitInit({ locateFile: () => wasmUrl });
  for (const url of new Set(BUILTIN_FONT_FACES.map(canvasFile))) {
    const response = await fetch(url);
    expect(response.ok).toBe(true);
    buffers.set(url, await response.arrayBuffer());
  }
  injectBuiltinFontStyle();
  injectPreviewBaseStyles();
}, 30000);

it("한 family 의 @font-face 선언은 하나다", () => {
  const families = [...document.fonts].map((face) =>
    face.family.replace(/["']/g, ""),
  );
  for (const { family } of BUILTIN_FONT_FACES)
    expect(families.filter((name) => name === family)).toHaveLength(1);
});

const cases = BUILTIN_FONT_FACES.flatMap((face) =>
  [400, 500, 700].map((weight) => ({
    face,
    weight,
    name: `${face.family} ${weight}`,
  })),
);

it.each(cases)(
  "$name: 실제 DOM/Canvas 폰트 폭과 스타일 복원이 일치한다",
  async ({ face, weight }) => {
    await document.fonts.load(`${weight} 16px "${face.family}"`);
    const text = "The quick brown fox 0123456789 iiiiii";
    const span = document.body.appendChild(document.createElement("span"));
    span.textContent = text;
    Object.assign(span.style, {
      fontSize: "16px",
      fontWeight: String(weight),
      whiteSpace: "nowrap",
      display: "inline-block",
    });
    span.style.fontFamily = `"${face.family}"`;
    const provider = ck.TypefaceFontProvider.Make();
    provider.registerFont(buffers.get(canvasFile(face))!, face.family);
    const collection = ck.FontCollection.Make();
    collection.setDefaultFontManager(provider);
    collection.enableFontFallback();
    const textStyle = new ck.TextStyle({
      fontFamilies: [face.family],
      fontSize: 16,
      fontStyle: {
        slant: ck.FontSlant.Upright,
        weight:
          weight === 400
            ? ck.FontWeight.Normal
            : weight === 500
              ? ck.FontWeight.Medium
              : ck.FontWeight.Bold,
      },
      fontFeatures: DEFAULT_FONT_FEATURES,
      fontVariations: cssFontVariations(weight, 100, 16),
    });
    const builder = ck.ParagraphBuilder.MakeFromFontCollection(
      new ck.ParagraphStyle({ textStyle }),
      collection,
    );
    builder.pushStyle(textStyle);
    builder.addText(text);
    const paragraph = builder.build();
    try {
      paragraph.layout(1000);
      expect(document.fonts.check(`${weight} 16px "${face.family}"`)).toBe(
        true,
      );
      expect(
        Math.abs(
          span.getBoundingClientRect().width - paragraph.getMaxIntrinsicWidth(),
        ),
      ).toBeLessThan(0.5);
      const override = "monospace";
      span.style.fontFamily = override;
      expect(getComputedStyle(span).fontFamily).toBe(override);
      expect(
        Math.abs(
          span.getBoundingClientRect().width - paragraph.getMaxIntrinsicWidth(),
        ),
      ).toBeGreaterThan(5);
      span.style.fontFamily = `"${face.family}"`;
      expect(
        Math.abs(
          span.getBoundingClientRect().width - paragraph.getMaxIntrinsicWidth(),
        ),
      ).toBeLessThan(0.5);
    } finally {
      span.remove();
      paragraph.delete();
      builder.delete();
      collection.delete();
      provider.delete();
    }
  },
);
