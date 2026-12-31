import type { Shape } from "@composition/rendering";
import {
  catalogOtpCells,
  OTP_CODE_LENGTH,
} from "../../../../../packages/shared/src/catalog/document/otpInput";
import { OTP_CELL } from "../../../../../packages/shared/src/catalog/rule/otpInput";
import { catalogOtpCell } from "../../../../../packages/shared/src/catalog/runtime/otpCell";

export function catalogOtpInputShapes(
  rect: { width: number; height: number },
  code: string,
  disabled: boolean,
  length = OTP_CODE_LENGTH,
): Shape[] {
  const digits = catalogOtpCells(code, length);
  const metrics = catalogOtpCell();
  const gap = metrics.gap;
  const width = (rect.width - gap * (digits.length - 1)) / digits.length;
  if (width <= metrics.borderWidth || rect.height <= metrics.borderWidth)
    return [];

  return digits.flatMap((digit, index) => {
    const x = index * (width + gap);
    const cell: Shape = {
      type: "border",
      x,
      y: 0,
      width,
      height: rect.height,
      radius: metrics.radius,
      color: disabled ? OTP_CELL.disabledBorderColor : OTP_CELL.borderColor,
      borderWidth: metrics.borderWidth,
      part: "cell",
    };
    if (!digit) return [cell];
    return [
      cell,
      {
        type: "text",
        text: digit,
        x,
        y: rect.height / 2,
        maxWidth: width,
        fontSize: metrics.fontSize,
        fontFamily: OTP_CELL.fontFamily,
        align: "center",
        baseline: "middle",
        fill: disabled ? OTP_CELL.disabledColor : OTP_CELL.color,
      },
    ];
  });
}
