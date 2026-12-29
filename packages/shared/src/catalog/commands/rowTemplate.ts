import { CATALOG_REPEAT_TYPES } from "../document/collectionItems";
import type { CatalogReader, NodeEntry, NodeId } from "../document/types";

import { catalogPairedTabPanels } from "./collections";
import { type CatalogCommand } from "./compose";
import { CommandDraft, definitionTypeName, fail } from "./context";

import { catalogInSelectValue } from "../document/selectValueShape";

import {
  dropPlacedRowKey,
  typeOf,
  nodeOf,
  catalogRowItemGroups,
  ownSegment,
  markTemplate,
  ownerItemGroups,
  writeRepeat,
} from "./structure";
import { readsRowFields, withRowFieldsCleared } from "./rowFields";
export {
  type CatalogRowTemplateMode,
  catalogRowItemGroups,
  catalogHasRowTemplate,
  markRowTemplates,
} from "./structure";

/** The static items a bound owner would keep or lose on `template` (the panel's 「기존 항목 N개」). */
export function catalogStaticItemCount(
  reader: CatalogReader,
  ownerId: NodeId,
): number {
  const groups = ownerItemGroups(reader, ownerId);
  // (A Tabs counts its Tabs — a panel goes with its Tab.)
  const items = groups.find((group) =>
    group.some((position) => typeOf(reader, position) !== "TabPanel"),
  );
  return (items ?? []).filter((position) => !nodeOf(reader, position)?.repeat)
    .length;
}

/**
 * ADR-310 ① — an item or section bound to data of its own repeats over it (a run of its own beside
 * the list's static items and other runs): binding marks it `repeat`, unbinding takes the mark off
 * (it stays one static item).
 */
export const setOwnRows =
  (id: NodeId, repeat: boolean): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    writeRepeat(draft, id, repeat);
    return { label: repeat ? "Bind data" : "Unbind data", ops: draft.ops() };
  };

/** ADR-310 — unbinding: the owner's row template stays as a static item (its `repeat` goes). */
export const clearRowTemplates =
  (ownerId: NodeId): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    for (const group of ownerItemGroups(reader, ownerId))
      for (const position of group)
        if (nodeOf(reader, position)?.repeat)
          writeRepeat(draft, (position.target as { id: NodeId }).id, false);
    return { label: "Unbind data", ops: draft.ops() };
  };

/** Give an item the root props that read row fields in the template it takes over from. */
function handRowFields(draft: CommandDraft, from: NodeEntry, id: NodeId): void {
  const to = draft.node(id);
  if (to.definitionId !== from.definitionId) return;
  const fields = Object.entries(from.props).filter(
    ([key, write]) =>
      write.kind === "set" &&
      readsRowFields(write.value) &&
      !(to.props[key]?.kind === "set" && readsRowFields(to.props[key].value)),
  );
  if (fields.length)
    draft.write({
      ...to,
      props: { ...to.props, ...Object.fromEntries(fields) },
    });
}

/**
 * ADR-310 §4.4 「템플릿 바꾸기」 — the item becomes its bound list's rows' template: the mark moves
 * to it from the other items of its level (a Tab takes its TabPanel along). One step.
 */
export const setRowTemplate =
  (input: { itemId: NodeId }): CatalogCommand =>
  (reader) => {
    const label = "Use as row template";
    const draft = new CommandDraft(reader);
    const item = draft.node(input.itemId);
    let type = "";
    try {
      type = definitionTypeName(reader, item.definitionId);
    } catch {
      type = "";
    }
    // S2 체크리스트 §9.3: a node of a Select's value shape repeats per item of the Select — its rows
    // are the Select's (no bound owner of its own to find).
    if (
      catalogInSelectValue(
        input.itemId,
        (id) => reader.getEntry(id),
        (id) => reader.ownerOf(id),
        (definitionId) => {
          try {
            return definitionTypeName(reader, definitionId);
          } catch {
            return "";
          }
        },
        (templateId) =>
          templateId.startsWith("lib:")
            ? reader.library.templates.get(templateId as never)?.definitionId
            : (
                reader.getEntry(templateId) as
                  { definitionId?: NodeEntry["definitionId"] } | undefined
              )?.definitionId,
      )
    ) {
      writeRepeat(draft, input.itemId, true);
      return { label, ops: draft.ops() };
    }
    if (!CATALOG_REPEAT_TYPES.has(type))
      return fail("REPEAT_NOT_ITEM", input.itemId);
    // The bound owner the item's rows come from: the nearest bound ancestor whose levels hold it.
    for (
      let id: string | undefined = reader.ownerOf(input.itemId);
      id;
      id = reader.ownerOf(id)
    ) {
      const owner = reader.getEntry(id);
      if (owner?.kind !== "node" || !owner.binding) continue;
      const groups = catalogRowItemGroups(reader, owner.id);
      const group = groups.find((level) =>
        level.some(
          (position) =>
            position.target.kind === "node" &&
            position.target.id === input.itemId,
        ),
      );
      if (!group) continue;
      const panels =
        type === "Tab"
          ? catalogPairedTabPanels(draft, { kind: "node", id: input.itemId })
              .filter((panel) => panel.kind === "node")
              .map((panel) => (panel as { id: NodeId }).id)
          : [];
      const panelLevel = panels.length
        ? groups.find((level) =>
            level.some(
              (position) =>
                position.target.kind === "node" &&
                panels.includes(position.target.id),
            ),
          )
        : undefined;
      // The items that gave their rows up are static now: no row fills their fields (as in a copy).
      const released: NodeId[] = [];
      for (const level of [group, ...(panelLevel ? [panelLevel] : [])]) {
        const taker = level.flatMap(({ target }) =>
          target.kind === "node" &&
          (target.id === input.itemId || panels.includes(target.id))
            ? [target.id]
            : [],
        );
        for (const position of level) {
          if (position.target.kind !== "node" || ownSegment(reader, position))
            continue;
          const { id: itemId } = position.target;
          if (taker.includes(itemId)) continue;
          const before = draft.node(itemId);
          if (!before.repeat) continue;
          writeRepeat(draft, itemId, false);
          if (type !== "Tab") dropPlacedRowKey(draft, itemId);
          released.push(itemId);
          // (The item's own row fields — a page list's `{route}` link — go on to the new template.)
          for (const id of taker) handRowFields(draft, before, id);
        }
        // (A Table's Row reads its columns' fields.)
        for (const id of taker) markTemplate(draft, owner.id, id);
      }
      return withRowFieldsCleared(
        reader,
        { label, ops: draft.ops(), selectAfter: [input.itemId] },
        released,
      );
    }
    return fail("NOT_IN_BOUND_LIST", input.itemId);
  };

/**
 * ADR-310 Phase 4 — a bound Table's column read under a new key (its `key` edit): the Row
 * template's cell in that column that reads exactly `{before}` reads `{after}` — the cells follow
 * the column as the old synthesized cells did. A cell the author wrote otherwise is left alone.
 */
export const renameTableColumnField =
  (input: {
    tableId: NodeId;
    /** The column's place among the header's Columns (a row's cells pair with them by place). */
    columnIndex: number;
    before: string;
    after: string;
  }): CatalogCommand =>
  (reader) => {
    const label = "Rename column";
    const draft = new CommandDraft(reader);
    if (input.before === input.after) return { label, ops: [] };
    for (const group of catalogRowItemGroups(reader, input.tableId))
      for (const position of group) {
        const row = nodeOf(reader, position);
        if (!row?.repeat || typeOf(reader, position) !== "Row") continue;
        const cellId = row.children[input.columnIndex];
        const cell = cellId ? reader.getEntry(cellId) : undefined;
        if (cell?.kind !== "node") continue;
        const text = cell.props.children;
        if (text?.kind !== "set" || text.value !== `{${input.before}}`)
          continue;
        draft.write({
          ...cell,
          props: {
            ...cell.props,
            children: { kind: "set", value: `{${input.after}}` },
          },
        });
      }
    return { label, ops: draft.ops() };
  };
