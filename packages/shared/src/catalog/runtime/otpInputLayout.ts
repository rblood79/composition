import { OTP_DEFAULT_CONTROL_WIDTH } from "../document/otpInput";
import { catalogOtpCell, catalogOtpCellHeightRef } from "./otpCell";
import { catalogDeviceScaledCss } from "./deviceTypography";
import { ruleLengthCss } from "@composition/rendering";
import type { CatalogConsumerNode } from "./compositionRoot";

export function catalogOtpInputLayout(
  node: Pick<
    CatalogConsumerNode,
    "derivedProps" | "visual" | "sizing" | "fillSizing"
  >,
): { width?: string; height?: string } | undefined {
  const length = node.derivedProps?._otpLength;
  if (typeof length !== "number") return undefined;
  const cell = catalogOtpCell();
  // (the control's height is the rule's `[data-otp-control]` height unless the node authors its own)
  const height =
    node.visual.height == null &&
    node.sizing.height == null &&
    !node.fillSizing?.height
      ? `${cell.height}px`
      : undefined;
  // (the template's width is six cells of the default set — a control still at it takes its own cells' row:
  //  another code length, or a design system set with another cell height · gap)
  const row = length * cell.height + (length - 1) * cell.gap;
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
    "derivedProps" | "sizing" | "fillSizing" | "authoredLayout"
  >,
): void {
  if (typeof node.derivedProps?._otpLength !== "number") return;
  const ref = catalogOtpCellHeightRef();
  const height = ref ? ruleLengthCss(ref) : undefined;
  if (!height) return;
  const own = (key: "width" | "height") =>
    node.sizing[key] != null ||
    !!node.fillSizing?.[key] ||
    node.authoredLayout?.[key] !== undefined;
  if (!own("height") && style.height === `${catalogOtpCell().height}px`)
    style.height = height;
  if (own("width")) return;
  const width =
    typeof style.width === "number"
      ? style.width
      : /^(\d+(?:\.\d+)?)px$/.exec(String(style.width))?.[1];
  if (width !== undefined) style.width = catalogDeviceScaledCss(Number(width));
}
