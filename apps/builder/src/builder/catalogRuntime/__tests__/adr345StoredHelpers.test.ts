/**
 * ADR-345 Phase 4 (4e) — the pure side of the stored sets' panel · import: ids that are free and not
 * reserved, copies that share nothing, one token changed, a pasted file read into a definition.
 */
import { describe, expect, it } from "vitest";
import { SHADCN_DESIGN_SYSTEM } from "../../../../../../packages/shared/src/catalog/designSystem/shadcn";
import {
  MAX_DEFINITION_TEXT,
  copiedDefinition,
  definitionFromJson,
  parseTokenNumber,
  uniqueDesignSystemId,
  withDesignSystemToken,
} from "../storedDesignSystems";

describe("stored design system helpers", () => {
  it("ids are free, shaped and never a built-in id", () => {
    expect(uniqueDesignSystemId("My Set!", new Set())).toBe("my-set");
    expect(uniqueDesignSystemId("my-set", new Set(["my-set"]))).toBe(
      "my-set-2",
    );
    expect(uniqueDesignSystemId("shadcn", new Set())).toBe("shadcn-2");
    expect(uniqueDesignSystemId("spectrum2", new Set())).toBe("spectrum2-2");
    expect(uniqueDesignSystemId("123", new Set())).toBe("custom");
  });

  it("a copy has its own id and name and shares nothing with its source", () => {
    const copy = copiedDefinition(SHADCN_DESIGN_SYSTEM, new Set());
    expect(copy.id).toBe("shadcn-ui-copy");
    expect(copy.name).toBe("shadcn/ui copy");
    expect(copy.tokens).toEqual(SHADCN_DESIGN_SYSTEM.tokens);
    expect(copy.tokens).not.toBe(SHADCN_DESIGN_SYSTEM.tokens);
    expect(copy.rules).not.toBe(SHADCN_DESIGN_SYSTEM.rules);
  });

  it("one token changes in a new object", () => {
    const next = withDesignSystemToken(
      SHADCN_DESIGN_SYSTEM,
      { group: "controlHeight", key: "M" },
      44,
    );
    expect(next.tokens.controlHeight.M).toBe(44);
    expect(SHADCN_DESIGN_SYSTEM.tokens.controlHeight.M).toBe(36);
    expect(
      withDesignSystemToken(
        SHADCN_DESIGN_SYSTEM,
        { group: "typography", key: "ratio" },
        1.2,
      ).tokens.typography.ratio,
    ).toBe(1.2);
    expect(parseTokenNumber(" 12.5 ")).toBe(12.5);
    expect(parseTokenNumber("")).toBeUndefined();
    expect(parseTokenNumber("abc")).toBeUndefined();
  });

  it("a file is read as the set itself or as an object holding it, under a free id", () => {
    const text = JSON.stringify(SHADCN_DESIGN_SYSTEM);
    // (the file names a reserved id: a free one is taken)
    expect(definitionFromJson(text, new Set()).id).toBe("shadcn-2");
    expect(
      definitionFromJson(
        JSON.stringify({ definition: { ...SHADCN_DESIGN_SYSTEM, id: "mine" } }),
        new Set(["mine"]),
      ).id,
    ).toBe("mine-2");
    expect(
      definitionFromJson(
        JSON.stringify({ ...SHADCN_DESIGN_SYSTEM, id: "mine" }),
        new Set(),
      ).id,
    ).toBe("mine");
  });

  it("text that is not a set is refused", () => {
    expect(() => definitionFromJson("nope", new Set())).toThrow("NOT_JSON");
    expect(() => definitionFromJson("[1]", new Set())).toThrow(
      "NOT_A_DESIGN_SYSTEM",
    );
    expect(() =>
      definitionFromJson(" ".repeat(MAX_DEFINITION_TEXT + 1), new Set()),
    ).toThrow("TOO_LARGE");
  });
});
