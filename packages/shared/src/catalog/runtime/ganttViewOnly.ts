/**
 * The 「no track」 list of a Gantt scene — one array, compared by identity, apart from
 * `tableTimelineScene.ts` (ADR-353 Phase 4: the first load holds it, the scene arrives with the data unit).
 */
/**
 * ADR-334 Phase 4 — the tracks a scene lays out (`tableTimelineScene`'s `drawn`): the record's
 * source holds every row shown, so a window move leaves the Table record as it is; a pan · zoom
 * redraws the rows drawn, not every row. Kept: the rows drawn, the tracks one of their tasks
 * links to (before or after them — their links to rows not drawn are dropped) and the collapsed
 * children of a summary drawn. `GANTT_VIEW_ONLY`: no track (the toolbar, a view write).
 */
export const GANTT_VIEW_ONLY: readonly string[] = Object.freeze([]);
