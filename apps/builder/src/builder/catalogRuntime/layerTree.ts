import { isLibrarySamplePart } from "./originViewNode";
import { CAROUSEL_INDICATOR_TEMPLATE } from "../../../../../packages/shared/src/catalog/document/carouselOrigins";
import {
  catalogFixedPart,
  catalogPartSource,
} from "../../../../../packages/shared/src/catalog/document/originFork";
import { docCounters } from "../../../../../packages/shared/src/catalog/docCounters";
import { isBodyType } from "@composition/shared";
import { moveNodes } from "../../../../../packages/shared/src/catalog/commands";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  CATALOG_EMPTY_STATE_COLLECTIONS,
  catalogIsEmptyState,
} from "../../../../../packages/shared/src/catalog/nesting/nestingRules";
import {
  catalogComponentPageStored,
  catalogComponentsPageRows,
} from "./componentsPage";
import {
  catalogDeclaredAt,
  catalogFrameShownName,
  catalogNamedAt,
} from "./frameName";
import {
  catalogInsertParent,
  catalogParentOfNode,
  catalogPlaceAmong,
  type CatalogPlace,
} from "./insertParent";
import {
  componentsViewRoot,
  isComponentsView,
  isComponentsViewRoot,
  isProjectComponentsView,
  originOfEditableSample,
} from "./originView";
import type { CatalogComponentsViewId } from "./originViewNode";
import type { CatalogDefinitionViewId } from "./session";
import type { CatalogCommand } from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type {
  CatalogReader,
  EntryId,
  LibraryTemplateId,
  NodeId,
} from "../../../../../packages/shared/src/catalog/document/types";
import type { CatalogPosition } from "../../../../../packages/shared/src/catalog/resolution/positions";
import type { CatalogStepListener } from "./controller";
import type { CatalogReadModel } from "./readModel";

/** One Layers row: its key is the drawn record identity (the Canvas selection's key). */
export interface CatalogLayerNode {
  readonly id: string;
  readonly parentId: string | null;
  readonly depth: number;
  readonly hasChildren: boolean;
  /** Present only while the row is expanded (collapsed rows are not read further). */
  readonly children?: CatalogLayerNode[];
  readonly name: string;
  readonly typeName: string;
  readonly position: CatalogPosition;
  /** The page body row (not draggable, not deletable). */
  readonly body: boolean;
  /**
   * The old row's editing-semantics mark: `instance` = a component instance (a project component
   * or a library origin), `origin` = the component being edited (the definition view's root).
   */
  readonly role?: "origin" | "instance";
  /** An ancestor is a component; owned slot content is an internal node too. */
  readonly insideComponent?: true;
  /**
   * The slot role a layout slot declares (`header`, `main` …): its row shows it, in the layout
   * and on a page that uses the layout (the slot positions under the page body).
   */
  readonly slot?: string;
  /**
   * A component's origin on the Local page (ADR-279 — the definition's template root): its row
   * has no delete button (the card's delete button deletes the component).
   */
  readonly keptOrigin?: true;
  readonly fixedPart?: true;
  /**
   * A collection's EmptyState (its IllustratedMessage — RAC `renderEmptyState`, 2026-10-23): it
   * goes only with its collection, so its row has no delete button (`removeTargets` refuses too).
   */
  readonly emptyState?: true;
  /**
   * A Table's hidden column the Builder keeps (ADR-315 Phase 4 — a Column 「Hidden by default」
   * and its Cells): listed, so the author selects it, but not drawn on the Canvas.
   */
  readonly columnHidden?: true;
  /**
   * ADR-310 Decision 3 — the rows' template of a bound collection (its item marked `repeat`): the
   * row shows a repeat icon and `count` = the data rows it draws (absent while the rows are unknown).
   */
  readonly repeat?: {
    readonly count?: number;
    /** Data-row keys a static item of the list already has (ADR-310 §4.6). */
    readonly keyConflicts?: readonly string[];
  };
}

/** The data rows one row holds (4e-6-36): the drawn rows and the count the sample leaves out. */
export interface CatalogBoundLayerRows {
  readonly itemType?: string;
  readonly rows: readonly {
    id: string;
    name: string;
    typeName: string;
  }[];
  readonly more?: number;
  /** ADR-310 §4.6 — data-row keys a static item of the list already has (a diagnostic). */
  readonly keyConflicts?: readonly string[];
}

/** What the Layers tree reads from the open project (`CatalogWorkspace`). */
export interface CatalogLayerTreeHost {
  readonly readModel: CatalogReadModel;
  readonly graph: CatalogReader;
  subscribeSteps(listener: CatalogStepListener): () => void;
  /**
   * The drawn data rows a row holds; `undefined` = none (unbound or rows unknown: the item
   * positions are listed). Absent = no bound rows.
   */
  boundRows?(position: CatalogPosition): CatalogBoundLayerRows | undefined;
  /** Data rows changed outside the document (the bound rows are read again). */
  subscribeBoundRows?(listener: () => void): () => void;
  /**
   * The workspace built a new root: the project components page was laid out again after a step
   * (a component made, deleted, undone) — its card rows are read from the new page entries.
   */
  subscribeRoot?(listener: () => void): () => void;
  /**
   * Whether a template position is absent by its parent's empty prop (a Checkbox's Description
   * without `description`): nothing renders it, so it has no row. Owned nodes are always listed.
   */
  absentByValue?(position: CatalogPosition): boolean;
  /**
   * Whether a collection's row is one the Canvas does not draw (2026-10-23 user report): its empty
   * state (EmptyState) while it has items, its item positions while its loaded data is empty.
   */
  collectionRowHidden?(position: CatalogPosition, parentType: string): boolean;
  /** Whether a Column · Cell is a hidden column the Builder keeps (ADR-315 Phase 4). */
  columnHidden?(position: CatalogPosition): boolean;
  /**
   * Whether a position has a drawn record (ADR-310: a bound list's rows' template draws nothing
   * while its loaded data is empty — its row counts 0 rows, not unknown).
   */
  recordDrawn?(position: CatalogPosition): boolean;
  /**
   * Changes whenever anything the rows read changes (the workspace's `layerInputsVersion`): a tree
   * read at mount connects without reading again when it is the same. Absent = always read again.
   */
  inputsVersion?(): string;
}

const typeNameOf = (graph: CatalogReader, position: CatalogPosition) => {
  try {
    return definitionTypeName(graph, position.definitionId);
  } catch {
    return position.definitionId;
  }
};
const slotOf = (graph: CatalogReader, position: CatalogPosition) => {
  // A locked sample collapses its template root. The root still supplies its slot badge.
  const sample = originOfEditableSample(position.sourceId);
  if (sample) {
    const root = graph.library.definitions.get(sample)?.templateRootId;
    if (root?.startsWith("lib:"))
      return graph.library.templates.get(root as LibraryTemplateId)?.slot?.name;
  }
  return catalogDeclaredAt(graph, position.target)?.slot?.name;
};
/**
 * A row's name: the node's own name, a slot's role (`catalogNamedAt`), a collection's empty state
 * (its IllustratedMessage — RAC `renderEmptyState`, 2026-10-23), else its type. A frame's name is
 * `catalogFrameShownName` — the one the Design panel title reads (ADR-316).
 */
const nameOf = (
  graph: CatalogReader,
  position: CatalogPosition,
  typeName: string,
  parentType: string | undefined,
) =>
  typeName === "frame"
    ? catalogFrameShownName(graph, position.target)
    : (catalogNamedAt(graph, position.target) ??
      (isEmptyState(typeName, parentType) ? "EmptyState" : typeName));
/** A collection's direct IllustratedMessage — its EmptyState (RAC `renderEmptyState`). */
/** The rows a Table's hidden column marks (ADR-315 Phase 4). */
const COLUMN_TYPES: ReadonlySet<string> = new Set(["Column", "Cell"]);
const isEmptyState = (typeName: string, parentType: string | undefined) =>
  catalogIsEmptyState(typeName, parentType);
/**
 * A row's mark: a component's origin in place (ADR-260) and the definition view's root are the
 * origin, as is a built-in origin's sample on the Components page (whose own root is only the
 * page); a component's instance is an instance.
 */
const roleOf = (
  graph: CatalogReader,
  position: CatalogPosition,
  parentId: string | null,
  definitionView: boolean,
): CatalogLayerNode["role"] => {
  const nodeId =
    position.target.kind === "node" ? position.target.id : undefined;
  if (originOfEditableSample(nodeId)) return "origin";
  // ADR-279: a project component's template root (the Local page's ◆) is its origin.
  if (nodeId) {
    const definitionId = graph.definitionOfTemplateRoot(nodeId);
    // (ADR-282: an unlocked library origin's copy root — the Library page's ◆ — too.)
    if (definitionId?.startsWith("lib:")) return "origin";
    const definition = definitionId ? graph.getEntry(definitionId) : undefined;
    if (definition?.kind === "definition" && definition.usage !== "layout")
      return "origin";
  }
  if (definitionView && parentId === null)
    return isComponentsViewRoot(nodeId) ? undefined : "origin";
  // A position of an instance's template is an instance too when its row is one (a
  // ToggleButtonGroup's "Toggle 1" — a ToggleButton origin row, user 2026-10-14).
  const definitionId = String(position.definitionId);
  if (definitionId.startsWith("lib:definition:origin-")) return "instance";
  // A page body that is a layout's instance is not a component instance.
  const definition = definitionId.startsWith("project:definition:")
    ? graph.getEntry(definitionId)
    : undefined;
  return definition?.kind === "definition" && definition.usage !== "layout"
    ? "instance"
    : undefined;
};
const sameNode = (a: CatalogLayerNode, b: CatalogLayerNode) =>
  a.role === b.role &&
  a.insideComponent === b.insideComponent &&
  a.slot === b.slot &&
  a.keptOrigin === b.keptOrigin &&
  a.fixedPart === b.fixedPart &&
  a.emptyState === b.emptyState &&
  a.columnHidden === b.columnHidden &&
  a.repeat?.count === b.repeat?.count &&
  String(a.repeat?.keyConflicts ?? "") ===
    String(b.repeat?.keyConflicts ?? "") &&
  !a.repeat === !b.repeat &&
  a.parentId === b.parentId &&
  a.depth === b.depth &&
  a.hasChildren === b.hasChildren &&
  a.name === b.name &&
  a.typeName === b.typeName &&
  a.position === b.position &&
  a.children?.length === b.children?.length &&
  (a.children ?? []).every((child, index) => child === b.children![index]);

/**
 * ADR-248 Phase 4e-4: the Layers tree of one page over the read model — the page's rows and, for
 * each expanded row, its child rows (a collapsed row reads only whether it has children). Row lists
 * come from the read model's cached reads (a published step recomputes only the lists whose
 * entries changed); a row's name is re-read only when its node changed. An unchanged row keeps its
 * object, so the tree re-renders only the rows that changed.
 */
export class CatalogLayerTreeStore {
  private expanded: ReadonlySet<string> = new Set();
  /** `snapshotWith` is reading: the rebuild tells no listener. */
  private silent = false;
  private snapshot: readonly CatalogLayerNode[] = [];
  private nodes = new Map<string, CatalogLayerNode>();
  /** Row-list subscriptions: "page" or a row identity → unsubscribe. */
  private readonly rowSubscriptions = new Map<string, () => void>();
  /** Visible owned node rows: node id → its row identities. */
  private visibleNodes = new Map<string, string[]>();
  /**
   * ADR-316: the frame rows inside instances by the ids their element comes from (the owning
   * instance · the instances and template positions of its address) — a patch on the instance
   * renames the row without the row list changing.
   */
  private frameRows = new Map<string, string[]>();
  /** Template rows judged by `absentByValue` and the judgment (a prop edit can flip it). */
  private valueGated: readonly {
    position: CatalogPosition;
    absent: boolean;
  }[] = [];
  /**
   * A collection's rows judged by `collectionRowHidden` and the judgment: a binding, a data load or
   * an item removed flips it without the row list changing (2026-10-23 user report 「동기화가
   * 느리다 — empty 를 선택하니 갱신」).
   */
  private collectionGated: readonly {
    position: CatalogPosition;
    parentType: string;
    hidden: boolean;
  }[] = [];
  /** ADR-315 — the Column · Cell rows judged by `columnHidden`, with the judgment. */
  private columnGated: readonly {
    position: CatalogPosition;
    hidden: boolean;
  }[] = [];
  /**
   * ADR-310 — the bound lists whose rows' template row shows a key conflict, with the conflicts
   * read: a static item's key edit flips it without its row list changing.
   */
  private repeatGated: readonly {
    parent: CatalogPosition;
    conflicts: string;
  }[] = [];
  private readonly listeners = new Set<() => void>();
  /** Stops following the document — set while connected (`connect`). */
  private disconnectHost: (() => void) | undefined;
  private rowsChanged = false;
  private disposed = false;
  /** The host's `inputsVersion` at the last read, and the row lists that read wanted. */
  private readVersion: string | undefined;
  private wanted: ReadonlySet<string> = new Set();

  /** Reads the rows once; `connect` follows the document (a component connects in its effect). */
  constructor(
    private readonly host: CatalogLayerTreeHost,
    /** A page, or the definition of the definition edit view. */
    readonly ownerId: EntryId<"page"> | CatalogDefinitionViewId,
  ) {
    this.rebuild();
  }

  /**
   * Follows the document — its steps, bound rows, root and the read row lists — from now (the rows
   * read again first); returns the stop. Connecting again while connected is the same connection.
   */
  connect(): () => void {
    if (this.disposed) return () => {};
    if (this.disconnectHost) return this.disconnectHost;
    const host = this.host;
    // Connected after the read model: its step listener has recomputed the row lists by now.
    const unsubscribeSteps = host.subscribeSteps(({ result }) => {
      const counting = process.env.NODE_ENV === "development";
      const renamed = [...result.changedIds].some((id) =>
        [
          ...(this.visibleNodes.get(id) ?? []),
          ...(this.frameRows.get(id) ?? []),
        ].some((identity) => {
          if (counting) docCounters.layersRenameChecked += 1;
          const node = this.nodes.get(identity);
          return (
            node &&
            (nameOf(
              host.graph,
              node.position,
              node.typeName,
              node.parentId
                ? this.nodes.get(node.parentId)?.typeName
                : undefined,
            ) !== node.name ||
              slotOf(host.graph, node.position) !== node.slot)
          );
        }),
      );
      // The project components page: its few rows are read again each step (a component made,
      // renamed or deleted).
      // A parent prop edit shows or hides a value-gated part without its row list changing.
      const gated = this.valueGated.some(({ position, absent }) => {
        if (counting) docCounters.layersGatedChecked += 1;
        return (host.absentByValue?.(position) ?? false) !== absent;
      });
      // ADR-315: a Column's 「Hidden by default」 flips its mark without the row list changing.
      const columnFlipped = this.columnGated.some(
        ({ position, hidden }) =>
          (host.columnHidden?.(position) ?? false) !== hidden,
      );
      const collectionFlipped = this.collectionGated.some(
        ({ position, parentType, hidden }) =>
          (host.collectionRowHidden?.(position, parentType) ?? false) !==
          hidden,
      );
      // ADR-310: an item's rows' template mark moved (「템플릿 바꾸기」 · binding · unbinding), or a
      // bound list's key conflicts changed.
      const repeatFlipped = [...result.changedIds].some((id) =>
        (this.visibleNodes.get(id) ?? []).some((identity) => {
          const node = this.nodes.get(identity);
          const entry = host.graph.getEntry(id);
          return (
            node &&
            !!node.repeat !== (entry?.kind === "node" && entry.repeat === true)
          );
        }),
      );
      const conflictsChanged = this.repeatGated.some(
        ({ parent, conflicts }) =>
          String(host.boundRows?.(parent)?.keyConflicts ?? "") !== conflicts,
      );
      if (
        renamed ||
        gated ||
        collectionFlipped ||
        columnFlipped ||
        repeatFlipped ||
        conflictsChanged ||
        this.rowsChanged ||
        isProjectComponentsView(this.ownerId)
      )
        this.rebuild();
    });
    const unsubscribeBoundRows =
      host.subscribeBoundRows?.(() => this.rebuild()) ?? (() => {});
    // Unlock and relock can replace an already expanded subtree after the step.
    // Read the new rows even when the Navigator keeps the same expansion keys.
    const unsubscribeRoot =
      host.subscribeRoot?.(() => {
        if (
          isComponentsView(this.ownerId) &&
          host.graph.getEntry(
            componentsViewRoot(this.ownerId as CatalogComponentsViewId),
          )
        )
          this.rebuild();
      }) ?? (() => {});
    this.disconnectHost = () => {
      if (!this.disconnectHost) return;
      this.disconnectHost = undefined;
      unsubscribeSteps();
      unsubscribeBoundRows();
      unsubscribeRoot();
      for (const unsubscribe of this.rowSubscriptions.values()) unsubscribe();
      this.rowSubscriptions.clear();
    };
    // (Read at mount — the render — and nothing moved since: only the row lists are subscribed.
    // Reading again doubled each page switch's rows, 2026-11-12 ratchet 조사.)
    const version = host.inputsVersion?.();
    if (version !== undefined && version === this.readVersion)
      this.syncSubscriptions(this.wanted);
    else this.rebuild();
    return this.disconnectHost;
  }

  getSnapshot = (): readonly CatalogLayerNode[] => this.snapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  /** Rows to show expanded (user toggles and the selection's ancestors). */
  setExpanded(keys: ReadonlySet<string>): void {
    if (
      keys.size === this.expanded.size &&
      [...keys].every((key) => this.expanded.has(key))
    )
      return;
    this.expanded = new Set(keys);
    this.rebuild();
  }
  /**
   * The rows with `keys` expanded, read now and told to no listener — for the reader's own render
   * (`useSyncExternalStore`'s snapshot). The Layers panel set the expanded rows in a layout effect
   * before: the rows of a selection that opened a row arrived one commit late, so every such
   * selection rendered the panel twice (2026-12-03 실측 — 선택 한 번의 두 번째 commit).
   */
  snapshotWith(keys: ReadonlySet<string>): readonly CatalogLayerNode[] {
    this.silent = true;
    try {
      this.setExpanded(keys);
    } finally {
      this.silent = false;
    }
    return this.snapshot;
  }
  /** A row by identity (only the rows built: visible ones and their parents). */
  node(identity: string): CatalogLayerNode | undefined {
    return this.nodes.get(identity);
  }
  dispose(): void {
    this.disconnectHost?.();
    this.disposed = true;
    this.listeners.clear();
  }

  private rebuild(): void {
    if (this.disposed) return;
    const counting = process.env.NODE_ENV === "development";
    if (counting) docCounters.layersRebuilds += 1;
    this.rowsChanged = false;
    this.readVersion = this.host.inputsVersion?.();
    const { readModel, graph } = this.host;
    const previous = this.nodes;
    const nodes = new Map<string, CatalogLayerNode>();
    const visibleNodes = new Map<string, string[]>();
    const frameRows = new Map<string, string[]>();
    const valueGated: { position: CatalogPosition; absent: boolean }[] = [];
    const repeatGated: { parent: CatalogPosition; conflicts: string }[] = [];
    const collectionGated: {
      position: CatalogPosition;
      parentType: string;
      hidden: boolean;
    }[] = [];
    const columnGated: { position: CatalogPosition; hidden: boolean }[] = [];
    const wanted = new Set<string>(["page"]);
    // An origin's own template becomes owned nodes on unlock. Keep those rows
    // listed in both modes. A nested instance still filters its own empty parts.
    const listed = (rows: readonly CatalogPosition[]) => {
      const absentByValue = this.host.absentByValue;
      if (!absentByValue) return rows;
      return rows.filter((row) => {
        if (row.target.kind === "node") return true;
        if (
          isLibrarySamplePart(row.target.ownerId, row.target.address.instances)
        )
          return true;
        const absent = absentByValue(row);
        valueGated.push({ position: row, absent });
        return !absent;
      });
    };
    const build = (
      position: CatalogPosition,
      parentId: string | null,
      depth: number,
      parentType?: string,
      insideComponent = false,
      /** The data rows of the bound collection this row is the template of (ADR-310). */
      rowCount?: number,
      keyConflicts?: readonly string[],
    ): CatalogLayerNode => {
      if (counting) docCounters.layersRowsBuilt += 1;
      wanted.add(position.identity);
      // A derived Components page lists origins and their instances, not its drawn frames; a
      // stored one (ADR-282 Phase 3) is a page — its frames are rows as a page's are.
      const rows = listed(
        (isComponentsView(this.ownerId) &&
        !catalogComponentPageStored(graph, this.ownerId)
          ? catalogComponentsPageRows(graph, position)
          : undefined) ?? readModel.childRows(position),
      );
      const bound = this.host.boundRows?.(position);
      const typeName = typeNameOf(graph, position);
      const slot = slotOf(graph, position);
      const role = roleOf(graph, position, parentId, this.definitionOwner());
      const childrenInsideComponent = insideComponent || !!role;
      const collectionRowHidden = this.host.collectionRowHidden;
      const drawn =
        collectionRowHidden && CATALOG_EMPTY_STATE_COLLECTIONS.has(typeName)
          ? rows.filter((row) => {
              const hidden = collectionRowHidden(row, typeName);
              collectionGated.push({
                position: row,
                parentType: typeName,
                hidden,
              });
              return !hidden;
            })
          : rows;
      const children = (): CatalogLayerNode[] =>
        bound
          ? projectRows(
              position,
              drawn,
              bound,
              depth + 1,
              childrenInsideComponent,
            )
          : drawn.map((row) =>
              build(
                row,
                position.identity,
                depth + 1,
                typeName,
                childrenInsideComponent,
              ),
            );
      const count = drawn.length;
      const entry =
        position.target.kind === "node"
          ? graph.getEntry(position.target.id)
          : undefined;
      const repeats =
        (entry?.kind === "node" && entry.repeat === true) ||
        catalogPartSource(graph.library, position.sourceId) ===
          CAROUSEL_INDICATOR_TEMPLATE;
      const columnHidden =
        COLUMN_TYPES.has(typeName) &&
        (this.host.columnHidden?.(position) ?? false);
      if (COLUMN_TYPES.has(typeName) && this.host.columnHidden)
        columnGated.push({ position, hidden: columnHidden });
      const expanded = count > 0 && this.expanded.has(position.identity);
      const next: CatalogLayerNode = {
        id: position.identity,
        parentId,
        depth,
        hasChildren: count > 0,
        ...(expanded ? { children: children() } : {}),
        name: nameOf(graph, position, typeName, parentType),
        ...(isEmptyState(typeName, parentType)
          ? { emptyState: true as const }
          : {}),
        ...(columnHidden ? { columnHidden: true as const } : {}),
        ...(repeats
          ? {
              repeat: {
                ...(rowCount !== undefined
                  ? { count: rowCount }
                  : this.host.recordDrawn && !this.host.recordDrawn(position)
                    ? { count: 0 }
                    : {}),
                ...(keyConflicts?.length ? { keyConflicts } : {}),
              },
            }
          : {}),
        typeName,
        position,
        ...(catalogFixedPart(graph, position.target)
          ? { fixedPart: true as const }
          : {}),
        body: parentId === null && isBodyType(typeName),
        ...(role ? { role } : {}),
        ...(insideComponent ? { insideComponent: true as const } : {}),
        ...(slot ? { slot } : {}),
        ...((isProjectComponentsView(this.ownerId) &&
          position.target.kind === "node" &&
          graph.getEntry(graph.ownerOf(position.target.id) ?? "")?.kind ===
            "definition") ||
        // (ADR-282: an unlocked origin's copy root on the Library page — Reset takes it away.)
        (position.target.kind === "node" &&
          graph.getEntry(graph.ownerOf(position.target.id) ?? "")?.kind ===
            "definitionOverride")
          ? { keptOrigin: true as const }
          : {}),
      };
      const old = previous.get(next.id);
      const node = old && sameNode(old, next) ? old : next;
      nodes.set(node.id, node);
      if (position.target.kind === "node") {
        const list = visibleNodes.get(position.target.id) ?? [];
        list.push(node.id);
        visibleNodes.set(position.target.id, list);
      } else if (typeName === "frame") {
        const { ownerId, address } = position.target;
        for (const id of new Set<string>([
          ownerId,
          ...address.instances,
          ...address.templatePath,
        ])) {
          const list = frameRows.get(id) ?? [];
          list.push(node.id);
          frameRows.set(id, list);
        }
      }
      return node;
    };
    // ADR-310 Decision 3: a bound collection's rows are its document positions — its static items
    // and its rows' template (the item marked `repeat`, whose row shows the drawn row count; a
    // Table's Row template too — Phase 4). The data rows have no rows of their own.
    const projectRows = (
      parent: CatalogPosition,
      rows: readonly CatalogPosition[],
      bound: CatalogBoundLayerRows,
      depth: number,
      insideComponent: boolean,
    ): CatalogLayerNode[] => {
      const parentType = typeNameOf(graph, parent);
      const total = bound.rows.length + (bound.more ?? 0);
      // (ADR-310 ①: a list of several runs — each template counts its own drawn rows; the rows
      //  past the sample are the owner's run's.)
      const ownRun = (row: CatalogPosition) => {
        const entry =
          row.target.kind === "node"
            ? graph.getEntry(row.target.id)
            : undefined;
        return (
          entry?.kind === "node" &&
          entry.repeat === true &&
          !!entry.binding &&
          entry.binding.key === undefined
        );
      };
      const runs = rows.some(ownRun);
      const countOf = (row: CatalogPosition) =>
        !runs
          ? total
          : bound.rows.filter(
              (drawn) =>
                drawn.id === row.identity ||
                drawn.id.startsWith(`${row.identity}#row:`),
            ).length + (ownRun(row) ? 0 : (bound.more ?? 0));
      repeatGated.push({
        parent,
        conflicts: String(bound.keyConflicts ?? ""),
      });
      return rows.map((row) =>
        build(
          row,
          parent.identity,
          depth,
          parentType,
          insideComponent,
          countOf(row),
          bound.keyConflicts,
        ),
      );
    };
    let rows: readonly CatalogPosition[] = [];
    try {
      rows = this.definitionOwner()
        ? readModel.definitionRows(this.ownerId as CatalogDefinitionViewId)
        : readModel.pageRows(this.ownerId as EntryId<"page">);
    } catch {
      // The page is gone (removed): the panel switches page on the session's next state.
    }
    const top = rows.map((row) => build(row, null, 0));
    this.nodes = nodes;
    this.visibleNodes = visibleNodes;
    this.frameRows = frameRows;
    this.valueGated = valueGated;
    this.collectionGated = collectionGated;
    this.columnGated = columnGated;
    this.repeatGated = repeatGated;
    this.wanted = wanted;
    // (Unconnected, the rows are only read — `connect` subscribes the lists this read wanted.)
    if (this.disconnectHost) this.syncSubscriptions(wanted);
    const changed =
      top.length !== this.snapshot.length ||
      top.some((node, index) => node !== this.snapshot[index]);
    if (!changed) return;
    this.snapshot = top;
    if (this.silent) return;
    for (const listener of [...this.listeners]) listener();
  }

  /** The owner is a definition (the edit view): a project definition or a library origin. */
  private definitionOwner(): boolean {
    return (
      this.ownerId.startsWith("project:definition:") ||
      isComponentsView(this.ownerId)
    );
  }

  /** Keep each read row list subscribed (a change marks the tree for the step's rebuild). */
  private syncSubscriptions(wanted: ReadonlySet<string>): void {
    const mark = () => {
      this.rowsChanged = true;
    };
    for (const [key, unsubscribe] of this.rowSubscriptions)
      if (!wanted.has(key)) {
        unsubscribe();
        this.rowSubscriptions.delete(key);
      }
    for (const key of wanted) {
      if (this.rowSubscriptions.has(key)) continue;
      const parent =
        key === "page"
          ? this.definitionOwner()
            ? { definitionId: this.ownerId as CatalogDefinitionViewId }
            : { pageId: this.ownerId as EntryId<"page"> }
          : { position: this.nodes.get(key)!.position };
      this.rowSubscriptions.set(
        key,
        this.host.readModel.subscribeRows(parent, mark),
      );
    }
  }
}

/**
 * A Layers drop as the move command: rows dropped before/after a row go to that row's parent,
 * rows dropped on a row go into it (at the end). The parent is the row's edit target as on the
 * Canvas (ADR-261): an owned node, or an instance's slot position (its `fillSlot`); a template
 * position without a slot takes nothing. Before · after a row is that row's place in the document's
 * list (`catalogPlaceAmong`); on a row = its end. `undefined` = the drop is not a move of owned nodes; the command's own
 * checks (nesting, into itself) still decide.
 */
export function catalogLayerDropCommand(
  tree: Pick<CatalogLayerTreeStore, "node">,
  graph: CatalogReader,
  draggedIds: readonly string[],
  targetId: string,
  dropPosition: "before" | "after" | "on",
  newId: NewId,
): CatalogCommand | undefined {
  const target = tree.node(targetId);
  if (!target) return undefined;
  const parent =
    dropPosition === "on"
      ? target
      : target.parentId
        ? tree.node(target.parentId)
        : undefined;
  // (Beside a node, its own list takes the drop where the drawn parent declares no slot — a
  //  Select's items are in the root slot of the ListBox its template holds.)
  const beside = dropPosition === "on" ? undefined : target.position.target;
  const into =
    parent &&
    (catalogInsertParent(graph, parent.position.target) ??
      (beside?.kind === "node"
        ? catalogParentOfNode(graph, beside.id)
        : undefined));
  if (!parent || !into) return undefined;
  const dragged = draggedIds.map((id) => tree.node(id));
  if (
    !dragged.length ||
    dragged.some(
      (node) => !node || node.body || node.position.target.kind !== "node",
    )
  )
    return undefined;
  const ids = dragged.map(
    (node) => (node!.position.target as { id: NodeId }).id,
  );
  // Dropped on a row: at its end (a collapsed row's children are not read).
  let place: Partial<CatalogPlace> & Pick<CatalogPlace, "parent"> = {
    parent: into,
  };
  if (dropPosition !== "on") {
    const rows = parent.children ?? [];
    const row = rows.findIndex(({ id }) => id === targetId);
    place = catalogPlaceAmong(
      graph,
      into,
      rows,
      ({ position }) => position.target,
      row < 0 ? rows.length : dropPosition === "before" ? row : row + 1,
      ids,
    );
  }
  return moveNodes({
    ids,
    ...place,
    newId,
    label: "Move",
  });
}
