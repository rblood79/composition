import { describe, expect, it } from "vitest";
import { GANTT_TEMPLATES } from "../ganttOrigins";
import type { LibraryTemplateNode, NodeEntry } from "../types";
import {
  CatalogValidationError,
  validateCatalogEntry,
  validateLibraryTemplate,
} from "../validation";

/**
 * A list's row display (ADR-310 Phase 7) — a document node's and a library template position's
 * (ADR-334, the Gantt's virtual Table) go through one check: a mode word, a size 1 ~ 1000.
 */
const code = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    if (error instanceof CatalogValidationError) return error.code;
    throw error;
  }
  return "ACCEPTED";
};
const ganttTable = GANTT_TEMPLATES.find((node) => node.rowDisplay)!;
const template = (rowDisplay: unknown): LibraryTemplateNode =>
  ({ ...ganttTable, rowDisplay }) as LibraryTemplateNode;
const entry = (rowDisplay: unknown): NodeEntry =>
  ({
    kind: "node",
    id: "project:node:list",
    definitionId: "lib:definition:frame",
    children: [],
    props: {},
    visual: {},
    sizing: {},
    descendantOverrides: [],
    rowDisplay,
  }) as NodeEntry;

describe("rowDisplay validation", () => {
  it.each([
    ["template", (value: unknown) => validateLibraryTemplate(template(value))],
    ["entry", (value: unknown) => validateCatalogEntry(entry(value))],
  ])("%s: a mode word and a size in range only", (_, validate) => {
    expect(code(() => validate({ mode: "virtual" }))).toBe("ACCEPTED");
    expect(code(() => validate({ mode: "pages", size: 50 }))).toBe("ACCEPTED");
    // (A one-word array stringifies to the word — it is no mode.)
    expect(code(() => validate({ mode: ["virtual"] }))).toBe("ROW_DISPLAY");
    expect(code(() => validate({ mode: "grid" }))).toBe("ROW_DISPLAY");
    expect(code(() => validate({ mode: "pages", size: 0 }))).toBe(
      "ROW_DISPLAY",
    );
    expect(code(() => validate({ mode: "pages", size: 1001 }))).toBe(
      "ROW_DISPLAY",
    );
  });
});
