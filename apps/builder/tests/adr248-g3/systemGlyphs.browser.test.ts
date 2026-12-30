/**
 * Text the loaded fonts do not hold (Han, an emoji) and a TokenField's lines, on the Canvas and in the DOM.
 *
 * **Why (2026-12-30)**: CanvasKit reads font files only — it drew its missing-glyph box for 「整備」 and ✅, at a
 * width of its own, and broke the lines elsewhere. A line of one token chip was a px taller than the DOM's,
 * and an empty TokenField lost its line.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { getCanvasKit } from "@/builder/workspace/canvas/skia/initCanvasKit";
import { catalogTextMeasure } from "@/builder/catalogRuntime/textMeasure";
import { DEFAULT_FONT_FEATURES } from "@/builder/workspace/canvas/layout/engines/cssResolver";
import {
  compose,
  fieldDocument,
  installFieldScene,
  mountDom,
  textPixels,
} from "./fieldScene";

beforeAll(async () => {
  // (Chrome picks a Han font by what stands before the character on an English page.)
  document.documentElement.lang = "ko-KR";
  await installFieldScene();
});

const FAMILY = "Pretendard, sans-serif";
function domWidth(text: string, fontSize: number, weight: number): number {
  const span = document.createElement("span");
  span.style.cssText = `position:absolute;white-space:pre;font:${weight} ${fontSize}px ${FAMILY}`;
  // (The Preview's page states them — the Canvas's default.)
  span.style.fontFeatureSettings = DEFAULT_FONT_FEATURES.map(
    ({ name, value }) => `"${name}" ${value}`,
  ).join(", ");
  span.textContent = text;
  document.body.append(span);
  const { width } = span.getBoundingClientRect();
  span.remove();
  return width;
}
const drawn = (text: string, fontSize = 16) => ({
  type: "text" as const,
  x: 0,
  y: 0,
  width: 200,
  height: 40,
  visible: true,
  text: {
    content: text,
    fontFamilies: ["Pretendard"],
    fontSize,
    fontWeight: 400,
    color: Float32Array.of(0, 0, 0, 1),
    paddingLeft: 0,
    paddingTop: 4,
    maxWidth: 200,
    lineHeight: fontSize * 1.5,
    locale: "ko-KR",
  },
});

describe("characters no loaded font has", () => {
  it.each([
    ["整備案内", 16, 400],
    ["설정 文書 documentation", 14, 700],
    ["완료 ✅ 배포 🚀", 14, 400],
    ["가족 👨‍👩‍👧 🇰🇷 1️⃣ 12", 16, 400],
    ["ภาษาไทย ① ★", 16, 400],
  ])(
    "「%s」 is as wide as in the DOM (%i px, %i)",
    (text, fontSize, weight) => {
      const size = catalogTextMeasure(text, {
        fontFamily: FAMILY,
        fontSize,
        fontWeight: weight,
        lineHeight: 1.5,
        locale: "ko-KR",
      });
      expect(size.exactWidth!).toBeCloseTo(domWidth(text, fontSize, weight), 0);
    },
  );

  // (The browser sizes an emoji by its device px: 1.29 em at 14, 1 em from 24 on — on a 2x screen a
  //  16px text's is the 32px one, halved.)
  it("an emoji on a 2x screen", () => {
    const own = Object.getOwnPropertyDescriptor(
      globalThis,
      "devicePixelRatio",
    )!;
    Object.defineProperty(globalThis, "devicePixelRatio", {
      configurable: true,
      value: 2,
    });
    try {
      const size = catalogTextMeasure("😀 🚀 👍🏽", {
        fontFamily: FAMILY,
        fontSize: 16,
        fontWeight: 400,
        lineHeight: 1.5,
        locale: "ko-KR",
      });
      expect(size.exactWidth!).toBeCloseTo(
        domWidth("😀 🚀 👍🏽", 32, 400) / 2,
        0,
      );
    } finally {
      Object.defineProperty(globalThis, "devicePixelRatio", own);
    }
  });

  it("each is its own glyph — not one box for all", () => {
    const surface = getCanvasKit().MakeSurface(200, 40)!;
    try {
      const [a, b, again] = ["整", "備", "整"].map((text) =>
        textPixels(surface, drawn(text)),
      );
      const differing = (x: Uint8Array, y: Uint8Array) =>
        x.filter((value, i) => Math.abs(value - y[i]!) > 60).length;
      expect(a!.some((value) => value > 0)).toBe(true);
      expect(differing(a!, b!)).toBeGreaterThan(20);
      expect(differing(a!, again!)).toBe(0);
    } finally {
      surface.delete();
    }
  });
});

describe("a TokenField's height", () => {
  it.each([
    ["chips alone on their lines", "#alpha #beta #gamma @delta", "90px"],
    ["words between chips", "Hello @person check #release today", "90px"],
    ["no text", "", "200px"],
  ])("%s", (_, value, width) => {
    const root = compose(fieldDocument("TokenField", { value }, width, 1200));
    const top = root.recordsOfSource("project:node:subject" as never)[0]!;
    const canvas = root.getGeometry([top]).get(top)!.height;
    const mounted = mountDom(root, top);
    try {
      const element = document.querySelector(
        `[data-catalog-id="${CSS.escape(top)}"]`,
      )!;
      expect(canvas).toBeCloseTo(element.getBoundingClientRect().height, 0);
    } finally {
      mounted.unmount();
    }
  });
});
