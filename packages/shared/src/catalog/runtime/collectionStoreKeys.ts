/**
 * The store key of each row object the collection store (`collectionStore.ts`, ADR-325) holds or
 * made (an accepted row, an inserted one, the copies the overlay made of them).
 *
 * Its own module: readers of a row's key (`dataBinding.ts` — the Builder's first screen) import
 * this map only, not the store (ADR-327 HC4 — the store is run-time code).
 */
export const STORE_KEYS = new WeakMap<object, string>();

export function storeKeyOf(row: object): string | undefined {
  return STORE_KEYS.get(row);
}
