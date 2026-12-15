import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { validateDesignSystem } from "../validate";
import type { ConditionalValue } from "../../rule/conditionTree";
import { CATALOG_SHADOW_CONDITION_INPUTS } from "../conditionConsumers";

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value));

function issues(
  property: string,
  tree: ConditionalValue<string | number>,
  options: { type?: string; selector?: string } = {},
) {
  const type = options.type ?? "Button";
  const rule = copy(SPECTRUM2_DESIGN_SYSTEM.table[type]!);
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
  it("keeps the shadow allowance equal to the actual Canvas evaluator inputs", () => {
    const source = readFileSync(
      new URL("../../runtime/rulePaint.ts", import.meta.url),
      "utf8",
    );
    const body = source
      .split("export function catalogStateBoxShadow(")[1]!
      .split("\n}")[0]!;
    const inputs = body
      .split("evaluateConditionTree(tree, {")[1]!
      .split("\n  });")[0]!;
    const keys = [...inputs.matchAll(/^    ([A-Za-z]+):/gm)].map(
      (match) => match[1],
    );
    expect([...CATALOG_SHADOW_CONDITION_INPUTS].sort()).toEqual(keys.sort());
  });

  it.each([
    ["borderRadius", { isDisabled: 0 }],
    ["borderRadius", { default: 0 }],
    ["opacity", { isSelected: 0.5 }],
    ["paddingTop", { isDisabled: "20px" }],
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

  it.each(["part", "paint", "missing"])(
    "rejects a one-sided toggle track edit (%s)",
    (side) => {
      const rule = copy(SPECTRUM2_DESIGN_SYSTEM.table.Switch!);
      const track =
        rule.partStateStyles!["& .react-aria-SwitchButton% .indicator"]!;
      if (side === "missing")
        delete (track as Record<string, unknown>).background;
      else if (side === "part")
        (track.background as Record<string, unknown>).default =
          "{color.negative}";
      else
        (
          rule.variants.default!.paint!.backgroundColor as Record<
            string,
            unknown
          >
        ).default = "{color.negative}";
      expect(
        validateDesignSystem({
          id: "track-probe",
          name: "Track probe",
          tokens: SPECTRUM2_DESIGN_SYSTEM.tokens,
          rules: { Switch: rule },
        }),
      ).toContainEqual(expect.objectContaining({ check: "V3" }));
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
    "allows %s track values when both consumers' trees change together",
    (type) => {
      const rule = copy(SPECTRUM2_DESIGN_SYSTEM.table[type]!);
      const selector = `& .react-aria-${type}Button% ${type === "Checkbox" ? ".checkbox" : ".indicator"}`;
      (rule.partStateStyles![selector] as Record<string, unknown>).background =
        "{color.base}";
      for (const variant of Object.values(rule.variants))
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

  it("rejects a Button padding expression that no longer matches its size metrics", () => {
    expect(issues("paddingTop", { default: "100px" })).toContainEqual(
      expect.objectContaining({ check: "V3" }),
    );
  });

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
