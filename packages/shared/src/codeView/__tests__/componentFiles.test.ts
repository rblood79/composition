/**
 * Code view imports a component from its file, `@composition/components/<file>` (사용자 결정
 * 2026-12-04). The table of files is generated from the installed RAC's public modules (the D1
 * authority — not its example starters, ssot-hierarchy.md §1 D1), S2's source files and the
 * catalog binding files, never by hand: an upgrade that moves a part fails here until the table
 * is regenerated —
 *
 *   node apps/builder/scripts/gen-code-view-component-files.mjs
 */
import { describe, expect, it } from "vitest";
import { CODE_VIEW_COMPONENT_FILES } from "../generated/componentFiles";
import { codeViewComponentModule } from "../generate";
// @ts-expect-error — a plain .mjs script, no declarations.
import { buildCodeViewComponentFiles } from "../../../../../apps/builder/scripts/gen-code-view-component-files.mjs";

describe("Code view component files", () => {
  it("the committed table is what the generator builds from the installed packages", () => {
    expect(CODE_VIEW_COMPONENT_FILES).toEqual(buildCodeViewComponentFiles());
  });

  it.each([
    // RAC's own modules (the example starter's Form · Content grouping is not read).
    ["Label", "@composition/components/Label"],
    ["Text", "@composition/components/Text"],
    ["Heading", "@composition/components/Heading"],
    // RAC — its public module defining the part (TimeField has its own; Tag is TagGroup's).
    ["Tag", "@composition/components/TagGroup"],
    ["Row", "@composition/components/Table"],
    ["TimeField", "@composition/components/TimeField"],
    ["DialogTrigger", "@composition/components/Dialog"],
    // S2 — its source file (CardPreview is Card's, UnavailableMenuItemTrigger Menu's).
    ["CardPreview", "@composition/components/Card"],
    ["UnavailableMenuItemTrigger", "@composition/components/Menu"],
    ["Accordion", "@composition/components/Accordion"],
    // composition — its binding file.
    ["TimelineItem", "@composition/components/Timeline"],
  ])("%s → %s", (type, module) => {
    expect(codeViewComponentModule(type)).toBe(module);
  });
});
