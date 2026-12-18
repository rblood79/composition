import {
  OTP_CODE_LENGTH,
  OTP_DEFAULT_CONTROL_WIDTH,
} from "../document/otpInput";
import { catalogOtpCell } from "./otpCell";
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
  const width =
    length !== OTP_CODE_LENGTH &&
    node.visual.width === OTP_DEFAULT_CONTROL_WIDTH &&
    node.sizing.width == null &&
    !node.fillSizing?.width
      ? `${length * cell.height + (length - 1) * cell.gap}px`
      : undefined;
  if (width === undefined && height === undefined) return undefined;
  return { ...(width ? { width } : {}), ...(height ? { height } : {}) };
}
