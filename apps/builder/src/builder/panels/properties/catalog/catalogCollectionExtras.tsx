import type { ReactNode } from "react";
import type { EditTarget } from "../../../../../../../packages/shared/src/catalog/document/types";
import { COMPONENT_TRAITS } from "../../../../../../../packages/shared/src/domain/componentTraits";
import { ITEM_SLOT_ROLE_TABLE } from "../../../../../../../packages/shared/src/catalog/slotRoles";
import { catalogRowTemplateOwner } from "../../../catalogRuntime/rowTemplate";
import {
  useCatalogStepReading,
  useCatalogWorkspace,
} from "../../../catalogRuntime/react";
import { useCatalogItemInsertSnapshot } from "./catalogItemInsertSnapshot";
import { useCatalogSlotControls } from "./CatalogSlotSection";

/** The same necessary conditions as the injected children; unknown types keep the old shell. */
export function CatalogCollectionExtras({
  identity,
  target,
  type,
  hasNotices,
  children,
}: {
  identity: string;
  target: EditTarget | undefined;
  type: string | undefined;
  hasNotices: boolean;
  children: (value: {
    hasExtras: boolean;
    isFilterBar: boolean;
    hasSlotControls: boolean;
  }) => ReactNode;
}) {
  const workspace = useCatalogWorkspace();
  const snapshot = useCatalogItemInsertSnapshot(identity);
  const hasSlotControls = useCatalogSlotControls() ?? true;
  const read = useCatalogStepReading(workspace, () => {
    const graph = workspace.runtime.graph;
    const entry =
      target?.kind === "node" ? graph.getEntry(target.id) : undefined;
    return {
      binding: entry?.kind === "node" && !!entry.binding,
      owner: target ? (catalogRowTemplateOwner(graph, target) ?? null) : null,
      filterBar:
        entry?.kind === "node" &&
        graph.getDefinition(entry.definitionId)?.name === "FilterBar",
    };
  });
  const hasExtras =
    !type ||
    !COMPONENT_TRAITS[type] ||
    !snapshot ||
    hasNotices ||
    !!ITEM_SLOT_ROLE_TABLE[type] ||
    snapshot.choices.length > 0 ||
    read.binding ||
    !!read.owner;
  return children({ hasExtras, isFilterBar: read.filterBar, hasSlotControls });
}
