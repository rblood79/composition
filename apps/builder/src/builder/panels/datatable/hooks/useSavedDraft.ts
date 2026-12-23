import { useEffect, useMemo, useRef } from "react";

/**
 * An editor's local draft over a saved value (as text). The draft is what the user types; the saved
 * value moves for two reasons:
 * - this editor's own save came back (`sent`) — the draft stays (it may already be further on), and
 * - something else changed it (an undo, another editor) — the draft is taken from it again
 *   (`reseed`), or the next blur would save what was undone.
 */
export function useSavedDraft(saved: string, reseed: () => void) {
  const seen = useRef(saved);
  const pending = useRef<string[]>([]);
  useEffect(() => {
    if (saved === seen.current) return;
    seen.current = saved;
    const own = pending.current.indexOf(saved);
    pending.current = own < 0 ? [] : pending.current.slice(own + 1);
    if (own < 0) reseed();
  });
  return useMemo(
    () => ({
      /** The value as it will be once every save sent has come back. */
      latest: () => pending.current.at(-1) ?? seen.current,
      /** Call with the value this editor saves, before saving it. */
      sent: (value: string) => void pending.current.push(value),
    }),
    [],
  );
}
