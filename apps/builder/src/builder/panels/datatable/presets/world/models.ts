/** ADR-355 — the business models that are ready, in the order of the work (docs/PRODUCT.md). */
import { COMMON } from "./common";
import { FINANCE } from "./finance";
import { INVENTORY } from "./inventory";
import { OPERATIONS } from "./operations";
import { PRODUCTION } from "./production";
import { PURCHASING } from "./purchasing";
import { REQUESTS } from "./requests";
import { SALES } from "./sales";
import type { SampleIndustryId, SampleModel } from "./types";
import { WORKFORCE } from "./workforce";

export const SAMPLE_MODELS: readonly SampleModel[] = [
  WORKFORCE,
  REQUESTS,
  PURCHASING,
  PRODUCTION,
  INVENTORY,
  SALES,
  OPERATIONS,
  FINANCE,
  COMMON,
];

/** The models an industry has (breakdown §3.5). */
export const sampleModelsOf = (industry: SampleIndustryId) =>
  SAMPLE_MODELS.filter((model) => model.industries.includes(industry));
