/**
 * ADR-345 Phase 2 (2c) — the one place a theme's design system set is installed. A set switch is
 * three things changed together: the active set (`setActiveDesignSystem` — rule reads), the token
 * maps (`installThemeMaps` — Canvas paint · layout · library token reads) and the graph's code
 * library (`replaceCodeLibrary` — the rule references and pixels a library froze). A theme's
 * `install` calls this, so the workspace's open · step · rollback · system appearance paths and the
 * Preview's snapshot · delta paths all switch the three at once; a rollback installs the previous
 * theme, which puts all three back.
 *
 * Invariant (2c): "no theme" is the default set — `installThemeMaps(null)` is paired with the default
 * set here, never installed alone by a switch.
 */
import { setActiveDesignSystem } from "../designSystem/active";
import {
  libraryDesignSystem,
  libraryScope,
  preparedDesignSystemLibrary,
} from "../designSystem/library";
import { SPECTRUM2_DESIGN_SYSTEM } from "../designSystem/spectrum2";
import type { ActiveDesignSystem } from "../designSystem/types";
import type { CatalogGraph } from "../document/graph";
import type { CatalogLibrary } from "../document/types";
import type { ResolvedThemeSnapshot } from "./resolveThemeSnapshot";
import { installThemeMaps } from "./themeMaps";

/** A switch to a set whose library was not prepared (or that did not pass its checks). */
export class DesignSystemNotPreparedError extends Error {
  constructor(readonly designSystem: string) {
    super(
      `[designSystem] ${designSystem} is not prepared — prepare it (checks · library · CSS) before a theme names it`,
    );
    this.name = "DesignSystemNotPreparedError";
  }
}

/** The libraries each graph has read, by set — switching back reads the same library object. */
const graphLibraries = new WeakMap<
  CatalogGraph,
  Map<ActiveDesignSystem, CatalogLibrary>
>();

/** The library `graph` would read for `set`: one it already read, else the prepared one. */
export function designSystemLibraryFor(
  graph: CatalogGraph,
  set: ActiveDesignSystem,
): CatalogLibrary | undefined {
  if (libraryDesignSystem(graph.codeLibrary) === set) return graph.codeLibrary;
  // (ADR-353 — the library of the scope this graph reads: a set changes values, not what is held)
  return (
    graphLibraries.get(graph)?.get(set) ??
    preparedDesignSystemLibrary(set, libraryScope(graph.codeLibrary))
  );
}

/**
 * Install `snapshot` drawn with `set` (`null` snapshot = no theme: the default set's values). When
 * the graph reads another set's library, its library is replaced with `set`'s prepared one first —
 * nothing changes when that throws.
 */
export function installDesignSystemTheme(
  graph: CatalogGraph | undefined,
  set: ActiveDesignSystem,
  snapshot: ResolvedThemeSnapshot | null,
): void {
  if (snapshot === null && set !== SPECTRUM2_DESIGN_SYSTEM)
    throw new Error(
      "[designSystem] no theme is the default set — install a snapshot resolved from this set",
    );
  if (graph) {
    const current = libraryDesignSystem(graph.codeLibrary);
    if (current !== set) {
      const library = designSystemLibraryFor(graph, set);
      if (!library)
        throw new DesignSystemNotPreparedError(`${set.id}@${set.revision}`);
      // (The library the graph read stays its library for that set — the switch back reads it.)
      let read = graphLibraries.get(graph);
      if (!read) graphLibraries.set(graph, (read = new Map()));
      read.set(current, graph.codeLibrary);
      graph.replaceCodeLibrary(library);
    }
  }
  // (ADR-353 — the active set is read with the scope of the library this graph reads)
  setActiveDesignSystem(
    set,
    graph ? libraryScope(graph.codeLibrary)?.key : undefined,
  );
  installThemeMaps(snapshot);
}
