import {
  insertNodes,
  setFields,
} from "../../../../../packages/shared/src/catalog/commands";
import {
  composeOver,
  type CatalogCommand,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogLibrary,
  CatalogReader,
  LibraryDefinitionId,
  EditTarget,
  NodeEntry,
  NodeId,
  PropWrites,
} from "../../../../../packages/shared/src/catalog/document/types";
import { ownedChildren } from "../../../../../packages/shared/src/catalog/document/graph";
import { GANTT_SAMPLE_START } from "../../../../../packages/shared/src/catalog/document/ganttOrigins";
import {
  copyRootWrites,
  projectOverrideOf,
} from "../../../../../packages/shared/src/catalog/document/originRootDefaults";
import { readDefinitionProp } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import { getDefaultProps } from "../../types/builder/unified.types";
import type { CatalogConsumerNode } from "./compositionRoot";
import type { CatalogSelectionItem } from "./session";
import {
  catalogStyleWrites,
  type CatalogStyleFieldWrites,
} from "./styleFields";

/** What a palette insert reads from the open project (`CatalogWorkspace`). */
export interface CatalogPaletteHost {
  readonly graph: CatalogReader;
  readonly records: ReadonlyMap<string, CatalogConsumerNode>;
  selection(): readonly CatalogSelectionItem[];
  /** The selection item (edit target) of a drawn record, if it is an element row. */
  itemOfRecord(identity: string): CatalogSelectionItem | undefined;
  /** The open page's body node. */
  /** Where content goes without a selection: the page body or its layout's content slot. */
  pageContent(): EditTarget | undefined;
  newId: NewId;
}

export { catalogPaletteDefinitionId } from "./paletteDefinition";
import { catalogPagesNavPlacement } from "./dataBindingCommand";
import { catalogPlaceAmong, type CatalogPlace } from "./insertParent";
import { catalogPaletteDefinitionId } from "./paletteDefinition";

/**
 * The definition a palette item places and the initial props it gives that definition. The palette
 * insert and the Library card's Types line read this one answer (2026-12-03: the card drew a Table
 * with a prop the Table does not accept, and the Library page failed to open).
 */
export function catalogPaletteItemDefinition(
  library: CatalogLibrary,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
): {
  definitionId: LibraryDefinitionId;
  initialProps?: Readonly<Record<string, unknown>>;
} {
  return {
    definitionId: catalogPaletteDefinitionId(library, type),
    initialProps,
  };
}

/**
 * The own props a new node of a palette type starts with (ADR-359 decision 10 — what the user gave is
 * stated, what a placement supplies is not):
 *
 * - `stated` keys of `initialProps` — the user named the value (the AI's props): always written, so
 *   it stays when the origin changes.
 * - the rest of `initialProps` — the palette item's or a command's own (a Chart's kind · shape):
 *   written where it differs from what a new node shows (`readDefinitionProp` — a composite origin's
 *   template root values included), so a placed instance lists no Overrides it did not make
 *   (2026-11-16: every palette Chart listed ~30 — the Chart origin's values are its template's).
 * - the type's creation defaults (`getDefaultProps` — a Text's text, an Icon's glyph …): the same,
 *   but never over a value the project gave the origin: that one is the new node's.
 */
export function catalogCreationProps(
  reader: CatalogReader,
  definitionId: LibraryDefinitionId,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
  stated?: ReadonlySet<string>,
): Record<string, PropWrites[string]> {
  const definition = reader.library.definitions.get(definitionId) as
    { accepts?: Readonly<Record<string, unknown>> } | undefined;
  const accepts = definition?.accepts ?? {};
  const props: Record<string, PropWrites[string]> = {};
  const given: Record<string, unknown> = {
    ...(getDefaultProps(type) as Record<string, unknown>),
  };
  for (const [key, value] of Object.entries(initialProps ?? {}))
    given[key] = value;
  for (const [key, value] of Object.entries(given)) {
    // `style` is the old element model's CSS bag — a catalog node keeps it in typed fields
    // (`catalogCreationStyle`), never as a prop (the document rejects an object prop value).
    if (value === undefined || key === "style") continue;
    const initial = initialProps !== undefined && key in initialProps;
    if (!(key in accepts) && !initial) continue;
    if (!initial && projectWroteOrigin(reader, definitionId, key)) continue;
    if (
      stated?.has(key) ||
      JSON.stringify(readDefinitionProp(reader, definitionId, key)) !==
        JSON.stringify(value)
    )
      props[key] = { kind: "set", value } as PropWrites[string];
  }
  return props;
}

/** Whether the project gave an origin its own value of a key (its default, or its unlocked copy's). */
function projectWroteOrigin(
  reader: CatalogReader,
  definitionId: LibraryDefinitionId,
  key: string,
): boolean {
  const override = projectOverrideOf(reader, definitionId);
  if (!override) return false;
  if (override.defaults[key]) return true;
  const copy =
    override.templateRootId && reader.getEntry(override.templateRootId);
  return (
    !!copy &&
    copy.kind === "node" &&
    copyRootWrites(reader.library, definitionId, copy, key)
  );
}

/**
 * Props a palette type takes from the moment it is placed — a Gantt's Start date is the local day
 * it goes on the page (사용자 2026-12-06 「컴포넌트를 page 에 등록하는 날」). Only the palette insert
 * reads it: Library samples and Code view keep the origin's fixed day.
 */
export function catalogPlacementProps(
  type: string,
  now: Date = new Date(),
): Record<string, unknown> | undefined {
  if (type !== "Gantt") return undefined;
  return { defaultDate: localIsoDay(now) };
}

/**
 * A key whose value is decided at the moment of placing, not by the origin — no default can be told
 * for it: a new Icon's glyph is picked from a list, a Gantt starts on the day it is placed.
 */
export function catalogPlacementDecides(type: string, key: string): boolean {
  return (
    (type === "Icon" && key === "iconName") ||
    (type === "Gantt" && key === "defaultDate")
  );
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;

function localIsoDay(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * What the insert of `rootId` writes after placing it: a Gantt's sample tasks (its owned Cells' day
 * texts) move with its Start date `start` — by the days from the origin's own Start date
 * `originStart` (an unlocked, edited origin's included) — so the first screen shows their bars
 * (Codex 종료 리뷰 2026-12-06: an empty week otherwise). Placed while the Library is unlocked, the
 * Gantt owns the unlocked origin's rows the same way (`materialize.ts` `librarySlotAddresses`).
 */
export function catalogPlacementCommand(
  type: string,
  rootId: NodeId,
  start: unknown,
  readOriginStart: () => unknown,
): CatalogCommand | undefined {
  if (type !== "Gantt" || typeof start !== "string" || !ISO_DAY.test(start))
    return undefined;
  // (Read only for a Gantt: an item without a library definition — Slot — has none to read.)
  const originStart = readOriginStart();
  const from =
    typeof originStart === "string" && ISO_DAY.test(originStart)
      ? originStart
      : GANTT_SAMPLE_START;
  const shift =
    (Date.parse(`${start}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) /
    DAY_MS;
  if (!shift) return undefined;
  return (reader) => {
    const commands: CatalogCommand[] = [];
    const stack: NodeId[] = [rootId];
    while (stack.length) {
      const entry = reader.getEntry(stack.pop()!);
      if (entry?.kind !== "node") continue;
      stack.push(...ownedChildren(entry));
      const write = entry.props.children;
      if (
        entry.id === rootId ||
        write?.kind !== "set" ||
        typeof write.value !== "string" ||
        !ISO_DAY.test(write.value)
      )
        continue;
      const day = new Date(
        Date.parse(`${write.value}T00:00:00Z`) + shift * DAY_MS,
      )
        .toISOString()
        .slice(0, 10);
      commands.push(
        setFields({
          targets: [{ kind: "node", id: entry.id }],
          props: { children: { kind: "set", value: day } },
          label: "Add element",
        }),
      );
    }
    return composeOver(reader, "Add element", commands);
  };
}

/**
 * The typed fields (`visual` · `layout` · `sizing`) of a palette item's initial `style` — the old
 * element model's creation size (a palette item's `style: { width: … }`). Only set writes: a new node
 * has nothing to remove.
 */
export function catalogCreationStyle(
  initialProps?: Readonly<Record<string, unknown>>,
): Required<Pick<NodeEntry, "visual" | "sizing">> & Pick<NodeEntry, "layout"> {
  const style = initialProps?.style;
  const fields: CatalogStyleFieldWrites = {
    visual: {},
    layout: {},
    sizing: {},
  };
  if (style && typeof style === "object" && !Array.isArray(style))
    for (const [key, raw] of Object.entries(style)) {
      if (typeof raw !== "string" && typeof raw !== "number") continue;
      const writes = catalogStyleWrites(key, raw);
      for (const group of ["visual", "layout", "sizing"] as const)
        for (const [field, write] of Object.entries(writes[group] ?? {}))
          if (write?.kind === "set")
            (fields[group] as Record<string, unknown>)[field] = write;
    }
  return {
    visual: fields.visual as NodeEntry["visual"],
    sizing: fields.sizing as NodeEntry["sizing"],
    ...(Object.keys(fields.layout!).length
      ? { layout: fields.layout as NodeEntry["layout"] }
      : {}),
  };
}

/**
 * ADR-248 Phase 4e-4: a Components palette item as one insert command — a new node of the item's
 * library definition (initial props that differ from its defaults as own writes; a composite shows
 * its template children),
 * appended to the selected element, or to the nearest ancestor that can hold it (the old
 * creation rule), or to the open page's body when nothing is selected. `undefined` = no place
 * accepts it. The command selects the new node.
 */
export function catalogPaletteInsertCommand(
  host: CatalogPaletteHost,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
): CatalogCommand | undefined {
  return catalogPaletteInsertPlan(host, type, initialProps)?.command;
}

/** The insert's placement outcome: where it went, and what refused the aimed target (if any). */
export interface CatalogPaletteInsertPlan {
  command: CatalogCommand;
  /** The node the command creates. */
  id: NodeId;
  /** The first candidate (the selection) refused it; the insert went to `target` instead. */
  relocated?: { refusal: unknown; target: EditTarget };
}

/**
 * `catalogPaletteInsertCommand` with the outcome: the caller tells the user when the element did
 * not go where they aimed (the old creation notice), and why nothing accepted it (`refusal`).
 */
export function catalogPaletteInsertPlan(
  host: CatalogPaletteHost,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
  /** `beside`: never inside the selection — right after it (a list's Pagination, `pagedList.ts`). */
  options?: { readonly beside?: boolean },
): CatalogPaletteInsertPlan | { command?: undefined; refusal: unknown } {
  const item = catalogPaletteItemDefinition(
    host.graph.library,
    type,
    initialProps,
  );
  const definitionId = item.definitionId;
  const given = { ...catalogPlacementProps(type), ...item.initialProps };
  const props = catalogCreationProps(host.graph, definitionId, type, given);
  const entry: NodeEntry = {
    kind: "node",
    id: host.newId("node") as NodeId,
    definitionId,
    children: [],
    props,
    ...catalogCreationStyle(initialProps),
    descendantOverrides: [],
  };
  const placement = catalogPlacementCommand(
    type,
    entry.id,
    given.defaultDate,
    () => readDefinitionProp(host.graph, definitionId, "defaultDate"),
  );
  const placed = catalogInsertPlacement(
    host,
    (candidate) => {
      const insert = insertNodes({
        ...candidate.place,
        entries: [entry],
        rootIds: [entry.id],
        newId: host.newId,
        label: "Add element",
      });
      const extras = [
        placement,
        catalogPagesNavPlacement(type, entry.id, host.newId),
      ].filter((command): command is CatalogCommand => !!command);
      return extras.length
        ? (reader) => composeOver(reader, "Add element", [insert, ...extras])
        : insert;
    },
    options,
  );
  if (!placed.command) return placed;
  return placed.relocated
    ? { command: placed.command, id: entry.id, relocated: placed.relocated }
    : { command: placed.command, id: entry.id };
}

/**
 * A place an insert may go: the selection, then each ancestor (the insert lands right after the
 * ancestor's child the selection sits in — user 2026-11-09, the paste menu's "after itself"; not
 * at the ancestor's end), then the page content.
 */
export interface CatalogInsertCandidate {
  readonly target: EditTarget;
  /** The drawn record (selection item identity), when the candidate came from one. */
  readonly identity?: string;
  /** Where the element goes there: the end, or right after the child the selection is in. */
  readonly place: Pick<CatalogPlace, "parent"> & Partial<CatalogPlace>;
}

export function catalogInsertCandidates(
  host: CatalogPaletteHost,
  options?: { readonly beside?: boolean },
): CatalogInsertCandidate[] {
  const candidates: CatalogInsertCandidate[] = [];
  const [first] = host.selection();
  if (first) {
    if (!options?.beside)
      candidates.push({
        target: first.target,
        identity: first.identity,
        place: { parent: first.target },
      });
    let child = host.records.get(first.identity);
    let record = child && host.records.get(child.parentId);
    while (child && record) {
      const item = host.itemOfRecord(record.id);
      if (!item) break;
      candidates.push({
        target: item.target,
        identity: item.identity,
        place: catalogPlaceAmong(
          host.graph,
          item.target,
          record.children,
          (id) => host.itemOfRecord(id)?.target,
          record.children.indexOf(child.id) + 1,
        ),
      });
      child = record;
      record = host.records.get(record.parentId);
    }
  }
  const content = host.pageContent();
  if (content) candidates.push({ target: content, place: { parent: content } });
  return candidates;
}

/**
 * The first candidate whose insert command the document accepts (the command's own checks —
 * nesting, a composite's template — decide), with the refusal that pushed it past the selection.
 */
export function catalogInsertPlacement(
  host: CatalogPaletteHost,
  build: (candidate: CatalogInsertCandidate) => CatalogCommand,
  options?: { readonly beside?: boolean },
):
  | {
      command: CatalogCommand;
      candidate: CatalogInsertCandidate;
      relocated?: { refusal: unknown; target: EditTarget };
    }
  | { command?: undefined; refusal: unknown } {
  let refusal: unknown;
  for (const candidate of catalogInsertCandidates(host, options)) {
    const command = build(candidate);
    try {
      command(host.graph);
      return refusal === undefined
        ? { command, candidate }
        : {
            command,
            candidate,
            relocated: { refusal, target: candidate.target },
          };
    } catch (error) {
      refusal ??= error;
    }
  }
  return { refusal };
}
