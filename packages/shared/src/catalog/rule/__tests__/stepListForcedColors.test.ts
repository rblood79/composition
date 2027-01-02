import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { STEP_RULE as STEP_RULE_NEUTRAL } from "../stepList";
import { connectRules } from "../../connection/webSelectors";

const STEP_RULE = connectRules(STEP_RULE_NEUTRAL);

/**
 * ADR-335 Phase 1 (user answer 7(b) — forced colors close the family): a step's visual · track are
 * painted inline (owner-drawn, `catalogStepChromeDom`), and forced colors drop an inline background —
 * they vanished. The Step rule gives them system colors there (`rootSelectors.*.forcedColors` —
 * `!important` over the inline paint), the current · completed visual filled with the selection
 * color, a completed step's line too; the generated sheet carries them.
 */
describe("ADR-335 — StepList in forced colors", () => {
  const selectors: Readonly<
    Record<string, { forcedColors?: Record<string, string> } | undefined>
  > =
    (
      STEP_RULE.structure?.composition as
        | {
            rootSelectors?: Record<
              string,
              { forcedColors?: Record<string, string> }
            >;
          }
        | undefined
    )?.rootSelectors ?? {};
  it("the rule: visual outlined in the text color · current · completed filled · lines drawn", () => {
    expect(selectors["& .step-visual"]?.forcedColors).toMatchObject({
      "forced-color-adjust": "none",
      background: "Canvas !important",
      border: expect.stringContaining("CanvasText !important"),
    });
    expect(
      selectors[
        '&[data-step-state]:not([data-step-state="incomplete"]) .step-visual'
      ]?.forcedColors,
    ).toMatchObject({ background: "Highlight !important" });
    expect(selectors["& > .step-track"]?.forcedColors).toMatchObject({
      background: "CanvasText !important",
    });
    expect(
      selectors['&[data-step-state="completed"] > .step-track']?.forcedColors,
    ).toMatchObject({ background: "Highlight !important" });
  });
  it("the generated sheet carries them (`pnpm generate:css`)", () => {
    const css = readFileSync(
      resolve(__dirname, "../../../components/styles/generated/Step.css"),
      "utf8",
    );
    for (const selector of [
      ".react-aria-Step .step-visual",
      ".react-aria-Step > .step-track",
    ])
      expect(css).toMatch(
        new RegExp(
          `@media \\(forced-colors: active\\) \\{\\s*${selector.replace(/[.>]/g, (c) => `\\${c}`)} \\{`,
        ),
      );
  });
});
