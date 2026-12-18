import { describe, expect, it } from "vitest";
import { catalogTypeDefinition } from "../../document/codeCatalogLibrary";
import { catalogTakesDerivedVariant } from "../libraryVisual";
import type { CatalogConsumerNode } from "../compositionRoot";

// The derived `fieldButton` kinds (`presence.ts` `catalogFieldButtonSize`): the field's own size
// (`M`), the `sm`-corner square (`sm-M` — S2 `inputButton`), a Picker trigger (`picker-M`) and the
// circle (`full-M`). Pinned: the
// Canvas box each kind draws and whether the engine lays it out (`catalogTakesDerivedVariant`).
const withKind = (fieldButton: string) =>
  ({ derivedProps: { fieldButton } }) as unknown as CatalogConsumerNode;

const fieldButtonVisual = (kind: string) =>
  catalogTypeDefinition("Button").conditionalRules?.find((rule) => {
    const when = rule.when as Record<string, unknown>;
    return when.fieldButton === kind && Object.keys(when).length === 1;
  })?.visual as Record<string, unknown> | undefined;

describe("field button kinds", () => {
  it("the Canvas draws each kind's corner · border · square from the Button rule", () => {
    const pick = (kind: string) => {
      const visual = fieldButtonVisual(kind)!;
      return {
        radius: visual.radius,
        borderWidth: visual.borderWidth,
        width: visual.width,
        height: visual.height,
        minWidth: visual.minWidth,
        minHeight: visual.minHeight,
      };
    };
    expect(pick("M")).toMatchSnapshot();
    expect(pick("sm-M")).toMatchSnapshot();
    expect(pick("sm-XS")).toMatchSnapshot();
    expect(pick("picker-M")).toMatchSnapshot();
    expect(pick("full-M")).toMatchSnapshot();
  });

  it("only a square kind sets the box the engine lays out", () => {
    expect(catalogTakesDerivedVariant(withKind("sm-M"), "layout")).toBe(true);
    expect(catalogTakesDerivedVariant(withKind("M"), "layout")).toBe(false);
    expect(catalogTakesDerivedVariant(withKind("full-M"), "layout")).toBe(false);
    expect(catalogTakesDerivedVariant(withKind("picker-M"), "layout")).toBe(false);
  });
});
