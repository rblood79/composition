/**
 * ADR-345 Phase 3 — the shadcn/ui (Vega, `aria-vega`) set's base tokens.
 *
 * Every value comes from the source fixture (`source/`) through Tailwind's scale — the gate
 * `adr345ShadcnSet.test.ts` reads both and compares. What the source does not state stays the
 * default set's (typography steps · spacing names · border widths · shadows): the set changes the
 * shapes Vega changes, nothing else (user decision 6: colours are the theme's, shared by every set).
 */
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import type { DesignSystemTokens } from "../types";

const base = SPECTRUM2_DESIGN_SYSTEM.tokens;

export const SHADCN_TOKENS: DesignSystemTokens = {
  ...JSON.parse(JSON.stringify(base)),
  radius: {
    none: 0,
    xs: 2,
    // `--radius: 0.625rem` × 0.6 · 0.8 · 1 · 1.4 · 1.8 (docs/theming — `source/tailwind.ts`)
    sm: 6,
    md: 8,
    lg: 10,
    xl: 14,
    "2xl": 18,
    full: 9999,
    // controls: Vega's `rounded-md` on every size (xs · sm: `min(--radius-md, 8px | 10px)` = 8)
    "control-xs": 8,
    "control-s": 8,
    "control-m": 8,
    "control-l": 8,
    "control-xl": 8,
    // the small control boxes (Checkbox `rounded-[4px]`)
    "control-sm-s": 4,
    "control-sm-m": 4,
    "control-sm-l": 4,
    "control-sm-xl": 4,
  },
  // Button `h-6 · h-8 · h-9 · h-10` (XL has no source — one Tailwind step above L)
  controlHeight: { XS: 24, S: 32, M: 36, L: 40, XL: 44 },
  // `size-3` on the xs button, `size-4` otherwise (XL: no source)
  iconSize: { XS: 12, S: 16, M: 16, L: 16, XL: 20 },
};
