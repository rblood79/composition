import { sameIds } from "./canvasRecord";
import {
  ROW_TEMPLATE_BINDABLE_PROP_KEYS,
  rowTemplateBindableKeysFor,
  type RowTemplateBindablePropKey,
} from "@composition/shared";
import { resolveField } from "../../../../../packages/shared/src/collections/resolveBoundCollection";
import {
  fieldOptionsOf,
  isFieldVariantTarget,
  type FieldMeaningSource,
} from "../../../../../packages/shared/src/collections/fieldMeaning";
import {
  catalogRowItemGroups,
  renameTableColumnField,
  setFields,
} from "../../../../../packages/shared/src/catalog/commands";
import { resolveTableColumnKey } from "../../../../../packages/shared/src/collections/resolveCollectionItems";
import type { CatalogWorkspace } from "./workspace";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import {
  definitionTypeName,
  type EditTarget,
} from "../../../../../packages/shared/src/catalog/commands/context";
import type {
  CatalogReader,
  DataBindingRef,
  NodeId,
  TemplateId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { readTargetProp } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  childPositions,
  nodePosition,
  type CatalogPosition,
} from "../../../../../packages/shared/src/catalog/resolution/positions";
import { catalogSiteLanguage } from "../../../../../packages/shared/src/catalog/document/templateLocalizedProps";
import { catalogRowProps } from "../../../../../packages/shared/src/catalog/document/rowSampleContent";
import { CATALOG_ROW_ITEM_TYPES } from "../../../../../packages/shared/src/catalog/resolution/resolver";

/**
 * ADR-248 Phase 4e-4e: the row template of a bound collection — the item the shared resolver
 * repeats per data row. Editing it (or inside it) reaches every data row; the card fields section
 * lists its content props a row fills. The item types are the resolver's.
 */
const ROW_ITEM_TYPES = CATALOG_ROW_ITEM_TYPES;

/**
 * A bound instance's row template: its item marked `repeat` (ADR-310 — an owned item, or a
 * project template's position; a library position never is), wherever the rows reach it.
 */
export function catalogRowTemplateId(
  reader: CatalogReader,
  ownerId: NodeId,
): TemplateId | NodeId | undefined {
  const owner = reader.getEntry(ownerId);
  return owner?.kind === "node" && owner.binding
    ? repeatedItemId(reader, ownerId)
    : undefined;
}
/** The same, whether the owner is bound now or not. */
function repeatedItemId(
  reader: CatalogReader,
  ownerId: NodeId,
  accepts: (position: CatalogPosition) => boolean = () => true,
): TemplateId | NodeId | undefined {
  for (const group of catalogRowItemGroups(reader, ownerId))
    for (const position of group) {
      const entry = position.sourceId.startsWith("lib:")
        ? undefined
        : reader.getEntry(position.sourceId);
      if (entry?.kind === "node" && entry.repeat && accepts(position))
        return position.sourceId;
    }
  return undefined;
}

/**
 * The bound owner whose row template the target is (or is inside); undefined otherwise. The
 * Design panel asks this per field of a selection, so the answer is kept per graph revision (the
 * owner-chain walk cost a `getEntry` · `ownerOf` per ancestor per field — ADR-246 ratchet).
 */
export function catalogRowTemplateOwner(
  reader: CatalogReader,
  target: EditTarget,
): NodeId | undefined {
  const key =
    target.kind === "node"
      ? target.id
      : `${target.ownerId}|${target.address.instances.join("/")}|${target.address.templatePath.join("/")}`;
  const revision = (reader as { revision?: unknown }).revision;
  const memo =
    typeof revision === "number" ? rowTemplateOwners.get(reader) : undefined;
  if (memo && memo.revision === revision && memo.answers.has(key))
    return memo.answers.get(key);
  const answer = rowTemplateOwnerOf(reader, target);
  if (typeof revision === "number") {
    const next =
      memo && memo.revision === revision
        ? memo
        : { revision, answers: new Map<string, NodeId | undefined>() };
    next.answers.set(key, answer);
    rowTemplateOwners.set(reader, next);
  }
  return answer;
}
const rowTemplateOwners = new WeakMap<
  object,
  { revision: number; answers: Map<string, NodeId | undefined> }
>();

function rowTemplateOwnerOf(
  reader: CatalogReader,
  target: EditTarget,
): NodeId | undefined {
  // No bound node in the document: no row template anywhere (the committed graph's index).
  const graph = reader as { hasBoundNodes?: () => boolean };
  if (graph.hasBoundNodes && !graph.hasBoundNodes()) return undefined;
  // An owned row template (or a node in it, or a position of its own template): its bound owner
  // is an ancestor whose row template is on the target's owner chain. Only a bound ancestor has a
  // row template, so the chain is read once and only bound ones are asked.
  const chain: string[] = [];
  const bound: NodeId[] = [];
  for (
    let id: string | undefined =
      target.kind === "node" ? target.id : target.ownerId;
    id;
    id = reader.ownerOf(id)
  ) {
    const entry = reader.getEntry(id);
    if (entry?.kind !== "node") break;
    if (entry.binding) bound.push(id as NodeId);
    chain.push(id);
  }
  for (const id of bound) {
    const rowTemplate = catalogRowTemplateId(reader, id);
    if (
      rowTemplate &&
      chain.includes(rowTemplate) &&
      chain.indexOf(rowTemplate) < chain.indexOf(id)
    )
      return id;
  }
  if (target.kind !== "descendant") return undefined;
  const owner = reader.getEntry(target.ownerId);
  if (owner?.kind !== "node" || !owner.binding) return undefined;
  const rowTemplate = catalogRowTemplateId(reader, target.ownerId);
  if (!rowTemplate) return undefined;
  // (The row template itself, a position below it, or one inside its own composite template.)
  const { instances, templatePath } = target.address;
  return (instances as readonly string[]).includes(rowTemplate) ||
    templatePath.includes(rowTemplate)
    ? target.ownerId
    : undefined;
}

export interface CatalogCardField {
  target: EditTarget;
  /** The node's name, else its type. */
  label: string;
  /** The node's type (ADR-341 — a Badge · StatusLight text on a choice field colors it too). */
  type?: string;
  key: RowTemplateBindablePropKey;
  /** What the rows read: the owner's write at the position, else the template's own value. */
  value: string;
}

/** The row template's own value of a prop (its sample library patches are not the rows'). */
function rowValue(
  reader: CatalogReader,
  target: EditTarget,
  key: string,
  /** The row's item type. */
  item: string,
): string {
  // (An owned row template's literal content is its sample content — the rows do not read it,
  // `catalogRowProps`: only a `{field}` — its own or its origin position's — is the rows'.)
  const rowsRead = (value: string) => (value.includes("{") ? value : "");
  if (target.kind === "node") {
    const node = reader.getEntry(target.id);
    const write =
      node?.kind === "node"
        ? catalogRowProps(reader.library, node, catalogSiteLanguage(reader), {
            item,
          })[key]
        : undefined;
    return write?.kind === "set" && typeof write.value === "string"
      ? rowsRead(write.value)
      : "";
  }
  const ownedTemplate =
    catalogRowTemplateOwner(reader, { kind: "node", id: target.ownerId }) !==
    undefined;
  const owner = reader.getEntry(target.ownerId);
  if (owner?.kind !== "node") return "";
  const patch = owner.descendantOverrides.find(
    (item) =>
      item.kind !== "replace" &&
      sameIds(item.address.instances, target.address.instances) &&
      sameIds(item.address.templatePath, target.address.templatePath),
  );
  const written = patch?.kind !== "replace" ? patch?.props?.[key] : undefined;
  // (An owned row template's literal write is its sample content: the rows read the template's.)
  const write =
    ownedTemplate &&
    written?.kind === "set" &&
    typeof written.value === "string" &&
    !written.value.includes("{")
      ? undefined
      : written;
  if (write?.kind === "set")
    return typeof write.value === "string" ? write.value : "";
  if (write) return "";
  const templateId = target.address.templatePath.at(-1)!;
  const template = templateId.startsWith("lib:")
    ? reader.library.templates.get(templateId as `lib:template:${string}`)
    : reader.getEntry(templateId);
  const own = (template as { props?: Record<string, unknown> } | undefined)
    ?.props?.[key];
  const value =
    own && typeof own === "object" && "kind" in own
      ? (own as { kind: string; value?: unknown }).kind === "set"
        ? (own as { value?: unknown }).value
        : undefined
      : own;
  return typeof value === "string" ? value : "";
}

/** An item's control slots (Tag remove · Tree chevron · selection · drag): parts, not content. */
const CONTROL_SLOTS: ReadonlySet<string> = new Set([
  "remove",
  "chevron",
  "selection",
  "drag",
]);

/** A position's literal `slot` (the owned node's, else its template's). */
function slotOf(reader: CatalogReader, position: CatalogPosition): unknown {
  const entry =
    position.target.kind === "node"
      ? reader.getEntry(position.target.id)
      : position.sourceId.startsWith("lib:")
        ? reader.library.templates.get(
            position.sourceId as `lib:template:${string}`,
          )
        : reader.getEntry(position.sourceId);
  const slot = (entry as { props?: Record<string, unknown> } | undefined)?.props
    ?.slot;
  return slot && typeof slot === "object" && "value" in slot
    ? (slot as { value?: unknown }).value
    : slot;
}

const isBound = (reader: CatalogReader, { target }: CatalogPosition) => {
  const node = target.kind === "node" ? reader.getEntry(target.id) : undefined;
  return node?.kind === "node" && !!node.binding;
};
/** The nearest position below one that `is` (depth ≤ 8). */
function positionBelow(
  reader: CatalogReader,
  start: CatalogPosition,
  is: (position: CatalogPosition) => boolean,
): CatalogPosition | undefined {
  let level = childPositions(reader, start);
  for (let depth = 0; level.length && depth < 8; depth += 1) {
    const found = level.find(is);
    if (found) return found;
    // (Under a node that reads a table of its own, the texts are that one's.)
    level = level.flatMap((child) =>
      isBound(reader, child) ? [] : childPositions(reader, child),
    );
  }
  return undefined;
}

/**
 * The card fields of a bound collection position: each content prop a row fills on the row
 * template's descendants (document order, depth ≤ 8). The row template may sit under a part
 * (TagGroup > TagList > Tag · Select > Popover > ListBox). Undefined when not bound.
 */
export function catalogCardFields(
  reader: CatalogReader,
  position: CatalogPosition,
): { binding: DataBindingRef; fields: CatalogCardField[] } | undefined {
  if (position.target.kind !== "node") return undefined;
  const owner = reader.getEntry(position.target.id);
  if (owner?.kind !== "node" || !owner.binding) return undefined;
  const rowTemplate = catalogRowTemplateId(reader, owner.id);
  if (!rowTemplate) return undefined;
  const item = positionBelow(
    reader,
    position,
    (child) => child.sourceId === rowTemplate,
  );
  if (!item) return undefined;
  const itemType = definitionTypeName(reader, item.definitionId);
  const fields: CatalogCardField[] = [];
  const visit = (parent: CatalogPosition, depth: number) => {
    if (depth > 8) return;
    for (const child of childPositions(reader, parent)) {
      let childType: string;
      try {
        childType = definitionTypeName(reader, child.definitionId);
      } catch {
        continue;
      }
      // (A nested row item — a Tree's sample child row — is the rows' again, not a field.)
      if (ROW_ITEM_TYPES.has(childType)) continue;
      const slot = slotOf(reader, child);
      if (typeof slot === "string" && CONTROL_SLOTS.has(slot)) continue;
      const values: Record<string, string> = {};
      for (const key of ROW_TEMPLATE_BINDABLE_PROP_KEYS) {
        // (An untyped node lists the keys holding a value — `rowTemplateBindableKeysFor`.)
        const value = rowValue(reader, child.target, key, itemType);
        if (value) values[key] = value;
      }
      const node =
        child.target.kind === "node"
          ? reader.getEntry(child.target.id)
          : undefined;
      const label = (node?.kind === "node" && node.name) || childType;
      for (const key of rowTemplateBindableKeysFor(childType, values))
        fields.push({
          target: child.target,
          label,
          type: childType,
          key,
          value: values[key] ?? "",
        });
      visit(child, depth + 1);
    }
  };
  visit(item, 0);
  return { binding: owner.binding, fields };
}

/** Where an item's title and description are: a prop of the item, or its Text by its slot. */
const ITEM_TEXTS = {
  title: { prop: "label", slots: ["title", "label"] },
  description: { prop: "description", slots: ["description"] },
} as const;
export type CatalogItemTexts = Readonly<
  Partial<Record<keyof typeof ITEM_TEXTS, string>>
>;

/** The title and description places of the owner's repeated item — the owner itself where it reads one row. */
function itemTextPlaces(
  reader: CatalogReader,
  ownerId: NodeId,
  oneRow: boolean,
): { part: keyof typeof ITEM_TEXTS; target: EditTarget; key: string }[] {
  const start = nodePosition(reader, ownerId);
  // (An item over a table of its own is a run of that table's rows — ADR-310.)
  const itemId = repeatedItemId(reader, ownerId, (at) => !isBound(reader, at));
  const item = itemId
    ? positionBelow(reader, start, (at) => at.sourceId === itemId)
    : oneRow
      ? start
      : undefined;
  // (An instance shows its component's item and repeats no rows of its own: writing there would leave
  //  the field as it is written — or, on the original, in every other instance.)
  if (item?.target.kind !== "node") return [];
  const definition = reader.library.definitions.get(
    item.definitionId as never,
  ) as { accepts?: Record<string, unknown> } | undefined;
  return (["title", "description"] as const).flatMap((part) => {
    const { prop, slots } = ITEM_TEXTS[part];
    if (definition?.accepts && Object.hasOwn(definition.accepts, prop))
      return [{ part, target: item.target, key: prop }];
    const text = positionBelow(reader, item, (at) =>
      (slots as readonly unknown[]).includes(slotOf(reader, at)),
    );
    return text ? [{ part, target: text.target, key: "children" }] : [];
  });
}

/** ADR-355 — the texts of a bound collection's item, written on the item it owns. */
export const catalogItemTextsCommand =
  (ownerId: NodeId, texts: CatalogItemTexts): CatalogCommand =>
  (reader) => {
    const owner = reader.getEntry(ownerId);
    const oneRow = owner?.kind === "node" && owner.binding?.key !== undefined;
    return {
      label: "Bind data",
      ops: itemTextPlaces(reader, ownerId, oneRow).flatMap(
        ({ part, target, key }) =>
          texts[part] === undefined
            ? []
            : setFields({
                targets: [target],
                props: { [key]: { kind: "set", value: texts[part] } },
              })(reader).ops,
      ),
    };
  };

/**
 * A `{#field}` the item's title or description kept from the table it was connected to `before` reads
 * nothing in the next one (undefined = none: unbound): it goes, and the row's own label and
 * description show again. A field of any other table there is not this connection's to take.
 */
export const catalogItemTextsReset =
  (
    ownerId: NodeId,
    oneRow: boolean,
    before: readonly { readonly id?: string }[],
    next: readonly { readonly id?: string }[] | undefined,
  ): CatalogCommand =>
  (reader) => {
    const kept = new Set(next?.map((field) => field.id));
    const gone = before.flatMap(({ id }) => (id && !kept.has(id) ? [id] : []));
    // (`{#id}` · `{#id.path}` · `{#id.#field}` · `{#id|format}`)
    const isLost = (value: unknown) =>
      typeof value === "string" &&
      [...value.matchAll(/\{#([^{}|]+)/g)].some(([, name]) =>
        gone.some((id) => name === id || name!.startsWith(`${id}.`)),
      );
    return {
      label: "Bind data",
      ops: !gone.length
        ? []
        : itemTextPlaces(reader, ownerId, oneRow).flatMap(({ target, key }) =>
            isLost(readTargetProp(reader, target, key))
              ? setFields({
                  targets: [target],
                  props: { [key]: { kind: "remove" } },
                })(reader).ops
              : [],
          ),
    };
  };

/** Write a card field: the owner's patch at the position (empty = back to the template's). */
export function catalogCardFieldCommand(
  field: CatalogCardField,
  next: string,
  /** The bound collection's fields (ADR-341 — whether the token names a choice field). */
  schema?: readonly FieldMeaningSource[],
): CatalogCommand {
  // ADR-341 Decision 5 (V3) — a Badge · StatusLight text set to one choice field's token colors
  //   the node by the same field in the same command: the link is stored, the panel shows it.
  const token = /^\{(#?[^{}|\s]+)\}$/.exec(next)?.[1];
  const picked = token
    ? token.startsWith("#")
      ? schema?.find((item) => item.id === token.slice(1))
      : resolveField(schema, token)
    : undefined;
  const colors =
    field.key === "children" &&
    field.type !== undefined &&
    isFieldVariantTarget(field.type) &&
    !!fieldOptionsOf(picked ?? undefined);
  return setFields({
    targets: [field.target],
    props: {
      [field.key]:
        next === "" ? { kind: "remove" } : { kind: "set", value: next },
      ...(colors ? { variant: { kind: "set", value: next } } : {}),
    },
    label: "Edit item field",
  });
}

/**
 * ADR-310 Phase 4 — a Column's `key` edit in a bound Table: its Row template's cell reading the
 * column's old key reads the new one, in the same step (`renameTableColumnField`).
 */
export function catalogColumnKeyRenameCommands(
  workspace: CatalogWorkspace,
  recordId: string,
  nextKey: unknown,
): CatalogCommand[] {
  const root = workspace.root;
  const column = root.canvasInputs.get(recordId);
  if (!column || root.typeOf(column) !== "Column") return [];
  const header = root.canvasInputs.get(column.parentId);
  const table = header && root.canvasInputs.get(header.parentId);
  const target = table && workspace.positionOfRecord(table.id)?.target;
  if (!header || target?.kind !== "node") return [];
  const index = header.children
    .map((id) => root.canvasInputs.get(id))
    .filter((record) => record && root.typeOf(record) === "Column")
    .indexOf(column);
  if (index < 0) return [];
  const props = column.props as Record<string, unknown>;
  return [
    renameTableColumnField({
      tableId: target.id,
      columnIndex: index,
      before: resolveTableColumnKey(props, index),
      after: resolveTableColumnKey({ ...props, key: nextKey }, index),
    }),
  ];
}
