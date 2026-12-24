/**
 * Border Width Tokens (ADR-227 Phase 3)
 *
 * 테마가 소유하는 border 폭 축. catalog rule 은 `{border.width.none|thin|thick}` 으로만 참조하고
 * 숫자 리터럴을 두지 않는다 (`borderWidthLiteral.static.test.ts` ratchet).
 *
 * CSS 변수 기준 (SSOT: shared-tokens.css):
 *   --border-width-none: 0px · --border-width-thin: 1px · --border-width-thick: 2px ·
 *   --border-width-hairline: 0.5px
 *
 * 이 맵은 활성 테마 설치 (`installThemeSnapshot`) 가 덮어쓴다 — `resolveToken("{border.width.thin}")`
 * 소비자는 항상 현재 테마 값을 읽는다.
 *
 * @packageDocumentation
 */

import type { BorderWidthTokens, TokenRef } from "../types/token.types";

/** ADR-345 — S2 의 원본 값 (고정). 아래 `borderWidth` 맵은 테마 설치가 덮는 사본이고, 기본 디자인 시스템 한 벌은 이것을 읽는다. */
export const S2_BORDER_WIDTH_TOKENS: Readonly<BorderWidthTokens> =
  Object.freeze({
    none: 0,
    thin: 1,
    thick: 2,
    // The RAC reference theme's 0.5px dividers (`ListBox.css` — the list, its item lines, a section
    // header — 2026-10-13).
    hairline: 0.5,
  });

export const borderWidth: BorderWidthTokens = { ...S2_BORDER_WIDTH_TOKENS };

/** rule 이 `borderWidth` 를 생략했을 때 두 leg 가 같이 쓰는 기본 폭 토큰 (종전 리터럴 `?? 1`). */
export const DEFAULT_BORDER_WIDTH_TOKEN: TokenRef = "{border.width.thin}";

export function getBorderWidthToken(name: keyof BorderWidthTokens): number {
  return borderWidth[name];
}

/**
 * The device pixel ratio the Canvas snaps border widths to — the window the Builder draws in
 * (`setBorderSnapRatio`, the same ratio the layout engine snaps with). Unset = no snap (a realm
 * that never sets it — the Preview iframe, publish, tests — keeps the authored width).
 */
let borderSnapRatio: number | undefined;

export function setBorderSnapRatio(dpr: number | undefined): void {
  borderSnapRatio =
    dpr !== undefined && Number.isFinite(dpr) && dpr > 0 ? dpr : undefined;
}

/** The ratio the Canvas snaps boxes · border widths to (`setBorderSnapRatio`); unset = no snap. */
export function boxSnapRatio(): number | undefined {
  return borderSnapRatio;
}

/**
 * A device px place as Blink rounds a `LayoutUnit` (`LayoutUnit::Round` — 1/64 px steps, a half goes
 * up): a float a hair under a half (7.25 css px summed as 7.2499995) rounds as its layout value does.
 */
function roundDevicePx(device: number): number {
  return Math.floor(Math.round(device * 64) / 64 + 0.5);
}

/**
 * A box edge's painted place — Blink paints a box's background · border on its pixel-snapped rect
 * (`ToPixelSnappedRect`: each edge rounded to a device px, so the width is the rounded far edge
 * minus the rounded near one). With the ratio the borders snap to: a 1px line at 691.857 stands at
 * 692 on a 2x screen, sharp — unsnapped, the Canvas spread it over two device px (a Gantt's date
 * lines, 2026-12-24). Unset ratio = as given.
 *
 * `origin` is where the coordinate's own origin stands on the page (css px): Blink rounds the place
 * on the page, not inside the box — an edge 6.25 into a box at 7.25 is at 13.5 (27 device px at 2x),
 * while the two rounded apart give 28. The result is still in the coordinate's own origin.
 */
export function snapBoxEdge(px: number, origin = 0): number {
  return borderSnapRatio === undefined
    ? px
    : roundDevicePx((origin + px) * borderSnapRatio) / borderSnapRatio - origin;
}

/** A box's rect with each edge on the device px grid (`snapBoxEdge`). */
export function snapBoxRect<
  T extends { x: number; y: number; width: number; height: number },
>(rect: T, originX = 0, originY = 0): T {
  const x = snapBoxEdge(rect.x, originX);
  const y = snapBoxEdge(rect.y, originY);
  return {
    ...rect,
    x,
    y,
    width: snapBoxEdge(rect.x + rect.width, originX) - x,
    height: snapBoxEdge(rect.y + rect.height, originY) - y,
  };
}

/**
 * A border width's used value — Blink `StyleBuilderConverter::ClampLineWidth`
 * (style_builder_converter.cc:1970): in device px, 0 < w < 1 → 1, else floor. The layout engine
 * snaps the same way (`snap_line_width`), so the drawn border fills the box the engine laid out
 * (a 0.5px hairline is 1px at DPR 1 — the Preview's width). Idempotent.
 */
export function snapBorderWidth(px: number): number {
  return snapBorderWidthAt(px, borderSnapRatio);
}

/** `snapBorderWidth` at a given ratio (a composition root's own — the one its engine snaps at). */
export function snapBorderWidthAt(
  px: number,
  ratio: number | undefined,
): number {
  if (ratio === undefined || !(ratio > 0) || !(px > 0)) return px;
  const device = px * ratio;
  // (1e-6: a width already snapped at a fractional ratio reads back a hair under its integer.)
  return Math.max(1, Math.floor(device + 1e-6)) / ratio;
}
