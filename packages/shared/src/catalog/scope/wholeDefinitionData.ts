/**
 * ADR-353 Phase 3 — the whole definition data as one module: the build-time rule table, the
 * binding table and the generated origin library. A Publish document that needs most of it (or a file with a stored design
 * system set) receives this chunk instead of its own bundles, and installs it into the two seams'
 * Publish bodies (`scopedRuleTableSource.ts` · `scopedOriginLibrarySource.ts`).
 */
export { PRIMITIVE_BINDINGS } from "../bindings/primitiveBindingTable";
export { COMPONENT_RULES_TABLE } from "../generated/componentRulesTable";
export {
  REUSABLE_ORIGIN_DEFINITIONS,
  REUSABLE_ORIGIN_TEMPLATES,
} from "../document/generated/reusableOriginLibrary";
