import { GANTT_GROUP_ID } from "../../../../../packages/shared/src/catalog/document/ganttOrigins";
import { getReusableOriginId } from "../../../../../packages/shared/src/catalog/componentCatalog";
import { insertNodes } from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import { catalogTypeDefinitionId } from "../../../../../packages/shared/src/catalog/document/codeCatalogLibrary";
import type {
  CatalogLibrary,
  CatalogReader,
  LibraryDefinitionId,
  EditTarget,
  NodeEntry,
  NodeId,
  NodeParent,
  PropWrites,
} from "../../../../../packages/shared/src/catalog/document/types";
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

/**
 * The library definition a palette type creates: its reusable origin when the catalog has one (the
 * old palette made every such item an instance of that origin, ADR-228), else the type's
 * definition.
 */
/**
 * Part types whose new node is an original's instance though they are no palette reusable: S2
 * TableView's data cell is `Cell > Text{children}` (S2 `cellContent` span — 2026-11-19).
 */
const PART_ORIGINS: Readonly<Record<string, string>> = {
  Cell: "component-table-cell",
};

export function catalogPaletteDefinitionId(
  library: CatalogLibrary,
  type: string,
): LibraryDefinitionId {
  const reusableId = getReusableOriginId(type) ?? PART_ORIGINS[type];
  const origin = reusableId && `lib:definition:origin-${reusableId}`;
  return origin && library.definitions.has(origin as LibraryDefinitionId)
    ? (origin as LibraryDefinitionId)
    : catalogTypeDefinitionId(type);
}

/**
 * The definition a palette item places and the initial props it gives that definition. A creation
 * variant may place another definition than its type's origin: the palette's Gantt (a Table
 * variant, `schedulePreset: "gantt"`) is the Gantt group origin (ADR-323 — `GANTT_GROUP_ID`),
 * which takes none of the Table's props. The palette insert and the Library card's Types line
 * read this one answer (2026-12-03: the card drew a Table with `schedulePreset`, a prop the
 * Table does not accept, and the Library page failed to open).
 */
export function catalogPaletteItemDefinition(
  library: CatalogLibrary,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
): {
  definitionId: LibraryDefinitionId;
  initialProps?: Readonly<Record<string, unknown>>;
} {
  if (type === "Table" && initialProps?.schedulePreset === "gantt")
    return { definitionId: GANTT_GROUP_ID };
  return {
    definitionId: catalogPaletteDefinitionId(library, type),
    initialProps,
  };
}

/**
 * The own props a new node of a palette type starts with: the type's creation defaults (the old
 * palette's `getDefaultProps` — a Text's text, an Icon's glyph …) and the item's initial props,
 * kept where the definition accepts the key and the value differs from what a new node of it shows
 * (`readDefinitionProp` — a composite origin's template root values included), so editing
 * the definition still reaches the node and a placed instance lists no Overrides it did not make
 * (2026-11-16: every palette Chart listed ~30 — the Chart origin's values are its template's).
 */
export function catalogCreationProps(
  reader: CatalogReader,
  definitionId: LibraryDefinitionId,
  type: string,
  initialProps?: Readonly<Record<string, unknown>>,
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
    if (
      JSON.stringify(readDefinitionProp(reader, definitionId, key)) !==
      JSON.stringify(value)
    )
      props[key] = { kind: "set", value } as PropWrites[string];
  }
  return props;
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

const parentOf = (target: EditTarget): NodeParent =>
  target.kind === "node"
    ? { kind: "node", id: target.id }
    : { kind: "descendant", ownerId: target.ownerId, address: target.address };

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
  const props = catalogCreationProps(
    host.graph,
    definitionId,
    type,
    item.initialProps,
  );
  const entry: NodeEntry = {
    kind: "node",
    id: host.newId("node") as NodeId,
    definitionId,
    children: [],
    props,
    ...catalogCreationStyle(initialProps),
    descendantOverrides: [],
  };
  const placed = catalogInsertPlacement(
    host,
    (candidate) =>
      insertNodes({
        parent: parentOf(candidate.target),
        index: candidate.index,
        entries: [entry],
        rootIds: [entry.id],
        newId: host.newId,
        label: "Add element",
      }),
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
  /** Position in the parent's children; absent = the end. */
  readonly index?: number;
}

export function catalogInsertCandidates(
  host: CatalogPaletteHost,
  options?: { readonly beside?: boolean },
): CatalogInsertCandidate[] {
  const candidates: CatalogInsertCandidate[] = [];
  const [first] = host.selection();
  if (first) {
    if (!options?.beside)
      candidates.push({ target: first.target, identity: first.identity });
    let child = host.records.get(first.identity);
    let record = child && host.records.get(child.parentId);
    while (child && record) {
      const item = host.itemOfRecord(record.id);
      if (!item) break;
      candidates.push({
        target: item.target,
        identity: item.identity,
        index: record.children.indexOf(child.id) + 1,
      });
      child = record;
      record = host.records.get(record.parentId);
    }
  }
  const content = host.pageContent();
  if (content) candidates.push({ target: content });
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
