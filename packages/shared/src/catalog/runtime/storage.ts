import { LIBRARY_CONTRACT_VERSION } from "../document/types";
import type {
  CatalogDocument,
  CatalogEntry,
  CatalogLibrary,
} from "../document/types";
import {
  createCatalogGraph,
  withDerivedEngine,
  type CatalogGraph,
} from "../document/graph";

export const CATALOG_DB_NAME = "composition-catalog-projects-v1";

export class CatalogStorageError extends Error {
  constructor(
    readonly code:
      | "PROJECT_EXISTS"
      | "PROJECT_NOT_FOUND"
      | "REVISION_CONFLICT"
      | "UNSUPPORTED_PROJECT_FORMAT"
      | "QUOTA_EXCEEDED"
      | "STORAGE_FAILURE",
  ) {
    super(code);
  }
}

interface StoredHead {
  projectId: string;
  format: CatalogDocument["format"];
  schemaVersion: CatalogDocument["schemaVersion"];
  libraryContractVersion: CatalogDocument["libraryContractVersion"];
  rootId: CatalogDocument["rootId"];
  revision: number;
  /** Wall-clock ms of the create and of the last commit (project list order; not document data). */
  createdAt?: number;
  updatedAt?: number;
}
interface StoredEntry {
  projectId: string;
  id: string;
  json: string;
}
export interface CatalogCommit {
  projectId: CatalogDocument["projectId"];
  expectedDurableRevision: number;
  revision: number;
  changed: readonly { id: string; json: string }[];
  removedIds: readonly string[];
}
export interface CatalogStoredProject {
  projectId: CatalogDocument["projectId"];
  revision: number;
  /** The project entry's name (absent when the record cannot be read). */
  name: string | undefined;
  /** False for a head of another format or version: opening it fails with UNSUPPORTED_PROJECT_FORMAT. */
  supported: boolean;
  createdAt: number | undefined;
  updatedAt: number | undefined;
}
export interface StorageHooks {
  beforeTransaction?: (commit: CatalogCommit) => Promise<void> | void;
  afterWritesBeforeCommit?: (commit: CatalogCommit) => void;
}

/** An IndexedDB error as a storage error (exported for the quota mapping test). */
export function failure(error: unknown): CatalogStorageError {
  if (error instanceof CatalogStorageError) return error;
  // The browser's storage quota (the header asks the user to export / free space).
  const name = (error as { name?: string } | null)?.name;
  return new CatalogStorageError(
    name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED"
      ? "QUOTA_EXCEEDED"
      : "STORAGE_FAILURE",
  );
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(failure(transaction.error));
    transaction.onerror = () => reject(failure(transaction.error));
  });
}

/** New namespace only. All serialization and optional yielding finish before opening a write transaction. */
export class CatalogStorage {
  constructor(
    private readonly factory: IDBFactory = indexedDB,
    private readonly name = CATALOG_DB_NAME,
    private readonly hooks: StorageHooks = {},
  ) {}

  private open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const request = this.factory.open(this.name, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore("heads", { keyPath: "projectId" });
        db.createObjectStore("entries", { keyPath: ["projectId", "id"] });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(failure(request.error));
    });
  }

  async create(
    document: CatalogDocument,
    library: CatalogLibrary,
  ): Promise<void> {
    // (What is stored is what was checked: the graph's document, in the form a load reads.)
    const checked = await withDerivedEngine(() =>
      createCatalogGraph(document, library).exportDocument(),
    );
    const entries: StoredEntry[] = Object.values(checked.entries).map(
      (entry) => ({
        projectId: document.projectId,
        id: entry.id,
        json: JSON.stringify(entry),
      }),
    );
    await Promise.resolve();
    const now = Date.now();
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readwrite");
      const done = transactionDone(transaction);
      const heads = transaction.objectStore("heads");
      const records = transaction.objectStore("entries");
      const lookup = heads.get(document.projectId);
      lookup.onsuccess = () => {
        if (lookup.result) {
          transaction.abort();
          return;
        }
        const head: StoredHead = {
          projectId: document.projectId,
          format: document.format,
          schemaVersion: document.schemaVersion,
          libraryContractVersion: document.libraryContractVersion,
          rootId: document.rootId,
          revision: document.revision,
          createdAt: now,
          updatedAt: now,
        };
        heads.put(head);
        for (const entry of entries) records.put(entry);
      };
      try {
        await done;
      } catch (error) {
        if (lookup.result) throw new CatalogStorageError("PROJECT_EXISTS");
        throw error;
      }
    } finally {
      db.close();
    }
  }

  async commit(commit: CatalogCommit): Promise<void> {
    // The caller captures immutable changed records at each graph revision.
    const entries: StoredEntry[] = commit.changed.map(({ id, json }) => ({
      projectId: commit.projectId,
      id,
      json,
    }));
    await this.hooks.beforeTransaction?.(commit);
    await Promise.resolve();
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readwrite");
      const done = transactionDone(transaction);
      const heads = transaction.objectStore("heads");
      const records = transaction.objectStore("entries");
      let conflict: CatalogStorageError | null = null;
      const lookup = heads.get(commit.projectId);
      lookup.onsuccess = () => {
        const old = lookup.result as StoredHead | undefined;
        if (
          old &&
          (old.format !== "composition-catalog" ||
            old.schemaVersion !== 1 ||
            old.libraryContractVersion !== LIBRARY_CONTRACT_VERSION)
        ) {
          conflict = new CatalogStorageError("UNSUPPORTED_PROJECT_FORMAT");
          transaction.abort();
          return;
        }
        if (
          !old ||
          old.revision !== commit.expectedDurableRevision ||
          commit.revision !== old.revision + 1
        ) {
          conflict = new CatalogStorageError(
            old ? "REVISION_CONFLICT" : "PROJECT_NOT_FOUND",
          );
          transaction.abort();
          return;
        }
        try {
          for (const entry of entries) records.put(entry);
          for (const id of commit.removedIds)
            records.delete([commit.projectId, id]);
          heads.put({
            ...old,
            revision: commit.revision,
            updatedAt: Date.now(),
          });
          this.hooks.afterWritesBeforeCommit?.(commit);
        } catch {
          transaction.abort();
        }
      };
      try {
        await done;
      } catch (error) {
        throw conflict ?? error;
      }
    } finally {
      db.close();
    }
  }

  /**
   * Replace a stored project's document (a project file imported into it) in one transaction: every
   * entry record goes, the document's entries come in, and the head moves one revision past the
   * stored one — a tab still editing the old document then fails its next save with a conflict.
   * Returns the stored revision.
   */
  async replace(
    document: CatalogDocument,
    library: CatalogLibrary,
  ): Promise<number> {
    // (What is stored is what was checked: the graph's document, in the form a load reads.)
    const checked = await withDerivedEngine(() =>
      createCatalogGraph(document, library).exportDocument(),
    );
    const entries: StoredEntry[] = Object.values(checked.entries).map(
      (entry) => ({
        projectId: document.projectId,
        id: entry.id,
        json: JSON.stringify(entry),
      }),
    );
    await Promise.resolve();
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readwrite");
      const done = transactionDone(transaction);
      const heads = transaction.objectStore("heads");
      const records = transaction.objectStore("entries");
      let refusal: CatalogStorageError | null = null;
      let revision = 0;
      const lookup = heads.get(document.projectId);
      lookup.onsuccess = () => {
        const old = lookup.result as StoredHead | undefined;
        if (!old) {
          refusal = new CatalogStorageError("PROJECT_NOT_FOUND");
          transaction.abort();
          return;
        }
        revision = old.revision + 1;
        records.delete(
          IDBKeyRange.bound(
            [document.projectId, ""],
            [document.projectId, "\uffff"],
          ),
        );
        for (const entry of entries) records.put(entry);
        heads.put({
          ...old,
          format: document.format,
          schemaVersion: document.schemaVersion,
          libraryContractVersion: document.libraryContractVersion,
          rootId: document.rootId,
          revision,
          updatedAt: Date.now(),
        });
      };
      try {
        await done;
      } catch (error) {
        throw refusal ?? error;
      }
      return revision;
    } finally {
      db.close();
    }
  }

  /** Stored projects for a project list: head revision and the project entry's name. */
  async list(): Promise<CatalogStoredProject[]> {
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readonly");
      const done = transactionDone(transaction);
      const records = transaction.objectStore("entries");
      const headsRequest = transaction.objectStore("heads").getAll();
      const names = new Map<string, IDBRequest>();
      headsRequest.onsuccess = () => {
        for (const head of headsRequest.result as StoredHead[])
          names.set(head.projectId, records.get([head.projectId, head.rootId]));
      };
      await done;
      return (headsRequest.result as StoredHead[]).map((head) => {
        const supported =
          head.format === "composition-catalog" &&
          head.schemaVersion === 1 &&
          head.libraryContractVersion === LIBRARY_CONTRACT_VERSION;
        const record = names.get(head.projectId)?.result as
          StoredEntry | undefined;
        let name: string | undefined;
        try {
          const entry = record && (JSON.parse(record.json) as CatalogEntry);
          if (entry?.kind === "project") name = entry.name;
        } catch {
          name = undefined;
        }
        return {
          projectId: head.projectId as CatalogDocument["projectId"],
          revision: head.revision,
          name,
          supported,
          createdAt: head.createdAt,
          updatedAt: head.updatedAt,
        };
      });
    } finally {
      db.close();
    }
  }

  /** Delete a project's head and every entry record in one transaction. */
  async remove(projectId: CatalogDocument["projectId"]): Promise<void> {
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readwrite");
      const done = transactionDone(transaction);
      const heads = transaction.objectStore("heads");
      let missing = false;
      const lookup = heads.get(projectId);
      lookup.onsuccess = () => {
        if (!lookup.result) {
          missing = true;
          transaction.abort();
          return;
        }
        heads.delete(projectId);
        transaction
          .objectStore("entries")
          .delete(IDBKeyRange.bound([projectId, ""], [projectId, "\uffff"]));
      };
      try {
        await done;
      } catch (error) {
        throw missing ? new CatalogStorageError("PROJECT_NOT_FOUND") : error;
      }
    } finally {
      db.close();
    }
  }

  /** A stored project's document, checked (its graph is built and dropped). */
  async load(
    projectId: CatalogDocument["projectId"],
    library: CatalogLibrary,
  ): Promise<CatalogDocument> {
    return (await this.loadGraph(projectId, library)).exportDocument();
  }

  /**
   * A stored project's graph — the one the check builds. Opening a project with `load` and then
   * `new CatalogGraph` checked the document and built its graph twice (66 pages, 1x: `ownedRecord`
   * · `validateView` 70 ms each over the two).
   */
  async loadGraph(
    projectId: CatalogDocument["projectId"],
    library: CatalogLibrary,
  ): Promise<CatalogGraph> {
    // (The read's entries are fresh — only the graph holds them, so it freezes them in place.)
    return withDerivedEngine(async () =>
      createCatalogGraph(await this.read(projectId), library, { adopt: true }),
    );
  }

  private async read(
    projectId: CatalogDocument["projectId"],
  ): Promise<CatalogDocument> {
    const db = await this.open();
    try {
      const transaction = db.transaction(["heads", "entries"], "readonly");
      const done = transactionDone(transaction);
      const headRequest = transaction.objectStore("heads").get(projectId);
      const recordRequest = transaction
        .objectStore("entries")
        .getAll(IDBKeyRange.bound([projectId, ""], [projectId, "\uffff"]));
      await done;
      const head = headRequest.result as StoredHead | undefined;
      if (!head) throw new CatalogStorageError("PROJECT_NOT_FOUND");
      if (
        head.format !== "composition-catalog" ||
        head.schemaVersion !== 1 ||
        head.libraryContractVersion !== LIBRARY_CONTRACT_VERSION
      )
        throw new CatalogStorageError("UNSUPPORTED_PROJECT_FORMAT");
      const entries: Record<string, CatalogEntry> = {};
      for (const record of recordRequest.result as StoredEntry[])
        entries[record.id] = JSON.parse(record.json) as CatalogEntry;
      const document: CatalogDocument = {
        format: head.format,
        schemaVersion: head.schemaVersion,
        libraryContractVersion: head.libraryContractVersion,
        projectId,
        rootId: head.rootId,
        revision: head.revision,
        entries,
      };
      return document;
    } finally {
      db.close();
    }
  }
}
