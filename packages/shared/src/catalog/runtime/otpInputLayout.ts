import { OTP_DEFAULT_CONTROL_WIDTH } from "../document/otpInput";
import { catalogOtpCell, catalogOtpCellHeightRef } from "./otpCell";
import { catalogDeviceScaledCss } from "./deviceTypography";
import {
  resolveToken,
  ruleLengthCss,
  tokenToCSSVar,
  type TokenRef,
} from "@composition/rendering";
import { OTP_CELL } from "../rule/otpInput";
import { catalogResolvedTokenRef } from "../resolution/resolver";
import type { CatalogConsumerNode } from "./compositionRoot";

/** `{size.height.<S>}` — the S2 control height token. */
const SIZE_HEIGHT_REF = /^\{size\.height\.([A-Z]+)\}$/;

/**
 * The cell's side under the installed maps: a set that states it as a length ref has it in `cell.height` already;
 * the default set's cell is the control's own height — the Input rule's `minHeight` `{size.height.M}` — which
 * a touch device's map grows (the cells stay square, so the row grows with it).
 */
function catalogOtpDeviceCellHeight(
  node: Pick<CatalogConsumerNode, "visual">,
  fallback: number,
): number {
  if (catalogOtpCellHeightRef()) return fallback;
  const minRef = catalogResolvedTokenRef(node.visual, "minHeight");
  if (!minRef || !SIZE_HEIGHT_REF.test(minRef)) return fallback;
  const resolved = Number(resolveToken(minRef as TokenRef));
  return Number.isFinite(resolved) && resolved > 0 ? resolved : fallback;
}

export function catalogOtpInputLayout(
  node: Pick<
    CatalogConsumerNode,
    "derivedProps" | "visual" | "sizing" | "fillSizing"
  >,
): { width?: string; height?: string } | undefined {
  const length = node.derivedProps?._otpLength;
  if (typeof length !== "number") return undefined;
  const cell = catalogOtpCell();
  const cellHeight = catalogOtpDeviceCellHeight(node, cell.height);
  // (the control's height is the rule's `[data-otp-control]` height unless the node authors its own)
  const height =
    node.visual.height == null &&
    node.sizing.height == null &&
    !node.fillSizing?.height
      ? `${cell.height}px`
      : undefined;
  // (the template's width is six cells of the default set — a control still at it takes its own cells' row:
  //  another code length, or a design system set with another cell height · gap)
  const row = length * cellHeight + (length - 1) * cell.gap;
  const width =
    row !== OTP_DEFAULT_CONTROL_WIDTH &&
    node.visual.width === OTP_DEFAULT_CONTROL_WIDTH &&
    node.sizing.width == null &&
    !node.fillSizing?.width
      ? `${row}px`
      : undefined;
  if (width === undefined && height === undefined) return undefined;
  return { ...(width ? { width } : {}), ...(height ? { height } : {}) };
}

/**
 * The DOM's copy of the control's box under a design system set that states the cell's height as a length: that
 * formula, and the control's width by the same device unit (the cells keep their shape on a touch device).
 * An authored height · width stays.
 */
export function catalogOtpDeviceStyle(
  style: { height?: unknown; width?: unknown },
  node: Pick<
    CatalogConsumerNode,
    "derivedProps" | "sizing" | "fillSizing" | "authoredLayout" | "visual"
  >,
): void {
  if (typeof node.derivedProps?._otpLength !== "number") return;
  const own = (key: "width" | "height") =>
    node.sizing[key] != null ||
    !!node.fillSizing?.[key] ||
    node.authoredLayout?.[key] !== undefined;
  const ref = catalogOtpCellHeightRef();
  if (!ref) {
    // (The default set's cell is a fixed 32 — the control's own height: the Input rule's `minHeight`
    //  `{size.height.M}` — the Canvas lays it out at the installed maps' value (the harness's touch arm), the DOM
    //  writes that variable so a touch device grows the row as it grows every control.)
    const minRef = catalogResolvedTokenRef(node.visual, "minHeight");
    const size = minRef ? SIZE_HEIGHT_REF.exec(minRef)?.[1] : undefined;
    if (
      size &&
      !own("height") &&
      Number(resolveToken(minRef as TokenRef)) === catalogOtpCell().height &&
      style.height === `${catalogOtpCell().height}px`
    ) {
      style.height = `var(--catalog-token-size-height-${size})`;
      // (The cells are squares of that height: the row is `length` of them and the gaps — a touch device grows
      //  the height, so the width follows. A width the rule's row does not give is another one: it stays.)
      const length = node.derivedProps._otpLength as number;
      const cell = catalogOtpCell();
      const row = length * cell.height + (length - 1) * cell.gap;
      const width =
        typeof style.width === "number"
          ? style.width
          : Number(/^(\d+(?:\.\d+)?)px$/.exec(String(style.width))?.[1]);
      if (!own("width") && width === row)
        style.width = `calc(${length} * var(--catalog-token-size-height-${size}) + ${length - 1} * ${tokenToCSSVar(OTP_CELL.gap)})`;
    }
    return;
  }
  const height = ruleLengthCss(ref);
  if (!height) return;
  if (!own("height") && style.height === `${catalogOtpCell().height}px`)
    style.height = height;
  if (own("width")) return;
  const width =
    typeof style.width === "number"
      ? style.width
      : /^(\d+(?:\.\d+)?)px$/.exec(String(style.width))?.[1];
  if (width !== undefined) style.width = catalogDeviceScaledCss(Number(width));
}
