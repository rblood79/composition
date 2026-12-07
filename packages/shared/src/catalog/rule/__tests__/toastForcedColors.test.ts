import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";

/**
 * ADR-335 Phase 2 (the completeness table — user answer 7(c)): a placed Toast is its variant's fill
 * and S2's elevated shadow; forced colors turn the fill into the page's Canvas and drop the shadow,
 * so the box lost its edge. A hairline CanvasText outline keeps it.
 */
describe("ADR-335 — a Toast's box in forced colors", () => {
  it("the rule: a hairline edge in forced colors", () => {
    const rule = COMPONENT_RULES_TABLE.Toast as {
      structure?: {
        composition?: {
          rootSelectors?: Record<
            string,
            { forcedColors?: Record<string, string> }
          >;
        };
      };
    };
    expect(
      rule.structure!.composition!.rootSelectors!["&"]?.forcedColors,
    ).toEqual({ outline: "1px solid CanvasText", "outline-offset": "-1px" });
  });

  it("the generated sheet carries it (`pnpm generate:css`)", () => {
    const sheet = readFileSync(
      resolve(__dirname, "../../../components/styles/generated/Toast.css"),
      "utf8",
    )
      .split("@media (forced-colors: active)")
      .slice(1)
      .join("\n");
    expect(sheet).toContain("outline: 1px solid CanvasText");
  });
});
