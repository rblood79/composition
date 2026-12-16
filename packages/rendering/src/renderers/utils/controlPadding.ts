/**
 * ADR-295 Phase 3 — an S2 control box's centring paddingY.
 *
 * A size block whose minimum is the S2 control height (`minHeight: "{size.height.<S>}"`) with a token font
 * size and line height centres its line in that height, as S2 does: paddingY = (height − line − border ×
 * 2) / 2, read in the installed maps (desktop for the Canvas; the touch set for the G2 harness's touch
 * arm). The generated CSS writes the same formula over the device variables (`controlPaddingBlock`), and
 * the rule keeps the desktop result as its number paddingY (checked against this at generation).
 */
import type { TokenRef } from "../../types/token.types";
import { tokenToCSSVar } from "../../tokens/tokenResolver";
import { resolveBorderWidthPx, resolveToken } from "./tokenResolver";

type ControlSizeInput = {
  minHeight?: unknown;
  fontSize?: unknown;
  lineHeight?: unknown;
  paddingY?: unknown;
  controlPaddingY?: unknown;
};

/**
 * Whether a size block centres its line in the control height (the structure, not the number — no token
 * is read): the S2 height token as the minimum, token font size and line height, and a stated `center`
 * (`controlPaddingY`) or an inferred one (a number `paddingY`). ADR-348 — the default table's and a
 * replaced rule's state padding (`structure.stateStyles.paddingTop` · `paddingBottom`) is derived for the
 * sizes that do.
 */
export function isCenteredControlSize(size: ControlSizeInput): boolean {
  return (
    size.controlPaddingY !== "explicit" &&
    typeof size.minHeight === "string" &&
    /^\{size\.height\.[A-Z]+\}$/.test(size.minHeight) &&
    (size.controlPaddingY === "center" || typeof size.paddingY === "number") &&
    typeof size.fontSize === "string" &&
    typeof size.lineHeight === "string"
  );
}

/**
 * The centring formula as CSS, over the size's own height · font size · line height tokens and the
 * border's CSS value — one place for the generated size block (`controlPaddingBlock`) and for the derived
 * state padding (`ruleCopies.ts`); `s2ControlPaddingY` is the same value as a number for the Canvas.
 */
export function controlPaddingCss(
  size: { minHeight?: unknown; fontSize?: unknown; lineHeight?: unknown },
  borderCss: string,
): string {
  return `calc((${tokenToCSSVar(size.minHeight as TokenRef)} - ${tokenToCSSVar(size.fontSize as TokenRef)} * ${tokenToCSSVar(size.lineHeight as TokenRef)} - 2 * ${borderCss}) / 2)`;
}

export function s2ControlPaddingY(
  size: {
    minHeight?: unknown;
    fontSize?: unknown;
    lineHeight?: unknown;
    borderWidth?: unknown;
    paddingY?: unknown;
    /** ADR-345 §3.1 — a replaced rule's stated choice (absent = infer from a number paddingY). */
    controlPaddingY?: unknown;
  },
  /**
   * ADR-345 §3.1 — the token reader: the installed maps by default, a candidate set's tokens for the
   * validator (`candidateTokenResolver` — checked before the set is installed).
   */
  resolve: (ref: TokenRef) => unknown = resolveToken,
): number | undefined {
  if (!isCenteredControlSize(size)) return undefined;
  const height = resolve(size.minHeight as TokenRef);
  const line = resolve(size.lineHeight as TokenRef);
  if (typeof height !== "number" || typeof line !== "number") return undefined;
  return (
    (height -
      line -
      resolveBorderWidthPx(size.borderWidth, undefined, resolve) * 2) /
    2
  );
}
