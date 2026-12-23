import { CatalogGraph, createCatalogGraph } from "../document/graph";
import { CatalogValidationError } from "../document/validation";
import { loadFormulaEngine } from "../../collections/formula/engine";
import type { CatalogLibrary, EntryId } from "../document/types";
import {
  applyCatalogTransaction,
  type CatalogOperation,
} from "../transactions/transaction";
import {
  CATALOG_PREVIEW_PAYLOAD_VERSION,
  parseCatalogPreviewMessage,
  type CatalogPreviewSnapshotRequest,
} from "./protocol";

/**
 * What the replica did with one message.
 * - `snapshot` / `delta`: applied; the graph and revision moved.
 * - `stale`: an older or already held revision; nothing changed.
 * - `gap`: the delta does not start at the held revision (or is for another project); not
 *   applied, a snapshot was requested once.
 * - `rejected`: a catalog payload the validator refused; the last good graph stays. A rejected
 *   delta also requests a snapshot; a rejected snapshot does not (asking again would loop).
 * - `ignored`: not a catalog payload of this version (old canonical messages included).
 */
export type CatalogPreviewReceipt =
  | { readonly kind: "snapshot" | "delta"; readonly revision: number }
  | { readonly kind: "stale" | "gap" | "ignored" }
  | { readonly kind: "rejected"; readonly error: unknown };

export interface CatalogPreviewUpdate {
  readonly graph: CatalogGraph;
  readonly projectId: EntryId<"project">;
  readonly revision: number;
  /** Entries whose resolved view may differ; `all` after a snapshot. */
  readonly invalidatedIds: readonly string[] | "all";
}

/**
 * ADR-248 §4.3 Preview replica: holds its own graph, applies a snapshot or a delta that starts at
 * the held editor revision, and never applies a stale or out-of-order message. A delta is one
 * `sync` transaction through the shared validator, so an invalid delta leaves the replica exactly
 * at its last good revision.
 */
export class CatalogPreviewReceiver {
  private current: CatalogGraph | undefined;
  private heldRevision: number | null = null;
  private awaitingSnapshot = false;
  /**
   * ADR-351 — messages held while the formula engine a snapshot's check needs loads: that snapshot
   * (a newer one takes its place) and what came after it, in order.
   */
  private held: unknown[] | undefined;
  /** The engine could not be loaded: documents open without its check, computed cells empty. */
  private engineMissing = false;
  private readonly listeners = new Set<
    (update: CatalogPreviewUpdate) => void
  >();

  constructor(
    private readonly library: CatalogLibrary,
    private readonly requestSnapshot: (
      request: CatalogPreviewSnapshotRequest,
    ) => void,
    /**
     * Applies a delta's operations to the held graph as one step (e.g. a replica runtime's
     * `sync`, so its view consumers take it). It must leave the graph unchanged when it throws.
     * Default: one `sync` transaction on the graph.
     */
    private readonly apply: (
      graph: CatalogGraph,
      ops: readonly CatalogOperation[],
    ) => void = (graph, ops) => {
      applyCatalogTransaction(graph, {
        projectId: graph.projectId,
        expectedRevision: graph.revision,
        ops,
        history: { kind: "skip", reason: "sync" },
      });
    },
  ) {}

  get graph(): CatalogGraph | undefined {
    return this.current;
  }
  get revision(): number | null {
    return this.heldRevision;
  }
  get projectId(): EntryId<"project"> | null {
    return this.current?.projectId ?? null;
  }
  subscribe(listener: (update: CatalogPreviewUpdate) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Ask for a snapshot now (first load, or a request that went unanswered). */
  request(): void {
    this.awaitingSnapshot = true;
    this.requestSnapshot({
      type: "CATALOG_SNAPSHOT_REQUEST",
      version: CATALOG_PREVIEW_PAYLOAD_VERSION,
      projectId: this.projectId,
      haveRevision: this.heldRevision,
    });
  }
  private requestOnce(): void {
    if (!this.awaitingSnapshot) this.request();
  }

  receive(value: unknown): CatalogPreviewReceipt {
    const message = parseCatalogPreviewMessage(value);
    if (!message) return { kind: "ignored" };
    if (this.held) {
      if (message.type === "CATALOG_SNAPSHOT") this.held = [value];
      else this.held.push(value);
      return { kind: "ignored" };
    }
    const sameProject = message.projectId === this.projectId;
    if (message.type === "CATALOG_SNAPSHOT") {
      if (
        sameProject &&
        this.heldRevision !== null &&
        message.revision < this.heldRevision
      )
        return { kind: "stale" };
      let graph: CatalogGraph;
      try {
        if (message.document.projectId !== message.projectId)
          throw new Error("CATALOG_PREVIEW_PROJECT_MISMATCH");
        graph = createCatalogGraph(message.document, this.library, {
          withoutEngine: this.engineMissing,
        });
      } catch (error) {
        // (ADR-351 — a document whose check needs the formula engine: the same snapshot is read
        //  again once it is here, then the edits made meanwhile.)
        if (
          error instanceof CatalogValidationError &&
          error.code === "DERIVED_ENGINE_NOT_READY"
        ) {
          this.held = [value];
          const read = () => {
            const messages = this.held ?? [];
            this.held = undefined;
            messages.forEach((message) => this.receive(message));
          };
          loadFormulaEngine().then(read, (error: unknown) => {
            console.error("[CatalogPreview] formula engine:", error);
            this.engineMissing = true;
            read();
          });
          return { kind: "ignored" };
        }
        return { kind: "rejected", error };
      }
      this.current = graph;
      this.heldRevision = message.revision;
      this.awaitingSnapshot = false;
      this.publish("all");
      return { kind: "snapshot", revision: message.revision };
    }
    const graph = this.current;
    if (!graph || !sameProject) {
      this.requestOnce();
      return { kind: "gap" };
    }
    if (message.revision <= this.heldRevision!) return { kind: "stale" };
    if (message.baseRevision !== this.heldRevision || this.awaitingSnapshot) {
      this.requestOnce();
      return { kind: "gap" };
    }
    const ops: CatalogOperation[] = [
      ...message.changed.map(
        (entry) => ({ kind: "put", entry }) as CatalogOperation,
      ),
      // A removed id is one absent at the delta's revision. One the replica never held (made and
      // taken away between two of the Builder's flushes) is already absent — removing it would
      // refuse the whole delta (`ENTRY_NOT_FOUND`) and cost a snapshot.
      ...message.removedIds
        .filter((id) => graph.getEntry(id) !== undefined)
        .map((id) => ({ kind: "remove", id }) as CatalogOperation),
    ];
    const touched = [
      ...message.changed.map((entry) => entry.id),
      ...message.removedIds,
    ];
    let invalidated: Set<string>;
    try {
      const before = graph.collectAffectedIds(touched);
      // (A delta whose every id was made and removed in between changes nothing here.)
      if (ops.length) this.apply(graph, ops);
      // ADR-265 (C1): no index changed (no edge, no definition override) = the same walk — as
      // the Builder runtime's step.
      const sameWalk =
        !ops.length ||
        (graph.metrics.transactionIndexEdgesUpdated === 0 &&
          !touched.some((id) => id.startsWith("project:definitionOverride:")));
      invalidated = sameWalk
        ? new Set(before)
        : new Set([...before, ...graph.collectAffectedIds(touched)]);
    } catch (error) {
      this.requestOnce();
      return { kind: "rejected", error };
    }
    this.heldRevision = message.revision;
    this.publish([...invalidated]);
    return { kind: "delta", revision: message.revision };
  }

  private publish(invalidatedIds: readonly string[] | "all"): void {
    const update: CatalogPreviewUpdate = {
      graph: this.current!,
      projectId: this.current!.projectId,
      revision: this.heldRevision!,
      invalidatedIds,
    };
    for (const listener of [...this.listeners]) listener(update);
  }
}
