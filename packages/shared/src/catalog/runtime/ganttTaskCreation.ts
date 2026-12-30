import { isDerivedField } from "../../collections/derivedField";
import { getItemKey } from "../../collections/resolveCollectionItems";
import { catalogTableExpandedKeys } from "../resolution/tableColumns";
import type { TimelineTask } from "../resolution/tableTimelineSource";
import type { CatalogCompositionRoot } from "./compositionRoot";
import type { CatalogDomRuntime } from "./domBinding.runtime";
import { collectionRowKeyOf } from "./cascaderLevels";
import { storeKeyOf } from "./collectionStoreKeys";
import { sameScheduleBinding } from "./scheduleEditing";
import {
  ganttBinding,
  ganttColorWritable,
  ganttSceneNow,
  type GanttScene,
} from "./tableTimelineEditing";
import { newUuid } from "../../utils/uuid";

type Binding = ReturnType<typeof ganttBinding>;
type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function canAddGanttTask(scene: GanttScene, binding: Binding) {
  return (
    !scene.readOnly &&
    !scene.hidden.has("create") &&
    (!binding || binding.writable(binding.roles?.title))
  );
}

export function canParentGanttTask(task: TimelineTask, binding: Binding) {
  if (task.readOnly) return false;
  if (!binding) return true;
  const field = binding.hierarchy?.parentId ?? binding.hierarchy?.children;
  return !!task.storeKey && binding.writable(field);
}

/** A nested array is one field of its top-level record. Patch the latest array so the normal
 * Collection save sends the relationship and retains siblings, including off-screen tasks. */
function addNestedTask(
  session: NonNullable<CatalogDomRuntime["schedule"]>,
  binding: NonNullable<Binding>,
  parent: TimelineTask,
  field: string,
  child: Row,
) {
  const collection = session.collections.find(
    (entry) => entry.id === binding.collectionId,
  );
  const dataKey = collectionRowKeyOf(collection);
  function insert(row: Row, index: number): Row | undefined {
    const children = row[field] ?? [];
    if (!Array.isArray(children) || !children.every(isRow)) return;
    const key = storeKeyOf(row) ?? dataKey(row);
    if (
      key !== undefined &&
      String(key) === parent.storeKey &&
      getItemKey(row, index, binding.hierarchy) === parent.key
    ) {
      return { ...row, [field]: [...children, child] };
    }
    for (const [at, item] of children.entries()) {
      const changed = insert(item, at);
      if (changed)
        return {
          ...row,
          [field]: children.map((value, i) => (i === at ? changed : value)),
        };
    }
  }
  // A virtual row's ancestors can be outside the viewport. Only scan loaded
  // records on submit. Patch their latest children, preserving sibling edits.
  for (const [index, row] of session
    .collectionItems(binding.collectionId)
    .entries()) {
    if (!isRow(row)) continue;
    const changed = insert(row, index);
    if (!changed) continue;
    const topKey = storeKeyOf(row) ?? dataKey(row);
    if (topKey === undefined) return false;
    return session.updateMany(
      binding.collectionId,
      [{ key: String(topKey), fields: { [field]: changed[field] } }],
      { storeKeys: true, atomic: true },
    ).ok;
  }
  return false;
}

export function addGanttTask(
  root: CatalogCompositionRoot,
  owner: string,
  runtime: CatalogDomRuntime,
  opened: Binding,
  selected: Pick<TimelineTask, "key" | "storeKey"> | undefined,
  name: string,
  color?: string,
): boolean {
  const table = root.domInputs.get(owner);
  const session = runtime.schedule;
  const tables = session?.tables;
  const title = name.trim();
  if (!table || !tables || !title) return false;
  const scene = ganttSceneNow(root, owner, runtime);
  const binding = ganttBinding(root, owner, runtime);
  if (
    !scene ||
    !canAddGanttTask(scene, binding) ||
    !sameScheduleBinding(opened, binding) ||
    JSON.stringify(opened?.hierarchy) !== JSON.stringify(binding?.hierarchy)
  )
    return false;
  const parentKey = selected?.key;
  const parent =
    parentKey === undefined ? undefined : scene.trackOf.get(parentKey);
  if (
    parentKey !== undefined &&
    (!parent ||
      parent.storeKey !== selected?.storeKey ||
      !canParentGanttTask(parent, binding))
  )
    return false;

  const expanded = catalogTableExpandedKeys(table.props) ?? [];
  const expandParent =
    parent && !expanded.includes(parent.key)
      ? { expandedKeys: [...expanded, parent.key] }
      : {};
  if (!binding) {
    const tasks = tables.tableState(owner).ganttTasks ?? [];
    tables.setTableState(owner, {
      ganttTasks: [
        ...tasks,
        { key: newUuid(), title, parent: parentKey, color },
      ],
      ...expandParent,
    });
    return true;
  }
  const titleField = binding.roles?.title;
  if (!titleField) return false;
  const fields: Row = { [titleField]: title };
  if (color !== undefined) {
    const field = binding.roles?.color;
    if (!field || !ganttColorWritable(binding)) return false;
    fields[field] = color;
  }
  const hierarchy = binding.hierarchy;
  const collection = session.collections.find(
    (entry) => entry.id === binding.collectionId,
  );
  const identity = collection?.schema?.find(
    (field) => field.key === hierarchy?.value,
  );
  if (
    identity?.type === "string" &&
    !isDerivedField(identity) &&
    identity.key !== "id" &&
    identity.key !== titleField
  )
    fields[identity.key] = newUuid();
  // (ADR-351 Decision 6 — a parent value is the parent row's declared key, not its item's key.)
  const relationKey = hierarchy?.relationKey;
  if (parent && hierarchy?.parentId) {
    const dataKey = collectionRowKeyOf(collection);
    const row = relationKey
      ? session
          .collectionItems(binding.collectionId)
          .find(
            (item): item is Row =>
              isRow(item) &&
              String(storeKeyOf(item) ?? dataKey(item)) === parent.storeKey,
          )
      : undefined;
    fields[hierarchy.parentId] = row?.[relationKey!] ?? parent.key;
  }
  const storeField =
    collection?.schema?.find((field) => field.id === collection.keyField)
      ?.key ?? "id";
  const valueField = relationKey ?? hierarchy?.value ?? storeField;
  const insertParent =
    parent?.storeKey && hierarchy?.parentId
      ? {
          key: parent.storeKey,
          field: hierarchy.parentId,
          valueField,
          usesStoreKey: valueField === storeField,
        }
      : undefined;
  const saved =
    parent && !hierarchy?.parentId && hierarchy?.children
      ? addNestedTask(session, binding, parent, hierarchy.children, {
          id: newUuid(),
          ...fields,
        })
      : session.append(binding.collectionId, fields, undefined, {
          atomic: true,
          insertParent,
        }).ok;
  if (saved && expandParent.expandedKeys)
    tables.setTableState(owner, expandParent);
  return saved;
}
