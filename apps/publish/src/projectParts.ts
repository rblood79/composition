/**
 * ADR-356 — the parts of a project folder (`project/parts/<sha256>.json`), asked for once: the boot module
 * starts them as soon as the manifest is here, the app reads the same requests. The names are content
 * hashes, so the browser's cache may answer.
 *
 * Imported by the boot chunk — keep it free of imports.
 */
const started = new Map<string, Promise<Uint8Array | null>>();

async function request(
  url: string,
  fetcher: typeof fetch,
): Promise<Uint8Array | null> {
  const response = await fetcher(url);
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

/** The part's bytes (`null`: not there · the request failed) — kept until the app reads them. */
export function startProjectPart(url: string): Promise<Uint8Array | null> {
  let part = started.get(url);
  if (!part) {
    part = request(url, fetch).catch(() => null);
    started.set(url, part);
  }
  return part;
}

/** The app's read: the request already started, once — a retry asks again. */
export async function readProjectPart(
  url: string,
  fetcher?: typeof fetch,
): Promise<Uint8Array | null> {
  const part = fetcher ? undefined : started.get(url);
  started.delete(url);
  return (part && (await part)) ?? request(url, fetcher ?? fetch);
}
