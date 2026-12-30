/**
 * Whether this build lays a composition root out with the layout engine at all.
 *
 * Here: yes — the Builder's Canvas does. (A root whose engine is `NullLayoutEngine`, the Preview's, still
 * makes no engine tree: `CatalogCompositionRoot` `drawsDomOnly`.)
 *
 * The Publish build swaps this module for `scope/domOnlyRootLayoutSource.ts` (`vite.publishDefinitions.ts`):
 * it draws DOM the browser lays out, so the code that measures and settles for the engine leaves the bundle.
 */
export const ROOT_LAYS_OUT: boolean = true;
