import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";

/**
 * ADR-335 Phase 1 (user answer 7(b) — forced colors close the family, the reference components'
 * gaps too: the completeness table's 「Slider 트랙이 경계 없이 사라짐」): the bar and the fill are
 * backgrounds, which forced colors turn into the page's Canvas. S2 `Slider.tsx` `upperTrack` ·
 * `filledTrack`: the bar ButtonFace, the fill Highlight (GrayText disabled), each with a hairline
 * ButtonText edge.
 */
describe("ADR-335 — a Slider's bar and fill in forced colors", () => {
  const rule = (type: string) =>
    COMPONENT_RULES_TABLE[type as keyof typeof COMPONENT_RULES_TABLE] as {
      variants: Record<
        string,
        { paint?: { backgroundColor?: Record<string, unknown> } }
      >;
      structure?: {
        composition?: {
          rootSelectors?: Record<
            string,
            { forcedColors?: Record<string, string> }
          >;
        };
      };
    };

  it("the rules: the paint tree's forcedColors branch and the hairline edge", () => {
    expect(
      rule("SliderTrackBar").variants.default!.paint!.backgroundColor!
        .forcedColors,
    ).toBe("ButtonFace");
    for (const variant of ["default", "emphasized"])
      expect(
        rule("SliderFill").variants[variant]!.paint!.backgroundColor!
          .forcedColors,
      ).toEqual({ default: "Highlight", isDisabled: "GrayText" });
    for (const type of ["SliderTrackBar", "SliderFill"]) {
      const selectors = rule(type).structure!.composition!.rootSelectors!;
      expect(selectors["&"]?.forcedColors).toEqual({
        outline: "0.5px solid ButtonText",
        "outline-offset": "-0.5px",
      });
      expect(selectors["&[data-disabled]"]?.forcedColors).toEqual({
        "outline-color": "GrayText",
      });
    }
  });

  it("the generated sheets carry them (`pnpm generate:css`)", () => {
    const sheet = (type: string) =>
      readFileSync(
        resolve(__dirname, `../../../components/styles/generated/${type}.css`),
        "utf8",
      )
        .split("@media (forced-colors: active)")
        .slice(1)
        .join("\n");
    expect(sheet("SliderTrackBar")).toContain("background: ButtonFace");
    expect(sheet("SliderTrackBar")).toContain(
      "outline: 0.5px solid ButtonText",
    );
    expect(sheet("SliderFill")).toContain("background: Highlight");
    expect(sheet("SliderFill")).toContain("background: GrayText");
    expect(sheet("SliderFill")).toContain("outline: 0.5px solid ButtonText");
  });
});
