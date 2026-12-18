import { resolveToken } from "@composition/rendering";
import {
  OTP_CODE_LENGTH,
  OTP_DEFAULT_CONTROL_WIDTH,
} from "../document/otpInput";
import { OTP_CELL } from "../rule/otpInput";
import type { CatalogConsumerNode } from "./compositionRoot";

export function catalogOtpInputLayout(
  node: Pick<
    CatalogConsumerNode,
    "derivedProps" | "visual" | "sizing" | "fillSizing"
  >,
): { width: string } | undefined {
  const length = node.derivedProps?._otpLength;
  if (
    typeof length !== "number" ||
    length === OTP_CODE_LENGTH ||
    node.visual.width !== OTP_DEFAULT_CONTROL_WIDTH ||
    node.sizing.width != null ||
    node.fillSizing?.width
  )
    return undefined;
  const gap = Number(resolveToken(OTP_CELL.gap));
  return { width: `${length * OTP_CELL.height + (length - 1) * gap}px` };
}
