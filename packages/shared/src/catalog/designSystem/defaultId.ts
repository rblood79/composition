/**
 * ADR-345 — the default design system set's id (`spectrum2`). Its own module so the document's
 * validation reads it without the set's rule table: a theme never writes it (absent = the default).
 */
export const DEFAULT_DESIGN_SYSTEM_ID = "spectrum2";
