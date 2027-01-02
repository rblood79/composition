import type { CatalogEntry, NodeId } from "../document/types";
import type { CatalogGraph } from "../document/graph";
import {
  CatalogStage,
  type CatalogOperation,
  type CatalogReader,
} from "../transactions/transaction";

/**
 * ADR-248 Phase 4b: one user action as a typed command plan. A command reads the graph through a
 * `CatalogReader` (never a selection store or a document export) and returns the operations of
 * one transaction; `applyCatalogTransaction` checks the invariants and records one history entry.
 */
export interface CatalogCommandPlan {
  label: string;
  ops: readonly CatalogOperation[];
  /** Nodes to select after the commit (a created or moved node, a duplicate). */
  selectAfter?: readonly NodeId[];
  /**
   * ADR-359: every value the step writes is the document's own — moved, copied or resolved from it
   * (duplicate, detach, in-project paste …). A closed list does not judge them as new writes.
   */
  movesValues?: boolean;
}
export type CatalogCommand = (reader: CatalogReader) => CatalogCommandPlan;

/** The command's writes are the document's own values (`CatalogCommandPlan.movesValues`). */
export const movingValues =
  (command: CatalogCommand): CatalogCommand =>
  (reader) => ({ ...command(reader), movesValues: true });

/**
 * Several commands as one transaction (a multi-selection edit, a batch): each command plans
 * against the records the earlier ones staged, and the operations join in order under one label.
 * A command that throws aborts the whole plan; nothing is committed here.
 */
export function composeCommands(
  graph: CatalogGraph,
  label: string,
  commands: readonly CatalogCommand[],
): CatalogCommandPlan {
  const stage = new CatalogStage(graph);
  const ops: CatalogOperation[] = [];
  const selectAfter: NodeId[] = [];
  let movesValues = commands.length > 0;
  for (const command of commands) {
    const plan = command(stage);
    movesValues &&= !!plan.movesValues;
    stage.apply(plan.ops);
    ops.push(...plan.ops);
    if (plan.selectAfter) selectAfter.push(...plan.selectAfter);
  }
  return {
    label,
    ops,
    ...(selectAfter.length ? { selectAfter } : {}),
    ...(movesValues ? { movesValues } : {}),
  };
}

/**
 * A stage over any reader (the committed graph, or a stage a composed command reads): a command
 * that runs several planners in order (ADR-261 Phase 5 — copy a position, then swap it) applies
 * each one's operations here so the next plans against them.
 */
/** `composeCommands` over any reader (a composed command inside another composition). */
export function composeOver(
  reader: CatalogReader,
  label: string,
  commands: readonly CatalogCommand[],
): CatalogCommandPlan {
  const stage = stageOver(reader);
  const ops: CatalogOperation[] = [];
  const selectAfter: NodeId[] = [];
  let movesValues = commands.length > 0;
  for (const command of commands) {
    const plan = command(stage);
    movesValues &&= !!plan.movesValues;
    stage.apply(plan.ops);
    ops.push(...plan.ops);
    if (plan.selectAfter) selectAfter.push(...plan.selectAfter);
  }
  return {
    label,
    ops,
    ...(selectAfter.length ? { selectAfter } : {}),
    ...(movesValues ? { movesValues } : {}),
  };
}

export function stageOver(reader: CatalogReader): CatalogStage {
  if (reader instanceof CatalogStage || !("isViewEntry" in reader)) {
    const base = reader as CatalogReader & {
      isViewEntry?: (id: string) => boolean;
      viewChildIds?: (id: string) => readonly NodeId[] | undefined;
    };
    return new CatalogStage({
      get projectId() {
        return reader.projectId;
      },
      get revision() {
        return reader.revision;
      },
      get library() {
        return reader.library;
      },
      // (A stage over a stage that wrote a project · override record reads the library through
      // its own records — the graph under the first stage resolves it.)
      libraryFor: (get: (id: string) => CatalogEntry | undefined) => {
        const graph = (reader as { graph?: Partial<CatalogGraph> }).graph;
        return graph?.libraryFor ? graph.libraryFor(get) : reader.library;
      },
      getEntry: (id: string) => reader.getEntry(id),
      ownerOf: (id: string) => reader.ownerOf(id),
      referrersOf: (id: string) => reader.referrersOf(id),
      instancesOf: (id: string) => reader.instancesOf(id),
      definitionOfTemplateRoot: (id: string) =>
        reader.definitionOfTemplateRoot(id),
      // ADR-286 — a collection's bound nodes (a removed collection takes its bindings).
      bindingsOf: (id: string) =>
        (
          reader as Partial<{ bindingsOf(id: string): ReadonlySet<string> }>
        ).bindingsOf?.(id) ?? new Set<string>(),
      isViewEntry: (id: string) => base.isViewEntry?.(id) ?? false,
      viewChildIds: (id: string) => base.viewChildIds?.(id),
    } as unknown as CatalogGraph);
  }
  return new CatalogStage(reader as CatalogGraph);
}
