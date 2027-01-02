/**
 * The formula set's A-group rules (`formula/rules.ts`): every stated length is the ladder's, read back from
 * the set's final table (the numbers a Canvas · generated CSS consumer reads), and a control box keeps its
 * outer size whatever the border.
 */
import { afterEach, describe, expect, it } from "vitest";
import { hydrateDesignSystem } from "../hydrate";
import { setActiveDesignSystem } from "../active";
import { designSystemGeneratedSheets } from "../css";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import {
  resolveToken,
  ruleSizeLengthRef,
  scaledLengthRef as len,
  type TokenRef,
} from "@composition/rendering";
import { catalogToastEdges } from "../../runtime/presence";
import {
  catalogActionBarSpace,
  catalogActionBarSpaceCss,
} from "../../runtime/actionBarContainer";
import { catalogStepDerived } from "../../runtime/stepList";
import { catalogSubpartDomSelectors } from "../../document/rulePartRules";
import { catalogTimelineItemDerived } from "../../runtime/timeline";
import { resolveCatalogRuleCanvasBox } from "../../resolvers/resolveCatalogRuleCanvasBox";
import { FORMULA_DESIGN_SYSTEM } from "../formula";
import { FORMULA_SIZES, controlLadder } from "../formula/ladder";
import { FORMULA_RULES, sizeBorder } from "../formula/rules";
import { TREE_ROW_KEY } from "../../rule/treeDom";
import { connectSelector } from "../../connection/webSelectors";
import {
  catalogButtonGroupGap,
  manualBoxRule,
} from "../../document/manualBoxRules";

afterEach(() => setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM));
const result = hydrateDesignSystem(FORMULA_DESIGN_SYSTEM);
const table = (result.ok ? result.set.table : {}) as unknown as Record<
  string,
  { sizes: Record<string, Record<string, unknown>> }
>;
const ladder = controlLadder();

/** type → the keys its size blocks state, and the border the horizontal padding is taken from. */
const A_GROUP = {
  Button: { gap: true, iconGap: true, border: 0 },
  LinkButton: { gap: true, iconGap: true, border: 0 },
  ActionButton: { gap: true, iconGap: undefined, border: undefined },
  ToggleButton: { gap: true, iconGap: undefined, border: undefined },
  Badge: { gap: true, iconGap: undefined, border: undefined },
  Input: { gap: false, iconGap: undefined, border: undefined },
  DateInput: { gap: false, iconGap: undefined, border: undefined },
} as const;
/** Select is not a control box: its sizes carry only the root's label gap, the trigger's edges are delegation variables. */
const END_CONTROL_FIELDS = [
  "NumberField",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  "SearchField",
  "TextField",
] as const;
const WITH_SELECT = [
  "FilterBar",
  "FilterChip",
  "Header",
  "InlineAlert",
  "StatusLight",
  "ProgressBar",
  "Meter",
  "Toast",
  "Tooltip",
  "Popover",
  "Dialog",
  "Card",
  "DropZone",
  "Form",
  "SheetContent",
  "ActionBar",
  "SelectBoxGroup",
  "FileUpload",
  "Step",
  "TimelineItem",
  "Code",
  "Kbd",
  "ActionButtonGroup",
  "ButtonGroup",
  "ToggleButtonGroup",
  ...Object.keys(A_GROUP),
  "Select",
  "Cascader",
  "SegmentedControlItem",
  "Tab",
  "OtpInput",
  "Token",
  "ListBoxItem",
  "GridListItem",
  "Tree",
  "Breadcrumbs",
  "Breadcrumb",
  "TokenField",
  "SideNavItem",
  "SideNavItemContent",
  "SideNavItemLink",
  "Nav",
  "Disclosure",
  "Calendar",
  "RangeCalendar",
  "CalendarGrid",
  "Column",
  "Cell",
  "Slider",
  "RangeSlider",
  "SliderTrack",
  "SliderThumb",
  "SliderFieldInput",
  "Checkbox",
  "Radio",
  "Switch",
  "CheckboxGroup",
  "RadioGroup",
  "MenuItem",
  "CascaderItem",
  "TextArea",
  ...END_CONTROL_FIELDS,
  "Tag",
  "TagGroup",
  "TagList",
].sort();

describe("formula set · A group rules", () => {
  it("hydrates (the validator accepts every replaced rule)", () => {
    expect(result.ok ? [] : result.rejections).toEqual([]);
    expect(Object.keys(FORMULA_RULES).sort()).toEqual(WITH_SELECT);
  });

  for (const [type, spec] of Object.entries(A_GROUP)) {
    it(`${type}: paddingX = px − border · gap = py, each size`, () => {
      for (const size of FORMULA_SIZES) {
        const block = table[type]!.sizes[size]!;
        const step = ladder[size];
        const border = spec.border ?? sizeBorder(block as never);
        expect(block.paddingX).toBe(step.px - border);
        if (spec.gap) expect(block.gap).toBe(step.gap);
        if (spec.iconGap) expect(block.iconGap).toBe(step.gap);
      }
    });
  }

  it("keeps the outer width: padding + the block's own border = px (ActionButton · ToggleButton 0, Badge 1, the field box 2)", () => {
    const BORDER = {
      ActionButton: 0,
      ToggleButton: 0,
      Badge: 1,
      Input: 2,
      DateInput: 2,
    } as const;
    for (const [type, border] of Object.entries(BORDER)) {
      for (const size of FORMULA_SIZES) {
        const block = table[type]!.sizes[size]!;
        expect(sizeBorder(block as never)).toBe(border);
        expect((block.paddingX as number) + border).toBe(ladder[size].px);
      }
    }
  });

  for (const [type, prefix] of [
    ["Select", "select"],
    ["Cascader", "cascader"],
  ] as const)
    it(`${type}: the trigger's start is px, its end is py, the value ↔ chevron gap is the Button's (py); the root gap is py`, () => {
      const rule = table[type] as unknown as {
        sizes: Record<string, { gap: number }>;
        structure: {
          composition: {
            delegation: Array<{
              childSelector: string;
              variables: Record<string, Record<string, string>>;
              bridges: Record<string, string>;
            }>;
          };
        };
      };
      const trigger = rule.structure.composition.delegation.find(
        (entry) => entry.childSelector === ".react-aria-Button",
      )!;
      expect(trigger.bridges.gap).toBeUndefined();
      for (const size of FORMULA_SIZES) {
        expect(trigger.variables[size]).toEqual({
          [`--${prefix}-btn-pad-start`]: len(ladder[size].px),
          [`--${prefix}-btn-pad-end`]: len(ladder[size].py),
        });
        expect(rule.sizes[size]!.gap).toBe(ladder[size].gap);
      }
    });

  it("SegmentedControlItem: the item is a Button box at its one size — H · paddingX = px · gap = py", () => {
    const block = (
      table.SegmentedControlItem as unknown as {
        sizes: Record<
          string,
          { height: number; paddingX: number; gap: number }
        >;
      }
    ).sizes.M!;
    expect(block.height).toBe(ladder.M.height);
    expect(block.paddingX).toBe(ladder.M.px);
    expect(block.gap).toBe(ladder.M.gap);
  });

  it("Tab: compact height H · regular H + 2·py (M step — the tab's text is one step) · gap py · an icon-only tab keeps py each side", () => {
    const rule = table.Tab as unknown as {
      sizes: Record<string, { gap: number }>;
      structure: {
        composition: {
          containerVariants: {
            density: Record<
              "compact" | "regular",
              { styles: { height: string } }
            >;
            orientation: {
              vertical: {
                styles: Record<string, string>;
                nested: Array<{ styles: Record<string, string> }>;
              };
            };
            "label-behavior": { hide: { styles: Record<string, string> } };
          };
        };
      };
    };
    const px = (ref: string) => Number(/\*(\d+)\/1\}$/.exec(ref)?.[1]);
    const step = ladder.M;
    const variants = rule.structure.composition.containerVariants;
    expect(px(variants.density.compact.styles.height)).toBe(step.height);
    expect(px(variants.density.regular.styles.height)).toBe(
      step.height + 2 * step.py,
    );
    expect(px(variants.orientation.vertical.styles["min-height"]!)).toBe(
      step.height + 2 * step.py,
    );
    expect(
      px(variants.orientation.vertical.nested[0]!.styles["min-height"]!),
    ).toBe(step.height);
    expect(px(variants["label-behavior"].hide.styles["padding-inline"]!)).toBe(
      step.py,
    );
    for (const size of ["S", "M", "L"])
      expect(rule.sizes[size]!.gap).toBe(step.gap);
  });

  it("OtpInput: the cells' font is 16, so the control is the 16-font step's H high (a cell is a square H) with py between cells", () => {
    const selectors = (
      table.OtpInput as unknown as {
        structure: {
          composition: {
            staticSelectors: Record<string, Record<string, string>>;
          };
        };
      }
    ).structure.composition.staticSelectors;
    expect(ladder.L.fontSize).toBe(16);
    expect(selectors["& [data-otp-control]"]!.height).toBe(
      len(ladder.L.height),
    );
    expect(selectors["& [data-otp-cells]"]!.gap).toBe(len(ladder.L.gap));
    expect(ladder.L.height).toBeGreaterThan(32); // S2 draws 32 for the same 16 font
  });

  for (const type of ["MenuItem", "CascaderItem"] as const)
    it(`${type}: paddingX = px (no border) · the line centred in H · the mark · icon gap = py`, () => {
      const rule = table[type] as unknown as {
        sizes: Record<string, { paddingX: number; paddingY: unknown }>;
        structure: {
          composition: {
            sizeSelectors: Record<
              string,
              Record<string, Record<string, string>>
            >;
          };
        };
      };
      for (const size of FORMULA_SIZES) {
        const block = rule.sizes[size];
        if (!block) continue; // (a menu has no XS)
        expect(block.paddingX, `${type} ${size} paddingX`).toBe(
          ladder[size].px,
        );
        const selectors = rule.structure.composition.sizeSelectors[size]!;
        for (const selector of [
          '.react-aria-Icon[slot="selection"]',
          '.react-aria-Checkbox[slot="selection"]',
          '.react-aria-Icon[slot="icon"]',
        ])
          expect(selectors[selector]!["margin-right"]).toBe(
            len(ladder[size].gap),
          );
      }
    });

  it("ListBoxItem: paddingX = px · the mark and icon are one line (1lh) · the icon ↔ label gap = py", () => {
    const rule = table.ListBoxItem as unknown as {
      sizes: Record<string, { paddingX: number; iconSize: number }>;
      structure: {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      };
    };
    for (const size of FORMULA_SIZES) {
      const block = rule.sizes[size]!;
      const selectors = rule.structure.composition.sizeSelectors[size]!;
      expect(block.paddingX, `${size} paddingX`).toBe(ladder[size].px);
      expect(block.iconSize, `${size} iconSize`).toBe(ladder[size].icon);
      expect(
        selectors['.react-aria-Icon[slot="selection"]']!.width,
        `${size} mark`,
      ).toBe(len(ladder[size].icon));
      expect(
        selectors['.react-aria-Icon[slot="icon"]']!["margin-inline-end"],
        `${size} gap`,
      ).toBe(len(ladder[size].gap));
    }
  });

  it("GridListItem: padding (py, px) · minimum height H · the leading visual py before the texts", () => {
    const rule = table.GridListItem as unknown as {
      sizes: Record<
        string,
        { paddingX: number; paddingY: number; minHeight: number; gap: number }
      >;
      structure: {
        composition: {
          sizeSelectors: Record<string, Record<string, Record<string, string>>>;
        };
      };
    };
    const block = rule.sizes.M!;
    expect(block.paddingX).toBe(ladder.M.px);
    expect(block.paddingY).toBe(ladder.M.py);
    expect(block.minHeight).toBe(ladder.M.height);
    // (the label ↔ description row gap stays S2's)
    expect(block.gap).toBe(2);
    for (const margin of Object.values(
      rule.structure.composition.sizeSelectors.M!,
    ))
      expect(margin["margin-right"]).toBe(len(ladder.M.gap));
  });

  it("Tree: the row's padding (py, px) · minimum height H · gap py — the Tree rule's row leaves", () => {
    const rule = table.Tree as unknown as {
      partStateStyles: Record<string, Record<string, { default?: string }>>;
    };
    const row = rule.partStateStyles[connectSelector(TREE_ROW_KEY)]!;
    expect(row.padding!.default).toBe(
      `${len(ladder.M.py)} ${len(ladder.M.px)}`,
    );
    expect(row.minHeight!.default).toBe(len(ladder.M.height));
    expect(row.gap!.default).toBe(len(ladder.M.gap));
  });

  it("the field box's end: every field with a control after its Input keeps py from the outer edge (padding py − 2) and py between them", () => {
    for (const type of END_CONTROL_FIELDS) {
      const rule = table[type] as unknown as {
        sizes: Record<string, { boxEnd: number; boxGap: number; gap?: number }>;
      };
      for (const size of FORMULA_SIZES) {
        const block = rule.sizes[size];
        // (a SearchField has no XS — S2 has none)
        if (!block) continue;
        expect(block.boxEnd + 2, `${type} ${size} end`).toBe(ladder[size].py);
        expect(block.boxGap, `${type} ${size} gap`).toBe(ladder[size].gap);
        if (block.gap !== undefined)
          expect(block.gap, `${type} ${size} root gap`).toBe(ladder[size].gap);
      }
    }
  });

  it("Tag: the chip's padding is (py, px) − 1 in the Tag rule and the same in the DOM blocks (visible chip · mirror · show-all button); a removable chip ends py − 1; chips are py apart", () => {
    const tag = table.Tag as unknown as {
      sizes: Record<string, { paddingX: number }>;
    };
    const group = table.TagGroup as unknown as {
      partStateStyles: Record<string, Record<string, string>>;
    };
    const list = table.TagList as unknown as {
      sizes: Record<string, { gap: number }>;
    };
    for (const size of FORMULA_SIZES) {
      const step = ladder[size];
      expect(tag.sizes[size]!.paddingX + 1, `${size} Tag paddingX`).toBe(
        step.px,
      );
      const padding = `${len(step.py - 1)} ${len(step.px - 1)}`;
      for (const selector of [
        `&:where([data-tag-size="${size}"]) .react-aria-Tag`,
        `& .react-aria-TagList:where([data-tag-size="${size}"]) .react-aria-Tag`,
        `&:where([data-tag-size="${size}"]) .tag-show-all-btn`,
      ])
        expect(group.partStateStyles[selector]!.padding, selector).toBe(
          padding,
        );
      for (const selector of [
        `&:where([data-tag-size="${size}"]) .react-aria-Tag[data-allows-removing]`,
        `& .react-aria-TagList:where([data-tag-size="${size}"]) .react-aria-Tag[data-allows-removing]`,
      ])
        expect(
          group.partStateStyles[selector]!["padding-right"],
          selector,
        ).toBe(len(step.py - 1));
      const wrapper =
        group.partStateStyles[
          `&:where([data-tag-size="${size}"]) .tag-list-wrapper`
        ]!;
      expect(wrapper.gap).toBe(len(step.gap));
      expect(wrapper["min-height"]).toBe(len(step.height));
      // (a TagList has S · M · L only)
      if (list.sizes[size]) expect(list.sizes[size]!.gap).toBe(step.gap);
    }
  });

  it("Tag glyphs: the leading icon · avatar are 1lh, the remove button a 1lh round box (py from the chip's edges) around an X two paddings smaller", () => {
    const tag = table.Tag as unknown as {
      sizes: Record<
        string,
        {
          iconSize: number;
          leadingIconSize: number;
          leadingAvatarSize: number;
          leadingGap: number;
        }
      >;
    };
    const group = table.TagGroup as unknown as {
      partStateStyles: Record<string, Record<string, string>>;
    };
    for (const size of FORMULA_SIZES) {
      const icon = ladder[size].icon;
      const at = `&:where([data-tag-size="${size}"])`;
      const side = (selector: string, property = "width") =>
        group.partStateStyles[`${at} ${selector}`]![property];
      expect(side('.react-aria-Tag > .react-aria-Icon[slot="icon"]')).toBe(
        len(icon),
      );
      expect(side(".react-aria-Tag .tag-leading-icon")).toBe(len(icon));
      expect(side('.react-aria-Tag > .react-aria-Avatar[slot="avatar"]')).toBe(
        len(icon),
      );
      expect(side('.react-aria-Tag .react-aria-Button[slot="remove"]')).toBe(
        len(icon),
      );
      expect(
        side(
          '.react-aria-Tag .react-aria-Button[slot="remove"]',
          "border-radius",
        ),
      ).toBe(len(icon / 2));
      expect(side(".react-aria-Tag .tag-remove-btn svg")).toBe(len(icon - 4));
      expect(tag.sizes[size]!.iconSize).toBe(icon - 4);
      // the data-driven chip the Canvas draws: the same glyphs and the same gap to the label as the sheet's
      expect(tag.sizes[size]!.leadingIconSize).toBe(icon);
      expect(tag.sizes[size]!.leadingAvatarSize).toBe(icon);
      expect(tag.sizes[size]!.leadingGap).toBe(ladder[size].gap);
      expect(side(".react-aria-Tag .tag-leading-icon", "margin-right")).toBe(
        len(ladder[size].gap),
      );
      expect(side(".react-aria-Tag .tag-leading-avatar", "margin-right")).toBe(
        len(ladder[size].gap),
      );
      // the box sits py from the chip's top and bottom: H = box + 2·py
      expect(icon + 2 * ladder[size].py).toBe(ladder[size].height);
    }
  });

  it("Button · LinkButton: paddingX is the padding inside the border (px), as an authored padding is — an outline Button is its border wider than a fill one", () => {
    for (const type of ["Button", "LinkButton"]) {
      const rule = table[type] as unknown as {
        sizes: Record<string, Record<string, unknown>>;
      };
      for (const size of FORMULA_SIZES) {
        expect(rule.sizes[size]!.paddingX, `${type} ${size}`).toBe(
          ladder[size].px,
        );
        // (no second meaning of paddingX — the rule's value and a written one both measure inside the border)
        expect(rule.sizes[size]!, `${type} ${size}`).not.toHaveProperty(
          "paddingXEdge",
        );
      }
    }
    const base = SPECTRUM2_DESIGN_SYSTEM.table as unknown as Record<
      string,
      { sizes: Record<string, Record<string, unknown>> }
    >;
    expect(base.Button!.sizes.M!).not.toHaveProperty("paddingXEdge");
  });

  it("Breadcrumbs: the chevron is the crumb's icon — label ↔ chevron, chevron ↔ next label and the start margin are py (Canvas · sheet); the chevron stays 10", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const css =
      designSystemGeneratedSheets(result.set).get("Breadcrumbs") ?? "";
    setActiveDesignSystem(result.set);
    const parts = manualBoxRule("Breadcrumbs")!.parts!;
    for (const size of ["S", "M", "L"] as const) {
      const py = ladder[size].py;
      expect(table.Breadcrumbs!.sizes[size]!.gap).toBe(py);
      // Canvas: the crumb row's gap (the Breadcrumb rule's) and its separator box
      const of = (childType: string) =>
        parts.find((p) => p.childType === childType && p.size === size)!;
      // (the length ref the size block states — the Canvas reads its desktop value, the DOM its device formula)
      expect(
        resolveToken(of("Breadcrumb").visual!.gap as unknown as TokenRef),
      ).toBe(py);
      expect(table.Breadcrumb!.sizes[size]!.iconSize).toBe(10);
      // DOM: the sheet's per-size crumb gap and start margin — the length ref's device formula
      const block = css.slice(
        css.indexOf(
          `.react-aria-Breadcrumbs[data-size="${size}"] > .react-aria-Breadcrumb {`,
        ),
      );
      expect(block.slice(0, block.indexOf("}"))).toMatch(
        new RegExp(`gap: [^;]*\\* ${py} / 1\\)`),
      );
    }
  });

  it("a side label beside a multi-line box sits py from the top — the first line's place (TextField's TextArea · TokenField)", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const sheets = designSystemGeneratedSheets(result.set);
    for (const type of ["TextField", "TokenField"]) {
      const css = sheets.get(type) ?? "";
      for (const size of ["S", "M", "L", "XL"] as const) {
        const block = css.slice(
          css.indexOf(`.react-aria-${type}[data-size="${size}"] {\n  --tf`),
        );
        expect(block.slice(0, block.indexOf("}"))).toContain(
          `* ${ladder[size].py} / 1)`,
        );
      }
    }
  });

  it("toggles: the indicator is 1lh, indicator ↔ label py, a group's label ↔ items py, a Switch track H wide (Canvas · sheet)", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const sheets = designSystemGeneratedSheets(result.set);
    const sizes = (type: string) =>
      table[type]!.sizes as Record<
        string,
        { gap: number; indicator?: { trackWidthEm?: number } }
      >;
    for (const size of ["S", "M", "L", "XL"] as const) {
      const step = ladder[size];
      expect(FORMULA_DESIGN_SYSTEM.tokens.controlHeightSm![size]).toBe(
        step.icon,
      );
      for (const type of ["CheckboxGroup", "RadioGroup"])
        expect(sizes(type)[size]!.gap).toBe(step.py);
      expect(
        sizes("Switch")[size]!.indicator!.trackWidthEm! * step.fontSize,
      ).toBeCloseTo(step.height);
      const css = sheets.get("Switch")!;
      expect(css).toContain(`* ${step.height} / ${step.fontSize})`);
      expect(css).not.toContain("* 26 / 14)");
    }
  });

  it("sliders: the track box is H, the thumb 1lh, the gap beside the track H/2 (= half a thumb + py) — the 4 bar stays", () => {
    const sizes = (type: string) =>
      table[type]!.sizes as Record<
        string,
        {
          height?: number;
          columnGap?: number;
          gap?: number;
          thumbSize?: number;
          indicator?: { thumbSize: number; trackHeight: number };
        }
      >;
    for (const size of ["S", "M", "L", "XL"] as const) {
      const step = ladder[size];
      for (const type of ["Slider", "RangeSlider"]) {
        const block = sizes(type)[size]!;
        expect(block.indicator!.thumbSize).toBe(step.icon);
        expect(block.indicator!.trackHeight).toBe(4);
        expect(block.columnGap).toBe(step.icon / 2 + step.py);
      }
      expect(sizes("SliderTrack")[size]!.height).toBe(step.height);
      expect(sizes("SliderThumb")[size]!.height).toBe(step.icon);
      expect(sizes("SliderFieldInput")[size]!.gap).toBe(step.height / 2);
    }
  });

  it("navigation rows: a SideNav row is H with px at the start and py beside its icon; a Nav's link gap is py; a Disclosure title row is H (compact · spacious ∓8), py at the chevron side, px at the end", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const sheets = designSystemGeneratedSheets(result.set);
    const step = ladder.M;
    const side = sheets.get("SideNavItem")!;
    expect(side).toMatch(
      new RegExp(
        `padding-inline-end: 0px;[^}]*min-height: [^;]*\\* ${step.height} / 1\\)`,
      ),
    );
    for (const size of ["S", "M", "L"] as const)
      expect(table.Nav!.sizes[size]!.gap).toBe(ladder[size].py);
    const disclosure = sheets.get("Disclosure")!;
    // M: the trigger's font is 16/20 — py 8 · px 13 · H 36
    for (const [name, value] of [
      ["h", 36],
      ["h-compact", 28],
      ["h-spacious", 44],
      ["inset", 8],
      ["px", 13],
    ] as const)
      expect(disclosure).toContain(
        `--disclosure-trigger-${name}: calc(var(--catalog-token-size-unit) * ${value} / 1)`,
      );
  });

  it("button groups: the gap between two buttons is py at every size (Canvas · sheet); compact stays the 2 seam", () => {
    if (!result.ok) throw new Error("formula set invalid");
    setActiveDesignSystem(result.set);
    const sheets = designSystemGeneratedSheets(result.set);
    for (const size of FORMULA_SIZES) {
      expect(catalogButtonGroupGap(size)).toBe(ladder[size].py);
      for (const type of ["ActionButtonGroup", "ToggleButtonGroup"])
        expect(resolveCatalogRuleCanvasBox(type, size)).toMatchObject({
          rowGap: ladder[size].py,
          columnGap: ladder[size].py,
        });
    }
    for (const [type, name] of [
      ["ActionButtonGroup", "action-button-group"],
      ["ToggleButtonGroup", "toggle-button-group"],
    ] as const) {
      for (const size of FORMULA_SIZES)
        expect(sheets.get(type)).toContain(
          `--catalog-token-${name}-gap-${size}, calc(var(--catalog-token-size-unit) * ${ladder[size].py} / 1)`,
        );
      expect(sheets.get(type)).toContain("gap: var(--spacing-2xs)");
    }
  });

  it("a list section title starts at px, the items' label place (Canvas · sheet; its height is the H token)", () => {
    if (!result.ok) throw new Error("formula set invalid");
    setActiveDesignSystem(result.set);
    const sheet = designSystemGeneratedSheets(result.set).get("Header")!;
    for (const size of ["S", "M", "L"] as const) {
      const box = resolveCatalogRuleCanvasBox("Header", size);
      expect(box.paddingLeft).toBe(ladder[size].px);
      expect(sheet).toContain(
        `--catalog-token-header-padding-x-${size}, calc(var(--catalog-token-size-unit) * ${ladder[size].px} / 1)`,
      );
    }
  });

  it("filter bar: items py apart; a chip is H around buttons one size below (Canvas · sheet)", () => {
    if (!result.ok) throw new Error("formula set invalid");
    setActiveDesignSystem(result.set);
    for (const [size, below] of [
      ["S", "XS"],
      ["M", "S"],
      ["L", "M"],
    ] as const) {
      expect(resolveCatalogRuleCanvasBox("FilterBar", size)).toMatchObject({
        rowGap: ladder[size].py,
        columnGap: ladder[size].py,
      });
      const chip = resolveCatalogRuleCanvasBox("FilterChip", size);
      expect(
        Number(chip.paddingTop) * 2 +
          Number(chip.borderWidth) * 2 +
          ladder[below].height,
      ).toBe(ladder[size].height);
    }
  });

  it("windows: a Tooltip is a one-line control of its 12 text, a Popover keeps py around what it holds, a Dialog keeps H around its content with H / 2 between (Canvas · sheet)", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const sheets = designSystemGeneratedSheets(result.set);
    setActiveDesignSystem(result.set);
    for (const size of ["S", "M", "L"] as const) {
      // (the Tooltip's text is `text-xs` at every size — the S step)
      expect(resolveCatalogRuleCanvasBox("Tooltip", size)).toMatchObject({
        paddingLeft: ladder.S.px,
      });
      // (its height is the S height token and it centres its line there: `py` once the set's tokens are in)
      expect(table.Tooltip!.sizes[size]!.controlPaddingY).toBe("center");
      expect(resolveCatalogRuleCanvasBox("Popover", size)).toMatchObject({
        paddingLeft: ladder[size].py,
        paddingTop: ladder[size].py,
      });
    }
    expect(sheets.get("Tooltip")).toContain(
      `var(--catalog-token-tooltip-padding-x-M, calc(var(--catalog-token-size-unit) * ${ladder.S.px} / 1))`,
    );
    for (const size of FORMULA_SIZES) {
      const { height } = ladder[size];
      expect(resolveCatalogRuleCanvasBox("Dialog", size)).toMatchObject({
        paddingLeft: height,
        paddingTop: height,
      });
      expect(table.Dialog!.sizes[size]!.gap).toBe(height / 2);
      // the footer stands H under the content: the Dialog's gap and as much again over its ButtonGroup
      expect(sheets.get("Dialog")).toContain(
        `.react-aria-Dialog[data-size="${size}"] > .react-aria-ButtonGroup {\n    margin-top: calc(var(--catalog-token-size-unit) * ${height / 2} / 1);`,
      );
    }
  });

  it("Button: the generated size block and the Canvas box both use paddingX as the padding itself — no border comes off it", () => {
    if (!result.ok) throw new Error("formula set invalid");
    const css = designSystemGeneratedSheets(result.set).get("Button") ?? "";
    const block = css.slice(css.indexOf('.react-aria-Button[data-size="M"]'));
    const padding = /padding: ([^;]*);/.exec(block)?.[1] ?? "";
    expect(padding).toContain("--catalog-token-button-padding-x-M");
    expect(padding).not.toContain("--catalog-button-border-width");
    setActiveDesignSystem(result.set);
    const box = resolveCatalogRuleCanvasBox("Button", "M");
    expect(box.paddingLeft).toBe(ladder.M.px);
  });
});

describe("formula set · status types", () => {
  it("InlineAlert: H/2 from the outer edge (inside the 1px border) · py between its parts", () => {
    for (const size of ["S", "M", "L"] as const) {
      const block = table.InlineAlert!.sizes[size]!;
      const step = ladder[size];
      expect(block.paddingX).toBe(step.height / 2 - 1);
      expect(block.paddingY).toBe(step.height / 2 - 1);
      expect(block.gap).toBe(step.py);
    }
  });

  it("StatusLight: the dot stands py from its text and keeps its own size", () => {
    for (const [size, dot] of [
      ["S", 8],
      ["M", 10],
      ["L", 12],
      ["XL", 14],
    ] as const) {
      const block = table.StatusLight!.sizes[size] as unknown as {
        gap: number;
        indicator: { dotSize: number };
      };
      expect(block.gap).toBe(ladder[size].py);
      expect(block.indicator.dotSize).toBe(dot);
    }
  });

  for (const type of ["ProgressBar", "Meter"] as const)
    it(`${type}: label ↔ bar and the side columns are py; the bar keeps its thickness`, () => {
      for (const [size, thickness] of [
        ["S", 4],
        ["M", 6],
        ["L", 8],
        ["XL", 10],
      ] as const) {
        const block = table[type]!.sizes[size] as unknown as {
          gap: number;
          columnGap: number;
          height: number;
        };
        expect(block.gap).toBe(ladder[size].py);
        expect(block.columnGap).toBe(ladder[size].py);
        expect(block.height).toBe(thickness);
      }
    });

  // (the sheet's size block `gap` · `column-gap` cover the base `row-gap` · `column-gap` — the Canvas the same)
  it("the Canvas box of a bar takes its size's gaps over the base longhands", () => {
    if (!result.ok) throw new Error("formula set");
    setActiveDesignSystem(result.set);
    for (const type of ["ProgressBar", "Meter"])
      for (const size of ["S", "M", "L", "XL"] as const) {
        const box = resolveCatalogRuleCanvasBox(type, size);
        expect([type, size, box.rowGap, box.columnGap]).toEqual([
          type,
          size,
          ladder[size].py,
          ladder[size].py,
        ]);
      }
  });
});

describe("formula set · Toast", () => {
  type Box = Record<string, string>;
  const toast = table.Toast as unknown as {
    sizes: { M: { gap: number; minHeight: number; toastEdge: unknown } };
    containerStyles: Box;
    containerVariants: { variant: { neutral: { styles: Box } } };
    structure: {
      stateStyles: {
        padding: { variant: Box };
        paddingLeft: { variant: { neutral: string } };
      };
      composition: { rootSelectors: Record<string, { styles: Box }> };
    };
  };

  it("one control row around the close button: H + 2·py, the parts py apart", () => {
    const { py, px, height } = ladder.M;
    // (the numbers a Canvas reads · the length the DOM writes for each)
    const edge = toast.sizes.M.toastEdge as Record<string, number | string>;
    expect({ ...edge }).toEqual({
      block: py,
      start: px,
      iconStart: py,
      end: py,
      room: "control",
      iconGap: py,
      rowGap: py,
    });
    for (const [key, value] of Object.entries(edge))
      if (key !== "room")
        expect(ruleSizeLengthRef(edge, key), key).toBe(len(value as number));
    expect(toast.sizes.M.gap).toBe(py);
    expect(toast.sizes.M.minHeight).toBe(height + 2 * py);

    // the placed box, its per-variant copies and the glyph offsets state the same distances — the close
    //   button's room and the icon's over their tokens (a touch device grows both)
    const box = toast.containerStyles;
    const padding = `${box.paddingTop} ${box.paddingRight} ${box.paddingBottom} ${box.paddingLeft}`;
    expect(padding).toBe(
      `${len(py)} {length.size.unit*${2 * py}/1+size.height.M*1/1} ${len(py)} {length.size.unit*${2 * py}/1+size.icon.M*1/1}`,
    );
    for (const value of Object.values(
      toast.structure.stateStyles.padding.variant,
    ))
      expect(value).toBe(padding);
    expect(toast.structure.stateStyles.paddingLeft.variant.neutral).toBe(
      len(px),
    );
    expect(toast.containerVariants.variant.neutral.styles["padding-left"]).toBe(
      len(px),
    );
    const selectors = toast.structure.composition.rootSelectors;
    expect(selectors["& > .toast-variant-icon"]!.styles.left).toBe(len(py));
    expect(selectors["& > .toast-close-button"]!.styles.right).toBe(len(py));
  });

  it("the Canvas start · end of a placed Toast follow the set in use (default = S2's)", () => {
    if (!result.ok) throw new Error("formula set");
    const icon = resolveToken("{size.icon.M}" as TokenRef) as number;
    expect(catalogToastEdges({ variant: "info" })).toEqual({
      _toastPaddingLeft: 16 + icon + 8,
      _toastPaddingRight: 48,
    });
    expect(catalogToastEdges({ variant: "neutral" })._toastPaddingLeft).toBe(
      16,
    );
    setActiveDesignSystem(result.set);
    const { py, px, height } = ladder.M;
    expect(catalogToastEdges({ variant: "info" })).toEqual({
      _toastPaddingLeft: py + icon + py,
      _toastPaddingRight: py + height + py,
    });
    expect(catalogToastEdges({ variant: "neutral" })._toastPaddingLeft).toBe(
      px,
    );
  });
});

describe("formula set · containers", () => {
  const sizes = (type: string) => table[type]!.sizes;

  it("Card: the section padding is H / 2 (compact · spacious H ∓ 8) its footer's actions py apart and its Content's 8 kept", () => {
    for (const size of FORMULA_SIZES) {
      const { height, py } = ladder[size];
      expect(sizes("Card")[size]!.cardSpacing).toBe(height / 2);
      expect(sizes("Card")[size]!.densitySpacing).toEqual({
        compact: height / 2 - 4,
        spacious: height / 2 + 4,
      });
      const css = result.ok
        ? (designSystemGeneratedSheets(result.set).get("Card") ?? "")
        : "";
      expect(css).toMatch(
        new RegExp(
          `\\[data-size="${size}"\\] > \\.react-aria-Footer \\{[^}]*gap: calc\\(var\\(--catalog-token-size-unit\\) \\* ${py} / 1\\)`,
        ),
      );
      // (no size states the Content's gap — the default's one block holds at every size)
      expect(css).not.toContain(`[data-size="${size}"] > .react-aria-Content`);
    }
  });
  it("DropZone: H / 2 from the outer edge (inside the 2px edge) · py between its parts", () => {
    for (const size of ["S", "M", "L"] as const) {
      const { height, py } = ladder[size];
      expect(sizes("DropZone")[size]!.paddingX).toBe(height / 2 - 2);
      expect(sizes("DropZone")[size]!.paddingY).toBe(height / 2 - 2);
      expect(sizes("DropZone")[size]!.gap).toBe(py);
    }
  });
  it("Form: fields H / 2 apart; SheetContent: the Dialog's H · H / 2", () => {
    for (const size of ["S", "M", "L", "XL"] as const)
      expect(sizes("Form")[size]!.gap).toBe(ladder[size].height / 2);
    const sheet = sizes("SheetContent").M!;
    expect(sheet.paddingX).toBe(ladder.M.height);
    expect(sheet.gap).toBe(ladder.M.height / 2);
  });
});

describe("formula set · the rest with a fixed length", () => {
  const sizes = (type: string) => table[type]!.sizes;
  const useFormula = () => {
    if (!result.ok) throw new Error("the set does not hydrate");
    setActiveDesignSystem(result.set);
  };

  it("ActionBar: H / 2 to what it holds, py between — and the room a collection keeps follows it", () => {
    const { height, py } = ladder.M;
    expect(sizes("ActionBar").M).toMatchObject({
      paddingX: height / 2,
      paddingY: height / 2,
      gap: py,
    });
    const before = catalogActionBarSpace("Table", {});
    useFormula();
    // (the bar 12 → H / 2 above and below its controls, and the controls' own height)
    expect(catalogActionBarSpace("Table", {})).toBe(
      height / 2 + height / 2 + height + 16,
    );
    expect(before).toBe(12 + 12 + 32 + 16);
  });
  it("SelectBoxGroup · FileUpload: blocks H / 2 apart", () => {
    for (const type of ["SelectBoxGroup", "FileUpload"])
      expect(sizes(type).M!.gap).toBe(ladder.M.height / 2);
  });
  it("Step · TimelineItem: the marker py from the text — the padding both consumers read", () => {
    useFormula();
    for (const size of ["S", "M", "L", "XL"] as const) {
      const derived = catalogStepDerived(
        { state: "current", index: 0, disabled: false } as never,
        2,
        { orientation: "vertical" },
        size,
      );
      const marker = sizes("Step")[size]!.iconSize as number;
      expect(derived._stepPadLeft).toBe(marker + ladder[size].py);
    }
    for (const size of ["S", "M", "L"] as const) {
      const derived = catalogTimelineItemDerived({
        index: 0,
        count: 2,
        list: { orientation: "vertical", position: "end" },
        status: "current",
        size,
      });
      const marker = sizes("TimelineItem")[size]!.iconSize as number;
      expect(derived._timelinePadLeft).toBe(marker + ladder[size].py);
    }
  });
  it("Code · Kbd: the side distance is the py of their own font, the border inside it", () => {
    for (const [size, py] of [
      ["XS", 6],
      ["S", 7],
      ["M", 8],
      ["L", 9],
    ] as const) {
      expect(sizes("Code")[size]!.paddingX).toBe(py);
      expect(sizes("Kbd")[size]!.paddingX).toBe(py - 1);
    }
  });
});

describe("formula set · touch devices and the parts the rule now reaches", () => {
  const sheet = (type: string) =>
    result.ok ? (designSystemGeneratedSheets(result.set).get(type) ?? "") : "";

  it("vertical padding and column gap are device formulas, as the horizontal ones", () => {
    for (const [type, size] of [
      ["DropZone", "M"],
      ["SheetContent", "M"],
      ["InlineAlert", "M"],
    ] as const) {
      const value = (table[type]!.sizes[size] as { paddingY: number }).paddingY;
      expect(sheet(type)).toContain(
        `-padding-y-${size}, calc(var(--catalog-token-size-unit) * ${value} / 1))`,
      );
    }
    expect(sheet("Meter")).toMatch(/column-gap: var\([^;]*size-unit/);
  });
  it("the room under a collection is the bar's own formula — padding and control height per device", () => {
    if (!result.ok) throw new Error("the set does not hydrate");
    setActiveDesignSystem(result.set);
    expect(catalogActionBarSpaceCss("Table", {})).toBe(
      `calc(2 * calc(var(--catalog-token-size-unit) * ${ladder.M.height / 2} / 1) + var(--catalog-token-size-height-M, 32px) + 16px)`,
    );
  });
  it("ActionBar: the clear button ↔ count of the summary is py (the default states the 4 step)", () => {
    expect(sheet("ActionBar")).toMatch(
      new RegExp(
        `\\.react-aria-ActionBar > div:not\\(\\.react-aria-ActionButtonGroup\\) \\{[^}]*column-gap: calc\\(var\\(--catalog-token-size-unit\\) \\* ${ladder.M.py} / 1\\)`,
      ),
    );
  });
  it("ActionBar: the typed part rule reaches the frame child (the Canvas reads what the sheet does)", () => {
    expect(catalogSubpartDomSelectors("ActionBar", "frame")).toEqual([
      "div:not(.react-aria-ActionButtonGroup)",
    ]);
  });
});
