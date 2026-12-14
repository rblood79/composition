/**
 * ADR-345 Phase 4 — a stored set's revision is its content's hash, not a counter: the same content is
 * the same `<id>@<revision>` (an undo that brings an older content back finds the object it already
 * hydrated, and the Preview computes nothing — the Builder sends the number). Built-in sets stay at
 * revision 0. Keys are sorted so the stored JSON's key order does not matter.
 */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`,
      )
      .join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

/** 1 … 2^31 − 1 (FNV-1a over the canonical JSON) — never 0, which is the built-in sets'. */
export function designSystemRevision(definition: unknown): number {
  const text = canonical(definition);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return (hash % 0x7fffffff) + 1;
}
