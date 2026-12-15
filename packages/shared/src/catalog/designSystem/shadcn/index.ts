/**
 * ADR-345 Phase 3 — the first built-in design system set: shadcn/ui (style Vega, React Aria base).
 * Stored form, like a project's set; the Builder registers it (`registerBuilderDesignSystem`) and a
 * theme names it (`designSystem: "shadcn"`).
 */
import { SHADCN_DESIGN_SYSTEM_ID } from "../defaultId";
import type { DesignSystemDefinition } from "../types";
import { SHADCN_RULES } from "./rules";
import { SHADCN_TOKENS } from "./tokens";

export const SHADCN_DESIGN_SYSTEM: DesignSystemDefinition = {
  id: SHADCN_DESIGN_SYSTEM_ID,
  name: "shadcn/ui",
  tokens: SHADCN_TOKENS,
  rules: SHADCN_RULES,
};
