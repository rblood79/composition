/**
 * ADR-345 — a design system set: the D3 values (tokens) and shapes (component rules) a project's
 * theme points at. D1 (RAC DOM · ARIA) and D2 (S2 prop names) stay the same in every set.
 *
 * The stored form (`DesignSystemDefinition`) is the source of truth — JSON, with relative lengths
 * kept as expressions. The runtime form (`ActiveDesignSystem`) is made from it and is never
 * serialized. S2 is the default set (`spectrum2.ts`); a missing type in another set is the default's.
 */
import type { ComponentRulesTable } from "../../types/catalog-style.types";

/** A relative length kept as its expression in the stored form (`ruleLength.ts` forms). */
export interface StoredLengthForm {
  readonly form: "ofHeight" | "scaled" | "center" | "em";
  readonly [key: string]: unknown;
}

/** A length slot of a stored rule — a px number or a relative length expression. */
export type StoredLength = number | { readonly $length: StoredLengthForm };

/**
 * A component rule in the stored form. Its slots are those of `ComponentRule` with lengths as
 * `StoredLength`; `validateDesignSystem` (Phase 2) walks the declared slots and rejects any other.
 */
export type StoredComponentRule = Readonly<Record<string, unknown>>;

/** The base token tables of a set — the starting values of a theme's seed. */
export interface DesignSystemTokens {
  /** sm · md · lg · xl · full and the control steps (px). */
  readonly radius: Readonly<Record<string, number>>;
  /** Font size step formula: `round(base × ratio^step)`; `steps` = token name → step. */
  readonly typography: {
    readonly base: number;
    readonly ratio: number;
    readonly steps: Readonly<Record<string, number>>;
  };
  /** Control height steps XS … XL (desktop px). */
  readonly controlHeight: Readonly<Record<string, number>>;
  /** Icon steps XS … XL (desktop px). */
  readonly iconSize: Readonly<Record<string, number>>;
  /** `{spacing.*}` (px) — the DOM writes it as rem at a 16px root (`--spacing-*`). */
  readonly spacing: Readonly<Record<string, number>>;
  /** `{border.width.*}` (px). */
  readonly borderWidth: Readonly<Record<string, number>>;
  readonly shadows: {
    readonly light: Readonly<Record<string, string>>;
    readonly dark: Readonly<Record<string, string>>;
  };
  /** The touch device set. Omitted = S2's (`scale` 1.25 · text base 17 — ADR-345 user decision 2). */
  readonly devices?: {
    readonly touch?: { readonly scale: number; readonly fontBase: number };
  };
}

/** The stored form — built-in sets and project-stored sets share it. */
export interface DesignSystemDefinition {
  readonly id: string;
  readonly name: string;
  readonly tokens: DesignSystemTokens;
  /** Whole-type replacements. A type missing here is the default set's. */
  readonly rules: Readonly<Record<string, StoredComponentRule>>;
}

/** A (foreground · background · state) pair the validator took from the final table (V5). */
export interface ContrastPair {
  readonly type: string;
  readonly state: string;
  readonly foreground: string;
  readonly background: string;
}

/** The runtime form. Not serialized. */
export interface ActiveDesignSystem {
  readonly id: string;
  /** Rises when a project-stored set's content changes — library and sheet caches key on it. */
  readonly revision: number;
  readonly tokens: DesignSystemTokens;
  /** The final table: the default set plus the replacements (relative lengths stay getters). */
  readonly table: Readonly<ComponentRulesTable>;
  /** The types the set replaced (empty for the default set) — the generator writes their declared zeros. */
  readonly replacedTypes: ReadonlySet<string>;
  readonly contrastPairs: readonly ContrastPair[];
}
