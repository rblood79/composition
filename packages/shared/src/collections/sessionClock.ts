/**
 * ADR-343 Decision 5 — the one place a read path takes the wall clock from. A view's date reads
 * (`withinLast` · `withinNext` · a value-less `validAt`) get the session's reference instant as an
 * input (`ViewRunInput.now`) — this is only the fallback when a caller gives none, so a test or the
 * session can fix it. `collections/view/` and `collections/period.ts` read no other clock
 * (`adr343OneClock.static.test.ts`).
 */
export const sessionNow = (): number => Date.now();
