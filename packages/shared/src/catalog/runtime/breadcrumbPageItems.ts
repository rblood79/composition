/**
 * ADR-339 Decision 3 · 7 — the titles of the detail pages a Pages Breadcrumbs lists. The title is
 * read as a single-item binding reads its row (`catalogBindingKey` → the row source) and written to
 * the crumbs' own row copies (`CatalogRowBinding.cells`) — never to the Pages rows or the document.
 * It also remembers who reads what, so the reads that change it find the Breadcrumbs again.
 */
import type { CatalogGraph } from "../document/graph";
import {
  catalogPageRecordOf,
  catalogRecordField,
  catalogRouteParams,
  type CatalogPageItem,
} from "../document/pageRecord";
import type { NodeId, PageEntry } from "../document/types";
import type {
  CatalogRowBinding,
  CatalogRowSource,
} from "../resolution/resolver";
import { catalogBindingKey, type CatalogStateSource } from "./stateTemplate";

interface Reading {
  ownerId: NodeId;
  /** The chain's detail pages. */
  pageIds: readonly string[];
  /** Their answers, as read. */
  signature: string;
}

/**
 * The path that opens a `:name` page with the shown path's values: each `:name` segment is its value
 * encoded once (the router decoded it — `matchCatalogRoute`). Undefined with a value missing (the
 * Canvas has none: the route stays as written).
 */
function address(
  graph: CatalogGraph,
  pageId: string,
  params: Readonly<Record<string, string>> | undefined,
): string | undefined {
  const page = graph.getEntry(pageId as PageEntry["id"]);
  if (page?.kind !== "page" || !params) return undefined;
  if (catalogRouteParams(page.route).some((name) => !params[name]))
    return undefined;
  return page.route
    .split("/")
    .map((part) =>
      part.length > 1 && part.startsWith(":")
        ? encodeURIComponent(params[part.slice(1)]!)
        : part,
    )
    .join("/");
}

export class CatalogBreadcrumbPageItems {
  private readonly readings = new Map<string, Reading>();
  private readonly answers = new Map<string, CatalogPageItem | undefined>();
  private revision = -1;

  /** Drop the answers held for this revision (a step was taken back — its number comes again). */
  forget(): void {
    this.revision = -1;
  }

  private answer(graph: CatalogGraph, pageId: string) {
    if (this.revision !== graph.revision) {
      this.answers.clear();
      this.revision = graph.revision;
    }
    if (!this.answers.has(pageId))
      this.answers.set(pageId, catalogPageRecordOf(graph, pageId));
    return this.answers.get(pageId);
  }

  /**
   * The `name` each detail page of `trail` shows, and the address of the ones above the shown page. A page with no answer, a row still loading or
   * gone, or an empty value keeps its own name (사용자 결정 2). With no path to read a param from
   * (the Canvas) the first row is the sample (사용자 결정 5).
   */
  cells(
    graph: CatalogGraph,
    ownerId: NodeId,
    trail: readonly string[],
    state: CatalogStateSource | undefined,
    rows: CatalogRowSource,
  ): CatalogRowBinding["cells"] {
    const pageIds = trail.filter((id) => {
      const page = graph.getEntry(id as PageEntry["id"]);
      return page?.kind === "page" && catalogRouteParams(page.route).length > 0;
    });
    const at = `${ownerId}\u0000${trail.at(-1) ?? ""}`;
    if (!pageIds.length) {
      this.readings.delete(at);
      return undefined;
    }
    this.readings.set(at, {
      ownerId,
      pageIds,
      signature: this.signature(graph, pageIds),
    });
    const cells: Record<string, Record<string, unknown>> = {};
    for (const pageId of pageIds) {
      const title = this.title(graph, pageId, ownerId, state, rows);
      // (The shown page's crumb is not a link: only the ones above it need an address.)
      const route =
        pageId === trail.at(-1)
          ? undefined
          : address(graph, pageId, state?.params?.());
      if (title !== undefined || route !== undefined)
        cells[pageId] = {
          ...(title === undefined ? {} : { name: title }),
          ...(route === undefined ? {} : { route }),
        };
    }
    return Object.keys(cells).length ? cells : undefined;
  }

  /** The title of the item `pageId` shows now — undefined = the page's own name stands. */
  title(
    graph: CatalogGraph,
    pageId: string,
    ownerId: NodeId,
    state: CatalogStateSource | undefined,
    rows: CatalogRowSource,
  ): string | undefined {
    const item = this.answer(graph, pageId);
    const collection = item && graph.getEntry(item.collectionId);
    if (!item || collection?.kind !== "collection") return undefined;
    const field = catalogRecordField(collection.schema, item.titleFieldId);
    if (!field) return undefined;
    const key = catalogBindingKey(
      graph,
      `{{ params.${item.param} }}`,
      ownerId,
      state,
    );
    // (A key that does not resolve — no path — reads the first row, as the page's own single-item
    //  binding does.)
    const [row] =
      rows({
        collectionId: item.collectionId,
        fieldMap: item.keyFieldId ? { value: item.keyFieldId } : {},
        ...(key === undefined ? {} : { key }),
      }) ?? [];
    const value = row?.values[field.key];
    const text =
      typeof value === "string" || typeof value === "number"
        ? String(value).trim()
        : "";
    return text || undefined;
  }

  private signature(graph: CatalogGraph, pageIds: readonly string[]): string {
    return JSON.stringify(pageIds.map((id) => this.answer(graph, id) ?? null));
  }

  /** The Breadcrumbs whose titles come from one of these collections. */
  readersOf(graph: CatalogGraph, collections: ReadonlySet<string>): NodeId[] {
    return [...this.readings.values()]
      .filter((reading) =>
        reading.pageIds.some((id) =>
          collections.has(this.answer(graph, id)?.collectionId ?? ""),
        ),
      )
      .map((reading) => reading.ownerId);
  }

  /** Every collection a title is read from (a path change picks other rows of each). */
  collections(graph: CatalogGraph): string[] {
    return [...this.readings.values()].flatMap((reading) =>
      reading.pageIds.flatMap((id) => {
        const item = this.answer(graph, id);
        return item ? [item.collectionId] : [];
      }),
    );
  }

  /** The Breadcrumbs a step gave another answer — a single-item binding added · removed · re-keyed. */
  changed(graph: CatalogGraph): NodeId[] {
    const out: NodeId[] = [];
    for (const [at, reading] of this.readings) {
      if (graph.getEntry(reading.ownerId) === undefined)
        this.readings.delete(at);
      else if (reading.signature !== this.signature(graph, reading.pageIds))
        out.push(reading.ownerId);
    }
    return out;
  }
}
