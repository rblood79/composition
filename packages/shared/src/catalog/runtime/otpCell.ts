import { resolveToken } from "@composition/rendering";
import { activeComponentRulesTable } from "../designSystem/active";
import { OTP_CELL } from "../rule/otpInput";

/**
 * The OtpInput's cell metrics (px) — what the active rule's `staticSelectors` state for the control
 * (`[data-otp-control]` height), the row of cells (gap) and a cell (border · radius · font size). The DOM reads
 * them from the generated sheet and the Canvas from here, so a design system set that writes those selectors
 * moves both. An entry the rule leaves out is the default set's (`OTP_CELL`).
 */
export interface OtpCellMetrics {
  readonly height: number;
  readonly gap: number;
  readonly radius: number;
  readonly borderWidth: number;
  readonly fontSize: number;
}

/** A selector's length (`32px` · `var(--spacing-xs)`) as px, or `undefined`. */
function cssPx(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined;
  // (a length ref — `scaledLengthRef(n)`, a design system set's — in the installed maps)
  if (value.startsWith("{length.")) {
    const resolved = Number(resolveToken(value as never));
    return Number.isFinite(resolved) ? resolved : undefined;
  }
  const px = /^(-?\d+(?:\.\d+)?)px$/.exec(value.trim());
  if (px) return Number(px[1]);
  const space = /^var\(--spacing-([a-z0-9]+)\)$/.exec(value.trim());
  if (space) {
    const resolved = Number(resolveToken(`{spacing.${space[1]}}` as never));
    return Number.isFinite(resolved) ? resolved : undefined;
  }
  return undefined;
}

const otpSelectors = () =>
  (
    activeComponentRulesTable().OtpInput as
      | {
          structure?: {
            composition?: {
              staticSelectors?: Record<string, Record<string, unknown>>;
            };
          };
        }
      | undefined
  )?.structure?.composition?.staticSelectors;

/** The control's height as the active rule states it, when that is a length ref (a design system set's). */
export function catalogOtpCellHeightRef(): string | undefined {
  const value = otpSelectors()?.["& [data-otp-control]"]?.height;
  return typeof value === "string" && value.startsWith("{length.")
    ? value
    : undefined;
}

export function catalogOtpCell(): OtpCellMetrics {
  const selectors = otpSelectors();
  return {
    height:
      cssPx(selectors?.["& [data-otp-control]"]?.height) ?? OTP_CELL.height,
    gap:
      cssPx(selectors?.["& [data-otp-cells]"]?.gap) ??
      Number(resolveToken(OTP_CELL.gap)),
    radius:
      cssPx(selectors?.["& [data-otp-cell]"]?.["border-radius"]) ??
      OTP_CELL.radius,
    borderWidth:
      cssPx(selectors?.["& [data-otp-cell]"]?.["border-width"]) ??
      OTP_CELL.borderWidth,
    fontSize:
      cssPx(selectors?.["& [data-otp-cell]"]?.["font-size"]) ??
      OTP_CELL.fontSize,
  };
}
