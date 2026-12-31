/**
 * ADR-356 §8 「같은 폴더에 다시 쓰기」 — a bundle written into a folder, maybe over an earlier one.
 *
 * A file is the bundle's when its content is: the earlier record's (`files` · `pending`) at that path, or
 * what this export writes there. Anything else is the customer's — if this export would change or remove it,
 * nothing at all is written and the paths are told. `config.json` is the customer's once it is there.
 *
 * The record goes first, with the earlier files not cleared yet (`pending`), so an export that stops halfway
 * leaves a folder the next one still knows; it is written once more without them at the end.
 *
 * An empty file at one of the bundle's paths is what a stopped write leaves (the browser makes the file
 * before its content). For the customer's config.json only an unfinished creation recorded by this
 * project lets the next export fill an empty file.
 */
import { sha256Hex } from "@composition/shared/assets";
import { parseBundleConfig } from "../../../../../packages/shared/src/collections/bundleConfig";
import type { Bundle } from "./buildBundle";
import {
  BUNDLE_CONFIG,
  BUNDLE_RECORD,
  type BundleFile,
  encodeJson,
  parseBundleRecord,
} from "./bundleRecord";

export interface BundleFolderTarget {
  /** `null` only when nothing is at the path; any other failure throws. */
  read(path: string): Promise<Uint8Array | null>;
  write(path: string, bytes: Uint8Array): Promise<void>;
  /** Throws when the file stays. */
  remove(path: string): Promise<void>;
}

export type BundleConflictReason =
  /** Files at paths this export uses that are not the bundle's. */
  | "files"
  /** The folder holds another project's bundle. */
  | "project"
  /** The existing config.json would prevent Publish from opening the site. */
  | "config"
  /** `bundle.json` is not a record this product reads. */
  | "record";

/** Nothing was written. */
export class BundleConflictError extends Error {
  constructor(
    readonly reason: BundleConflictReason,
    readonly paths: string[],
  ) {
    super(`BUNDLE_CONFLICT_${reason}:${paths.join(", ")}`);
    this.name = "BundleConflictError";
  }
}

/** Writing stopped partway; exporting to the folder again goes on from here. */
export class BundleWriteError extends Error {
  constructor(
    readonly path: string,
    readonly done: number,
    readonly total: number,
    options: { cause: unknown },
  ) {
    super(`BUNDLE_WRITE:${path}`, options);
    this.name = "BundleWriteError";
  }
}

export interface BundleFolderResult {
  written: number;
  removed: number;
  /** `config.json` was there and kept. */
  configKept: boolean;
  /** Keys of the document's API servers the kept file does not hold — the site does not open without them. */
  configMissing: string[];
}

/** Written last: a page opened meanwhile still finds what its own version names. */
const FIXED_LAST = ["project/manifest.json", "index.html"];

export async function writeBundleFolder(
  target: BundleFolderTarget,
  bundle: Bundle,
  onProgress?: (done: number, total: number) => void,
): Promise<BundleFolderResult> {
  const next = new Map(bundle.record.files.map((file) => [file.path, file]));

  // ── Judged before anything is written ──
  const earlierBytes = await target.read(BUNDLE_RECORD);
  const earlier = earlierBytes?.byteLength
    ? parseBundleRecord(earlierBytes)
    : null;
  if (earlierBytes?.byteLength && !earlier)
    throw new BundleConflictError("record", [BUNDLE_RECORD]);
  if (earlier && earlier.project.id !== bundle.record.project.id)
    throw new BundleConflictError("project", [BUNDLE_RECORD]);
  const own = new Map<string, Set<string>>();
  for (const file of [...(earlier?.files ?? []), ...(earlier?.pending ?? [])])
    own.set(
      file.path,
      (own.get(file.path) ?? new Set<string>()).add(file.sha256),
    );
  const isOurs = (path: string, bytes: Uint8Array, sha256: string) =>
    bytes.byteLength === 0 ||
    own.get(path)?.has(sha256) ||
    next.get(path)?.sha256 === sha256;

  const pending: BundleFile[] = [];
  const current = new Set<string>();
  const conflicts: string[] = [];
  for (const path of new Set([...own.keys(), ...next.keys()])) {
    let bytes: Uint8Array | null;
    try {
      bytes = await target.read(path);
    } catch {
      // (a folder where a file goes · a file that cannot be read)
      conflicts.push(path);
      continue;
    }
    if (!bytes) continue;
    const sha256 = await sha256Hex(bytes);
    if (!isOurs(path, bytes, sha256)) conflicts.push(path);
    else if (next.get(path)?.sha256 === sha256) current.add(path);
    else pending.push({ path, bytes: bytes.byteLength, sha256 });
  }
  if (conflicts.length)
    throw new BundleConflictError("files", conflicts.sort());
  const config = await target.read(BUNDLE_CONFIG);
  const recovering =
    config?.byteLength === 0 && earlier?.pendingConfig === true;
  const createConfig = config === null || recovering;
  const configMissing = createConfig
    ? []
    : missingServers(config, bundle.serverKeys);

  // ── Written ──
  const writes = [...bundle.files.keys()]
    .filter((path) => !current.has(path))
    .sort((a, b) => FIXED_LAST.indexOf(a) - FIXED_LAST.indexOf(b));
  const removes = pending.filter(({ path }) => !next.has(path));
  const total = writes.length + removes.length + (createConfig ? 2 : 0) + 1;
  let done = 0;
  const step = async (path: string, run: () => Promise<void>) => {
    try {
      await run();
    } catch (cause) {
      throw new BundleWriteError(path, done, total, { cause });
    }
    onProgress?.(++done, total);
  };
  const write = async (path: string, bytes: Uint8Array) => {
    await target.write(path, bytes);
    const back = await target.read(path);
    if (!back || (await sha256Hex(back)) !== (await sha256Hex(bytes)))
      throw new Error("the file is not what was written");
  };
  /** Changed by someone since it was judged: theirs now. */
  const recheck = async (path: string) => {
    const bytes = await target.read(path);
    if (bytes && !isOurs(path, bytes, await sha256Hex(bytes)))
      throw new BundleConflictError("files", [path]);
    return bytes !== null;
  };

  const record = {
    ...bundle.record,
    ...(pending.length ? { pending } : {}),
  };
  try {
    await write(
      BUNDLE_RECORD,
      encodeJson(createConfig ? { ...record, pendingConfig: true } : record),
    );
  } catch (cause) {
    throw new BundleWriteError(BUNDLE_RECORD, 0, total, { cause });
  }
  if (createConfig) {
    await step(BUNDLE_CONFIG, async () => {
      const current = await target.read(BUNDLE_CONFIG);
      if (current && !(recovering && current.byteLength === 0)) {
        // The customer placed a file here since the check. It is not ours to recover.
        await write(BUNDLE_RECORD, encodeJson(record));
        throw new BundleConflictError("config", [BUNDLE_CONFIG]);
      }
      await write(BUNDLE_CONFIG, bundle.config);
    });
    // A later failure writing site files must never allow a customer setting to be replaced.
    await step(BUNDLE_RECORD, () => write(BUNDLE_RECORD, encodeJson(record)));
  }
  for (const path of writes)
    await step(path, async () => {
      await recheck(path);
      await write(path, bundle.files.get(path)!);
    });
  for (const { path } of removes)
    await step(path, async () => {
      if (await recheck(path)) await target.remove(path);
      if (await target.read(path)) throw new Error("the file is still there");
    });
  await step(BUNDLE_RECORD, async () => {
    if (pending.length) await write(BUNDLE_RECORD, encodeJson(bundle.record));
  });
  return {
    written: writes.length,
    removed: removes.length,
    configKept: !createConfig,
    configMissing,
  };
}

function missingServers(config: Uint8Array, keys: string[]): string[] {
  try {
    const servers = parseBundleConfig(new TextDecoder().decode(config));
    return keys.filter((key) => !Object.hasOwn(servers, key));
  } catch {
    throw new BundleConflictError("config", [BUNDLE_CONFIG]);
  }
}

/** A folder the author picked (File System Access). Not the project link's target: that one hides failures. */
export function pickedFolderTarget(
  root: FileSystemDirectoryHandle,
): BundleFolderTarget {
  const folder = async (path: string, create: boolean) => {
    let at = root;
    for (const name of path.split("/").slice(0, -1))
      at = await at.getDirectoryHandle(name, { create });
    return { at, name: path.slice(path.lastIndexOf("/") + 1) };
  };
  const absent = (error: unknown) =>
    error instanceof DOMException && error.name === "NotFoundError";
  return {
    async read(path) {
      try {
        const { at, name } = await folder(path, false);
        const file = await (await at.getFileHandle(name)).getFile();
        return new Uint8Array(await file.arrayBuffer());
      } catch (error) {
        if (absent(error)) return null;
        throw error;
      }
    },
    async write(path, bytes) {
      const { at, name } = await folder(path, true);
      const file = await (
        await at.getFileHandle(name, { create: true })
      ).createWritable();
      try {
        await file.write(bytes as BufferSource);
      } catch (error) {
        await file.abort().catch(() => {});
        throw error;
      }
      await file.close();
    },
    async remove(path) {
      const { at, name } = await folder(path, false);
      await at.removeEntry(name);
    },
  };
}
