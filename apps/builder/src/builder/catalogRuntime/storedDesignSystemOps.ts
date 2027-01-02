/**
 * ADR-345 Phase 4 — the project's stored design system sets, written: the one place the Themes panel
 * and the agent command (`designSystem.import`) add · import · rename · re-value · delete a set.
 *
 * Every write that changes a set's content first has the Builder prepare the candidate (the
 * validator · checks · bundle · library — `prepareCandidateDesignSystem`, outside the registry); a refusal is told and
 * nothing is stored. A prepared candidate is then written by one command (one history step). A set
 * the document already holds but this build cannot draw (`unconnected` — ADR-359) is still renamed,
 * re-valued and copied: its content is the author's, and the command judges it. A
 * candidate that was not stored gives the current set back to the document's content. Writes run
 * one at a time.
 */
import {
  createDesignSystem,
  removeDesignSystem,
  updateDesignSystem,
} from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import { DEFAULT_DESIGN_SYSTEM_ID } from "../../../../../packages/shared/src/catalog/designSystem/defaultId";
import { designSystemRevision } from "../../../../../packages/shared/src/catalog/designSystem/revision";
import { SPECTRUM2_DESIGN_SYSTEM } from "../../../../../packages/shared/src/catalog/designSystem/spectrum2";
import type { DesignSystemDefinition } from "../../../../../packages/shared/src/catalog/designSystem/types";
import type {
  DesignSystemEntry,
  EntryId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { runCatalogChange } from "./commandRunner";
import {
  DesignSystemRefusedError,
  prepareCandidateDesignSystem,
  syncStoredDesignSystems,
} from "./designSystem";
import { notifyStoredDesignSystemFailed } from "./operationNotice";
import {
  copiedDefinition,
  definitionFromJson,
  withDesignSystemToken,
  type DesignSystemTokenPath,
} from "./storedDesignSystems";
import type { CatalogWorkspace } from "./workspace";

/** Where a new stored set starts: a built-in set (`spectrum2` · `shadcn`) or another stored set. */
export type StoredDesignSystemSource =
  { readonly builtIn: string } | { readonly entryId: string };

export interface StoredDesignSystemOps {
  entries(): DesignSystemEntry[];
  add(source: StoredDesignSystemSource): Promise<boolean>;
  /** From a JSON text — the stored form, or an object holding it as `definition`. */
  importText(text: string): Promise<boolean>;
  rename(entryId: string, name: string): Promise<boolean>;
  setToken(
    entryId: string,
    path: DesignSystemTokenPath,
    value: number,
  ): Promise<boolean>;
  remove(entryId: string): boolean;
}

const sourceGone = (): never => {
  throw new Error("SOURCE_GONE");
};

async function builtInDefinition(id: string): Promise<DesignSystemDefinition> {
  if (id === DEFAULT_DESIGN_SYSTEM_ID)
    return {
      id,
      name: "Spectrum 2",
      tokens: JSON.parse(JSON.stringify(SPECTRUM2_DESIGN_SYSTEM.tokens)),
      rules: {},
    };
  if (id === "shadcn")
    return (
      await import("../../../../../packages/shared/src/catalog/designSystem/shadcn")
    ).SHADCN_DESIGN_SYSTEM;
  throw new Error(`NOT_BUILT_IN:${id}`);
}

export function createStoredDesignSystemOps(
  workspace: CatalogWorkspace,
): StoredDesignSystemOps {
  const graph = () => workspace.runtime.graph;
  const run = (command: CatalogCommand) => runCatalogChange(workspace, command);
  let queue: Promise<unknown> = Promise.resolve();
  const queued = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job, job);
    queue = next.catch(() => undefined);
    return next;
  };
  const entries = (): DesignSystemEntry[] => {
    const root = graph().getEntry(graph().projectId);
    if (root?.kind !== "project") return [];
    return (root.designSystemIds ?? []).flatMap((id) => {
      const entry = graph().getEntry(id);
      return entry?.kind === "designSystem" ? [entry] : [];
    });
  };
  const takenIds = () => new Set(entries().map((e) => e.definition.id));
  /** The Builder's checks on a candidate set (a refusal is told) — nothing is stored yet. */
  const prepareCandidate = async (
    definition: DesignSystemDefinition,
    fromStored: boolean,
  ): Promise<boolean> => {
    try {
      await prepareCandidateDesignSystem(
        definition as unknown as Record<string, unknown>,
        { revision: designSystemRevision(definition) },
      );
      return true;
    } catch (error) {
      if (
        fromStored &&
        error instanceof DesignSystemRefusedError &&
        error.unconnected
      )
        // (the write's own sync tells that it is not in use)
        return true;
      notifyStoredDesignSystemFailed(
        definition.id,
        error instanceof Error ? error.message : String(error),
      );
      return false;
    }
  };
  /** The entry still holds the content a candidate was built from (an undo · a delete during the preparing refuses the write). */
  const unchanged = (entry: DesignSystemEntry): boolean =>
    entries().find((e) => e.id === entry.id)?.definition === entry.definition;
  const store = async (
    definition: DesignSystemDefinition,
    write: () => boolean,
    fromStored = true,
  ): Promise<boolean> => {
    const prepared = await prepareCandidate(definition, fromStored);
    const written = prepared && write();
    await syncStoredDesignSystems(graph(), { force: !written });
    return written;
  };
  const addDefinition = (
    definition: DesignSystemDefinition,
    fromStored: boolean,
  ) =>
    store(
      definition,
      () =>
        run(
          createDesignSystem({
            entry: {
              kind: "designSystem",
              id: workspace.newId("designSystem") as EntryId<"designSystem">,
              definition,
            },
          }),
        ),
      fromStored,
    );
  return {
    entries,
    add: (source) =>
      queued(async () => {
        let from: DesignSystemDefinition;
        try {
          from =
            "builtIn" in source
              ? await builtInDefinition(source.builtIn)
              : (entries().find((e) => e.id === source.entryId)?.definition ??
                sourceGone());
        } catch {
          return false;
        }
        return addDefinition(
          copiedDefinition(from, takenIds()),
          "entryId" in source,
        );
      }),
    importText: (text) =>
      queued(async () => {
        let definition: DesignSystemDefinition;
        try {
          definition = definitionFromJson(text, takenIds());
        } catch (error) {
          notifyStoredDesignSystemFailed(
            "import",
            error instanceof Error ? error.message : String(error),
          );
          return false;
        }
        return addDefinition(definition, false);
      }),
    rename: (entryId, name) =>
      queued(async () => {
        const entry = entries().find((e) => e.id === entryId);
        const next = name.trim();
        if (!entry || !next || next === entry.definition.name) return false;
        const definition = { ...entry.definition, name: next };
        return store(
          definition,
          () =>
            unchanged(entry) &&
            run(updateDesignSystem({ id: entry.id, definition })),
        );
      }),
    setToken: (entryId, path, value) =>
      queued(async () => {
        const entry = entries().find((e) => e.id === entryId);
        if (!entry) return false;
        const definition = withDesignSystemToken(entry.definition, path, value);
        if (JSON.stringify(definition) === JSON.stringify(entry.definition))
          return false;
        return store(
          definition,
          () =>
            unchanged(entry) &&
            run(updateDesignSystem({ id: entry.id, definition })),
        );
      }),
    remove: (entryId) =>
      entries().some((e) => e.id === entryId) &&
      run(removeDesignSystem({ id: entryId as EntryId<"designSystem"> })),
  };
}
