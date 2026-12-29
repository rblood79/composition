import { tokenToCSSVar } from "@composition/rendering";
import type { ComponentRule } from "../../types/catalog-style.types";
import { catalogCssFontFamily } from "../runtime/fontDefaults";
import { colorTokenToCss } from "../resolvers/colorTokenToCss";

export const OTP_CELL = {
  gap: "{spacing.xs}",
  radius: 6,
  borderWidth: 1,
  borderColor: "{color.neutral-outline}",
  disabledBorderColor: "{color.border-disabled}",
  color: "{color.neutral-content}",
  disabledColor: "{color.disabled-content}",
  fontFamily: "monospace",
  fontSize: 16,
  height: 32,
} as const;

export const OTP_INPUT_RULE: ComponentRule = {
  defaultSize: "M",
  defaultVariant: "default",
  sizes: { M: { height: 0 } },
  variants: { default: { paint: {} } },
  structure: {
    archetype: "default",
    element: "div",
    composition: {
      delegation: [],
      layout: "flex-column",
      gap: "var(--spacing-xs)",
      containerStyles: { width: "fit-content", gap: "var(--spacing-xs)" },
      staticSelectors: {
        "& [data-otp-control]": {
          position: "relative",
          direction: "ltr",
          // the cells' row height — the control's own (the origin template states no height; the Canvas reads this
          //   same selector, `runtime/otpCell.ts`)
          height: `${OTP_CELL.height}px`,
        },
        "& [data-otp-cells]": {
          display: "flex",
          height: "100%",
          gap: tokenToCSSVar(OTP_CELL.gap),
        },
        "& [data-otp-cell]": {
          display: "grid",
          position: "relative",
          flex: "1 1 0",
          "min-width": "0",
          "place-items": "center",
          "box-sizing": "border-box",
          "border-style": "solid",
          "border-width": `${OTP_CELL.borderWidth}px`,
          "border-radius": `${OTP_CELL.radius}px`,
          "border-color": colorTokenToCss(OTP_CELL.borderColor),
          color: colorTokenToCss(OTP_CELL.color),
          "font-family": catalogCssFontFamily(OTP_CELL.fontFamily),
          "font-size": `${OTP_CELL.fontSize}px`,
        },
        "& [data-otp-active]": {
          "border-color": "var(--focus-ring)",
        },
        "& [data-otp-caret]::after": {
          content: '""',
          position: "absolute",
          width: "1px",
          height: "1em",
          background: "currentColor",
          left: "50%",
          top: "50%",
          transform: "translateY(-50%)",
        },
        "& [data-otp-control] > input.react-aria-Input": {
          position: "absolute",
          inset: "0",
          width: "100%",
          height: "100%",
          opacity: "0",
        },
        "& [data-otp-control]:focus-within [data-otp-cells]": {
          outline: "var(--focus-ring-width) solid var(--focus-ring)",
          "outline-offset": "var(--focus-ring-offset)",
          "border-radius": `${OTP_CELL.radius}px`,
        },
        "&[data-disabled] [data-otp-cell]": {
          color: colorTokenToCss(OTP_CELL.disabledColor),
          "border-color": colorTokenToCss(OTP_CELL.disabledBorderColor),
        },
      },
    },
  },
};
