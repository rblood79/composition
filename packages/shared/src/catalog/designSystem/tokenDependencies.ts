/**
 * ADR-345 §3.1 — the token dependency table: for each base token family of a design system set,
 * where the Canvas reads it (`resolveToken` of a token ref, through the installed maps) and where
 * the DOM reads it (the snapshot's CSS variable). A set's token reaches both consumers through the
 * theme install — the gate `adr345TokenDependencies.static.test.ts` changes every family in a
 * candidate set and reads both sides.
 *
 * Reaches beyond the families (G0 check 3 · 4 — breakdown §2.12): the manual sheets that win with a
 * `var(--spacing-*)` (TreeItem · Calendar cell — `manualBoxRules.ts` ·
 * `skiaPrimitives.ts` read the same step). A toggle's indicator height (`{size.height-sm.*}` —
 * `controlHeightSm`) and a field button's square (`fieldButtonSize`) are families a set may state;
 * `{size.bar.min-width}` stays S2's in every set.
 */
import type { DesignSystemTokens } from "./types";

/** A key of a family, its token ref, and how the two consumers write it. */
interface TokenSample<Value> {
  readonly key: string;
  readonly ref: string;
  /** The DOM variable (Preview · Publish root) and its value for the token's `value`. */
  readonly domVar: string;
  readonly domValue: (value: Value) => string;
}

/** A family the snapshot writes as a length (px), or the shadow family (CSS text — ADR-345 2e). */
export type TokenDependency =
  | {
      readonly family: Exclude<keyof DesignSystemTokens, "shadows">;
      readonly sample: TokenSample<number>;
    }
  | {
      readonly family: "shadows";
      readonly sample: TokenSample<string>;
    };

export const DESIGN_SYSTEM_TOKEN_DEPENDENCIES: readonly TokenDependency[] = [
  {
    family: "spacing",
    sample: {
      key: "md",
      ref: "{spacing.md}",
      domVar: "--spacing-md",
      domValue: (px) => `${px / 16}rem`,
    },
  },
  {
    family: "radius",
    sample: {
      key: "md",
      ref: "{radius.md}",
      domVar: "--catalog-token-radius-md",
      domValue: (px) => `${px}px`,
    },
  },
  {
    family: "controlHeight",
    sample: {
      key: "M",
      ref: "{size.height.M}",
      domVar: "--catalog-token-size-height-M",
      domValue: (px) => `${px}px`,
    },
  },
  {
    family: "iconSize",
    sample: {
      key: "M",
      ref: "{size.icon.M}",
      domVar: "--catalog-token-size-icon-M",
      domValue: (px) => `${px}px`,
    },
  },
  {
    family: "fieldButtonSize",
    sample: {
      key: "M",
      ref: "{size.field-button.M}",
      domVar: "--catalog-token-size-field-button-M",
      domValue: (px) => `${px}px`,
    },
  },
  {
    family: "controlHeightSm",
    sample: {
      key: "M",
      ref: "{size.height-sm.M}",
      domVar: "--catalog-token-size-height-sm-M",
      domValue: (px) => `${px}px`,
    },
  },
  {
    // (step 0 = `base` itself — `round(base × ratio^0)`)
    family: "typography",
    sample: {
      key: "base",
      ref: "{typography.text-sm}",
      domVar: "--catalog-token-text-sm",
      domValue: (px) => `${px}px`,
    },
  },
  {
    family: "borderWidth",
    sample: {
      key: "thin",
      ref: "{border.width.thin}",
      domVar: "--border-width-thin",
      domValue: (px) => `${px}px`,
    },
  },
  {
    // (the light map — the dark one is written beside it; only keys a set changes, the static sheet
    //  holding the default set's)
    family: "shadows",
    sample: {
      key: "md",
      ref: "{shadow.md}",
      domVar: "--shadow-md",
      domValue: (text) => text,
    },
  },
];

/**
 * Families a set names whose change does not reach both consumers yet — each with the reason and the
 * Phase that closes it. The gate fails on a family in neither list.
 */
export const DESIGN_SYSTEM_TOKENS_NOT_REACHING: Readonly<
  Partial<Record<keyof DesignSystemTokens, string>>
> = {
  devices:
    "the touch set is read through the device tokens (`--catalog-token-scale` · touch font base); a set without one takes S2's (user decision 2, 2026-12-14) — Phase 2 checks a set's own touch values on both consumers",
};
