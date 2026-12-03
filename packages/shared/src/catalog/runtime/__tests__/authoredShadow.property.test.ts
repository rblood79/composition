/**
 * 고친 버그를 속성으로 — 작성한 그림자 preset 리터럴은 두 consumer 에서 같은 그림자다 (ADR-298).
 *
 * - 983fab544: Canvas 는 저장된 preset 리터럴을 색 모드의 값으로 되돌렸는데 (`normalizeShadowForTheme`),
 *   Preview DOM (`catalogAuthoredDomStyle`) 은 리터럴 그대로 실어 dark 에서 그림자 알파가 0.24 · 0.08 로
 *   갈렸다. → 어떤 저장 리터럴 (두 테마의 preset · inset 토글 · 임의 CSS) 과 어떤 색 모드에서도
 *   DOM 이 내는 값을 그 모드의 CSS 변수로 풀면 Canvas 가 그리는 값과 같다.
 */
import fc from "fast-check";
import {
  applyShadowInset,
  darkShadows,
  getShadowToken,
  lightShadows,
  normalizeShadowForTheme,
} from "@composition/rendering";
import { describe, expect, it } from "vitest";

import { catalogAuthoredDomStyle } from "../authoredStyle";

const presets = [
  ...Object.values(lightShadows),
  ...Object.values(darkShadows),
] as string[];

/** What a `var(--shadow-*)` reads in a color mode (`theme.css` · `preview-system.css`). */
const resolveVars = (css: string, theme: "light" | "dark") =>
  css.replace(/var\(--shadow-(\w+)\)/g, (_, key: string) =>
    getShadowToken(key as never, theme),
  );

const stored = fc.oneof(
  fc.constantFrom(...presets),
  fc.constantFrom(...presets).map(applyShadowInset),
  fc.constant("none"),
  fc.string(),
  fc
    .tuple(
      fc.integer({ min: -8, max: 8 }),
      fc.integer({ min: 0, max: 24 }),
      fc.integer({ min: 0, max: 100 }),
    )
    .map(([y, blur, a]) => `0px ${y}px ${blur}px rgba(0, 0, 0, ${a / 100})`),
);

describe("authored box-shadow — DOM = Canvas in each color mode (983fab544)", () => {
  it("the DOM value, read in the mode, is the value the Canvas draws in that mode", () => {
    fc.assert(
      fc.property(
        stored,
        fc.constantFrom("light" as const, "dark" as const),
        (boxShadow, theme) => {
          const dom = catalogAuthoredDomStyle({
            visual: { boxShadow },
            fills: undefined,
          } as never).boxShadow as string;
          expect(resolveVars(dom, theme)).toBe(
            normalizeShadowForTheme(boxShadow, theme),
          );
        },
      ),
      { numRuns: 500 },
    );
  });
});
