import type { CSSProperties } from "react";
import {
  catalogBindingCommand,
  catalogPagesNavPlacement,
} from "./dataBindingCommand";
import { PAGES_SYSTEM_COLLECTION_ID } from "../../../../../packages/shared/src/catalog/document/pagesSystem";
import { nodeOwnedChildren } from "../../../../../packages/shared/src/catalog/resolution/templateOwners";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import {
  insertNodes,
  layoutContainerOf,
  layoutHasOtherMain,
  layoutSlotFills,
  moveLayoutContent,
  moveNodes,
  planSwapInstance,
  removeTargets,
  setFields,
  setSlotDeclaration,
  swapInstance,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  composeCommands,
  composeOver,
  stageOver,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  DataBindingRef,
  InteractionEntry,
  NodeEntry,
  NodeId,
  WriteValue,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  EMPTY_SLOT_MIN_HEIGHT,
  LAYOUT_PRESETS,
} from "../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import {
  PRESET_RESPONSIVE_OWNED_KEYS,
  PRESET_SURFACE_CONTAINER_KEYS,
  normalizeFramePresetContainerStyle,
} from "../panels/properties/editors/LayoutPresetSelector/presetStyle";
import { gridTrackTokens } from "../panels/styles/utils/gridTracks";
import type {
  LayoutPreset,
  ResponsiveStyleSet,
} from "../panels/properties/editors/LayoutPresetSelector/types";
import {
  catalogAuthoredValues,
  catalogStyleKeySupported,
  catalogStyleWritesOf,
  type CatalogStyleFieldWrites,
} from "./styleFields";

/**
 * ADR-248 Phase 4e-6-37: the old Layout Preset (Properties of a layout's body) over the catalog
 * document. A layout is a project definition (`usage: "layout"`); its slots are template nodes
 * that declare a slot. Applying a preset is one step: the body takes the preset's container layout
 * (the keys a preset owns are cleared first, so switching presets does not mix them — at the
 * tablet / mobile layers too) and gets one frame per preset slot (declared, with the slot's grid
 * lines / flex size and breakpoint layers). `rearrange` (the default) keeps the slots the preset also
 * has — the same nodes with what they hold — and gives them the preset's place; `replace` removes the existing slots (and what they
 * hold in the layout; what pages put in them moves to the new slots); `merge` adds only the slots whose name is new.
 */

/** A declared slot of a layout template (the Slots list and the existing-slot dialog). */
export interface CatalogLayoutSlot {
  nodeId: NodeId;
  slotName: string;
  childCount: number;
  /** What the slot is: a Frame, or an origin instance (Nav · SideNavPanel — ADR-304). */
  definitionId: string;
  /** The slot's own `display` — what tells two presets with the same slot names apart. */
  display?: unknown;
}

/** The slots under a layout's template root, in template order (an outer slot hides inner ones). */
export function catalogLayoutSlots(
  graph: CatalogReader,
  rootId: NodeId,
): CatalogLayoutSlot[] {
  const out: CatalogLayoutSlot[] = [];
  const visit = (id: NodeId) => {
    const node = graph.getEntry(id);
    if (node?.kind !== "node") return;
    if (node.slot && id !== rootId) {
      out.push({
        nodeId: id,
        slotName: node.slot.name,
        childCount: node.children.length,
        definitionId: node.definitionId,
        display: catalogAuthoredValues(node.layout).display,
      });
      return;
    }
    for (const child of node.children) visit(child);
  };
  visit(rootId);
  return out;
}

const isAppHeader = (definitionId: string | undefined) =>
  !!definitionId?.includes("-appheader--");

/**
 * ADR-340 사용자 결정 2 — the header's Nav lists the top-level pages (a flat row of links): no
 * `:param` route page, no page under another. A palette Nav stays as it is placed (ADR-337).
 */
function connectHeaderNav(headerId: NodeId, newId: NewId): CatalogCommand {
  return (reader) => {
    const navs: NodeId[] = [];
    const walk = (id: NodeId) => {
      const entry = reader.getEntry(id);
      if (entry?.kind !== "node") return;
      if (definitionTypeName(reader, entry.definitionId) === "Nav")
        navs.push(id);
      for (const child of entry.children) walk(child);
      for (const override of entry.descendantOverrides)
        if (override.kind === "fillSlot")
          for (const child of override.childIds) walk(child as NodeId);
    };
    walk(headerId);
    if (!navs.length) return { label: "Add element", ops: [] };
    return catalogBindingCommand(
      navs.map((id) => ({ kind: "node" as const, id })),
      {
        collectionId: PAGES_SYSTEM_COLLECTION_ID,
        fieldMap: {
          label: "data:field:f-pages-name",
          value: "data:field:f-pages-id",
        },
        view: {
          where: {
            id: "pages-default",
            op: "and",
            items: [
              {
                id: "pages-not-dynamic",
                fields: [["data:field:f-pages-isDynamic"]],
                op: "equals",
                value: false,
              },
              {
                id: "pages-top-level",
                fields: [["data:field:f-pages-parentId"]],
                op: "notExists",
              },
            ],
          },
        },
      } as unknown as DataBindingRef,
      newId,
    )(reader);
  };
}

/** What a preset slot with no `instanceOf` is. */
const FRAME_DEFINITION = "lib:definition:type-frame";

/**
 * The preset whose slots the layout has — same names, same kind of slot (Frame or which origin's
 * instance), in the same order (the "applied" mark); else null. The signature is (name ·
 * definitionId · display): a layout of `header` + `content` Frames is not app-header, and
 * app-shell is not app-shell-end (their `nav` slots are different origins). Of presets still
 * alike (2-Row and Feed), the one whose slots display the same way. All presets are judged, not
 * only the displayed ones, so a layout of a preset left out of the grid is still recognized.
 */
export function catalogAppliedPreset(
  slots: readonly CatalogLayoutSlot[],
  /** Inside a content area (not the layout root): only content presets, `main` as `section` if the layout has another. */
  inner?: { otherMain: boolean },
): string | null {
  const named = presetsWithSlots(slots, inner);
  const shaped = named.find((key) =>
    presetSlotsFor(LAYOUT_PRESETS[key]!, inner?.otherMain ?? false).every(
      (slot, index) => slot.defaultStyle?.display === slots[index]!.display,
    ),
  );
  return shaped ?? named[0] ?? null;
}

/** The presets whose slots the layout has — same names and definitions, in the same order. */
function presetsWithSlots(
  slots: readonly CatalogLayoutSlot[],
  inner?: { otherMain: boolean },
): string[] {
  const signature = slots
    .map((slot) => `${slot.slotName}:${slot.definitionId}`)
    .join("\n");
  const candidates = Object.keys(LAYOUT_PRESETS).filter(
    (key) => !inner || LAYOUT_PRESETS[key]!.scope === "content",
  );
  return candidates.filter(
    (key) =>
      presetSlotsFor(LAYOUT_PRESETS[key]!, inner?.otherMain ?? false)
        .map((slot) => `${slot.name}:${slot.instanceOf ?? FRAME_DEFINITION}`)
        .join("\n") === signature,
  );
}

/**
 * A preset's slots for where it is applied: inside a layout that already has its `main`, the
 * preset's `main` is a `section` (ADR-316 HC1 — one `main` per page).
 */
function presetSlotsFor(
  preset: LayoutPreset,
  otherMain: boolean,
): LayoutPreset["slots"] {
  return otherMain
    ? preset.slots.map((slot) =>
        slot.name === "main" ? { ...slot, name: "section" } : slot,
      )
    : preset.slots;
}

/** Container keys a preset owns at the base (the old `PRESET_OWNED_CONTAINER_KEYS`). */
const OWNED_CONTAINER_KEYS = [
  "display",
  "flexDirection",
  "gridTemplateAreas",
  "gridTemplateColumns",
  "gridTemplateRows",
];
const BREAKPOINTS = ["tablet", "mobile"] as const;
/** The base, and the breakpoints over it. */
const LAYERS = [undefined, ...BREAKPOINTS] as const;
type Layer = (typeof LAYERS)[number];

/**
 * A preset style as typed-field CSS: `gridArea` names go (every grid slot also carries its numeric
 * lines, which both consumers read) and `flex: 1` is its longhands.
 */
function presetCss(
  style: CSSProperties | undefined,
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(style ?? {})) {
    if (value === undefined || key === "gridArea") continue;
    if (key === "flex") {
      const [grow = "1", shrink = "1", basis = "0%"] = String(value)
        .trim()
        .split(/\s+/);
      Object.assign(out, {
        flexGrow: grow,
        flexShrink: shrink,
        flexBasis: basis,
      });
      continue;
    }
    out[key] = value as string | number;
  }
  return out;
}
/** One CSS key's typed fields: what `held` (a node, or its breakpoint layer) has beside the write. */
function heldFields(held: object, key: string, value: string | number) {
  const groups = held as Record<string, Record<string, unknown> | undefined>;
  return Object.entries(catalogStyleWritesOf({ [key]: value })).flatMap(
    ([group, fields]) =>
      Object.entries(fields as Record<string, WriteValue<unknown>>)
        .filter(([, write]) => write.kind === "set")
        .map(([field, write]) => [groups[group]?.[field], write] as const),
  );
}
const sameFields = (fields: ReturnType<typeof heldFields>) =>
  fields.every(([now, write]) => JSON.stringify(now) === JSON.stringify(write));
/**
 * The surface keys the preset this container has (`before` — those whose slots it holds) painted and
 * nobody changed since, cleared — unless the new preset (`styles`) sets them. Any other value is the
 * author's, also one that some other preset writes (a `gap` of 16).
 */
function clearedSurface(
  node: NodeEntry,
  styles: Record<string, unknown>,
  before: readonly string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  const surfaceOf = (presetKey: string) =>
    PRESET_SURFACE_CONTAINER_KEYS.flatMap((key) => {
      const value = LAYOUT_PRESETS[presetKey]!.containerStyle?.[key];
      return value === undefined
        ? []
        : [{ key, fields: heldFields(node, key, value as string | number) }];
    });
  // An applied preset wrote its whole surface; the author may have changed values since. A container
  // that lacks one of them never had that preset (a new layout's one slot has a preset's name).
  for (const presetKey of before) {
    const surface = surfaceOf(presetKey);
    if (surface.some(({ fields }) => fields.some(([now]) => !now))) continue;
    for (const { key, fields } of surface)
      if (!(key in styles) && sameFields(fields)) out[key] = "";
  }
  return out;
}
/** The keys `owned` lists and `styles` does not set, cleared (`""` = remove). */
function cleared(
  owned: Iterable<string>,
  styles: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of owned)
    if (!(key in styles) && catalogStyleKeySupported(key)) out[key] = "";
  return out;
}
/** Only the set writes (a new node has nothing to remove). */
function setOnly<T extends Record<string, WriteValue<unknown> | undefined>>(
  writes: T | undefined,
): T {
  return Object.fromEntries(
    Object.entries(writes ?? {}).filter(([, write]) => write?.kind === "set"),
  ) as T;
}
function layerOf(writes: CatalogStyleFieldWrites) {
  return {
    visual: setOnly(writes.visual),
    layout: setOnly(writes.layout),
    sizing: setOnly(writes.sizing),
  };
}
function slotTitle(name: string): string {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function presetContainer(preset: Pick<LayoutPreset, "containerStyle">) {
  return presetCss(normalizeFramePresetContainerStyle(preset.containerStyle));
}

/** The nodes a preset slot starts with (`SlotDefinition.content`). */
function presetContent(slot: LayoutPreset["slots"][number], newId: NewId) {
  return (slot.instanceOf ? [] : (slot.content ?? [])).map((content) => ({
    key: `${slot.name}.${content.key}`,
    entry: {
      kind: "node",
      id: newId("node") as NodeId,
      name: slotTitle(content.key),
      definitionId: content.definitionId,
      children: [],
      props: Object.fromEntries(
        Object.entries(content.props ?? {}).map(([key, value]) => [
          key,
          { kind: "set", value },
        ]),
      ),
      visual: {},
      sizing: {},
      descendantOverrides: [],
      ...(content.ariaLabel
        ? { metadata: { ariaLabel: content.ariaLabel } }
        : {}),
    } as unknown as NodeEntry,
  }));
}

function presetNodes(slots: LayoutPreset["slots"], newId: NewId) {
  // 슬롯 Frame 안에 처음부터 들어가는 노드 — `슬롯.key` 로 `wires` 가 가리킨다.
  const contentIds = new Map<string, NodeId>();
  const contentEntries: NodeEntry[] = [];
  const entries: NodeEntry[] = slots.map((slot) => {
    const layers = Object.fromEntries(
      BREAKPOINTS.flatMap((breakpoint) => {
        const styles = presetCss(slot.responsiveStyle?.[breakpoint]);
        return Object.keys(styles).length
          ? [[breakpoint, layerOf(catalogStyleWritesOf(styles))]]
          : [];
      }),
    );
    const children = presetContent(slot, newId).map(({ key, entry }) => {
      contentIds.set(key, entry.id);
      contentEntries.push(entry);
      return entry.id;
    });
    return {
      kind: "node",
      id: newId("node") as NodeId,
      name: slotTitle(slot.name),
      definitionId: slot.instanceOf ?? FRAME_DEFINITION,
      children,
      // A preset Frame slot is named after the HTML element it is (an origin instance has its own —
      // an App header is a frame, so its element is said here too, where the code view reads it).
      props:
        !slot.instanceOf || isAppHeader(slot.instanceOf)
          ? { elementType: { kind: "set", value: slot.element ?? slot.name } }
          : {},
      ...layerOf(catalogStyleWritesOf(presetCss(slot.defaultStyle))),
      descendantOverrides: [],
      slot: { name: slot.name, required: slot.required },
      ...(slot.ariaLabel ? { metadata: { ariaLabel: slot.ariaLabel } } : {}),
      ...(Object.keys(layers).length ? { responsive: layers } : {}),
    } as NodeEntry;
  });
  return { entries, contentEntries, contentIds };
}

/** Seed the same Single preset as Properties before the layout enters the graph. */
export function catalogSingleLayout(newId: NewId) {
  const preset = LAYOUT_PRESETS["content-single"]!;
  const { entries, contentEntries } = presetNodes(preset.slots, newId);
  return {
    body: layerOf(catalogStyleWritesOf(presetContainer(preset))),
    children: entries.map((entry) => entry.id),
    entries: [...entries, ...contentEntries],
  };
}

/** 프리셋이 걸어 두는 이벤트 — 두 끝이 모두 이번 적용에서 만들어질 때만 (merge 로 한쪽이 없으면 생략). */
function presetInteractions(
  preset: LayoutPreset,
  contentIds: ReadonlyMap<string, NodeId>,
  newId: NewId,
): InteractionEntry[] {
  return (preset.wires ?? []).flatMap((wire): InteractionEntry[] => {
    const from = contentIds.get(wire.from);
    const target = contentIds.get(wire.target);
    if (!from || !target) return [];
    return [
      {
        kind: "interaction",
        id: newId("interaction"),
        ownerId: from,
        trigger: wire.trigger,
        actions: [
          {
            opcode: "capability",
            target: { nodeId: target },
            capabilityId: wire.capabilityId,
          },
        ],
      },
    ];
  });
}
/**
 * ADR-337 사용자 결정 3 — the preset's SideNavPanel · Breadcrumbs come connected to Pages.
 * (ADR-340 — an App header too: its phone menu's SideNav, and its Nav with the top-level pages.)
 */
function connectCommands(
  reader: CatalogReader,
  entries: readonly NodeEntry[],
  newId: NewId,
): CatalogCommand[] {
  return entries.flatMap((entry) => {
    const appHeader = isAppHeader(entry.definitionId);
    const connect = catalogPagesNavPlacement(
      appHeader ? "AppHeader" : definitionTypeName(reader, entry.definitionId),
      entry.id,
      newId,
    );
    return [
      ...(connect ? [connect] : []),
      ...(appHeader ? [connectHeaderNav(entry.id, newId)] : []),
    ];
  });
}

type PresetSlot = LayoutPreset["slots"][number];

/**
 * Where a slot stands in its container: a preset's place for the slot, so a rearrange always takes
 * the new preset's (absent = cleared). Every other key a preset writes on a slot is its paint or its
 * inner layout, which the author may have changed (`rearrangedStyle`).
 */
const SLOT_PLACE_KEYS: ReadonlySet<string> = new Set([
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
  "flexGrow",
  "flexShrink",
  "flexBasis",
  "alignSelf",
  "width",
  "height",
  "minWidth",
  "minHeight",
  "maxWidth",
  "position",
  "top",
  "zIndex",
]);
/** `display: none` at a breakpoint hides the slot there: part of its place, not its inner layout. */
const isPlace = (key: string, value: unknown) =>
  SLOT_PLACE_KEYS.has(key) || (key === "display" && value === "none");

const slotLayerCss = (
  slot: PresetSlot | undefined,
  breakpoint: (typeof BREAKPOINTS)[number] | undefined,
) =>
  presetCss(
    breakpoint ? slot?.responsiveStyle?.[breakpoint] : slot?.defaultStyle,
  );

/**
 * The keys at one layer still as a preset wrote them on a slot of this name (all of that preset's
 * keys for the slot are there) — not its place. What else the slot has is the author's.
 */
function presetWritten(
  held: object,
  slotName: string,
  breakpoint: (typeof BREAKPOINTS)[number] | undefined,
): { key: string; value: string | number }[] {
  const out: { key: string; value: string | number }[] = [];
  for (const preset of Object.values(LAYOUT_PRESETS))
    for (const known of preset.slots) {
      // (Inside a layout that has its `main`, a preset's `main` is a `section`.)
      if (
        known.name !== slotName &&
        !(known.name === "main" && slotName === "section")
      )
        continue;
      const written = Object.entries(slotLayerCss(known, breakpoint))
        .filter(([key]) => !SLOT_PLACE_KEYS.has(key))
        .map(([key, value]) => ({
          key,
          value,
          fields: heldFields(held, key, value),
        }));
      if (written.some(({ fields }) => fields.some(([now]) => !now))) continue;
      for (const { key, value, fields } of written)
        if (sameFields(fields)) out.push({ key, value });
    }
  return out;
}

/** A slot's fields of one group at one layer that are the author's: not its place, not a preset's. */
function authorFields(
  slot: NodeEntry,
  group: "visual" | "layout",
  breakpoint?: (typeof BREAKPOINTS)[number],
): Record<string, unknown> {
  const held = (breakpoint ? slot.responsive?.[breakpoint] : slot) ?? {};
  const out: Record<string, unknown> = { ...held[group] };
  // (`zIndex` · `height: 100vh` of its place are typed as visual fields.)
  const others = [
    cleared(SLOT_PLACE_KEYS, {}),
    ...presetWritten(held, slot.slot!.name, breakpoint).map(
      ({ key, value }) => ({ [key]: value }),
    ),
  ];
  for (const styles of others)
    for (const field of Object.keys(catalogStyleWritesOf(styles)[group] ?? {}))
      delete out[field];
  return out;
}

/** Whether the author painted the slot or arranged its inside: what it has is not just a preset's. */
const styledByAuthor = (node: NodeEntry): boolean =>
  !!node.fills?.length ||
  LAYERS.some((breakpoint) =>
    (["visual", "layout"] as const).some(
      (group) => Object.keys(authorFields(node, group, breakpoint)).length > 0,
    ),
  );

/** A new slot in the place of an empty one with the paint the author gave that one. */
function withAuthorPaint(entry: NodeEntry, old: NodeEntry): NodeEntry {
  const responsive: Record<string, unknown> = { ...entry.responsive };
  for (const breakpoint of BREAKPOINTS) {
    const visual = authorFields(old, "visual", breakpoint);
    const layer = entry.responsive?.[breakpoint];
    if (Object.keys(visual).length)
      responsive[breakpoint] = {
        ...layer,
        visual: { ...layer?.visual, ...visual },
      };
  }
  return {
    ...entry,
    visual: { ...entry.visual, ...authorFields(old, "visual") },
    ...(old.fills ? { fills: old.fills } : {}),
    ...(Object.keys(responsive).length ? { responsive } : {}),
  } as NodeEntry;
}

/** How a slot arranges what it holds (its margin · inset are where it stands itself). */
const INNER_LAYOUT_KEYS: ReadonlySet<string> = new Set([
  "display",
  "flexDirection",
  "flexWrap",
  "alignItems",
  "justifyContent",
  "gap",
  "rowGap",
  "columnGap",
  "gridTemplateColumns",
  "gridTemplateRows",
  "gridTemplateAreas",
  "gridAutoRows",
]);
/**
 * Whether the author arranged the inside of the slot: a direction, an alignment, a gap, tracks of
 * their own at some layer — one the new preset (`slot`) does not write itself. Then the whole inner
 * layout stays, also what a preset wrote of it: their alignment does nothing without the `display`,
 * and a column without its direction is a row.
 */
const arrangedByAuthor = (node: NodeEntry, slot: PresetSlot | undefined) =>
  LAYERS.some((breakpoint) => {
    const held = (breakpoint ? node.responsive?.[breakpoint] : node) ?? {};
    const next = slotLayerCss(slot, breakpoint);
    const own = {
      ...authorFields(node, "visual", breakpoint),
      ...authorFields(node, "layout", breakpoint),
    };
    return [...INNER_LAYOUT_KEYS].some(
      (key) =>
        key in own &&
        !(key in next && sameFields(heldFields(held, key, next[key]!))),
    );
  });

/**
 * A kept slot's writes at one layer: the new preset's place, and of the other keys only those the
 * author did not set — a value still as some preset wrote it (all of that preset's keys for the slot
 * are there) goes. `inner`: whether those keys are cleared · written at all — not on a slot that is
 * itself arranged by a preset, nor written on a node of another kind than the preset's; `arranged`:
 * its inner layout is the author's (`arrangedByAuthor`) — no preset's value of it is cleared.
 */
function rearrangedStyle(
  node: NodeEntry,
  slotName: string,
  slot: PresetSlot | undefined,
  breakpoint: (typeof BREAKPOINTS)[number] | undefined,
  inner: { clear: boolean; write: boolean; arranged: boolean },
): Record<string, string | number> {
  const held = (breakpoint ? node.responsive?.[breakpoint] : node) ?? {};
  const styles = slotLayerCss(slot, breakpoint);
  const gone = new Set(
    presetWritten(held, slotName, breakpoint)
      .filter(
        ({ key, value }) =>
          isPlace(key, value) ||
          (inner.clear && !(inner.arranged && INNER_LAYOUT_KEYS.has(key))),
      )
      .map(({ key }) => key),
  );
  const out = cleared([...SLOT_PLACE_KEYS, ...gone], styles) as Record<
    string,
    string | number
  >;
  for (const [key, value] of Object.entries(styles))
    if (
      isPlace(key, value) ||
      (inner.write &&
        (gone.has(key) ||
          heldFields(held, key, value).every(([now]) => now === undefined)))
    )
      out[key] = value;
    else if (gone.has(key)) out[key] = "";
  return out;
}

/** What a preset slot starts with, as a key: its origin, or its content's origins ("" = nothing). */
const startOf = (slot: PresetSlot) =>
  slot.instanceOf ??
  (slot.content ?? []).map((content) => content.definitionId).join();

/** The nodes in a slot that leave with its content: what a Frame holds, or the origin instance itself. */
function slotNodes(
  reader: CatalogReader,
  slotId: NodeId,
): ReadonlyMap<string, NodeEntry> {
  const inside = new Map<string, NodeEntry>();
  const walk = (id: string) => {
    const entry = reader.getEntry(id);
    if (entry?.kind !== "node" || inside.has(id)) return;
    inside.set(id, entry);
    for (const child of nodeOwnedChildren(entry)) walk(child);
  };
  const slot = reader.getEntry(slotId);
  if (slot?.kind !== "node") return inside;
  if (slot.definitionId === FRAME_DEFINITION) slot.children.forEach(walk);
  else walk(slotId);
  return inside;
}

/**
 * Whether something outside `leaving` points at one of `ids` — an event's target, a condition's
 * state owner, a page's change to it: removing the node would take that along unasked. (The parent,
 * and a page's fill that holds nothing, are no such reference.)
 */
function pointedAt(
  reader: CatalogReader,
  ids: Iterable<string>,
  leaving: ReadonlySet<string>,
  /** What pages fill is moved on its own. */
  exceptFills = false,
): boolean {
  for (const id of ids)
    for (const referrer of reader.referrersOf(id)) {
      if (leaving.has(referrer) || referrer === reader.ownerOf(id)) continue;
      const entry = reader.getEntry(referrer);
      if (!entry) continue;
      if (entry.kind === "interaction" && leaving.has(entry.ownerId)) continue;
      if (
        entry.kind === "node" &&
        !JSON.stringify({
          ...entry,
          descendantOverrides: entry.descendantOverrides.filter(
            (item) =>
              item.kind !== "fillSlot" ||
              (!exceptFills && item.childIds.length > 0),
          ),
        }).includes(JSON.stringify(id))
      )
        continue;
      return true;
    }
  return false;
}

/**
 * A slot's content as text that is the same for two copies: ids by order of appearance, keys sorted,
 * with the interactions its nodes own. The slot's own place and paint are not content. undefined =
 * something outside changes a node in it (a page's override).
 */
function slotContentText(
  reader: CatalogReader,
  slotId: NodeId,
): string | undefined {
  const slot = reader.getEntry(slotId);
  if (slot?.kind !== "node") return undefined;
  const inside = slotNodes(reader, slotId);
  const parts: unknown[] = [];
  for (const [id, entry] of inside) {
    const {
      metadata: { htmlId: _htmlId, ...metadata } = {} as Record<
        string,
        unknown
      >,
      ...rest
    } = entry as NodeEntry & { metadata?: Record<string, unknown> };
    const own: Record<string, unknown> = { ...rest, metadata };
    if (id === slotId)
      for (const key of ["slot", "visual", "layout", "sizing", "responsive"])
        delete own[key];
    parts.push(own);
    for (const referrer of reader.referrersOf(id)) {
      if (inside.has(referrer) || referrer === reader.ownerOf(id)) continue;
      const other = reader.getEntry(referrer);
      if (other?.kind === "interaction" && other.ownerId === id)
        parts.push(other);
      else if (other?.kind === "node") return undefined;
    }
  }
  const sorted = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(sorted)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .filter(([, item]) => item !== undefined)
              .sort(([left], [right]) => (left < right ? -1 : 1))
              .map(([key, item]) => [key, sorted(item)]),
          )
        : value;
  const ids = new Map<string, number>();
  return JSON.stringify(sorted(parts)).replace(
    /project:(?:node|interaction):[^"]+/g,
    (id) => `#${ids.get(id) ?? ids.set(id, ids.size).size - 1}`,
  );
}

/**
 * The slots that hold just what a preset put there (slot node → `startOf`): nobody changed it, and a
 * preset puts the same back. A rearrange treats them as empty — going through presets asks nothing
 * and leaves no parts of an earlier one.
 */
function untouchedSlots(
  graph: CatalogReader,
  rootId: NodeId,
  existing: readonly CatalogLayoutSlot[],
  fills: ReadonlyMap<string, number>,
): ReadonlyMap<NodeId, string> {
  const out = new Map<NodeId, string>();
  const open = existing.filter(
    (slot) =>
      !fills.get(slot.nodeId) &&
      (slot.childCount > 0 || slot.definitionId !== FRAME_DEFINITION),
  );
  for (const preset of Object.values(LAYOUT_PRESETS)) {
    const like = (slot: PresetSlot) =>
      startOf(slot)
        ? open.filter(
            (item) =>
              !out.has(item.nodeId) &&
              item.slotName === slot.name &&
              item.definitionId === (slot.instanceOf ?? FRAME_DEFINITION),
          )
        : [];
    if (!preset.slots.some((slot) => like(slot).length)) continue;
    let count = 0;
    const newId = ((kind: string) =>
      `project:${kind}:preset-start-${count++}`) as NewId;
    const { entries, contentEntries, contentIds } = presetNodes(
      preset.slots,
      newId,
    );
    const stage = stageOver(graph);
    for (const command of [
      insertNodes({
        parent: { kind: "node", id: rootId },
        entries: [...entries, ...contentEntries],
        rootIds: entries.map((entry) => entry.id),
        related: presetInteractions(preset, contentIds, newId),
        newId,
      }),
      ...connectCommands(graph, [...entries, ...contentEntries], newId),
    ])
      stage.apply(command(stage).ops);
    preset.slots.forEach((slot, at) => {
      const found = like(slot);
      if (!found.length) return;
      const start = slotContentText(stage, entries[at]!.id);
      for (const item of found)
        if (start && slotContentText(graph, item.nodeId) === start)
          out.set(item.nodeId, startOf(slot));
    });
  }
  // One something else points at is not the preset's alone — and neither is one that only such a
  // slot points at (a header's button that folds the side panel).
  for (let settled = false; !settled;) {
    settled = true;
    const leaving = new Set(
      [...out.keys()].flatMap((id) => [...slotNodes(graph, id).keys()]),
    );
    for (const id of [...out.keys()])
      // (The slot itself too: its own event or variable is not in what a preset put there.)
      if (pointedAt(graph, [id, ...slotNodes(graph, id).keys()], leaving)) {
        out.delete(id);
        settled = false;
      }
  }
  return out;
}

/** Existing slots against a preset's: which stay (by name), which the preset has no place for. */
function matchSlots(
  graph: CatalogReader,
  rootId: NodeId,
  existing: readonly CatalogLayoutSlot[],
  slots: LayoutPreset["slots"],
  fills: ReadonlyMap<string, number>,
) {
  const untouched = untouchedSlots(graph, rootId, existing, fills);
  const isEmpty = (slot: CatalogLayoutSlot) =>
    untouched.has(slot.nodeId) ||
    (slot.definitionId === FRAME_DEFINITION &&
      !slot.childCount &&
      !fills.get(slot.nodeId) &&
      !pointedAt(graph, [slot.nodeId], new Set()));
  /** Kept slots whose start content gives way to the new preset's. */
  const restart = new Set<string>();
  const kept = new Map<string, CatalogLayoutSlot>();
  const swapped = new Map<NodeId, string>();
  /** Empty slots a new one of the same name takes the place of. */
  const replaced = new Map<string, NodeId>();
  const used = new Set<NodeId>();
  for (const slot of slots) {
    const found = existing.find(
      (item) => item.slotName === slot.name && !used.has(item.nodeId),
    );
    if (!found) continue;
    const definitionId = slot.instanceOf ?? FRAME_DEFINITION;
    if (found.definitionId !== definitionId) {
      // An empty slot gives way to the preset's own part; one with content stays.
      if (isEmpty(found)) {
        replaced.set(slot.name, found.nodeId);
        continue;
      }
      if (
        slot.instanceOf &&
        found.definitionId !== FRAME_DEFINITION &&
        swapsWhole(graph, found.nodeId, slot.instanceOf)
      )
        swapped.set(found.nodeId, slot.instanceOf);
    } else if (
      isEmpty(found) &&
      (untouched.get(found.nodeId) ?? "") !== startOf(slot)
    )
      restart.add(slot.name);
    used.add(found.nodeId);
    kept.set(slot.name, found);
  }
  const outgoing = new Set(replaced.values());
  return {
    kept,
    swapped,
    replaced,
    restart,
    isEmpty,
    /**
     * Whether a slot the preset has no place for stays (unless the author moves its content): it holds
     * something, or the author painted or arranged it. An empty one only styled is not asked about.
     */
    stays: (slot: CatalogLayoutSlot) => {
      if (!isEmpty(slot)) return true;
      const node = graph.getEntry(slot.nodeId);
      return (
        !outgoing.has(slot.nodeId) &&
        node?.kind === "node" &&
        styledByAuthor(node)
      );
    },
    rest: existing.filter((item) => !used.has(item.nodeId)),
  };
}
/** Whether the instance can become the other origin's with every change it holds. */
function swapsWhole(
  graph: CatalogReader,
  id: NodeId,
  definitionId: string,
): boolean {
  try {
    const { report } = planSwapInstance(graph, {
      id,
      definitionId: definitionId as NodeEntry["definitionId"],
    });
    return !report.dropped && !report.movedOut && !report.targetsUnset;
  } catch {
    // (Not swappable there: the author's own stays.)
    return false;
  }
}

/**
 * Whether a slot moves as it is (no longer a slot) instead of only what it holds: an origin
 * instance, or a Frame arranged inside (a preset in it, or the author's own direction · alignment ·
 * grid), painted, or with something of its own — a variable, an
 * event, a condition, data.
 */
function movesWhole(graph: CatalogReader, slot: CatalogLayoutSlot): boolean {
  const node = graph.getEntry(slot.nodeId);
  if (node?.kind !== "node" || slot.definitionId !== FRAME_DEFINITION)
    return true;
  return (
    catalogLayoutSlots(graph, slot.nodeId).length > 0 ||
    styledByAuthor(node) ||
    !!node.binding ||
    "showWhen" in node ||
    pointedAt(graph, [slot.nodeId], new Set(), true)
  );
}

/**
 * A preset's slots and phone container as they fit what stays. An app frame's side column runs under
 * the 56 header (`paddingTop`) and is hidden on a phone, where the header's own menu stands in: true
 * of the preset's parts, not of the author's. With another header, or content of the author's in the
 * column, the column starts below the header; content of the author's stacks on a phone.
 */
function fittedPreset(
  graph: CatalogReader,
  preset: LayoutPreset,
  slots: LayoutPreset["slots"],
  match: ReturnType<typeof matchSlots>,
  /** The preset's slots that take a leftover slot's content (`into`). */
  receiving: ReadonlySet<string>,
): Pick<LayoutPreset, "slots" | "responsiveContainerStyle"> {
  const header = match.kept.get("header");
  const ownHeader = !!header && !isAppHeader(header.definitionId);
  let stack = false;
  const fitted = slots.map((slot) => {
    const held = match.kept.get(slot.name);
    const node = held && graph.getEntry(held.nodeId);
    const own =
      (!!held &&
        held.definitionId === FRAME_DEFINITION &&
        !match.isEmpty(held)) ||
      (receiving.has(slot.name) && !slot.instanceOf);
    let next = slot;
    if (own && slot.responsiveStyle?.mobile?.display === "none") {
      stack = true;
      next = {
        ...next,
        responsiveStyle: { ...slot.responsiveStyle, mobile: { width: "100%" } },
      };
    }
    const style = slot.defaultStyle;
    // A part kept where the preset has a Frame fills its grid area: its own width (a side panel's
    // 240) is not the preset's track.
    if (
      held &&
      held.definitionId !== FRAME_DEFINITION &&
      !slot.instanceOf &&
      style?.gridColumnStart !== undefined &&
      style.width === undefined
    )
      return { ...next, defaultStyle: { ...style, width: "100%" } };
    if (style?.position !== "sticky" || style.paddingTop === undefined)
      return next;
    const padded =
      node?.kind === "node" &&
      heldFields(node, "paddingTop", style.paddingTop as number).some(
        ([now]) => now !== undefined,
      ) &&
      !presetWritten(node, slot.name, undefined).some(
        ({ key }) => key === "paddingTop",
      );
    if (!ownHeader && !own && !padded) return next;
    const {
      position: _position,
      top: _top,
      zIndex: _zIndex,
      height: _height,
      paddingTop: _paddingTop,
      alignSelf: _alignSelf,
      ...rest
    } = style;
    return {
      ...next,
      defaultStyle: {
        ...rest,
        gridRowStart: slots.find((item) => item.name === "header")?.defaultStyle
          ?.gridRowEnd,
      },
    };
  });
  return {
    slots: fitted,
    responsiveContainerStyle: stack
      ? {
          ...preset.responsiveContainerStyle,
          mobile: { display: "flex", flexDirection: "column" },
        }
      : preset.responsiveContainerStyle,
  };
}

type PresetFrame = Pick<
  LayoutPreset,
  "slots" | "containerStyle" | "responsiveContainerStyle"
>;
const trackList = (value: unknown) => gridTrackTokens(String(value ?? ""));
const areaRows = (value: unknown) =>
  [...String(value ?? "").matchAll(/"([^"]*)"/g)].map((row) => row[1]!);

/**
 * What runs across a frame, by where: over everything, under the preset's header, over its footer, right
 * under `main` beside a side column as high as the screen (App frame), last.
 */
interface AcrossNodes {
  top: NodeId[];
  underHeader: NodeId[];
  overFooter: NodeId[];
  underMain: NodeId[];
  end: NodeId[];
}
/** The content slot: `main`, or the `section` it is inside a layout that has its `main` (List-Detail has both). */
const mainOf = <T extends { name: string }>(slots: readonly T[]) =>
  slots.find(({ name }) => name === "main") ??
  slots.find(({ name }) => name === "section");
/** The side columns as high as the screen (an app frame's): what comes after them is under the page. */
function tallSides(slots: readonly PresetSlot[]): PresetSlot[] {
  const main = mainOf(slots);
  return slots.filter(
    ({ defaultStyle }) =>
      main &&
      defaultStyle?.position === "sticky" &&
      (Number(defaultStyle.gridColumnEnd) <=
        Number(main.defaultStyle?.gridColumnStart) ||
        Number(defaultStyle.gridColumnStart) >=
          Number(main.defaultStyle?.gridColumnEnd)),
  );
}
/**
 * The columns free at a row line `slot` ends or starts at (`[start, end]` lines): those no other slot
 * runs through there — all of them under a header of its own row, the ones beside a side column that
 * runs the full height (App frame · Dashboard). undefined = `slot` or `main` is not over them.
 */
function freeColumns(
  slots: readonly PresetSlot[],
  slot: PresetSlot | undefined,
  line: unknown,
  columns: number,
): readonly [number, number] | undefined {
  const main = mainOf(slots);
  if (!slot || !main) return undefined;
  const span = ({ defaultStyle }: PresetSlot) =>
    [
      Number(defaultStyle?.gridColumnStart),
      Number(defaultStyle?.gridColumnEnd),
    ] as const;
  const [mainStart, mainEnd] = span(main);
  let [start, end] = [1, columns + 1];
  for (const other of slots) {
    if (
      Number(other.defaultStyle?.gridRowStart) >= Number(line) ||
      Number(other.defaultStyle?.gridRowEnd) <= Number(line)
    )
      continue;
    const [from, to] = span(other);
    if (to <= mainStart) start = Math.max(start, to);
    else if (from >= mainEnd) end = Math.min(end, from);
    else return undefined;
  }
  const [from, to] = span(slot);
  return from <= start && to >= end ? [start, end] : undefined;
}

/**
 * A preset's frame with what else stays in it: the slots kept as areas of their own (`areas`) and what
 * stands in the container and is no slot. In a row each would be one more column — a kept App header
 * left `main` 610 of 1920, a Heading (as wide as its container) left it nothing — and in a grid each
 * went into the first column. So a row becomes the same columns as a grid, and each of these gets a
 * row across it (an area that is no header or footer is one more column of a row, and on a tablet a row
 * under the preset's columns).
 *
 * What stood before `main` stays above it, what stood after it below; a preset's own header and footer
 * stay outermost (beside a side column that runs past them, in the columns it leaves free). `order` is the container's children in that order — a
 * phone stacks them by it. Returns the places by node; nothing to place: the preset as it is.
 */
function withBands(
  graph: CatalogReader,
  preset: PresetFrame,
  root: NodeEntry,
  existing: readonly CatalogLayoutSlot[],
  areas: readonly CatalogLayoutSlot[],
): PresetFrame & {
  places: ReadonlyMap<NodeId, PresetSlot>;
  /** Node ids, and the preset's slots by name. */
  order?: readonly (NodeId | { slot: string })[];
  loose: readonly NodeId[];
} {
  const places = new Map<NodeId, PresetSlot>();
  const loose = looseNodes(graph, root, existing);
  const container = preset.containerStyle ?? {};
  const isRow =
    container.display === "flex" && container.flexDirection === "row";
  const isBand = ({ slotName }: CatalogLayoutSlot) =>
    slotName === "header" || slotName === "footer";
  const indexOf = (name: string) =>
    root.children.findIndex((id) =>
      existing.some((slot) => slot.nodeId === id && slot.slotName === name),
    );
  // (Without a `main` nothing has been arranged yet: the slots come after what is there.)
  const main = indexOf("main") < 0 ? indexOf("section") : indexOf("main");
  const [oldHeader, oldFooter] = [indexOf("header"), indexOf("footer")];
  // (In a column the children's order is the place.)
  if (container.display === "flex" && !isRow && loose.length)
    return {
      ...preset,
      places,
      loose,
      order: columnOrder(
        root.children,
        { main, header: oldHeader },
        preset.slots,
        loose,
        areas,
      ),
    };
  if (
    isRow
      ? !loose.length && !areas.length
      : container.display !== "grid" || (!loose.length && !areas.length)
  )
    return { ...preset, places, loose };

  let { slots, containerStyle } = preset;
  let responsive = preset.responsiveContainerStyle as
    ResponsiveStyleSet | undefined;
  const others = areas.filter((item) => !isBand(item));
  if (isRow) {
    const tracks: string[] = [];
    const column = () => ({
      gridColumnStart: `${tracks.length}`,
      gridColumnEnd: `${tracks.length + 1}`,
      gridRowStart: "1",
      gridRowEnd: "2",
    });
    slots = slots.map((slot) => {
      const width = slot.defaultStyle?.width;
      const share = typeof width === "string" && width.endsWith("%");
      tracks.push(slot.defaultStyle?.flex ? "1fr" : share ? width : "auto");
      return {
        ...slot,
        defaultStyle: {
          ...slot.defaultStyle,
          ...(share ? { width: "100%" } : {}),
          ...column(),
        },
      };
    });
    const ownTracks = [...tracks];
    others.forEach((item, at) => {
      const share = columnShare(graph, root, item.nodeId);
      tracks.push(share ?? "auto");
      places.set(item.nodeId, {
        name: item.slotName,
        required: false,
        defaultStyle: { ...(share ? { width: "100%" } : {}), ...column() },
        responsiveStyle: {
          tablet: {
            width: "100%",
            gridColumnStart: "1",
            gridColumnEnd: `${ownTracks.length + 1}`,
            gridRowStart: `${at + 2}`,
            gridRowEnd: `${at + 3}`,
          },
        },
      });
    });
    const { flexDirection: _row, ...rest } = container;
    containerStyle = {
      ...rest,
      display: "grid",
      gridTemplateColumns: tracks.join(" "),
      gridTemplateRows: "1fr",
    };
    responsive = Object.fromEntries(
      Object.entries(responsive ?? {}).map(([breakpoint, styles]) => [
        breakpoint,
        styles?.flexDirection ? { ...styles, display: "flex" } : styles,
      ]),
    ) as ResponsiveStyleSet;
    // The columns of the areas do not fit beside the preset's own on a tablet: a row each, under them.
    if (others.length)
      responsive = {
        ...responsive,
        tablet: {
          ...responsive.tablet,
          gridTemplateColumns: ownTracks.join(" "),
          gridTemplateRows: ["1fr", ...others.map(() => "auto")].join(" "),
        },
      };
  }
  const base = containerStyle!;

  const columns = trackList(base.gridTemplateColumns).length;
  const named = (name: string) => slots.find((slot) => slot.name === name);
  const headerLine = named("header")?.defaultStyle?.gridRowEnd;
  const footerLine = named("footer")?.defaultStyle?.gridRowStart;
  const underHeader = freeColumns(slots, named("header"), headerLine, columns);
  const overFooter = freeColumns(slots, named("footer"), footerLine, columns);
  const tall = isRow ? [] : tallSides(slots);
  const mainStart = Number(mainOf(slots)?.defaultStyle?.gridColumnStart);
  /** The columns the tall side columns leave. */
  const underMain = tall.length
    ? tall.reduce<readonly [number, number]>(
        ([start, end], { defaultStyle }) => {
          const [from, to] = [
            Number(defaultStyle?.gridColumnStart),
            Number(defaultStyle?.gridColumnEnd),
          ];
          return to <= mainStart
            ? [Math.max(start, to), end]
            : [start, Math.min(end, from)];
        },
        [1, columns + 1],
      )
    : undefined;
  const across: AcrossNodes = {
    top: [],
    underHeader: [],
    overFooter: [],
    underMain: [],
    end: [],
  };
  if (!isRow)
    for (const { nodeId } of others)
      across[overFooter ? "overFooter" : "end"].push(nodeId);
  const bandAreas = new Map(
    areas.filter(isBand).map((item) => [item.nodeId, item.slotName]),
  );
  // (A slot inside something else is not among the children.)
  const queue = [
    ...root.children,
    ...[...bandAreas.keys()].filter((id) => !root.children.includes(id)),
  ];
  queue.forEach((id, at) => {
    const band = bandAreas.get(id);
    if (band) across[band === "header" ? "top" : "end"].push(id);
    else if (!loose.includes(id)) return;
    else if (main < 0 || at < main)
      across[underHeader && at > oldHeader ? "underHeader" : "top"].push(id);
    else
      across[
        overFooter && (oldFooter < 0 || at < oldFooter)
          ? "overFooter"
          : underMain && !across.end.length
            ? "underMain"
            : "end"
      ].push(id);
  });

  /** The line of a header or footer at a layer: a tablet may have rows between it and `main`. */
  const lineAt = (
    name: string,
    key: "gridRowStart" | "gridRowEnd",
    at: Layer,
  ) =>
    Number(
      (at && named(name)?.responsiveStyle?.[at]?.[key]) ??
        named(name)?.defaultStyle?.[key],
    );
  /** Each one with the line it goes in at, in a layer (`at`) of `rows` rows. */
  const inserts = (rows: number, at: Layer) => [
    ...across.top.map((id) => ({ id, line: 1 })),
    ...across.underHeader.map((id) => ({
      id,
      line: lineAt("header", "gridRowEnd", at),
    })),
    ...across.overFooter.map((id) => ({
      id,
      line: lineAt("footer", "gridRowStart", at),
    })),
    ...across.underMain.map((id) => ({ id, line: rows + 1 })),
    ...across.end.map((id) => ({ id, line: rows + 1 })),
  ];
  const rowsOf = (styles: CSSProperties) =>
    trackList(styles.gridTemplateRows).length;
  const withRows = (
    list: readonly string[],
    row: string,
    rows: number,
    at: Layer,
  ) => {
    const out = [...list];
    for (const { line } of inserts(rows, at).reverse())
      out.splice(line - 1, 0, row);
    return out;
  };
  const banded = <T extends CSSProperties | undefined>(
    styles: T,
    at?: Layer,
  ): T => {
    if (!styles) return styles;
    const rows = trackList(styles.gridTemplateRows);
    const areaNames = areaRows(styles.gridTemplateAreas);
    return {
      ...styles,
      ...(rows.length
        ? {
            gridTemplateRows: withRows(rows, "auto", rows.length, at).join(" "),
          }
        : {}),
      ...(areaNames.length
        ? {
            gridTemplateAreas: withRows(
              areaNames,
              trackList(areaNames[0])
                .map(() => ".")
                .join(" "),
              areaNames.length,
              at,
            )
              .map((row) => `"${row}"`)
              .join(" "),
          }
        : {}),
    };
  };
  const shifted = <T extends CSSProperties | undefined>(
    styles: T,
    at?: Layer,
  ): T => {
    if (!styles) return styles;
    const lines = inserts(Infinity, at).map(({ line }) => line);
    const shift = (value: unknown, before: (line: number) => boolean) =>
      `${Number(value) + lines.filter(before).length}`;
    const { gridRowStart: start, gridRowEnd: end } = styles;
    return {
      ...styles,
      ...(start === undefined
        ? {}
        : { gridRowStart: shift(start, (line) => line <= Number(start)) }),
      ...(end === undefined
        ? {}
        : { gridRowEnd: shift(end, (line) => line < Number(end)) }),
    };
  };
  const eachLayer = (
    set: ResponsiveStyleSet | undefined,
    change: (
      styles: CSSProperties | undefined,
      at: Layer,
    ) => CSSProperties | undefined,
  ) =>
    set &&
    (Object.fromEntries(
      Object.entries(set).map(([breakpoint, styles]) => [
        breakpoint,
        change(styles as CSSProperties | undefined, breakpoint as Layer),
      ]),
    ) as ResponsiveStyleSet);
  const shiftedSlot = (slot: PresetSlot): PresetSlot => ({
    ...slot,
    defaultStyle: {
      ...shifted(slot.defaultStyle),
      // (It runs on beside what stands under `main`.)
      ...(tall.includes(slot) && across.underMain.length
        ? {
            gridRowEnd: `${Number(shifted(slot.defaultStyle)!.gridRowEnd) + across.underMain.length}`,
          }
        : {}),
    },
    ...(slot.responsiveStyle
      ? { responsiveStyle: eachLayer(slot.responsiveStyle, shifted) }
      : {}),
  });
  for (const [id, place] of places) places.set(id, shiftedSlot(place));

  /** Its place at one layer: every free column, its row counted in that layer's tracks. */
  const acrossPlace = (styles: CSSProperties, at: number, width?: Layer) => {
    const { id, line } = inserts(rowsOf(styles), width)[at]!;
    const row = line + at;
    const last = trackList(styles.gridTemplateColumns).length + 1;
    const [start, end] = (across.underHeader.includes(id)
      ? underHeader
      : across.overFooter.includes(id)
        ? overFooter
        : across.underMain.includes(id)
          ? underMain
          : undefined) ?? [1, last];
    return {
      gridColumnStart: `${start}`,
      // (The last line is the layer's own.)
      gridColumnEnd: `${end === columns + 1 ? last : end}`,
      gridRowStart: `${row}`,
      gridRowEnd: `${row + 1}`,
    };
  };
  inserts(0, undefined).forEach(({ id }, at) =>
    places.set(id, {
      name: areas.find((item) => item.nodeId === id)?.slotName ?? "",
      required: false,
      defaultStyle: acrossPlace(base, at),
      responsiveStyle: Object.fromEntries(
        Object.entries(responsive ?? {})
          .filter(
            ([, styles]) =>
              styles?.gridTemplateColumns || styles?.gridTemplateRows,
          )
          .map(([breakpoint, styles]) => [
            breakpoint,
            acrossPlace(
              { ...base, ...styles } as CSSProperties,
              at,
              breakpoint as Layer,
            ),
          ]),
      ) as ResponsiveStyleSet,
    }),
  );
  return {
    slots: slots.map(shiftedSlot),
    containerStyle: banded(containerStyle),
    responsiveContainerStyle: eachLayer(responsive, banded),
    places,
    loose,
    order: [
      ...across.top,
      ...slots.flatMap(({ name }) => [
        ...(name === "footer" ? across.overFooter : []),
        { slot: name },
        ...(name === "header" ? across.underHeader : []),
      ]),
      ...(isRow ? others.map((item) => item.nodeId) : []),
      ...across.underMain,
      ...across.end,
    ],
  };
}

/**
 * The share of a row's width (`33%`) a slot standing in the container has: its own width in a row, its
 * column's track where `withBands` made the row a grid (the slot fills the column there).
 */
function columnShare(
  graph: CatalogReader,
  root: NodeEntry,
  id: NodeId,
): string | undefined {
  const node = graph.getEntry(id);
  if (node?.kind !== "node") return undefined;
  const held = layoutAt(root, undefined);
  const width =
    held.display === "grid"
      ? trackList(held.gridTemplateColumns)[
          Number(layoutAt(node, undefined).gridColumnStart) - 1
        ]
      : (catalogAuthoredValues(node.visual) as Record<string, unknown>).width;
  return typeof width === "string" && width.endsWith("%") ? width : undefined;
}

/**
 * A column's children with what is no slot on the side of `main` it stood on: before it above — under
 * the preset's header when it stood under one — after it below. Areas kept as before: a header first,
 * the others after the slots.
 */
function columnOrder(
  children: readonly NodeId[],
  /** Where the old `main` and header stand among them (−1: none). */
  old: { main: number; header: number },
  slots: readonly PresetSlot[],
  loose: readonly NodeId[],
  areas: readonly CatalogLayoutSlot[],
): (NodeId | { slot: string })[] {
  const { main } = old;
  const header = slots.some(({ name }) => name === "header")
    ? old.header
    : Infinity;
  const kept = new Map(areas.map((item) => [item.nodeId, item.slotName]));
  const [top, underHeader, between, end]: NodeId[][] = [[], [], [], []];
  children.forEach((id, at) => {
    const before = main < 0 || at < main;
    if (kept.get(id) === "header") top.push(id);
    else if (kept.has(id)) (before ? between : end).push(id);
    else if (loose.includes(id))
      (before ? (at > header ? underHeader : top) : end).push(id);
  });
  return [
    ...top,
    ...slots.flatMap(({ name }) => [
      { slot: name },
      ...(name === "header" ? underHeader : []),
    ]),
    ...between,
    ...end,
  ];
}

const GRID_LINES = [
  "gridColumnStart",
  "gridColumnEnd",
  "gridRowStart",
  "gridRowEnd",
] as const;

/** An area `withBands` gave a row of its own on a tablet, under a row preset's columns (no preset writes this). */
const isTabletRow = (node: NodeEntry) =>
  sameFields(heldFields(node.responsive?.tablet ?? {}, "width", "100%"));

/** What stands in the container beside its slots, in flow. */
function looseNodes(
  graph: CatalogReader,
  root: NodeEntry,
  existing: readonly CatalogLayoutSlot[],
): NodeId[] {
  const slotted = new Set(existing.map((slot) => slot.nodeId));
  return root.children.filter((id) => {
    const node = graph.getEntry(id);
    if (slotted.has(id) || node?.kind !== "node") return false;
    const position = catalogAuthoredValues(node.layout).position;
    return position !== "absolute" && position !== "fixed";
  });
}

/** The grid lines of what is no slot: its new place, or none where an earlier preset gave it all four. */
function looseCommands(
  graph: CatalogReader,
  ids: readonly NodeId[],
  places: ReadonlyMap<NodeId, PresetSlot>,
): CatalogCommand[] {
  return ids.flatMap((id) => {
    const node = graph.getEntry(id);
    if (node?.kind !== "node") return [];
    return LAYERS.flatMap((breakpoint) => {
      const held = catalogAuthoredValues(
        (breakpoint ? node.responsive?.[breakpoint]?.layout : node.layout) ??
          {},
      ) as Record<string, unknown>;
      const place = slotLayerCss(places.get(id), breakpoint);
      const placed = GRID_LINES.every((key) => held[key] !== undefined);
      if (!Object.keys(place).length && !placed) return [];
      return [
        setFields({
          targets: [{ kind: "node", id }],
          ...(breakpoint ? { breakpoint } : {}),
          ...catalogStyleWritesOf({ ...cleared(GRID_LINES, place), ...place }),
        } as Parameters<typeof setFields>[0]),
      ];
    });
  });
}

/** A slot with content the preset has no place for, and the preset's slots that can take it. */
export interface CatalogPresetLeftover {
  nodeId: NodeId;
  slotName: string;
  /** What it holds: the layout's own children and what pages put there. */
  itemCount: number;
  /** The layout itself has content in it · a page fills it: the two hide each other in one slot. */
  own: boolean;
  filled: boolean;
  targets: readonly string[];
}

/**
 * What a rearrange has to ask: each slot with content that the preset does not have. It stays as an
 * area of its own unless the author picks one of `targets`. A target is offered only when nothing
 * gets hidden there — a page's fill stands in for the slot's own children (`layoutSlotFills`).
 */
export function catalogPresetLeftovers(
  graph: CatalogReader,
  input: { rootId: NodeId; presetKey: string },
): CatalogPresetLeftover[] {
  const preset = LAYOUT_PRESETS[input.presetKey];
  const where = layoutContainerOf(graph, input.rootId);
  if (!preset || !where) return [];
  const slots = presetSlotsFor(
    preset,
    !where.isRoot &&
      layoutHasOtherMain(graph, where.definitionId, input.rootId),
  );
  const fills = layoutSlotFills(graph, where.definitionId);
  const { kept, rest, restart, isEmpty } = matchSlots(
    graph,
    input.rootId,
    catalogLayoutSlots(graph, input.rootId),
    slots,
    fills,
  );
  return rest
    .filter((slot) => !isEmpty(slot))
    .map((slot) => {
      const whole = movesWhole(graph, slot);
      const own = whole || slot.childCount > 0;
      const filled = fills.has(slot.nodeId);
      return {
        nodeId: slot.nodeId,
        slotName: slot.slotName,
        // (An origin instance is itself the content.)
        itemCount:
          slot.childCount +
          (fills.get(slot.nodeId) ?? 0) +
          (slot.definitionId === FRAME_DEFINITION ? 0 : 1),
        own,
        filled,
        // (Moved whole, it would be hidden by what the page has in it.)
        targets: (whole && filled ? [] : slots).flatMap((target) => {
          const held = kept.get(target.name);
          const definitionId =
            held?.definitionId ?? target.instanceOf ?? FRAME_DEFINITION;
          if (definitionId !== FRAME_DEFINITION) return [];
          const taken = !!held && fills.has(held.nodeId);
          const holds =
            held && !restart.has(target.name)
              ? held.childCount
              : target.content?.length;
          return (own && taken) || (filled && holds) ? [] : [target.name];
        }),
      };
    });
}

export function catalogLayoutPresetCommand(
  graph: CatalogGraph,
  input: {
    rootId: NodeId;
    presetKey: string;
    mode: "rearrange" | "replace" | "merge";
    newId: NewId;
    /** Rearrange: leftover slot → the preset slot its content moves to (absent = it stays an area). */
    into?: Readonly<Record<string, string>>;
  },
): CatalogCommand | undefined {
  const preset = LAYOUT_PRESETS[input.presetKey];
  if (!preset) return undefined;
  // The layout this container is in (`ownerOf` is only the parent — for a slot inside a slot it is
  // a template node), and whether it is the whole frame or a content area inside it.
  const where = layoutContainerOf(graph, input.rootId);
  if (!where) return undefined;
  if (!where.isRoot && preset.scope !== "content") return undefined;
  const existing = catalogLayoutSlots(graph, input.rootId);
  const names = new Set(existing.map((slot) => slot.slotName));
  const otherMain =
    !where.isRoot &&
    layoutHasOtherMain(graph, where.definitionId, input.rootId);
  const ownSlots = presetSlotsFor(preset, otherMain);
  const rearrange = input.mode === "rearrange";
  const fills = layoutSlotFills(graph, where.definitionId);
  const match = rearrange
    ? matchSlots(graph, input.rootId, existing, ownSlots, fills)
    : undefined;
  const fitted: PresetFrame = {
    containerStyle: preset.containerStyle,
    ...(match
      ? fittedPreset(
          graph,
          preset,
          ownSlots,
          match,
          new Set(
            match.rest.flatMap((slot) => input.into?.[slot.nodeId] ?? []),
          ),
        )
      : {
          slots: ownSlots,
          responsiveContainerStyle: preset.responsiveContainerStyle,
        }),
  };
  const rootNode = graph.getEntry(input.rootId);
  if (rootNode?.kind !== "node") return undefined;
  // (Merge adds slots beside what is there and places nothing else.)
  const {
    slots: presetSlots,
    containerStyle,
    responsiveContainerStyle,
    places,
    order,
    loose,
  } = input.mode === "merge"
    ? { ...fitted, places: new Map(), order: undefined, loose: [] }
    : withBands(
        graph,
        fitted,
        rootNode,
        existing,
        (match?.rest ?? []).filter(
          (slot) =>
            match!.stays(slot) &&
            !ownSlots.some((own) => own.name === input.into?.[slot.nodeId]),
        ),
      );
  const slots = match
    ? presetSlots.filter((slot) => !match.kept.has(slot.name))
    : input.mode === "merge"
      ? presetSlots.filter((slot) => !names.has(slot.name))
      : presetSlots;
  if (!slots.length && !rearrange) return undefined;
  const root = { kind: "node" as const, id: input.rootId };
  const commands: CatalogCommand[] = [];

  commands.push(...looseCommands(graph, loose, places));
  const container = presetContainer({ containerStyle });
  commands.push(
    setFields({
      targets: [root],
      ...catalogStyleWritesOf({
        ...cleared(OWNED_CONTAINER_KEYS, container),
        ...clearedSurface(
          rootNode,
          container,
          // (No slots: no preset has been applied here.)
          rearrange
            ? // (Slots kept from other presets hide which one painted it: any whose whole surface is there.)
              Object.keys(LAYOUT_PRESETS)
            : existing.length
              ? presetsWithSlots(
                  existing,
                  where.isRoot ? undefined : { otherMain },
                )
              : [],
        ),
        ...container,
      }),
    } as Parameters<typeof setFields>[0]),
  );
  const responsive = responsiveContainerStyle as ResponsiveStyleSet | undefined;
  for (const breakpoint of BREAKPOINTS) {
    const styles = presetCss(responsive?.[breakpoint]);
    const writes = {
      ...cleared(PRESET_RESPONSIVE_OWNED_KEYS, styles),
      ...styles,
    };
    commands.push(
      setFields({
        targets: [root],
        breakpoint,
        ...catalogStyleWritesOf(writes),
      } as Parameters<typeof setFields>[0]),
    );
  }

  const {
    entries: made,
    contentEntries,
    contentIds,
  } = presetNodes(slots, input.newId);
  const entries = made.map((entry) => {
    const id = match?.replaced.get(entry.slot!.name);
    const old = id && graph.getEntry(id);
    return old && old.kind === "node" ? withAuthorPaint(entry, old) : entry;
  });
  // A kept slot that is empty starts with the preset's content, as a new one does.
  const filled = [...(match?.kept ?? [])].flatMap(([name, slot]) => {
    if (!match!.restart.has(name)) return [];
    const nodes = presetContent(
      presetSlots.find((item) => item.name === name)!,
      input.newId,
    );
    for (const { key, entry } of nodes) contentIds.set(key, entry.id);
    return nodes.length ? [{ slotId: slot.nodeId, nodes }] : [];
  });
  if (rearrange)
    // A control whose target was not made (its slot kept the author's content) would do nothing.
    for (const wire of preset.wires ?? [])
      if (!contentIds.has(wire.target)) {
        const id = contentIds.get(wire.from);
        contentIds.delete(wire.from);
        const at = contentEntries.findIndex((entry) => entry.id === id);
        if (at >= 0) contentEntries.splice(at, 1);
        for (const entry of entries)
          entry.children = entry.children.filter((child) => child !== id);
        for (const item of filled)
          item.nodes = item.nodes.filter(({ entry }) => entry.id !== id);
      }
  const related = presetInteractions(preset, contentIds, input.newId);
  const outdated = [...(match?.restart ?? [])].flatMap((name) => {
    const node = graph.getEntry(match!.kept.get(name)!.nodeId);
    return node?.kind === "node" ? node.children : [];
  });
  if (outdated.length)
    commands.push(
      removeTargets({ targets: outdated.map((id) => ({ kind: "node", id })) }),
    );
  for (const { slotId, nodes } of filled)
    if (nodes.length)
      commands.push(
        insertNodes({
          parent: { kind: "node", id: slotId },
          entries: nodes.map(({ entry }) => entry),
          rootIds: nodes.map(({ entry }) => entry.id),
          newId: input.newId,
        }),
      );
  // (Last: `related` may point into the kept slots' new content.)
  if (entries.length || related.length)
    commands.push(
      insertNodes({
        parent: root,
        entries: [...entries, ...contentEntries],
        rootIds: entries.map((entry) => entry.id),
        related,
        newId: input.newId,
      }),
    );
  commands.push(
    ...connectCommands(
      graph,
      [
        ...entries,
        ...contentEntries,
        ...filled.flatMap(({ nodes }) => nodes.map((node) => node.entry)),
      ],
      input.newId,
    ),
  );
  const added = new Map(slots.map((slot, at) => [slot.name, entries[at]!.id]));
  if (match)
    commands.push(
      ...rearrangeCommands(graph, {
        root,
        definitionId: where.definitionId,
        presetSlots,
        places,
        order,
        match,
        added,
        into: input.into ?? {},
        newId: input.newId,
      }),
    );
  // The new slots first: what pages put in the old ones moves over before those are removed.
  if (input.mode === "replace" && existing.length) {
    const from = existing.map((slot) => slot.nodeId);
    commands.push(
      moveLayoutContent({
        definitionId: where.definitionId,
        from,
        to: entries.map((entry) => entry.id),
      }),
      removeTargets({
        targets: from.map((id) => ({ kind: "node" as const, id })),
      }),
    );
  }
  if (input.mode === "replace" && order)
    commands.push(orderCommand(root, order, added, input.newId));
  if (input.mode !== "merge") commands.push(mainHeight(input.rootId, graph));
  // The body stays selected (its Slots list shows the result); the new slots are not selected.
  return () => {
    const plan = composeCommands(graph, "Apply layout preset", commands);
    return { label: plan.label, ops: plan.ops };
  };
}

/**
 * The container's children in `order`. What it does not name (placed over the page) stays after the
 * child it stood after — it is painted over the same ones as before.
 */
function orderedChildren(
  reader: CatalogReader,
  parentId: NodeId,
  order: readonly (NodeId | { slot: string })[],
  slotIds: ReadonlyMap<string, NodeId>,
): NodeId[] {
  const ids = order.flatMap(
    (item) => (typeof item === "string" ? item : slotIds.get(item.slot)) ?? [],
  );
  const now = reader.getEntry(parentId);
  const children = now?.kind === "node" ? now.children : [];
  children.forEach((id, at) => {
    if (ids.includes(id)) return;
    ids.splice(at ? ids.indexOf(children[at - 1]!) + 1 : 0, 0, id);
  });
  return ids;
}
function orderCommand(
  parent: { kind: "node"; id: NodeId },
  order: readonly (NodeId | { slot: string })[],
  slotIds: ReadonlyMap<string, NodeId>,
  newId: NewId,
): CatalogCommand {
  return (reader) =>
    moveNodes({
      ids: orderedChildren(reader, parent.id, order, slotIds),
      parent,
      newId,
      asWritten: true,
    })(reader);
}

/**
 * The rearrange part of a preset step, after its new slots are in: leftover slots (content moved
 * where the author said, else an area of its own; an empty one goes), the kept slots' place, and
 * the order — the preset's slots as it lists them, then the areas left over (a header before them, a
 * footer last).
 */
function rearrangeCommands(
  graph: CatalogReader,
  input: {
    root: { kind: "node"; id: NodeId };
    definitionId: Parameters<typeof layoutSlotFills>[1];
    presetSlots: LayoutPreset["slots"];
    /** The areas' places beside a header or footer that runs across (`withBands`). */
    places: ReadonlyMap<NodeId, PresetSlot>;
    /** The children's order when something runs across (`withBands`). */
    order: ReturnType<typeof withBands>["order"];
    match: ReturnType<typeof matchSlots>;
    added: ReadonlyMap<string, NodeId>;
    into: Readonly<Record<string, string>>;
    newId: NewId;
  },
): CatalogCommand[] {
  const { root, presetSlots, match, newId } = input;
  const commands: CatalogCommand[] = [];
  const slotId = (name: string | undefined) =>
    name === undefined
      ? undefined
      : (match.kept.get(name)?.nodeId ?? input.added.get(name));
  const place = (
    item: CatalogLayoutSlot,
    slot: PresetSlot | undefined,
    inner: { clear: boolean; write: boolean },
    area = false,
  ) => {
    const node = graph.getEntry(item.nodeId);
    if (node?.kind !== "node") return;
    const arranged = arrangedByAuthor(node, slot);
    for (const breakpoint of LAYERS) {
      const styles = rearrangedStyle(node, item.slotName, slot, breakpoint, {
        ...inner,
        arranged,
      });
      if (area) {
        // An area of its own keeps its width — but one across the frame fills it, as one whose share
        // of a row is its column's (`columnShare`) — and never folds to nothing beside a filling slot.
        if (
          slot?.defaultStyle?.gridColumnStart !== "1" &&
          slotLayerCss(slot, breakpoint).width === undefined &&
          // (`100%` on a tablet: the row it had under a row preset's columns — `withBands`.)
          !(breakpoint === "tablet" && isTabletRow(node))
        )
          delete styles.width;
        if (!breakpoint && item.definitionId === FRAME_DEFINITION) {
          styles.minWidth = EMPTY_SLOT_MIN_HEIGHT;
          styles.minHeight = EMPTY_SLOT_MIN_HEIGHT;
        }
      }
      // (The height the author gave the content area stays its height in the new preset.)
      if (slot && slot === mainOf(presetSlots))
        for (const key of ["height", "minHeight"] as const)
          if (
            key === "height"
              ? sizeAt(node, breakpoint, key) !== undefined
              : ownMinHeight(node, breakpoint)
          )
            delete styles[key];
      commands.push(
        setFields({
          targets: [{ kind: "node", id: item.nodeId }],
          ...(breakpoint ? { breakpoint } : {}),
          ...catalogStyleWritesOf(styles),
        } as Parameters<typeof setFields>[0]),
      );
    }
  };
  // A slot a preset is applied in keeps its own layout and paint.
  const arranged = (id: NodeId) => catalogLayoutSlots(graph, id).length > 0;

  const moved = new Map<NodeId, NodeId>();
  const emptied: NodeId[] = [];
  const areas: CatalogLayoutSlot[] = [];
  for (const item of match.rest) {
    const target = slotId(input.into[item.nodeId]);
    if (target) moved.set(item.nodeId, target);
    else if (!match.stays(item)) emptied.push(item.nodeId);
    else {
      areas.push(item);
      // (Only its style is the author's: what the preset put in it goes, as in a slot that is kept.)
      const node = graph.getEntry(item.nodeId);
      if (
        item.definitionId === FRAME_DEFINITION &&
        match.isEmpty(item) &&
        node?.kind === "node"
      )
        emptied.push(...node.children);
      place(
        item,
        input.places.get(item.nodeId),
        { clear: !arranged(item.nodeId), write: false },
        true,
      );
    }
  }
  if (moved.size)
    commands.push(
      moveLayoutContent({
        definitionId: input.definitionId,
        from: [...moved.keys()],
        to: [...moved.values()],
        into: moved,
      }),
    );
  for (const [id, target] of moved) {
    const item = match.rest.find((slot) => slot.nodeId === id)!;
    const node = graph.getEntry(id);
    if (node?.kind !== "node") continue;
    const parent = { kind: "node" as const, id: target };
    if (!movesWhole(graph, item)) {
      if (node.children.length)
        commands.push(moveNodes({ ids: node.children, parent, newId }));
      emptied.push(id);
    } else {
      // It is itself the content: it moves, no longer a slot.
      place(item, undefined, { clear: !arranged(id), write: false });
      commands.push(
        setSlotDeclaration({ id }),
        moveNodes({ ids: [id], parent, newId }),
      );
    }
  }
  if (emptied.length)
    commands.push(
      removeTargets({
        targets: emptied.map((id) => ({ kind: "node" as const, id })),
      }),
    );
  for (const slot of presetSlots) {
    const item = match.kept.get(slot.name);
    if (!item) continue;
    const swapTo = match.swapped.get(item.nodeId);
    if (swapTo)
      commands.push(
        swapInstance({
          id: item.nodeId,
          definitionId: swapTo as NodeEntry["definitionId"],
        }),
      );
    const own = arranged(item.nodeId);
    place(item, slot, {
      clear: !own,
      write:
        !own &&
        (item.definitionId === FRAME_DEFINITION ||
          slot.instanceOf !== undefined),
    });
  }
  if (input.order) {
    const ids = new Map([
      ...input.added,
      ...[...match.kept].map(([name, slot]) => [name, slot.nodeId] as const),
    ]);
    commands.push(orderCommand(root, input.order, ids, newId));
    return commands;
  }
  const areasNamed = (test: (name: string) => boolean) =>
    areas.filter((item) => test(item.slotName)).map((item) => item.nodeId);
  const order = [
    ...areasNamed((name) => name === "header"),
    ...presetSlots.map((slot) => slotId(slot.name)!),
    ...areasNamed((name) => name !== "header" && name !== "footer"),
    ...areasNamed((name) => name === "footer"),
  ];
  const container = graph.getEntry(root.id);
  const before = container?.kind === "node" ? container.children : [];
  commands.push((reader) => {
    // What else stands in the container keeps its place among the slots: they fill the places slots
    // had, the ones more than before go after the last.
    const now = reader.getEntry(root.id);
    const slotted = new Set<NodeId>([
      ...order,
      ...input.match.rest.map((slot) => slot.nodeId),
      ...[...input.match.kept.values()].map((slot) => slot.nodeId),
      ...input.match.replaced.values(),
    ]);
    const others = new Set(
      now?.kind === "node" ? now.children.filter((id) => !slotted.has(id)) : [],
    );
    const last = before.findLastIndex((id) => slotted.has(id));
    const queue = [...order];
    const ids: NodeId[] = [];
    before.forEach((id, at) => {
      if (others.delete(id)) ids.push(id);
      else if (at === last) ids.push(...queue.splice(0));
      else if (slotted.has(id) && queue.length) ids.push(queue.shift()!);
    });
    ids.push(...others, ...queue);
    return moveNodes({ ids, parent: root, newId, asWritten: true })(reader);
  });
  return commands;
}

/** The `minHeight`s presets write on their main slot. */
const PRESET_MAIN_MIN_HEIGHTS = new Set(
  Object.values(LAYOUT_PRESETS).flatMap(
    ({ slots }) =>
      (mainOf(slots)?.defaultStyle?.minHeight as string | number) ?? [],
  ),
);
/**
 * The main slot's `minHeight` while something stands under it (`mainHeight`): the screen, spelled as no
 * author does, so that a `100vh` of theirs is not taken for it and cleared with what stood under `main`.
 */
const MAIN_SCREEN_HEIGHT = "100.0vh";
/** A size of the node's own at a layer, as authored (a px length and one in another unit are two fields). */
function sizeAt(node: NodeEntry, layer: Layer, key: "height" | "minHeight") {
  const held = (layer ? node.responsive?.[layer] : node) ?? {};
  return {
    ...(catalogAuthoredValues(held.visual ?? {}) as Record<string, unknown>),
    ...(catalogAuthoredValues(held.sizing ?? {}) as Record<string, unknown>),
  }[key];
}
const layoutAt = (node: NodeEntry, layer: Layer) =>
  catalogAuthoredValues(
    (layer ? node.responsive?.[layer]?.layout : node.layout) ?? {},
  ) as Record<string, unknown>;
/** A layout value at a layer: a narrower one takes the wider's. */
const valueAt = (node: NodeEntry, layer: Layer, key: string) =>
  LAYERS.slice(0, LAYERS.indexOf(layer) + 1)
    .map((at) => layoutAt(node, at)[key])
    .findLast((value) => value !== undefined);
/**
 * The lines a node stands between in a grid at a layer (`Row` · `Column`). A cell it was dragged into has
 * only the start line, a spanning one `span 2`. NaN = it has no place of its own there.
 */
function linesAt(node: NodeEntry, layer: Layer, axis: "Row" | "Column") {
  const start = Number(valueAt(node, layer, `grid${axis}Start`));
  const end = String(valueAt(node, layer, `grid${axis}End`) ?? "auto");
  const span = /^span\s+(\d+)$/.exec(end.trim());
  const line = Number(end);
  return {
    start,
    end: span ? start + Number(span[1]) : Number.isNaN(line) ? start + 1 : line,
  };
}
const pick = (from: Record<string, unknown>, keys: readonly string[]) =>
  Object.fromEntries(
    keys.flatMap((key) => (from[key] === undefined ? [] : [[key, from[key]]])),
  ) as CSSProperties;

/**
 * The frame a preset gave this container, read back from the document without the rows that were added
 * for what runs across (`withBands` takes it again). undefined = the author's own arrangement: no preset
 * has these slots in these places, or something in it does not stand where `withBands` puts it.
 */
function arrangedFrame(
  graph: CatalogReader,
  root: NodeEntry,
  existing: readonly CatalogLayoutSlot[],
  /** The children to read the slots' order from (the step's: `root` is the container before it). */
  children: readonly NodeId[] = root.children,
):
  | {
      frame: PresetFrame;
      areas: CatalogLayoutSlot[];
      /** A row preset's frame as the row it is with nothing across it (`withBands` made it a grid). */
      row?: PresetFrame;
    }
  | undefined {
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  const direct = children.flatMap(
    (id) => existing.find((slot) => slot.nodeId === id) ?? [],
  );
  const loose = looseNodes(graph, root, existing);
  const held = layoutAt(root, undefined);
  const isRow = held.display === "flex" && held.flexDirection === "row";
  if (isRow ? loose.length : held.display !== "grid") return undefined;

  const line = (id: NodeId, layer: Layer, key: string) =>
    Number(
      layoutAt(node(id), layer)[key] ?? layoutAt(node(id), undefined)[key],
    );
  const rows = trackList(held.gridTemplateRows);
  const inFlow = [...direct.map((slot) => slot.nodeId), ...loose];
  /** Alone in an `auto` row of its own. */
  const isBand = (id: NodeId) => {
    const [start, end] = [
      line(id, undefined, "gridRowStart"),
      line(id, undefined, "gridRowEnd"),
    ];
    return (
      end === start + 1 &&
      rows[start - 1] === "auto" &&
      !inFlow.some(
        (other) =>
          other !== id &&
          line(other, undefined, "gridRowStart") === start &&
          line(other, undefined, "gridRowEnd") === end,
      )
    );
  };
  if (!loose.every(isBand)) return undefined;

  // (The one with the most slots first: a Holy Grail is not a row of three with a header left over.)
  const presets = Object.values(LAYOUT_PRESETS).sort(
    (a, b) => b.slots.length - a.slots.length,
  );
  for (const preset of presets) {
    const style = preset.containerStyle ?? {};
    const presetIsRow =
      style.display === "flex" && style.flexDirection === "row";
    if (isRow ? !presetIsRow : !presetIsRow && style.display !== "grid")
      continue;
    const own = presetSlotsFor(
      preset,
      !direct.some((slot) => slot.slotName === "main"),
    );
    const slotOf = (name: string) =>
      direct.find((slot) => slot.slotName === name);
    if (!own.every((slot) => slotOf(slot.name))) continue;
    const rest = direct.filter(
      (slot) => !own.some(({ name }) => name === slot.slotName),
    );
    // (In a row every slot is a column where it stands, whichever preset's it is: a List-Detail's row
    // with a `nav` kept is not a Left Sidebar's with a `section` left over.)
    const areas = isRow ? [] : rest.filter((slot) => isBand(slot.nodeId));
    const bands = [...loose, ...areas.map((slot) => slot.nodeId)];
    if (!isRow) {
      // (The author may have sized the tracks: only how many there are, and who stands in which column.)
      const columns = presetIsRow
        ? direct.length - areas.length
        : trackList(style.gridTemplateColumns).length;
      const placed = own.every((slot, at) => {
        const id = slotOf(slot.name)!.nodeId;
        const [start, end] = presetIsRow
          ? [at + 1, at + 2]
          : [
              Number(slot.defaultStyle?.gridColumnStart),
              Number(slot.defaultStyle?.gridColumnEnd),
            ];
        return (
          line(id, undefined, "gridColumnStart") === start &&
          line(id, undefined, "gridColumnEnd") === end
        );
      });
      if (
        !placed ||
        trackList(held.gridTemplateColumns).length !== columns ||
        rows.length - bands.length !==
          (presetIsRow ? 1 : trackList(style.gridTemplateRows).length)
      )
        continue;
    }

    const bandRows = (layer: Layer) =>
      isRow ? [] : bands.map((id) => line(id, layer, "gridRowStart"));
    const container = (layer: Layer): CSSProperties => {
      const styles = pick(layoutAt(root, layer), OWNED_CONTAINER_KEYS);
      const gone = bandRows(layer);
      const kept = (list: readonly string[]) =>
        list.filter((_, at) => !gone.includes(at + 1));
      return {
        ...styles,
        ...(styles.gridTemplateRows
          ? {
              gridTemplateRows: kept(trackList(styles.gridTemplateRows)).join(
                " ",
              ),
            }
          : {}),
        ...(styles.gridTemplateAreas
          ? {
              gridTemplateAreas: kept(areaRows(styles.gridTemplateAreas))
                .map((row) => `"${row}"`)
                .join(" "),
            }
          : {}),
      };
    };
    const lines = (id: NodeId, layer: Layer): CSSProperties => {
      const styles = pick(layoutAt(node(id), layer), GRID_LINES);
      const up = (value: unknown) =>
        `${Number(value) - bandRows(layer).filter((row) => row < Number(value)).length}`;
      return {
        ...styles,
        ...(styles.gridRowStart
          ? { gridRowStart: up(styles.gridRowStart) }
          : {}),
        ...(styles.gridRowEnd ? { gridRowEnd: up(styles.gridRowEnd) } : {}),
      };
    };
    const layers = <T>(read: (layer: Layer) => T) =>
      Object.fromEntries(BREAKPOINTS.map((layer) => [layer, read(layer)]));
    const tracks = trackList(held.gridTemplateColumns);
    /** Each slot's column is the one `withBands` writes for it: `1fr` for the filling slot, its share, `auto`. */
    const asWritten =
      tracks.length === direct.length &&
      direct.every((slot) => {
        const own = node(slot.nodeId);
        const track =
          tracks[line(slot.nodeId, undefined, "gridColumnStart") - 1];
        const { width } = catalogAuthoredValues(own.visual) as Record<
          string,
          unknown
        >;
        return Number(layoutAt(own, undefined).flexGrow)
          ? track === "1fr"
          : width === "100%"
            ? !!track?.endsWith("%")
            : track === "auto";
      });
    return {
      areas,
      // (No area kept beside its slots, and the columns as `withBands` wrote them — ones the author
      // sized stay a grid. Every slot is a column of the row: its share is its width again.)
      ...(presetIsRow && !isRow && !rest.length && asWritten
        ? {
            row: {
              containerStyle: { display: "flex", flexDirection: "row" },
              responsiveContainerStyle: layers((layer) =>
                pick(layoutAt(root, layer), ["flexDirection"]),
              ) as ResponsiveStyleSet,
              slots: direct.map((slot) => {
                const width = columnShare(graph, root, slot.nodeId);
                return {
                  name: slot.slotName,
                  required: false,
                  defaultStyle: width ? { width } : {},
                };
              }),
            },
          }
        : {}),
      frame: {
        containerStyle: container(undefined),
        responsiveContainerStyle: layers(container) as ResponsiveStyleSet,
        slots: direct
          .filter((slot) => !areas.includes(slot))
          .map((slot) => ({
            name: slot.slotName,
            required: false,
            defaultStyle: {
              ...lines(slot.nodeId, undefined),
              ...pick(layoutAt(node(slot.nodeId), undefined), ["position"]),
              ...(isRow
                ? {
                    ...(Number(layoutAt(node(slot.nodeId), undefined).flexGrow)
                      ? { flex: "1" }
                      : {}),
                    ...pick(
                      catalogAuthoredValues(node(slot.nodeId).visual) as Record<
                        string,
                        unknown
                      >,
                      ["width"],
                    ),
                  }
                : {}),
            },
            responsiveStyle: layers((layer) =>
              lines(slot.nodeId, layer),
            ) as ResponsiveStyleSet,
          })),
      },
    };
  }
  return undefined;
}

/** `styles` on a node's layer: only what differs from what it has, `keys` it does not set removed. */
function layerChange(
  node: NodeEntry,
  layer: Layer,
  keys: readonly string[],
  styles: Record<string, string | number>,
): CatalogCommand[] {
  const held = (layer ? node.responsive?.[layer] : node) ?? {};
  const now = layoutAt(node, layer);
  const changes: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(styles))
    if (!sameFields(heldFields(held, key, value))) changes[key] = value;
  for (const key of keys)
    if (!(key in styles) && now[key] !== undefined) changes[key] = "";
  return Object.keys(changes).length
    ? [
        setFields({
          targets: [{ kind: "node", id: node.id }],
          ...(layer ? { breakpoint: layer } : {}),
          ...catalogStyleWritesOf(changes),
        } as Parameters<typeof setFields>[0]),
      ]
    : [];
}

/** What left the flow of a container with the grid lines it had there: it takes none of them along. */
function goneFromFlow(
  before: CatalogReader,
  after: CatalogReader,
  loose: readonly NodeId[],
  stay: readonly NodeId[],
): NodeEntry[] {
  return loose.flatMap((id) => {
    const [old, now] = [before.getEntry(id), after.getEntry(id)];
    if (stay.includes(id) || old?.kind !== "node" || now?.kind !== "node")
      return [];
    const linesOf = (node: NodeEntry) =>
      JSON.stringify(
        LAYERS.map((layer) => pick(layoutAt(node, layer), GRID_LINES)),
      );
    return linesOf(old) === linesOf(now) ? [now] : [];
  });
}

/**
 * The places of what was put in a grid the author arranged by hand (no preset's frame): each a new row
 * across all its columns, under everything in it. The first free cell may be one that is hidden on a
 * phone. Nothing that was there moves. (A grid whose slots have no lines flows on its own.)
 */
function ownArrangementCommands(
  graph: CatalogReader,
  root: NodeEntry,
  existing: readonly CatalogLayoutSlot[],
  had: ReadonlySet<NodeId>,
): CatalogCommand[] {
  const loose = looseNodes(graph, root, existing);
  const fresh = loose.filter((id) => !had.has(id));
  const direct = existing.filter((slot) => root.children.includes(slot.nodeId));
  const node = (id: NodeId) => graph.getEntry(id) as NodeEntry;
  if (
    !fresh.length ||
    layoutAt(root, undefined).display !== "grid" ||
    !direct.length ||
    !direct.every(({ nodeId }) =>
      (["Row", "Column"] as const).every((axis) =>
        Number.isFinite(linesAt(node(nodeId), undefined, axis).start),
      ),
    )
  )
    return [];
  const others = [
    ...direct.map((slot) => slot.nodeId),
    ...loose.filter((id) => had.has(id)),
  ].map(node);
  const placeAt = (layer: Layer, at: number) => {
    /** The line after the last track, or after what stands past it. */
    const last = (axis: "Row" | "Column") =>
      Math.max(
        trackList(valueAt(root, layer, `gridTemplate${axis}s`)).length + 1,
        ...others
          .map((entry) => linesAt(entry, layer, axis).end)
          .filter(Number.isFinite),
      );
    const row = last("Row") + at;
    return {
      gridColumnStart: "1",
      gridColumnEnd: `${last("Column")}`,
      gridRowStart: `${row}`,
      gridRowEnd: `${row + 1}`,
    };
  };
  return fresh.flatMap((id, at) =>
    LAYERS.flatMap((layer, index) => {
      const place = placeAt(layer, at);
      const same =
        index > 0 &&
        JSON.stringify(place) ===
          JSON.stringify(placeAt(LAYERS[index - 1], at));
      return layerChange(node(id), layer, GRID_LINES, same ? {} : place);
    }),
  );
}

/** How the main slot stands in a column from where a height of the author's holds. */
const OWN_HEIGHT_FLEX = { flexGrow: "0", flexBasis: "auto" };

/** The main slot of a page's frame, and what its height is to be at each layer. */
function mainOfPage(reader: CatalogReader, id: NodeId) {
  const root = reader.getEntry(id);
  if (root?.kind !== "node" || !layoutContainerOf(reader, id)?.isRoot)
    return undefined;
  const existing = catalogLayoutSlots(reader, id);
  const direct = existing
    .filter((slot) => root.children.includes(slot.nodeId))
    .map((slot) => ({ name: slot.slotName, id: slot.nodeId }));
  const main = mainOf(direct);
  const node = main && reader.getEntry(main.id);
  if (node?.kind !== "node") return undefined;
  const frame = layoutAt(root, undefined);
  const own = layoutAt(node, undefined);
  const isGrid = frame.display === "grid";
  /** The author's height at a layer; `100%` is what the slot fills anyway, another share only a grid gives. */
  const heights = LAYERS.map((layer) => sizeAt(node, layer, "height"));
  const isShare = (height: unknown) => String(height).endsWith("%");
  const sizedFrom = heights.findIndex(
    (height) =>
      height !== undefined &&
      !(isShare(height) && (!isGrid || height === "100%")),
  );
  // In a column a filling slot is as high as what is left, whatever its own height.
  const columnFrom = LAYERS.findIndex(
    (layer) =>
      valueAt(root, layer, "display") === "flex" &&
      valueAt(root, layer, "flexDirection") === "column",
  );
  const lengthFrom = heights.findIndex(
    (height) => height !== undefined && !isShare(height),
  );
  const ownFlexFrom =
    lengthFrom < 0 || columnFrom < 0 ? -1 : Math.max(lengthFrom, columnFrom);
  const rows = linesAt(node, undefined, "Row");
  const fills = isGrid
    ? trackList(frame.gridTemplateRows)
        .slice(rows.start - 1, rows.end - 1)
        .some((track) => track.includes("fr"))
    : columnFrom === 0 && (Number(own.flexGrow) > 0 || ownFlexFrom === 0);
  const isUnder = (other: NodeId) =>
    isGrid
      ? linesAt(reader.getEntry(other) as NodeEntry, undefined, "Row").start >=
        rows.end
      : root.children.indexOf(other) > root.children.indexOf(node.id);
  const areas = direct.filter(({ name }) => name !== "footer");
  const under =
    looseNodes(reader, root, existing).some(isUnder) ||
    areas.some((slot) => isUnder(slot.id));
  // (An area beside it that is a row under it on a tablet — `withBands`.)
  const underOnTablet = areas.some((slot) =>
    isTabletRow(reader.getEntry(slot.id) as NodeEntry),
  );
  return {
    node,
    /** As high as the screen: it fills the frame, something is under it and the author gave no height. */
    screen: LAYERS.map(
      (layer, at) =>
        fills &&
        (under || (!!layer && underOnTablet)) &&
        (sizedFrom < 0 || at < sizedFrom),
    ),
    ownFlexFrom,
  };
}
/** Whether the main slot's `minHeight` at a layer is the author's: no preset's, nor what `mainHeight` wrote. */
function ownMinHeight(node: NodeEntry, layer: Layer): boolean {
  const value = sizeAt(node, layer, "minHeight");
  return (
    value !== undefined &&
    value !== MAIN_SCREEN_HEIGHT &&
    !(PRESET_MAIN_MIN_HEIGHTS as ReadonlySet<unknown>).has(value)
  );
}

/**
 * The main slot of a page's frame keeps the height of the screen while something other than a footer
 * stands under it: the page gets longer. Without this, what is put there took its height from `main`
 * (1024 → 271 under a table). Only a main that fills what the frame leaves, as high as a preset made it —
 * a height the author gave it is theirs, from the layer it is set at. `before`: the document before the
 * step — with a height there, the column's flex values were written for it.
 */
const mainHeight =
  (id: NodeId, before: CatalogReader): CatalogCommand =>
  (reader) => {
    const none = { label: "Main height", ops: [] };
    const main = mainOfPage(reader, id);
    if (!main) return none;
    const { node, screen, ownFlexFrom } = main;
    const was = mainOfPage(before, id);
    const same = was?.node.id === node.id ? was : undefined;
    const commands: CatalogCommand[] = [];
    const write = (layer: Layer, styles: Record<string, string | number>) =>
      commands.push(
        setFields({
          targets: [{ kind: "node", id: node.id }],
          ...(layer ? { breakpoint: layer } : {}),
          ...catalogStyleWritesOf(styles),
        } as Parameters<typeof setFields>[0]),
      );
    let isOwn = false;
    for (const [at, layer] of LAYERS.entries()) {
      const now = sizeAt(node, layer, "minHeight");
      // (The author's holds from here on: nothing is written over it.)
      if (ownMinHeight(node, layer)) {
        isOwn = true;
        continue;
      }
      // (A slot made by hand has no minimum.)
      if (!layer && now !== EMPTY_SLOT_MIN_HEIGHT && now !== MAIN_SCREEN_HEIGHT)
        break;
      const next =
        isOwn || (layer && screen[at] === screen[at - 1])
          ? undefined
          : screen[at]
            ? MAIN_SCREEN_HEIGHT
            : EMPTY_SLOT_MIN_HEIGHT;
      if (next !== now) write(layer, { minHeight: next ?? "" });
    }
    LAYERS.forEach((layer, at) => {
      if (at === ownFlexFrom) {
        if (Number(valueAt(node, layer, "flexGrow")) > 0)
          write(layer, OWN_HEIGHT_FLEX);
      } else if (
        at === same?.ownFlexFrom &&
        Object.entries(OWN_HEIGHT_FLEX).every(
          ([key, value]) => layoutAt(node, layer)[key] === value,
        )
      )
        write(
          layer,
          layer
            ? { flexGrow: "", flexBasis: "" }
            : { flexGrow: "1", flexBasis: "0%" },
        );
    });
    return commands.length ? composeOver(reader, none.label, commands) : none;
  };

/** The places of what stands directly in a preset's container, after a step that changed it. */
function looseContentCommands(
  before: CatalogReader,
  after: CatalogReader,
  id: NodeId,
  newId: NewId,
): CatalogCommand[] {
  const [old, root] = [before.getEntry(id), after.getEntry(id)];
  if (old?.kind !== "node" || root?.kind !== "node") return [];
  if (!layoutContainerOf(before, id) || !layoutContainerOf(after, id))
    return [];
  const [had, existing] = [
    catalogLayoutSlots(before, id),
    catalogLayoutSlots(after, id),
  ];
  const styleOf = (reader: CatalogReader, nodeId: NodeId) => {
    const node = reader.getEntry(nodeId) as NodeEntry;
    return JSON.stringify([node.layout, node.responsive]);
  };
  // (Its slots or its own layout changed: a preset, or the author arranging it.)
  const slotIds = (slots: readonly CatalogLayoutSlot[]) =>
    slots
      .map((slot) => slot.nodeId)
      .sort()
      .join();
  if (
    slotIds(had) !== slotIds(existing) ||
    [id, ...had.map((slot) => slot.nodeId)].some(
      (nodeId) => styleOf(before, nodeId) !== styleOf(after, nodeId),
    )
  )
    return [];
  const flow = (reader: CatalogReader, node: NodeEntry, slots: typeof had) => {
    const loose = looseNodes(reader, node, slots);
    return node.children.filter(
      (child) =>
        loose.includes(child) || slots.some((slot) => slot.nodeId === child),
    );
  };
  if (flow(before, old, had).join() === flow(after, root, existing).join())
    return [];
  // (The slots in the order the step left them in: moving one is the author's.)
  const arranged = arrangedFrame(before, old, had, root.children);
  const [hadLoose, loose] = [
    looseNodes(before, old, had),
    looseNodes(after, root, existing),
  ];
  const gone = goneFromFlow(before, after, hadLoose, loose);
  if (!arranged)
    return [
      ...gone.flatMap((node) =>
        LAYERS.flatMap((layer) => layerChange(node, layer, GRID_LINES, {})),
      ),
      ...ownArrangementCommands(after, root, existing, new Set(hadLoose)),
    ];

  // (The last one across a row is gone: a row again, as the preset applied to it gives.)
  const row = loose.length ? undefined : arranged.row;
  const placed = withBands(
    after,
    row ?? arranged.frame,
    root,
    existing,
    row ? [] : arranged.areas,
  );
  const responsive = placed.responsiveContainerStyle as
    ResponsiveStyleSet | undefined;
  const commands = LAYERS.flatMap((layer) =>
    layerChange(
      root,
      layer,
      OWNED_CONTAINER_KEYS,
      presetCss(layer ? responsive?.[layer] : placed.containerStyle),
    ),
  );
  const places = new Map(placed.places);
  const direct = existing.filter((item) => root.children.includes(item.nodeId));
  for (const slot of placed.slots) {
    const at = direct.find(
      (item) => item.slotName === slot.name && !places.has(item.nodeId),
    );
    if (at) places.set(at.nodeId, slot);
  }
  for (const { id: left } of gone)
    places.set(left, { name: "", required: false });
  for (const [nodeId, place] of places) {
    const node = after.getEntry(nodeId);
    if (node?.kind !== "node") continue;
    for (const layer of LAYERS) {
      const { flex: _flex, ...styles } =
        (layer ? place.responsiveStyle?.[layer] : place.defaultStyle) ?? {};
      commands.push(...layerChange(node, layer, GRID_LINES, presetCss(styles)));
    }
  }
  // The children in the order a preset gives them: a phone stacks them by it, so what runs across above
  // the side columns stands before them there too.
  if (placed.order)
    commands.push(
      orderCommand(
        { kind: "node", id },
        placed.order,
        // (Of two slots with a name the first, as a preset names it.)
        new Map(
          direct.map((item) => [item.slotName, item.nodeId] as const).reverse(),
        ),
        newId,
      ),
    );
  return commands;
}

/**
 * `command`, then — in the same step — the places of what stands directly in a preset's container when
 * the command added, removed or moved it there (the palette, a paste, a drag, a delete). A preset gives
 * these places when it is applied (`withBands`); what came later went into the first free cell, under the
 * page or beside `main`.
 */
export function catalogLooseContentPlaces(
  command: CatalogCommand,
  newId: NewId,
): CatalogCommand {
  return (reader) => {
    const plan = command(reader);
    if (!plan.ops.length) return plan;
    const stage = stageOver(reader);
    stage.apply(plan.ops);
    const touched = new Set<NodeId>();
    for (const op of plan.ops) {
      const id = (op.kind === "put" ? op.entry.id : op.id) as NodeId;
      const [old, now] = [reader.getEntry(id), stage.getEntry(id)];
      if (old?.kind !== "node" || now?.kind !== "node") continue;
      if (old.children.join() !== now.children.join()) touched.add(id);
      // (Placed over the page, or back in it.)
      const owner = stage.ownerOf(id);
      if (
        owner &&
        layoutAt(old, undefined).position !== layoutAt(now, undefined).position
      )
        touched.add(owner as NodeId);
      // (A slot with another height: `mainHeight`.)
      if (
        owner &&
        now.slot &&
        LAYERS.some(
          (layer) =>
            sizeAt(old, layer, "height") !== sizeAt(now, layer, "height"),
        )
      )
        touched.add(owner as NodeId);
    }
    const ops = [...plan.ops];
    for (const id of touched)
      for (const change of [
        ...looseContentCommands(reader, stage, id, newId),
        mainHeight(id, reader),
      ]) {
        const next = change(stage);
        stage.apply(next.ops);
        ops.push(...next.ops);
      }
    return ops.length === plan.ops.length ? plan : { ...plan, ops };
  };
}
