import { catalogRuntimeData } from "../../../../../../packages/shared/src/catalog/runtime/catalogData";
import { useI18n } from "@/i18n";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import {
  catalogBoundRows,
  dataCollectionIdOf,
} from "../../../../../../packages/shared/src/catalog/runtime/dataBinding";
import { runCatalogCommand } from "../../catalogRuntime/commandRunner";
import { useCatalogStepReading } from "../../catalogRuntime/react.runtime";
import type { CatalogWorkspace } from "../../catalogRuntime/workspace";
import { ActionIconButton } from "../ui";
import { ACTION_ICONS } from "../../config/actionIcons";
import { iconProps } from "../../../utils/ui/uiConstants";
import { PropertyInput } from "./PropertyInput";
import { PropertyRowMenu } from "./PropertyRowMenu";
import { PropertySelect } from "./PropertySelect";

/** One hierarchy a Table may be shown by (`treeFields` — field ids as a binding names them). */
interface TreeFieldEntry {
  readonly parentId: string;
  readonly hasChildren?: string;
  readonly label: string;
}

const NONE = "\u0000none";

/**
 * ADR-342 Decision 8 (사용자 결정 7) — the hierarchies one Table may be shown by: each a parent field
 * (a computed field that makes a code prefix's parent key counts — ADR-291), the boolean field its
 * rows say they have children by, and a name. 「처음 보이는 계층」 is the Table's `treeBy`. The
 * viewer's choice is the Table state `treeBy` (a rule's Do), never the document.
 */
export default function TreeFieldsChoice({
  workspace,
  elementId,
}: {
  workspace: CatalogWorkspace;
  elementId: string;
}) {
  const { t } = useI18n();
  const state = useCatalogStepReading(workspace, () => {
    const target = workspace.positionOfRecord(elementId)?.target;
    if (target?.kind !== "node") return undefined;
    const node = workspace.runtime.graph.getEntry(target.id);
    if (node?.kind !== "node" || !node.binding) return undefined;
    const record = workspace.root.domInputs.get(elementId);
    const collection = workspace.runtime.graph.getEntry(
      `data:collection:${dataCollectionIdOf(node.binding.collectionId)}` as never,
    ) as { schema?: { id?: string; key: string; type?: string }[] } | undefined;
    const list = record?.props.treeFields;
    const bound = catalogBoundRows(
      {
        ...node.binding,
        fieldMap: {
          ...node.binding.fieldMap,
          ...(typeof record?.props.treeBy === "string"
            ? {
                parentId:
                  `data:field:${record.props.treeBy.replace(/^data:field:/, "")}` as const,
              }
            : {}),
        },
      },
      catalogRuntimeData(workspace.runtime.graph).collections,
      "items",
      1,
      0,
      { tree: { expanded: "all" } },
    );
    return {
      target,
      cycles: bound?.treeCycles,
      own: node.binding.fieldMap.parentId?.replace(/^data:field:/, ""),
      schema: (collection?.schema ?? []).filter(
        (field) => typeof field.id === "string" && field.id,
      ) as { id: string; key: string; type?: string }[],
      entries: (Array.isArray(list) ? list : []) as unknown as TreeFieldEntry[],
      by:
        typeof record?.props.treeBy === "string"
          ? record.props.treeBy
          : undefined,
    };
  });
  if (!state) return null;
  const write = (
    entries: readonly TreeFieldEntry[],
    by: string | undefined = state.by,
  ) =>
    runCatalogCommand(
      workspace,
      setFields({
        targets: [state.target],
        props: {
          treeFields: entries.length
            ? { kind: "set", value: entries as never }
            : { kind: "remove" },
          treeBy:
            by && entries.some((entry) => entry.parentId === by)
              ? { kind: "set", value: by }
              : { kind: "remove" },
        },
      }),
    );
  const parents = state.schema.filter(
    (field) => field.type === "string" || field.type === "number",
  );
  const flags = state.schema.filter((field) => field.type === "boolean");
  const update = (index: number, patch: Partial<TreeFieldEntry>) =>
    write(
      state.entries.map((entry, at) => {
        if (at !== index) return entry;
        const merged: Record<string, unknown> = { ...entry, ...patch };
        for (const key of Object.keys(merged))
          if (merged[key] === "" || merged[key] === undefined)
            delete merged[key];
        return { parentId: "", label: "", ...merged } as TreeFieldEntry;
      }),
    );
  const label = t("propertiesPanel.treeFieldsTitle");
  return (
    <div className="binding-tree-fields" style={{ display: "contents" }}>
      <div className="binding-row">
        <span>{label}</span>
        <ActionIconButton
          aria-label={t("propertiesPanel.treeFieldAdd")}
          tooltip={t("propertiesPanel.treeFieldAdd")}
          onPress={() =>
            write([
              ...state.entries,
              {
                parentId:
                  parents.find((field) => field.id !== state.own)?.id ?? "",
                label: "",
              },
            ])
          }
        >
          <ACTION_ICONS.add
            aria-hidden="true"
            size={iconProps.size}
            strokeWidth={iconProps.strokeWidth}
          />
        </ActionIconButton>
      </div>
      {state.cycles?.length ? (
        <div role="status" className="binding-empty">
          {t("propertiesPanel.treeCycleHint")}
          {state.cycles.map((cycle, index) => (
            <p key={index}>{cycle.join(" → ")}</p>
          ))}
        </div>
      ) : null}
      {state.entries.map((entry, index) => (
        <div
          key={index}
          className="binding-tree-field"
          style={{ display: "contents" }}
        >
          <div className="fieldset-row">
            <PropertySelect
              label={t("propertiesPanel.treeFieldParent")}
              value={entry.parentId}
              options={parents.map((field) => ({
                value: field.id,
                label: field.key,
              }))}
              translateOptions={false}
              onChange={(next) => update(index, { parentId: String(next) })}
            />
            <PropertyRowMenu
              label={`${label} ${index + 1}`}
              items={[
                { id: "remove", label: t("propertiesPanel.treeFieldRemove") },
              ]}
              onAction={() =>
                write(state.entries.filter((_, at) => at !== index))
              }
            />
          </div>
          <div className="fieldset-row">
            <PropertySelect
              label={t("propertiesPanel.treeFieldHasChildren")}
              value={entry.hasChildren ?? NONE}
              options={[
                { value: NONE, label: t("propertiesPanel.treeFieldNone") },
                ...flags.map((field) => ({
                  value: field.id,
                  label: field.key,
                })),
              ]}
              translateOptions={false}
              onChange={(next) =>
                update(index, {
                  hasChildren: next === NONE ? undefined : String(next),
                })
              }
            />
            <PropertyInput
              label={t("propertiesPanel.treeFieldName")}
              value={entry.label}
              onChange={(text) => update(index, { label: text })}
            />
          </div>
        </div>
      ))}
      {state.entries.length > 0 && (
        <PropertySelect
          label={t("propertiesPanel.treeFieldDefault")}
          value={state.by ?? NONE}
          options={[
            ...(state.own
              ? [
                  {
                    value: NONE,
                    label:
                      state.schema.find((f) => f.id === state.own)?.key ?? "",
                  },
                ]
              : []),
            ...state.entries
              .filter((entry) => entry.parentId)
              .map((entry) => ({
                value: entry.parentId,
                label:
                  entry.label ||
                  state.schema.find((f) => f.id === entry.parentId)?.key ||
                  "",
              })),
          ]}
          translateOptions={false}
          onChange={(next) =>
            write(state.entries, next === NONE ? undefined : String(next))
          }
        />
      )}
      <div className="binding-empty" role="note">
        {t("propertiesPanel.treeFieldComputedHint")}
        <p>{t("propertiesPanel.treeFilterScopeHint")}</p>
      </div>
    </div>
  );
}
