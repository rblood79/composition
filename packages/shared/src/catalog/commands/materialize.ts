import { originRootDefaults } from "../document/originRootDefaults";
import type {
  CatalogTextLink,
  CatalogTextLinks,
  LibraryTemplateId,
} from "../document/types";
import { templateLayoutWrites } from "../document/originSpacing";
import { catalogBaseLibrary, catalogPartSource } from "../document/originFork";
import { catalogOriginKeepsChild } from "../document/originKeptChildren";
import { componentTypeSet } from "../../domain/componentTraits";
import { mapCatalogActionsDeep } from "../document/interactionActions";
import {
  CATALOG_ROW_ITEM_TYPES,
  CATALOG_SECTION_TYPES,
  GROUP_REPEAT_ITEMS,
} from "../document/collectionItems";
import { isRowContentKey } from "../document/rowSampleContent";
import { ownedChildren } from "../document/graph";
import { TABLE_PRESENT_WITH, presentWithGiven } from "../resolution/positions";
import {
  mapShowWhenAddress,
  mapShowWhenAddresses,
  mapShowWhenLocal,
  mapShowWhenNodeIds,
} from "../document/stateOwnerRefs";
import { DISPLAY_STATE_PROPS } from "../resolution/resolver";
import {
  innerOwnerPlace,
  layeredOverride,
  overridesAt,
} from "../resolution/templateOwners";
import { descendantPatchOf } from "../document/types";
import {
  catalogCopiedEntry,
  catalogDefinitionTextLinks,
  catalogLinkedCopyEntry,
  catalogStoredTextLinks,
  catalogTextLinks,
  catalogUnwrittenTexts,
  catalogCopyProps,
  catalogSiteLanguage,
  catalogTemplateProps,
} from "../document/templateLocalizedProps";
import {
  componentPropertiesOf,
  componentPropertyWrites,
} from "../document/componentProperties";
import type {
  CatalogReader,
  DefinitionEntry,
  DefinitionId,
  DescendantOverride,
  DescendantPatchFields,
  EntryId,
  EntryKind,
  InstanceAddress,
  InteractionEntry,
  CatalogCapabilityTarget,
  LayoutWrites,
  LibraryDefinitionId,
  LibraryTemplateNode,
  NodeEntry,
  NodeId,
  PropWrites,
  Scalar,
  TemplateId,
  VisualWrites,
  WriteValue,
} from "../document/types";
import {
  childList,
  definitionTypeName,
  listParent,
  fail,
  overrideAt,
  sameAddress,
  setChildList,
  type CommandDraft,
  type NodeParent,
} from "./context";

/** The caller's ID allocator: commands never invent IDs. */
export type NewId = <K extends EntryKind>(kind: K) => EntryId<K>;

const TEMPLATE_BINDING = /\{[a-zA-Z][a-zA-Z0-9_-]*\}/;
/** A library template's values follow the instance's props (`{label}`). */
const valuesBound = (props: Readonly<Record<string, unknown>>) =>
  Object.values(props).some(
    (value) => typeof value === "string" && TEMPLATE_BINDING.test(value),
  );
/** A template node's writes do (a set `{label}`). */
const writesBound = (props: PropWrites) =>
  Object.values(props).some(
    (write) =>
      write?.kind === "set" &&
      typeof write.value === "string" &&
      TEMPLATE_BINDING.test(write.value),
  );
const TEMPLATE_BINDINGS = /\{([a-zA-Z][a-zA-Z0-9_-]*)\}/g;
const WHOLE_TEMPLATE_BINDING = /^\{([a-zA-Z][a-zA-Z0-9_-]*)\}$/;
/** A composite's values for its template's `{key}` placeholders (detach freezes them). */
export type TemplateBindings = Readonly<Record<string, Scalar>>;
/** The resolver's `{key}` binding (whole value keeps its type; unbound keys stay placeholders). */
function bindProps(props: PropWrites, bindings: TemplateBindings): PropWrites {
  const out: Record<string, PropWrites[string]> = {};
  for (const [key, write] of Object.entries(props)) {
    if (
      write.kind !== "set" ||
      typeof write.value !== "string" ||
      !write.value.includes("{")
    ) {
      out[key] = write;
      continue;
    }
    const value = write.value;
    const whole = WHOLE_TEMPLATE_BINDING.exec(value);
    out[key] = {
      kind: "set",
      value: whole
        ? Object.hasOwn(bindings, whole[1])
          ? bindings[whole[1]]
          : value
        : value.replace(TEMPLATE_BINDINGS, (placeholder, name: string) =>
            Object.hasOwn(bindings, name)
              ? String(bindings[name])
              : placeholder,
          ),
    };
  }
  return out;
}
/** The prop types a node's definition accepts (library or project definition). */
function acceptsOf(
  draft: CommandDraft,
  definitionId: string,
): Readonly<Record<string, string>> {
  const definition = definitionId.startsWith("lib:")
    ? draft.reader.library.definitions.get(
        definitionId as `lib:definition:${string}`,
      )
    : draft.reader.getEntry(definitionId);
  return definition && "accepts" in definition
    ? (definition.accepts as Readonly<Record<string, string>>)
    : {};
}
/**
 * A detached copy's `{key}` no instance value filled, on a prop that takes no text (an ActionButton's
 * count Badge `value: "{badge}"` — a number): left out, as the part shows none (2026-12-08 — the
 * placeholder failed the copy's type check, so no Toolbar ActionButton could be detached). A text
 * prop keeps its placeholder (`{icon}` hides its glyph by it).
 */
function withoutUnboundTyped(
  props: PropWrites,
  accepts: Readonly<Record<string, string>>,
): PropWrites {
  let out: Record<string, PropWrites[string]> | undefined;
  for (const [key, write] of Object.entries(props))
    if (
      write.kind === "set" &&
      typeof write.value === "string" &&
      WHOLE_TEMPLATE_BINDING.test(write.value) &&
      Object.hasOwn(accepts, key) &&
      accepts[key] !== "string" &&
      accepts[key] !== "slot"
    )
      delete (out ??= { ...props })[key];
  return out ?? props;
}
const sets = <T>(
  values: Readonly<Record<string, T>> | undefined,
): Record<string, { kind: "set"; value: T }> =>
  Object.fromEntries(
    Object.entries(values ?? {}).map(([key, value]) => [
      key,
      { kind: "set" as const, value },
    ]),
  );
/** A library template node's breakpoint layers as a node's `responsive` writes. */
export function libraryResponsiveWrites(
  responsive: NonNullable<LibraryTemplateNode["responsive"]>,
): NonNullable<NodeEntry["responsive"]> {
  return Object.fromEntries(
    Object.entries(responsive).map(([breakpoint, layer]) => [
      breakpoint,
      {
        ...(layer?.layout
          ? { layout: sets(layer.layout) as LayoutWrites }
          : {}),
        ...(layer?.visual
          ? { visual: sets(layer.visual) as VisualWrites }
          : {}),
      },
    ]),
  );
}
const startsWith = (
  list: readonly string[],
  prefix: readonly string[],
): boolean =>
  list.length >= prefix.length &&
  prefix.every((id, index) => list[index] === id);

type TemplateView = Pick<
  LibraryTemplateNode,
  | "definitionId"
  | "children"
  | "slot"
  | "enabled"
  | "stateRules"
  | "presentWhen"
  | "presentWith"
  | "showWhen"
> & {
  props: PropWrites;
  visual: VisualWrites;
  layout?: LayoutWrites;
  sizing?: NodeEntry["sizing"];
  /** A project template node's own fields that an owned copy keeps. */
  extra?: Partial<NodeEntry>;
  /** Library patches this template node applies to its own composite template. */
  descendantPatches?: LibraryTemplateNode["descendantPatches"];
  /** Children this template node places at slot positions of its composite template. */
  slotFills?: LibraryTemplateNode["slotFills"];
  /** A project template node's own descendant overrides (they start at the template node). */
  overrides?: readonly DescendantOverride[];
  hasBinding: boolean;
  displayState?: LibraryTemplateNode["displayState"];
  /**
   * The library texts `props` shows in the site's language that a copy leaves unwritten (사용자
   * 결정 2026-12-07 — `catalogUnwrittenTexts`): the copy names them (`textsOf`) instead.
   */
  texts?: CatalogTextLinks;
};

export function readTemplate(
  draft: CommandDraft,
  id: TemplateId,
): TemplateView {
  if (id.startsWith("lib:")) {
    const node = draft.reader.library.templates.get(
      id as `lib:template:${string}`,
    );
    if (!node) return fail("DANGLING_TEMPLATE", id);
    const texts = catalogUnwrittenTexts(draft.reader.library, {
      id,
      textsOf: node.id,
      props: {},
    });
    return {
      ...(texts ? { texts } : {}),
      definitionId: node.definitionId,
      children: node.children,
      slot: node.slot,
      enabled: node.enabled,
      presentWhen: node.presentWhen,
      // (ADR-326 R10 — a copy keeps the prop its position stands by: the drill trail of a Cascader
      //  stays absent while the mode is not `drill`, after a structure edit copied it.)
      presentWith: node.presentWith,
      showWhen: node.showWhen,
      stateRules: node.stateRules,
      // (A copy writes what the instance shows: its literal texts in the site's language.)
      props: sets(
        catalogTemplateProps(node, catalogSiteLanguage(draft.reader)),
      ) as PropWrites,
      visual: sets(node.visual) as VisualWrites,
      ...(node.layout
        ? { layout: sets(templateLayoutWrites(node)) as LayoutWrites }
        : {}),
      // (Its breakpoint layers — an owned copy's `responsive`.)
      ...(node.responsive || node.rowDisplay
        ? {
            extra: {
              ...(node.responsive
                ? { responsive: libraryResponsiveWrites(node.responsive) }
                : {}),
              ...(node.rowDisplay
                ? { rowDisplay: { ...node.rowDisplay } }
                : {}),
            },
          }
        : {}),
      descendantPatches: node.descendantPatches,
      slotFills: node.slotFills,
      hasBinding: valuesBound(node.props),
      displayState: node.displayState,
    };
  }
  const node = draft.node(id);
  const {
    kind: _kind,
    id: _id,
    children,
    descendantOverrides,
    definitionId,
    props,
    visual,
    sizing,
    layout,
    slot,
    enabled,
    stateRules,
    presentWhen,
    showWhen,
    displayState,
    ...extra
  } = structuredClone(node);
  const texts = catalogUnwrittenTexts(draft.reader.library, {
    id,
    props,
    textsOf: (extra as Partial<NodeEntry>).textsOf,
  });
  return {
    ...(texts ? { texts } : {}),
    definitionId,
    children: children as readonly TemplateId[] as never,
    slot,
    enabled,
    presentWhen,
    showWhen,
    stateRules,
    // (An unlocked origin's copy node: its library texts in the site's language — what the
    //  instance shows, as the library branch writes them.)
    props: catalogCopyProps(
      draft.reader.library,
      { id, props },
      catalogSiteLanguage(draft.reader),
    ),
    visual,
    sizing,
    ...(layout ? { layout } : {}),
    extra,
    overrides: descendantOverrides,
    ...(displayState ? { displayState } : {}),
    hasBinding: writesBound(props),
  };
}

type Patch = Extract<DescendantOverride, { kind: "patch" }>;
function applyPatch(entry: NodeEntry, patch: DescendantPatchFields): NodeEntry {
  const next = { ...entry } as Record<string, unknown> & NodeEntry;
  const merge = (key: "props" | "visual" | "sizing" | "layout") => {
    const writes = patch[key];
    if (!writes) return;
    const merged: Record<string, unknown> = { ...next[key] };
    for (const [field, write] of Object.entries(writes))
      if (write.kind === "remove") delete merged[field];
      else merged[field] = write;
    next[key] = merged as never;
  };
  merge("props");
  merge("visual");
  merge("sizing");
  merge("layout");
  for (const key of [
    "fills",
    "fillSizing",
    "responsive",
    "visibility",
  ] as const)
    if (patch[key] !== undefined)
      next[key] = structuredClone(patch[key]) as never;
  if (patch.enabled !== undefined) next.enabled = patch.enabled;
  if (patch.stateRules)
    next.stateRules = {
      ...next.stateRules,
      ...structuredClone(patch.stateRules),
    };
  return next;
}

/**
 * Whether a node is a collection's item (a group's item under its group) or stands in one: its
 * content may be a data row's.
 */
function inCollectionItem(
  reader: CatalogReader,
  id: NodeId,
  /** Only whether the node itself is the item. */
  itself = false,
): boolean {
  const groups = new Set<string>();
  for (let at: string | undefined = id; at; at = reader.ownerOf(at)) {
    const entry = reader.getEntry(at);
    if (entry?.kind !== "node") return false;
    const type = definitionTypeName(reader, entry.definitionId);
    if (
      ((!itself || at === id) &&
        (CATALOG_ROW_ITEM_TYPES.has(type) ||
          CATALOG_SECTION_TYPES.has(type))) ||
      groups.has(type)
    )
      return true;
    if ((!itself || at === id) && GROUP_REPEAT_ITEMS[type])
      groups.add(GROUP_REPEAT_ITEMS[type]);
  }
  return false;
}

const isRowItem = (reader: CatalogReader, id: NodeId): boolean =>
  inCollectionItem(reader, id, true);

/**
 * The content a library position holds — its `{label}`, a glyph's own `check` — as the links an owned
 * copy in a collection's item keeps (`textsOf`) beside what it writes: a data row drops what the item
 * showed before the rows and shows this instead (`catalogRowProps`). An unlocked origin's copy node
 * links only what it left as the library has it.
 */
function rowContentLinks(
  draft: CommandDraft,
  templateId: TemplateId,
  template: TemplateView,
): CatalogTextLinks | undefined {
  const { library } = draft.reader;
  const source = catalogPartSource(library, templateId) as LibraryTemplateId;
  const origin = catalogBaseLibrary(library).templates.get(source);
  if (!origin) return undefined;
  const shown = catalogTemplateProps(
    origin,
    catalogSiteLanguage(draft.reader),
  ) as Readonly<Record<string, unknown>>;
  let out: Record<string, CatalogTextLink> | undefined;
  for (const [key, write] of Object.entries(template.props))
    if (
      isRowContentKey(key) &&
      write.kind === "set" &&
      typeof write.value === "string" &&
      write.value !== "" &&
      write.value === shown[key]
    )
      (out ??= {})[key] = { template: source, key };
  return out;
}

/** An item's own `{field}` content (its label set to `{unit}`), which its copies read too. */
const rowFieldText = (
  inItem: boolean,
  key: string,
  write: WriteValue<unknown> | undefined,
): string | undefined =>
  inItem &&
  isRowContentKey(key) &&
  write?.kind === "set" &&
  typeof write.value === "string" &&
  write.value.includes("{")
    ? write.value
    : undefined;

export interface Materializer {
  /** Owned copy of the template position at `path` (at the owner's instance level). */
  node(path: readonly TemplateId[], fixedId?: NodeId): NodeId;
  /**
   * The owner's overrides that stay: not absorbed and not under the `prefix` position (no
   * `prefix`: only the absorbed ones go).
   */
  remainingOverrides(prefix?: readonly TemplateId[]): DescendantOverride[];
  /**
   * The owner's interactions addressing a copied position now belong to the copy, and capability
   * targets there name it; `unplaced: "unset"` (the instance is gone) unsets a target not copied.
   */
  reanchorInteractions(unplaced?: "keep" | "unset"): void;
}

/**
 * Copies an instance's template positions into owned nodes that show what the instance showed:
 * the template values, the enclosing library patches, and the owner's patch / replace / fillSlot
 * / nested-instance overrides at those positions. A `{key}` template binding needs `bindings`
 * (detach freezes the composite's values); without them it fails explicitly. An owned node has no
 * display state: a position's (a state origin's root — the palette Checkbox shows `selected`)
 * becomes the accepted props it stands for (`isSelected: true`, the resolver's
 * `DISPLAY_STATE_PROPS`), so the copy shows what the instance showed (ADR-256 후속 7).
 */
export function createMaterializer(
  draft: CommandDraft,
  ownerId: NodeId,
  instances: InstanceAddress["instances"],
  newId: NewId,
  bindings?: TemplateBindings,
  /**
   * The bindings that are untouched library texts (사용자 결정 2026-12-07): a prop that takes one
   * whole (`{label}`) stays unwritten and names that text — it keeps following the site's language.
   */
  bindingTexts?: CatalogTextLinks,
): Materializer {
  const owner = draft.node(ownerId);
  const inItem = inCollectionItem(draft.reader, ownerId);
  const consumed = new Set<DescendantOverride>();
  /** Template path (at the owner's instance level) → the owned node now standing there. */
  const placed = new Map<string, NodeId>();
  /** Template node → the owned node now standing there (a project template node's own id). */
  const placedByTemplate = new Map<string, NodeId>();
  const key = (path: readonly string[]) => path.join("\0");
  // Library patches of the nested template step the position sits in (the resolver's `patches`).
  const enclosing =
    instances.length > 1
      ? readTemplate(draft, instances[instances.length - 1] as TemplateId)
          .descendantPatches
      : undefined;
  const overrideAt = (address: InstanceAddress) =>
    owner.descendantOverrides.find((item) =>
      sameAddress(item.address, address),
    );
  // ADR-261 Decision 4: the copies keep what the instance's component properties show there — the
  // values of the composite position whose template this is (the owner's, or a nested instance's
  // own values under the owner's patch at it).
  /** A `{description}` the item leaves to its origin's empty default: nothing written — the row's place. */
  const leftEmpty = (key: string, write: PropWrites[string]): boolean => {
    const whole =
      inItem &&
      instances.length === 1 &&
      isRowContentKey(key) &&
      write.kind === "set" &&
      typeof write.value === "string" &&
      WHOLE_TEMPLATE_BINDING.exec(write.value)?.[1];
    return !!whole && bindings?.[whole] === "" && !owner.props[whole];
  };
  const propertyWrites = (() => {
    const step = instances[instances.length - 1];
    const scope =
      instances.length === 1
        ? owner
        : (draft.read(step) as NodeEntry | undefined);
    if (scope?.kind !== "node" || !scope.definitionId.startsWith("project:"))
      return undefined;
    const properties = componentPropertiesOf(draft.read(scope.definitionId));
    if (!properties) return undefined;
    const values: PropWrites = { ...scope.props };
    if (instances.length > 1)
      Object.assign(
        values,
        descendantPatchOf(
          owner.descendantOverrides.find(
            (item) =>
              item.address.templatePath[
                item.address.templatePath.length - 1
              ] === step &&
              sameAddress(
                { instances: item.address.instances, templatePath: [] },
                {
                  instances: instances.slice(0, -1) as never,
                  templatePath: [],
                },
              ),
          ),
        )?.props,
      );
    return componentPropertyWrites(properties, (key) => {
      const write = values[key];
      return write?.kind === "set" ? write.value : undefined;
    });
  })();

  /** Rewrite the instance addresses in the conditions of the subtrees of `childIds`. */
  const remapAddresses = (
    childIds: readonly NodeId[],
    map: (address: InstanceAddress) => InstanceAddress,
  ): void => {
    const stack = [...childIds];
    while (stack.length) {
      const entry = draft.read(stack.pop()!);
      if (entry?.kind !== "node") continue;
      if (entry.showWhen) {
        const showWhen = mapShowWhenAddresses(entry.showWhen, map);
        if (JSON.stringify(showWhen) !== JSON.stringify(entry.showWhen))
          draft.write({ ...entry, showWhen });
      }
      stack.push(...ownedChildren(entry));
    }
  };
  /**
   * ADR-256 §1-1: the owner's slot children stay its nodes, but an address of a position of this
   * instance in their conditions becomes that position's new node (placed above them).
   */
  const remapSlotChildren = (childIds: readonly NodeId[]): NodeId[] => {
    const stack = [...childIds];
    while (stack.length) {
      const entry = draft.read(stack.pop()!);
      if (entry?.kind !== "node") continue;
      if (entry.showWhen) {
        const showWhen = mapShowWhenAddress(entry.showWhen, (address) =>
          sameAddress(
            { instances: address.instances as never, templatePath: [] },
            { instances, templatePath: [] },
          )
            ? placed.get(key(address.templatePath))
            : undefined,
        );
        if (JSON.stringify(showWhen) !== JSON.stringify(entry.showWhen))
          draft.write({ ...entry, showWhen });
      }
      stack.push(...ownedChildren(entry));
    }
    return [...childIds];
  };
  const materialize = (
    path: readonly TemplateId[],
    fixedId?: NodeId,
  ): NodeId => {
    const address = { instances, templatePath: path };
    const change = overrideAt(address);
    if (change) consumed.add(change);
    if (change?.kind === "replace") {
      if (fixedId) fail("POSITION_REPLACED", path[path.length - 1]);
      placed.set(key(path), change.replacementId);
      placedByTemplate.set(path[path.length - 1], change.replacementId);
      // ADR-261 Phase 5 (Codex M1): the resolver shows a replacement by its own show / hide, else a
      // visibility property's value, else the position's origin value — once copied the property
      // no longer reaches it, so that value is kept on the node.
      const replacement = draft.node(change.replacementId);
      if (replacement.enabled === undefined) {
        const templateId = path[path.length - 1];
        const shown =
          propertyWrites?.get(templateId)?.enabled ??
          (templateId.startsWith("lib:")
            ? undefined
            : readTemplate(draft, templateId).enabled);
        if (shown !== undefined)
          draft.write({ ...replacement, enabled: shown });
      }
      return change.replacementId;
    }
    const templateId = path[path.length - 1];
    const template = readTemplate(draft, templateId);
    if (template.hasBinding && !bindings)
      fail("POSITION_HAS_TEMPLATE_BINDING", templateId);
    const id = fixedId ?? newId("node");
    // (The library texts the copy shows unwritten: its position's own, and those a `{key}` binding
    //  brings whole.)
    const texts = copiedTexts(template, bindings, bindingTexts);
    const kept = template.extra?.textsOf;
    const links = {
      ...(inItem && kept
        ? catalogTextLinks(draft.reader.library, {
            id: templateId,
            textsOf: kept,
          })
        : {}),
      ...(inItem ? rowContentLinks(draft, templateId, template) : {}),
      ...texts,
    };
    placed.set(key(path), id);
    placedByTemplate.set(templateId, id);
    const source = catalogPartSource(
      draft.reader.library,
      templateId,
    ) as LibraryTemplateId;
    let entry: NodeEntry = {
      ...(draft.reader.library.templates.get(source)?.fixedPart
        ? { fixedPartOf: source }
        : {}),
      ...(template.extra as object),
      kind: "node",
      id,
      definitionId: template.definitionId,
      children: [],
      props: withoutKeys(
        withDisplayState(
          draft,
          template,
          bindings
            ? withoutUnboundTyped(
                bindProps(template.props, bindings),
                acceptsOf(draft, template.definitionId),
              )
            : template.props,
        ),
        [
          ...Object.keys(texts ?? {}),
          ...Object.entries(template.props).flatMap(([key, write]) =>
            leftEmpty(key, write) ? [key] : [],
          ),
        ],
      ),
      visual: template.visual,
      sizing: template.sizing ?? {},
      // (A project template node's own overrides follow below, after the owner's moved ones.)
      descendantOverrides: [],
      ...(template.layout ? { layout: template.layout } : {}),
      ...(template.slot ? { slot: template.slot } : {}),
      ...(template.enabled !== undefined ? { enabled: template.enabled } : {}),
      ...(template.stateRules ? { stateRules: template.stateRules } : {}),
      ...(template.presentWhen ? { presentWhen: template.presentWhen } : {}),
      ...(template.presentWith ? { presentWith: template.presentWith } : {}),
      // (사용자 결정 2026-12-07 — its untouched library texts follow the site's language: unwritten,
      //  the copy names their library node.)
      ...(Object.keys(links).length
        ? { textsOf: catalogStoredTextLinks(draft.reader.library, links) }
        : {}),
      // ADR-256 §1-1: a reference to a position of this origin becomes that position's new node.
      ...(template.showWhen
        ? {
            showWhen: mapShowWhenNodeIds(
              mapShowWhenLocal(
                template.showWhen,
                (templatePath) => placed.get(key(templatePath)),
                // (Through a nested instance placed here: its owned instance's address.)
                (templateId) => placedByTemplate.get(templateId),
              ),
              // (A project origin's template node is a node id: its position's new node.)
              (nodeId) => placedByTemplate.get(nodeId) ?? nodeId,
            ),
          }
        : {}),
    };
    const libraryPatch = enclosing?.find((item) =>
      sameAddress(
        { instances: [], templatePath: item.templatePath },
        { instances: [], templatePath: path },
      ),
    );
    if (libraryPatch)
      entry = applyPatch(entry, {
        ...(libraryPatch.props
          ? { props: sets(libraryPatch.props) as PropWrites }
          : {}),
        ...(libraryPatch.visual
          ? { visual: sets(libraryPatch.visual) as VisualWrites }
          : {}),
        ...(libraryPatch.layout
          ? { layout: sets(libraryPatch.layout) as LayoutWrites }
          : {}),
        ...(libraryPatch.enabled !== undefined
          ? { enabled: libraryPatch.enabled }
          : {}),
      });
    const propertyWrite = propertyWrites?.get(templateId);
    if (propertyWrite)
      entry = applyPatch(entry, {
        ...(propertyWrite.props
          ? { props: sets(propertyWrite.props) as PropWrites }
          : {}),
        ...(propertyWrite.enabled !== undefined
          ? { enabled: propertyWrite.enabled }
          : {}),
      });
    // This template node's own library patches reach into its composite template: they become
    // the owned instance's path patches.
    const ownPatches: DescendantOverride[] = (
      template.descendantPatches ?? []
    ).map((item) => ({
      kind: "patch",
      address: { instances: [id], templatePath: item.templatePath },
      ...(item.props ? { props: sets(item.props) as PropWrites } : {}),
      ...(item.visual ? { visual: sets(item.visual) as VisualWrites } : {}),
      ...(item.layout ? { layout: sets(item.layout) as LayoutWrites } : {}),
      ...(item.enabled !== undefined ? { enabled: item.enabled } : {}),
    }));
    // The owner's overrides inside this node's composite template move with it.
    const nestedPrefix = [...instances, templateId];
    const moved: DescendantOverride[] = [];
    for (const item of owner.descendantOverrides)
      if (
        item.address.instances.length > instances.length &&
        startsWith(item.address.instances, nestedPrefix)
      ) {
        consumed.add(item);
        // ADR-256 §1-1: a slot child's address of a position in this nested instance follows the
        // instance's new node too.
        if (item.kind === "fillSlot")
          remapAddresses(item.childIds, (address) =>
            address.instances.length > instances.length &&
            startsWith(address.instances, nestedPrefix)
              ? {
                  instances: [
                    id,
                    ...address.instances.slice(nestedPrefix.length),
                  ] as InstanceAddress["instances"],
                  templatePath: address.templatePath,
                }
              : address,
          );
        moved.push({
          ...item,
          address: {
            instances: [
              id,
              ...item.address.instances.slice(nestedPrefix.length),
            ],
            templatePath: item.address.templatePath,
          },
        });
      }
    // This template node's slot fills (`slotFills`): its children at a slot position of its
    // composite template become the owned instance's `fillSlot` there — unless the owner filled
    // that position itself (that override moves with the node, above).
    const filled = new Set<TemplateId>();
    const ownFills: DescendantOverride[] = [];
    for (const fill of template.slotFills ?? []) {
      for (const childId of fill.childIds) filled.add(childId);
      if (
        overrideAt({ instances: nestedPrefix, templatePath: fill.templatePath })
          ?.kind === "fillSlot"
      )
        continue;
      ownFills.push({
        kind: "fillSlot",
        address: { instances: [id], templatePath: fill.templatePath },
        childIds: fill.childIds.map((childId) =>
          materialize([...path, childId]),
        ),
      });
    }
    // A project template node's own overrides (ADR-260 Decision 11): re-addressed from the copy.
    // Its slot contents and replacements are positions of this instance — owned copies of them
    // stand there, unless the owner's own child list at that address replaces them (moved above).
    const overrides: DescendantOverride[] = [];
    for (const item of template.overrides ?? []) {
      const address = {
        ...item.address,
        instances: [id, ...item.address.instances.slice(1)],
      } as InstanceAddress;
      const outer = moved.find((other) => sameAddress(other.address, address));
      if (item.kind === "patch" || (outer && outer.kind !== "patch")) {
        const fields = descendantPatchOf(item);
        if (fields) {
          const { childIds: _childIds, ...rest } = fields as Patch & {
            childIds?: unknown;
          };
          overrides.push({ ...rest, kind: "patch", address });
        }
        continue;
      }
      overrides.push(
        item.kind === "fillSlot"
          ? {
              ...item,
              address,
              childIds: item.childIds.map((childId) =>
                materialize([...path, childId as TemplateId]),
              ),
            }
          : {
              ...item,
              address,
              replacementId: materialize([
                ...path,
                item.replacementId as TemplateId,
              ]),
            },
      );
    }
    for (const item of [...ownPatches, ...ownFills, ...moved]) {
      const index = overrides.findIndex((existing) =>
        sameAddress(existing.address, item.address),
      );
      const existing = overrides[index];
      if (index < 0) overrides.push(item);
      else if (existing.kind === "replace" || item.kind === "replace")
        overrides[index] = item;
      else {
        // (A child list and field writes at one address combine — a `fillSlot` carries both.)
        const fields = mergePatches(
          { ...existing, kind: "patch" } as Patch,
          { ...item, kind: "patch" } as Patch,
        );
        const list =
          item.kind === "fillSlot"
            ? item
            : existing.kind === "fillSlot"
              ? existing
              : undefined;
        const { childIds: _childIds, ...patchFields } = fields as Patch & {
          childIds?: unknown;
        };
        overrides[index] = list
          ? { ...patchFields, kind: "fillSlot", childIds: list.childIds }
          : patchFields;
      }
    }
    entry = { ...entry, descendantOverrides: overrides };
    const changePatch = descendantPatchOf(change);
    if (changePatch) entry = applyPatch(entry, changePatch);
    entry = {
      ...entry,
      children:
        change?.kind === "fillSlot"
          ? remapSlotChildren(change.childIds)
          : template.children
              .filter((childId) => !filled.has(childId))
              .map((childId) => materialize([...path, childId])),
    };
    if (fixedId) draft.write(entry);
    else draft.create(entry);
    return id;
  };

  return {
    node: materialize,
    remainingOverrides: (prefix) =>
      owner.descendantOverrides.filter(
        (item) =>
          !consumed.has(item) &&
          !(
            prefix &&
            sameAddress(
              { instances: item.address.instances, templatePath: [] },
              { instances, templatePath: [] },
            ) &&
            item.address.templatePath.length > prefix.length &&
            startsWith(item.address.templatePath, prefix) &&
            !catalogOriginKeepsChild(
              draft.reader.library,
              prefix.at(-1) ?? "",
              item.address.templatePath[prefix.length]!,
            )
          ),
      ),
    reanchorInteractions: (unplaced = "keep") =>
      reanchorInteractions(draft, ownerId, instances, placed, unplaced),
  };
}

/**
 * The template children an instance's position shows until its first structural edit — the list
 * `ensureChildList` copies, undrawn parts too. (A slot position the enclosing library template node
 * fills — `slotFills` — shows that node's children: they sit in the enclosing node's own template.)
 */
export function templateChildList(
  draft: CommandDraft,
  { ownerId, address }: Extract<NodeParent, { kind: "descendant" }>,
) {
  const at = address.templatePath[address.templatePath.length - 1]!;
  const fill =
    librarySlotFillAt(draft, address) ??
    templateNodeFillAt(draft, ownerId, address);
  const childIds: readonly TemplateId[] =
    fill?.childIds ?? readTemplate(draft, at).children;
  const { library } = draft.reader;
  return {
    fill,
    // (What the origin keeps is not copied — it stays after the owned ones.)
    childIds: fill
      ? childIds
      : childIds.filter((id) => !catalogOriginKeepsChild(library, at, id)),
  };
}

/**
 * ADR-248 Phase 4b: the first structural edit at an instance's template position makes the
 * template children there owned nodes (the position becomes a `fillSlot`).
 */
export function ensureChildList(
  draft: CommandDraft,
  at: NodeParent,
  newId: NewId,
): readonly NodeId[] {
  const current = childList(draft, at);
  if (current) return current;
  const parent = listParent(draft, at);
  if (parent.kind !== "descendant") return fail("PARENT_REQUIRED", "parent");
  const path = parent.address.templatePath;
  const { fill, childIds } = templateChildList(draft, parent);
  const materializer = createMaterializer(
    draft,
    parent.ownerId,
    fill ? fill.instances : parent.address.instances,
    newId,
    // (A composite position's root children take the position's values for their `{key}`
    // placeholders — its item label — as a detach does. A position of the instance's own template
    // takes the instance's current values: the copy keeps them and no longer follows the instance's
    // props — user decision 2026-10-12 「A」, the NumberField Group's Input `{placeholder}`.)
    ...((fill
      ? []
      : parent !== at && at.kind === "descendant"
        ? [
            positionBindings(draft, at.ownerId, at.address),
            positionBindingTexts(draft, at.ownerId, at.address),
          ]
        : parent.address.instances.length === 1 &&
            parent.address.instances[0] === parent.ownerId
          ? [
              instanceBindings(draft, parent.ownerId),
              instanceBindingTexts(draft, parent.ownerId),
            ]
          : []) as [TemplateBindings?, CatalogTextLinks?]),
  );
  const childPath = fill?.path ?? path;
  const ids = childIds.map((id) => materializer.node([...childPath, id]));
  draft.write({
    ...draft.node(parent.ownerId),
    descendantOverrides: materializer.remainingOverrides(
      fill ? undefined : path,
    ),
  });
  setChildList(draft, parent, ids);
  materializer.reanchorInteractions();
  return ids;
}

/**
 * The item lists the "+" of a collection writes (`collections.ts`): a template node holding
 * collection items (a MenuTrigger's Menu — no declared slot).
 */
const COLLECTION_ITEM_TYPES = componentTypeSet("staticCollectionItem");

/**
 * The child lists of a library origin's own template a placed instance holds as its own nodes:
 * the outermost declared slots that hold something (a ToggleButtonGroup's root "Buttons", a Card's
 * Preview · Content · Footer, a Tabs' tab list and panels), a node holding collection items (a
 * MenuTrigger's Menu), and a nested composite's slot the template fills with items or into its
 * declared slot (`slotFills` — a Select's · ComboBox's ListBox, a SideNavPanel's SideNav: the
 * address steps into that composite, as its "+" does). A slot
 * inside a slot goes with its outer one; a nested composite's other slots are its own.
 */
function librarySlotAddresses(
  reader: CommandDraft["reader"],
  definitionId: string,
): { steps: TemplateId[]; templatePath: TemplateId[] }[] {
  if (!definitionId.startsWith("lib:")) return [];
  const library = reader.library;
  const definition = library.definitions.get(
    definitionId as `lib:definition:${string}`,
  );
  if (definition?.mode !== "composite" || !definition.templateRootId) return [];
  // A position of the origin's template: a library template node, or — the Library unlocked — a
  // node of the origin's copy (ADR-282: the copy's root is the definition's `templateRootId`, its
  // slot fills are the copy nodes' own `fillSlot`s), read alike.
  // (Memoized — the walk reads a position again as list, binding and child.)
  const places = new Map<string, SlotPlace | undefined>();
  const placeOf = (id: string): SlotPlace | undefined => {
    if (!places.has(id)) places.set(id, readPlace(id));
    return places.get(id);
  };
  const readPlace = (id: string): SlotPlace | undefined => {
    if (id.startsWith("lib:")) {
      const template = library.templates.get(id as `lib:template:${string}`);
      return (
        template && {
          definitionId: template.definitionId,
          children: template.children,
          slot: !!template.slot,
          bound: valuesBound(template.props),
          fills: template.slotFills ?? [],
        }
      );
    }
    const node = reader.getEntry(id);
    if (node?.kind !== "node") return undefined;
    return {
      definitionId: node.definitionId,
      children: node.children,
      slot: !!node.slot,
      bound: writesBound(node.props),
      fills: node.descendantOverrides.flatMap((override) =>
        override.kind === "fillSlot" &&
        override.address.instances.length === 1 &&
        override.address.instances[0] === node.id
          ? [
              {
                templatePath: override.address.templatePath,
                childIds: override.childIds,
              },
            ]
          : [],
      ),
    };
  };
  const typeOf = (id: string): string => {
    const place = placeOf(id);
    try {
      return place
        ? definitionTypeName(reader, place.definitionId as DefinitionId)
        : "";
    } catch {
      return "";
    }
  };
  const holdsItems = (ids: readonly string[]) =>
    ids.some((id) => COLLECTION_ITEM_TYPES.has(typeOf(id)));
  // A slot whose contents follow the instance's props (`{key}`), past the ones the origin keeps
  // (`catalogOriginKeepsChild`), stays the template's: an owned copy would keep the value it had and stop following the prop. (A
  // bound collection repeats its own first item per row — `resolver.ts` fill-slot rows.)
  const holdsBinding = (ids: readonly string[]): boolean =>
    ids.some((id) => {
      const place = placeOf(id);
      return !!place && (place.bound || holdsBinding(place.children));
    });
  // A list the instance owns: a declared slot, or collection items — in its own template and in a
  // nested composite's fill alike (a SideNavPanel's nav fills the SideNav's `Items`: SideNavItem is
  // no `staticCollectionItem`, the slot is what the fill writes. ADR-300).
  const holdsList = (slotId: string | undefined, ids: readonly string[]) =>
    (!!slotId && !!placeOf(slotId)?.slot) || holdsItems(ids);
  const out: { steps: TemplateId[]; templatePath: TemplateId[] }[] = [];
  const visit = (path: TemplateId[]) => {
    const id = path[path.length - 1];
    const node = placeOf(id);
    if (!node) return;
    if (holdsList(id, node.children)) {
      // (The Carousel's authored track, an AvatarGroup's avatars: owned. Its page controls, its
      //  `{label}` Text: the origin's.)
      const ownedChildren = node.children.filter(
        (child) => !catalogOriginKeepsChild(library, id, child),
      );
      if (ownedChildren.length && !holdsBinding(ownedChildren))
        out.push({ steps: [], templatePath: path });
      return;
    }
    for (const child of node.children) {
      const place = placeOf(child);
      // (An instance of a project component in the copy keeps its slots — they are its own.)
      if (!place?.definitionId.startsWith("lib:")) continue;
      const nested = library.definitions.get(
        place.definitionId as `lib:definition:${string}`,
      );
      if (nested?.mode === "composite") {
        for (const fill of place.fills)
          if (
            holdsList(fill.templatePath.at(-1), fill.childIds) &&
            !holdsBinding(fill.childIds)
          )
            out.push({
              steps: [child as TemplateId],
              templatePath: [...fill.templatePath],
            });
        continue;
      }
      visit([...path, child as TemplateId]);
    }
  };
  visit([definition.templateRootId as TemplateId]);
  return out;
}

/** A position `librarySlotAddresses` reads: a library template node or an unlocked origin's copy node. */
interface SlotPlace {
  definitionId: string;
  children: readonly string[];
  slot: boolean;
  bound: boolean;
  fills: readonly {
    templatePath: readonly TemplateId[];
    childIds: readonly string[];
  }[];
}

/**
 * A placed library origin instance holds its slots' contents as its own nodes (each slot a
 * `fillSlot`), as the first structural edit there makes them (`ensureChildList`): the items a
 * ToggleButtonGroup starts with are ToggleButton instances with an id, detach and create
 * component, the same as one its "+" adds (user 2026-10-14 「slot 호스트 전부」). Down the new
 * nodes too (a CardView's Cards are Card instances with slots of their own). The Components page's
 * origin sample keeps its slots as template positions (shown empty) — it is not placed by this.
 */
export function ownSlotContents(
  draft: CommandDraft,
  rootIds: readonly NodeId[],
  newId: NewId,
): void {
  const stack = [...rootIds];
  while (stack.length) {
    const id = stack.pop()!;
    const node = draft.node(id);
    for (const { steps, templatePath } of librarySlotAddresses(
      draft.reader,
      node.definitionId,
    )) {
      const at: NodeParent = {
        kind: "descendant",
        ownerId: id,
        address: { instances: [id, ...steps], templatePath },
      };
      if (!childList(draft, at)) ensureChildList(draft, at, newId);
    }
    stack.push(...ownedChildren(draft.node(id)));
  }
}

/**
 * The library texts a copy of `template` leaves unwritten: the position's own (`texts`) and, for a
 * prop that is one `{key}` binding whose value is an untouched library text, that text.
 */
function copiedTexts(
  template: TemplateView,
  bindings: TemplateBindings | undefined,
  bindingTexts: CatalogTextLinks | undefined,
): CatalogTextLinks | undefined {
  let out: Record<string, CatalogTextLink> | undefined = template.texts && {
    ...template.texts,
  };
  if (bindings && bindingTexts)
    for (const [prop, write] of Object.entries(template.props)) {
      if (write?.kind !== "set" || typeof write.value !== "string") continue;
      const whole = WHOLE_TEMPLATE_BINDING.exec(write.value)?.[1];
      if (whole && Object.hasOwn(bindings, whole) && bindingTexts[whole])
        (out ??= {})[prop] = bindingTexts[whole];
    }
  return out;
}

/** `props` without `keys` (a copy's unwritten library texts). */
function withoutKeys(
  props: PropWrites,
  keys: readonly string[] | undefined,
): PropWrites {
  if (!keys?.length) return props;
  const out = { ...props };
  for (const key of keys) delete out[key];
  return out;
}

/** A template position's display state as the accepted boolean props it sets (an owned node's). */
function withDisplayState(
  draft: CommandDraft,
  template: ReturnType<typeof readTemplate>,
  props: PropWrites,
): PropWrites {
  const shown = template.displayState
    ? DISPLAY_STATE_PROPS[template.displayState]
    : undefined;
  if (!shown) return props;
  const accepts =
    draft.reader.library.definitions.get(
      template.definitionId as `lib:definition:${string}`,
    )?.accepts ?? {};
  const out = { ...props };
  for (const [key, value] of Object.entries(shown))
    if (accepts[key] === "boolean") out[key] = { kind: "set", value };
  return out;
}

/** An authored value as a binding scalar (a token's value; a placeholder or a list is none). */
function scalarValue(draft: CommandDraft, value: unknown): Scalar | undefined {
  if (value === undefined || value === null || Array.isArray(value))
    return undefined;
  if (typeof value !== "object")
    return typeof value === "string" && TEMPLATE_BINDING.test(value)
      ? undefined
      : (value as Scalar);
  const tokenId = (value as { tokenId?: string }).tokenId;
  const token = tokenId?.startsWith("lib:")
    ? draft.reader.library.tokens.get(tokenId as `lib:token:${string}`)
    : tokenId
      ? draft.reader.getEntry(tokenId)
      : undefined;
  return token && "value" in token ? (token.value as Scalar) : undefined;
}

/** The project's defaults for a definition, set in Library (its `definitionOverride`). */
function libraryDefaultsOf(draft: CommandDraft, definitionId: string) {
  for (const id of draft.project().overrideIds) {
    const entry = draft.read(id);
    if (entry?.kind === "definitionOverride" && entry.targetId === definitionId)
      return entry.defaults;
  }
  return undefined;
}

/** A template node as it is stored: a library template's values, a project node's writes. */
function templateRecordOf(draft: CommandDraft, id: string) {
  const template = id.startsWith("lib:")
    ? draft.reader.library.templates.get(id as LibraryTemplateId)
    : draft.read(id);
  return template && "props" in template
    ? (template as { props: Readonly<Record<string, unknown>> })
    : { props: {} };
}

/** The project's defaults that stand in for an origin root's own values. */
function originRootDefaultsOf(
  draft: CommandDraft,
  definitionId: string,
  root: { readonly props: Readonly<Record<string, unknown>> },
): PropWrites | undefined {
  for (const id of draft.project().overrideIds) {
    const entry = draft.read(id);
    if (entry?.kind === "definitionOverride" && entry.targetId === definitionId)
      return originRootDefaults(draft.reader.library, entry, root);
  }
  return undefined;
}

/**
 * The values an instance gives its template's `{key}` placeholders (detach's bindings): its own
 * value, else the composite's default.
 */
export function instanceBindings(
  draft: CommandDraft,
  instanceId: NodeId,
): TemplateBindings {
  // (An unlocked origin's copy node: its unwritten library texts in the site's language.)
  const instance = catalogCopiedEntry(draft.reader, draft.node(instanceId));
  const id = instance.definitionId as string;
  const definition = id.startsWith("lib:")
    ? draft.reader.library.definitions.get(id as `lib:definition:${string}`)
    : draft.reader.getEntry(id);
  const accepts =
    definition && "accepts" in definition ? definition.accepts : {};
  // (The project's defaults for the origin, set in Library, over the definition's — as the
  //  resolver reads them: a detached copy keeps what the instance showed.)
  const defaults: Record<string, unknown> = {
    ...(definition && "defaults" in definition
      ? (definition.defaults as Record<string, unknown>)
      : {}),
  };
  for (const [key, write] of Object.entries(libraryDefaultsOf(draft, id) ?? {}))
    defaults[key] = write.kind === "set" ? write.value : undefined;
  const bindings: Record<string, Scalar> = {};
  const inItem = inCollectionItem(draft.reader, instanceId);
  for (const key of Object.keys(accepts)) {
    const write = instance.props[key];
    const value =
      rowFieldText(inItem, key, write) ??
      (write?.kind === "set"
        ? scalarValue(draft, write.value)
        : scalarValue(draft, defaults[key]));
    if (value !== undefined) bindings[key] = value;
  }
  // (The keys another prop's value picks, as the resolver reads them — a ProductCard's `{productButtonSize}`
  //  from its `size`: a copy without them kept the placeholder's own words.)
  const maps =
    definition && "bindingMaps" in definition
      ? definition.bindingMaps
      : undefined;
  for (const [key, map] of Object.entries(maps ?? {})) {
    const chosen = bindings[map.from];
    const value =
      chosen !== undefined && Object.hasOwn(map.values, String(chosen))
        ? map.values[String(chosen)]
        : map.otherwise;
    if (value !== undefined) bindings[key] = value;
  }
  return bindings;
}

/**
 * The instance's values that are untouched library texts (`instanceBindings` — 사용자 결정
 * 2026-12-07): a copy's prop that takes one whole keeps following the site's language.
 */
export function instanceBindingTexts(
  draft: CommandDraft,
  instanceId: NodeId,
): CatalogTextLinks | undefined {
  const instance = draft.node(instanceId);
  // (The definition's untouched defaults its root translates — `catalogDefinitionTextLinks`.)
  const defaults = unwrittenDefaultTexts(
    draft,
    instance.definitionId,
    instance.props,
  );
  const own = catalogUnwrittenTexts(draft.reader.library, instance);
  return defaults || own ? { ...defaults, ...own } : undefined;
}

/** A definition's translated defaults (`catalogDefinitionTextLinks`) a node leaves unwritten. */
function unwrittenDefaultTexts(
  draft: CommandDraft,
  definitionId: string,
  written: Readonly<Record<string, unknown>>,
): CatalogTextLinks | undefined {
  const definition = definitionId.startsWith("lib:")
    ? draft.reader.library.definitions.get(
        definitionId as `lib:definition:${string}`,
      )
    : draft.reader.getEntry(definitionId);
  if (!definition || !("defaults" in definition)) return undefined;
  const links = catalogDefinitionTextLinks(
    draft.reader.library,
    definition as Parameters<typeof catalogDefinitionTextLinks>[1],
  );
  // (A default the project wrote for the origin in Library is the user's text, not the origin's.)
  const userWritten = libraryDefaultsOf(draft, definitionId) ?? {};
  let out: Record<string, CatalogTextLink> | undefined;
  for (const [key, link] of Object.entries(links ?? {}))
    if (!(key in written) && !(key in userWritten)) (out ??= {})[key] = link;
  return out;
}

/** A composite position's values that are untouched library texts (`positionBindings`). */
function positionBindingTexts(
  draft: CommandDraft,
  ownerId: NodeId,
  address: InstanceAddress,
): CatalogTextLinks | undefined {
  const templateId = address.templatePath[address.templatePath.length - 1];
  const texts = readTemplate(draft, templateId).texts;
  if (!texts) return undefined;
  const patched =
    descendantPatchOf(overrideAt(draft.node(ownerId), address))?.props ?? {};
  let out: Record<string, CatalogTextLink> | undefined;
  for (const [key, link] of Object.entries(texts))
    if (!(key in patched)) (out ??= {})[key] = link;
  return out;
}

/**
 * The values a composite template position gives its template's `{key}` placeholders (detach's
 * bindings at a position): the owner's patch there, else the position's own template value, else
 * the composite's default. A value that is itself a placeholder (bound one level up) is left out
 * — that placeholder stays, and copying it is refused.
 */
function positionBindings(
  draft: CommandDraft,
  ownerId: NodeId,
  address: InstanceAddress,
): TemplateBindings {
  const templateId = address.templatePath[address.templatePath.length - 1];
  const template = readTemplate(draft, templateId);
  const definition = draft.reader.library.definitions.get(
    template.definitionId as `lib:definition:${string}`,
  );
  const patch = overrideAt(draft.node(ownerId), address);
  // (The project's defaults for it, as the resolver binds them.)
  const defaults = libraryDefaultsOf(draft, template.definitionId);
  const scalar = (value: unknown) => scalarValue(draft, value);
  const bindings: Record<string, Scalar> = {};
  const inItem = inCollectionItem(draft.reader, ownerId);
  for (const key of Object.keys(definition?.accepts ?? {})) {
    const patched = descendantPatchOf(patch)?.props?.[key];
    const own = template.props[key];
    const value =
      rowFieldText(inItem, key, patched) ??
      (patched?.kind === "set"
        ? scalar(patched.value)
        : own?.kind === "set"
          ? scalar(own.value)
          : defaults?.[key]
            ? defaults[key].kind === "set"
              ? scalar(defaults[key].value)
              : undefined
            : scalar(definition?.defaults[key]));
    if (value !== undefined) bindings[key] = value;
  }
  return bindings;
}

/**
 * The library slot fill shown at an instance address: the last instance step is a library
 * template node whose `slotFills` fill `templatePath`. Returns the filling children with the
 * address level they sit at (the step's own template: `instances` without the step, `path` =
 * the step's template path from its template root).
 */
/**
 * ADR-260 follow-up: a slot position a project template node above fills (an origin's own items —
 * a RadioGroup component's Radios) shows that node's slot contents. The instance's first edit
 * there copies those (positions of the template the node sits in — Decision 11), not the library
 * defaults under them.
 */
export function templateNodeFillAt(
  draft: CommandDraft,
  ownerId: NodeId,
  address: InstanceAddress,
):
  | {
      instances: InstanceAddress["instances"];
      path: readonly TemplateId[];
      childIds: readonly TemplateId[];
    }
  | undefined {
  const owner = draft.node(ownerId);
  const read = (id: string) => draft.read(id);
  const { structural } = layeredOverride(
    overridesAt(read, owner, address.instances, address.templatePath),
  );
  if (
    !structural ||
    structural.owner.id === ownerId ||
    structural.override.kind !== "fillSlot"
  )
    return undefined;
  const place = innerOwnerPlace(
    read,
    (id) => draft.reader.ownerOf(id),
    draft.reader.library,
    address.instances,
    structural.owner,
  );
  return place
    ? {
        instances: place.instancePath as InstanceAddress["instances"],
        path: place.templatePath,
        childIds: structural.override.childIds as readonly TemplateId[],
      }
    : undefined;
}

export function librarySlotFillAt(
  draft: CommandDraft,
  address: InstanceAddress,
):
  | {
      instances: InstanceAddress["instances"];
      path: readonly TemplateId[];
      childIds: readonly TemplateId[];
    }
  | undefined {
  const { instances, templatePath } = address;
  const step = instances[instances.length - 1];
  if (instances.length < 2 || !step.startsWith("lib:")) return undefined;
  const templates = draft.reader.library.templates;
  const fill = templates
    .get(step as `lib:template:${string}`)
    ?.slotFills?.find(
      (item) =>
        item.templatePath.length === templatePath.length &&
        item.templatePath.every((id, index) => id === templatePath[index]),
    );
  if (!fill) return undefined;
  return {
    instances: instances.slice(0, -1),
    path: libraryTemplatePath(draft.reader.library, step as TemplateId),
    childIds: fill.childIds,
  };
}

const templateParents = new WeakMap<object, Map<string, string>>();
/** A library template node's path from its template root (each node has one parent). */
function libraryTemplatePath(
  library: CommandDraft["reader"]["library"],
  id: TemplateId,
): TemplateId[] {
  let parents = templateParents.get(library);
  if (!parents) {
    parents = new Map();
    for (const node of library.templates.values())
      for (const child of node.children) parents.set(child, node.id);
    templateParents.set(library, parents);
  }
  const path = [id];
  for (let at = parents.get(id); at; at = parents.get(at))
    path.unshift(at as TemplateId);
  return path;
}

function mergePatches(base: Patch, over: Patch): Patch {
  const merged = { ...base } as Record<string, unknown> & Patch;
  for (const key of ["props", "visual", "sizing", "layout"] as const)
    if (over[key]) merged[key] = { ...base[key], ...over[key] } as never;
  for (const key of [
    "fills",
    "fillSizing",
    "responsive",
    "visibility",
    "enabled",
    "stateRules",
  ] as const)
    if (over[key] !== undefined) merged[key] = over[key] as never;
  return merged;
}

/**
 * The owner's interactions addressing a materialized position now belong to its owned copy, and
 * every capability target addressing one now names the copy (ADR-283 Decision 3 — `{ nodeId }`, or
 * through a placed nested instance its address). A target at a position not copied stays, unless
 * the instance is gone (`unplaced: "unset"` — detach): then the rule has no target.
 */
function reanchorInteractions(
  draft: CommandDraft,
  ownerId: NodeId,
  instances: InstanceAddress["instances"],
  placed: ReadonlyMap<string, NodeId>,
  unplaced: "keep" | "unset",
): void {
  /** An address of this instance level moved onto the copies (`undefined` = not through it). */
  const move = (
    address: InstanceAddress,
  ):
    | { nodeId: NodeId }
    | { address: InstanceAddress }
    | { unplaced: true }
    | undefined => {
    if (
      sameAddress(
        { instances: address.instances, templatePath: [] },
        { instances, templatePath: [] },
      )
    ) {
      const target = placed.get(address.templatePath.join("\0"));
      return target ? { nodeId: target } : { unplaced: true };
    }
    if (
      address.instances.length > instances.length &&
      startsWith(address.instances, instances)
    ) {
      const step = address.instances[instances.length];
      for (const [path, id] of placed)
        if (path.split("\0").at(-1) === step)
          return {
            address: {
              instances: [id, ...address.instances.slice(instances.length + 1)],
              templatePath: address.templatePath,
            } as InstanceAddress,
          };
      return { unplaced: true };
    }
    return undefined;
  };
  for (const referrerId of draft.reader.referrersOf(ownerId)) {
    const entry = draft.read(referrerId);
    if (entry?.kind !== "interaction") continue;
    let next: InteractionEntry = entry;
    if (entry.ownerId === ownerId && entry.address) {
      const moved = move(entry.address);
      if (moved && "nodeId" in moved) {
        const { address: _address, ...rest } = entry;
        next = { ...rest, ownerId: moved.nodeId };
      } else if (moved && "address" in moved)
        next = {
          ...entry,
          ownerId: moved.address.instances[0] as NodeId,
          address: moved.address,
        };
    }
    // (ADR-284: every capability Do of the rule.)
    const actions = mapCatalogActionsDeep(next.actions, (action) => {
      if (action.opcode === "capability" && "address" in action.target) {
        const moved = move(action.target.address);
        const target =
          !moved || ("unplaced" in moved && unplaced === "keep")
            ? undefined
            : "unplaced" in moved
              ? ({ unset: true } as const)
              : moved;
        return target ? { ...action, target } : action;
      } else if (action.opcode === "capability" && "local" in action.target) {
        // (Inside an origin, a nested instance materialized: its copied place is a node of the origin
        // — a `local` from the origin root through the copies; a deeper step through a copied
        // instance.)
        const local = action.target.local as InstanceAddress;
        const moved = move(local);
        let target: CatalogCapabilityTarget | undefined;
        if (!moved || ("unplaced" in moved && unplaced === "keep"))
          target = undefined;
        else if ("unplaced" in moved) target = { unset: true };
        else if ("address" in moved)
          target = {
            local: {
              instances: moved.address.instances as TemplateId[],
              templatePath: moved.address.templatePath,
            },
          };
        else {
          const path = originPathOf(draft, ownerId);
          for (let at = 1; at <= local.templatePath.length; at++) {
            const id = placed.get(local.templatePath.slice(0, at).join("\0"));
            if (id && id !== path[path.length - 1]) path.push(id);
          }
          target =
            path.length && path[path.length - 1] === moved.nodeId
              ? { local: { instances: [], templatePath: path as TemplateId[] } }
              : { unset: true };
        }
        return target ? { ...action, target } : action;
      }
      return action;
    });
    if (actions.some((action, index) => action !== next.actions[index]))
      next = { ...next, actions };
    if (next !== entry) draft.write(next);
  }
}

/** The origin-root-to-node ids of a node inside a component's template (owner chain), [] elsewhere. */
function originPathOf(draft: CommandDraft, id: NodeId): string[] {
  const path = [id as string];
  const seen = new Set<string>();
  for (
    let cursor = draft.reader.ownerOf(id);
    cursor && !seen.has(cursor);
    cursor = draft.reader.ownerOf(cursor)
  ) {
    seen.add(cursor);
    const owner = draft.read(cursor as never) as
      { kind: string; id: string } | undefined;
    if (owner?.kind === "definition" || owner?.kind === "definitionOverride")
      return path;
    if (owner?.kind !== "node") return [];
    path.unshift(owner.id);
  }
  return [];
}

type AnyDefinition = Pick<
  DefinitionEntry,
  "name" | "mode" | "accepts" | "defaults" | "templateRootId"
>;
function definitionOf(reader: CatalogReader, id: DefinitionId): AnyDefinition {
  const definition = id.startsWith("lib:")
    ? reader.library.definitions.get(id as LibraryDefinitionId)
    : reader.getEntry(id);
  if (!definition || ("kind" in definition && definition.kind !== "definition"))
    return fail("DANGLING_DEFINITION", id);
  return definition as AnyDefinition;
}

/**
 * The instance becomes the owned copy of its template root, keeping its ID (references and the
 * selection stay valid). Template values, library patches, the instance's overrides and its own
 * authored root values carry over; `{key}` placeholders take the instance's current values.
 */
export function detachInto(
  draft: CommandDraft,
  id: NodeId,
  newId: NewId,
): void {
  // (Its untouched library texts stay unwritten and keep following the site's language — the
  //  detached node names their library node, 사용자 결정 2026-12-07.)
  const instance = catalogLinkedCopyEntry(draft.reader.library, draft.node(id));
  const definition = definitionOf(draft.reader, instance.definitionId);
  if (definition.mode !== "composite" || !definition.templateRootId)
    fail("NOT_AN_INSTANCE", id);
  const bindings = instanceBindings(draft, id);
  const materializer = createMaterializer(
    draft,
    id,
    [id],
    newId,
    bindings,
    instanceBindingTexts(draft, id),
  );
  const rootRecord = templateRecordOf(draft, definition.templateRootId!);
  materializer.node([definition.templateRootId!], id);
  const root = draft.node(id);
  const rootAccepts = definitionOf(draft.reader, root.definitionId).accepts;
  // The instance's authored values are its root's (the resolver's instance root layer).
  const props = { ...root.props };
  // (The project's defaults for the origin stand in for its root's own values — ADR-359 Phase 2.)
  for (const [key, write] of Object.entries(
    originRootDefaultsOf(draft, instance.definitionId, rootRecord) ?? {},
  ))
    if (key in rootAccepts) props[key] = write;
  for (const [key, write] of Object.entries(instance.props))
    if (key in rootAccepts) props[key] = write;
  const {
    kind: _kind,
    id: _id,
    definitionId: _definitionId,
    children,
    props: _props,
    visual,
    sizing,
    layout,
    descendantOverrides: _overrides,
    textsOf: _texts,
    ...fields
  } = instance;
  // (The library texts the root shows unwritten: its template's and those its `{key}` bindings
  //  brought, then the instance's own for the keys the root takes.)
  const library = draft.reader.library;
  const links: Record<string, CatalogTextLink> = {
    // (An item's root also keeps its position's content for the data rows — `rowContentLinks`.)
    ...(inCollectionItem(draft.reader, id)
      ? catalogTextLinks(library, root)
      : catalogUnwrittenTexts(library, { ...root, props })),
  };
  for (const [key, link] of Object.entries(
    catalogUnwrittenTexts(library, instance) ?? {},
  ))
    if (key in rootAccepts && !(key in props)) links[key] = link;
  const { textsOf: _rootTexts, ...rootFields } = root;
  draft.write({
    ...rootFields,
    ...fields,
    ...(Object.keys(links).length
      ? { textsOf: catalogStoredTextLinks(library, links) }
      : {}),
    // (Its own children — a TreeItem's nested items, a Row's cells — stay in it, after the template's.)
    children: [...root.children, ...children],
    props,
    visual: { ...root.visual, ...visual },
    sizing: { ...sizing, ...root.sizing },
    ...(root.layout || layout ? { layout: { ...root.layout, ...layout } } : {}),
  });
  const rootId = definition.templateRootId as TemplateId;
  settlePresence(draft, id, (key) =>
    presentWithGiven(draft.reader, instance, [id], [rootId], key),
  );
  if (isRowItem(draft.reader, id)) fixItemValues(draft, id, bindings);
  materializer.reanchorInteractions("unset");
}

/**
 * The parts that stood while a prop of the detached component was given (`presentWith` — an
 * AlertDialog's `cancelLabel`, a filter chip's `comparison`): the prop is gone with the component, so
 * each part stays as it stood. (Left as it was, it asked the component above.)
 */
function settlePresence(
  draft: CommandDraft,
  id: NodeId,
  given: (key: string) => boolean,
): void {
  const stack = [...draft.node(id).children];
  while (stack.length) {
    const node = draft.node(stack.pop()!);
    stack.push(...node.children);
    // (A Table answers its own parts' keys — detached, it is still the Table.)
    if (!node.presentWith || TABLE_PRESENT_WITH.has(node.presentWith)) continue;
    const { presentWith, ...rest } = node;
    draft.write(given(presentWith) ? rest : { ...rest, enabled: false });
  }
}

/**
 * A detached item's parts hold what it gave them in props no data row fills (its `icon`): marked
 * (`CatalogTextLink.fixed`), so the rows of a bound list keep showing it — the item, which held the
 * prop, is gone.
 */
function fixItemValues(
  draft: CommandDraft,
  id: NodeId,
  bindings: TemplateBindings,
): void {
  const { library } = draft.reader;
  const stack = [id];
  while (stack.length) {
    const node = draft.node(stack.pop()!);
    stack.push(...ownedChildren(node));
    if (!node.textsOf || typeof node.textsOf === "string") continue;
    let links: Record<string, CatalogTextLink> | undefined;
    for (const [key, link] of Object.entries(node.textsOf)) {
      const held = catalogBaseLibrary(library).templates.get(link.template)
        ?.props[link.key];
      const from =
        typeof held === "string"
          ? WHOLE_TEMPLATE_BINDING.exec(held)?.[1]
          : undefined;
      const write = node.props[key];
      if (
        from !== undefined &&
        !isRowContentKey(from) &&
        write?.kind === "set" &&
        write.value !== "" &&
        write.value === bindings[from]
      )
        (links ??= { ...node.textsOf })[key] = { ...link, fixed: true };
    }
    if (links) draft.write({ ...node, textsOf: links });
  }
}
