import { useMemo } from "react";
import { useCatalogRevision } from "../../../catalogRuntime/react";
import {
  catalogCollectionUsage,
  catalogFieldUsageElements,
} from "../../../catalogRuntime/dataBinding";
import type { CatalogWorkspace } from "../../../catalogRuntime/workspace";
import { definitionTypeName } from "../../../../../../../packages/shared/src/catalog/commands/context";
import type { DefinitionId } from "../../../../../../../packages/shared/src/catalog/document/types";
import { resolveFieldUsage } from "../utils/fieldUsage";

/** ADR-312 — 노드의 컴포넌트 type 이름 (Chart 역할 축). 풀리지 않는 정의는 없음. */
function componentTypeOf(
  graph: Parameters<typeof definitionTypeName>[0],
  definitionId: string,
): string | undefined {
  try {
    return definitionTypeName(graph, definitionId as DefinitionId);
  } catch {
    return undefined;
  }
}
import type { DataUsageSource } from "./dataUsageSource";

/** ADR-248 Phase 4e-4e: document usage from the open catalog project (re-read at each step). */
export function createCatalogDataUsageSource(
  workspace: CatalogWorkspace,
): DataUsageSource {
  const graph = () => workspace.runtime.graph;
  const useRevision = () => useCatalogRevision(workspace);
  return {
    useCollectionUsage(collections) {
      const revision = useRevision();
      return useMemo(() => {
        void revision;
        return catalogCollectionUsage(
          graph(),
          collections.map((collection) => collection.id),
        );
      }, [collections, revision]);
    },
    useFieldUsage(collection, field) {
      const revision = useRevision();
      return useMemo(() => {
        void revision;
        if (!collection || !field) return [];
        const current = graph();
        return resolveFieldUsage(
          catalogFieldUsageElements(current, collection.id).map((element) => {
            const node = current.getEntry(element.id);
            let id = node?.kind === "node" ? node.binding?.viewId : undefined;
            const seen = new Set<string>();
            const viewQueries: unknown[] = [];
            while (id && !seen.has(id)) {
              seen.add(id);
              const view = current.getEntry(id);
              if (view?.kind !== "view") break;
              viewQueries.push(view);
              id = "viewId" in view.source ? view.source.viewId : undefined;
            }
            return {
              ...element,
              viewQueries,
              componentType: componentTypeOf(current, element.type),
            };
          }),
          collection,
          field,
        );
      }, [collection, field, revision]);
    },
  };
}
