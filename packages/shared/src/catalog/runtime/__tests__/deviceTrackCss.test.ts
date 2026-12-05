/**
 * D3 3단계 (2026-12-06) — a layout value of S2 sizing numbers a rule writes inside a declaration
 * (SelectBoxGroup tracks `minmax(<ref>, min(<ref>, 100%))` · SelectBox `max-width: min(100%, <ref>)`): the
 * record's engine text (desktop px, the S2 viewport bound kept — the engine resolves `min()`) goes inline
 * as the rule's device formula with that bound, so it grows with
 * the boxes on touch (× 1.25) and stays within a narrow screen. An authored value stays as written.
 */
import { describe, expect, it } from "vitest";
import { catalogDeviceTrackCss } from "../deviceTypography";
import { catalogEngineLengthText } from "../../document/engineLength";
import { COMPONENT_RULES_TABLE } from "../../generated/componentRulesTable";

const rule = (type: string) =>
  COMPONENT_RULES_TABLE[type] as unknown as Readonly<Record<string, unknown>>;
const unit = (n: number) => `calc(var(--catalog-token-size-unit) * ${n} / 1)`;

describe("catalogDeviceTrackCss", () => {
  it("writes a SelectBoxGroup's orientation tracks over the device variables, within 100%", () => {
    for (const [desktop, min, max] of [
      ["repeat(auto-fit, minmax(144px, min(170px, 100%)))", 144, 170],
      ["repeat(auto-fit, minmax(188px, min(368px, 100%)))", 188, 368],
    ] as const) {
      const style: Record<string, unknown> = { gridTemplateColumns: desktop };
      catalogDeviceTrackCss(style as never, rule("SelectBoxGroup"));
      expect(style.gridTemplateColumns).toBe(
        `repeat(auto-fit, minmax(${unit(min)}, min(${unit(max)}, 100%)))`,
      );
    }
  });

  it("writes a horizontal SelectBox's maximum as S2's `min(100%, <width>)` over the device variables", () => {
    const style: Record<string, unknown> = { maxWidth: "min(100%, 480px)" };
    catalogDeviceTrackCss(style as never, rule("SelectBox"));
    expect(style.maxWidth).toBe(`min(100%, ${unit(480)})`);
  });

  it("leaves an authored track · maximum alone — also one equal to the rule's px", () => {
    const style: Record<string, unknown> = {
      gridTemplateColumns: "repeat(auto-fit, minmax(144px, 170px))",
      maxWidth: "480px",
    };
    catalogDeviceTrackCss(style as never, rule("SelectBoxGroup"), {
      gridTemplateColumns: "repeat(auto-fit, minmax(144px, 170px))",
    });
    catalogDeviceTrackCss(style as never, rule("SelectBox"), {
      maxWidth: "480px",
    });
    expect(style).toEqual({
      gridTemplateColumns: "repeat(auto-fit, minmax(144px, 170px))",
      maxWidth: "480px",
    });
  });

  it("the engine reads the desktop px with the S2 viewport bound (the engine resolves `min()` — 2026-12-06)", () => {
    expect(
      catalogEngineLengthText(
        "repeat(auto-fit, minmax({length.size.unit*188/1}, min({length.size.unit*368/1}, 100%)))",
      ),
    ).toBe("repeat(auto-fit, minmax(188px, min(368px, 100%)))");
    expect(catalogEngineLengthText("min(100%, {length.size.unit*480/1})")).toBe(
      "min(100%, 480px)",
    );
  });
});
