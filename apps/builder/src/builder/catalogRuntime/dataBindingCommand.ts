import { catalogBindingTarget } from "./dataBinding";
import { setDataEntries } from "../../../../../packages/shared/src/catalog/commands/data";
import { fieldHierarchy } from "../../../../../packages/shared/src/collections/hierarchy";
import { isPageField } from "../../../../../packages/shared/src/collections/pageField";
import {
  PAGES_SYSTEM_COLLECTION_ID,
  pagesSystemEntry,
} from "../../../../../packages/shared/src/catalog/document/pagesSystem";
import {
  catalogRowItemGroups,
  clearRowTemplates,
  insertCollectionItem,
  insertTableRow,
  markRowTemplates,
  placeCascaderRowTemplate,
  setFields,
  setOwnRows,
  setWholeField,
  tableBodyPosition,
  type CatalogRowTemplateMode,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  CATALOG_REPEAT_TYPES,
  CATALOG_SECTION_TYPES,
  COLLECTION_TYPE_TABLE,
  PAGE_NAV_TABLE,
} from "../../../../../packages/shared/src/catalog/document/collectionItems";
import {
  stageOver,
  type CatalogCommand,
  type CatalogCommandPlan,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  childPositions,
  nodePosition,
} from "../../../../../packages/shared/src/catalog/resolution/positions";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  DataBindingRef,
  DataFieldId,
  EditTarget,
  NodeEntry,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import { catalogPaletteDefinitionId } from "./paletteDefinition";
import { catalogItemTextsReset } from "./rowTemplate";
import { chartBindingRolesCommand } from "./chartRoleReconcile";
import {
  CATALOG_EMPTY_STATE_COLLECTIONS,
  RAC_COLLECTION_CHILD_TYPES,
} from "../../../../../packages/shared/src/catalog/nesting/nestingRules";

/**
 * ADR-248 Phase 4e-4e: the binding write (`dataBinding` holds the reference conversions the
 * Preview also reads; the command module stays out of the Preview's boot set — G5 bundle gate).
 */

/**
 * A collection with no item of its own has no row template (ADR-310 — the origin's items never are
 * one; 2026-10-23 user report: a library position no selection reaches). Binding it adds the
 * origin's item as its own node, marked `repeat`, as the item 「+」 adds one; a collection that
 * holds items marks one of them instead (`markRowTemplates`).
 */
function rowTemplateInsert(
  reader: CatalogReader,
  nodeId: NodeId,
  newId: NewId,
  mode: CatalogRowTemplateMode,
): CatalogCommand | undefined {
  const node = reader.getEntry(nodeId);
  if (node?.kind !== "node") return undefined;
  const typeOf = (definitionId: string) => {
    try {
      return definitionTypeName(reader, definitionId as never);
    } catch {
      return "";
    }
  };
  if (typeOf(node.definitionId) === "Carousel") {
    const track = childPositions(reader, nodePosition(reader, node.id)).find(
      (position) => typeOf(position.definitionId) === "CarouselTrack",
    );
    if (
      !track ||
      childPositions(reader, track).some(
        (position) => typeOf(position.definitionId) === "CarouselSlide",
      )
    )
      return undefined;
    const rootId = newId("node") as NodeId;
    const labelId = newId("node") as NodeId;
    const key = crypto.randomUUID();
    return insertCollectionItem({
      host: track.target,
      entries: [
        {
          kind: "node",
          id: rootId,
          definitionId: "lib:definition:type-CarouselSlide",
          children: [labelId],
          props: { id: { kind: "set", value: key } },
          repeat: true,
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
        {
          kind: "node",
          id: labelId,
          definitionId: "lib:definition:text",
          children: [],
          props: {},
          textsOf: "lib:template:component-carousel__track-1-text",
          visual: {},
          sizing: {},
          descendantOverrides: [],
        },
      ],
      rootId,
      key,
      newId,
      label: "Bind data",
    });
  }
  // ADR-310 Phase 4: a Table with no Row of its own gets a plain Row — a cell per column — which
  // `markRowTemplates` then marks (its cells read their columns' fields).
  if (typeOf(node.definitionId) === "Table") {
    const body = tableBodyPosition(reader, nodeId);
    const holdsRow = catalogRowItemGroups(reader, nodeId).some((group) =>
      group.some((position) => position.target.kind === "node"),
    );
    if (!body || holdsRow) return undefined;
    const entry = (definitionId: string, children: NodeId[] = []) =>
      ({
        kind: "node",
        id: newId("node") as NodeId,
        definitionId: definitionId as NodeEntry["definitionId"],
        children,
        props: {},
        visual: {},
        sizing: {},
        descendantOverrides: [],
      }) satisfies NodeEntry;
    return insertTableRow({
      body,
      buildRow: (columnCount) => {
        const cells = Array.from({ length: columnCount }, () =>
          entry(catalogPaletteDefinitionId(reader.library, "Cell")),
        );
        const row = entry(
          catalogPaletteDefinitionId(reader.library, "Row"),
          cells.map((cell) => cell.id),
        );
        return { entries: [row, ...cells], rootId: row.id };
      },
      newId,
      label: "Bind data",
    });
  }
  const rootId = (
    reader.library.definitions.get(node.definitionId as never) as
      { templateRootId?: string } | undefined
  )?.templateRootId;
  if (!rootId) return undefined;
  const templateOf = (id: string) =>
    reader.library.templates.get(id as never) as
      { definitionId: string; children: readonly string[] } | undefined;
  // ADR-322 Phase 4 · ADR-326 §4.2 — a Cascader's items sit in its level list box (`Popover >
  // CascaderList`): its row template is its own item there; the origin's sample items give way to
  // the rows (`placeCascaderRowTemplate` — not copied).
  if (typeOf(node.definitionId) === "Cascader") {
    const popoverId = templateOf(rootId)?.children.find(
      (id) => typeOf(templateOf(id)?.definitionId ?? "") === "Popover",
    );
    const listId = popoverId
      ? templateOf(popoverId)?.children.find(
          (id) => typeOf(templateOf(id)?.definitionId ?? "") === "CascaderList",
        )
      : undefined;
    if (!popoverId || !listId) return undefined;
    const path = [rootId, popoverId, listId];
    const fill = node.descendantOverrides.find(
      (override) =>
        override.kind === "fillSlot" &&
        override.address.templatePath.join("/") === path.join("/"),
    ) as { childIds: readonly NodeId[] } | undefined;
    // (Own items in the list box: `markRowTemplates` marks one.)
    if (
      fill?.childIds.some((id) => {
        const child = reader.getEntry(id);
        return (
          child?.kind === "node" &&
          typeOf(child.definitionId) === "CascaderItem"
        );
      })
    )
      return undefined;
    const sample = templateOf(listId)
      ?.children.map(templateOf)
      .find(
        (template) =>
          template && typeOf(template.definitionId) === "CascaderItem",
      );
    if (!sample) return undefined;
    const id = newId("node") as NodeId;
    // (「Keep the items」: the samples become its own static items and `markRowTemplates` below
    //  repeats a copy of the last after them, as for any collection — ADR-326 판독 h1: replacing
    //  the list dropped them and an edited name for good; 수리 검증 h3: a fresh item lost the
    //  last item's settings.)
    return placeCascaderRowTemplate({
      keepItems: mode === "keep",
      host: {
        kind: "descendant",
        ownerId: nodeId,
        address: { instances: [nodeId], templatePath: path as never },
      },
      newId,
      entry: {
        kind: "node",
        id,
        definitionId: sample.definitionId as NodeEntry["definitionId"],
        children: [],
        props: { id: { kind: "set", value: crypto.randomUUID() } },
        repeat: true,
        visual: {},
        sizing: {},
        descendantOverrides: [],
      },
    });
  }
  // The collection: the instance itself (ListBox · GridList · Tree), or its part (TagGroup's TagList).
  let path = [rootId];
  let collectionType = typeOf(node.definitionId);
  // (A collection whose items are its own children: one with an empty state (ListBox · GridList …)
  //  or a table owner without a list part that repeats its items — 판독 F4, an emptied Timeline
  //  got no row template.)
  const ownsItems =
    CATALOG_EMPTY_STATE_COLLECTIONS.has(collectionType) ||
    COLLECTION_TYPE_TABLE.some(
      (row) => row.owner === collectionType && !row.list && row.repeat,
    );
  if (!ownsItems) {
    const part = templateOf(rootId)?.children.find((id) =>
      CATALOG_EMPTY_STATE_COLLECTIONS.has(
        typeOf(templateOf(id)?.definitionId ?? ""),
      ),
    );
    if (!part) return undefined;
    path = [rootId, part];
    collectionType = typeOf(templateOf(part)!.definitionId);
  }
  const items = RAC_COLLECTION_CHILD_TYPES[collectionType] ?? [];
  const fill = node.descendantOverrides.find(
    (override) =>
      override.kind === "fillSlot" &&
      override.address.templatePath.join("/") === path.join("/"),
  ) as { childIds: readonly NodeId[] } | undefined;
  // (No own contents: the origin's items show, static — ADR-310: they are never a row template.)
  if (!fill) return undefined;
  const holdsItem = fill.childIds.some((id) => {
    const child = reader.getEntry(id);
    return child?.kind === "node" && items.includes(typeOf(child.definitionId));
  });
  if (holdsItem) return undefined;
  // (The collection type table's item for this collection — ADR-310 Decision 7.)
  const itemType = COLLECTION_TYPE_TABLE.find(
    (row) => (row.list ?? row.owner) === collectionType,
  )?.item;
  const item = templateOf(path[path.length - 1]!)
    ?.children.map(templateOf)
    .find((template) => template && typeOf(template.definitionId) === itemType);
  if (!item) return undefined;
  const key = crypto.randomUUID();
  const id = newId("node") as NodeId;
  const entry: NodeEntry = {
    kind: "node",
    id,
    definitionId: item.definitionId as NodeEntry["definitionId"],
    children: [],
    props: { id: { kind: "set", value: key } },
    // (ADR-310: it is the rows' template.)
    repeat: true,
    visual: {},
    sizing: {},
    descendantOverrides: [],
  };
  return insertCollectionItem({
    host:
      path.length === 1
        ? { kind: "node", id: nodeId }
        : {
            kind: "descendant",
            ownerId: nodeId,
            address: { instances: [nodeId], templatePath: path as never },
          },
    entries: [entry],
    rootId: id,
    key,
    newId,
  });
}

/**
 * ADR-337 Decision 6 — a navigation list connected to Pages: its row template item goes to the
 * page's route and shows its name (`{route}` · `{name}` — row fields, read per row). A page row
 * keeps its `href` even with child pages (RAC's current item and `aria-current` read it). Which
 * props of which item: `PAGE_NAV_TABLE`.
 */
const pagesRowTemplatePropsOf = (
  name: string,
  route: string,
): Readonly<Record<string, Readonly<Record<string, string>>>> => {
  const text = { name, route };
  return Object.fromEntries(
    Object.values(PAGE_NAV_TABLE).map(({ item, itemProps }) => [
      item,
      Object.fromEntries(
        Object.entries(itemProps).map(([prop, column]) => [prop, text[column]]),
      ),
    ]),
  );
};
/**
 * The templates the items take: the Pages collection's own `{route}` · `{name}`, or — ADR-337
 * Decision 5, a menu collection with one 「Page」 column — that page's (`{#<field>.route}` · the
 * stored form, a column rename keeps it).
 */
function pageTemplatesOf(
  reader: CatalogReader,
  collectionId: string,
): Readonly<Record<string, Readonly<Record<string, string>>>> | undefined {
  if (collectionId === PAGES_SYSTEM_COLLECTION_ID)
    return pagesRowTemplatePropsOf("{name}", "{route}");
  const entry = reader.getEntry(collectionId as never);
  if (entry?.kind !== "collection") return undefined;
  const pages = entry.schema.filter(isPageField);
  const id = pages.length === 1 ? pages[0]!.id : undefined;
  if (!id) return undefined;
  return pagesRowTemplatePropsOf(`{#${id}.name}`, `{#${id}.route}`);
}
function pagesRowTemplateProps(
  reader: CatalogReader,
  ownerId: NodeId,
  templates: Readonly<Record<string, Readonly<Record<string, string>>>>,
): CatalogCommand | undefined {
  const targets: { id: NodeId; props: Readonly<Record<string, string>> }[] = [];
  const walk = (id: NodeId) => {
    const entry = reader.getEntry(id);
    if (entry?.kind !== "node") return;
    const props = entry.repeat
      ? templates[definitionTypeName(reader, entry.definitionId)]
      : undefined;
    if (props) targets.push({ id, props });
    // (Owned items, and the items a placed origin owns in its slots — `fillSlot`.)
    for (const child of entry.children) walk(child);
    for (const override of entry.descendantOverrides)
      if (override.kind === "fillSlot")
        for (const child of override.childIds) walk(child as NodeId);
  };
  walk(ownerId);
  if (!targets.length) return undefined;
  return (stage) => {
    const ops: CatalogCommandPlan["ops"][number][] = [];
    for (const { id, props } of targets) {
      const plan = setFields({
        targets: [{ kind: "node", id }],
        props: Object.fromEntries(
          Object.entries(props).map(([key, value]) => [
            key,
            { kind: "set" as const, value },
          ]),
        ),
        label: "Pages row template",
      })(stage);
      ops.push(...plan.ops);
    }
    return { label: "Pages row template", ops };
  };
}

/**
 * ADR-337 사용자 결정 1 — a list first connected to Pages hides the `:param` route pages (a menu
 * cannot open `/posts/:id`): its own view gets `isDynamic = false` — one view condition the author
 * can remove (the Data source's filter). A binding edit on a list already reading Pages keeps its
 * view as written. A Breadcrumbs gets none: its rows are the page it stands on and the pages above
 * (`pagesSystemTrail`) — the condition took a detail page out of its own path.
 */
function pagesDefaultView(
  reader: CatalogReader,
  owners: readonly EditTarget[],
  binding: DataBindingRef | undefined,
): DataBindingRef | undefined {
  if (
    binding?.collectionId !== PAGES_SYSTEM_COLLECTION_ID ||
    binding.view ||
    binding.viewId ||
    binding.key !== undefined
  )
    return binding;
  const already = owners.some((owner) => {
    const entry = owner.kind === "node" ? reader.getEntry(owner.id) : undefined;
    return (
      entry?.kind === "node" &&
      entry.binding?.collectionId === PAGES_SYSTEM_COLLECTION_ID
    );
  });
  if (already) return binding;
  const trails = owners.every((owner) => {
    const entry = owner.kind === "node" ? reader.getEntry(owner.id) : undefined;
    return (
      entry?.kind === "node" &&
      definitionTypeName(reader, entry.definitionId) === "Breadcrumbs"
    );
  });
  if (trails) return binding;
  return {
    ...binding,
    view: {
      where: {
        id: "pages-default",
        op: "and",
        items: [
          {
            id: "pages-not-dynamic",
            fields: [["data:field:f-pages-isDynamic" as DataFieldId]],
            op: "equals",
            value: false,
          },
        ],
      },
    },
  };
}

/**
 * Set (or with `undefined` clear) the targets' binding — one step. Binding gives a collection its
 * rows' template (ADR-310): with `newId`, one that holds no item of its own gets its row template
 * item (`rowTemplateInsert`); one that holds items marks one by `mode` (Decision 2 — `template`
 * keeps the first and removes the rest, `keep` keeps them all static and repeats a copy after
 * them). Unbinding leaves the template as a static item.
 */
/**
 * ADR-351 Decision 3 — the hierarchies a Table lists (`treeFields` · `treeBy`) are its collection's:
 * another collection starts with none, and one no longer declared goes (the document refuses it, and
 * the list has no editor until a hierarchy is chosen).
 */
function hierarchyListReset(
  before: CatalogReader,
  stage: CatalogReader,
  id: NodeId,
  binding: DataBindingRef | undefined,
): CatalogCommand | undefined {
  const node = stage.getEntry(id);
  const listed = node?.kind === "node" ? node.props?.treeFields : undefined;
  const shown = node?.kind === "node" ? node.props?.treeBy : undefined;
  if (!binding || (!listed && !shown)) return undefined;
  const collection = stage.getEntry(binding.collectionId);
  if (collection?.kind !== "collection") return undefined;
  const old = before.getEntry(id);
  const from = old?.kind === "node" ? old.binding?.collectionId : undefined;
  const names = (ref: unknown) =>
    (from === undefined || from === binding.collectionId) &&
    fieldHierarchy(collection.schema, ref) !== undefined;
  const all =
    listed?.kind === "set" && Array.isArray(listed.value)
      ? (listed.value as readonly unknown[])
      : [];
  const kept = all.filter((entry) =>
    names((entry as { parentId?: unknown } | null)?.parentId),
  );
  const props: NonNullable<Parameters<typeof setFields>[0]["props"]> = {
    ...(kept.length < all.length
      ? {
          treeFields: kept.length
            ? { kind: "set" as const, value: kept as never }
            : { kind: "remove" as const },
        }
      : {}),
    ...(shown?.kind === "set" && !names(shown.value)
      ? { treeBy: { kind: "remove" as const } }
      : {}),
  };
  return Object.keys(props).length
    ? setFields({ targets: [{ kind: "node", id }], props })
    : undefined;
}

export const catalogBindingCommand = (
  targets: readonly EditTarget[],
  binding: DataBindingRef | undefined,
  newId?: NewId,
  mode: CatalogRowTemplateMode = "template",
): CatalogCommand => {
  return (reader) => {
    const owners = targets.map((target) =>
      catalogBindingTarget(reader, target),
    );
    binding = pagesDefaultView(reader, owners, binding);
    const bind = setWholeField({
      targets: owners,
      field: "binding",
      value: binding,
      label: binding ? "Bind data" : "Unbind data",
    });
    const stage = stageOver(reader);
    const ops: CatalogCommandPlan["ops"][number][] = [];
    // ADR-337 Decision 1 — the first connection to Pages makes its marked entry in this step.
    if (
      binding?.collectionId === PAGES_SYSTEM_COLLECTION_ID &&
      !stage.getEntry(PAGES_SYSTEM_COLLECTION_ID)
    ) {
      const made = setDataEntries({ puts: [pagesSystemEntry()] })(stage);
      stage.apply(made.ops);
      ops.push(...made.ops);
    }
    const first = bind(stage);
    stage.apply(first.ops);
    ops.push(...first.ops);
    const run = (command: CatalogCommand | undefined) => {
      if (!command) return;
      const plan = command(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
    };
    for (const target of owners) {
      if (target.kind !== "node") continue;
      // ADR-310 ①: an item or section bound to data of its own is a run of its own rows (a
      // section's first item the template of each row's child rows — ②).
      const entry = stage.getEntry(target.id);
      let type = "";
      try {
        type =
          entry?.kind === "node"
            ? definitionTypeName(stage, entry.definitionId)
            : "";
      } catch {
        type = "";
      }
      const held = reader.getEntry(target.id);
      const old = held?.kind === "node" ? held.binding : undefined;
      const [from, to] = [old, binding].map((one) => {
        const source = one && stage.getEntry(one.collectionId);
        return source?.kind === "collection" ? source.schema : undefined;
      });
      if (old && from && old.collectionId !== binding?.collectionId)
        run(catalogItemTextsReset(target.id, old.key !== undefined, from, to));
      if (CATALOG_REPEAT_TYPES.has(type)) {
        run(setOwnRows(target.id, !!binding && binding.key === undefined));
        if (CATALOG_SECTION_TYPES.has(type))
          run(
            binding
              ? markRowTemplates({ ownerId: target.id, mode, newId })
              : clearRowTemplates(target.id),
          );
        continue;
      }
      run(hierarchyListReset(reader, stage, target.id, binding));
      // ADR-312 Decision 10 — Chart 는 원천 (보기의 결과 schema · 해제면 표본) 에 역할을 맞춘다 (같은 step).
      if (type === "Chart") {
        // (ADR-352 Phase 4 — a connection takes the place of the Chart's data file.)
        const held = stage.getEntry(target.id);
        if (binding && held?.kind === "node" && held.props.dataAsset)
          run(
            setFields({
              targets: [target],
              props: { dataAsset: { kind: "remove" } },
            }),
          );
        run(chartBindingRolesCommand(stage, target.id, binding));
      }
      if (!binding) {
        run(clearRowTemplates(target.id));
        continue;
      }
      if (newId) run(rowTemplateInsert(stage, target.id, newId, mode));
      run(markRowTemplates({ ownerId: target.id, mode, newId }));
      const templates = pageTemplatesOf(stage, binding.collectionId);
      if (templates) run(pagesRowTemplateProps(stage, target.id, templates));
    }
    return { ...first, ops };
  };
};

/**
 * ADR-337 사용자 결정 3 — a Breadcrumbs · SideNav (and a SideNavPanel's SideNav) placed from the
 * Components panel or a layout preset comes connected to Pages (in place of its sample items); the
 * Data source's 「none」 makes its items authored again. Which lists, by which columns:
 * `PAGE_NAV_TABLE` (`placed` · `placedIn`). `rootId`: the placed node.
 */
export function catalogPagesNavPlacement(
  type: string,
  rootId: NodeId,
  newId: NewId,
): CatalogCommand | undefined {
  if (
    !PAGE_NAV_TABLE[type]?.placed &&
    !Object.values(PAGE_NAV_TABLE).some((row) => row.placedIn?.includes(type))
  )
    return undefined;
  return (reader) => {
    const navs: { id: NodeId; type: string }[] = [];
    const walk = (id: NodeId) => {
      const entry = reader.getEntry(id);
      if (entry?.kind !== "node") return;
      const name = definitionTypeName(reader, entry.definitionId);
      if (PAGE_NAV_TABLE[name]?.placed) {
        navs.push({ id, type: name });
        return;
      }
      for (const child of entry.children) walk(child);
      for (const override of entry.descendantOverrides)
        if (override.kind === "fillSlot")
          for (const child of override.childIds) walk(child as NodeId);
    };
    walk(rootId);
    // (A SideNavPanel's SideNav is its `Content` slot's — owned once placed, like a lone SideNav.)
    const targets = navs.map((nav) => ({
      target: { kind: "node", id: nav.id } as EditTarget,
      type: nav.type,
    }));
    const stage = stageOver(reader);
    const ops: CatalogCommandPlan["ops"][number][] = [];
    for (const nav of targets) {
      const plan = catalogBindingCommand(
        [nav.target],
        {
          collectionId: PAGES_SYSTEM_COLLECTION_ID,
          fieldMap: Object.fromEntries(
            Object.entries(PAGE_NAV_TABLE[nav.type]!.placed!).map(
              ([role, column]) => [
                role,
                `data:field:f-pages-${column}` as DataFieldId,
              ],
            ),
          ),
        },
        newId,
      )(stage);
      stage.apply(plan.ops);
      ops.push(...plan.ops);
    }
    return { label: "Add element", ops };
  };
}
