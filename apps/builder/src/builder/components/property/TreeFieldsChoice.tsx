import { useI18n } from "@/i18n";
import { setFields } from "../../../../../../packages/shared/src/catalog/commands/fields";
import {
  boundHierarchy,
  collectionHierarchies,
} from "../../../../../../packages/shared/src/collections/hierarchy";
import { runCatalogCommand } from "../../catalogRuntime/commandRunner";
import { useCatalogStepReading } from "../../catalogRuntime/react.runtime";
import type { CatalogWorkspace } from "../../catalogRuntime/workspace";
import { ActionIconButton } from "../ui";
import { ACTION_ICONS } from "../../config/actionIcons";
import { iconProps } from "../../../utils/ui/uiConstants";
import { PropertyRowMenu } from "./PropertyRowMenu";
import { PropertySelect } from "./PropertySelect";

/** One hierarchy a Table may be shown by (`treeFields` — the id of its parent field). */
interface TreeFieldEntry {
  readonly parentId: string;
}

const NONE = "\u0000none";
const raw = (ref: string) => ref.replace(/^data:field:/, "");

/**
 * ADR-342 Decision 8 (사용자 결정 7) — the hierarchies one Table may be shown by, each one its
 * collection declares (ADR-351 — the name · kind · 「has children」 field are the declaration's).
 * 「처음 보이는 계층」 is the Table's `treeBy`. The viewer's choice is the Table state `treeBy` (a
 * rule's Do), never the document.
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
    const props = workspace.root.domInputs.get(elementId)?.props;
    const collection = workspace.runtime.graph.getEntry(
      node.binding.collectionId,
    );
    const schema = collection?.kind === "collection" ? collection.schema : [];
    const list = props?.treeFields;
    return {
      target,
      own: boundHierarchy(schema, node.binding.fieldMap),
      declared: collectionHierarchies(schema),
      entries: (Array.isArray(list) ? list : []) as unknown as TreeFieldEntry[],
      by: typeof props?.treeBy === "string" ? props.treeBy : undefined,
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
  const nameOf = (ref: string) =>
    state.declared.find((item) => item.fieldId === raw(ref))?.name ?? "";
  const listed = new Set(state.entries.map((entry) => raw(entry.parentId)));
  // (The one the connection shows is a choice already.)
  const free = state.declared.filter(
    (item) => !listed.has(item.fieldId) && item.fieldId !== state.own?.fieldId,
  );
  if (!state.entries.length && !free.length) return null;
  const label = t("propertiesPanel.treeFieldsTitle");
  return (
    <div className="binding-tree-fields" style={{ display: "contents" }}>
      <div className="binding-row">
        <span>{label}</span>
        <ActionIconButton
          aria-label={t("propertiesPanel.treeFieldAdd")}
          tooltip={t("propertiesPanel.treeFieldAdd")}
          isDisabled={!free.length}
          onPress={() =>
            write([...state.entries, { parentId: free[0]!.fieldId }])
          }
        >
          <ACTION_ICONS.add
            aria-hidden="true"
            size={iconProps.size}
            strokeWidth={iconProps.strokeWidth}
          />
        </ActionIconButton>
      </div>
      {state.entries.map((entry, index) => (
        <div className="fieldset-row" data-wide key={raw(entry.parentId)}>
          <PropertySelect
            label={t("propertiesPanel.hierarchy")}
            value={raw(entry.parentId)}
            options={state.declared
              .filter(
                (item) =>
                  item.fieldId === raw(entry.parentId) ||
                  !listed.has(item.fieldId),
              )
              .map((item) => ({ value: item.fieldId, label: item.name }))}
            translateOptions={false}
            onChange={(next) =>
              write(
                state.entries.map((other, at) =>
                  at === index ? { parentId: String(next) } : other,
                ),
              )
            }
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
      ))}
      {state.entries.length > 0 && (
        <PropertySelect
          label={t("propertiesPanel.treeFieldDefault")}
          value={state.by ?? NONE}
          options={[
            ...(state.own ? [{ value: NONE, label: state.own.name }] : []),
            ...state.entries
              .filter((entry) => raw(entry.parentId) !== state.own?.fieldId)
              .map((entry) => ({
                value: entry.parentId,
                label: nameOf(entry.parentId),
              })),
          ]}
          translateOptions={false}
          onChange={(next) =>
            write(state.entries, next === NONE ? "" : String(next))
          }
        />
      )}
      <div className="binding-empty" role="note">
        <p>{t("propertiesPanel.treeFilterScopeHint")}</p>
      </div>
    </div>
  );
}
