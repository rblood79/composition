import type { CatalogDocument } from "../../../../../packages/shared/src/catalog/document/types";
import { templateDefinitionOf } from "../../../../../packages/shared/src/catalog/document/componentEvents";
import { ownedChildren } from "../../../../../packages/shared/src/catalog/document/ownedChildren";
import {
  documentDefault,
  variableType,
} from "../../../../../packages/shared/src/catalog/runtime/recordVariables";
import {
  instancePathBoundaries,
  resolveInputVariable,
} from "../../../../../packages/shared/src/catalog/runtime/inputVariable";
import {
  catalogStateEnv,
  type CatalogVisibleState,
  type CatalogStateEnv,
} from "../../../../../packages/shared/src/catalog/runtime/stateTemplate";

/** Index the published nodes once. A name is scoped to a node, its ancestors, its page or the project. */
export function initialValues(document: CatalogDocument) {
  const parents = new Map<string, string>();
  const instances = new Map<string, string[]>();
  const owned = new Map<string, CatalogVisibleState[]>();
  const project: CatalogVisibleState[] = [];
  for (const entry of Object.values(document.entries)) {
    if (entry.kind === "projectVariable") {
      project.push({
        id: entry.id,
        name: entry.name,
        type: entry.valueType,
        defaultValue: entry.defaultValue,
        scope: { kind: "project" },
      });
    } else if (entry.kind === "stateVariable") {
      const list = owned.get(entry.ownerId) ?? [];
      list.push({
        id: entry.id,
        name: entry.name,
        type: variableType(entry.valueType),
        defaultValue: documentDefault(entry),
        scope:
          document.entries[entry.ownerId]?.kind === "page"
            ? { kind: "page", pageId: entry.ownerId }
            : { kind: "element", instanceKey: entry.ownerId },
      });
      owned.set(entry.ownerId, list);
    } else {
      if (
        entry.kind === "node" &&
        document.entries[entry.definitionId]?.kind === "definition"
      ) {
        const list = instances.get(entry.definitionId) ?? [];
        list.push(entry.id);
        instances.set(entry.definitionId, list);
      }
      for (const child of ownedChildren(entry)) parents.set(child, entry.id);
    }
  }
  const graph = {
    getEntry: (id: string) => document.entries[id],
    ownerOf: (id: string) => parents.get(id),
    getDefinition(id: string) {
      const entry = document.entries[id];
      return entry?.kind === "definition" ? entry : undefined;
    },
  };

  // Only an address that reads a variable needs its component occurrences. The same
  // origin can receive a different value from every instance, even through a wrapper.
  function* paths(id: string, path: string[]): Generator<string[]> {
    const definition = templateDefinitionOf(id, graph.getEntry, graph.ownerOf);
    if (!definition) {
      yield path;
      return;
    }
    for (const instance of instances.get(definition) ?? []) {
      if (!path.includes(instance)) yield* paths(instance, [instance, ...path]);
    }
  }

  return function* environments(nodeId: string): Generator<CatalogStateEnv> {
    for (const path of paths(nodeId, [])) {
      const visible: CatalogVisibleState[] = [];
      const seen = new Set<string>();
      for (const start of [nodeId, ...path.toReversed()]) {
        for (
          let id: string | undefined = start;
          id && !seen.has(id);
          id = parents.get(id)
        ) {
          seen.add(id);
          const variables = owned.get(id);
          if (variables) visible.push(...variables);
        }
      }
      visible.push(...project);
      const defaults = catalogStateEnv(visible);
      if (!path.length) {
        yield defaults;
        continue;
      }
      const boundaries = instancePathBoundaries(graph, path);
      yield catalogStateEnv(visible, undefined, undefined, (entry) =>
        resolveInputVariable(graph, entry.id, boundaries, (id) =>
          defaults.byId(id),
        ),
      );
    }
  };
}
