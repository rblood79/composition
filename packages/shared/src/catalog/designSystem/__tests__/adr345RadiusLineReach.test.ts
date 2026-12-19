import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { ComponentRulesTable } from "../../../types/catalog-style.types";
import { manualBoxRule } from "../../document/manualBoxRules";
import { catalogContainerVariantRootRules } from "../../document/rulePartRules";
import { setActiveDesignSystem } from "../active";
import { SPECTRUM2_DESIGN_SYSTEM } from "../spectrum2";
import { eventCalendarList } from "../../rule/eventCalendarMetrics";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../runtime/resolveThemeSnapshot";
import { installThemeMaps } from "../../runtime/themeMaps";
import {
  createThemeDefinition,
  DEFAULT_THEME_PRESET,
} from "../../../theme/themesCollection";

// ADR-345 Phase 2 (2e · G0 check 3 a1) — the manual Canvas parts whose corner · line height the DOM
// takes from a theme variable read the same token when drawn: a radius preset (or a set's radius)
// moves both consumers, and an inherited line height stays inherited.
const sheet = (name: string) =>
  readFileSync(
    new URL(`../../../components/styles/${name}`, import.meta.url),
    "utf8",
  );
const part = (owner: string, child: string, via?: string) =>
  manualBoxRule(owner)?.parts?.find(
    (each) => each.childType === child && each.via === via && !each.childProps,
  );

afterEach(() => {
  installThemeMaps(null);
  setActiveDesignSystem(SPECTRUM2_DESIGN_SYSTEM);
});

describe("ADR-345 manual part corners and line heights follow the theme", () => {
  it("GridList section header — `--radius-lg` · hairline border as token refs, line height inherited", () => {
    // (the GridList rule's `partStateStyles` — the generated sheet; the manual `GridList.css` held it before)
    expect(sheet("generated/GridList.css")).toMatch(
      /border:\s*var\(--border-width-hairline\)\s+solid\s+var\(--border\);\s*border-radius:\s*var\(--radius-lg\)/,
    );
    const header = part("GridList", "Header", "GridListSection");
    expect(header?.visual).toMatchObject({
      radius: "{radius.lg}",
      borderWidth: "{border.width.hairline}",
    });
    expect(header?.visual).not.toHaveProperty("lineHeight");
  });

  it("GridListItem image — `--radius-sm` as a token ref", () => {
    // (the GridListItem rule's `rootSelectors` — the generated sheet)
    expect(sheet("generated/GridListItem.css")).toMatch(
      /\.react-aria-Image\s*\{[^}]*border-radius:\s*var\(--(?:catalog-token-)?radius-sm\)/,
    );
    expect(part("GridListItem", "Image")?.visual).toMatchObject({
      radius: "{radius.sm}",
    });
  });

  it("ListBox section header — line height inherited (no fixed 1.5)", () => {
    expect(
      part("ListBox", "Header", "ListBoxSection")?.visual,
    ).not.toHaveProperty("lineHeight");
  });

  it("EventCalendar list — the installed tokens, read when drawn (a radius preset · base line height move it)", () => {
    const defaults = eventCalendarList(DEFAULT_BASE_TYPOGRAPHY.lineHeight);
    expect(defaults.head).toMatchObject({
      font: 16,
      line: 24,
      padX: 16,
      padY: 4,
      border: 0.5,
      radius: 10,
    });
    expect(defaults.row).toMatchObject({
      padX: 12,
      padY: 8,
      font: 14,
      line: 18,
    });
    expect(defaults.dot.gap).toBe(8);
    installThemeMaps(
      resolveThemeSnapshot(
        createThemeDefinition("t", "t", {
          ...DEFAULT_THEME_PRESET,
          radiusScale: "lg",
        }),
        { baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY },
      ),
    );
    const scaled = eventCalendarList(1.7);
    expect(scaled.head.radius).toBe(15);
    expect(scaled.head.line).toBeCloseTo(16 * 1.7);
  });

  it("an item label inherits the line height when the item rule declares none (`line-height: inherit`)", () => {
    const table = SPECTRUM2_DESIGN_SYSTEM.table;
    const tab = table.Tab!;
    const sizes = Object.fromEntries(
      Object.entries(tab.sizes ?? {}).map(([size, values]) => {
        const rest: Record<string, unknown> = { ...values };
        delete rest.lineHeight;
        return [size, rest];
      }),
    );
    setActiveDesignSystem({
      ...SPECTRUM2_DESIGN_SYSTEM,
      id: "probe-tab-line",
      revision: 1,
      table: { ...table, Tab: { ...tab, sizes } } as ComponentRulesTable,
    });
    const label = manualBoxRule("Tab")?.parts?.find(
      (each) => each.childType === "Text" && each.size === "M",
    );
    expect(label?.visual).toHaveProperty("fontSize");
    expect(label?.visual).not.toHaveProperty("lineHeight");
  });
});

// ADR-345 2e (G0 check 3 a2) — the TabList · Tab rule blocks reach the Canvas through their axes (they
// were restated as numbers in `manualBoxRules`): a set's spacing or touch scale moves both consumers.
describe("ADR-345 TabList · Tab container variants on the Canvas", () => {
  it("TabList — label behavior × density gap, vertical margins", () => {
    expect(manualBoxRule("TabList")).toBeUndefined();
    expect(catalogContainerVariantRootRules("TabList")).toEqual([
      { when: { labelBehavior: "hide" }, layout: {}, visual: { gap: 24 } },
      {
        when: { labelBehavior: "hide", density: "compact" },
        layout: {},
        visual: { gap: 16 },
      },
      {
        when: { orientation: "vertical" },
        layout: {
          flexDirection: "column",
          marginLeft: "12px",
          marginRight: "20px",
        },
        visual: { gap: 0 },
      },
    ]);
  });

  it("Tab — the hidden label's `padding-inline` as both sides (a length ref, touch-scaled)", () => {
    const hide = catalogContainerVariantRootRules("Tab").find(
      (each) => each.when.labelBehavior === "hide",
    );
    expect(hide?.visual.paddingLeft).toMatch(/^\{length\./);
    expect(hide?.visual.paddingRight).toBe(hide?.visual.paddingLeft);
    expect(manualBoxRule("Tab")?.conditional).toBeUndefined();
  });
});
