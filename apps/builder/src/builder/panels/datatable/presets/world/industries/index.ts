/** ADR-355 — the industries whose world is made (사용자 결정 10 — 방위산업 · 제조업 먼저). */
import type { SampleIndustryId } from "../types";
import type { SampleContent } from "./content";
import { DEFENSE } from "./defense";
import { MANUFACTURING } from "./manufacturing";

const CONTENT: Partial<Record<SampleIndustryId, SampleContent>> = {
  defense: DEFENSE,
  manufacturing: MANUFACTURING,
};
export const SAMPLE_READY_INDUSTRIES = Object.keys(
  CONTENT,
) as readonly SampleIndustryId[];

export function sampleContent(industry: SampleIndustryId): SampleContent {
  const content = CONTENT[industry];
  if (!content) throw new Error(`SAMPLE_INDUSTRY_NOT_READY: ${industry}`);
  return content;
}
