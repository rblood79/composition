import { borderWidth } from "@composition/rendering";
import { describe, expect, it } from "vitest";

import { activeComponentRulesTable } from "../../designSystem/active";
import { ganttLineAt } from "../ganttTrackBackground";
import {
  CATALOG_GANTT_LINE,
  CATALOG_GANTT_LIST_HEADER_LINE,
  catalogCellLineWidth,
  catalogGanttLine,
  catalogGanttLineCss,
  catalogGanttListHeaderLine,
  catalogGanttListHeaderLineCss,
} from "../tableCellMerge";

/**
 * The Table · Gantt line widths the runtime lays out and draws are the theme system's, not numbers
 * of their own (2026-12-24 사용자: 「수정시 하드코딩으로는 하지마. 모두 theme 시스템에 연동」):
 * a Gantt list header's label line is the theme's thin border width — its px for the Canvas line
 * and the engine's room, its variable for the DOM's border — and the room a cell keeps for its
 * row's line is the Cell rule's own line width.
 */
describe("Table · Gantt line widths come from the theme and the rule", () => {
  it("a Gantt list header's label line follows the theme's thin border width", () => {
    expect(CATALOG_GANTT_LIST_HEADER_LINE).toBe("{border.width.thin}");
    expect(catalogGanttListHeaderLineCss()).toBe("var(--border-width-thin)");
    const was = borderWidth.thin;
    try {
      expect(catalogGanttListHeaderLine()).toBe(was);
      borderWidth.thin = 2;
      expect(catalogGanttListHeaderLine()).toBe(2);
    } finally {
      borderWidth.thin = was;
    }
  });

  it("a Gantt time axis's own lines follow the theme's thin border width — px and variable", () => {
    expect(CATALOG_GANTT_LINE).toBe("{border.width.thin}");
    expect(catalogGanttLineCss()).toBe("var(--border-width-thin)");
    const was = borderWidth.thin;
    try {
      expect(catalogGanttLine()).toBe(was);
      borderWidth.thin = 2;
      expect(catalogGanttLine()).toBe(2);
    } finally {
      borderWidth.thin = was;
    }
    // a grid line's place in the body's background counts the line's own width, by the variable
    expect(ganttLineAt(0.25)).toBe(
      "calc(25% + 0.25 * var(--border-width-thin)) 0",
    );
  });

  it("a cell's row line is the Cell rule's `merge-line` width — the block the DOM's cell draws by", () => {
    const blocks = (
      activeComponentRulesTable().Cell as unknown as {
        containerVariants: Record<
          string,
          Record<string, { styles: Record<string, string> }>
        >;
      }
    ).containerVariants["merge-line"]!;
    const stated = Number.parseFloat(
      blocks.clear!.styles["border-bottom-width"]!,
    );
    expect(stated).toBeGreaterThan(0);
    expect(catalogCellLineWidth()).toBe(stated);
    // (the line drawn and the line kept unseen are one width)
    expect(blocks.bottom!.styles["border-bottom-width"]).toBe(
      blocks.clear!.styles["border-bottom-width"],
    );
  });
});
