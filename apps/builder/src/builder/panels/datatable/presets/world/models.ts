/** ADR-355 — the business models that are ready, in the order of the work (docs/PRODUCT.md). */
import { INVENTORY } from "./inventory";
import { OPERATIONS } from "./operations";
import type { SampleModel } from "./types";
import { WORKFORCE } from "./workforce";

export const SAMPLE_MODELS: readonly SampleModel[] = [
  WORKFORCE,
  INVENTORY,
  OPERATIONS,
];
