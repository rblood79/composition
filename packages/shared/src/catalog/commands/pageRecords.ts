/**
 * ADR-339 Decision 1 — a removed collection clears the declarations that name it; a removed field
 * clears only the value that named it (the page goes back to the automatic answer).
 */
import { catalogRecordField } from "../document/pageRecord";
import type { DataCollectionId, PageEntry } from "../document/types";
import type { CommandDraft } from "./context";

export function catalogPageRecordsFollow(
  draft: CommandDraft,
  collectionId: DataCollectionId,
): void {
  const collection = draft.read(collectionId);
  for (const pageId of draft.project().pageIds) {
    const page = draft.read(pageId) as PageEntry | undefined;
    if (page?.record?.collectionId !== collectionId) continue;
    if (collection?.kind !== "collection") {
      const { record: _gone, ...rest } = page;
      draft.write(rest);
      continue;
    }
    const record = { ...page.record };
    let changed = false;
    for (const key of ["titleFieldId", "keyFieldId"] as const) {
      const field = record[key];
      if (!field || catalogRecordField(collection.schema, field)) continue;
      delete record[key];
      changed = true;
    }
    if (changed) draft.write({ ...page, record });
  }
}
