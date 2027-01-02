import { setLibraryDefault } from "../../../../../packages/shared/src/catalog/commands";
import {
  composeCommands,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import {
  originKeyOfCopyRoot,
  projectOverrideOf,
} from "../../../../../packages/shared/src/catalog/document/originRootDefaults";
import type {
  CatalogReader,
  LibraryDefinitionId,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogOperation } from "../../../../../packages/shared/src/catalog/transactions/transaction";
import { LIBRARY_COMPONENT_PAGE } from "../../../../../packages/shared/src/catalog/document/componentPages";

/**
 * ADR-248 4e (user 2026-10-01 · 2026-10-05): the built-in component origins on the Components
 * page (`componentsPage` — derived graph view entries: never saved, exported or indexed). A
 * sample's own props and styles are the project's override of its origin (the root defaults
 * every instance shows), so the panels read and reset them as own values. Edits are root only
 * (user decision): a command's prop and base style writes on a sample become that origin's
 * project defaults (`setLibraryDefault`); anything else on the page — a sample's children,
 * sizing, layout, breakpoint layers, fills, the instances beside it, the page's own frames — is refused.
 */
import {
  COMPONENT_PAGE_VIEWS,
  COMPONENTS_VIEW,
  PROJECT_COMPONENTS_VIEW,
  PROJECT_ORIGIN_VIEW_NODE,
  componentsViewOfRoot,
  componentsViewRoot,
  isComponentsViewRoot,
  isProjectComponentsView,
  projectComponentCardId,
  projectComponentOriginCellId,
  isProjectComponentOriginCell,
  ORIGIN_VIEW_NODE,
  isComponentsView,
  isLibraryOrigin,
  isPageCard,
  isThemeSample,
  originCardId,
  originInstanceId,
  originOfPageInstance,
  isPageInstance,
  isComponentPageNode,
  originOfSample,
  originSampleId,
  themeSampleId,
  componentPageNodeId,
} from "./originViewNode";

export {
  COMPONENT_PAGE_VIEWS,
  COMPONENTS_VIEW,
  PROJECT_COMPONENTS_VIEW,
  PROJECT_ORIGIN_VIEW_NODE,
  componentsViewOfRoot,
  componentsViewRoot,
  isComponentsViewRoot,
  isProjectComponentsView,
  projectComponentCardId,
  projectComponentOriginCellId,
  isProjectComponentOriginCell,
  ORIGIN_VIEW_NODE,
  isComponentsView,
  isLibraryOrigin,
  isPageCard,
  isThemeSample,
  originCardId,
  originInstanceId,
  originOfPageInstance,
  isPageInstance,
  isComponentPageNode,
  originOfSample,
  originSampleId,
  themeSampleId,
  componentPageNodeId,
};

/**
 * A declared slot that draws content of its own while it holds nothing — its own text (a Select's
 * value slot shows the placeholder: S2 `renderValue` unset). The Library card neither boxes nor
 * hatches it as an empty place (user 2026-11-27).
 */
export const catalogSlotDrawsOwnContent = (
  props: Readonly<Record<string, unknown>> | undefined,
): boolean =>
  typeof props?.children === "string" && props.children.trim() !== "";

/** The origin a Components page node is the editable sample of. */
export const originOfEditableSample = originOfSample;

/**
 * An edit the Components page does not take: `ORIGIN_ROOT_ONLY` — a sample takes its root props ·
 * styles only; `LIBRARY_LOCKED` — the Library is locked (ADR-282: unlocking it lets the edit run).
 */
export class CatalogOriginEditError extends Error {
  constructor(
    readonly code: "ORIGIN_ROOT_ONLY" | "LIBRARY_LOCKED" = "ORIGIN_ROOT_ONLY",
  ) {
    super(code);
    this.name = "CatalogOriginEditError";
  }
}

/** A library origin's display name: its type (`Button`). */
export function catalogDefinitionTitle(
  graph: CatalogReader,
  definitionId: LibraryDefinitionId,
): string {
  // The origin's own name (`FieldButton`), not its template root's type (`Button`).
  const name = graph.library.definitions.get(definitionId)?.name;
  if (name) return name;
  try {
    return definitionTypeName(graph, definitionId);
  } catch {
    return definitionId;
  }
}

/** The project override of a library definition, if any. */
export function catalogOriginOverride(
  graph: CatalogReader,
  definitionId: LibraryDefinitionId,
) {
  const project = graph.getEntry(graph.projectId);
  if (project?.kind !== "project") return undefined;
  for (const id of project.overrideIds) {
    const entry = graph.getEntry(id);
    if (entry?.kind === "definitionOverride" && entry.targetId === definitionId)
      return entry;
  }
  return undefined;
}

/** An unlocked origin's copy node an operation writes (its owner chain reaches an override). */
const forkNodeOf = (reader: CatalogReader, op: CatalogOperation) => {
  const id = op.kind === "put" ? op.entry.id : "id" in op ? op.id : undefined;
  if (id === undefined || !id.startsWith("project:node:")) return undefined;
  const seen = new Set<string>();
  for (
    let cursor: string | undefined = id;
    cursor && !seen.has(cursor);
    cursor = reader.ownerOf(cursor)
  ) {
    seen.add(cursor);
    const owner = reader.getEntry(cursor);
    if (owner?.kind === "definitionOverride") return id;
    if (owner && owner.kind !== "node") return undefined;
  }
  return undefined;
};

/**
 * A Library page node an operation writes — a node the stored Library page owns (its body, cards,
 * lines, captions, instances: ADR-282 Phase 3) or the page itself.
 */
const libraryPageNodeOf = (reader: CatalogReader, op: CatalogOperation) => {
  const id = op.kind === "put" ? op.entry.id : "id" in op ? op.id : undefined;
  if (id === undefined) return undefined;
  const seen = new Set<string>();
  for (
    let cursor: string | undefined = id;
    cursor && !seen.has(cursor);
    cursor = reader.ownerOf(cursor)
  ) {
    if (cursor === LIBRARY_COMPONENT_PAGE) return id;
    seen.add(cursor);
  }
  return undefined;
};

/** The Components page node an operation writes (`undefined` = a document entry). */
const pageNodeOf = (graph: CatalogGraph, op: CatalogOperation) => {
  const id = op.kind === "put" ? op.entry.id : "id" in op ? op.id : undefined;
  return id !== undefined && graph.isViewEntry(id) ? id : undefined;
};

/**
 * A command on the Components page: its writes on an origin's sample as that origin's project
 * defaults. Commands that do not touch the page run as they are.
 */
export function catalogOriginEditCommand(
  graph: CatalogGraph,
  command: CatalogCommand,
  newId: NewId,
  /**
   * ADR-282: the Library is locked — nothing on its page takes an edit (user 2026-10-25
   * 「library 잠금해제 하지 않아도 수정 가능하다」): an origin's sample (its root defaults too),
   * an unlocked origin's copy (a node its override owns), the page's own nodes.
   */
  libraryLocked = false,
): CatalogCommand {
  return (reader) => {
    const planned = command(reader);
    // (A default write puts an unlocked origin's copy root back to the library's value itself —
    //  `copyRootRestore`, ADR-359 Phase 2: that op is part of the default, not an edit of the copy.
    //  Read as one it wrote the old value back over the default the user just wrote.)
    const defaults = new Set(
      planned.ops.flatMap((op) =>
        op.kind === "patchDefinitionOverride" && op.scope === "defaults"
          ? [`${op.id} ${op.key}`]
          : [],
      ),
    );
    const restores = (op: CatalogOperation) => {
      if (op.kind !== "patchNodeProp" || !defaults.size) return false;
      const fork = reader.definitionOfTemplateRoot(op.id);
      const override = fork && projectOverrideOf(reader, fork);
      return !!override && defaults.has(`${override.id} ${op.key}`);
    };
    if (
      libraryLocked &&
      planned.ops.some(
        (op) =>
          !restores(op) &&
          (forkNodeOf(reader, op) ||
            pageNodeOf(graph, op) ||
            libraryPageNodeOf(reader, op)),
      )
    )
      throw new CatalogOriginEditError("LIBRARY_LOCKED");
    const writes: CatalogCommand[] = [];
    const rest: CatalogOperation[] = [];
    for (const op of planned.ops) {
      if (restores(op)) {
        rest.push(op);
        continue;
      }
      const pageNode = pageNodeOf(graph, op);
      // (An unlocked origin's copy root: a key the origin takes is the origin's default, so the root
      //  and every part bound to it read the one value — ADR-359 Phase 2. The copy's own fields
      //  stay the template's.)
      const fork =
        op.kind === "patchNodeProp"
          ? reader.definitionOfTemplateRoot(op.id)
          : undefined;
      const definitionId =
        op.kind === "patchNodeProp" &&
        originKeyOfCopyRoot(reader.library, fork, op.key)
          ? fork
          : originOfEditableSample(pageNode);
      if (!pageNode && !definitionId) {
        rest.push(op);
        continue;
      }
      if (!definitionId) throw new CatalogOriginEditError();
      if (op.kind === "patchNodeProp")
        writes.push(
          setLibraryDefault({
            definitionId,
            scope: "defaults",
            key: op.key,
            write: op.write,
            newId,
          }),
        );
      else if (op.kind === "patchNodeVisual" && !op.breakpoint)
        writes.push(
          setLibraryDefault({
            definitionId,
            scope: "visual",
            key: op.key,
            write: op.write,
            newId,
          }),
        );
      else throw new CatalogOriginEditError("ORIGIN_ROOT_ONLY");
    }
    if (!writes.length) return planned;
    // One transaction: each default write reads the override the previous one created.
    return composeCommands(graph, planned.label, [
      ...(rest.length ? [() => ({ label: planned.label, ops: rest })] : []),
      ...writes,
    ]);
  };
}
