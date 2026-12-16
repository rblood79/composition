import { describe, expect, it } from "vitest";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { storedRuleOf } from "../authoring";
import { validateDesignSystem } from "../validate";
import type { ConditionalValue } from "../../rule/conditionTree";
import type { ComponentRule } from "../../../types/catalog-style.types";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

function issues(
  property: string,
  tree: ConditionalValue<string | number>,
  options: { type?: string; selector?: string } = {},
) {
  const type = options.type ?? "Button";
  const rule = storedRuleOf(type) as ReturnType<typeof copy<ComponentRule>>;
  if (options.selector) {
    rule.partStateStyles = {
      ...rule.partStateStyles,
      [options.selector]: {
        ...rule.partStateStyles?.[options.selector],
        [property]: tree,
      },
    };
  } else {
    rule.structure = {
      ...rule.structure!,
      stateStyles: { ...rule.structure?.stateStyles, [property]: tree },
    };
  }
  return validateDesignSystem({
    id: "state-consumer-probe",
    name: "State consumer probe",
    tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
    rules: { [type]: rule },
  });
}

describe("ADR-345 state trees require a consumer for their property and branch", () => {
  it.each([
    ["borderRadius", { isDisabled: 0 }],
    ["borderRadius", { default: 0 }],
    ["opacity", { isSelected: 0.5 }],
    ["outline", { isSelected: "2px solid var(--focus-ring)" }],
    ["boxShadow", { isCurrent: "{shadow.md}" }],
  ])("refuses a root %s branch the Canvas does not evaluate", (key, tree) => {
    expect(issues(key, tree)).toContainEqual(
      expect.objectContaining({ check: "V3" }),
    );
  });

  it("refuses a new part condition even when paint understands that condition", () => {
    expect(
      issues(
        "--checkmark-color",
        { isCurrent: "{color.accent-content}" },
        {
          type: "Checkbox",
          selector: "& .react-aria-CheckboxButton% .checkbox",
        },
      ),
    ).toContainEqual(expect.objectContaining({ check: "V3" }));
  });

  it("refuses moving a supported branch underneath an unsupported condition", () => {
    expect(
      issues("opacity", { isSelected: { isDisabled: 0.5 } }),
    ).toContainEqual(expect.objectContaining({ check: "V3" }));
  });

  it("allows the root shadow consumer's own conditions and default", () => {
    expect(
      issues(
        "boxShadow",
        {
          default: "none",
          isHovered: "{shadow.md}",
          isDisabled: "none",
          variant: { accent: { isSelected: "{shadow.lg}" } },
        },
        { type: "Card" },
      ),
    ).toEqual([]);
  });

  it("uses the same supported conditions for an owner-drawn part shadow", () => {
    const options = { type: "Card", selector: "&% .react-aria-CardPreview" };
    expect(issues("boxShadow", { isDisabled: "none" }, options)).toEqual([]);
    expect(
      issues("boxShadow", { isCurrent: "{shadow.md}" }, options),
    ).toContainEqual(expect.objectContaining({ check: "V3" }));
    expect(issues("borderRadius", { isDisabled: 0 }, options)).toContainEqual(
      expect.objectContaining({ check: "V3" }),
    );
  });

  it("rejects a toggle whose variants paint the track differently (the part is derived from them)", () => {
    const rule = storedRuleOf("Switch");
    (
      rule.variants.default.paint.backgroundColor as Record<string, unknown>
    ).default = "{color.negative}";
    expect(
      validateDesignSystem({
        id: "track-probe",
        name: "Track probe",
        tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
        rules: { Switch: rule },
      }),
    ).toContainEqual(
      expect.objectContaining({
        check: "V3",
        path: "rules.Switch.variants.emphasized.paint.backgroundColor",
      }),
    );
  });

  it.each([
    [
      "Switch",
      "partStateStyles.& .react-aria-SwitchButton% .indicator.background",
    ],
    [
      "Checkbox",
      "partStateStyles.& .react-aria-CheckboxButton% .checkbox.borderColor",
    ],
    ["Radio", "partStateStyles.& .react-aria-RadioButton%.color"],
  ])(
    "refuses a stored %s part paint — the table derives it, the message names the key",
    (type, key) => {
      const rule = storedRuleOf(type);
      const [selector, property] = [
        key.slice("partStateStyles.".length, key.lastIndexOf(".")),
        key.slice(key.lastIndexOf(".") + 1),
      ];
      rule.partStateStyles[selector] = {
        ...rule.partStateStyles[selector],
        [property]: "{color.negative}",
      };
      expect(
        validateDesignSystem({
          id: "part-copy",
          name: "Part copy",
          tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
          rules: { [type]: rule },
        }),
      ).toContainEqual(
        expect.objectContaining({ check: "V7", path: `rules.${type}.${key}` }),
      );
    },
  );

  it("rejects changing an existing press-transform branch with no value reader", () => {
    expect(
      issues(
        "transform",
        { isPressed: { default: "scale(0.5)", variant: { quiet: "none" } } },
        { type: "Card" },
      ),
    ).toContainEqual(expect.objectContaining({ check: "V3" }));
  });

  it.each(["Checkbox", "Radio", "Switch"])(
    "allows %s track values written once, in the variants",
    (type) => {
      const rule = storedRuleOf(type);
      for (const variant of Object.values<any>(rule.variants))
        (variant.paint as Record<string, unknown>).backgroundColor =
          "{color.base}";
      expect(
        validateDesignSystem({
          id: "track-symmetric",
          name: "Track symmetric",
          tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
          rules: { [type]: rule },
        }),
      ).toEqual([]);
    },
  );

  it.each([
    "borderRadius.fieldButton",
    "borderWidth.fieldButton",
    "--catalog-button-border-width",
    "paddingTop",
    "paddingBottom",
  ])(
    "refuses a stored Button %s — the table derives it, the message names the key",
    (key) => {
      const rule = storedRuleOf("Button");
      const [head, ...rest] = key.split(".");
      const state = rule.structure.stateStyles;
      if (rest.length === 0) state[head!] = { default: "100px" };
      else state[head!] = { ...state[head!], [rest[0]!]: { M: "0px" } };
      expect(
        validateDesignSystem({
          id: "button-copy",
          name: "Button copy",
          tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
          rules: { Button: rule },
        }),
      ).toContainEqual(
        expect.objectContaining({
          check: "V7",
          path: `rules.Button.structure.stateStyles.${key}`,
        }),
      );
    },
  );

  it("continues accepting changed values that the Canvas really reads", () => {
    expect(issues("opacity", { isDisabled: 0.5 }, { type: "Card" })).toEqual(
      [],
    );
    expect(
      issues(
        "outlineOffset",
        { isFocusVisible: "3px" },
        { type: "ActionButton" },
      ),
    ).toEqual([]);
    expect(
      issues(
        "background",
        { isDropTarget: "{color.negative}" },
        { type: "DropZone" },
      ),
    ).toEqual([]);
  });

  it.each([
    ["4px dashed var(--focus-ring)", true],
    ["4px solid var(--focus-ring)", false],
    ["var(--focus-ring-width) solid var(--focus-ring)", false],
    ["none", false],
  ])("checks the outline consumer's value grammar (%s)", (value, refused) => {
    const tree = copy(
      SPECTRUM2_DESIGN_SYSTEM.table.Button!.structure!.stateStyles!.outline,
    ) as Record<string, ConditionalValue<string | number>>;
    const found = issues("outline", { ...tree, default: value });
    expect(found.some((issue) => issue.check === "V3")).toBe(refused);
  });
});
