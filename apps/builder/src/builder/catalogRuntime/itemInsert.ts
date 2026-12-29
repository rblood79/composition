import { set } from "./fieldWrite";
import { authoredGanttTableOf } from "../../../../../packages/shared/src/catalog/document/ganttIdentity";
import { ganttNavWords } from "../../../../../packages/shared/src/catalog/document/ganttNavLabels";
import { COLLECTION_ITEM_PARTS } from "../../../../../packages/shared/src/catalog/document/collectionItems";
import {
  COLLECTION_FAMILIES,
  GROUP_ITEM_TYPES,
  GROUP_ITEMS_WRAPPER,
  insertCollectionItem,
  insertGroupItem,
  insertTableColumns,
  insertTableRow,
} from "../../../../../packages/shared/src/catalog/commands/collections";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import { catalogNewItemText } from "../../../../../packages/shared/src/catalog/commands/rowFields";
import { insertNodes } from "../../../../../packages/shared/src/catalog/commands/structure";
import { catalogTypeDefinitionId } from "../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import type {
  DescendantOverride,
  LibraryDefinitionId,
  NodeEntry,
  NodeId,
  NodeParent,
  PropWrites,
  LibraryTemplateId,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogPosition } from "../../../../../packages/shared/src/catalog/resolution/positions";
import {
  catalogCreationProps,
  catalogPaletteDefinitionId,
} from "./paletteInsert";
import type { CatalogReadModel } from "./readModel";
import { catalogTemplateItemDefinition } from "./slots";
import { STEP_TEXT } from "../../../../../packages/shared/src/catalog/document/stepListOrigins";
import { catalogSiteLanguage } from "../../../../../packages/shared/src/catalog/document/templateLocalizedProps";

/**
 * ADR-248 4e: the old Properties slot section's "+" (ADR-234/239/241 — `resolveSlotInsertAction`)
 * over the catalog commands — a list frame adds an item (a Tab with its TabPanel), a group adds an
 * item, a TableHeader a column (a cell per aligned row), a TableBody a row (a cell per column).
 * The old recommendation list is not in the new document (4e-4c-2g): a host offers its family's
 * item types, and a new item takes the definition of a sibling of that type (the shape the list
 * already shows), else the palette's.
 */
export interface CatalogItemInsertHost {
  readonly graph: CatalogGraph;
  readonly readModel: CatalogReadModel;
  readonly newId: NewId;
}
export interface CatalogItemInsertChoice {
  /** The item type the "+" adds. */
  readonly type: string;
  /** The insert command (new ids each call). */
  build(): CatalogCommand;
}

/**
 * The group items "+" adds as the next option (2026-10-14, 사용자 「Option x 로 통일」) — whether
 * it takes its own value: a Radio's value is RAC's group value (each its own); a Checkbox in a group
 * is keyed by its node (`delegatedDom` `checkbox`), as the template's own options are.
 */
/** A collection whose new section brings S2's Divider (its section type). */
const SECTION_DIVIDER_HOSTS: Readonly<Record<string, string>> = {
  Menu: "MenuSection",
  ListBox: "ListBoxSection",
};
const GROUP_OPTION_VALUE: Readonly<Record<string, boolean>> = {
  Radio: true,
  Checkbox: false,
};

const COLUMN_ORIGIN =
  "lib:definition:origin-component-table-column" as NodeEntry["definitionId"];

const typeOf = (graph: CatalogGraph, definitionId: string) => {
  try {
    return definitionTypeName(graph, definitionId as NodeEntry["definitionId"]);
  } catch {
    return "";
  }
};
const parentOf = (position: CatalogPosition): NodeParent =>
  position.target.kind === "node"
    ? { kind: "node", id: position.target.id }
    : {
        kind: "descendant",
        ownerId: position.target.ownerId,
        address: position.target.address,
      };

/** ADR-251: items wrapper type → its group type (RadioItems → RadioGroup). */
const WRAPPER_GROUP: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(GROUP_ITEMS_WRAPPER).map(([group, wrapper]) => [
    wrapper,
    group,
  ]),
);

/**
 * The group node an items wrapper position belongs to (`insertGroupItem` takes a node): the
 * wrapper of a group instance's template, or an owned group's own wrapper node.
 */
function wrapperGroupHost(
  graph: CatalogGraph,
  position: CatalogPosition,
): NodeId | undefined {
  const { target } = position;
  if (target.kind === "descendant")
    return target.address.instances.length === 1 &&
      target.address.templatePath.length === 2
      ? target.ownerId
      : undefined;
  const owner = graph.ownerOf(target.id);
  const node = owner ? graph.getEntry(owner) : undefined;
  return node?.kind === "node" ? node.id : undefined;
}

/**
 * The S2 Card's parts and what the reference puts in each (user 2026-10-25 「RSP 레퍼런스 체크 후
 * 등록 가능한 항목」 — `@react-spectrum/s2` Card.md API): a CardPreview `<Image />` or
 * `<Illustration />` (the gallery example's Badge · Avatar over it), a Content `<Text slot="title" />
 * <ActionMenu /> <Text slot="description" />` (the collection example's Icon — the ActionMenu is the
 * palette's Menu, a MenuTrigger), a Footer a StatusLight or a Button (`LinkButton` — a Button with
 * `href`). Only a Card's own parts: an InlineAlert's Content is its text.
 */
export const CARD_PART_ITEM_TYPES: Readonly<Record<string, readonly string[]>> =
  {
    CardPreview: ["Image", "Illustration", "Badge", "Avatar"],
    Content: ["Text", "Menu", "Icon"],
    Footer: ["StatusLight", "Button"],
  };

/** A node position that is a Card's part (its parent a Card). */
function cardPart(graph: CatalogGraph, position: CatalogPosition): boolean {
  if (position.target.kind !== "node") return false;
  const owner = graph.ownerOf(position.target.id);
  const parent = owner ? graph.getEntry(owner) : undefined;
  return (
    parent?.kind === "node" && typeOf(graph, parent.definitionId) === "Card"
  );
}

/** The item types a position takes with "+" (the old slot host rules over the catalog families). */
function itemTypesOf(
  graph: CatalogGraph,
  type: string,
  position: CatalogPosition,
): readonly string[] {
  // (A Card's part takes its reference contents — an owned Card's, as a group's items.)
  if (CARD_PART_ITEM_TYPES[type])
    return cardPart(graph, position) ? CARD_PART_ITEM_TYPES[type] : [];
  if (type === "TableHeader") return ["Column"];
  if (type === "TableBody") return ["Row"];
  if (type === "Row" && authoredGanttTableOf(graph, position.target))
    return ["Row"];
  const group = GROUP_ITEM_TYPES[type];
  // A group's items go to an owned group or a group instance (`insertGroupItem` takes a node).
  if (group) return position.target.kind === "node" ? group : [];
  // ADR-251: the items wrapper adds its group's items too (TagList adds Tags).
  const wrapped = WRAPPER_GROUP[type];
  if (wrapped)
    return wrapperGroupHost(graph, position) ? GROUP_ITEM_TYPES[wrapped] : [];
  const types = new Set<string>();
  for (const family of COLLECTION_FAMILIES) {
    if ((family.list ?? family.owner) === type) {
      types.add(family.item);
      if (family.section) types.add(family.section);
    }
    if (family.section === type) types.add(family.item);
    if (family.recursive && family.item === type) types.add(family.item);
  }
  // ADR-256 후속 6: a submenu (the reference's `SubmenuTrigger > MenuItem + Popover > Menu`).
  if (type === "Menu" || type === "MenuSection") {
    types.add("SubmenuTrigger");
    // S2 체크리스트 §9.3: an unavailable item (S2 `UnavailableMenuItemTrigger > MenuItem +
    //   ContextualHelpPopover`).
    types.add("UnavailableMenuItemTrigger");
  }
  return [...types];
}

/**
 * ADR-253 Phase 4 — owners whose items sit in a list node: the owner's "+" adds the item there
 * (the list's own "+" too). A picker's ListBox is an instance of the ListBox origin, hidden on the
 * Canvas while the picker is closed — inside its Popover.
 */
// (ADR-310 Decision 7: the collection type table's list parts and pickers.)
const PICKER_LIST = COLLECTION_ITEM_PARTS;

/**
 * A list item's row fields: a library item origin whose template shows `{label}` · `{description}` ·
 * `{icon}` (the row template fields data rows fill) gets `label` for the label and hides the
 * description and icon parts, instead of drawing the bare placeholders. Root placeholders become own
 * props, part placeholders path overrides on the new instance (ADR-284 — a filter control's items
 * from field values use it too).
 */
export function catalogItemRowFill(
  library: CatalogGraph["library"],
  definitionId: NodeEntry["definitionId"],
  label: string,
): {
  props: Record<string, unknown>;
  patches: (nodeId: NodeId) => DescendantOverride[];
} {
  const definition = library.definitions.get(
    definitionId as LibraryDefinitionId,
  ) as
    | {
        mode?: string;
        templateRootId?: LibraryTemplateId;
        accepts?: Readonly<Record<string, unknown>>;
      }
    | undefined;
  const rootId = definition?.templateRootId;
  if (definition?.mode !== "composite" || !rootId)
    return { props: {}, patches: () => [] };
  // (An origin that accepts `label` binds its parts' `{label}` to that prop — a CascaderItem's ·
  //  Step's name Text: the label is the item's own prop. A path write would cut the binding — the
  //  item's Label edit no longer reached its Text, ADR-326 판독 h8.)
  const ownLabel = !!definition.accepts && "label" in definition.accepts;
  const fieldOf = (props: Readonly<Record<string, unknown>> | undefined) => {
    for (const key of ["children", "iconName"]) {
      const match =
        typeof props?.[key] === "string"
          ? /^\{(label|description|icon|shortcut)\}$/.exec(props[key] as string)
          : null;
      if (match) return { key, field: match[1] };
    }
    return undefined;
  };
  const props: Record<string, unknown> = {};
  const root = library.templates.get(rootId);
  const rootField = fieldOf(root?.props);
  if (rootField?.field === "label") props[rootField.key] = label;
  if (ownLabel) props.label = label;
  const parts: { path: LibraryTemplateId[]; field: string; key: string }[] = [];
  const visit = (path: LibraryTemplateId[], depth: number) => {
    const node = library.templates.get(path[path.length - 1]!);
    for (const childId of (node?.children ?? []) as LibraryTemplateId[]) {
      const child = library.templates.get(childId);
      const found = fieldOf(child?.props);
      if (found?.field === "label" && ownLabel) continue;
      if (found) parts.push({ path: [...path, childId], ...found });
      else if (depth < 3) visit([...path, childId], depth + 1);
    }
  };
  visit([rootId], 0);
  return {
    props,
    patches: (nodeId) =>
      parts.map(({ path, field, key }) => ({
        kind: "patch",
        address: { instances: [nodeId], templatePath: path },
        ...(field === "label"
          ? { props: { [key]: { kind: "set", value: label } } as PropWrites }
          : { enabled: false }),
      })),
  };
}

export function catalogItemInsertChoices(
  host: CatalogItemInsertHost,
  position: CatalogPosition,
): CatalogItemInsertChoice[] {
  const { graph, readModel, newId } = host;
  const type = typeOf(graph, position.definitionId);
  if (PICKER_LIST[type]) {
    // (A Select's · ComboBox's list is in its Popover — ADR-256 Phase 6c · 6d, the reference's
    // `Popover > ListBox`; a MenuTrigger's Menu the same — 후속 4.)
    const rows = readModel.childRows(position);
    const reachable = [
      ...rows,
      ...rows
        .filter((row) => typeOf(graph, row.definitionId) === "Popover")
        .flatMap((row) => readModel.childRows(row)),
    ];
    return PICKER_LIST[type].flatMap((listType) => {
      const list = reachable.find(
        (row) => typeOf(graph, row.definitionId) === listType,
      );
      return list ? catalogItemInsertChoices(host, list) : [];
    });
  }
  const types = itemTypesOf(graph, type, position);
  if (!types.length) return [];
  const own = readModel.childRows(position);
  // ADR-251: a group's items are its wrapper's children.
  const wrapperRow = GROUP_ITEMS_WRAPPER[type]
    ? own.find(
        (row) => typeOf(graph, row.definitionId) === GROUP_ITEMS_WRAPPER[type],
      )
    : undefined;
  const rows = wrapperRow ? readModel.childRows(wrapperRow) : own;
  /**
   * A sibling's definition for an item type (the shape the host shows), else the item origin the
   * host's template holds (an instance like the items it was placed with), else the palette's.
   */
  const definitionFor = (
    itemType: string,
    fallback?: NodeEntry["definitionId"],
  ) =>
    rows.find(
      (row) =>
        typeOf(graph, row.definitionId) === itemType &&
        // (not S2's selection column — a Column holding the selection Checkbox, 2026-11-18: a new
        //  Column is a data column, the Column origin's)
        !(
          itemType === "Column" &&
          readModel
            .childRows(row)
            .some((child) => typeOf(graph, child.definitionId) === "Checkbox")
        ),
    )?.definitionId ??
    fallback ??
    catalogTemplateItemDefinition(graph, position.target, itemType) ??
    catalogPaletteDefinitionId(graph.library, itemType);
  const entry = (
    definitionId: NodeEntry["definitionId"],
    itemType: string,
    initialProps?: Record<string, unknown>,
    children: NodeId[] = [],
  ): NodeEntry => ({
    kind: "node",
    id: newId("node") as NodeId,
    definitionId,
    children,
    props: definitionId.startsWith("lib:")
      ? catalogCreationProps(
          graph,
          definitionId as LibraryDefinitionId,
          itemType,
          initialProps,
        )
      : Object.fromEntries(
          Object.entries(initialProps ?? {}).map(([key, value]) => [
            key,
            { kind: "set" as const, value: value as never },
          ]),
        ),
    visual: {},
    sizing: {},
    descendantOverrides: [],
  });
  const parent = parentOf(position);
  /**
   * A list item's row fields: a library item origin whose template shows `{label}` ·
   * `{description}` · `{icon}` (the row template fields data rows fill) gets "Item <n>" for the
   * label and hides the description and icon parts, instead of drawing the bare placeholders (the
   * template's own items carry their texts). Root placeholders become own props, part
   * placeholders path overrides on the new instance.
   */
  const placeholderFill = (
    definitionId: NodeEntry["definitionId"],
    itemType: string,
    named?: string,
  ) => {
    const count = rows.filter(
      (row) => typeOf(graph, row.definitionId) === itemType,
    ).length;
    // A Tab, Tag or Step reads like its siblings ("Tab 3" — a Step in the site's language, like the
    // origin's own steps); other items "Item <n>".
    const stepText =
      itemType === "Step"
        ? (STEP_TEXT[catalogSiteLanguage(graph).split("-")[0] ?? "en"] ??
          STEP_TEXT.en)
        : undefined;
    return catalogItemRowFill(
      graph.library,
      definitionId,
      named ??
        stepText?.step(count + 1) ??
        catalogNewItemText(itemType, count + 1),
    );
  };

  /** A MenuItem with its row fields filled (a new key, the label `named` or "Item <n>"). */
  const menuItem = (named?: string): NodeEntry => {
    const definition = definitionFor("MenuItem");
    const fill = placeholderFill(definition, "MenuItem", named);
    const created = entry(definition, "MenuItem", {
      id: crypto.randomUUID(),
      ...fill.props,
    });
    return { ...created, descendantOverrides: fill.patches(created.id) };
  };

  /**
   * A RadioGroup's · CheckboxGroup's next option, like the template's own ("Option 3", a Radio with
   * `option3`): the first number past the group's items that no item's text or value takes.
   */
  const nextOption = (itemType: string): Record<string, unknown> => {
    const authored = (key: string) =>
      rows
        .filter((row) => typeOf(graph, row.definitionId) === itemType)
        .map((row) => readModel.propSource(row.target, key).value);
    const texts = authored("children");
    const values = authored("value");
    let n = texts.length + 1;
    while (texts.includes(`Option ${n}`) || values.includes(`option${n}`)) n++;
    return {
      children: `Option ${n}`,
      ...(GROUP_OPTION_VALUE[itemType] ? { value: `option${n}` } : {}),
    };
  };

  const build = (itemType: string): CatalogCommand => {
    if (itemType === "SubmenuTrigger") {
      // ADR-256 후속 6: RAC reads the trigger's first child (the item) and second (the Popover).
      // (The parts are the types — the palette's Menu · Popover are trigger origins.)
      const item = menuItem("Submenu");
      const inner = menuItem("Item 1");
      const menu = entry(catalogTypeDefinitionId("Menu"), "Menu", undefined, [
        inner.id,
      ]);
      const popover = entry(
        catalogTypeDefinitionId("Popover"),
        "Popover",
        undefined,
        [menu.id],
      );
      const trigger = entry(
        catalogTypeDefinitionId("SubmenuTrigger"),
        "SubmenuTrigger",
        undefined,
        [item.id, popover.id],
      );
      return insertNodes({
        parent,
        entries: [trigger, item, popover, menu, inner],
        rootIds: [trigger.id],
        newId,
      });
    }
    if (itemType === "UnavailableMenuItemTrigger") {
      // S2 체크리스트 §9.3: the item, then its help — S2 `ContextualHelpPopover` (the ContextualHelp
      // origin's padded box: `Popover > frame (268 · 24) > Heading[slot=title] + Content > Text`),
      // placed as S2 places it (offset −2 · cross offset −8 — `Menu.tsx:1081`).
      const item = menuItem("Unavailable");
      const text = entry(
        "lib:definition:text" as NodeEntry["definitionId"],
        "Text",
        {
          children:
            "Contact your administrator for permission to use this item.",
          size: "S",
        },
      );
      const content = entry(
        catalogTypeDefinitionId("Content"),
        "Content",
        undefined,
        [text.id],
      );
      const title: NodeEntry = {
        ...entry(
          "lib:definition:origin-component-heading" as NodeEntry["definitionId"],
          "Heading",
          {
            slot: "title",
            children: "Permission required",
            size: "S",
            level: 2,
          },
        ),
        layout: { marginBottom: set("8px") },
      };
      const body: NodeEntry = {
        ...entry(catalogTypeDefinitionId("frame"), "frame", undefined, [
          title.id,
          content.id,
        ]),
        visual: {
          width: set("268px"),
          paddingTop: set(24),
          paddingRight: set(24),
          paddingBottom: set(24),
          paddingLeft: set(24),
        },
        layout: {
          display: set("flex"),
          flexDirection: set("column"),
        },
      };
      const popover: NodeEntry = {
        ...entry(
          catalogTypeDefinitionId("Popover"),
          "Popover",
          { size: "S", offset: -2, crossOffset: -8 },
          [body.id],
        ),
        visual: {
          width: set("fit-content"),
          paddingTop: set(0),
          paddingRight: set(0),
          paddingBottom: set(0),
          paddingLeft: set(0),
        },
      };
      const trigger = entry(
        catalogTypeDefinitionId("UnavailableMenuItemTrigger"),
        "UnavailableMenuItemTrigger",
        { isUnavailable: true },
        [item.id, popover.id],
      );
      return insertNodes({
        parent,
        entries: [trigger, item, popover, body, title, content, text],
        rootIds: [trigger.id],
        newId,
      });
    }
    if (itemType === "Column") {
      const columnDefinition = definitionFor("Column", COLUMN_ORIGIN);
      return insertTableColumns({
        header: parent,
        buildColumn: () => {
          const column = entry(columnDefinition, "Column");
          return { entries: [column], rootId: column.id };
        },
        buildCell: () => {
          const cell = entry(
            catalogPaletteDefinitionId(graph.library, "Cell"),
            "Cell",
          );
          return { entries: [cell], rootId: cell.id };
        },
        newId,
      });
    }
    if (itemType === "Row") {
      const gantt = authoredGanttTableOf(graph, position.target);
      const row = rows.find(
        (child) => typeOf(graph, child.definitionId) === "Row",
      );
      // (The row's data cells' definition — its last Cell: S2's selection cell comes first.)
      const cellDefinition =
        (row &&
          readModel
            .childRows(row)
            .filter((child) => typeOf(graph, child.definitionId) === "Cell")
            .at(-1)?.definitionId) ??
        catalogPaletteDefinitionId(graph.library, "Cell");
      return insertTableRow({
        body: parent,
        buildRow: (columnCount, keys) => {
          const title = catalogSiteLanguage(graph).startsWith("ko")
            ? ganttNavWords.ko.title
            : ganttNavWords.en.title;
          const cells = Array.from({ length: columnCount }, (_, i) =>
            gantt
              ? entry(catalogTypeDefinitionId("Cell"), "Cell", {
                  children: keys[i] === "task" ? title : "",
                })
              : entry(cellDefinition, "Cell"),
          );
          // (A plain Row like the palette's: a reusable row — a project component — brings its
          // own cells, ADR-256 Phase 5 Round 13.)
          const next = entry(
            gantt
              ? catalogTypeDefinitionId("Row")
              : (rows.find(
                  (child) =>
                    typeOf(graph, child.definitionId) === "Row" &&
                    child.definitionId.startsWith("lib:"),
                )?.definitionId ??
                  catalogPaletteDefinitionId(graph.library, "Row")),
            "Row",
            undefined,
            cells.map((cell) => cell.id),
          );
          const task = gantt
            ? {
                ...next,
                props: {
                  ...next.props,
                  id: { kind: "set" as const, value: next.id },
                },
              }
            : next;
          return { entries: [task, ...cells], rootId: next.id };
        },
        newId,
      });
    }
    // A Card's part: the content goes in after what it holds (a palette node).
    if (CARD_PART_ITEM_TYPES[type]) {
      const content = entry(definitionFor(itemType), itemType);
      return insertNodes({
        parent,
        entries: [content],
        rootIds: [content.id],
        newId,
      });
    }
    const groupHost =
      GROUP_ITEM_TYPES[type] && position.target.kind === "node"
        ? position.target.id
        : WRAPPER_GROUP[type]
          ? wrapperGroupHost(graph, position)
          : undefined;
    if (groupHost) {
      const item = entry(
        definitionFor(itemType),
        itemType,
        GROUP_OPTION_VALUE[itemType] !== undefined
          ? nextOption(itemType)
          : undefined,
      );
      return insertGroupItem({
        hostId: groupHost,
        entries: [item],
        rootId: item.id,
        newId,
      });
    }
    // A collection item: a new key (Tab ↔ TabPanel pairing, selection); a section has none.
    const key = crypto.randomUUID();
    const section = COLLECTION_FAMILIES.some(
      (family) => family.section === itemType,
    );
    const itemDefinition = definitionFor(itemType);
    const fill = section
      ? { props: {}, patches: () => [] }
      : placeholderFill(itemDefinition, itemType);
    const created = entry(
      itemDefinition,
      itemType,
      section ? undefined : { id: key, ...fill.props },
    );
    const item: NodeEntry = {
      ...created,
      descendantOverrides: fill.patches(created.id),
    };
    // (A Tab's TabPanel; a Step's StepPanel — the command places it only in a Stepper, ADR-321.)
    const panelType =
      itemType === "Tab"
        ? "TabPanel"
        : itemType === "Step"
          ? "StepPanel"
          : undefined;
    // S2 `MenuSection` (2026-11-18) · `PickerSection` (a ListBox's, 2026-11-22) draws a Divider after
    // itself: a new section comes with its Separator, in the same list (hidden while it ends the
    // list — `catalogCollectionSeparatorHidden`).
    const divider =
      SECTION_DIVIDER_HOSTS[type] === itemType
        ? entry(catalogTypeDefinitionId("Separator"), "Separator")
        : undefined;
    return insertCollectionItem({
      host: parent,
      entries: [item],
      rootId: item.id,
      key,
      ...(divider ? { after: [divider] } : {}),
      ...(panelType
        ? {
            panel: entry(
              catalogPaletteDefinitionId(graph.library, panelType),
              panelType,
              { itemId: key },
            ),
          }
        : {}),
      newId,
    });
  };

  // A choice the commands refuse here (a TreeItem outside a Tree, unaligned table rows …) is not
  // offered.
  return types.flatMap((itemType) => {
    try {
      build(itemType)(graph);
      return [{ type: itemType, build: () => build(itemType) }];
    } catch {
      return [];
    }
  });
}
