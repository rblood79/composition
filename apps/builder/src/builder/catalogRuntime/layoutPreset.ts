import type { CSSProperties } from "react";
import { catalogPagesNavPlacement } from "./dataBindingCommand";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import {
  insertNodes,
  layoutContainerOf,
  layoutHasOtherMain,
  moveLayoutContent,
  removeTargets,
  setFields,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  composeCommands,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  EntryId,
  InteractionEntry,
  NodeEntry,
  NodeId,
  WriteValue,
} from "../../../../../packages/shared/src/catalog/document/types";
import { LAYOUT_PRESETS } from "../panels/properties/editors/LayoutPresetSelector/presetDefinitions";
import {
  PRESET_RESPONSIVE_OWNED_KEYS,
  normalizeFramePresetContainerStyle,
} from "../panels/properties/editors/LayoutPresetSelector/presetStyle";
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
 * lines / flex size and breakpoint layers). `replace` removes the existing slots (and what they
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
  const signature = slots
    .map((slot) => `${slot.slotName}:${slot.definitionId}`)
    .join("\n");
  const candidates = Object.keys(LAYOUT_PRESETS).filter(
    (key) => !inner || LAYOUT_PRESETS[key]!.scope === "content",
  );
  const slotsOf = (key: string) =>
    presetSlotsFor(LAYOUT_PRESETS[key]!, inner?.otherMain ?? false);
  const named = candidates.filter(
    (key) =>
      slotsOf(key)
        .map((slot) => `${slot.name}:${slot.instanceOf ?? FRAME_DEFINITION}`)
        .join("\n") === signature,
  );
  const shaped = named.find((key) =>
    slotsOf(key).every(
      (slot, index) => slot.defaultStyle?.display === slots[index]!.display,
    ),
  );
  return shaped ?? named[0] ?? null;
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

export function catalogLayoutPresetCommand(
  graph: CatalogGraph,
  input: {
    rootId: NodeId;
    presetKey: string;
    mode: "replace" | "merge";
    newId: NewId;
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
  const presetSlots = presetSlotsFor(preset, otherMain);
  const slots =
    input.mode === "merge"
      ? presetSlots.filter((slot) => !names.has(slot.name))
      : presetSlots;
  if (!slots.length) return undefined;
  const root = { kind: "node" as const, id: input.rootId };
  const commands: CatalogCommand[] = [];

  const container = presetCss(
    normalizeFramePresetContainerStyle(preset.containerStyle),
  );
  commands.push(
    setFields({
      targets: [root],
      ...catalogStyleWritesOf({
        ...cleared(OWNED_CONTAINER_KEYS, container),
        ...container,
      }),
    } as Parameters<typeof setFields>[0]),
  );
  const responsive = preset.responsiveContainerStyle as
    ResponsiveStyleSet | undefined;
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

  // 슬롯 Frame 안에 처음부터 들어가는 노드 (`SlotDefinition.content`) — `슬롯.key` 로 `wires` 가 가리킨다.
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
    const children = (slot.instanceOf ? [] : (slot.content ?? [])).map(
      (content) => {
        const id = input.newId("node") as NodeId;
        contentIds.set(`${slot.name}.${content.key}`, id);
        contentEntries.push({
          kind: "node",
          id,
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
        } as unknown as NodeEntry);
        return id;
      },
    );
    return {
      kind: "node",
      id: input.newId("node") as NodeId,
      name: slotTitle(slot.name),
      definitionId: slot.instanceOf ?? FRAME_DEFINITION,
      children,
      // A preset Frame slot is named after the HTML element it is (an origin instance has its own).
      props: slot.instanceOf
        ? {}
        : { elementType: { kind: "set", value: slot.name } },
      ...layerOf(catalogStyleWritesOf(presetCss(slot.defaultStyle))),
      descendantOverrides: [],
      slot: { name: slot.name, required: slot.required },
      ...(Object.keys(layers).length ? { responsive: layers } : {}),
    } as NodeEntry;
  });
  // 프리셋이 걸어 두는 이벤트 — 두 끝이 모두 이번 적용에서 만들어질 때만 (merge 로 한쪽이 없으면 생략).
  const related: InteractionEntry[] = [];
  for (const wire of preset.wires ?? []) {
    const from = contentIds.get(wire.from);
    const target = contentIds.get(wire.target);
    if (!from || !target) continue;
    related.push({
      kind: "interaction",
      id: input.newId("interaction"),
      ownerId: from,
      trigger: wire.trigger,
      actions: [
        {
          opcode: "capability",
          target: { nodeId: target },
          capabilityId: wire.capabilityId,
        },
      ],
    });
  }
  commands.push(
    insertNodes({
      parent: root,
      entries: [...entries, ...contentEntries],
      rootIds: entries.map((entry) => entry.id),
      related,
      newId: input.newId,
    }),
  );
  // ADR-337 사용자 결정 3 — the preset's SideNavPanel · Breadcrumbs come connected to Pages.
  for (const entry of [...entries, ...contentEntries]) {
    const connect = catalogPagesNavPlacement(
      definitionTypeName(graph, entry.definitionId),
      entry.id,
      input.newId,
    );
    if (connect) commands.push(connect);
  }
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
  // The body stays selected (its Slots list shows the result); the new slots are not selected.
  return () => {
    const plan = composeCommands(graph, "Apply layout preset", commands);
    return { label: plan.label, ops: plan.ops };
  };
}
