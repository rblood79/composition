/**
 * ADR-356 결정 3 — the Publish runtime's files, from this Builder's own deployment: `publish/runtime.json` (the
 * list the build made) and each file it names, checked against it. A file not listed is never asked for.
 */
import { sha256Hex } from "@composition/shared/assets";
import { type BundleFile, isBundlePath } from "./bundleRecord";

export type BundleRuntimeProblem =
  /** This Builder has no built runtime beside it (a dev server). */
  | "absent"
  /** A file is missing or is not the one listed (a newer Builder was deployed meanwhile). */
  | "changed";

export class BundleRuntimeError extends Error {
  constructor(
    readonly problem: BundleRuntimeProblem,
    readonly path = "",
  ) {
    super(`BUNDLE_RUNTIME_${problem}${path && `:${path}`}`);
    this.name = "BundleRuntimeError";
  }
}

export interface BundleRuntime {
  buildId: string;
  files: Map<string, Uint8Array>;
}

const AT_ONCE = 8;

export async function readBundleRuntime(
  entry: URL,
  onProgress?: (done: number, total: number) => void,
): Promise<BundleRuntime> {
  let list: { formatVersion?: unknown; buildId?: unknown; files?: unknown };
  try {
    const response = await fetch(new URL("runtime.json", entry).href, {
      cache: "no-store",
    });
    // (a server that answers an unknown path with its own page fails here as JSON)
    if (!response.ok) throw new Error();
    list = (await response.json()) as typeof list;
  } catch {
    throw new BundleRuntimeError("absent");
  }
  const listed = list?.files as BundleFile[] | undefined;
  if (
    list?.formatVersion !== 1 ||
    typeof list.buildId !== "string" ||
    !Array.isArray(listed) ||
    !listed.every((file) => isBundlePath(file?.path)) ||
    !listed.some((file) => file.path === "index.html")
  )
    throw new BundleRuntimeError("absent");
  const files = new Map<string, Uint8Array>();
  const queue = [...listed];
  let done = 0;
  let stopped = false;
  const work = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      // (outside `assets/` a name stays between builds — an old copy in the cache would not match)
      const response = await fetch(new URL(file.path, entry).href, {
        cache: file.path.startsWith("assets/") ? "default" : "no-store",
      }).catch(() => null);
      const bytes = response?.ok
        ? new Uint8Array(await response.arrayBuffer())
        : null;
      if (!bytes || (await sha256Hex(bytes)) !== file.sha256) {
        stopped = true;
        queue.length = 0;
        throw new BundleRuntimeError("changed", file.path);
      }
      // (another file failed meanwhile: the export is over, and its progress with it)
      if (stopped) return;
      files.set(file.path, bytes);
      onProgress?.(++done, listed.length);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, work));
  return {
    buildId: list.buildId,
    // (the list's order, whatever arrived first)
    files: new Map(listed.map(({ path }) => [path, files.get(path)!])),
  };
}
