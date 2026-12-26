import { describe, expect, it } from "vitest";
import { REUSABLE_ORIGIN_TEMPLATES } from "../generated/reusableOriginLibrary";

describe("origin library colors", () => {
  // A literal color in an origin template ignores the theme (Card description: invisible in dark).
  it("no origin template authors a hex color in its visual", () => {
    const literals = REUSABLE_ORIGIN_TEMPLATES.flatMap((template) =>
      Object.entries(template.visual ?? {})
        .filter(([, value]) => typeof value === "string" && value[0] === "#")
        .map(([key, value]) => `${template.id}.${key} = ${value}`),
    );
    expect(literals).toEqual([]);
  });
});
