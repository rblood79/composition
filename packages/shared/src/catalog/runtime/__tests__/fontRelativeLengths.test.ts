import { describe, expect, it } from "vitest";
import {
  catalogResolveFontRelative,
  catalogResolveFontRelativeText,
  catalogStyleHasFontRelative,
} from "../fontRelativeLengths";

describe("fontRelativeLengths", () => {
  it("writes em · ch · ex as px at the font size, inside functions and track lists too", () => {
    const style = catalogResolveFontRelative(
      {
        width: "calc(100% - 2em)",
        minWidth: "max(10ch, 1.5em)",
        maxHeight: "-.5em",
        gridTemplateColumns: ["1fr", "3em", "minmax(2ex, 1fr)"],
        height: "40px",
        flexGrow: 1,
      },
      20,
    );
    expect(style).toEqual({
      width: "calc(100% - 40px)",
      minWidth: "max(100px, 30px)",
      maxHeight: "-10px",
      gridTemplateColumns: ["1fr", "60px", "minmax(20px, 1fr)"],
      height: "40px",
      flexGrow: 1,
    });
  });

  it("leaves rem, keywords and names alone", () => {
    const style = {
      width: "2rem",
      display: "flex",
      gridTemplateAreas: '"a2em item"',
      fontFamily: "Item 2em",
    };
    expect(catalogStyleHasFontRelative(style)).toBe(false);
    expect(catalogResolveFontRelativeText("translate(1em, 2rem)", 24)).toBe(
      "translate(24px, 2rem)",
    );
  });
});
