import { SelectValue } from "react-aria-components";
import { useI18n } from "@/i18n";
import {
  activeHierarchy,
  bindsHierarchy,
  boundHierarchy,
  collectionHierarchies,
  listedHierarchy,
} from "../../../../../../packages/shared/src/collections/hierarchy";
import { catalogRuntimeData } from "../../../../../../packages/shared/src/catalog/runtime/catalogData";
import { catalogBoundRows } from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import type { DataBindingValue } from "../../../../../../packages/shared/src/types/collection.types";
import { connectNewHierarchy } from "../../catalogRuntime/connectNewHierarchy";
import { useCatalogStepReading } from "../../catalogRuntime/react.runtime";
import type { CatalogWorkspace } from "../../catalogRuntime/workspace";
import {
  hierarchyKeyOf,
  hierarchyParentChoices,
  parentTemplateEndpoint,
} from "../../panels/datatable/utils/hierarchyDeclaration";
import { useDataStore } from "../../stores/data";
import type { DataTable } from "../../../types/builder/data.types";
import { globalToast } from "../../stores/toast";
import { PanelSelect, PanelSelectItem } from "./PanelSelect";
import { useControlPopoverMetrics } from "./useControlPopoverMetrics";

const NONE = "__none__";
const NEW = "new:";
const REQUEST = "new-request";

/**
 * ADR-351 Decision 3 — a binding's hierarchy, picked by the name its table gave it. The columns that
 * could become one follow as 「새 계층」: picking one declares it and connects it, one step.
 */
export function HierarchyChoice({
  workspace,
  elementId,
  table,
  fieldMap,
  onChange,
  disabled,
}: {
  workspace: CatalogWorkspace | null;
  elementId?: string;
  table: DataTable;
  fieldMap: DataBindingValue["fieldMap"];
  onChange: (fieldId: string | null) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const { controlRef, popoverStyle } = useControlPopoverMetrics();
  const endpoints = useDataStore((state) => state.apiEndpoints);
  const label = t("propertiesPanel.hierarchy");
  const declared = collectionHierarchies(table.schema);
  const target =
    workspace && elementId
      ? workspace.positionOfRecord(elementId)?.target
      : undefined;
  const canDeclare = !!workspace && !!target && table.system !== "pages";
  const columns = canDeclare ? hierarchyParentChoices(table) : [];
  const template = canDeclare
    ? parentTemplateEndpoint(table, endpoints.values())
    : undefined;
  const requested =
    template?.responseMapping?.keysUnique === true &&
    !!hierarchyKeyOf(table) &&
    !declared.some((item) => item.parentFromRequest);
  const pick = async (id: string) => {
    if (id === NONE) return onChange(null);
    if (id !== REQUEST && !id.startsWith(NEW)) return onChange(id);
    if (!workspace || !target) return;
    const done = await connectNewHierarchy(
      workspace,
      target,
      table,
      id === REQUEST
        ? { kind: "request", label: t("propertiesPanel.hierarchyParentLabel") }
        : { kind: "field", fieldId: id.slice(NEW.length) },
      t("propertiesPanel.hierarchyNewStep"),
    );
    if ("refuse" in done)
      globalToast.warning(
        t(
          done.refuse === "key"
            ? "propertiesPanel.hierarchyNoKey"
            : "propertiesPanel.hierarchyTemplateTaken",
        ),
      );
    else if (done.templateTaken)
      globalToast.info(t("propertiesPanel.hierarchyTemplateTaken"));
  };
  return (
    <div className="binding-row binding-fieldmap-row">
      <PanelSelect
        className="binding-fieldmap-select"
        data-role="parentId"
        selectRef={controlRef}
        selectedKey={boundHierarchy(table.schema, fieldMap)?.fieldId ?? NONE}
        onSelectionChange={(key) => void pick(String(key))}
        aria-label={label}
        isDisabled={disabled}
        popoverStyle={popoverStyle}
        trigger={
          <SelectValue>
            {({ selectedText }) => `${label}: ${selectedText ?? ""}`}
          </SelectValue>
        }
      >
        <PanelSelectItem id={NONE} label={t("propertiesPanel.fieldMapNone")} />
        {declared.map((item) => (
          <PanelSelectItem
            key={item.fieldId}
            id={item.fieldId}
            label={item.name}
            detail={t(`datatable.hierarchy.kind.${item.kind}`)}
          />
        ))}
        {columns.map((field) => (
          <PanelSelectItem
            key={`${NEW}${field.id}`}
            id={`${NEW}${field.id}`}
            label={t("propertiesPanel.hierarchyNew", { field: field.key })}
            detail={field.type}
          />
        ))}
        {requested ? (
          <PanelSelectItem
            key={REQUEST}
            id={REQUEST}
            label={t("propertiesPanel.hierarchyNewRequest")}
          />
        ) : null}
      </PanelSelect>
    </div>
  );
}

/** The loops the hierarchy an element shows has (F9 — a Table · a Tree say the same). */
export function HierarchyCycleNotice({
  workspace,
  elementId,
}: {
  workspace: CatalogWorkspace;
  elementId: string;
}) {
  const { t } = useI18n();
  const cycles = useCatalogStepReading(workspace, () => {
    const target = workspace.positionOfRecord(elementId)?.target;
    const node =
      target?.kind === "node"
        ? workspace.runtime.graph.getEntry(target.id)
        : undefined;
    if (node?.kind !== "node" || !bindsHierarchy(node.binding?.fieldMap))
      return undefined;
    const { collections } = catalogRuntimeData(workspace.runtime.graph);
    const binding = node.binding!;
    const schema = collections.find(
      (item) => `data:collection:${item.id}` === binding.collectionId,
    )?.schema;
    const shown = activeHierarchy(
      schema as never,
      binding.fieldMap,
      listedHierarchy(workspace.root.domInputs.get(elementId)?.props),
    );
    return catalogBoundRows(
      shown
        ? {
            ...binding,
            fieldMap: {
              ...binding.fieldMap,
              parentId: `data:field:${shown.fieldId}`,
            },
          }
        : binding,
      collections,
      "items",
      1,
      0,
      { tree: { expanded: "all" } },
    )?.treeCycles;
  });
  if (!cycles?.length) return null;
  return (
    <div role="status" className="binding-empty">
      {t("propertiesPanel.treeCycleHint")}
      {cycles.map((cycle, index) => (
        <p key={index}>{cycle.join(" → ")}</p>
      ))}
    </div>
  );
}
