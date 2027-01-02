import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { TIMELINE_ITEM_RULE as TIMELINE_ITEM_RULE_NEUTRAL } from "../timeline";
import { connectRules } from "../../connection/webSelectors";

const TIMELINE_ITEM_RULE = connectRules(TIMELINE_ITEM_RULE_NEUTRAL);

/**
 * ADR-335 Phase 1 (user answer 7(b) — forced colors close the family; the completeness table's
 * 「표식 · 선 5 중 4 가 경계 없이 사라짐」): an item's marker and line are inline backgrounds, which
 * forced colors turn into the page's Canvas. The TimelineItem rule gives them system colors there —
 * StepList's mapping (the same status colors): an outlined circle, a completed · current one filled
 * with Highlight; the line CanvasText, after a completed item Highlight.
 */
describe("ADR-335 — Timeline markers and lines in forced colors", () => {
  const selectors: Readonly<
    Record<string, { forcedColors?: Record<string, string> } | undefined>
  > =
    (
      TIMELINE_ITEM_RULE.structure?.composition as
        | {
            rootSelectors?: Record<
              string,
              { forcedColors?: Record<string, string> }
            >;
          }
        | undefined
    )?.rootSelectors ?? {};

  it("the rule: outlined marker, completed · current filled, line by status", () => {
    expect(selectors["& > .timeline-marker"]?.forcedColors).toEqual({
      "forced-color-adjust": "none",
      background: "Canvas !important",
      border: "var(--border-width-thick, 2px) solid CanvasText !important",
    });
    expect(
      selectors[
        '&[data-status]:not([data-status="upcoming"]) > .timeline-marker'
      ]?.forcedColors,
    ).toEqual({
      background: "Highlight !important",
      "border-color": "Highlight !important",
    });
    expect(selectors["& > .timeline-connector"]?.forcedColors).toEqual({
      "forced-color-adjust": "none",
      background: "CanvasText !important",
    });
    expect(
      selectors['&[data-status="completed"] > .timeline-connector']
        ?.forcedColors,
    ).toEqual({ background: "Highlight !important" });
  });

  it("the generated sheet carries them (`pnpm generate:css`)", () => {
    const css = readFileSync(
      resolve(
        __dirname,
        "../../../components/styles/generated/TimelineItem.css",
      ),
      "utf8",
    );
    const forced = css
      .split("@media (forced-colors: active)")
      .slice(1)
      .join("\n");
    expect(forced).toContain(".react-aria-TimelineItem > .timeline-marker {");
    expect(forced).toContain("background: Canvas !important");
    expect(forced).toContain("background: Highlight !important");
    expect(forced).toContain(
      '.react-aria-TimelineItem[data-status="completed"] > .timeline-connector',
    );
  });
});
