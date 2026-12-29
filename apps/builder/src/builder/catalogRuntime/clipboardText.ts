/**
 * The copied selection on the system clipboard (the old `serializeCopiedElements`): copy writes
 * the catalog clipboard as prefixed JSON next to the in-app copy, so a paste works in another tab,
 * another project and after a reload. Paste reads the system clipboard first; text that is not
 * ours (the user copied something else since) pastes nothing, as before. A denied or missing
 * clipboard API falls back to the in-app copy.
 */
import { useToastStore } from "../stores/toast";
import type { CatalogClipboard } from "../../../../../packages/shared/src/catalog/commands/structure";

export const CATALOG_CLIPBOARD_PREFIX = "composition-catalog-clipboard/1\n";

export function serializeCatalogClipboard(clipboard: CatalogClipboard): string {
  return (
    CATALOG_CLIPBOARD_PREFIX +
    JSON.stringify({
      rootIds: clipboard.rootIds,
      entries: clipboard.entries,
      ...(clipboard.panels ? { panels: clipboard.panels } : {}),
      // ADR-260 Decision 13: the source project, definition and token snapshots.
      ...(clipboard.sourceProjectId
        ? { sourceProjectId: clipboard.sourceProjectId }
        : {}),
      ...(clipboard.definitions ? { definitions: clipboard.definitions } : {}),
      ...(clipboard.tokens ? { tokens: clipboard.tokens } : {}),
    })
  );
}

/** The clipboard in a text, or undefined when the text is not one (or is malformed). */
export function parseCatalogClipboard(
  text: string | null | undefined,
): CatalogClipboard | undefined {
  if (!text?.startsWith(CATALOG_CLIPBOARD_PREFIX)) return undefined;
  try {
    const parsed: unknown = JSON.parse(
      text.slice(CATALOG_CLIPBOARD_PREFIX.length),
    );
    if (!parsed || typeof parsed !== "object") return undefined;
    const { rootIds, entries, panels, sourceProjectId, definitions, tokens } =
      parsed as Record<string, unknown>;
    const ids = (value: unknown) =>
      Array.isArray(value) && value.every((id) => typeof id === "string");
    const records = (value: unknown) =>
      Array.isArray(value) &&
      value.every(
        (entry) =>
          !!entry &&
          typeof entry === "object" &&
          typeof (entry as { id?: unknown }).id === "string" &&
          typeof (entry as { kind?: unknown }).kind === "string",
      );
    const paired = (value: unknown) =>
      Array.isArray(value) &&
      value.every(
        (item) =>
          !!item &&
          typeof item === "object" &&
          typeof (item as { itemId?: unknown }).itemId === "string" &&
          ids((item as { rootIds?: unknown }).rootIds),
      );
    if (!ids(rootIds) || !records(entries)) return undefined;
    // (The ADR-260 fields are optional: an older copy pastes as before; a malformed one is dropped.
    // ADR-279: an older copy's `origins` is ignored — a template root pastes as an instance by id.)
    return {
      rootIds,
      entries,
      ...(paired(panels) ? { panels } : {}),
      ...(typeof sourceProjectId === "string" ? { sourceProjectId } : {}),
      ...(records(definitions) ? { definitions } : {}),
      ...(records(tokens) ? { tokens } : {}),
    } as CatalogClipboard;
  } catch {
    return undefined;
  }
}

/** Write the copy to the system clipboard (best effort — a denied clipboard keeps the in-app copy). */
export function writeCatalogClipboardToSystem(
  clipboard: CatalogClipboard,
): void {
  const api = globalThis.navigator?.clipboard;
  if (!api?.writeText) return;
  void api.writeText(serializeCatalogClipboard(clipboard)).catch(() => {});
}

/**
 * The system clipboard's catalog copy: `undefined` = the API is missing or denied (use the in-app
 * copy), `null` = readable but not ours (paste nothing).
 */
export async function readCatalogClipboardFromSystem(): Promise<
  CatalogClipboard | null | undefined
> {
  const api = globalThis.navigator?.clipboard;
  if (!api?.readText) return undefined;
  try {
    const text = await api.readText();
    const copied = parseCatalogClipboard(text);
    if (!copied) return null;
    // (ADR-235 §3.1 — the files it refers to are here, or it is not pasted: no broken reference.)
    const refs = text.match(/asset:sha256-[0-9a-f]{64}/g);
    if (refs) {
      const { prepareAssetReferences } =
        await import("../../lib/assets/assetStore");
      try {
        await prepareAssetReferences(new Set(refs));
      } catch {
        useToastStore.getState().showToast("error", "chart.pasteFileMissing", {
          messageKey: "chart.pasteFileMissing",
          bypassCooldown: true,
        });
        return null;
      }
    }
    return copied;
  } catch {
    return undefined;
  }
}
