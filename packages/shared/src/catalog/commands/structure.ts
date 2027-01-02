import { catalogFixedPart } from "../document/originFork";
import { movingValues } from "./compose";
import { componentTypeSet } from "../../domain/componentTraits";
import { catalogIsEmptyState } from "../nesting/nestingRules";
import {
  absoluteStart,
  layoutIsAbsolute,
  shiftAbsoluteLayout,
} from "../document/absoluteLayout";
import { cloneNodeSubgraph, connectCopiedFilterBars } from "../document/clone";
import { catalogLinkedCopyEntry } from "../document/templateLocalizedProps";
import {
  CATALOG_EXPANSION_GROUP_TYPES,
  catalogGroupSelectionProps,
} from "../runtime/groupSelection";
import { ownedChildren, referencedIds, tokenRefs } from "../document/graph";
import {
  catalogShowWhenRefs,
  catalogStateKeysOf,
} from "../document/stateOwnerRefs";
import type {
  CatalogEntry,
  CatalogReader,
  DefinitionEntry,
  DefinitionId,
  EntryId,
  InteractionEntry,
  NodeEntry,
  NodeId,
  ProjectEntry,
  StateVariableEntry,
  TemplateId,
  TokenEntry,
  LayoutWrites,
} from "../document/types";
import {
  stageOver,
  type CatalogCommand,
  type CatalogCommandPlan,
} from "./compose";

import { CatalogStage } from "../transactions/transaction";
import { OWNER_DRAWN_PART_OWNERS } from "../resolvers/resolveDelegatedChildFontSize";
import {
  assertNestable,
  assertNestableUnder,
  childList,
  CommandDraft,
  definitionTypeName,
  fail,
  isWithin,
  locate,
  parentAncestorTypes,
  templateDefinitionId,
  overrideAt,
  sameAddress,
  setChildList,
  topLevel,
  type EditTarget,
  type NodeParent,
} from "./context";
import {
  detachInto,
  ensureChildList,
  ownSlotContents,
  type NewId,
} from "./materialize";
import { pruneMovedPropertyTargets } from "./properties";
import {
  catalogCopiesAsStaticItems,
  catalogKeyHostOf,
  catalogSameKeyHost,
  withFreshItemKeys,
  catalogItemListOf,
  catalogPairedTabPanels,
  catalogPanelHostOf,
  catalogPanelOwnerOf,
  catalogPanelPlaceOf,
  dropTableColumnTemplateCells,
  tableAlignedIn,
  tableColumnCells,
  tableColumnOrder,
  tableColumnSpanningCells,
} from "./collections";
import {
  RAC_REQUIRED_PART_TYPES,
  RAC_REQUIRED_PARTS,
  requiredPartOwner,
} from "../nesting/requiredParts";
import {
  assertResizableDuplicate,
  assertResizableMove,
  catalogResizableHandleOf,
  catalogResizablePairedDeletes,
  catalogResizablePanelInGroup,
  reweaveResizableGroup,
} from "./resizablePairs";
import { subtree, removeWithReferrers, withSuggested } from "./properties";
import { catalogAppendIndex } from "./appendIndex";
import { layoutAppendIndex } from "./layoutContainer";
import {
  CATALOG_ROW_ITEM_TYPES,
  GROUP_REPEAT_ITEMS,
} from "../document/collectionItems";

import {
  childPositions,
  nodePosition,
  type CatalogPosition,
} from "../resolution/positions";
import { inDocumentOrder } from "./documentOrder";
import { fillTableTemplateCells } from "./collections";
import { withRowFieldsCleared } from "./rowFields";

import { catalogGanttOfTable } from "../document/ganttIdentity";

export { catalogAppendIndex } from "./appendIndex";

export { subtree, removeWithReferrers } from "./properties";

/**
 * ADR-248 Phase 4b structure commands: insert, move/reorder, remove, duplicate, copy and paste.
 * Each is one transaction; nodes are placed in a page, an owned node, or an instance's container
 * position (materialized into a `fillSlot` on first use).
 */

type Related = StateVariableEntry | InteractionEntry;

const clampIndex = (index: number | undefined, length: number): number =>
  index === undefined || index < 0 || index > length ? length : index;

export function addRelated(
  draft: CommandDraft,
  related: readonly Related[],
): void {
  if (!related.length) return;
  for (const entry of related) draft.create(entry);
  const project = draft.project();
  draft.write({
    ...project,
    stateVariableIds: [
      ...project.stateVariableIds,
      ...related
        .filter((entry) => entry.kind === "stateVariable")
        .map((entry) => entry.id as EntryId<"stateVariable">),
    ],
    interactionIds: [
      ...project.interactionIds,
      ...related
        .filter((entry) => entry.kind === "interaction")
        .map((entry) => entry.id as EntryId<"interaction">),
    ],
  });
}

const COLLECTION_ITEM_TYPES = componentTypeSet("staticCollectionItem");

/**
 * Where a node put into an owned collection item goes (2026-10-14): the content of the item's
 * origin template, at the index given — as into an item that is a template position (`listParent`
 * collapses it into that root). A placed collection holds its items as its own nodes now (and its
 * "+" always did): without this an item took new content only after its template's (a GridList
 * item's selection Checkbox at index 0 stood last). An item with own children keeps its list.
 */
export function itemContentParent(
  draft: CommandDraft,
  parent: NodeParent,
): NodeParent {
  const root = originRootPosition(draft, parent);
  if (!root) return parent;
  let type: string;
  try {
    type = definitionTypeName(
      draft.reader,
      draft.node(root.ownerId).definitionId,
    );
  } catch {
    return parent;
  }
  return COLLECTION_ITEM_TYPES.has(type) ? root : parent;
}

/** The root position of a library origin's instance that has no children beside its template's. */
function originRootPosition(
  draft: CommandDraft,
  parent: NodeParent,
): Extract<NodeParent, { kind: "descendant" }> | undefined {
  if (parent.kind !== "node") return undefined;
  const node = draft.node(parent.id);
  if (node.children.length || !node.definitionId.startsWith("lib:"))
    return undefined;
  const definition = draft.reader.library.definitions.get(
    node.definitionId as `lib:definition:${string}`,
  );
  const rootId =
    definition?.mode === "composite" ? definition.templateRootId : undefined;
  return rootId
    ? {
        kind: "descendant",
        ownerId: node.id,
        address: { instances: [node.id], templatePath: [rootId as TemplateId] },
      }
    : undefined;
}

/**
 * The list a node put into a placed collection joins: the one its items are in (`ownSlotContents`
 * — the root position's fill). The node's own `children` are drawn after that list, past its empty
 * state: an item put there could stand nowhere but last (2026-12-29). A collection that has own
 * children already keeps them. An index given with the node counts its own `children` (none are
 * left — an item cut from there goes back): in the other list that is its end.
 */
function filledListPlace(
  draft: CommandDraft,
  place: { parent: NodeParent; index?: number },
): { parent: NodeParent; index?: number } {
  const root = originRootPosition(draft, place.parent);
  return root && childList(draft, root) ? { parent: root } : place;
}

/** Items put on their collection go into the part that holds them (`catalogItemListOf`). */
function listForItems(
  draft: CommandDraft,
  parent: NodeParent,
  definitionIds: readonly DefinitionId[],
): NodeParent {
  if (parent.kind === "page") return parent;
  const types = definitionIds.map((id) => {
    try {
      return definitionTypeName(draft.reader, id);
    } catch {
      return "";
    }
  });
  return catalogItemListOf(draft, parent, types);
}

function placeAt(
  draft: CommandDraft,
  parent: NodeParent,
  index: number | undefined,
  ids: readonly NodeId[],
  newId: NewId,
): void {
  const list = ensureChildList(draft, parent, newId);
  const at = clampIndex(
    index ??
      catalogAppendIndex(
        draft,
        list,
        ids,
        parentAncestorTypes(draft, parent)[0],
      ),
    list.length,
  );
  setChildList(draft, parent, [
    ...list.slice(0, at),
    ...ids,
    ...list.slice(at),
  ]);
}

export interface InsertNodesInput {
  parent: NodeParent;
  /** Position in the parent's children; out of range = the end, absent = also, but before a layout's footer. */
  index?: number;
  /** The new subtree records (every ID new), roots first or in any order. */
  entries: readonly NodeEntry[];
  rootIds: readonly NodeId[];
  /** Owned state variables and interactions of the new nodes. */
  related?: readonly Related[];
  newId: NewId;
  label?: string;
  /** The Code view: it states every key — a repeated one stays as written. */
  asWritten?: boolean;
}
export const insertNodes =
  (input: InsertNodesInput): CatalogCommand =>
  (reader) => {
    const plan = placeNew(input)(reader);
    return input.asWritten
      ? plan
      : withFreshItemKeys(
          reader,
          plan,
          input.parent,
          input.rootIds,
          input.newId,
        );
  };
const placeNew =
  (input: InsertNodesInput): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const byId = new Map(input.entries.map((entry) => [entry.id, entry]));
    assertNestable(
      draft,
      input.parent,
      input.rootIds.map(
        (id) => byId.get(id)?.definitionId ?? fail("ROOT_NOT_IN_ENTRIES", id),
      ),
    );
    for (const entry of input.entries) draft.create(entry);
    addRelated(draft, input.related ?? []);
    const content = {
      parent: itemContentParent(draft, input.parent),
      index:
        input.index ??
        (input.asWritten || input.parent.kind !== "node"
          ? undefined
          : layoutAppendIndex(
              reader,
              input.parent.id,
              input.rootIds.map((id) => byId.get(id)),
            )),
    };
    const place = input.asWritten ? content : filledListPlace(draft, content);
    placeAt(draft, place.parent, place.index, input.rootIds, input.newId);
    ownSlotContents(draft, input.rootIds, input.newId);
    assertTablesAligned(
      draft,
      input.parent.kind === "node"
        ? [input.parent.id]
        : input.parent.kind === "descendant"
          ? [input.parent.ownerId]
          : [],
    );
    // (Only entries that carry a condition can be unlinked by being placed.)
    if (input.entries.some((entry) => entry.showWhen))
      assertStateOwnersLinked(draft, input.rootIds);
    const plan = {
      label: input.label ?? "Insert",
      ops: draft.ops(),
      selectAfter: input.rootIds,
    };
    // ADR-310: a list placed already bound (a filter's result list, a paste, the AI) gets its rows'
    // template as binding it would — its first item (`markRowTemplates`, a no-op when it has one).
    const bound = input.entries.filter((entry) => entry.binding);
    if (!bound.length) return plan;
    const stage = stageOver(reader);
    stage.apply(plan.ops);
    const ops = [...plan.ops];
    for (const entry of bound) {
      const marked = markRowTemplates({
        ownerId: entry.id,
        newId: input.newId,
      })(stage);
      stage.apply(marked.ops);
      ops.push(...marked.ops);
    }
    return { ...plan, ops };
  };

/**
 * ADR-256 Decision 5 — refuse a command that takes a part RAC needs away from its owner. Judged on
 * the command's result: every owner above a node the command takes away (deleted, moved, released by
 * an ungroup) still holds a part of each kind it held before — in its own subtree, not under a nearer
 * owner of that kind. So a twin beside the part, a move inside the owner, wrapping or unwrapping it
 * stay allowed; deleting it (or every twin at once, or a wrapper around it), moving it to another
 * owner, or ungrouping the part itself are refused. Call after the command's writes.
 */
const carriedAnswers = new WeakMap<
  CatalogReader,
  { revision: number; answers: Map<NodeId, boolean> }
>();
function carriedMemo(reader: CatalogReader): Map<NodeId, boolean> {
  let memo = carriedAnswers.get(reader);
  if (!memo || memo.revision !== reader.revision) {
    memo = { revision: reader.revision, answers: new Map() };
    carriedAnswers.set(reader, memo);
  }
  return memo.answers;
}

function assertRequiredPartsKept(
  draft: CommandDraft,
  touched: readonly NodeId[],
): void {
  const reader = draft.reader;
  const typeOf = (definitionId: DefinitionId) =>
    definitionTypeName(reader, definitionId);
  // Types first (the canvas menu plans a delete on every selection, several times — ADR-246
  // counts): a node the command takes away can cost an owner a part only if it is one or holds
  // one. An owner inside it goes along with its own parts. The answer is the revision's (read
  // before the writes), remembered per revision; a composed command's stage changes within one.
  const carriesPart = (id: NodeId) => {
    const memo =
      reader instanceof CatalogStage ? undefined : carriedMemo(reader);
    const known = memo?.get(id);
    if (known !== undefined) return known;
    let found = false;
    const stack: NodeId[] = [id];
    while (stack.length && !found) {
      const entry = reader.getEntry(stack.pop()!);
      if (entry?.kind !== "node") continue;
      const type = typeOf(entry.definitionId);
      if (RAC_REQUIRED_PART_TYPES.has(type)) found = true;
      else if (!(type in RAC_REQUIRED_PARTS))
        stack.push(...ownedChildren(entry));
    }
    memo?.set(id, found);
    return found;
  };
  if (!touched.some(carriesPart)) return;
  const owners = new Set<NodeId>();
  for (const id of touched)
    for (
      let cursor = reader.ownerOf(id);
      cursor;
      cursor = reader.ownerOf(cursor)
    ) {
      const entry = reader.getEntry(cursor);
      if (entry?.kind !== "node") break;
      if (typeOf(entry.definitionId) in RAC_REQUIRED_PARTS)
        owners.add(entry.id);
    }
  const before = (id: string) => reader.getEntry(id);
  const after = (id: string) => draft.read(id);
  for (const ownerId of owners) {
    const owner = draft.read(ownerId);
    // The owner goes too (a whole Slider deleted): nothing is left without its part.
    if (owner?.kind !== "node") continue;
    const type = typeOf(owner.definitionId);
    for (const kinds of RAC_REQUIRED_PARTS[type] ?? [])
      if (
        !holdsPart(reader, after, ownerId, kinds, typeOf) &&
        holdsPart(reader, before, ownerId, kinds, typeOf)
      )
        fail("REQUIRED_PART_NOT_REMOVABLE", `${type}>${kinds.join("|")}`);
  }
}

/** RAC Table parts a command can misalign (G0 ⑨ — a row's cells against the header's columns). */
const TABLE_PART_TYPES: ReadonlySet<string> = new Set([
  "Table",
  "TableHeader",
  "TableBody",
  "TableFooter",
  "Column",
  "Row",
  "Cell",
]);

/**
 * A node's type in the revision a command reads (before its writes), remembered per revision: the
 * canvas menu plans a delete on every selection, several times (ADR-246 counts) — the table checks
 * read each id's type once. Empty for an id the revision does not hold (a new node).
 */
const typeAnswers = new WeakMap<
  CatalogReader,
  { revision: number; answers: Map<string, string> }
>();
function revisionType(reader: CatalogReader, id: string): string {
  let memo =
    reader instanceof CatalogStage ? undefined : typeAnswers.get(reader);
  if (
    !(reader instanceof CatalogStage) &&
    (!memo || memo.revision !== reader.revision)
  ) {
    memo = { revision: reader.revision, answers: new Map() };
    typeAnswers.set(reader, memo);
  }
  const known = memo?.answers.get(id);
  if (known !== undefined) return known;
  const entry = reader.getEntry(id);
  const type =
    entry?.kind === "node"
      ? definitionTypeName(reader, entry.definitionId)
      : "";
  memo?.answers.set(id, type);
  return type;
}

/**
 * Whether the revision holds a RAC Table at all (an owned `Table`, or an instance of the palette's
 * Table origin) — a document without one skips the table checks without reading a node.
 */
const TABLE_DEFINITIONS = [
  "lib:definition:type-Table",
  "lib:definition:origin-component-table",
] as const;
const tableAnswers = new WeakMap<
  CatalogReader,
  { revision: number; has: boolean }
>();
function holdsRacTable(reader: CatalogReader): boolean {
  const known = tableAnswers.get(reader);
  if (known && known.revision === reader.revision) return known.has;
  const has = TABLE_DEFINITIONS.some(
    (definitionId) => reader.instancesOf(definitionId).size > 0,
  );
  if (!(reader instanceof CatalogStage))
    tableAnswers.set(reader, { revision: reader.revision, has });
  return has;
}

/**
 * ADR-256 Phase 5i-3 — refuse a command whose result leaves a RAC Table with a row whose cell count
 * differs from its column count (RAC throws — G0 ⑨) when the table was aligned before. `near`: the
 * nodes the command took away, moved or released, and the parents it placed under — their Table
 * ancestors are judged. A command that touches no table part pays one type read per id.
 */
export function assertTablesAligned(
  draft: CommandDraft,
  near: readonly string[],
): void {
  const reader = draft.reader;
  // (A Table the command adds is not one the revision held — its rows are its own, built aligned.)
  if (!holdsRacTable(reader)) return;
  const tables = new Set<NodeId>();
  for (const id of near) {
    if (!TABLE_PART_TYPES.has(revisionType(reader, id))) continue;
    for (
      let cursor: string | undefined = id;
      cursor;
      cursor = reader.ownerOf(cursor) ?? undefined
    ) {
      const type = revisionType(reader, cursor);
      if (type === "Table") tables.add(cursor as NodeId);
      if (!TABLE_PART_TYPES.has(type)) break;
    }
  }
  for (const tableId of tables) {
    if (tableAlignedIn(draft, tableId) !== false) continue;
    if (tableAlignedIn(new CommandDraft(reader), tableId) === false) continue;
    fail("TABLE_CELLS_NOT_ALIGNED", tableId);
  }
}

/**
 * The cells the RAC Table columns among `targets` take along (deleted or hidden with them — G0 ⑨),
 * not already targets. A command without a Column pays one type read per owned target.
 */
function tableColumnCellTargets(
  reader: CatalogReader,
  draft: CommandDraft,
  targets: readonly EditTarget[],
): EditTarget[] {
  if (!holdsRacTable(reader)) return [];
  const key = (target: EditTarget) =>
    target.kind === "node"
      ? target.id
      : `${target.ownerId}|${target.address.instances.join(",")}|${target.address.templatePath.join(",")}`;
  const taken = new Set(targets.map(key));
  const cells: EditTarget[] = [];
  for (const target of targets) {
    if (target.kind === "node" && revisionType(reader, target.id) !== "Column")
      continue;
    for (const cell of tableColumnCells(draft, target)) {
      if (cell.kind === "page" || taken.has(key(cell))) continue;
      taken.add(key(cell));
      cells.push(cell);
    }
  }
  return cells;
}

/**
 * ADR-256 Phase 5 Round 12 — the targets of a hiding edit (`enabled` · responsive `visibility`) in
 * a RAC Table: a column's cells are hidden and shown with it, and an edit that leaves a row with
 * a cell count other than the column count at some breakpoint is refused (RAC throws — G0 ⑨).
 */
export function tableHidingTargets(
  reader: CatalogReader,
  targets: readonly EditTarget[],
  field: "enabled" | "visibility",
  value: NodeEntry["enabled"] | NodeEntry["visibility"],
): readonly EditTarget[] {
  if (!holdsRacTable(reader)) return targets;
  const draft = new CommandDraft(reader);
  // ADR-257 Phase 2: a column crossed by a cell spanning others cannot hide alone (the span would
  // outgrow the shown columns at that breakpoint).
  for (const target of targets)
    if (
      (target.kind !== "node" ||
        revisionType(reader, target.id) === "Column") &&
      tableColumnSpanningCells(draft, target).length
    )
      fail(
        "TABLE_CELLS_NOT_ALIGNED",
        target.kind === "node" ? target.id : target.ownerId,
      );
  const all = [...targets, ...tableColumnCellTargets(reader, draft, targets)];
  for (const target of all) {
    if (target.kind === "node") {
      const { [field]: _old, ...rest } = draft.node(target.id);
      draft.write(
        value === undefined ? (rest as NodeEntry) : { ...rest, [field]: value },
      );
      continue;
    }
    const owner = draft.node(target.ownerId);
    const current = overrideAt(owner, target.address);
    // (A position holding the instance's own child list keeps it.)
    const patch =
      current && current.kind !== "replace"
        ? current
        : { kind: "patch" as const, address: target.address };
    const { [field]: _old, ...rest } = patch;
    draft.write({
      ...owner,
      descendantOverrides: [
        ...owner.descendantOverrides.filter(
          (item) => !sameAddress(item.address, target.address),
        ),
        value === undefined ? rest : { ...rest, [field]: value },
      ] as NodeEntry["descendantOverrides"],
    });
  }
  assertTablesAligned(
    draft,
    all.map((target) => (target.kind === "node" ? target.id : target.ownerId)),
  );
  return all;
}

/**
 * ADR-256 Decision 7 · breakdown §1-1 — refuse a command that unlinks a stored state owner: after
 * the command's writes, every `showWhen` reference by address (`{ ancestor: nodeId | address }`) in
 * the nodes the command placed, moved or released must still name an ancestor that gives the key
 * (an instance's address: the instance holds the node). A reference by type or the nearest owner
 * is never refused. Call after the command's writes.
 */
export function assertStateOwnersLinked(
  draft: CommandDraft,
  touched: readonly NodeId[],
): void {
  const reader = draft.reader;
  /** Whether `nodeId` is in the subtrees of `ids` (owned children, fill-slot children). */
  const within = (ids: readonly string[], nodeId: string): boolean => {
    const stack = [...ids];
    while (stack.length) {
      const id = stack.pop()!;
      if (id === nodeId) return true;
      const entry = draft.read(id);
      if (entry?.kind === "node") stack.push(...ownedChildren(entry));
    }
    return false;
  };
  const holds = (ownerId: string, nodeId: string): boolean => {
    const owner = draft.read(ownerId);
    return owner?.kind === "node" && within(ownedChildren(owner), nodeId);
  };
  /** A template's subtree positions (root first), or none. */
  const templateIds = (rootId: string): Set<string> => {
    const ids = new Set<string>();
    const stack = [rootId];
    while (stack.length) {
      const id = stack.pop()!;
      if (ids.has(id)) continue;
      ids.add(id);
      stack.push(...templateChildren(reader, id));
    }
    return ids;
  };
  /**
   * The type at an instance address's target, if the address exists: each nested instance step is
   * a position of the previous definition's template, and the path is root-to-target in the last.
   */
  const addressTarget = (
    instance: NodeEntry,
    address: { instances: readonly string[]; templatePath: readonly string[] },
  ): string | undefined => {
    let definitionId: DefinitionId = instance.definitionId;
    for (const step of address.instances.slice(1)) {
      const rootId = definitionTemplateRoot(reader, definitionId);
      if (!rootId || !templateIds(rootId).has(step)) return undefined;
      definitionId = templateDefinitionId(reader, step);
    }
    const rootId = definitionTemplateRoot(reader, definitionId);
    const path = address.templatePath;
    if (!rootId || path[0] !== rootId) return undefined;
    for (let index = 1; index < path.length; index += 1)
      if (!templateChildren(reader, path[index - 1]!).includes(path[index]!))
        return undefined;
    return definitionTypeName(
      reader,
      templateDefinitionId(reader, path[path.length - 1]!),
    );
  };
  /**
   * Whether a node stands under an instance's template position: it is in a slot the instance
   * fills (at the same nested step) at or below that position.
   */
  const underPosition = (
    instance: NodeEntry,
    address: { instances: readonly string[]; templatePath: readonly string[] },
    nodeId: string,
  ): boolean =>
    instance.descendantOverrides.some(
      (item) =>
        item.kind === "fillSlot" &&
        item.address.instances.length === address.instances.length &&
        item.address.instances.every(
          (id, at) => id === address.instances[at],
        ) &&
        address.templatePath.every(
          (id, at) => item.address.templatePath[at] === id,
        ) &&
        within(item.childIds, nodeId),
    );
  /** `node`'s references, judged as standing at `holder` (itself, or the instance showing it). */
  const check = (
    node: NodeEntry,
    holder: NodeId,
    inside?: ReadonlySet<string>,
  ) => {
    for (const { key, from } of catalogShowWhenRefs(node.showWhen!)) {
      if (!from || !("ancestor" in from) || "local" in from.ancestor) continue;
      const ancestor = from.ancestor;
      // (A template's reference to a position of its own templates follows its instance.)
      if ("nodeId" in ancestor && inside?.has(ancestor.nodeId)) continue;
      const ownerId =
        "nodeId" in ancestor ? ancestor.nodeId : ancestor.address.instances[0]!;
      const owner = draft.read(ownerId);
      let linked = owner?.kind === "node" && holds(ownerId, holder);
      if (linked && "address" in ancestor) {
        const type = addressTarget(owner as NodeEntry, ancestor.address);
        linked =
          !!type &&
          catalogStateKeysOf(type).includes(key) &&
          underPosition(owner as NodeEntry, ancestor.address, holder);
      } else if (linked)
        linked = catalogStateKeysOf(
          definitionTypeName(reader, (owner as NodeEntry).definitionId),
        ).includes(key);
      if (!linked) fail("STATE_OWNER_UNLINKED", `${node.id}>${key}`);
    }
  };
  /**
   * A project component's template nodes (and the templates of project components nested in it)
   * reading an owner outside them: judged at `instance`.
   */
  const checkTemplate = (instance: NodeEntry) => {
    const template = new Set<string>();
    const nodes: NodeEntry[] = [];
    const seen = new Set<string>();
    const collect = (definitionId: DefinitionId) => {
      if (definitionId.startsWith("lib:") || seen.has(definitionId)) return;
      seen.add(definitionId);
      const rootId = definitionTemplateRoot(reader, definitionId);
      if (!rootId) return;
      const stack = [rootId];
      while (stack.length) {
        const entry = draft.read(stack.pop()!);
        if (entry?.kind !== "node" || template.has(entry.id)) continue;
        template.add(entry.id);
        nodes.push(entry);
        collect(entry.definitionId);
        stack.push(...ownedChildren(entry));
      }
    };
    collect(instance.definitionId);
    for (const node of nodes)
      if (node.showWhen) check(node, instance.id, template);
  };
  const stack = [...touched];
  while (stack.length) {
    const entry = draft.read(stack.pop()!);
    if (entry?.kind !== "node") continue;
    if (entry.showWhen) check(entry, entry.id);
    checkTemplate(entry);
    stack.push(...ownedChildren(entry));
  }
}

/** Owner parts RAC draws as their own scope (an overlay, a list): what is inside is not the owner's. */
const PART_SCOPE_TYPES: ReadonlySet<string> = new Set([
  "Dialog",
  "Popover",
  "Modal",
  "Tooltip",
  "SheetOverlay",
  "ListBox",
]);

/**
 * Where the search for an owner's part of `kinds` stops: a nearer owner of the same kind keeps what
 * it holds, and the owner's overlay · list part is not this one (a Button in a DialogTrigger's
 * Modal or a Select's ListBox is not its trigger — G5 example 9). A part inside another part (a
 * Slider's thumb in its track) is found.
 */
function partSearchStop(
  ownerType: string,
  kinds: readonly string[],
): (type: string) => boolean {
  const others = (RAC_REQUIRED_PARTS[ownerType] ?? [])
    .flat()
    .filter((kind) => !kinds.includes(kind) && PART_SCOPE_TYPES.has(kind));
  return (type) =>
    others.includes(type) ||
    (RAC_REQUIRED_PARTS[type]?.some((alternatives) =>
      alternatives.some((kind) => kinds.includes(kind)),
    ) ??
      false);
}

/** Whether the owner holds a node of one of `kinds` (not under a nearer owner of that kind). */
function holdsPart(
  reader: CatalogReader,
  read: (id: string) => CatalogEntry | undefined,
  ownerId: NodeId,
  kinds: readonly string[],
  typeOf: (definitionId: DefinitionId) => string,
): boolean {
  const owner = read(ownerId);
  if (owner?.kind !== "node") return false;
  const ownerType = typeOf(owner.definitionId);
  const nearer = partSearchStop(ownerType, kinds);
  // Its own nodes (children, fill-slot children, replacements) …
  const stack = ownedChildren(owner);
  while (stack.length) {
    const entry = read(stack.pop()!);
    if (entry?.kind !== "node") continue;
    const type = typeOf(entry.definitionId);
    if (kinds.includes(type)) return true;
    if (!nearer(type)) stack.push(...ownedChildren(entry));
  }
  // … and, for an instance, the template positions it still shows (not hidden, not replaced).
  const rootId = definitionTemplateRoot(reader, owner.definitionId);
  return rootId
    ? showsPart(reader, read, owner, [rootId], ownerType, kinds, typeOf, false)
    : false;
}

/**
 * Whether an instance still shows a part of `kinds` under its template position `ownerPath` (the
 * owner's own position — not hidden, not replaced) — in its template, and (`withFills`) in the
 * nodes filling a position there (`partSearchStop`).
 */
function showsPart(
  reader: CatalogReader,
  read: (id: string) => CatalogEntry | undefined,
  instance: NodeEntry,
  ownerPath: readonly string[],
  ownerType: string,
  kinds: readonly string[],
  typeOf: (definitionId: DefinitionId) => string,
  withFills: boolean,
): boolean {
  const nearer = partSearchStop(ownerType, kinds);
  const local = instance.descendantOverrides.filter(
    (item) => item.address.instances.length === 1,
  );
  const gone = local
    .filter((item) => item.kind === "replace" || item.enabled === false)
    .map((item) => item.address.templatePath.join("\n"));
  const shown = (path: readonly string[]) => {
    const key = path.join("\n");
    return !gone.some(
      (hidden) => key === hidden || key.startsWith(`${hidden}\n`),
    );
  };
  const positions: string[][] = templateChildren(
    reader,
    ownerPath[ownerPath.length - 1]!,
  ).map((child) => [...ownerPath, child]);
  const reached: string[] = [];
  while (positions.length) {
    const path = positions.pop()!;
    if (!shown(path)) continue;
    reached.push(path.join("\n"));
    const id = path[path.length - 1]!;
    const type = definitionTypeName(reader, templateDefinitionId(reader, id));
    if (kinds.includes(type)) return true;
    if (!nearer(type))
      positions.push(
        ...templateChildren(reader, id).map((child) => [...path, child]),
      );
  }
  if (!withFills) return false;
  const stack = local.flatMap((item) =>
    item.kind === "fillSlot" &&
    reached.includes(item.address.templatePath.join("\n"))
      ? [...item.childIds]
      : [],
  );
  while (stack.length) {
    const entry = read(stack.pop()!);
    if (entry?.kind !== "node") continue;
    const type = typeOf(entry.definitionId);
    if (kinds.includes(type)) return true;
    if (!nearer(type)) stack.push(...ownedChildren(entry));
  }
  return false;
}

/** A composite definition's template root (library or project), if any. */
function definitionTemplateRoot(
  reader: CatalogReader,
  definitionId: DefinitionId,
): string | undefined {
  const definition = definitionId.startsWith("lib:")
    ? reader.library.definitions.get(definitionId as `lib:definition:${string}`)
    : reader.getEntry(definitionId);
  if (!definition || ("kind" in definition && definition.kind !== "definition"))
    return undefined;
  const { mode, templateRootId } = definition as {
    mode?: string;
    templateRootId?: string;
  };
  return mode === "composite" ? templateRootId : undefined;
}

/** A template position's children: a library template node's, or a project template node's own. */
function templateChildren(reader: CatalogReader, id: string): string[] {
  if (id.startsWith("lib:"))
    return [
      ...(reader.library.templates.get(id as `lib:template:${string}`)
        ?.children ?? []),
    ];
  const entry = reader.getEntry(id);
  return entry?.kind === "node" ? ownedChildren(entry) : [];
}

/**
 * ADR-256 Decision 5 for an instance's template position: hiding it takes away every part in its
 * template subtree. Refused when one of them is a part whose nearest owner sits above the position
 * and that owner shows no other part of the kind after the hide (G5 example 9 — a Dialog's Close
 * button is not its DialogTrigger's trigger). Call after the hide is written.
 */
function assertTemplatePartsKept(
  draft: CommandDraft,
  target: Extract<EditTarget, { kind: "descendant" }>,
  templateId: string,
): void {
  const reader = draft.reader;
  const typeOfTemplate = (id: string) =>
    definitionTypeName(reader, templateDefinitionId(reader, id));
  const carried: { type: string; inner: string[] }[] = [];
  const walk = (id: string, inner: string[]) => {
    const type = typeOfTemplate(id);
    if (RAC_REQUIRED_PART_TYPES.has(type)) carried.push({ type, inner });
    for (const child of templateChildren(reader, id))
      walk(child, [type, ...inner]);
  };
  walk(templateId, []);
  if (!carried.length) return;
  const above = parentAncestorTypes(draft, {
    kind: "descendant",
    ownerId: target.ownerId,
    address: {
      ...target.address,
      templatePath: target.address.templatePath.slice(0, -1),
    },
  });
  const ownerPath = target.address.templatePath.slice(0, -1);
  const instance = draft.read(target.ownerId);
  for (const part of carried) {
    if (requiredPartOwner(part.type, part.inner)) continue;
    const owner = requiredPartOwner(part.type, above);
    if (!owner) continue;
    // The owner is a template position of this instance (`above` starts with the path's types,
    // nearest first): it still shows another part of the kind → kept.
    const depth = above.indexOf(owner);
    if (
      instance?.kind === "node" &&
      target.address.instances.length === 1 &&
      depth < ownerPath.length &&
      showsPart(
        reader,
        (id) => draft.read(id),
        instance,
        ownerPath.slice(0, ownerPath.length - depth),
        owner,
        RAC_REQUIRED_PARTS[owner]!.find((kinds) => kinds.includes(part.type))!,
        (definitionId) => definitionTypeName(reader, definitionId),
        true,
      )
    )
      continue;
    fail("REQUIRED_PART_NOT_REMOVABLE", `${owner}>${part.type}`);
  }
}

export interface MoveNodesInput {
  ids: readonly NodeId[];
  parent: NodeParent;
  /** Position among the parent's children without the moved nodes; absent = the end. */
  index?: number;
  newId: NewId;
  label?: string;
  /** The Code view: it states every key and child list — no new keys, no panels taken along. */
  asWritten?: boolean;
}
/**
 * Whether `moveNodes` of this node reads the target index beyond placing it (ADR-265 C7): a RAC
 * Table column takes its cells along by index (`tableColumnOrder`). Otherwise a reorder among the
 * same siblings is refused or not whatever the index — the Canvas menu plans one for all four
 * z-order items.
 */
export function reorderReadsIndex(reader: CatalogReader, id: NodeId): boolean {
  return holdsRacTable(reader) && revisionType(reader, id) === "Column";
}

/**
 * A collection's EmptyState (its direct IllustratedMessage — RAC `renderEmptyState`, 2026-10-23
 * user report 「삭제가 되면 안 되는 것」): it goes only with its collection. Refused: deleting it
 * (unless its collection goes too) and moving it out of its collection.
 */
function emptyStateCollectionOf(
  draft: CommandDraft,
  target: EditTarget,
): string | undefined {
  const [type, parentType] =
    target.kind === "node"
      ? parentAncestorTypes(draft, { kind: "node", id: target.id })
      : parentAncestorTypes(draft, target);
  return catalogIsEmptyState(type, parentType) ? parentType : undefined;
}

/**
 * Move (or reorder) nodes; nodes under another moved node travel with it. Several stand in the
 * order the document showed them (`inDocumentOrder`), not the order they were picked in. A move to
 * where they are writes nothing (an empty plan).
 */
export const moveNodes =
  (asked: MoveNodesInput): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const picked = topLevel(reader, asked.ids);
    const roots = asked.asWritten ? picked : inDocumentOrder(reader, picked);
    const input: MoveNodesInput =
      asked.asWritten || asked.index !== undefined
        ? asked
        : {
            ...asked,
            parent: listForItems(
              draft,
              asked.parent,
              roots.map((id) => draft.node(id).definitionId),
            ),
          };
    const place = input.asWritten ? input : filledListPlace(draft, input);
    const before = childList(draft, place.parent);
    const parentNode =
      input.parent.kind === "node"
        ? input.parent.id
        : input.parent.kind === "descendant"
          ? input.parent.ownerId
          : undefined;
    for (const id of roots) {
      if (catalogFixedPart(reader, { kind: "node", id }))
        fail("REQUIRED_PART_NOT_REMOVABLE", id);
      if (parentNode && isWithin(reader, parentNode, id))
        fail("MOVE_INTO_SELF", id);
      // (Reordered inside its collection, an EmptyState stays; out of it, it is refused.)
      const collection = emptyStateCollectionOf(draft, { kind: "node", id });
      if (
        collection &&
        (reader.ownerOf(id) !== parentNode ||
          parentAncestorTypes(draft, input.parent)[0] !== collection)
      )
        fail("REQUIRED_PART_NOT_REMOVABLE", `${collection}>EmptyState`);
    }
    assertNestable(
      draft,
      input.parent,
      roots.map((id) => draft.node(id).definitionId),
    );
    // ADR-318 Phase 6: a Handle does not move alone; a Panel stays in its Group (reweaved below).
    assertResizableMove(draft, roots, place.parent);
    const owners = new Map(roots.map((id) => [id, reader.ownerOf(id)]));
    // ADR-256 Phase 5i-3: a RAC Table column moved within its header takes its cells along.
    const columnOrders = roots.flatMap((id) => {
      const order =
        holdsRacTable(reader) && revisionType(reader, id) === "Column"
          ? tableColumnOrder(draft, id, input.newId)
          : undefined;
      return order ? [order] : [];
    });
    for (const id of roots) {
      const { parent } = locate(draft, id, owners.get(id));
      setChildList(
        draft,
        parent,
        (childList(draft, parent) ?? []).filter((child) => child !== id),
      );
    }
    placeAt(draft, place.parent, place.index, roots, input.newId);
    reweaveResizableGroup(draft, place.parent);
    const label = input.label ?? "Move";
    // (Put back where they were: nothing to write.)
    const after = childList(draft, place.parent);
    if (
      before &&
      before.length === after?.length &&
      before.every((id, index) => id === after[index])
    )
      return { label, ops: [], selectAfter: picked };
    for (const order of columnOrders) order.follow();
    pruneMovedPropertyTargets(draft, roots);
    dropAddressesLeftOrigin(draft, roots, owners);
    assertRequiredPartsKept(draft, roots);
    assertTablesAligned(draft, [
      ...roots,
      ...(input.parent.kind === "node"
        ? [input.parent.id]
        : input.parent.kind === "descendant"
          ? [input.parent.ownerId]
          : []),
    ]);
    // (A reorder among the same siblings keeps every ancestor: nothing to unlink. Another slot of
    // the same instance is another parent.)
    assertStateOwnersLinked(
      draft,
      input.parent.kind === "descendant"
        ? roots
        : roots.filter(
            (id) =>
              owners.get(id) !==
              (input.parent as Exclude<NodeParent, { kind: "descendant" }>).id,
          ),
    );
    const plan = { label, ops: draft.ops(), selectAfter: picked };
    return input.asWritten
      ? plan
      : withPanelsInOrder(
          reader,
          withItemsMoved(reader, plan, roots, input),
          input.parent,
        );
  };

/**
 * A list's panels follow the order of its items (a TabPanel its Tab's · a StepPanel its Step's): an
 * item moved in its list, or several put in one place, takes its panel along — in the places the
 * panels already have beside what else their parent holds.
 */
function withPanelsInOrder(
  reader: CatalogReader,
  plan: CatalogCommandPlan,
  parent: NodeParent,
): CatalogCommandPlan {
  if (!catalogPanelHostOf(new CommandDraft(reader), parent)) return plan;
  const stage = stageOver(reader);
  stage.apply(plan.ops);
  const draft = new CommandDraft(stage);
  const groups = new Map<string, { parent: NodeParent; ids: NodeId[] }>();
  for (const item of childList(draft, parent) ?? [])
    for (const panel of catalogPairedTabPanels(draft, {
      kind: "node",
      id: item,
    })) {
      if (panel.kind !== "node") continue;
      const place = locate(draft, panel.id).parent;
      const key = JSON.stringify(place);
      const group = groups.get(key) ?? { parent: place, ids: [] };
      group.ids.push(panel.id);
      groups.set(key, group);
    }
  for (const { parent: host, ids } of groups.values()) {
    const list = childList(draft, host) ?? [];
    const moving = new Set<NodeId>(ids);
    let next = 0;
    const ordered = list.map((id) => (moving.has(id) ? ids[next++]! : id));
    if (ordered.some((id, index) => id !== list[index]))
      setChildList(draft, host, ordered);
  }
  const ops = draft.ops();
  return ops.length ? { ...plan, ops: [...plan.ops, ...ops] } : plan;
}

/**
 * Items moved into another collection: a new key where it has theirs already (`withFreshItemKeys`),
 * and a Tab · a Step moved into another Tabs · Stepper takes its panels along under its key — its
 * content stayed behind with no Tab to show it. (A list whose items have no panels leaves them where
 * they are.) One step with the move.
 */
function withItemsMoved(
  reader: CatalogReader,
  plan: CatalogCommandPlan,
  roots: readonly NodeId[],
  { parent, newId }: MoveNodesInput,
): CatalogCommandPlan {
  const before = new CommandDraft(reader);
  if (!catalogKeyHostOf(before, parent)) return plan;
  if (
    roots.every((id) =>
      catalogSameKeyHost(before, locate(before, id).parent, parent),
    )
  )
    return plan;
  const keyed = withFreshItemKeys(reader, plan, parent, roots, newId);
  const panels = catalogPanelHostOf(before, parent)
    ? panelsOf(before, roots)
    : [];
  if (!panels.length) return keyed;
  const stage = stageOver(reader);
  stage.apply(keyed.ops);
  const after = new CommandDraft(stage);
  const ownerOf = (draft: CommandDraft, id: NodeId) =>
    JSON.stringify(catalogPanelOwnerOf(draft, { kind: "node", id }));
  const moved = panels.filter(
    ({ itemId }) => ownerOf(before, itemId) !== ownerOf(after, itemId),
  );
  for (const { itemId, rootIds } of moved)
    for (const id of rootIds)
      after.write(withPanelKey(after.node(id), after.node(itemId)));
  const ops = [...keyed.ops];
  const apply = (next: CatalogCommandPlan["ops"]) => {
    stage.apply(next);
    ops.push(...next);
  };
  apply(after.ops());
  for (const { itemId, rootIds } of moved) {
    const place = catalogPanelPlaceOf(new CommandDraft(stage), itemId);
    if (place) apply(moveNodes({ ids: rootIds, ...place, newId })(stage).ops);
  }
  return { ...plan, ops };
}

/**
 * ADR-261 Phase 5 (Codex M3): a node moved out of a component's origin is no position of that
 * component any more — other instances' overrides addressed through it go (Figma: an instance's
 * changes to a layer moved out of the main component are gone), and what such an override owned
 * (a swap's replacement, slot contents there) goes with it. A move inside the origin keeps them,
 * addressed through the node's new place.
 */
function dropAddressesLeftOrigin(
  draft: CommandDraft,
  roots: readonly NodeId[],
  owners: ReadonlyMap<string, string | undefined>,
): void {
  const originOf = (
    id: string,
    ownerOf: (id: string) => string | undefined,
  ): string | undefined => {
    const seen = new Set<string>();
    for (
      let cursor: string | undefined = id;
      cursor && !seen.has(cursor);
      cursor = ownerOf(cursor)
    ) {
      seen.add(cursor);
      if (draft.reader.definitionOfTemplateRoot(cursor)) return cursor;
    }
    return undefined;
  };
  const ownerAfter = (id: string): string | undefined => {
    for (const entry of draft.writtenEntries())
      if ((ownedChildren(entry) as string[]).includes(id)) return entry.id;
    return draft.reader.ownerOf(id);
  };
  // (Only a move whose root another node addresses costs the origin walks — an address of any
  // position below it holds its id in the path; an ordinary move asks the reference index once
  // per root. ADR-246 select ratchet: `graph.ownerOf` · `getEntry`.)
  const addressed = roots.filter((root) =>
    [...draft.reader.referrersOf(root)].some((referrer) =>
      referrer.startsWith("project:node:"),
    ),
  );
  if (!addressed.length) return;
  const left = new Set<string>();
  for (const root of addressed) {
    const before = owners.get(root);
    const from = before
      ? originOf(before, (id) => draft.reader.ownerOf(id))
      : undefined;
    if (!from || from === root) continue;
    if (originOf(root, ownerAfter) === from) {
      readdressMoved(draft, root, from, ownerAfter);
      continue;
    }
    for (const id of subtree(draft, root)) left.add(id);
  }
  if (!left.size) return;
  const gone: string[] = [];
  const holders = new Set<string>();
  for (const id of left)
    for (const referrer of draft.reader.referrersOf(id)) holders.add(referrer);
  for (const holderId of holders) {
    if (left.has(holderId)) continue;
    const holder = draft.read(holderId);
    if (holder?.kind !== "node") continue;
    const through = (override: (typeof holder.descendantOverrides)[number]) =>
      [...override.address.instances, ...override.address.templatePath].some(
        (step) => left.has(step),
      );
    if (!holder.descendantOverrides.some(through)) continue;
    for (const override of holder.descendantOverrides.filter(through))
      if (override.kind === "replace") gone.push(override.replacementId);
      else if (override.kind === "fillSlot") gone.push(...override.childIds);
    draft.write({
      ...holder,
      descendantOverrides: holder.descendantOverrides.filter(
        (override) => !through(override),
      ),
    });
  }
  if (gone.length)
    removeWithReferrers(
      draft,
      gone.flatMap((id) => subtree(draft, id as NodeId)),
    );
}

/**
 * The stored addresses that step through a node moved inside its origin (`from`: the template root),
 * with the steps to its new place.
 */
function readdressMoved(
  draft: CommandDraft,
  root: NodeId,
  from: string,
  ownerAfter: (id: string) => string | undefined,
): void {
  const steps: string[] = [];
  for (
    let id: string | undefined = root;
    id && !steps.includes(id);
    id = id === from ? undefined : ownerAfter(id)
  )
    steps.unshift(id);
  if (steps[0] !== from) return;
  const map = (value: unknown): unknown => {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) {
      const next = value.map(map);
      return next.some((item, at) => item !== value[at]) ? next : value;
    }
    const { instances, templatePath } = value as Partial<
      Record<string, unknown>
    >;
    if (Array.isArray(instances) && Array.isArray(templatePath)) {
      const at = templatePath.indexOf(root);
      return at < 0 || templatePath[0] !== from
        ? value
        : { ...value, templatePath: [...steps, ...templatePath.slice(at + 1)] };
    }
    const entries = Object.entries(value);
    const next = entries.map(([key, item]) => [key, map(item)] as const);
    return next.some(([, item], at) => item !== entries[at]![1])
      ? Object.fromEntries(next)
      : value;
  };
  for (const id of draft.reader.referrersOf(root)) {
    const entry = draft.read(id);
    const next = entry && (map(entry) as typeof entry);
    if (next && next !== entry) draft.write(next);
  }
}

export interface RemoveInput {
  /** Owned nodes are deleted; an instance's template position is hidden (`enabled: false`). */
  targets: readonly EditTarget[];
  /**
   * New ids for copies a delete makes: a RAC Table column's delete makes a reusable row's template
   * cells the row's own (ADR-256 Phase 5 Round 13) — refused without.
   */
  newId?: NewId;
  label?: string;
}
/** One key per edit target (a node's id, a template position's owner and address). */
const targetKey = (target: EditTarget): string =>
  target.kind === "node"
    ? target.id
    : `${target.ownerId}\u0001${JSON.stringify(target.address)}`;

export const removeTargets =
  (given: RemoveInput): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    // ADR-310 Decision 4: a deleted Tab takes its paired TabPanels along (one step, one Undo).
    const listed = new Set(given.targets.map(targetKey));
    const paired = given.targets
      .flatMap((target) => catalogPairedTabPanels(draft, target))
      .filter((panel): panel is EditTarget => panel.kind !== "page")
      .filter((panel) => {
        const key = targetKey(panel);
        if (listed.has(key)) return false;
        listed.add(key);
        return true;
      });
    // ADR-318 Phase 6: a deleted Resizable Panel takes its Handle (a Handle alone is refused).
    const handles = catalogResizablePairedDeletes(draft, [
      ...given.targets,
      ...paired,
    ]);
    const input =
      paired.length || handles.length
        ? { ...given, targets: [...given.targets, ...paired, ...handles] }
        : given;
    for (const target of input.targets) {
      if (
        target.kind === "descendant" &&
        catalogFixedPart(reader, target) &&
        !input.targets.some(
          (other) =>
            other.kind === "node" && isWithin(reader, target.ownerId, other.id),
        )
      )
        fail("REQUIRED_PART_NOT_REMOVABLE", targetKey(target));
      const collection = emptyStateCollectionOf(draft, target);
      if (
        collection &&
        !(
          target.kind === "node" &&
          input.targets.some(
            (other) =>
              other.kind === "node" &&
              other.id !== target.id &&
              isWithin(reader, target.id, other.id),
          )
        )
      )
        fail("REQUIRED_PART_NOT_REMOVABLE", `${collection}>EmptyState`);
    }
    // ADR-256 Phase 5i-3: a RAC Table column takes its cell in every aligned row along (G0 ⑨ —
    // one transaction, as a new column gives every row a cell). A reusable row's template cell is
    // hidden there, as a deleted template position is (Round 12).
    if (holdsRacTable(reader))
      for (const target of input.targets)
        if (
          target.kind !== "node" ||
          revisionType(reader, target.id) === "Column"
        ) {
          // ADR-257 Phase 2: a cell spanning the column with others narrows by one (it stays).
          for (const { cell, span } of tableColumnSpanningCells(
            draft,
            target,
          )) {
            if (cell.kind !== "node")
              return fail(
                "TABLE_CELLS_NOT_ALIGNED",
                cell.kind === "descendant" ? cell.ownerId : cell.id,
              );
            const node = draft.node(cell.id);
            const { colSpan: _colSpan, ...props } = node.props;
            draft.write({
              ...node,
              props:
                span - 1 === 1
                  ? props
                  : { ...props, colSpan: { kind: "set", value: span - 1 } },
            });
          }
          dropTableColumnTemplateCells(draft, target, input.newId);
        }
    const targets = [
      ...input.targets,
      ...tableColumnCellTargets(reader, draft, input.targets),
    ];
    const picked = targets.flatMap((target) =>
      target.kind === "node" ? [target.id] : [],
    );
    const nodeIds = topLevel(reader, picked);
    const removed: NodeId[] = [];
    for (const id of nodeIds) {
      const ownerId = reader.ownerOf(id);
      const owner = ownerId ? draft.read(ownerId) : undefined;
      const replaced =
        owner?.kind === "node"
          ? owner.descendantOverrides.find(
              (item) => item.kind === "replace" && item.replacementId === id,
            )
          : undefined;
      if (replaced && owner?.kind === "node") {
        // A replacement's position is hidden, like a template position the user deletes.
        draft.write({
          ...owner,
          descendantOverrides: [
            ...owner.descendantOverrides.filter((item) => item !== replaced),
            { kind: "patch", address: replaced.address, enabled: false },
          ],
        });
      } else {
        const { parent } = locate(draft, id, ownerId);
        const list = childList(draft, parent) ?? [];
        setChildList(
          draft,
          parent,
          list.filter((child) => child !== id),
        );
      }
      removed.push(...subtree(draft, id));
    }
    for (const target of targets) {
      if (target.kind !== "descendant") continue;
      if (removed.includes(target.ownerId)) continue;
      // A part the owner draws (a toggle's indicator, a TreeItem's chevron) is the owner RAC
      // component's own element (the DOM always draws it): hiding the position would change the
      // Canvas alone.
      const templateId = target.address.templatePath.at(-1);
      const template = templateId
        ? reader.library.templates.get(templateId as `lib:template:${string}`)
        : undefined;
      if (
        template &&
        OWNER_DRAWN_PART_OWNERS[
          definitionTypeName(reader, template.definitionId)
        ]
      )
        fail("OWNER_DRAWN_PART_NOT_REMOVABLE", templateId!);
      const owner = draft.node(target.ownerId);
      const current = overrideAt(owner, target.address);
      const overrides = owner.descendantOverrides.filter(
        (item) => !sameAddress(item.address, target.address),
      );
      overrides.push(
        current && current.kind !== "replace"
          ? { ...current, enabled: false }
          : { kind: "patch", address: target.address, enabled: false },
      );
      draft.write({ ...owner, descendantOverrides: overrides });
      // ADR-256 Decision 5: a template position holding a part RAC needs (a Select's trigger …).
      if (templateId && target.address.templatePath.length > 1)
        assertTemplatePartsKept(draft, target, templateId);
    }
    for (const id of nodeIds)
      if (catalogFixedPart(reader, { kind: "node", id }))
        fail("REQUIRED_PART_NOT_REMOVABLE", id);
    dropRemovedItemKeys(reader, draft, nodeIds, removed);
    removeWithReferrers(draft, removed);
    assertRequiredPartsKept(draft, nodeIds);
    assertTablesAligned(draft, [
      ...nodeIds,
      ...targets.flatMap((target) =>
        target.kind === "descendant" ? [target.ownerId] : [],
      ),
    ]);
    return { label: input.label ?? "Delete", ops: draft.ops() };
  };

/**
 * ADR-308 Decision 7 — a deleted selection · expansion item leaves its group's stored keys: its key
 * (`id`, a Radio's · Checkbox's `value`) goes out of the nearest group's selection twins and
 * `expandedKeys` · `defaultExpandedKeys` in the same step (an owned group — an instance's own
 * prop override is the same field).
 */
function dropRemovedItemKeys(
  reader: CatalogReader,
  draft: CommandDraft,
  roots: readonly NodeId[],
  removed: readonly NodeId[],
): void {
  const gone = new Set<string>(removed);
  for (const id of roots) {
    const node = reader.getEntry(id);
    if (node?.kind !== "node") continue;
    const type = definitionTypeName(reader, node.definitionId);
    const keyProp = type === "Radio" || type === "Checkbox" ? "value" : "id";
    const written = node.props[keyProp];
    const key =
      written?.kind === "set" &&
      (typeof written.value === "string" || typeof written.value === "number")
        ? String(written.value)
        : undefined;
    if (key === undefined || key === "") continue;
    for (
      let ownerId = reader.ownerOf(id);
      ownerId;
      ownerId = reader.ownerOf(ownerId)
    ) {
      const owner = draft.read(ownerId);
      if (owner?.kind !== "node") break;
      const ownerType = definitionTypeName(reader, owner.definitionId);
      const names = [
        ...(catalogGroupSelectionProps(ownerType) ?? []),
        ...(CATALOG_EXPANSION_GROUP_TYPES.has(ownerType)
          ? ["expandedKeys", "defaultExpandedKeys"]
          : []),
      ];
      if (!names.length) continue;
      if (gone.has(ownerId)) break;
      const props = { ...owner.props };
      let changed = false;
      for (const name of names) {
        const value = props[name];
        if (value?.kind !== "set") continue;
        const raw = value.value;
        if (Array.isArray(raw) && raw.some((entry) => String(entry) === key)) {
          props[name] = {
            kind: "set",
            value: raw.filter((entry) => String(entry) !== key),
          };
          changed = true;
        } else if (!Array.isArray(raw) && String(raw) === key) {
          delete props[name];
          changed = true;
        }
      }
      if (changed) draft.write({ ...owner, props });
      break;
    }
  }
}

/** Allocate the related ID kinds the clone asks for. */
export const relatedId =
  (newId: NewId) =>
  (
    oldId: EntryId<"stateVariable"> | EntryId<"interaction">,
  ): EntryId<"stateVariable"> | EntryId<"interaction"> =>
    oldId.startsWith("project:stateVariable:")
      ? newId("stateVariable")
      : newId("interaction");

/**
 * Where absolutely placed copies land (nodes with a `placement`; in-flow nodes are unaffected):
 * `offset` moves each copy from its source (the old paste's +10 px, so a copy is not hidden under
 * its source), `at` puts the first root at that parent-relative point and keeps the others'
 * distances to it ("Paste here" at the pointer).
 */
export type CopyPlacement =
  { offset: { x: number; y: number } } | { at: { x: number; y: number } };

function placeCopies(
  roots: readonly NodeEntry[],
  placement: CopyPlacement | undefined,
): void {
  if (!placement) return;
  // ADR-275: an authored absolute copy moves by its insets and keeps its constraint.
  const placed = roots.filter((root) => layoutIsAbsolute(root.layout));
  const first = placed[0]?.layout;
  if (!first) return;
  // "Paste here": the first copy's start edge goes to the point. An axis pinned to its end (or
  // centered) has no start offset without geometry — the copies keep that axis.
  const delta = (axis: "x" | "y") => {
    if ("offset" in placement) return placement.offset[axis];
    const start = absoluteStart(first, axis);
    return start === undefined ? 0 : placement.at[axis] - start;
  };
  const dx = delta("x");
  const dy = delta("y");
  for (const root of placed)
    (root as { layout: LayoutWrites }).layout = shiftAbsoluteLayout(
      root.layout!,
      dx,
      dy,
    );
}

export interface DuplicateNodesInput {
  ids: readonly NodeId[];
  newId: NewId;
  placement?: CopyPlacement;
  label?: string;
}
/** Duplicate each top-level node right after itself, with its owned records. */
const planDuplicateNodes =
  (input: DuplicateNodesInput): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    assertResizableDuplicate(draft, topLevel(reader, input.ids));
    const copies: NodeId[] = [];
    const released: NodeId[] = [];
    const roots: NodeEntry[] = [];
    const clones: {
      clone: ReturnType<typeof cloneNodeSubgraph>;
      parent: NodeParent;
    }[] = [];
    for (const id of topLevel(reader, input.ids)) {
      const { parent } = locate(draft, id);
      const clone = cloneNodeSubgraph(
        draft.copySource(),
        id,
        () => input.newId("node"),
        relatedId(input.newId),
      );
      const plain = {
        ...clone,
        entries: catalogCopiesAsStaticItems(
          draft,
          parent,
          clone.entries,
          [clone.rootId],
          released,
        ),
      };
      clones.push({ clone: plain, parent });
      roots.push(plain.entries.find((entry) => entry.id === plain.rootId)!);
    }
    // (ADR-320: a filter bar duplicated with its lists filters their copies.)
    connectCopiedFilterBars(
      clones.map(({ clone }) => clone),
      (id) => draft.read(id) as NodeEntry | undefined,
    ).forEach((entries, at) => {
      const clone = clones[at]!.clone;
      clones[at]!.clone = { ...clone, entries };
      roots[at] = entries.find((entry) => entry.id === clone.rootId)!;
    });
    placeCopies(roots, input.placement);
    const sources = topLevel(reader, input.ids);
    clones.forEach(({ clone, parent }, at) => {
      // (Read now: the copies placed before it moved it on.)
      const { index } = locate(draft, sources[at]!);
      for (const entry of clone.entries) draft.create(entry);
      addRelated(draft, clone.relatedEntries);
      // ADR-318 Phase 6: a Resizable Panel's copy comes with a Handle before it (a copy of its
      // Group's Handle) — the pair stays `Panel (Handle Panel)*`.
      const pairHandle = catalogResizablePanelInGroup(draft, sources[at]!)
        ? catalogResizableHandleOf(draft, childList(draft, parent) ?? [])
        : undefined;
      if (pairHandle) {
        const handle = cloneNodeSubgraph(
          draft.copySource(),
          pairHandle,
          () => input.newId("node"),
          relatedId(input.newId),
        );
        for (const entry of handle.entries) draft.create(entry);
        addRelated(draft, handle.relatedEntries);
        placeAt(draft, parent, index + 1, [handle.rootId], input.newId);
      }
      placeAt(
        draft,
        parent,
        index + (pairHandle ? 2 : 1),
        [clone.rootId],
        input.newId,
      );
      copies.push(clone.rootId);
    });
    // (A duplicate needs no check: it sits beside its original — the same ancestors — and an owner
    // inside the copy is the copy's.)
    let plan: CatalogCommandPlan = {
      label: input.label ?? "Duplicate",
      ops: draft.ops(),
      selectAfter: copies,
    };
    // Beside its original, an item copy takes a new key, then its panels go under it.
    const copiesIn = new Map<string, { parent: NodeParent; ids: NodeId[] }>();
    for (const { clone, parent } of clones) {
      const at = JSON.stringify(parent);
      const group = copiesIn.get(at) ?? { parent, ids: [] };
      group.ids.push(clone.rootId);
      copiesIn.set(at, group);
    }
    for (const { parent, ids } of copiesIn.values())
      plan = withFreshItemKeys(reader, plan, parent, ids, input.newId);
    const paired = panelsOf(new CommandDraft(reader), sources);
    if (paired.length) {
      const stage = stageOver(reader);
      stage.apply(plan.ops);
      const ops = [...plan.ops];
      // (One by one: the next Tab's panels are read beside this one's copies.)
      for (const { itemId } of paired) {
        const placed = new CommandDraft(stage);
        duplicatePairedPanels(
          placed,
          itemId,
          copies[sources.indexOf(itemId)]!,
          sources,
          input.newId,
          released,
        );
        const next = placed.ops();
        stage.apply(next);
        ops.push(...next);
      }
      plan = { ...plan, ops };
    }
    return withRowFieldsCleared(reader, plan, released);
  };

/**
 * ADR-310 Decision 4: a duplicated Tab's copy takes a new key, so its paired TabPanels are copied
 * beside the originals with that key (`itemId`) — no copy without its panel, no panel showing two
 * Tabs. A panel duplicated in the same selection is left to its own copy.
 */
function duplicatePairedPanels(
  draft: CommandDraft,
  sourceId: NodeId,
  copyId: NodeId,
  sources: readonly NodeId[],
  newId: NewId,
  released: NodeId[],
): void {
  const copy = draft.node(copyId);
  const written = copy.props.id;
  if (written?.kind !== "set") return;
  for (const panel of catalogPairedTabPanels(draft, {
    kind: "node",
    id: sourceId,
  })) {
    if (panel.kind !== "node" || sources.includes(panel.id)) continue;
    const { parent, index } = locate(draft, panel.id);
    const clone = cloneNodeSubgraph(
      draft.copySource(),
      panel.id,
      () => newId("node"),
      relatedId(newId),
    );
    // (A template Tab's copy is a static item: so is its panel's.)
    const entries = copy.repeat
      ? clone.entries
      : catalogCopiesAsStaticItems(
          draft,
          parent,
          clone.entries,
          [clone.rootId],
          released,
        );
    for (const entry of entries)
      draft.create(
        entry.id === clone.rootId
          ? {
              ...entry,
              props: {
                ...entry.props,
                itemId: { kind: "set", value: written.value },
              },
            }
          : entry,
      );
    addRelated(draft, clone.relatedEntries);
    placeAt(draft, parent, index + 1, [clone.rootId], newId);
  }
}

/** A keyed item and the panels paired with it (ADR-310 Decision 4 · ADR-321 Phase 3). */
export interface CopiedPanels {
  itemId: NodeId;
  rootIds: readonly NodeId[];
}
/** The own panels of the given items (a Tab's TabPanels, a Step's StepPanels). */
const panelsOf = (
  draft: CommandDraft,
  itemIds: readonly NodeId[],
): CopiedPanels[] =>
  itemIds.flatMap((itemId) => {
    const rootIds = catalogPairedTabPanels(draft, {
      kind: "node",
      id: itemId,
    }).flatMap((panel) => (panel.kind === "node" ? [panel.id] : []));
    return rootIds.length ? [{ itemId, rootIds }] : [];
  });

/** A copied selection: its records as they were (pasted later with new IDs). */
export interface CatalogClipboard {
  rootIds: readonly NodeId[];
  entries: readonly (NodeEntry | Related)[];
  /** The panels of copied Tabs · Steps (their records are in `entries`; no roots of the copy). */
  panels?: readonly CopiedPanels[];
  /**
   * ADR-260 Decision 13 — what a paste needs beyond the copied records (absent in an older copy):
   * the project copied from, the project definitions the copied nodes rest on (each with its
   * template subtree, closed over nested definitions) and the project tokens they name.
   */
  sourceProjectId?: EntryId<"project">;
  definitions?: readonly (DefinitionEntry | NodeEntry)[];
  tokens?: readonly TokenEntry[];
}
/**
 * Read-only: the top-level nodes' subtrees (in document order) and their owned state variables and interactions. A Tab
 * · a Step takes its panels along, as a delete · duplicate of it does — its content is there.
 */
export function copyNodes(
  reader: CatalogReader,
  ids: readonly NodeId[],
): CatalogClipboard {
  const draft = new CommandDraft(reader);
  const picked = inDocumentOrder(reader, topLevel(reader, ids));
  const panels = panelsOf(draft, picked);
  const panelIds = panels.flatMap((item) => item.rootIds);
  // (A panel picked with its Tab comes with it: the two never share a parent.)
  const rootIds = picked.filter((id) => !panelIds.includes(id));
  const nodes = new Set(
    [...rootIds, ...panelIds].flatMap((id) => subtree(draft, id)),
  );
  const entries: (NodeEntry | Related)[] = [];
  const related = new Set<string>();
  for (const id of nodes) {
    entries.push(
      structuredClone(catalogLinkedCopyEntry(reader.library, draft.node(id))),
    );
    for (const referrerId of reader.referrersOf(id)) {
      const entry = reader.getEntry(referrerId);
      if (
        (entry?.kind === "stateVariable" || entry?.kind === "interaction") &&
        nodes.has(entry.ownerId as NodeId) &&
        !related.has(referrerId)
      ) {
        related.add(referrerId);
        entries.push(structuredClone(entry));
      }
    }
  }
  // The project definitions the copy rests on, closed over their templates' own.
  const definitions: (DefinitionEntry | NodeEntry)[] = [];
  const seen = new Set<string>();
  const rest = (definitionId: string): void => {
    if (
      !definitionId.startsWith("project:definition:") ||
      seen.has(definitionId)
    )
      return;
    seen.add(definitionId);
    const definition = reader.getEntry(definitionId);
    if (definition?.kind !== "definition") return;
    definitions.push(structuredClone(definition));
    if (!definition.templateRootId) return;
    for (const id of subtree(draft, definition.templateRootId)) {
      const node = draft.node(id);
      definitions.push(structuredClone(node));
      rest(node.definitionId);
    }
  };
  for (const id of nodes) rest(draft.node(id).definitionId);
  const tokenIds = new Set<string>();
  for (const entry of [...entries, ...definitions]) tokenRefs(entry, tokenIds);
  const tokens = [...tokenIds].flatMap((id) => {
    const token = id.startsWith("project:") ? reader.getEntry(id) : undefined;
    return token?.kind === "token" ? [structuredClone(token)] : [];
  });
  return {
    rootIds,
    entries,
    ...(panels.length ? { panels } : {}),
    sourceProjectId: reader.projectId,
    ...(definitions.length ? { definitions } : {}),
    ...(tokens.length ? { tokens } : {}),
  };
}

export interface PasteNodesInput {
  clipboard: CatalogClipboard;
  parent: NodeParent;
  index?: number;
  newId: NewId;
  placement?: CopyPlacement;
  label?: string;
}
/**
 * Paste a clipboard with new IDs (the source may be gone or in another project). ADR-260
 * Decision 13 · ADR-279 Decision 7: a copied component origin (a template root — the Local page's
 * ◆) pastes as an instance of its definition in the same project (pen.dev 「copy the origin to
 * create an instance」); an instance of a definition the target lacks (another project, a
 * dissolved component) pastes as ordinary nodes from the copied snapshot; a project token the
 * target lacks becomes the target's token of the same name and type, else its copied value; an
 * interaction acting on something the target lacks stays behind. A Tab's · a Step's panels go to
 * the panels of the list it is pasted into, paired by the copy's key; a list whose items have none
 * (a StepList outside a Stepper) leaves them.
 */
const planPasteNodes =
  (input: PasteNodesInput): CatalogCommand =>
  (reader) => {
    const { clipboard } = input;
    const records = new Map(
      clipboard.entries.map((entry) => [entry.id as string, entry]),
    );
    const referrers = new Map<string, Set<string>>();
    for (const entry of clipboard.entries)
      for (const ref of referencedIds(entry as CatalogEntry)) {
        if (!referrers.has(ref)) referrers.set(ref, new Set());
        referrers.get(ref)!.add(entry.id);
      }
    const source = {
      getEntry: (id: string) => records.get(id) as CatalogEntry | undefined,
      referrersOf: (id: string) => referrers.get(id) ?? new Set<string>(),
    };
    const sameProject =
      !clipboard.sourceProjectId ||
      clipboard.sourceProjectId === reader.projectId;
    const instanceOf = (id: NodeId) =>
      sameProject ? reader.definitionOfTemplateRoot(id) : undefined;
    let entries: NodeEntry[] = [];
    let related: Related[] = [];
    const rootIds: NodeId[] = [];
    const clones: ReturnType<typeof cloneNodeSubgraph>[] = [];
    const cloneRoot = (rootId: NodeId): NodeId => {
      const clone = cloneNodeSubgraph(
        source,
        rootId,
        () => input.newId("node"),
        relatedId(input.newId),
        instanceOf,
      );
      clones.push(clone);
      related.push(...clone.relatedEntries);
      return clone.rootId;
    };
    const panels: CopiedPanels[] = [];
    for (const rootId of clipboard.rootIds) {
      const itemId = cloneRoot(rootId);
      rootIds.push(itemId);
      for (const item of clipboard.panels ?? [])
        if (item.itemId === rootId)
          panels.push({ itemId, rootIds: item.rootIds.map(cloneRoot) });
    }
    // (ADR-320: a filter bar pasted with its lists filters their copies.)
    for (const copied of connectCopiedFilterBars(
      clones,
      (id) => records.get(id) as NodeEntry | undefined,
    ))
      entries.push(...copied);
    entries = materializeMissingDefinitions(
      reader,
      clipboard.definitions ?? [],
      entries,
      [...rootIds, ...panels.flatMap((item) => item.rootIds)],
      input.newId,
    );
    entries = entries.map((entry) =>
      withTargetSuggestions(
        reader,
        withTargetTokens(reader, clipboard.tokens ?? [], entry),
      ),
    );
    related = keepPlaceableRelated(reader, entries, related).map((entry) =>
      withTargetTokens(reader, clipboard.tokens ?? [], entry),
    );
    // (The panels are placed after their items: no item's key · place is theirs.)
    const copies = panelCopies(panels, entries, related);
    if (panels.length) {
      const apart = new Set(copies.flatMap((item) => [...item.ids]));
      entries = entries.filter((entry) => !apart.has(entry.id));
      related = related.filter((entry) => !apart.has(entry.ownerId));
    }
    const into = new CommandDraft(reader);
    const released: NodeId[] = [];
    const parent =
      input.index === undefined
        ? listForItems(
            into,
            input.parent,
            rootIds.map(
              (id) => entries.find((entry) => entry.id === id)!.definitionId,
            ),
          )
        : input.parent;
    entries = catalogCopiesAsStaticItems(
      into,
      parent,
      entries,
      rootIds,
      released,
    );
    placeCopies(
      rootIds.map((id) => entries.find((entry) => entry.id === id)!),
      input.placement,
    );
    const plan = insertNodes({
      parent,
      index: input.index,
      entries,
      rootIds,
      related,
      newId: input.newId,
      label: input.label ?? "Paste",
    })(reader);
    return withRowFieldsCleared(
      reader,
      withPanelCopies(reader, plan, copies, input.newId, released),
      released,
    );
  };

interface PanelCopy {
  itemId: NodeId;
  rootId: NodeId;
  /** The records of the panel's subtree. */
  ids: ReadonlySet<string>;
  entries: readonly NodeEntry[];
  related: readonly Related[];
}
/** The copied panels one by one, each with the records it owns. */
function panelCopies(
  panels: readonly CopiedPanels[],
  entries: readonly NodeEntry[],
  related: readonly Related[],
): PanelCopy[] {
  if (!panels.length) return [];
  const byId = new Map<string, NodeEntry>(
    entries.map((entry) => [entry.id, entry]),
  );
  return panels.flatMap(({ itemId, rootIds }) =>
    rootIds.map((rootId) => {
      const own: NodeEntry[] = [];
      const stack: string[] = [rootId];
      while (stack.length) {
        const entry = byId.get(stack.pop()!);
        if (!entry) continue;
        own.push(entry);
        stack.push(...ownedChildren(entry));
      }
      const ids = new Set<string>(own.map((entry) => entry.id));
      return {
        itemId,
        rootId,
        ids,
        entries: own,
        related: related.filter((entry) => ids.has(entry.ownerId)),
      };
    }),
  );
}

/** A paste's items with their panels placed too, each under its item's key (one step). */
function withPanelCopies(
  reader: CatalogReader,
  plan: CatalogCommandPlan,
  panels: readonly PanelCopy[],
  newId: NewId,
  released: NodeId[],
): CatalogCommandPlan {
  if (!panels.length) return plan;
  const stage = stageOver(reader);
  stage.apply(plan.ops);
  const ops = [...plan.ops];
  for (const { itemId, rootId, entries, related } of panels) {
    const draft = new CommandDraft(stage);
    const place = catalogPanelPlaceOf(draft, itemId);
    // (Pasted into a list whose items have no panels.)
    if (!place) continue;
    const item = draft.node(itemId);
    // (A template Tab's copy that became a static item: so does its panel's.)
    const kept = item.repeat
      ? entries
      : catalogCopiesAsStaticItems(
          draft,
          place.parent,
          entries,
          [rootId],
          released,
        );
    const next = insertNodes({
      ...place,
      entries: kept.map((entry) =>
        entry.id === rootId ? withPanelKey(entry, item) : entry,
      ),
      rootIds: [rootId],
      related,
      newId,
    })(stage);
    stage.apply(next.ops);
    ops.push(...next.ops);
  }
  return { ...plan, ops };
}

/** A panel paired with an item: its `itemId` is the item's key. */
const withPanelKey = (panel: NodeEntry, item: NodeEntry): NodeEntry =>
  item.props.id?.kind === "set"
    ? {
        ...panel,
        props: {
          ...panel.props,
          itemId: { kind: "set", value: item.props.id.value },
        },
      }
    : panel;

/**
 * Pasted instances of project definitions the target lacks become ordinary nodes: each is
 * detached against the copied definition snapshot (nested ones too, until none is left).
 */
function materializeMissingDefinitions(
  reader: CatalogReader,
  snapshot: readonly (DefinitionEntry | NodeEntry)[],
  entries: readonly NodeEntry[],
  rootIds: readonly NodeId[],
  newId: NewId,
): NodeEntry[] {
  const missing = (definitionId: string) =>
    definitionId.startsWith("project:definition:") &&
    reader.getEntry(definitionId)?.kind !== "definition";
  if (!entries.some((entry) => missing(entry.definitionId)))
    return [...entries];
  const overlay = new Map<string, CatalogEntry>();
  for (const entry of snapshot)
    if (!reader.getEntry(entry.id)) overlay.set(entry.id, entry);
  for (const entry of entries) overlay.set(entry.id, entry);
  const owners = new Map<string, string>();
  for (const entry of overlay.values())
    for (const child of ownedChildren(entry)) owners.set(child, entry.id);
  const view: CatalogReader = {
    projectId: reader.projectId,
    revision: reader.revision,
    library: reader.library,
    getEntry: (id) => overlay.get(id) ?? reader.getEntry(id),
    ownerOf: (id) => owners.get(id) ?? reader.ownerOf(id),
    referrersOf: (id) =>
      overlay.has(id) ? new Set<string>() : reader.referrersOf(id),
    instancesOf: (id) => reader.instancesOf(id),
    definitionOfTemplateRoot: (id) => {
      for (const entry of snapshot)
        if (entry.kind === "definition" && entry.templateRootId === id)
          return entry.id;
      return reader.definitionOfTemplateRoot(id);
    },
  };
  const draft = new CommandDraft(view);
  const reachable = (): NodeEntry[] => {
    const out: NodeEntry[] = [];
    const stack = [...rootIds];
    while (stack.length) {
      const node = draft.node(stack.pop()!);
      out.push(node);
      stack.push(...ownedChildren(node));
    }
    return out;
  };
  for (let round = 0; round < 64; round++) {
    const pending = reachable().filter(
      (node) =>
        missing(node.definitionId) &&
        snapshot.some((entry) => entry.id === node.definitionId),
    );
    if (!pending.length) return reachable();
    for (const node of pending) detachInto(draft, node.id, newId);
  }
  return fail("PASTE_DEFINITION_DEPTH", rootIds[0] ?? "clipboard");
}

/**
 * ADR-261 Decision 3 (review m1): a slot's suggestions of project components the target lacks are
 * dropped — another project's paste brings no definitions; a suggestion is a hint, not content.
 */
function withTargetSuggestions<T extends CatalogEntry>(
  reader: CatalogReader,
  entry: T,
): T {
  if (entry.kind !== "node" || !entry.slot?.suggested) return entry;
  const kept = entry.slot.suggested.filter(
    (id) =>
      !id.startsWith("project:") || reader.getEntry(id)?.kind === "definition",
  );
  return kept.length === entry.slot.suggested.length
    ? entry
    : ({ ...entry, slot: withSuggested(entry.slot, kept) } as T);
}

/** Token references the target lacks: its token of the same name and type, else the copied value. */
function withTargetTokens<T extends CatalogEntry>(
  reader: CatalogReader,
  copied: readonly TokenEntry[],
  entry: T,
): T {
  const project = reader.getEntry(reader.projectId) as ProjectEntry;
  const target = new Map<string, string>();
  for (const id of project.tokenIds) {
    const token = reader.getEntry(id);
    if (token?.kind === "token")
      target.set(`${token.name}\0${token.tokenType}`, token.id);
  }
  let changed = false;
  const map = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(map);
    if (!value || typeof value !== "object") return value;
    const record = value as Record<string, unknown>;
    if (record.kind === "token" && typeof record.tokenId === "string") {
      const id = record.tokenId;
      if (!id.startsWith("project:") || reader.getEntry(id)?.kind === "token")
        return value;
      const token = copied.find((item) => item.id === id);
      if (!token) return value;
      changed = true;
      const same = target.get(`${token.name}\0${token.tokenType}`);
      return same ? { ...record, tokenId: same } : token.value;
    }
    return Object.fromEntries(
      Object.entries(record).map(([key, item]) => [key, map(item)]),
    );
  };
  const next = map(entry) as T;
  return changed ? next : entry;
}

/** Copied interactions and state variables whose references the target has (or the paste brings). */
function keepPlaceableRelated(
  reader: CatalogReader,
  entries: readonly NodeEntry[],
  related: readonly Related[],
): Related[] {
  const pasted = new Set<string>([
    ...entries.map((entry) => entry.id),
    ...related.map((entry) => entry.id),
  ]);
  const there = (id: string) => pasted.has(id) || !!reader.getEntry(id);
  return related.filter(
    (entry) =>
      entry.kind !== "interaction" ||
      referencedIds(entry).every(
        (id) => !id.startsWith("project:") || there(id),
      ),
  );
}

export interface GroupNodesInput {
  ids: readonly NodeId[];
  /** The new group node (a container definition, new ID, no children yet). */
  group: NodeEntry;
  newId: NewId;
  label?: string;
}
/**
 * Wrap nodes in a new group node. Siblings: at the first one's position, keeping their order.
 * Under different parents (the old Pencil-style group, user decision): at the first selected one's
 * parent and position, the others moved in after it in selection order. The caller supplies the
 * group record (its definition and any geometry the product computes).
 */
export const groupNodes =
  (input: GroupNodesInput): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const roots = topLevel(reader, input.ids);
    if (!roots.length) return fail("EMPTY_SELECTION", "ids");
    if (input.group.children.length)
      fail("GROUP_MUST_BE_EMPTY", input.group.id);
    const located = roots.map((id) => ({ id, ...locate(draft, id) }));
    const parent = located[0].parent;
    const key = (item: NodeParent) => JSON.stringify(item);
    const siblings = located.every((item) => key(item.parent) === key(parent));
    assertNestable(draft, parent, [input.group.definitionId]);
    // The members leave their other parents first (a different parent keeps its own order).
    if (!siblings)
      for (const item of located)
        if (key(item.parent) !== key(parent))
          setChildList(
            draft,
            item.parent,
            (childList(draft, item.parent) ?? []).filter(
              (id) => id !== item.id,
            ),
          );
    const list = childList(draft, parent) ?? [];
    const members = siblings
      ? list.filter((id) => roots.includes(id))
      : [...roots];
    const at = siblings
      ? Math.min(...located.map((item) => item.index))
      : located[0].index;
    // (The members sit under the group and the group's parent chain: a member that needs an owner —
    // a TabList in Tabs, ADR-256 Phase 5e-2 — finds it above the group.)
    assertNestableUnder(
      draft,
      [
        definitionTypeName(reader, input.group.definitionId),
        ...parentAncestorTypes(draft, parent),
      ],
      members.map((id) => draft.node(id).definitionId),
    );
    draft.create({ ...input.group, children: members });
    const rest = list.filter((id) => !roots.includes(id));
    const index = list.slice(0, at).filter((id) => !roots.includes(id)).length;
    setChildList(draft, parent, [
      ...rest.slice(0, index),
      input.group.id,
      ...rest.slice(index),
    ]);
    return {
      label: input.label ?? "Group",
      ops: draft.ops(),
      selectAfter: [input.group.id],
    };
  };

/** Replace each owned group node by its children, in place; the group record is removed. */
export const ungroupNodes =
  (input: {
    ids: readonly NodeId[];
    newId: NewId;
    label?: string;
  }): CatalogCommand =>
  (reader) => {
    const draft = new CommandDraft(reader);
    const released: NodeId[] = [];
    for (const id of topLevel(reader, input.ids)) {
      const group = draft.node(id);
      const definition = group.definitionId.startsWith("lib:")
        ? reader.library.definitions.get(
            group.definitionId as `lib:definition:${string}`,
          )
        : reader.getEntry(group.definitionId);
      if (definition && "mode" in definition && definition.mode === "composite")
        fail("UNGROUP_INSTANCE", id);
      const { parent } = locate(draft, id);
      const list = childList(draft, parent) ?? [];
      assertNestable(
        draft,
        parent,
        group.children.map((child) => draft.node(child).definitionId),
      );
      const at = list.indexOf(id);
      setChildList(draft, parent, [
        ...list.slice(0, at),
        ...group.children,
        ...list.slice(at + 1),
      ]);
      released.push(...group.children);
      draft.write({ ...group, children: [] });
      removeWithReferrers(draft, [id]);
    }
    assertRequiredPartsKept(draft, topLevel(reader, input.ids));
    assertTablesAligned(draft, [...topLevel(reader, input.ids), ...released]);
    assertStateOwnersLinked(draft, released);
    return {
      label: input.label ?? "Ungroup",
      ops: draft.ops(),
      selectAfter: released,
    };
  };

// 행 템플릿 표시 (ADR-310) — insertNodes 가 부르고 이것은 removeTargets · duplicateNodes 를 부르므로 structure.ts 에
// 둔다 (structure ↔ rowTemplate 순환). rowTemplate.ts 가 다시 export 한다.
/**
 * ADR-310 Decision 2 — how a list that already holds items takes its data: `template` = its first
 * item becomes the rows' template and the other items go (the default — what a bound list showed
 * before), `keep` = every item stays a static item and a copy of the last one, after them, is the
 * rows' template.
 */
export type CatalogRowTemplateMode = "template" | "keep";

export function typeOf(
  reader: CatalogReader,
  position: CatalogPosition,
): string {
  try {
    return definitionTypeName(reader, position.definitionId);
  } catch {
    return "";
  }
}

export function nodeOf(
  reader: CatalogReader,
  position: CatalogPosition,
): NodeEntry | undefined {
  if (position.target.kind !== "node") return undefined;
  const entry = reader.getEntry(position.target.id);
  return entry?.kind === "node" ? entry : undefined;
}

/**
 * ADR-310 — the item positions a bound owner's rows reach, one list per level that holds them: the
 * rows pass down through the owner's non-item children until a level holds items (a Tabs passes
 * them on to its TabList as well as repeating its TabPanels), and a node bound on its own reads its
 * own rows. The resolver passes rows the same way.
 */
export function catalogRowItemGroups(
  reader: CatalogReader,
  ownerId: NodeId,
): CatalogPosition[][] {
  const groups: CatalogPosition[][] = [];
  const start = nodePosition(reader, ownerId);
  // (A RadioGroup's · CheckboxGroup's … items are its row items — ADR-310 Phase 5.)
  const ownerType = typeOf(reader, start);
  // (ADR-326 §4.1 — a Cascader's rows are its items': its drill trail's crumb positions are not
  //  row items.)
  const isItem = (type: string) =>
    ownerType === "Cascader"
      ? type === "CascaderItem"
      : CATALOG_ROW_ITEM_TYPES.has(type) ||
        GROUP_REPEAT_ITEMS[type] === ownerType;
  const walk = (position: CatalogPosition) => {
    const rows = childPositions(reader, position);
    // (ADR-332 — an origin's fixed parts are no row items: a Cascader's loading · retry rows, a
    //  Table's menu rows. The resolver passes the rows past them the same way.)
    const items = rows.filter(
      (row) =>
        isItem(typeOf(reader, row)) && !catalogFixedPart(reader, row.target),
    );
    if (items.length) groups.push(items);
    if (items.length && typeOf(reader, position) !== "Tabs") return;
    for (const row of rows) {
      if (items.includes(row)) continue;
      if (nodeOf(reader, row)?.binding) continue;
      if (ownerType === "Cascader" && typeOf(reader, row) === "Breadcrumbs")
        continue;
      walk(row);
    }
  };
  walk(start);
  return groups;
}

/**
 * ADR-310 ① — an item repeated over its own binding (`<Collection items={other}>`): a run of its
 * own, not the owner's template nor one of its static items.
 */
export function ownSegment(
  reader: CatalogReader,
  position: CatalogPosition,
): boolean {
  const node = nodeOf(reader, position);
  return !!node?.repeat && !!node.binding && node.binding.key === undefined;
}

/** The owner's item levels without the items repeated over their own data (①). */
export function ownerItemGroups(
  reader: CatalogReader,
  ownerId: NodeId,
): CatalogPosition[][] {
  return catalogRowItemGroups(reader, ownerId)
    .map((group) => group.filter((position) => !ownSegment(reader, position)))
    .filter((group) => group.length > 0);
}

/** Whether a bound owner already has its rows' template (an item marked `repeat`). */
export function catalogHasRowTemplate(
  reader: CatalogReader,
  ownerId: NodeId,
): boolean {
  return ownerItemGroups(reader, ownerId).some((group) =>
    group.some((position) => nodeOf(reader, position)?.repeat),
  );
}

export const writeRepeat = (
  draft: CommandDraft,
  id: NodeId,
  repeat: boolean,
): void => {
  const node = draft.node(id);
  if (!!node.repeat === repeat) return;
  const next: NodeEntry = { ...node };
  if (repeat) next.repeat = true;
  else delete next.repeat;
  draft.write(next);
};

/**
 * An item that stands beside a bound list's rows leaves a key the rows may take: rows without a key
 * column are `row-1`, `row-2` … (`resolveCollectionItems`), as the Table origin's starter Row is
 * named — RAC throws on the repeated key and the whole Preview is blank (2026-12-29). Without one the
 * item is keyed by its node, as a row the "+" adds.
 */
export const dropPlacedRowKey = (draft: CommandDraft, id: NodeId): void => {
  const node = draft.node(id);
  const key = node.props.id;
  if (key?.kind !== "set" || !/^row-\d+$/.test(String(key.value))) return;
  const { id: _key, ...props } = node.props;
  draft.write({ ...node, props });
};

/** Mark an item `repeat` — a Table's Row also shows its columns' fields (`fillTableTemplateCells`). */
export const markTemplate = (
  draft: CommandDraft,
  ownerId: NodeId,
  id: NodeId,
): void => {
  writeRepeat(draft, id, true);
  if (definitionTypeName(draft.reader, draft.node(id).definitionId) === "Row")
    fillTableTemplateCells(draft, ownerId, id);
};

/**
 * ADR-310 Decision 2 — give a bound owner its rows' template (no-op when it has one): `template`
 * marks each level's first item `repeat` and removes the other items (a removed Tab takes its
 * TabPanel — `removeTargets`); `keep` copies each level's last item (a Tab with its TabPanel —
 * `duplicateNodes`) after it and marks the copy. Template positions an instance does not own are
 * not marked (the library's items are never a row template). A Table's Row template reads its
 * columns' fields (ADR-310 Phase 4).
 */
export const markRowTemplates =
  (input: {
    ownerId: NodeId;
    mode?: CatalogRowTemplateMode;
    /** Needed by `keep` (it copies an item). */
    newId?: NewId;
  }): CatalogCommand =>
  (reader) => {
    const label = "Bind data";
    if (catalogHasRowTemplate(reader, input.ownerId)) return { label, ops: [] };
    const stage = stageOver(reader);
    const ops: ReturnType<CatalogCommand>["ops"][number][] = [];
    const run = (command: CatalogCommand) => {
      const plan = command(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
      return plan;
    };
    const groups = ownerItemGroups(reader, input.ownerId).map((group) =>
      group.filter((position) => position.target.kind === "node"),
    );
    const tabs = groups.find((group) =>
      group.some((position) => typeOf(reader, position) === "Tab"),
    );
    // (A Tabs' panels follow their Tabs: the kept · copied Tab's panel is marked with it.)
    const markPanels = (tabId: NodeId) => {
      const draft = new CommandDraft(stage);
      for (const panel of catalogPairedTabPanels(draft, {
        kind: "node",
        id: tabId,
      }))
        if (panel.kind === "node") writeRepeat(draft, panel.id, true);
      run(() => ({ label, ops: draft.ops() }));
    };
    const levels = tabs ? [tabs] : groups;
    const mark = (id: NodeId) => {
      const owner = stage.getEntry(input.ownerId);
      if (owner?.kind === "node" && catalogGanttOfTable(stage, owner.id)) {
        // The repeated task takes its children from the collection's hierarchy.
        // In keep mode only the copy becomes a template.
        const children = childPositions(stage, nodePosition(stage, id))
          .filter((child) => typeOf(stage, child) === "Row")
          .map((child) => child.target);
        if (children.length) run(removeTargets({ targets: children }));
      }
      const draft = new CommandDraft(stage);
      markTemplate(draft, input.ownerId, id);
      run(() => ({ label, ops: draft.ops() }));
    };
    if ((input.mode ?? "template") === "keep") {
      const newId = input.newId;
      if (!newId) return fail("NEW_ID_REQUIRED", input.ownerId);
      for (const group of levels) {
        const last = group[group.length - 1];
        if (!last) continue;
        const plan = run(
          duplicateNodes({
            ids: [(last.target as { id: NodeId }).id],
            newId,
          }),
        );
        const copy = plan.selectAfter?.[0];
        if (!copy) continue;
        mark(copy);
        if (tabs) markPanels(copy);
        else {
          const draft = new CommandDraft(stage);
          for (const { target } of group)
            dropPlacedRowKey(draft, (target as { id: NodeId }).id);
          run(() => ({ label, ops: draft.ops() }));
        }
      }
      return { label, ops };
    }
    const drop: EditTarget[] = [];
    for (const group of levels) {
      const [first, ...rest] = group;
      if (!first) continue;
      mark((first.target as { id: NodeId }).id);
      if (tabs) markPanels((first.target as { id: NodeId }).id);
      drop.push(...rest.map((position) => position.target));
    }
    if (drop.length) run(removeTargets({ targets: drop }));
    return { label, ops };
  };

/** ADR-359: it writes the document's own values (`movesValues`). */
export const duplicateNodes = (
  input: Parameters<typeof planDuplicateNodes>[0],
): CatalogCommand => movingValues(planDuplicateNodes(input));

/** ADR-359: a paste of this project's own copy puts back what the document held. */
export const pasteNodes =
  (input: PasteNodesInput): CatalogCommand =>
  (reader) => {
    const plan = planPasteNodes(input)(reader);
    return input.clipboard.sourceProjectId === reader.projectId
      ? { ...plan, movesValues: true }
      : plan;
  };
