/**
 * S2 `centerPadding()` over a box's own line (미뤄 둔 목록 4번 · 사용자 「S2처럼」 2026-12-06): a rule writes a
 * vertical padding as the S2 form `(minHeight − 1lh) / 2` with the rule font's line — a length ref
 * `{length.<minHeight>/2+typography.<font>--line-height*-1/2}` (a Disclosure trigger, `disclosureTriggerVariables`).
 * When the box's line is not that token's (a line height written on it) or its minimum is written (0 too), S2's
 * `1lh` and `self(minHeight)` are the box's own:
 * the Canvas pads by `(minHeight − font × line − borders) / 2` (not below 0 — CSS clamps a calc padding), the DOM
 * by `calc((<minHeight formula> − 1lh − borders) / 2)`, which follows the touch set by itself. A padding the
 * author wrote (its value is not the ref's) keeps winning; a box on the token's line keeps the sheet's.
 */
import {
  resolveToken,
  ruleLengthCss,
  type TokenRef,
} from "@composition/rendering";
import { catalogResolvedTokenRef } from "../resolution/resolver";

const CENTER_REF =
  /^\{length\.(.+)\+typography\.(text-[a-z0-9-]+?)--line-height\*-1\/2\}$/;
const CENTER_KEYS = ["paddingY", "paddingTop", "paddingBottom"] as const;
export type CatalogCenterPaddingKey = (typeof CENTER_KEYS)[number];

export interface CatalogLineCenterPadding {
  /** The Canvas's px. */
  readonly px: number;
  /** The DOM's formula. */
  readonly css: string;
}

export function catalogLineCenterPadding(
  visual: Readonly<Record<string, unknown>>,
  key: CatalogCenterPaddingKey,
  /** The record's px sizes — a minimum the Styles panel wrote (`sizing.minHeight`) is S2's `self(minHeight)`. */
  sizing?: Readonly<Record<string, unknown>>,
): CatalogLineCenterPadding | undefined {
  const ref = catalogResolvedTokenRef(visual, key);
  const match = ref ? CENTER_REF.exec(ref) : null;
  if (!match || resolveToken(ref as TokenRef) !== visual[key]) return undefined;
  const tokenLine = resolveToken(
    `{typography.${match[2]}--line-height}` as TokenRef,
  );
  const fontSize = Number(visual.fontSize);
  const ratio = Number(visual.lineHeight);
  if (typeof tokenLine !== "number" || !(fontSize > 0) || !(ratio > 0))
    return undefined;
  const line = fontSize * ratio;
  const written = sizing?.minHeight;
  // (The rule's minimum on the token's line: the sheet's padding is S2's already.)
  if (typeof written !== "number" && Math.abs(line - tokenLine) < 1e-3)
    return undefined;
  // (The box's minimum: a written px (`sizing` — 0 too) first, else the rule's — its formula only while the
  //  value is still the ref's (a density's `-compact` · `-spacious`, not another's), else its px.)
  const minHeight = Number(
    typeof written === "number" ? written : visual.minHeight,
  );
  if (!Number.isFinite(minHeight) || minHeight < 0) return undefined;
  const minHeightRef =
    typeof written === "number"
      ? undefined
      : catalogResolvedTokenRef(visual, "minHeight");
  const minHeightCss =
    minHeightRef && resolveToken(minHeightRef as TokenRef) === minHeight
      ? ruleLengthCss(minHeightRef)
      : `${minHeight}px`;
  if (!minHeightCss) return undefined;
  const edge = (side: "Top" | "Bottom") =>
    Number(visual[`border${side}Width`] ?? visual.borderWidth) || 0;
  const borders = edge("Top") + edge("Bottom");
  return {
    px: Math.max(0, (minHeight - line - borders) / 2),
    css: `calc((${minHeightCss} - 1lh - ${borders}px) / 2)`,
  };
}

/** The DOM's inline vertical padding of a centered box (after the box's typography is written). */
export function catalogLineCenterPaddingCss(
  style: { paddingTop?: unknown; paddingBottom?: unknown },
  visual: Readonly<Record<string, unknown>>,
  sizing?: Readonly<Record<string, unknown>>,
): void {
  const axis = catalogLineCenterPadding(visual, "paddingY", sizing);
  const top =
    visual.paddingTop !== undefined
      ? catalogLineCenterPadding(visual, "paddingTop", sizing)
      : axis;
  const bottom =
    visual.paddingBottom !== undefined
      ? catalogLineCenterPadding(visual, "paddingBottom", sizing)
      : axis;
  if (top) style.paddingTop = top.css;
  if (bottom) style.paddingBottom = bottom.css;
}
