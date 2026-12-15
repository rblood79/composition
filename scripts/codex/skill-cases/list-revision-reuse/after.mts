type Row = Record<string, unknown>;
type RowKey = string;
type RequestKey = string;
type ListKey = string;

interface StoredRow {
  row: Row;
  at: number;
}
interface QueryResult {
  keys: RowKey[];
  at: number;
  revision: number;
  source?: readonly Row[];
}
interface QueryList {
  pages: RequestKey[];
}
interface AcceptOptions {
  at: number;
  keyOf: (row: Row) => RowKey;
}

export class CollectionStore {
  readonly rows = new Map<RowKey, StoredRow>();
  readonly results = new Map<RequestKey, QueryResult>();
  readonly lists = new Map<ListKey, QueryList>();
  changeRevision = 0;
  private readonly resultsOfKey = new Map<RowKey, Set<RequestKey>>();
  private revisionSerial = 0;
  private nextRevision(): number {
    return (this.revisionSerial += 1);
  }

  accept(
    requestKey: RequestKey,
    items: readonly Row[],
    options: AcceptOptions,
  ): boolean {
    const held = this.results.get(requestKey);
    if (held && held.at > options.at) return false;
    if (held) for (const key of held.keys) this.unindex(key, requestKey);
    const keys: RowKey[] = [];
    let pristine = true;
    for (const item of items) {
      const key = options.keyOf(item);
      const stored = this.rows.get(key);
      if (stored && stored.at > options.at) {
        pristine = false;
      } else if (stored?.row !== item) {
        const before = stored?.row;
        this.rows.set(key, { row: item, at: options.at });
        if (before) this.rowChanged(key, requestKey);
      }
      keys.push(key);
      this.index(key, requestKey);
    }
    this.results.set(requestKey, {
      keys,
      at: options.at,
      revision: this.nextRevision(),
      ...(pristine ? { source: items } : {}),
    });
    return true;
  }

  startList(listKey: ListKey, first: RequestKey): void {
    this.lists.set(listKey, { pages: [first] });
  }
  appendPage(listKey: ListKey, page: RequestKey): void {
    const list = this.lists.get(listKey);
    if (!list) this.lists.set(listKey, { pages: [page] });
    else if (!list.pages.includes(page)) list.pages.push(page);
  }
  dropList(listKey: ListKey): void {
    const list = this.lists.get(listKey);
    if (!list) return;
    this.lists.delete(listKey);
    const held = new Set<RequestKey>();
    for (const other of this.lists.values())
      for (const page of other.pages) held.add(page);
    for (const page of list.pages) if (!held.has(page)) this.dropResult(page);
  }
  dropResult(requestKey: RequestKey): void {
    const result = this.results.get(requestKey);
    if (!result) return;
    this.results.delete(requestKey);
    for (const key of result.keys) {
      this.unindex(key, requestKey);
      if (!this.resultsOfKey.has(key)) this.rows.delete(key);
    }
  }

  listRevision(listKey: ListKey): string {
    const list = this.lists.get(listKey);
    const pages =
      list?.pages
        .map((page) => {
          const result = this.results.get(page);
          return result ? `${result.revision}` : "-";
        })
        .join(",") ?? "";
    return `${pages}|${this.changeRevision}`;
  }
  listRows(listKey: ListKey): readonly Row[] {
    const list = this.lists.get(listKey);
    if (!list) return [];
    if (list.pages.length === 1) return this.resultRows(list.pages[0]!);
    return list.pages.flatMap((page) => this.resultRows(page));
  }
  resultRows(requestKey: RequestKey): readonly Row[] {
    const result = this.results.get(requestKey);
    if (!result) return [];
    if (result.source) return result.source;
    const rows: Row[] = [];
    for (const key of result.keys) {
      const stored = this.rows.get(key)?.row;
      if (stored) rows.push(stored);
    }
    return rows;
  }

  private index(key: RowKey, requestKey: RequestKey): void {
    const set = this.resultsOfKey.get(key);
    if (set) set.add(requestKey);
    else this.resultsOfKey.set(key, new Set([requestKey]));
  }
  private unindex(key: RowKey, requestKey: RequestKey): void {
    const set = this.resultsOfKey.get(key);
    if (!set) return;
    set.delete(requestKey);
    if (!set.size) this.resultsOfKey.delete(key);
  }
  private rowChanged(key: RowKey, by: RequestKey): void {
    for (const requestKey of this.resultsOfKey.get(key) ?? []) {
      if (requestKey === by) continue;
      const result = this.results.get(requestKey);
      if (result)
        this.results.set(requestKey, {
          ...result,
          revision: this.nextRevision(),
          source: undefined,
        });
    }
  }
}

export interface LoadedPage {
  requestKey: RequestKey;
  items: readonly Row[];
}

export class PreviewSession {
  private readonly stores = new Map<string, CollectionStore>();
  private readonly mainLists = new Map<string, ListKey>();
  private readonly shownCache = new Map<
    string,
    { revision: string; rows: readonly Row[] }
  >();
  private sequence = 0;
  private readonly dataKey: (row: Row) => RowKey;

  constructor(dataKey: (row: Row) => RowKey) {
    this.dataKey = dataKey;
  }

  private storeOf(collectionId: string): CollectionStore {
    let store = this.stores.get(collectionId);
    if (!store) this.stores.set(collectionId, (store = new CollectionStore()));
    return store;
  }

  showLoaded(collectionId: string, page: LoadedPage, join = false): void {
    const store = this.storeOf(collectionId);
    store.accept(page.requestKey, page.items, {
      at: (this.sequence += 1),
      keyOf: this.dataKey,
    });
    const held = this.mainLists.get(collectionId);
    if (join && held) store.appendPage(held, page.requestKey);
    else {
      const listKey: ListKey = `main\u0000${page.requestKey}`;
      if (held && held !== listKey) this.dropStoreList(collectionId, held);
      store.startList(listKey, page.requestKey);
      this.mainLists.set(collectionId, listKey);
    }
  }

  dropMainList(collectionId: string): void {
    const held = this.mainLists.get(collectionId);
    if (!held) return;
    this.mainLists.delete(collectionId);
    this.dropStoreList(collectionId, held);
  }
  private dropStoreList(collectionId: string, listKey: ListKey): void {
    this.stores.get(collectionId)?.dropList(listKey);
    const prefix = `${collectionId}\u0000${listKey}\u0000`;
    for (const key of [...this.shownCache.keys()])
      if (key.startsWith(prefix)) this.shownCache.delete(key);
  }

  collectionItems(collectionId: string): readonly Row[] {
    const listKey = this.mainLists.get(collectionId);
    return listKey ? this.shownRows(collectionId, listKey) : [];
  }

  private shownRows(collectionId: string, listKey: ListKey): readonly Row[] {
    const store = this.storeOf(collectionId);
    const cacheKey = `${collectionId}\u0000${listKey}\u0000`;
    const revision = store.listRevision(listKey);
    const held = this.shownCache.get(cacheKey);
    if (held && held.revision === revision) return held.rows;
    const rows = store.listRows(listKey);
    this.shownCache.set(cacheKey, { revision, rows });
    return rows;
  }
}
