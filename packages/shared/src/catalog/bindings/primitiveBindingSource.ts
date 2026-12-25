/**
 * ADR-353 Phase 4 — where the binding table comes from.
 *
 * Here: the whole table (`primitiveBindingTable.ts`). The Builder, the Preview and the tests read
 * this module.
 *
 * The Publish build swaps this module for `scope/scopedBindingSource.ts` (`vite.publish.config.ts`
 * `publishDefinitionSeams`): a table filled by installing the bindings a document needs. Both
 * modules export the same names (`publishBuild.static.test.ts`).
 */
export {
  PRIMITIVE_BINDINGS,
  primitiveBindingTypes,
} from "./primitiveBindingTable";
