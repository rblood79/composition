import {
  onBuilderDesignSystemPrepared,
  preparedBuilderDesignSystems,
} from "./designSystem";
import { catalogCheckedValues } from "./newValueCheck";
import { CATALOG_ROW_ITEM_TYPES } from "../../../../../packages/shared/src/catalog/document/collectionItems";
import { newCatalogEntryId } from "../../../../../packages/shared/src/catalog/document/entryId";
import { docCounters } from "./docCounters";
import { loadChartFamily } from "@composition/rendering";
import { pendingLibraryChartFamilies } from "./libraryChartFamilies";
import { catalogAutoHtmlIds } from "./attributes";
import { catalogGridAutoRows } from "./gridAutoRows";
import { catalogLooseContentPlaces } from "./layoutPreset";
import type { CatalogGraph } from "../../../../../packages/shared/src/catalog/document/graph";
import { originForksOf } from "../../../../../packages/shared/src/catalog/document/originFork";
import type {
  BreakpointName,
  DefinitionId,
  EntryId,
  LibraryDefinitionId,
  NodeId,
  NodeParent,
} from "../../../../../packages/shared/src/catalog/document/types";
import type {
  CatalogCommand,
  CatalogCommandPlan,
} from "../../../../../packages/shared/src/catalog/commands/compose";
import type { NewId } from "../../../../../packages/shared/src/catalog/commands/materialize";
import type { CatalogClipboard } from "../../../../../packages/shared/src/catalog/commands";
import {
  lockOrigins,
  unlockOrigins,
} from "../../../../../packages/shared/src/catalog/commands";
import type { CatalogPosition } from "../../../../../packages/shared/src/catalog/resolution/positions";
import { definitionTypeName } from "../../../../../packages/shared/src/catalog/commands/context";
import {
  CATALOG_EMPTY_STATE_COLLECTIONS,
  catalogEmptyStateType,
  RAC_COLLECTION_CHILD_TYPES,
} from "../../../../../packages/shared/src/catalog/nesting/nestingRules";
import type { CatalogTransactionResult } from "../../../../../packages/shared/src/catalog/transactions/transaction";
import type { LayoutEngineAPI } from "../workspace/canvas/wasm-bindings/layoutBridge";
import { CatalogAutosave } from "./autosave";
import { CatalogFillScheduler } from "./fillScheduler";
import {
  CatalogCompositionRoot,
  type CatalogFillReport,
  type CatalogRootOptions,
  type CatalogTextMeasure,
  catalogRowTemplateIdentity,
} from "./compositionRoot";
import { catalogCollectionId } from "./dataBinding";
import {
  CatalogRuntime,
  type CatalogExternalEffect,
  type CatalogStepConsumer,
} from "./controller";
import {
  CatalogPreviewChannel,
  type CatalogPreviewChannelOptions,
} from "./previewChannel";
import type { CatalogBoundLayerRows } from "./layerTree";
import { CatalogReadModel } from "./readModel";
import { catalogAbsentByOwnerValue } from "../../../../../packages/shared/src/catalog/runtime/presence";
import { CATALOG_COLUMN_HIDDEN_PROP } from "../../../../../packages/shared/src/catalog/runtime/tableTracks";
import { CatalogHistoryStore } from "./history";
import type { EditTarget } from "../../../../../packages/shared/src/catalog/document/types";
import type { OwnFields } from "../../../../../packages/shared/src/catalog/resolution/fieldSource";
import {
  catalogComponentPageBaseline,
  catalogComponentPageCreation,
  catalogLibraryPageSync,
  catalogLocalPageSync,
  catalogComponentPageStored,
  catalogProjectComponents,
  setCatalogComponentsView,
} from "./componentsPage";
import {
  catalogOriginEditCommand,
  COMPONENTS_VIEW,
  isComponentsView,
  componentsViewOfRoot,
  COMPONENT_PAGE_VIEWS,
  isLibraryOrigin,
  isProjectComponentsView,
  originCardId,
  componentPageNodeId,
  PROJECT_COMPONENTS_VIEW,
  originOfSample,
} from "./originView";
import { holdsLibraryOrigin } from "./originViewNode";
import {
  isNestedLibrarySample,
  libraryCardOwner,
  librarySample,
} from "./nestedLibraryOrigins";
import {
  CatalogSession,
  type CatalogDefinitionViewId,
  type CatalogSelectionItem,
} from "./session";
import type { SlotChromeContext } from "./slotChrome";
import type { CatalogStorage } from "./storage";
import { openCatalogPage } from "./openView";
import type { CatalogComponentsViewId } from "./originViewNode";
import type { CatalogThemeState } from "./theme";
import { createCatalogTextMeasureCache } from "./textMeasureCache";

export interface CatalogWorkspaceOptions {
  engine: LayoutEngineAPI;
  viewport: { width: number; height: number };
  /** The page size of each breakpoint (`setBreakpoint`); default: `viewport` for every one. */
  viewportOf?: (breakpoint: BreakpointName) => {
    width: number;
    height: number;
  };
  root?: CatalogRootOptions;
  slotChrome?: SlotChromeContext;
  textMeasure?: CatalogTextMeasure;
  locale?: string;
  /** When an autosave runs after a step (default: a microtask). */
  autosaveSchedule?: (run: () => void) => void;
  /**
   * The project's theme (`catalogThemeState`): installed on open and whenever a step changes it
   * (a new root in its color mode — the records re-resolve their token values).
   */
  theme?: (graph: CatalogGraph) => CatalogThemeState;
  /**
   * ADR-345 Phase 3 — a theme names a design system set this session has not registered (a built-in set
   * not used yet): the Builder prepares it and returns it, and the workspace draws the theme again. Asked
   * once per id, from the one place a theme is applied (any step — a theme activated · removed · undone).
   */
  prepareDesignSystem?: (id: string) => Promise<unknown>;
  /**
   * ADR-307: when a background fill task runs (`root.stagedLoad` roots only) — returns its cancel.
   * Default: an idle callback.
   */
  fillSchedule?: (task: () => void) => () => void;
  /** ADR-307: a background fill task's time budget in ms (default: the scheduler's). */
  fillBudget?: number;
}

/** A step touched what the theme reads: the project (active theme), a theme or a token. */
function touchesTheme(
  result: CatalogTransactionResult | undefined,
  projectId: string,
): boolean {
  if (!result) return false;
  for (const ids of [result.changedIds, result.removedIds])
    for (const id of ids)
      if (
        id === projectId ||
        id.startsWith("project:theme:") ||
        id.startsWith("project:token:") ||
        // (ADR-345 Phase 4 — a stored design system set changed: an edit · an undo · a redo · an import)
        id.startsWith("project:designSystem:")
      )
        return true;
  return false;
}

/**
 * A row list's rows by identity (the first row of an identity, as a search finds it), kept per
 * list and filled only as far as a lookup needs (ADR-265 C8). The read model keeps a row list until
 * a step changes it and never mutates it; a new list gets a new index. A record's lookup ran a
 * linear search per level each time — the overlay looks the selection up on every paint, so a pick
 * among 5k siblings searched them ~13 times; a pick near the front still reads only the front.
 */
const rowIndexes = new WeakMap<
  readonly CatalogPosition[],
  { positions: Map<string, CatalogPosition>; next: number }
>();
function rowOf(
  rows: readonly CatalogPosition[],
  identity: string,
): CatalogPosition | undefined {
  let index = rowIndexes.get(rows);
  if (!index) {
    index = { positions: new Map(), next: 0 };
    rowIndexes.set(rows, index);
  }
  const found = index.positions.get(identity);
  if (found) return found;
  while (index.next < rows.length) {
    const row = rows[index.next++]!;
    if (process.env.NODE_ENV === "development")
      docCounters.selectSiblingCompares += 1;
    const key = row.identity;
    if (!index.positions.has(key)) index.positions.set(key, row);
    if (key === identity) return row;
  }
  return undefined;
}

/** A Canvas/DOM record that stands for a document element (not a page frame or synthetic root). */
const isElementRecord = (sourceId: string) =>
  sourceId.startsWith("project:node:") || sourceId.startsWith("lib:template:");

type CanvasPageId = EntryId<"page"> | CatalogDefinitionViewId;
const isDefinitionId = (id: string | undefined): id is EntryId<"definition"> =>
  !!id?.startsWith("project:definition:");

/** The unlocked library origins and their copy roots (the Library page's ◆ cells — ADR-282). */
function libraryForksKey(graph: CatalogGraph): string {
  return JSON.stringify(
    [...originForksOf((id) => graph.getEntry(id), graph.projectId)].map(
      ([id, fork]) => [id, fork.templateRootId],
    ),
  );
}

/** Where the items of the last cut sat in their list (`shortcuts.ts` `catalogCutPlace`). */
export interface CatalogCutPlace {
  readonly rootIds: readonly NodeId[];
  readonly parent: NodeParent;
  readonly index: number;
}

/**
 * ADR-248 Phase 4e: one open project in the Builder — its runtime (history, saves), composition
 * root (Canvas and DOM records), session (selection, page), read model (panels), autosave and,
 * when a Preview is attached, its channel. Every edit goes through `execute` / `undo` / `redo`,
 * so the root's consumers take each step before it is published and the session follows it.
 */
export class CatalogWorkspace {
  readonly runtime: CatalogRuntime;
  private cachedComponents?: CatalogCompositionRoot;
  private currentRoot: CatalogCompositionRoot;
  private readonly rootListeners = new Set<() => void>();
  /** ADR-307: fills the page shells of a staged root (absent = roots are built in full). */
  private readonly fillScheduler: CatalogFillScheduler | undefined;
  private fillBusy: (() => boolean) | undefined;
  private fillShownPage: string | undefined;
  readonly session: CatalogSession;
  readonly readModel: CatalogReadModel;
  readonly autosave: CatalogAutosave;
  readonly history: CatalogHistoryStore;
  private preview: CatalogPreviewChannel | undefined;
  private themeKey: string | undefined;
  private themeState: CatalogThemeState | undefined;
  private readonly textMetrics:
    ReturnType<typeof createCatalogTextMeasureCache> | undefined;
  /** `columns: "auto"`: the monitor width the page grid's column count derives from (ADR-274). */
  private screenWidth: number | undefined;
  private colorMode: "light" | "dark" | undefined;
  /** The display's pixel ratio the engine snaps border widths to (`setDevicePixelRatio`). */
  private devicePixelRatio: number | undefined;

  constructor(
    graph: CatalogGraph,
    storage: CatalogStorage,
    private readonly options: CatalogWorkspaceOptions,
  ) {
    this.textMetrics = options.textMeasure
      ? createCatalogTextMeasureCache(options.textMeasure)
      : undefined;
    this.runtime = new CatalogRuntime(graph, storage);
    this.screenWidth = options.root?.screenWidth;
    this.devicePixelRatio = options.root?.devicePixelRatio;
    this.applyTheme();
    this.currentRoot = this.createRoot(options.root?.breakpoint ?? "desktop");
    this.session = new CatalogSession(this.runtime, {
      identityExists: (identity) =>
        this.root.domInputs.has(identity) || this.fillIdentity(identity),
    });
    // The session shows the breakpoint the root opened on (a remembered one, not only desktop).
    this.session.setBreakpoint(this.currentRoot.breakpoint);
    if (options.root?.stagedLoad) {
      this.fillScheduler = new CatalogFillScheduler(
        {
          root: () => this.currentRoot,
          currentPage: () => this.session.getSnapshot().pageId,
          filled: (report) => this.filled(report),
          report: (errors) => this.reportFill(errors),
          busy: () => !!this.fillBusy?.(),
        },
        {
          schedule: options.fillSchedule,
          ...(options.fillBudget ? { taskBudget: options.fillBudget } : {}),
        },
      );
      // A page switch needs the page's content now (up to the scheduler's cap).
      this.fillShownPage = this.session.getSnapshot().pageId;
      this.session.subscribe(() => {
        const pageId = this.session.getSnapshot().pageId;
        if (pageId === this.fillShownPage) return;
        this.fillShownPage = pageId;
        if (pageId) this.fillScheduler?.ensurePage(pageId);
      });
      this.fillScheduler.restart();
      this.filled();
    }
    this.readModel = new CatalogReadModel(this.runtime);
    this.autosave = new CatalogAutosave(this.runtime, {
      schedule: options.autosaveSchedule,
    });
    this.history = new CatalogHistoryStore(this.runtime, {
      undo: () => this.undo(),
      redo: () => this.redo(),
    });
    // ADR-282: the Library opens locked — the copies a session left unlocked and nobody edited go
    // back to the library (saved, no history entry). A failure leaves them; the project opens.
    if (originForksOf((id) => graph.getEntry(id), graph.projectId).size)
      try {
        this.root.executeOnLoad(lockOrigins());
      } catch (error) {
        console.error("[CatalogWorkspace] lock library on open:", error);
      }
  }

  /** Canvas and DOM records of the current breakpoint (`setBreakpoint` replaces it). */
  get root(): CatalogCompositionRoot {
    return this.currentRoot;
  }
  private createRoot(
    breakpoint: BreakpointName,
    reuseGeometryFrom?: CatalogCompositionRoot,
  ): CatalogCompositionRoot {
    // (ADR-319 Decision 3 — a new root ends a size preview's held paragraphs.)
    this.releaseMeasureHolds();
    const options = this.options;
    const tellRootRows = (root: CatalogCompositionRoot) => {
      if (this.currentRoot === root && !this.disposed) this.tellRows();
    };
    return new CatalogCompositionRoot(
      this.runtime,
      options.engine,
      options.viewportOf?.(breakpoint) ?? options.viewport,
      undefined,
      options.slotChrome,
      this.textMetrics?.measure,
      options.locale,
      {
        pageFrames: true,
        keepHidden: true,
        ...options.root,
        // (ADR-307: a replaced root builds the page the session shows first.)
        ...(options.root?.stagedLoad
          ? {
              stagedLoad: {
                ...options.root.stagedLoad,
                firstPage:
                  this.session?.getSnapshot().pageId ??
                  options.root.stagedLoad.firstPage,
              },
            }
          : {}),
        consumeStep: this.consumeStep,
        onDialogProjectionReady: tellRootRows,
        onProjectedRowsChanged: tellRootRows,
        // ADR-157 sample: a list built with the wrong row count is built again after the step.
        onRowSampleStale: () => this.scheduleResample(),
        // A new root derives its own tier's columns from the same monitor width (ADR-274 F5 —
        //   one layout per breakpoint switch, no carried-over count to correct next frame).
        ...(this.screenWidth ? { screenWidth: this.screenWidth } : {}),
        ...(this.colorMode ? { colorMode: this.colorMode } : {}),
        ...(this.devicePixelRatio
          ? { devicePixelRatio: this.devicePixelRatio }
          : {}),
        ...(this.definitionView ? { definitionView: this.definitionView } : {}),
        breakpoint,
        ...(reuseGeometryFrom ? { reuseGeometryFrom } : {}),
      },
    );
  }
  private readonly designSystemsAsked = new Set<string>();
  /** A theme naming a set this session does not have is drawn with the default set until it is prepared. */
  private settleMissingDesignSystem(state: CatalogThemeState | undefined) {
    const id = state?.designSystemMissing;
    const prepare = this.options.prepareDesignSystem;
    if (!id || !prepare || this.designSystemsAsked.has(id)) return;
    this.designSystemsAsked.add(id);
    void Promise.resolve(prepare(id))
      .then((set) => {
        if (set && !this.disposed) this.refreshTheme();
      })
      .catch(() => this.designSystemsAsked.delete(id));
  }
  /** Install the graph's theme when it changed; true = the root must be rebuilt. */
  private applyTheme(): boolean {
    if (process.env.NODE_ENV === "development" && this.options.theme)
      docCounters.themeStateComputed += 1;
    const state = this.options.theme?.(this.runtime.graph);
    this.settleMissingDesignSystem(state);
    if (!state || state.key === this.themeKey) return false;
    state.install();
    this.themeKey = state.key;
    this.themeState = state;
    this.colorMode = state.colorMode;
    return true;
  }
  /** A theme change or a change of Library copy roots needs a new projection.
   * Build it in the transaction instead of also resolving the outgoing tree. */
  private readonly consumeStep = (
    step: Parameters<CatalogStepConsumer>[0],
    consume: CatalogStepConsumer,
  ): ReturnType<CatalogStepConsumer> => {
    const checkTheme = touchesTheme(step.result, this.projectId);
    const checkForks =
      isComponentsView(this.definitionView) &&
      step.result.forward.some(
        (op) =>
          (op.kind === "put" && op.entry.kind === "definitionOverride") ||
          (op.kind === "remove" &&
            op.id.startsWith("project:definitionOverride:")),
      );
    if (!checkTheme && !checkForks) return consume(step);
    const graph = this.runtime.graph;
    const state = checkTheme ? this.options.theme?.(graph) : undefined;
    const theme = state && state.key !== this.themeKey ? state : undefined;
    const forks = checkForks ? libraryForksKey(graph) : this.libraryForksKey;
    const forksChanged = forks !== this.libraryForksKey;
    if (!theme && !forksChanged) return consume(step);
    const previousForks = this.libraryForksKey;
    const previousRoot = this.currentRoot;
    const previousTheme = this.themeState;
    const previousColorMode = this.colorMode;
    let engineChanged = false;
    step.onRollback(() => {
      this.libraryForksKey = previousForks;
      this.readModel.viewEntriesRelaid(false);
      this.currentRoot = previousRoot;
      this.themeState = previousTheme;
      this.themeKey = previousTheme?.key;
      this.colorMode = previousColorMode;
      if (theme) previousTheme?.install();
      if (isComponentsView(this.definitionView))
        setCatalogComponentsView(this.runtime.graph, this.definitionView);
      if (engineChanged) previousRoot.restoreLayout();
    });
    if (theme) {
      theme.install();
      this.colorMode = theme.colorMode;
    }
    if (isComponentsView(this.definitionView))
      setCatalogComponentsView(graph, this.definitionView);
    engineChanged = true;
    if (forksChanged) {
      this.options.engine.clear();
      this.currentRoot = this.createRoot(previousRoot.breakpoint);
      this.libraryForksKey = forks;
      this.readModel.viewEntriesRelaid();
    } else {
      this.currentRoot = this.createThemedRoot(previousRoot);
    }
    if (theme) {
      this.themeState = theme;
      this.themeKey = theme.key;
    }
    if (process.env.NODE_ENV === "development") docCounters.rootReplaced += 1;
    this.outsideChanges += 1;
    return () => {
      const errors: unknown[] = [];
      for (const listener of [...this.rootListeners])
        try {
          listener();
        } catch (error) {
          errors.push(error);
        }
      return errors;
    };
  };
  /** A geometry-dependent external callback retries the entire original cleared-engine path. */
  private createThemedRoot(
    previousRoot: CatalogCompositionRoot,
  ): CatalogCompositionRoot {
    const reads = previousRoot.guardGeometryReads();
    try {
      try {
        const candidate = this.createRoot(
          previousRoot.breakpoint,
          previousRoot,
        );
        if (!reads.wasRead()) return candidate;
      } catch (error) {
        if (!reads.wasRead()) throw error;
      }
    } finally {
      reads.release();
    }
    // A callback may have caught the read guard itself. Its speculative records are still
    // discarded: retry full resolution, not just layout, after clearing the engine.
    this.options.engine.clear();
    return this.createRoot(previousRoot.breakpoint);
  }
  /**
   * Re-read the theme outside a step (the OS appearance changed under a `system` theme): a
   * changed theme builds a new root, as after a step.
   */
  refreshTheme(): void {
    if (this.applyTheme()) this.rebuildThemed();
  }
  /** A new root after a theme change; the open Components page reads its colors again. */
  private rebuildThemed(): void {
    this.cachedComponents = undefined;
    if (isComponentsView(this.definitionView))
      setCatalogComponentsView(this.runtime.graph, this.definitionView);
    this.replaceRoot(this.currentRoot.breakpoint);
  }
  /** A new composition root over the same runtime (the layout engine starts empty). */
  private replaceRoot(
    breakpoint: BreakpointName,
    cached?: CatalogCompositionRoot,
  ): void {
    if (process.env.NODE_ENV === "development") docCounters.rootReplaced += 1;
    if (cached) this.releaseMeasureHolds();
    if (cached?.resumeComponents()) {
      this.currentRoot = cached;
    } else {
      this.options.engine.clear();
      this.currentRoot = this.createRoot(breakpoint);
    }
    this.session.setBreakpoint(breakpoint);
    this.session.reconcile();
    this.outsideChanges += 1;
    for (const listener of [...this.rootListeners]) listener();
    this.fillMarked.current = this.fillMarked.all = false;
    this.fillScheduler?.restart();
    this.filled();
  }
  /** After a step: a changed theme builds a new root in its color mode with its token values. */
  private afterStep(result: CatalogTransactionResult | undefined): void {
    this.cachedComponents = undefined;
    // (ADR-307: a step can leave new shells — a page added — and lets a failed root try again.
    // It can end the fill too: the last shell page removed.)
    this.fillScheduler?.restart();
    this.filled();
    // Keep the layout canvas open while it still has a frame.
    const viewed =
      this.definitionView && !isComponentsView(this.definitionView)
        ? this.runtime.graph.getEntry(this.definitionView)
        : undefined;
    if (
      this.definitionView &&
      !isComponentsView(this.definitionView) &&
      viewed?.kind !== "definition"
    ) {
      const next = this.root.layoutView
        ? this.readModel.layouts()[0]?.id
        : undefined;
      if (next) openCatalogPage(this, next);
      else this.showDefinition(undefined);
      return;
    }
    if (touchesTheme(result, this.projectId) && this.applyTheme())
      this.rebuildThemed();
    // The project components page lists the project's components: one made, renamed, dissolved
    // or deleted (an undo too) lays the page out again.
    else if (isComponentsView(this.definitionView)) {
      const key = JSON.stringify(catalogProjectComponents(this.runtime.graph));
      if (process.env.NODE_ENV === "development")
        docCounters.componentsKeyBytes += key.length;
      // Both frames are live. An origin change refreshes its card even on the inactive page.
      if (
        this.projectComponentsKey !== key ||
        this.libraryForksKey !== libraryForksKey(this.runtime.graph)
      )
        this.openComponentsView(this.definitionView);
    }
    // (No copy left — an undo of the unlock, a reset: the Library is locked again.)
    if (
      this.libraryUnlocked &&
      !originForksOf((id) => this.runtime.graph.getEntry(id), this.projectId)
        .size
    )
      this.setLibraryMode(false);
  }
  /**
   * ADR-282 (user 2026-10-24 「Library 전체 해제」): the Library page's edit mode — unlocked, every
   * ◆ is its origin's copy and takes every edit; locked (the default — not saved), its copies take
   * none and a library ◆ its root props and styles only.
   */
  private libraryUnlocked = false;
  private readonly libraryModeListeners = new Set<() => void>();
  get isLibraryUnlocked(): boolean {
    return this.libraryUnlocked;
  }
  subscribeLibraryMode(listener: () => void): () => void {
    this.libraryModeListeners.add(listener);
    return () => this.libraryModeListeners.delete(listener);
  }
  private setLibraryMode(unlocked: boolean): void {
    if (this.libraryUnlocked === unlocked) return;
    this.libraryUnlocked = unlocked;
    for (const listener of [...this.libraryModeListeners]) listener();
  }
  /**
   * Unlock the whole Library (every origin forked in one step — `unlockOrigins`) or lock it (the
   * copies nobody edited go back to the library — `lockOrigins`). One history step when the
   * document changes; the mode follows either way.
   */
  setLibraryUnlocked(unlocked: boolean): void {
    const graph = this.runtime.graph;
    const command = unlocked
      ? unlockOrigins({ newId: this.newId })
      : lockOrigins();
    let plan: CatalogCommandPlan | undefined;
    try {
      plan = command(graph.commandReader);
    } catch (error) {
      // (Every origin already unlocked: only the mode changes.)
      if ((error as { code?: string }).code !== "ORIGINS_UNLOCKED") throw error;
    }
    if (plan?.ops.length) {
      const selected = this.selectedLibraryOrigin();
      const executed = this.root.execute(() => plan!);
      this.afterStep(executed.result);
      if (selected) this.selectLibraryOrigin(selected);
    }
    this.setLibraryMode(unlocked);
  }
  /** The components the project components page was laid out with. */
  private projectComponentsKey: string | undefined;
  /** The unlocked origins the Library page was laid out with (ADR-282). */
  private libraryForksKey: string | undefined;
  /** Library and Local share one canvas. Only their active selection changes on navigation. */
  private openComponentsView(
    view: CatalogComponentsViewId,
    familiesWaited = false,
  ): void {
    const graph = this.runtime.graph;
    this.projectComponentsKey = JSON.stringify(catalogProjectComponents(graph));
    this.libraryForksKey = libraryForksKey(graph);
    // ADR-306: defer Library storage until chart family defaults are ready. Local is
    // immediately editable and Library has a derived frame during the wait.
    const pending =
      !familiesWaited && !catalogComponentPageStored(graph, COMPONENTS_VIEW)
        ? pendingLibraryChartFamilies()
        : [];
    for (const page of COMPONENT_PAGE_VIEWS) {
      if (page === COMPONENTS_VIEW && pending.length) continue;
      const plan = catalogComponentPageStored(graph, page)
        ? (isProjectComponentsView(page)
            ? catalogLocalPageSync(graph)
            : catalogLibraryPageSync(graph))?.(graph.commandReader)
        : catalogComponentPageCreation(graph, page)(graph.commandReader);
      if (plan) {
        setCatalogComponentsView(graph, undefined);
        this.runtime.load(plan.label, plan.ops);
      }
    }
    setCatalogComponentsView(graph, view);
    this.readModel.viewEntriesChanged();
    const cached = this.cachedComponents;
    this.cachedComponents = undefined;
    const breakpoint = this.currentRoot.breakpoint;
    const viewport =
      this.options.viewportOf?.(breakpoint) ?? this.options.viewport;
    this.replaceRoot(
      breakpoint,
      cached &&
        cached.metrics.revision === graph.revision &&
        cached.breakpoint === breakpoint &&
        cached.viewport.width === viewport.width &&
        cached.viewport.height === viewport.height
        ? cached
        : undefined,
    );
    if (!pending.length) return;
    void Promise.allSettled(pending.map((id) => loadChartFamily(id))).then(
      () => {
        if (
          this.disposed ||
          !isComponentsView(this.definitionView) ||
          catalogComponentPageStored(graph, COMPONENTS_VIEW)
        )
          return;
        // First storage changes card ids. Follow the current selection, including a switch to Local.
        const selected = this.selectedLibraryOrigin();
        this.openComponentsView(this.definitionView, true);
        if (selected) this.selectLibraryOrigin(selected);
      },
    );
  }
  /** A Components page node: its stored id when the project stores the page (ADR-282 Phase 3). */
  private componentPageNode(viewId: NodeId): NodeId {
    const stored = componentPageNodeId(viewId);
    return this.runtime.graph.storedEntry(stored) ? stored : viewId;
  }
  private definitionView: CatalogDefinitionViewId | undefined;
  private selectedLibraryOrigin(): LibraryDefinitionId | undefined {
    if (this.definitionView !== COMPONENTS_VIEW) return undefined;
    const selection = this.session.getSnapshot().selection;
    const target = selection.length === 1 && selection[0]?.target;
    if (!target || target.kind !== "node") return undefined;
    const id =
      originOfSample(target.id) ??
      this.runtime.graph.definitionOfTemplateRoot(target.id);
    return isLibraryOrigin(id) ? id : undefined;
  }
  private selectLibraryOrigin(id: LibraryDefinitionId): void {
    this.session.select(
      this.selectableItemsOf(librarySample(this.runtime.graph, id)),
    );
  }
  /**
   * Layouts and Components each share one canvas. Switching frames within either
   * keeps its composition root. Undefined returns to route pages.
   */
  showDefinition(
    definitionId: CatalogDefinitionViewId | LibraryDefinitionId | undefined,
  ): void {
    // A built-in origin lives on the Components page: open the page and select its sample.
    if (isLibraryOrigin(definitionId)) {
      if (!this.runtime.graph.library.definitions.has(definitionId))
        throw new Error(`CATALOG_DEFINITION_NOT_FOUND:${definitionId}`);
      this.showDefinition(COMPONENTS_VIEW);
      this.selectLibraryOrigin(definitionId);
      // Bring that component's card into view (the page is far larger than the Canvas).
      const [card] = this.itemsOfNode(
        this.componentPageNode(originCardId(libraryCardOwner(definitionId))),
        1,
      );
      if (card)
        for (const listener of [...this.recordRevealListeners])
          listener(card.identity);
      return;
    }
    // ADR-279 Decision 5: a component's origin lives on the project components page (the Local
    // page) — open it there and select the template root, as for a built-in origin.
    const viewed =
      definitionId && !isComponentsView(definitionId)
        ? this.runtime.graph.getEntry(definitionId)
        : undefined;
    if (
      viewed?.kind === "definition" &&
      viewed.usage !== "layout" &&
      viewed.templateRootId &&
      this.runtime.graph.getEntry(viewed.templateRootId)
    ) {
      this.showDefinition(PROJECT_COMPONENTS_VIEW);
      const items = this.itemsOfNode(viewed.templateRootId, 1);
      this.selectItems(items);
      if (items[0])
        for (const listener of [...this.recordRevealListeners])
          listener(items[0].identity);
      return;
    }
    if (definitionId === this.definitionView) return;
    const graph = this.runtime.graph;
    if (
      definitionId &&
      !isComponentsView(definitionId) &&
      graph.getEntry(definitionId)?.kind !== "definition"
    )
      throw new Error(`CATALOG_DEFINITION_NOT_FOUND:${definitionId}`);
    const sharedCanvas =
      (isComponentsView(this.definitionView) &&
        isComponentsView(definitionId)) ||
      (this.root.layoutView &&
        viewed?.kind === "definition" &&
        viewed.usage === "layout");
    this.definitionView = definitionId;
    this.session.setDefinitionView(definitionId);
    if (sharedCanvas) return;
    if (isComponentsView(definitionId)) {
      this.openComponentsView(definitionId);
      return;
    }
    if (isComponentsView(this.currentRoot.definitionView)) {
      this.cachedComponents =
        this.currentRoot.suspendComponents() &&
        !this.resampleScheduled &&
        catalogComponentPageStored(graph, COMPONENTS_VIEW)
          ? this.currentRoot
          : undefined;
    }
    this.projectComponentsKey = undefined;
    setCatalogComponentsView(graph, undefined);
    this.replaceRoot(this.currentRoot.breakpoint);
  }
  /**
   * Show another breakpoint: a new composition root over the same runtime (history, saves and
   * the session stay); the layout engine starts empty. Root listeners (the Canvas scene) bind the
   * new root; the session drops positions the new root does not draw.
   */
  setBreakpoint(breakpoint: BreakpointName): void {
    if (breakpoint === this.currentRoot.breakpoint) return;
    this.cachedComponents = undefined;
    this.replaceRoot(breakpoint);
  }
  /**
   * The font set changed (a custom font uploaded or removed mid-session): every text is measured
   * and drawn again — a new root over the same runtime, like a theme change (the old Canvas's
   * `syncCustomFontsWithSkia` + relayout).
   */
  refreshFonts(): void {
    this.cachedComponents = undefined;
    this.releaseMeasureHolds();
    this.textMetrics?.clear();
    this.replaceRoot(this.currentRoot.breakpoint);
  }
  /**
   * The monitor width (`screen.width`) the page grid's `columns: "auto"` derives from — the
   * camera zoom is not an input (ADR-274). True = page frames moved (the Canvas places them).
   */
  setScreenWidth(width: number): boolean {
    if (this.screenWidth !== width) this.cachedComponents = undefined;
    this.screenWidth = width;
    return this.currentRoot.setScreenWidth(width);
  }
  /**
   * The display's pixel ratio changed (the window moved to another display, or the browser zoom):
   * the engine snaps border widths to device pixels, so every box is laid out again — a new root,
   * as after a font change. True = replaced.
   */
  setDevicePixelRatio(dpr: number): boolean {
    if (!(dpr > 0) || dpr === this.devicePixelRatio) return false;
    this.devicePixelRatio = dpr;
    this.cachedComponents = undefined;
    this.replaceRoot(this.currentRoot.breakpoint);
    return true;
  }
  subscribeRoot(listener: () => void): () => void {
    this.rootListeners.add(listener);
    return () => this.rootListeners.delete(listener);
  }

  private readonly rowListeners = new Set<() => void>();
  private resampleScheduled = false;
  private disposed = false;
  /**
   * ADR-157 sample: build again the lists whose rows are not the rows their page shows (the root
   * measured their pitch in the step that just ran), then row listeners (the Canvas) follow — in a
   * task of its own: the step's task stays as long as it was (the rows dropped are past the page).
   */
  private scheduleResample(): void {
    if (this.resampleScheduled) return;
    this.resampleScheduled = true;
    setTimeout(() => {
      this.resampleScheduled = false;
      if (this.disposed) return;
      const errors = this.currentRoot.resampleRows();
      // (Nothing built again: the Canvas has nothing to follow.)
      if (!errors) return;
      this.tellRows();
      if (errors.length)
        reportError(new AggregateError(errors, "CATALOG_ROWS_DELIVERY"));
    }, 0);
  }
  /**
   * Data rows changed in the data store (its collection ids; absent = every collection): the
   * root re-resolves the bound page roots, then row listeners (the Canvas scene) follow.
   */
  refreshRows(dataCollectionIds?: readonly string[]): void {
    this.cachedComponents = undefined;
    const errors = this.currentRoot.refreshRows(
      dataCollectionIds
        ? new Set(dataCollectionIds.map((id) => catalogCollectionId(id)))
        : undefined,
    );
    this.tellRows();
    if (errors.length)
      throw new AggregateError(errors, "CATALOG_ROWS_DELIVERY");
  }
  /**
   * Variable values changed outside the document (the data store's project variables): the root
   * re-resolves the `{{ }}` readers (`names`; absent = every template), then row listeners (the
   * Canvas scene — the same outside-a-step delta) follow.
   */
  refreshState(names?: readonly string[]): void {
    this.cachedComponents = undefined;
    const errors = this.currentRoot.refreshState(
      names ? new Set(names) : undefined,
    );
    this.tellRows();
    if (errors.length)
      throw new AggregateError(errors, "CATALOG_STATE_DELIVERY");
  }
  /** ADR-307: whether any page still misses records (the background fill goes on). */
  get fillPending(): boolean {
    return !!this.fillScheduler && this.currentRoot.hasPendingFill;
  }
  private fillWasPending = false;
  private readonly fillListeners = new Set<() => void>();
  /**
   * ADR-307: `fillPending` changed — the fill ended (its last task, a step that removed the last
   * shell page, a root that failed at this revision) or began again (a new root, a page added).
   * What shows the fill (the Canvas's loading labels, its held warmup, the joined command buffer)
   * follows this.
   */
  subscribeFill(listener: () => void): () => void {
    this.fillListeners.add(listener);
    return () => this.fillListeners.delete(listener);
  }
  /**
   * ADR-307: the one place a fill is told — after a fill task (background, a page's or a node's
   * request), a step, a new root. Its records reach the row listeners, its delivery errors the
   * failure listeners, a change of `fillPending` the fill listeners; then the open's marks.
   */
  private filled(report?: CatalogFillReport): void {
    if (!this.fillScheduler) return;
    if (report?.records) this.tellRows();
    if (report?.errors.length) this.reportFill(report.errors);
    const pending = this.fillPending;
    if (pending !== this.fillWasPending) {
      this.fillWasPending = pending;
      for (const listener of [...this.fillListeners]) listener();
    }
    this.markFill();
  }
  private readonly fillMarked = { current: false, all: false };
  /**
   * ADR-307: the open's two measured moments, once per root — the shown page has every record
   * (`composition:staged.current-filled`) and every page has (`composition:staged.all-filled`).
   * The harness reads them (`perf-baseline.mjs`); a root built in full marks nothing.
   */
  private markFill(): void {
    if (!this.fillScheduler || typeof performance === "undefined") return;
    if (this.fillMarked.all) return;
    const root = this.currentRoot;
    const pending = root.pendingFillRoots({ failed: true });
    const shown = this.session.getSnapshot().pageId;
    if (
      !this.fillMarked.current &&
      !pending.some((rootId) => root.pageOfRoot(rootId) === shown)
    ) {
      this.fillMarked.current = true;
      performance.mark("composition:staged.current-filled");
    }
    if (!pending.length) {
      this.fillMarked.all = true;
      performance.mark("composition:staged.all-filled");
    }
  }
  /** ADR-307: every page, now (a reader of the whole document's records). */
  ensureAllPages(): void {
    this.fillScheduler?.ensureAll();
  }
  /** ADR-307: the pages in view, nearest first — filled before the rest (the Canvas says). */
  prioritizePages(pageIds: readonly string[]): void {
    this.fillScheduler?.prioritize(pageIds);
  }
  /** ADR-307: background fill tasks wait while this is true (a camera gesture, a drag). */
  setFillBusy(busy: (() => boolean) | undefined): void {
    this.fillBusy = busy;
  }
  /**
   * ADR-307: the records of a document node, now (a selection by node id, a command's
   * `selectAfter`): its owners down from the page root, then the node whole.
   */
  private fillNode(id: string): void {
    if (!this.fillScheduler) return;
    this.filled(this.currentRoot.fillNode(id));
  }
  private readonly fillFailureListeners = new Set<() => void>();
  /**
   * ADR-307: a fill task's delivery failed (a subscriber threw — the records stay) or its apply
   * did (rolled back): what follows the records by deltas may have missed some. The Canvas binds
   * its scene again from the records.
   */
  subscribeFillFailure(listener: () => void): () => void {
    this.fillFailureListeners.add(listener);
    return () => this.fillFailureListeners.delete(listener);
  }
  private reportFill(errors: readonly unknown[]): void {
    for (const error of errors)
      console.error("[CatalogWorkspace] fill:", error);
    for (const listener of [...this.fillFailureListeners])
      try {
        listener();
      } catch (error) {
        console.error("[CatalogWorkspace] fill failure listener:", error);
      }
  }
  /**
   * ADR-307: a record identity the root does not draw yet may sit in a page shell: the node that
   * holds it (the last of its instance path — the source itself, with no path) is filled, then the
   * identity is looked up again.
   */
  private fillIdentity(identity: string): boolean {
    if (!this.fillScheduler) return false;
    const at = identity.lastIndexOf("::");
    const holder =
      at < 0
        ? identity
        : identity.slice(0, at).split("/").at(-1) || identity.slice(at + 2);
    if (!holder) return false;
    this.fillNode(holder);
    return this.currentRoot.domInputs.has(identity);
  }
  /**
   * Changes a reader of rows sees outside a document step — data rows · state · a fill · a sample
   * (`tellRows`) and a new root. With `graph.revision` it names what the Layers tree read
   * (`layerInputsVersion`).
   */
  private outsideChanges = 0;
  private tellRows(): void {
    this.outsideChanges += 1;
    for (const listener of [...this.rowListeners]) listener();
  }
  /**
   * What the Layers tree reads changes with this (the document revision · a change outside a step):
   * a tree read at mount connects without reading again when nothing moved in between.
   */
  get layerInputsVersion(): string {
    return `${this.runtime.graph.revision}:${this.outsideChanges}`;
  }
  subscribeRows(listener: () => void): () => void {
    this.rowListeners.add(listener);
    return () => this.rowListeners.delete(listener);
  }
  /**
   * The drawn data rows a row holds (the Layers projection, 4e-6-36): its child records a bound
   * collection repeats (record identity, label — its first text — and type), the rows the Canvas
   * sample draws, and how many it does not (`more` — the collection's count past the sample).
   * `undefined` = the row holds no data rows (unbound or rows unknown: the item positions list).
   */
  /**
   * Whether a template part is absent by its parent's empty prop (`catalogAbsentByOwnerValue` — a
   * Checkbox's Description without `description`): no element, no box, so no Layers row.
   */
  rowAbsentByValue(position: CatalogPosition): boolean {
    const root = this.currentRoot;
    const records = root.domInputs;
    const record = records.get(position.identity);
    return (
      !!record &&
      catalogAbsentByOwnerValue(record, (id) => records.get(id), root.typeOf)
    );
  }
  /**
   * Whether the Canvas leaves a collection's row undrawn (Layers lists what it draws, 2026-10-23):
   * its EmptyState (RAC `renderEmptyState`) while it has items, and its item positions while its
   * loaded data is empty (no row is projected from them) — not its rows' template (ADR-310).
   */
  collectionRowHidden(position: CatalogPosition, parentType: string): boolean {
    if (!CATALOG_EMPTY_STATE_COLLECTIONS.has(parentType)) return false;
    const root = this.currentRoot;
    let type: string;
    try {
      type = definitionTypeName(this.runtime.graph, position.definitionId);
    } catch {
      return false;
    }
    if (type === catalogEmptyStateType(parentType))
      return (
        (
          root.canvasInputs.get(position.identity) ??
          root.domInputs.get(position.identity)
        )?.hidden === true
      );
    // (ADR-310: the rows' template keeps its row with no data row drawn — the author edits it.)
    const node =
      position.target.kind === "node"
        ? this.runtime.graph.getEntry(position.target.id)
        : undefined;
    if (node?.kind === "node" && node.repeat) return false;
    return (
      (RAC_COLLECTION_CHILD_TYPES[parentType] ?? []).includes(type) &&
      !root.domInputs.has(position.identity)
    );
  }
  /**
   * Whether a Column · Cell is a Table's hidden column the Builder keeps (ADR-315 Phase 4 — a
   * Column 「Hidden by default」: not drawn, but its record stays so Layers can select it).
   */
  columnHidden(position: CatalogPosition): boolean {
    return (
      this.currentRoot.domInputs.get(position.identity)?.props[
        CATALOG_COLUMN_HIDDEN_PROP
      ] === true
    );
  }
  boundRowsOf(position: CatalogPosition): CatalogBoundLayerRows | undefined {
    const root = this.currentRoot;
    const records = root.domInputs;
    const owner = records.get(position.identity);
    if (!owner) return undefined;
    const graph = this.runtime.graph;
    const typeOf = (definitionId: string) => {
      try {
        return definitionTypeName(graph, definitionId as DefinitionId);
      } catch {
        return "";
      }
    };
    const textOf = (id: string): string | undefined => {
      const record = records.get(id);
      if (!record) return undefined;
      const own = record.props.children;
      if (typeof own === "string" && own) return own;
      for (const child of record.children) {
        const text = textOf(child);
        if (text) return text;
      }
      return undefined;
    };
    const rows: CatalogBoundLayerRows["rows"][number][] = [];
    for (const id of owner.children) {
      const record = records.get(id);
      if (record?.rowIndex === undefined) continue;
      const typeName = typeOf(record.definitionId);
      rows.push({
        id,
        name: textOf(id) ?? typeName,
        typeName,
      });
    }
    if (!rows.length) {
      const type = root.typeOf(owner);
      if (owner.rowCount === 0 && (type === "Tabs" || type === "TabList"))
        return { rows: [], itemType: type === "Tabs" ? "TabPanel" : "Tab" };
      return undefined;
    }
    // (The rows past the sample are not built — ADR-157.)
    const more = root.rowRemainders().get(owner.id)?.hiddenRows ?? 0;
    // ADR-310 §4.6: a data row whose key a static item beside it has (the rows sit in the owner's
    // item level — a TagGroup's TagList, a picker's ListBox). Read off the drawn records, so a
    // static item's key edit shows at once; no row is dropped or re-keyed.
    const conflicts = (id: string): readonly string[] | undefined => {
      const record = records.get(id);
      if (!record) return undefined;
      const children = record.children.map((child) => records.get(child)!);
      const rowKeys = children
        .filter((child) => child?.rowIndex !== undefined)
        .map((child) =>
          String(child!.props.id ?? child!.props._carouselPage ?? ""),
        );
      if (rowKeys.length) {
        const statics = new Set(
          children
            .filter(
              (child) =>
                child &&
                child.rowIndex === undefined &&
                CATALOG_ROW_ITEM_TYPES.has(root.typeOf(child)) &&
                child.props.id !== undefined,
            )
            .map((child) => String(child!.props.id)),
        );
        // (ADR-310 §4.6: two runs over data that shares keys — every key in the list once.)
        const seen = new Set<string>();
        const found = [
          ...new Set(
            rowKeys.filter((key) => {
              const twice = statics.has(key) || seen.has(key);
              seen.add(key);
              return twice;
            }),
          ),
        ];
        return found.length ? found : undefined;
      }
      for (const child of record.children) {
        const found = conflicts(child);
        if (found) return found;
      }
      return undefined;
    };
    const keyConflicts = conflicts(owner.id);
    return {
      rows,
      ...(more > 0 ? { more } : {}),
      ...(keyConflicts ? { keyConflicts } : {}),
    };
  }

  private readonly revealListeners = new Set<(id: CanvasPageId) => void>();
  /** Each Navigator list pans within its own canvas. */
  revealPage(id: CanvasPageId): void {
    if (isComponentsView(id) || isDefinitionId(id)) this.showDefinition(id);
    else {
      this.session.setPage(id);
      this.showDefinition(undefined);
    }
    for (const listener of [...this.revealListeners]) listener(id);
  }
  subscribeReveal(listener: (id: CanvasPageId) => void): () => void {
    this.revealListeners.add(listener);
    return () => this.revealListeners.delete(listener);
  }
  private readonly recordRevealListeners = new Set<
    (identity: string) => void
  >();
  /** The Canvas brings a drawn record into view when asked (a component's card on its page). */
  subscribeRevealRecord(listener: (identity: string) => void): () => void {
    this.recordRevealListeners.add(listener);
    return () => this.recordRevealListeners.delete(listener);
  }

  /** Copied subtrees of this project (in memory; paste re-creates them with new ids). */
  clipboard: CatalogClipboard | undefined;
  /** Where the clipboard's list items were cut from (`undefined` = the last cut took none). */
  cutPlace: CatalogCutPlace | undefined;

  /** Asset GC memory roots: the open documents, unsaved commits, undo/redo operations, clipboard. */
  assetRootPayloads(): unknown[] {
    return [...this.runtime.assetRootPayloads(), this.clipboard];
  }

  /** New entry ids for commands that create entries (random, never reused). */
  readonly newId: NewId = newCatalogEntryId;

  get projectId(): EntryId<"project"> {
    return this.runtime.graph.projectId;
  }

  private readonly executeListeners = new Set<
    (result: CatalogTransactionResult) => void
  >();
  /**
   * One user action; its `selectAfter` nodes become the selection (their first drawn position).
   * `expectedRevision`: commit at that revision or throw `REVISION_CONFLICT` (no re-plan).
   */
  execute(
    command: CatalogCommand,
    options: { expectedRevision?: number } = {},
  ): {
    plan: CatalogCommandPlan;
    result: CatalogTransactionResult;
  } {
    // The Components page: a sample's root writes become its origin's project defaults.
    const view = this.definitionView;
    // Each element the action creates gets its author DOM id (the old `customId`) in this step.
    // What stands directly in a preset's layout takes its place among the slots, in this step.
    // Rows 「자동」 grids close the rows the step left empty (Figma), in the same step.
    // New values of closed lists are judged here (ADR-359) — the one way an edit comes in; undo,
    // redo and the Preview replica do not pass.
    const executed = this.root.execute(
      catalogCheckedValues(command, (asked) =>
        catalogAutoHtmlIds(
          this.runtime.graph,
          catalogGridAutoRows(
            catalogLooseContentPlaces(
              isComponentsView(view)
                ? catalogOriginEditCommand(
                    this.runtime.graph,
                    asked,
                    this.newId,
                    // (A locked Library: its copies take no edit — ADR-282.)
                    !this.libraryUnlocked,
                  )
                : asked,
              this.newId,
            ),
          ),
        ),
      ),
      options,
    );
    const changed = executed.plan.ops.length > 0;
    if (changed) this.afterStep(executed.result);
    if (executed.plan.selectAfter)
      this.selectItems(
        executed.plan.selectAfter.flatMap((id) => this.selectableItemsOf(id)),
      );
    if (changed)
      for (const listener of [...this.executeListeners])
        listener(executed.result);
    return executed;
  }
  /** Each user action's step after it runs (not undo / redo) — the component edit confirmation. */
  subscribeExecute(
    listener: (result: CatalogTransactionResult) => void,
  ): () => void {
    this.executeListeners.add(listener);
    return () => this.executeListeners.delete(listener);
  }
  /**
   * A change outside the document (the data store) as one history entry with its document part
   * (`command`, optional) — undo and redo run the outside effect after the document part.
   */
  recordExternal(
    label: string,
    effect: CatalogExternalEffect,
    command?: CatalogCommand,
  ): CatalogTransactionResult | undefined {
    const recorded = this.root.recordExternal(
      label,
      effect,
      command && catalogAutoHtmlIds(this.runtime.graph, command),
    );
    if (recorded.result) this.afterStep(recorded.result);
    if (recorded.plan?.selectAfter)
      this.selectItems(
        recorded.plan.selectAfter.flatMap((id) => this.selectableItemsOf(id)),
      );
    return recorded.result;
  }
  /** Join the last `count` history entries into one (an AI batch); false = not joined. */
  mergeHistory(count: number, label: string): boolean {
    return this.runtime.mergeHistory(count, label);
  }
  undo(): CatalogTransactionResult | undefined {
    const result = this.root.undo();
    this.afterStep(result);
    return result;
  }
  redo(): CatalogTransactionResult | undefined {
    const result = this.root.redo();
    this.afterStep(result);
    return result;
  }

  /** Selection items for a node's drawn positions (`limit` of them, in record order). */
  /**
   * ADR-282: an unlocked origin's copy root as its Library card's ◆ draws it — not one of the
   * instances that project it (every Button on the page is drawn from the copy root too).
   */
  libraryOriginItems(id: NodeId): CatalogSelectionItem[] {
    const records = this.root.domInputs;
    return this.itemsOfNode(id)
      .filter(({ identity }) => {
        const record = records.get(identity);
        // (Its own record — not another ◆ whose root is an instance of it, a FieldButton's.)
        if (record?.sourceId !== id) return false;
        const parent = records.get(record.parentId);
        return (
          holdsLibraryOrigin(parent?.sourceId) ||
          isNestedLibrarySample(record, records)
        );
      })
      .slice(0, 1);
  }
  /** A node's first drawn position — an unlocked origin's copy root, its Library card's ◆. */
  private selectableItemsOf(id: NodeId): CatalogSelectionItem[] {
    const own = this.runtime.graph
      .definitionOfTemplateRoot(id)
      ?.startsWith("lib:")
      ? this.libraryOriginItems(id)
      : [];
    return own.length ? own : this.itemsOfNode(id, 1);
  }
  /**
   * ADR-307: a document node's records, its page's shell filled first — a by-id read of a node
   * that may sit on a page still in shells (a Preview click, an AI tool, 「go to owner」). Idle
   * once the fill is over. (A read per frame keeps `root.recordsOfSource` — it reads again after
   * the fill.)
   */
  recordsOfNode(id: string): readonly string[] {
    this.fillNode(id);
    return this.root.recordsOfSource(id);
  }
  itemsOfNode(id: NodeId, limit = Infinity): CatalogSelectionItem[] {
    return this.recordsOfNode(id)
      .slice(0, limit)
      .map((identity) => ({ target: { kind: "node", id }, identity }));
  }

  /** The element records from the page root down to a drawn record (empty = not an element). */
  private recordChain(recordId: string): string[] {
    const records = this.root.domInputs;
    const chain: string[] = [];
    for (
      let record = records.get(recordId);
      record && isElementRecord(record.sourceId);
      record = records.get(record.parentId)
    )
      chain.unshift(record.id);
    return chain;
  }
  /** The page a drawn record is on. */
  pageOfRecord(recordId: string): EntryId<"page"> | undefined {
    const owner = this.ownerOfRecord(recordId);
    return owner?.startsWith("project:page:")
      ? (owner as EntryId<"page">)
      : undefined;
  }
  /** The page — or, in the definition edit view, the definition — that owns a drawn record's root. */
  private ownerOfRecord(
    recordId: string,
  ): EntryId<"page"> | CatalogDefinitionViewId | undefined {
    const [top] = this.recordChain(recordId);
    const source = top && this.root.domInputs.get(top)?.sourceId;
    const componentPage = componentsViewOfRoot(source);
    if (componentPage) return componentPage;
    const owner = source && this.runtime.graph.ownerOf(source);
    const kind = owner ? this.runtime.graph.getEntry(owner)?.kind : undefined;
    return kind === "page"
      ? (owner as EntryId<"page">)
      : kind === "definition" &&
          (this.root.layoutView || owner === this.definitionView)
        ? (owner as EntryId<"definition">)
        : undefined;
  }

  /**
   * The Layers row (edit target) of a drawn record: follow its parents to the page root, then find
   * the row one level at a time (reads only the entries on the way).
   */
  positionOfRecord(recordId: string): CatalogPosition | undefined {
    // A data row's records are its row template position's.
    const chain = this.recordChain(recordId).map(catalogRowTemplateIdentity);
    const owner = this.ownerOfRecord(recordId);
    if (!chain.length || !owner) return undefined;
    let rows =
      isDefinitionId(owner) || isComponentsView(owner)
        ? this.readModel.definitionRows(owner)
        : this.readModel.pageRows(owner as EntryId<"page">);
    let position: CatalogPosition | undefined;
    for (const id of chain) {
      position = rowOf(rows, id);
      if (!position) return undefined;
      rows = this.readModel.childRows(position);
    }
    return position;
  }
  /**
   * Select items; an item on another page opens that page first (the Layers tree shows the page
   * of the selection). An additive selection across pages replaces the selection.
   */
  private selectItems(
    items: readonly CatalogSelectionItem[],
    options?: { additive?: boolean },
  ): void {
    const owner = items[0] && this.ownerOfRecord(items[0].identity);
    if (
      (isComponentsView(owner) || isDefinitionId(owner)) &&
      owner !== this.definitionView
    ) {
      this.definitionView = owner;
      this.session.setDefinitionView(owner, items);
      return;
    }
    if (
      owner?.startsWith("project:page:") &&
      owner !== this.session.getSnapshot().pageId
    ) {
      this.session.setPage(owner as EntryId<"page">, items);
      return;
    }
    this.session.select(items, options);
  }
  /** Canvas picking: select drawn records (their rows' targets). */
  selectRecords(
    recordIds: readonly string[],
    options?: { additive?: boolean },
  ): void {
    const items: CatalogSelectionItem[] = [];
    for (const identity of recordIds) {
      // (ADR-307: a Layers row is built from the document — its record may not be filled yet.)
      if (!this.root.domInputs.has(identity)) this.fillIdentity(identity);
      const position = this.positionOfRecord(identity);
      if (position) items.push({ target: position.target, identity });
    }
    this.selectItems(items, options);
  }
  /**
   * A Library · Local page node's defaults — its fields as the page makes it
   * (`catalogComponentPageBaseline`): the Styles panel's "modified" marks and reset read them.
   */
  componentPageBaseline(target: EditTarget): OwnFields | undefined {
    if (target.kind !== "node") return undefined;
    const entry = catalogComponentPageBaseline(this.runtime.graph, target.id);
    return entry
      ? {
          props: entry.props,
          visual: entry.visual,
          layout: entry.layout ?? {},
          sizing: entry.sizing,
          ...(entry.responsive ? { responsive: entry.responsive } : {}),
        }
      : undefined;
  }
  /** The selection item of a drawn record (its row's target); `undefined` = not an element row. */
  itemOfRecord(identity: string): CatalogSelectionItem | undefined {
    const position = this.positionOfRecord(identity);
    return position && { target: position.target, identity };
  }

  /** Attach the Builder's Preview iframe (one at a time); returns its channel. */
  attachPreview(options: CatalogPreviewChannelOptions): CatalogPreviewChannel {
    this.preview?.dispose();
    this.preview = new CatalogPreviewChannel(this.runtime, {
      // (ADR-345 2c — the sets this Builder prepared reach the Preview before its snapshot.)
      designSystems: {
        prepared: preparedBuilderDesignSystems,
        subscribe: onBuilderDesignSystemPrepared,
      },
      ...options,
    });
    return this.preview;
  }
  detachPreview(): void {
    this.preview?.dispose();
    this.preview = undefined;
    this.setPreviewValues(undefined);
  }

  private previewValuesState: Readonly<Record<string, unknown>> | undefined;
  private readonly previewValueListeners = new Set<() => void>();
  /**
   * ADR-284 Decision 11 — the variables' values the attached Preview reports (`undefined` = no
   * Preview running: a filter's detail says 「실행 전」 and shows the defaults as defaults).
   */
  get previewValues(): Readonly<Record<string, unknown>> | undefined {
    return this.previewValuesState;
  }
  setPreviewValues(
    values: Readonly<Record<string, unknown>> | undefined,
  ): void {
    this.previewValuesState = values;
    for (const listener of this.previewValueListeners) listener();
  }
  subscribePreviewValues(listener: () => void): () => void {
    this.previewValueListeners.add(listener);
    return () => this.previewValueListeners.delete(listener);
  }

  /** The releases of the open size previews' paragraph holds (`holdMeasureParagraphs`). */
  private readonly measureHolds = new Set<() => void>();
  /**
   * ADR-319 Phase 3 (Decision 3) — a size preview (the Canvas size · spacing handles, the Styles
   * size · spacing fields) keeps the text measure's paragraphs while it lasts: one per text leaf,
   * shaped once and laid out again at each width. The returned release ends it (more than once =
   * once); a commit · cancel calls it, and a new root · a font change · `dispose` end every open
   * one (a Canvas leaving mid-drag cancels its gesture too).
   */
  holdMeasureParagraphs(): () => void {
    const hold = this.disposed ? undefined : this.textMetrics?.measure.hold?.();
    if (!hold) return () => {};
    let open = true;
    const release = () => {
      if (!open) return;
      open = false;
      this.measureHolds.delete(release);
      hold();
    };
    this.measureHolds.add(release);
    return release;
  }
  private releaseMeasureHolds(): void {
    for (const release of [...this.measureHolds]) release();
  }

  dispose(): void {
    this.releaseMeasureHolds();
    this.disposed = true;
    this.cachedComponents = undefined;
    this.fillScheduler?.stop();
    this.fillFailureListeners.clear();
    this.fillListeners.clear();
    this.rootListeners.clear();
    this.rowListeners.clear();
    this.revealListeners.clear();
    this.detachPreview();
    this.autosave.dispose();
    this.history.dispose();
    this.readModel.dispose();
    this.session.dispose();
  }
}
