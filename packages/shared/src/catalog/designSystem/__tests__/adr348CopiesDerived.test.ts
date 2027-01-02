import { afterEach, describe, expect, it } from "vitest";
import { installThemeMaps } from "../../runtime/themeMaps";
import { connectSelector } from "../../connection/webSelectors";
import { catalogToggleIndicatorSelector } from "../../runtime/rulePaint";
import {
  deriveRuleCopies,
  ruleCopyKeys,
  ruleCopyPaths,
  stripRuleCopies,
  toggleCopyParts,
} from "../../rule/ruleCopies";
import { setActiveDesignSystem } from "../active";
import { hydrateDesignSystem } from "../hydrate";
import { SHADCN_DESIGN_SYSTEM } from "../shadcn";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { validateDesignSystem } from "../validate";

// ADR-348 Phase 3 — the four copies (toggle part paint · button border variable · field button corner and
// edge · centring padding) are built where the table is built, from their sources; a stored set never
// writes them. The oracles: the default table's own key order (the sheet bytes read it — `adr345Css` ·
// `adr348ShadcnSheets` are the byte gates), the shadcn formula text written by hand before the derivation,
// and the hydrated table both consumers read.

const json = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const table = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<string, any>;
const COPY_TYPES = ["Button", "LinkButton", "Checkbox", "Radio", "Switch"];
const at = (node: any, path: readonly string[]) =>
  path.reduce((value, key) => value?.[key], node);
let serial = 0;

function shadcn(edit: (rules: Record<string, any>) => void = () => {}) {
  const rules = json(SHADCN_DESIGN_SYSTEM.rules) as Record<string, any>;
  edit(rules);
  return {
    id: `derived-${(serial += 1)}`,
    name: "D",
    tokens: json(SHADCN_DESIGN_SYSTEM.tokens),
    rules,
  };
}
function hydrated(edit: (rules: Record<string, any>) => void = () => {}) {
  const result = hydrateDesignSystem(shadcn(edit));
  if (!result.ok) throw new Error(JSON.stringify(result.rejections));
  return result.set.table as unknown as Record<string, any>;
}

afterEach(() => {
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
  installThemeMaps(null);
});

describe("ADR-348 derived copies — where they stand", () => {
  it("the toggle part selectors are the paint reader's", () => {
    for (const type of ["Checkbox", "Radio", "Switch"])
      expect(toggleCopyParts(type).indicator).toBe(
        connectSelector(catalogToggleIndicatorSelector(type)),
      );
  });

  it.each(COPY_TYPES)(
    "%s: the table has every copy, the authoring form none, and deriving gives the table back — key order too",
    (type) => {
      const rule = table[type];
      for (const { path } of ruleCopyPaths(type))
        expect(at(rule, path), path.join(".")).toBeDefined();
      const authoring = stripRuleCopies(type, rule);
      for (const { path } of ruleCopyPaths(type))
        expect(at(authoring, path), path.join(".")).toBeUndefined();
      expect(ruleCopyKeys(type, authoring)).toEqual([]);
      deriveRuleCopies(type, authoring);
      expect(JSON.stringify(authoring)).toBe(JSON.stringify(rule));
    },
  );

  it("the default table's other types have no copy path, and the shadcn stored rules carry none", () => {
    for (const type of Object.keys(table))
      if (!COPY_TYPES.includes(type))
        expect(ruleCopyPaths(type), type).toEqual([]);
    for (const [type, rule] of Object.entries(SHADCN_DESIGN_SYSTEM.rules))
      expect(ruleCopyKeys(type, rule), type).toEqual([]);
  });

  it("a part the copy was all of is not left empty in the authoring form", () => {
    const authoring = stripRuleCopies("Radio", table.Radio) as any;
    expect(Object.keys(authoring.partStateStyles)).toEqual([
      "& .react-aria-RadioButton% .indicator",
    ]);
    expect(
      Object.keys(
        authoring.partStateStyles["& .react-aria-RadioButton% .indicator"],
      ),
    ).not.toContain("background");
    const link = stripRuleCopies("LinkButton", table.LinkButton) as any;
    expect(link.structure.stateStyles.borderRadius).toBeUndefined();
    expect(Object.keys(link.structure.stateStyles.borderWidth)).not.toContain(
      "fieldButton",
    );
  });
});

describe("ADR-348 derived copies — the shadcn set", () => {
  it("Button gets B · C · D from its own sources, at the sheet's key positions", () => {
    const button = hydrated().Button;
    const state = button.structure.stateStyles;
    expect(Object.keys(state).slice(0, 3)).toEqual([
      "borderRadius",
      "borderWidth",
      "boxShadow",
    ]);
    expect(Object.keys(state)).toEqual(
      expect.arrayContaining([
        "--catalog-button-border-width",
        "paddingTop",
        "paddingBottom",
      ]),
    );
    // (B — the width tree without forced colors; the outline edge is shadcn's 1px)
    expect(state["--catalog-button-border-width"].fillStyle).toEqual({
      outline: "1px",
    });
    expect(state["--catalog-button-border-width"].forcedColors).toBeUndefined();
    expect(state["--catalog-button-border-width"].fieldButton).toEqual(
      state.borderWidth.fieldButton,
    );
    // (C — one corner and one edge per field button kind)
    expect(Object.keys(state.borderRadius.fieldButton)).toEqual(
      Object.keys(button.containerVariants["field-button"]),
    );
    // (D — the formula the shadcn patch wrote by hand before the derivation, over its own font step)
    expect(state.paddingTop.size.XS).toBe(
      "calc((var(--catalog-token-size-height-XS) - var(--text-xs) * var(--text-xs--line-height) - 2 * var(--catalog-button-border-width)) / 2)",
    );
    expect(state.paddingTop.size.XL).toBe(
      "calc((var(--catalog-token-size-height-XL) - var(--text-base) * var(--text-base--line-height) - 2 * var(--catalog-button-border-width)) / 2)",
    );
    expect(state.paddingTop.default).toBe(state.paddingTop.size.M);
    expect(state.paddingBottom).toEqual(state.paddingTop);
  });

  it("Switch gets the track fill and edge from its variants, the thumb and the rest stay its own", () => {
    const rule = hydrated().Switch;
    const parts = rule.partStateStyles;
    const track = parts["& .react-aria-SwitchButton% .indicator"];
    expect(track.background).toEqual(
      rule.variants.default.paint.backgroundColor,
    );
    expect(track.borderColor).toEqual(rule.variants.default.paint.borderColor);
    expect(parts["& .react-aria-SwitchButton%"].color).toEqual(
      rule.variants.default.paint.color,
    );
    expect(Object.keys(track).slice(0, 2)).toEqual([
      "borderColor",
      "background",
    ]);
    expect(Object.keys(track)).toContain("outline");
    expect(
      parts["& .react-aria-SwitchButton% .indicator::before"].background,
    ).toBeDefined();
  });

  it("a changed source reaches its copy — nothing else is written", () => {
    const table = hydrated((rules) => {
      for (const variant of Object.values<any>(rules.Switch.variants))
        variant.paint.backgroundColor = { default: "{color.base}" };
      rules.Button.containerVariants["field-button"].M.styles["border-radius"] =
        "var(--radius-sm)";
      rules.Button.structure.stateStyles.borderWidth.fillStyle.outline = "3px";
      rules.Button.sizes.M.fontSize = "{typography.text-base}";
      rules.Button.sizes.M.lineHeight = "{typography.text-base--line-height}";
    });
    expect(
      table.Switch.partStateStyles["& .react-aria-SwitchButton% .indicator"]
        .background,
    ).toEqual({ default: "{color.base}" });
    const state = table.Button.structure.stateStyles;
    expect(state.borderRadius.fieldButton.M).toBe("var(--radius-sm)");
    expect(state["--catalog-button-border-width"].fillStyle.outline).toBe(
      "3px",
    );
    expect(state.paddingTop.size.M).toContain("var(--text-base)");
    expect(state.paddingTop.default).toBe(state.paddingTop.size.M);
  });

  it("the field button's edge is the corner blocks' own, whatever the default border is (the Canvas reads the same tree)", () => {
    const state = hydrated((rules) => {
      rules.Button.structure.stateStyles.borderWidth.default = "1px";
      for (const block of Object.values<any>(
        rules.Button.containerVariants["field-button"],
      ))
        block.styles["border-width"] = "0";
    }).Button.structure.stateStyles;
    expect(state.borderWidth.default).toBe("1px");
    expect(Object.values(state.borderWidth.fieldButton)).toEqual(
      Array(Object.keys(state.borderWidth.fieldButton).length).fill("0px"),
    );
    expect(state["--catalog-button-border-width"].fieldButton.M).toBe("0px");
  });

  it("a Button whose sizes state an explicit padding gets no centring block", () => {
    const state = hydrated((rules) => {
      for (const block of Object.values<any>(rules.Button.sizes))
        block.paddingY = 3;
    }).Button.structure.stateStyles;
    expect(state.paddingTop).toBeUndefined();
    expect(state.paddingBottom).toBeUndefined();
    expect(state["--catalog-button-border-width"]).toBeDefined();
  });
});

describe("ADR-348 derived copies — a stored set may not write them (V7)", () => {
  const derived = hydrated();
  const cases: Array<[string, string[]]> = [
    ["Button", ["structure", "stateStyles", "borderRadius", "fieldButton"]],
    ["Button", ["structure", "stateStyles", "borderWidth", "fieldButton"]],
    ["Button", ["structure", "stateStyles", "--catalog-button-border-width"]],
    ["Button", ["structure", "stateStyles", "paddingTop"]],
    ["Button", ["structure", "stateStyles", "paddingBottom"]],
    [
      "Switch",
      [
        "partStateStyles",
        "& .react-aria-SwitchButton% .indicator",
        "background",
      ],
    ],
    [
      "Switch",
      [
        "partStateStyles",
        "& .react-aria-SwitchButton% .indicator",
        "borderColor",
      ],
    ],
    ["Switch", ["partStateStyles", "& .react-aria-SwitchButton%", "color"]],
  ];

  it.each(cases)(
    "%s %j — restored alone, even with the derived value, it is refused with the key",
    (type, path) => {
      const definition = shadcn((rules) => {
        let node = rules[type];
        for (const key of path.slice(0, -1)) node = node[key] ??= {};
        node[path.at(-1)!] = json(at(derived[type], path));
      });
      const found = validateDesignSystem(definition);
      expect(found.map((issue) => issue.check)).toEqual(["V7"]);
      expect(found[0]!.path).toBe(`rules.${type}.${path.join(".")}`);
      expect(found[0]!.message).toContain("delete this key");
    },
  );

  it("the default rules carry the same sources — the stored shadcn set validates clean", () => {
    expect(validateDesignSystem(shadcn())).toEqual([]);
  });
});
