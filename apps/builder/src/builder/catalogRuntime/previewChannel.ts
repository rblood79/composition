import type {
  BreakpointName,
  CatalogEntry,
  EntryId,
} from "../../../../../packages/shared/src/catalog/document/types";
import {
  CATALOG_PREVIEW_PAYLOAD_VERSION,
  isCatalogPreviewSnapshotRequest,
  type CatalogPreviewDesignSystemMessage,
  type CatalogPreviewMessage,
  type CatalogPreviewViewMessage,
} from "../../../../../packages/shared/src/catalog/preview/protocol";
import {
  componentPageMembers,
  withoutComponentPageIds,
  withoutComponentPages,
} from "../../../../../packages/shared/src/catalog/document/componentPages";
import type { CatalogRuntime } from "./controller";

/**
 * ADR-248 §4.3 Builder side of the Preview payload. Nothing is sent before the Preview is ready;
 * readiness (or a snapshot request) sends one snapshot of the active project, then each published
 * step adds its changed and removed ids to one pending delta, flushed by `schedule` (a frame, or
 * at once). A delta carries only the entries it names: a leaf edit sends one entry and never
 * exports the document.
 */
export interface CatalogPreviewChannelOptions {
  /** Deliver a message to the Preview (e.g. `iframe.contentWindow.postMessage(m, origin)`). */
  post: (
    message:
      | CatalogPreviewMessage
      | CatalogPreviewViewMessage
      | CatalogPreviewDesignSystemMessage,
  ) => void;
  /** Run the flush later (coalescing the steps in between); default: at once. */
  schedule?: (flush: () => void) => void;
  /**
   * ADR-345 2c — the design system sets the Builder prepared: each goes to the Preview once per
   * Preview document, before any snapshot (or as soon as it is prepared).
   */
  designSystems?: CatalogPreviewDesignSystemFeed;
}

/** A prepared set as the Preview receives it (`CATALOG_DESIGN_SYSTEM`). */
export interface CatalogPreviewDesignSystemSource {
  readonly definition: Readonly<Record<string, unknown>>;
  /** The set's revision (a stored set's content hash; absent = a built-in set's 0). */
  readonly revision?: number;
  readonly css: string;
}
export interface CatalogPreviewDesignSystemFeed {
  prepared(): readonly CatalogPreviewDesignSystemSource[];
  subscribe(
    listener: (prepared: CatalogPreviewDesignSystemSource) => void,
  ): () => void;
}

export class CatalogPreviewChannel {
  private ready = false;
  /** The editor revision the Preview holds (last sent), or null before the first snapshot. */
  private sentRevision: number | null = null;
  private sentProject: EntryId<"project"> | null = null;
  private readonly pendingIds = new Set<string>();
  /** The editor's page and breakpoint, sent after each snapshot and when they change. */
  private pageId: EntryId<"page"> | undefined;
  private breakpoint: BreakpointName = "desktop";
  private flushScheduled = false;
  private unsubscribe: () => void;
  private readonly schedule: (flush: () => void) => void;

  /** The sets the current Preview document holds (sent since its `PREVIEW_READY`). */
  private readonly sentDesignSystems =
    new Set<CatalogPreviewDesignSystemSource>();
  private readonly stopDesignSystems: () => void;

  constructor(
    private readonly runtime: CatalogRuntime,
    private readonly options: CatalogPreviewChannelOptions,
  ) {
    this.schedule = options.schedule ?? ((flush) => flush());
    this.unsubscribe = this.listen();
    this.stopDesignSystems =
      options.designSystems?.subscribe(() => {
        if (this.ready) this.sendDesignSystems();
      }) ?? (() => {});
  }

  private sendDesignSystems(): void {
    for (const source of this.options.designSystems?.prepared() ?? []) {
      if (this.sentDesignSystems.has(source)) continue;
      this.sentDesignSystems.add(source);
      this.options.post({
        type: "CATALOG_DESIGN_SYSTEM",
        version: CATALOG_PREVIEW_PAYLOAD_VERSION,
        definition: source.definition,
        revision: source.revision,
        css: source.css,
      });
    }
  }

  private listen(): () => void {
    return this.runtime.subscribeSteps(({ result }) => {
      if (!this.ready || this.sentRevision === null) return;
      for (const id of result.changedIds) this.pendingIds.add(id);
      for (const id of result.removedIds) this.pendingIds.add(id);
      if (this.flushScheduled) return;
      this.flushScheduled = true;
      this.schedule(() => this.flush());
    });
  }

  dispose(): void {
    this.unsubscribe();
    this.stopDesignSystems();
    this.pendingIds.clear();
    this.ready = false;
  }

  /** The Preview said it is ready (a new iframe document): it holds nothing yet. */
  onReady(): void {
    this.ready = true;
    // (A new Preview document holds no set yet.)
    this.sentDesignSystems.clear();
    this.sendSnapshot();
  }
  /** A message from the Preview; returns whether it was a catalog snapshot request. */
  onPreviewMessage(value: unknown): boolean {
    if (!isCatalogPreviewSnapshotRequest(value)) return false;
    if (this.ready) this.sendSnapshot();
    return true;
  }
  /** The runtime's active project changed: follow its steps and resend. */
  onProjectSwitched(): void {
    this.unsubscribe();
    this.unsubscribe = this.listen();
    if (this.ready) this.sendSnapshot();
  }

  /**
   * The editor shows another page or breakpoint: the Preview follows (after its current
   * document). The old compare-mode iframe took the breakpoint's width and the old Preview applied
   * the responsive overrides through `@media`; the catalog Preview resolves the layers at the
   * editor's breakpoint instead.
   */
  setView(
    pageId: EntryId<"page"> | undefined,
    breakpoint: BreakpointName = "desktop",
  ): void {
    if (pageId === this.pageId && breakpoint === this.breakpoint) return;
    this.pageId = pageId;
    this.breakpoint = breakpoint;
    if (this.ready && this.sentRevision !== null) this.sendView();
  }

  /** The component pages' entries at the last send (a removed one never reached Preview). */
  private componentMembers: ReadonlySet<string> = new Set();
  private sendView(): void {
    if (!this.pageId) return;
    this.options.post({
      type: "CATALOG_VIEW",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      pageId: this.pageId,
      breakpoint: this.breakpoint,
    });
  }

  /** Send the pending delta now (the scheduled flush calls it). */
  flush(): void {
    this.flushScheduled = false;
    if (!this.ready || this.sentRevision === null || !this.pendingIds.size)
      return;
    const graph = this.runtime.graph;
    if (graph.projectId !== this.sentProject) return this.sendSnapshot();
    const changed: CatalogEntry[] = [];
    const removedIds: EntryId[] = [];
    // (The Components tab's pages are the Builder's — Preview never has them, ADR-282 Phase 3.)
    const members = componentPageMembers(
      (id) => graph.storedEntry(id),
      graph.projectId,
    );
    for (const id of this.pendingIds) {
      const entry = graph.storedEntry(id);
      if (entry) {
        if (!members.has(id)) changed.push(withoutComponentPageIds(entry));
      } else if (!this.componentMembers.has(id)) removedIds.push(id as EntryId);
    }
    this.componentMembers = members;
    this.pendingIds.clear();
    if (graph.revision === this.sentRevision) return;
    const baseRevision = this.sentRevision;
    this.sentRevision = graph.revision;
    this.options.post({
      type: "CATALOG_DELTA",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      projectId: graph.projectId,
      baseRevision,
      revision: graph.revision,
      changed,
      removedIds,
    });
  }

  private sendSnapshot(): void {
    this.sendDesignSystems();
    const graph = this.runtime.graph;
    this.pendingIds.clear();
    this.sentRevision = graph.revision;
    this.sentProject = graph.projectId;
    this.options.post({
      type: "CATALOG_SNAPSHOT",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      projectId: graph.projectId,
      revision: graph.revision,
      document: withoutComponentPages(graph.exportDocument()),
      ...(this.pageId
        ? { view: { pageId: this.pageId, breakpoint: this.breakpoint } }
        : {}),
    });
    this.componentMembers = componentPageMembers(
      (id) => graph.storedEntry(id),
      graph.projectId,
    );
    this.sendView();
  }
}
