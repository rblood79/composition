/**
 * ADR-345 Phase 3 — G3 (static half): the shadcn/ui set against its source fixture.
 *
 * `shadcn/source/items` holds the registry's own files; `tailwind.ts` reads their class strings as px.
 * Every replaced type's size block is either compared to a number the source states or listed as
 * not sourced (the set's own step — one Tailwind step from its neighbour) — no value passes unlooked
 * at. Colours are not compared (user decision 6: the roles are the theme's).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { catalogToggleIndicatorMetrics } from "../../document/rulePartRules";
import { hydrateDesignSystem } from "../hydrate";
import { SHADCN_DESIGN_SYSTEM } from "../shadcn";
import { unpatchedLengthForms } from "../shadcn/rules";
import { classDims, cvaGroup, stringLiterals } from "../shadcn/source/tailwind";
import type { DesignSystemTokens } from "../types";

const ITEMS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../shadcn/source/items",
);
const contentOf = (name: string): string =>
  (
    JSON.parse(fs.readFileSync(path.join(ITEMS, `${name}.json`), "utf8")) as {
      files: { content: string }[];
    }
  ).files[0].content;
const literal = (name: string, part: string): string =>
  stringLiterals(contentOf(name)).find((value) => value.includes(part))!;

const tokens = SHADCN_DESIGN_SYSTEM.tokens as DesignSystemTokens;
const rules = SHADCN_DESIGN_SYSTEM.rules as Record<string, any>;

/** A stored slot as desktop px — a number, a `scaled` length, or a token of the set. */
function px(value: unknown, block?: Record<string, unknown>): number {
  if (typeof value === "number") return value;
  if (typeof value === "object" && value !== null && "$length" in value) {
    const form = (value as { $length: { scaled?: number } }).$length;
    if (form.scaled !== undefined) return form.scaled;
  }
  const ref = /^\{([^}]+)\}$/.exec(String(value))?.[1];
  if (ref) {
    const [group, ...rest] = ref.split(".");
    const key = rest.join(".");
    if (group === "radius") return tokens.radius[key]!;
    if (group === "size" && key.startsWith("height."))
      return tokens.controlHeight[key.slice(7)]!;
    if (group === "size" && key.startsWith("icon."))
      return tokens.iconSize[key.slice(5)]!;
    if (group === "border")
      return tokens.borderWidth[key.replace("width.", "")]!;
    if (group === "typography") {
      const step = tokens.typography.steps[key];
      if (step !== undefined)
        return Math.round(
          tokens.typography.base * tokens.typography.ratio ** step,
        );
    }
  }
  throw new Error(
    `unreadable slot ${JSON.stringify(value)} ${JSON.stringify(block)}`,
  );
}

/** (type, size) pairs compared to a source number — the rest must be listed below. */
const compared = new Set<string>();
const compare = (
  type: string,
  size: string,
  expected: Partial<Record<string, number | undefined>>,
  actual: Record<string, number>,
) => {
  compared.add(`${type}.${size}`);
  for (const [slot, value] of Object.entries(expected)) {
    if (value === undefined) continue;
    expect(actual[slot], `${type}.${size}.${slot}`).toBeCloseTo(value, 1);
  }
};
const read = (type: string, size: string) => {
  const block = rules[type].sizes[size];
  const out: Record<string, number> = {};
  for (const slot of [
    "cardSpacing",
    "paddingX",
    "paddingY",
    "gap",
    "iconSize",
    "borderWidth",
    "borderRadius",
    "fontSize",
    "minHeight",
  ])
    if (
      block[slot] !== undefined &&
      block[slot] !== "center" &&
      !block[slot]?.$length?.em
    )
      out[slot] = px(block[slot], block);
  return out;
};

/** The set's own steps — no number in the source (one Tailwind step from a sourced neighbour). */
const NOT_SOURCED: Record<string, string[]> = {
  Button: ["XL"],
  ToggleButton: ["XS", "XL"],
  ActionButton: ["XS", "S", "M", "L", "XL"], // (no shadcn counterpart: it takes the button's)
  Input: ["XS", "S", "L", "XL"],
  Badge: ["XS", "S", "L", "XL"],
  Card: ["XS", "L", "XL"],
  Switch: ["L", "XL"],
  TabList: ["S", "M", "L"], // (only `densities` change — its size blocks are the default's)
  Tab: [],
};

describe("shadcn set — stored form", () => {
  it("is plain JSON and the validator accepts it", () => {
    expect(JSON.parse(JSON.stringify(SHADCN_DESIGN_SYSTEM))).toEqual(
      SHADCN_DESIGN_SYSTEM,
    );
    const result = hydrateDesignSystem(SHADCN_DESIGN_SYSTEM);
    if (!result.ok)
      throw new Error(JSON.stringify(result.rejections.slice(0, 12)));
    expect(result.set.replacedTypes).toEqual(new Set(Object.keys(rules)));
  });

  it("keeps no relative length frozen into px", () => {
    for (const [type, rule] of Object.entries(rules))
      expect(unpatchedLengthForms(type, rule), type).toEqual([]);
  });
});

describe("shadcn set vs the source fixture", () => {
  it("tokens: radius scale · control heights · icons", () => {
    const radius = (name: string) =>
      classDims(`rounded-${name}`).radius as number;
    expect(tokens.radius.sm).toBe(radius("sm"));
    expect(tokens.radius.md).toBe(radius("md"));
    expect(tokens.radius.lg).toBe(radius("lg"));
    expect(tokens.radius.xl).toBe(radius("xl"));
    expect(tokens.radius["2xl"]).toBe(radius("2xl"));
    // the control corner is `rounded-md` on every button size
    const button = contentOf("button");
    const sizes = cvaGroup(button, "size");
    const base = stringLiterals(button).find((v) =>
      v.startsWith("group/button"),
    )!;
    const dims = (key: string) => classDims(`${base} ${sizes[key]}`);
    for (const key of ["default", "xs", "sm", "lg"])
      expect(dims(key).radius, key).toBe(tokens.radius["control-m"]);
    // heights: xs · sm · default · lg → XS · S · M · L
    expect(tokens.controlHeight).toMatchObject({
      XS: dims("xs").height,
      S: dims("sm").height,
      M: dims("default").height,
      L: dims("lg").height,
    });
    // icons: `size-3` on xs, `size-4` otherwise
    expect(tokens.iconSize).toMatchObject({
      XS: dims("xs").iconSize,
      S: dims("sm").iconSize,
      M: dims("default").iconSize,
      L: dims("lg").iconSize,
    });
    // the checkbox corner `rounded-[4px]`
    const box = classDims(literal("checkbox", "size-4"));
    expect(tokens.radius["control-sm-m"]).toBe(box.radius);
  });

  it("Button · ToggleButton: height · padding · gap · font · corner · icon per size", () => {
    const button = contentOf("button");
    const sizes = cvaGroup(button, "size");
    const base = stringLiterals(button).find((v) =>
      v.startsWith("group/button"),
    )!;
    const toggle = contentOf("toggle");
    const toggleSizes = cvaGroup(toggle, "size");
    const toggleBase = stringLiterals(toggle).find((v) =>
      v.startsWith("group/toggle"),
    )!;
    const MAP = { XS: "xs", S: "sm", M: "default", L: "lg" } as const;
    for (const [step, key] of Object.entries(MAP)) {
      const d = classDims(`${base} ${sizes[key]}`);
      const actual = read("Button", step);
      compare(
        "Button",
        step,
        {
          paddingX: d.paddingLeft,
          gap: d.gap,
          fontSize: d.fontSize,
          borderRadius: d.radius,
          iconSize: d.iconSize,
          minHeight: d.height,
        },
        actual,
      );
      // the one-line box is the control height: the padding is centred over the size's own line
      expect(rules.Button.sizes[step].paddingY, `Button.${step}.paddingY`).toBe(
        "center",
      );
    }
    for (const [step, key] of Object.entries({
      S: "sm",
      M: "default",
      L: "lg",
    })) {
      const d = classDims(`${toggleBase} ${toggleSizes[key]}`);
      compare(
        "ToggleButton",
        step,
        {
          paddingX: d.paddingLeft,
          gap: d.gap,
          fontSize: d.fontSize,
          borderRadius: d.radius,
          minHeight: d.height,
        },
        read("ToggleButton", step),
      );
    }
  });

  it("Input: the one size of the source is M", () => {
    const d = classDims(literal("input", "h-9"));
    compare(
      "Input",
      "M",
      {
        minHeight: d.height,
        paddingX: d.paddingLeft,
        fontSize: d.fontSize,
        borderRadius: d.radius,
        borderWidth: d.borderWidth,
      },
      read("Input", "M"),
    );
    // `h-9` includes the 1px edges: the padding is centred over the size's own line, edge included
    expect(rules.Input.sizes.M.paddingY).toBe("center");
  });

  it("Badge: the one size of the source is M", () => {
    const d = classDims(literal("badge", "h-5"));
    const actual = read("Badge", "M");
    compare(
      "Badge",
      "M",
      {
        minHeight: d.height,
        paddingX: d.paddingLeft,
        gap: d.gap,
        fontSize: d.fontSize,
      },
      actual,
    );
    // `h-5` includes the 1px edge: padding = (height − line − 2 × edge) / 2, the `text-xs` line being 16
    expect(actual.paddingY).toBe(((d.height as number) - 16 - 2) / 2);
    // `rounded-4xl` on a 20px box: a pill — any corner ≥ half the height reads the same
    expect(actual.borderRadius).toBeGreaterThanOrEqual(
      (d.height as number) / 2,
    );
    expect(d.radius).toBeGreaterThanOrEqual((d.height as number) / 2);
  });

  it("Card: corner and the spacing of the default and the sm size", () => {
    const card = literal("card", "rounded-xl");
    const spacing = [...card.matchAll(/--spacing\((\d+)\)/g)].map(
      (match) => Number(match[1]) * 4,
    );
    expect(spacing).toEqual([24, 16]); // default · data-size=sm
    const d = classDims(card);
    compare(
      "Card",
      "M",
      {
        borderRadius: d.radius,
        paddingX: 0,
        paddingY: 0,
        cardSpacing: spacing[0],
      },
      read("Card", "M"),
    );
    compare(
      "Card",
      "S",
      {
        borderRadius: d.radius,
        paddingX: 0,
        paddingY: 0,
        cardSpacing: spacing[1],
      },
      read("Card", "S"),
    );
  });

  it("Switch: track and thumb of the default and the sm size", () => {
    const text = stringLiterals(contentOf("switch")).join(" ");
    const grab = (re: RegExp) => Number(re.exec(text)![1]);
    const track = (size: string) => ({
      height: grab(new RegExp(`data-\\[size=${size}\\]:h-\\[([\\d.]+)px\\]`)),
      width: grab(new RegExp(`data-\\[size=${size}\\]:w-\\[([\\d.]+)px\\]`)),
      thumb:
        Number(
          new RegExp(`group-data-\\[size=${size}\\]/switch:size-(\\d+)`).exec(
            text,
          )![1],
        ) * 4,
    });
    for (const [step, size, font] of [
      ["M", "default", 14],
      ["S", "sm", 12],
    ] as const) {
      const source = track(size);
      const indicator = rules.Switch.sizes[step].indicator;
      expect(indicator.trackHeight, step).toBe(source.height);
      expect(indicator.trackWidthEm * font, step).toBeCloseTo(source.width, 5);
      // the thumb fills the track less the inset on both sides
      expect(
        indicator.trackHeight - 2 * indicator.thumbInset,
        step,
      ).toBeCloseTo(source.thumb, 1);
      // the Preview · Publish sheet states the same track and thumb (a constant of the default rule — the set writes it)
      const selectors = rules.Switch.structure.composition.rootSelectors;
      const root = `&[data-size="${step}"] .react-aria-SwitchButton .indicator`;
      expect(selectors[root].styles.height, step).toBe(`${source.height}px`);
      expect(selectors[`${root}::before`].styles.width, step).toBe(
        `${source.thumb}px`,
      );
      expect(selectors[root].styles.width, step).toContain(
        String(indicator.trackWidthEm),
      );
    }
    // the track edge: Vega `border` 1px — the Canvas reads it from the indicator, the sheet from the size's selector
    const edge = classDims(
      stringLiterals(contentOf("switch")).find((v) =>
        v.includes("peer group/switch"),
      )!,
    ).borderWidth;
    for (const step of ["S", "M"] as const) {
      const indicator = rules.Switch.sizes[step].indicator;
      const root = `&[data-size="${step}"] .react-aria-SwitchButton .indicator`;
      expect(px(indicator.trackBorderWidth), step).toBe(edge);
      expect(
        rules.Switch.structure.composition.rootSelectors[root].styles[
          "border-width"
        ],
        step,
      ).toBe(
        `var(--border-width-${String(indicator.trackBorderWidth).slice(14, -1)})`,
      );
      expect(
        catalogToggleIndicatorMetrics(rules.Switch.sizes[step])
          ?.trackBorderWidth,
        step,
      ).toBe(edge);
    }
    // (the sizes the source does not state keep S2's edge in both places)
    for (const step of ["L", "XL"] as const)
      expect(rules.Switch.sizes[step].indicator.trackBorderWidth, step).toBe(
        "{border.width.thick}",
      );
    compared.add("Switch.S");
    compared.add("Switch.M");
  });

  it("Tab: trigger padding · gap · corner · weight; the list's gap", () => {
    const trigger = stringLiterals(contentOf("tabs")).find((v) =>
      v.includes("rounded-md border border-transparent px-2"),
    )!;
    const list = stringLiterals(contentOf("tabs")).find((v) =>
      v.startsWith("gap-1"),
    )!;
    const d = classDims(trigger);
    for (const step of ["S", "M", "L"]) {
      compare(
        "Tab",
        step,
        { paddingX: d.paddingLeft, gap: d.gap, borderRadius: d.radius },
        read("Tab", step),
      );
      expect(rules.Tab.sizes[step].fontWeight).toBe(
        trigger.includes("font-medium") ? 500 : 400,
      );
    }
    expect(rules.TabList.densities.compact.gap).toBe(classDims(list).gap);
    expect(rules.TabList.densities.regular.gap).toBe(classDims(list).gap);
  });

  it("every size of a replaced type is compared or listed as not sourced", () => {
    for (const [type, rule] of Object.entries(rules)) {
      if (!rule.sizes) continue;
      for (const step of Object.keys(rule.sizes)) {
        const listed = NOT_SOURCED[type]?.includes(step) ?? false;
        const done = compared.has(`${type}.${step}`);
        expect(
          done || listed,
          `${type}.${step} is neither compared nor listed`,
        ).toBe(true);
        expect(done && listed, `${type}.${step} is both`).toBe(false);
      }
    }
  });
});
