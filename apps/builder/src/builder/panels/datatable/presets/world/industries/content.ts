/** ADR-355 — what an industry fills in: names over the common ones, and its choices. */
import type { SampleContentOptions, SampleOption, SampleText } from "../types";

export interface SampleContent {
  /**
   * Names over the common ones: `§items` (a table) · `§people.grade` (a field) ·
   * `§items.kind=product` (a choice).
   */
  readonly names: Readonly<Record<string, SampleText>>;
  readonly options: Readonly<
    Record<SampleContentOptions, readonly SampleOption[]>
  >;
}
