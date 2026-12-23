/**
 * ADR-351 Decision 3 · §4.5 — 「새 계층」 from the connection panel: the declaration (key · reference ·
 * an API's mapping) and the binding that reads it, one step — one undo, or nothing at all. The
 * binding is the one there with its parent role changed: its view, other roles and settings stay.
 */
import type {
  DataFieldId,
  EditTarget,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogTargetBinding } from "../../../../../packages/shared/src/catalog/runtime/dataBinding";
import {
  declareHierarchy,
  parentTemplateEndpoint,
  type HierarchyChoice,
} from "../panels/datatable/utils/hierarchyDeclaration";
import { useDataStore } from "../stores/data";
import type { DataTable } from "../../types/builder/data.types";
import { catalogBindingCommand } from "./dataBindingCommand";
import type { CatalogWorkspace } from "./workspace";

export async function connectNewHierarchy(
  workspace: CatalogWorkspace,
  target: EditTarget,
  table: DataTable,
  choice: HierarchyChoice,
  label: string,
): Promise<{ refuse: "key" | "template" } | { templateTaken: boolean }> {
  const store = useDataStore.getState();
  const declared = declareHierarchy(
    table,
    choice,
    parentTemplateEndpoint(table, store.apiEndpoints.values()),
  );
  if ("refuse" in declared) return declared;
  const binding = catalogTargetBinding(workspace.runtime.graph, target);
  if (!binding) return { templateTaken: false };
  const { children: _children, ...roles } = binding.fieldMap;
  await store.applyDataChange(
    { ops: declared.ops, origin: "user", label },
    {
      document: [
        catalogBindingCommand(
          [target],
          {
            ...binding,
            fieldMap: {
              ...roles,
              parentId: `data:field:${declared.fieldId}` as DataFieldId,
            },
          },
          workspace.newId,
        ),
      ],
    },
  );
  return { templateTaken: declared.templateTaken === true };
}
