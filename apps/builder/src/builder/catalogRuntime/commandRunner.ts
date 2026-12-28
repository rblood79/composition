import { useCallback } from "react";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import { useCatalogWorkspace } from "./react";
import { notifyEditError } from "./operationNotice";
import type { CatalogWorkspace } from "./workspace";

/**
 * ADR-248 Phase 4e-4: run a panel action's command on the open project (one history step). A
 * refused command changes nothing and shows its reason; returns whether it ran.
 */
export function runCatalogCommand(
  workspace: CatalogWorkspace,
  command: CatalogCommand,
): boolean {
  return runBuiltCatalogCommand(workspace, () => command);
}

/** For callers that distinguish a successful no-op from a committed edit. */
export function runCatalogChange(
  workspace: CatalogWorkspace,
  command: CatalogCommand,
): boolean {
  const before = workspace.runtime.graph.revision;
  return (
    runCatalogCommand(workspace, command) &&
    workspace.runtime.graph.revision !== before
  );
}

/**
 * `runCatalogCommand` whose command is built inside the same guard — a command that fails while it
 * is being built reports the same way. `undefined` = nothing to write (returns false).
 */
export function runBuiltCatalogCommand(
  workspace: CatalogWorkspace,
  build: () => CatalogCommand | undefined,
): boolean {
  try {
    const command = build();
    if (!command) return false;
    workspace.execute(command);
    return true;
  } catch (error) {
    notifyEditError(error);
    return false;
  }
}

/** `runCatalogCommand` on the provided workspace (`CatalogWorkspaceProvider`). */
export function useCatalogCommandRunner(): (
  command: CatalogCommand,
) => boolean {
  const workspace = useCatalogWorkspace();
  return useCallback(
    (command: CatalogCommand) => runCatalogCommand(workspace, command),
    [workspace],
  );
}
