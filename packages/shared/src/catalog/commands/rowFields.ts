import {
  compileFieldTemplate,
  interpolateFieldTemplate,
} from "../../collections/fieldTemplate";
import { isFieldVariantTarget } from "../../collections/fieldMeaning";
import { ROW_TEMPLATE_BINDABLE_PROP_KEYS } from "../../collections/rowTemplateBindableProps";
import { isRichText } from "../document/textRuns";
import type {
  AuthoredValue,
  CatalogReader,
  NodeEntry,
  NodeId,
  WriteValue,
} from "../document/types";
import { catalogOriginContent } from "../document/rowSampleContent";
import { readOwnFields, readTargetProp } from "../resolution/fieldSource";
import {
  childPositions,
  nodePosition,
  type CatalogPosition,
} from "../resolution/positions";
import type { CatalogOperation } from "../transactions/transaction";
import { stageOver, type CatalogCommandPlan } from "./compose";
import { childList, CommandDraft, definitionTypeName, locate } from "./context";
import { setFields } from "./setFields";

/** The text a new list item shows (the Design "+"): 「Item 3」, a Tab · Tag by its own word. */
export const catalogNewItemText = (type: string, place: number): string =>
  `${["Tab", "Tag"].includes(type) ? type : "Item"} ${place}`;

/** Props outside the content list a row fills by a `{field}` (resolver `bindRowVariant` · `keyRowItem`). */
const ROW_ROLE_PROPS: Readonly<Record<string, readonly string[]>> = {
  EventCalendarEvent: ["start", "end", "allDay", "color", "resource"],
  TimelineItem: ["date"],
};
const rowPropsOf = (type: string): readonly string[] => [
  ...ROW_TEMPLATE_BINDABLE_PROP_KEYS,
  ...(isFieldVariantTarget(type) ? ["variant"] : []),
  ...(ROW_ROLE_PROPS[type] ?? []),
];

/** The parts a library item origin leaves for its row (`{label}` · `{icon}` …). */
const ITEM_PART_FIELD = /^\{(label|description|icon|shortcut|avatar)\}$/;

/** `value` as it reads with no row: its `{field}`s gone. Undefined = it names no field. */
function withoutRowFields(
  value: AuthoredValue | undefined,
): AuthoredValue | undefined {
  if (isRichText(value)) {
    let changed = false;
    const runs = value.runs.flatMap((run) => {
      const text = withoutRowFields(run.text);
      if (text === undefined) return [run];
      changed = true;
      return text === "" ? [] : [{ ...run, text: text as string }];
    });
    if (!changed) return undefined;
    return runs.length ? { ...value, runs } : "";
  }
  // (A `{{ state }}` text is no row field — the resolver's `bindRowValue`.)
  if (typeof value !== "string" || value.includes("{{")) return undefined;
  const compiled = compileFieldTemplate(value);
  if (!compiled?.tokenCount) return undefined;
  const text = interpolateFieldTemplate(compiled, null);
  return text.trim() ? text : "";
}

/** Whether a prop value names a row's field (`{name}`). */
export const readsRowFields = (value: AuthoredValue | undefined): boolean =>
  withoutRowFields(value) !== undefined;

/**
 * 2026-12-29 (a copied Table row showed 「{name}」): items that stopped being a bound list's row
 * template (`repeat` — ADR-310) read no row, so nothing fills the `{field}`s in them. Each goes: a
 * prop that is fields alone returns to its component's own value (a Cell to empty), a text keeps its
 * other words, and a library item's unfilled parts read as the "+" leaves them (「Item 3」, no icon ·
 * description). What reads rows of its own inside the item — a nested list's template, a node over
 * one item by key — keeps its fields.
 */
function clearRowFields(
  reader: CatalogReader,
  itemIds: readonly NodeId[],
): CatalogOperation[] {
  const stage = stageOver(reader);
  const ops: CatalogOperation[] = [];
  const apply = (next: readonly CatalogOperation[]) => {
    stage.apply(next);
    ops.push(...next);
  };
  const typeOf = (position: CatalogPosition): string => {
    try {
      return definitionTypeName(stage, position.definitionId);
    } catch {
      return "";
    }
  };
  /** The item's place among its list's items of its type. */
  const itemText = (id: NodeId): string => {
    const draft = new CommandDraft(stage);
    const type = typeOf(nodePosition(stage, id));
    const place = (childList(draft, locate(draft, id).parent) ?? []).filter(
      (sibling) => typeOf(nodePosition(stage, sibling)) === type,
    ).length;
    return catalogNewItemText(type, place);
  };
  /** The part an item's own copy of an origin position is (`{label}` — `textsOf`), as it reads it. */
  const copiedPart = (
    node: NodeEntry,
    key: string,
    itemId: NodeId,
  ): string | undefined => {
    const write = node.props[key];
    const origin = catalogOriginContent(stage.library, node)[key];
    return write?.kind === "set" &&
      write.value === origin?.value &&
      origin.of === typeOf(nodePosition(stage, itemId))
      ? ITEM_PART_FIELD.exec(String(origin.value))?.[1]
      : undefined;
  };
  const visit = (position: CatalogPosition, itemId: NodeId): void => {
    const { target } = position;
    const type = typeOf(position);
    const node = target.kind === "node" ? stage.getEntry(target.id) : undefined;
    if (node?.kind === "node") {
      if (node.repeat) return;
      const key = node.binding?.key;
      if (key !== undefined) {
        // (A key read from the row names no item now; any other key still does.)
        if (withoutRowFields(key) === undefined) return;
        apply([{ kind: "setNodeBinding", id: node.id, binding: undefined }]);
      }
    }
    const write = (key: string, value: WriteValue<AuthoredValue>) =>
      apply(
        setFields({ targets: [target], props: { [key]: value } })(stage).ops,
      );
    let hidden = false;
    for (const key of rowPropsOf(type)) {
      let left = withoutRowFields(readTargetProp(stage, target, key));
      if (left === undefined) continue;
      const part =
        node?.kind === "node" ? copiedPart(node, key, itemId) : undefined;
      if (part === "label") {
        write(key, { kind: "set", value: itemText(itemId) });
        continue;
      }
      if (part && target.kind === "node") {
        const draft = new CommandDraft(stage);
        draft.write({ ...draft.node(target.id), enabled: false });
        apply(draft.ops());
        return;
      }
      if (readOwnFields(stage, target).props[key]?.kind === "set") {
        write(
          key,
          left === "" ? { kind: "remove" } : { kind: "set", value: left },
        );
        left = withoutRowFields(readTargetProp(stage, target, key));
        if (left === undefined) continue;
      }
      // The template the position stands in names the field: a library item's part (「{label}」),
      // else the project's own component.
      const field = ITEM_PART_FIELD.exec(
        String(readTargetProp(stage, target, key)),
      )?.[1];
      if (target.kind === "node") {
        if (!field && !position.definitionId.startsWith("lib:"))
          write(key, { kind: "set", value: left });
        continue;
      }
      if (!position.sourceId.startsWith("lib:")) {
        write(key, { kind: "set", value: left });
        continue;
      }
      if (field === "label")
        write(key, { kind: "set", value: itemText(target.ownerId) });
      else if (field) {
        hidden = true;
        apply([
          {
            kind: "upsertDescendant",
            id: target.ownerId,
            override: {
              kind: "patch",
              address: target.address,
              enabled: false,
            },
          },
        ]);
      }
    }
    if (hidden) return;
    for (const child of childPositions(stage, position)) visit(child, itemId);
  };
  for (const id of itemIds) visit(nodePosition(stage, id), id);
  return ops;
}

/** `plan`, with the fields of the items it leaves without a row gone (`clearRowFields`). */
export function withRowFieldsCleared(
  reader: CatalogReader,
  plan: CatalogCommandPlan,
  itemIds: readonly NodeId[],
): CatalogCommandPlan {
  if (!itemIds.length) return plan;
  const stage = stageOver(reader);
  stage.apply(plan.ops);
  return { ...plan, ops: [...plan.ops, ...clearRowFields(stage, itemIds)] };
}
