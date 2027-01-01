/** ADR-355 — the industries whose world is made. */
import type { SampleIndustryId } from "../types";
import type { SampleContent } from "./content";
import { DEFENSE } from "./defense";
import { ENTERPRISE } from "./enterprise";
import { INFRASTRUCTURE } from "./infrastructure";
import { LOGISTICS } from "./logistics";
import { MANUFACTURING } from "./manufacturing";

const CONTENT: Readonly<Record<SampleIndustryId, SampleContent>> = {
  enterprise: ENTERPRISE,
  manufacturing: MANUFACTURING,
  logistics: LOGISTICS,
  infrastructure: INFRASTRUCTURE,
  defense: DEFENSE,
};

export const sampleContent = (industry: SampleIndustryId): SampleContent =>
  CONTENT[industry];
