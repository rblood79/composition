import {
  SEGMENTED_INDICATOR_BOX,
  SEGMENTED_INDICATOR_VISUAL,
} from "../rule/segmentedControl";
/**
 * ADR-248 Phase 3 — root boxes whose DOM geometry is declared outside the rule's generated CSS:
 * a manual stylesheet or the DOM renderer's inline style. The typed definition reads these facts
 * so the Rust input matches the DOM box; each entry cites the declaration it mirrors. The legacy
 * Canvas keeps equivalent constants in `implicitStyles.ts` until its removal.
 *
 * `replace`: the DOM root box ignores the rule's generated box (the element has no rule class or
 * the manual sheet overrides every declared axis), so the typed box is this entry alone.
 * `omit`: rule box keys no stylesheet reads for that element (removed from the base and every
 * size); the rest of the rule box stays.
 * `rootSizeAttribute`: the DOM root does not carry `data-size` (`null`: no size attribute), so the
 * generated `[data-size="…"]` blocks never match — every size resolves the generated values of the
 * default size. Size facts keyed on the real attribute are declared in `parts` with `size`.
 */
import {
  resolveToken,
  ruleSizeLengthRef,
  scaledLengthRef,
  type TokenRef,
} from "@composition/rendering";
import { activeComponentRulesTable } from "../designSystem/active";
import { paintAt } from "../rule/rulePaintTree";
import type { ComponentRule } from "../../types/catalog-style.types";
import type { CompiledPartRule } from "./rulePartRules";
import type { Scalar } from "./types";

import { catalogActionBadgeCornerParts } from "../rule/actionBadge";
import { CALENDAR_ERROR_SELECTOR } from "../rule/calendarDom";
import {
  GRID_LIST_ITEM_COLUMN,
  GRID_LIST_ITEM_COLUMNS,
} from "../rule/gridListDom";
import { TREE_ROW_KEY } from "../rule/treeDom";
import { catalogCalendarCellSize } from "../resolvers/resolveCatalogRuleCanvasBox";

export interface ManualBoxRule {
  /**
   * The entry reads the active rule (a size's gap, a part's corner) rather than restating a value: a
   * design system set that replaces the type moves the Canvas with the DOM — it does not make the type
   * `canvas-box` (`replacementRefusal`, ADR-345 V1).
   */
  followsRule?: boolean;
  replace?: boolean;
  omit?: readonly string[];
  rootSizeAttribute?: string | null;
  layout?: Record<string, string>;
  visual?: Record<string, Scalar>;
  /** Ordered like `ConditionalRule`: every `when` prop equals the resolved value. */
  conditional?: Array<{
    when: Record<string, Scalar>;
    layout?: Record<string, string>;
    visual?: Record<string, Scalar>;
  }>;
  parts?: CompiledPartRule[];
}

/**
 * The selected Tab's bar (`SelectionIndicator`) as the active rules declare it — the Tab rule's
 * `rootSelectors` entry `& .react-aria-SelectionIndicator` (base) and the TabList rule's
 * `&[data-orientation="…"] .react-aria-Tab .react-aria-SelectionIndicator` (box by orientation), the block
 * the DOM's stylesheet is generated from (ADR-345 2e-2: the Canvas reads it here, so a design system set
 * that changes the bar changes both).
 */
export function catalogTabIndicatorStyles(
  orientation: "horizontal" | "vertical",
): Readonly<Record<string, string>> {
  const table = activeComponentRulesTable() as Record<string, ComponentRule>;
  const selectors = (type: string) =>
    table[type]?.structure?.composition?.rootSelectors as
      Record<string, { styles?: Record<string, string> }> | undefined;
  return {
    ...selectors("Tab")?.["& .react-aria-SelectionIndicator"]?.styles,
    ...selectors("TabList")?.[
      `&[data-orientation="${orientation}"] .react-aria-Tab .react-aria-SelectionIndicator`
    ]?.styles,
  };
}
/** A rule's CSS length in px: `12px`, or a `var(--radius-*)` step (the theme's value). */
const cssLength = (value: string | undefined): number | undefined => {
  // (a length ref — `scaledLengthRef(n)`, a design system set's — in the installed maps)
  if (value?.startsWith("{length.")) return px(value);
  const step = /^var\(--radius-([\w-]+)\)$/.exec(value ?? "");
  if (step) return px(`{radius.${step[1]}}`);
  const space = /^var\(--spacing-([\w-]+)\)$/.exec(value ?? "");
  if (space) return px(`{spacing.${space[1]}}`);
  const match = /^(-?\d+(?:\.\d+)?)px$/.exec(value ?? "");
  return match ? Number(match[1]) : undefined;
};
/**
 * The Tag family's DOM block at a selector — the TagGroup rule's `partStateStyles` (`rule/tagGroupDom.ts`; the
 * manual `TagGroup.css` before ADR-345 2e-2). The Canvas reads the chip's remove-button box here, so a design
 * system set that changes it changes both consumers.
 */
const REMOVE_BUTTON = '.react-aria-Tag .react-aria-Button[slot="remove"]';
const REMOVE_GLYPH = ".react-aria-Tag .tag-remove-btn svg";
const tagDom = (selector: string): Record<string, string> | undefined =>
  (activeComponentRulesTable() as Record<string, ComponentRule>).TagGroup
    ?.partStateStyles?.[selector] as Record<string, string> | undefined;
/**
 * A chip slot glyph's side at a group size (the leading icon · avatar, the remove button's box and X) from the
 * rule's per-size blocks (`tagGlyphSizeStyles`), with the S2 default when a set leaves the block out.
 */
const tagGlyph = (
  size: string,
  selector: string,
  property: string,
  fallback: number,
): number =>
  cssLength(
    tagDom(`&:where([data-tag-size="${size}"]) ${selector}`)?.[property],
  ) ?? fallback;
/** A chip's end padding when it has a remove button (`[data-allows-removing]`), at the group's size. */
const tagRemovePaddingRight = (size: string): number =>
  cssLength(
    tagDom(
      `&:where([data-tag-size="${size}"]) .react-aria-Tag[data-allows-removing]`,
    )?.["padding-right"],
  ) ?? space("xs");
/** The remove button's own box (`.tag-remove-btn` — padding · the gap to the label). */
const tagRemoveButton = (property: string): number =>
  cssLength(tagDom("& .react-aria-Tag .tag-remove-btn")?.[property]) ??
  space("2xs");

/** The Badge sheet's dot side at a size (`&[data-badge][data-dot][data-size="S"]`). */
const badgeDotSide = (size: string): string | undefined =>
  (
    (activeComponentRulesTable() as Record<string, ComponentRule>).Badge
      ?.structure?.composition?.rootSelectors as
      Record<string, { styles?: Record<string, string> }> | undefined
  )?.[`&[data-badge][data-dot][data-size="${size}"]`]?.styles?.width;

/** A calendar's error text box — the sheet's block (`rule/calendarDom.ts`): as wide as the calendar. */
const calendarErrorBox = (
  type: "Calendar" | "RangeCalendar",
): ManualBoxRule => {
  const styles = (
    (activeComponentRulesTable() as Record<string, ComponentRule>)[type]
      ?.structure?.composition?.rootSelectors as
      Record<string, { styles?: Record<string, string> }> | undefined
  )?.[CALENDAR_ERROR_SELECTOR]?.styles;
  const width = cssLength(styles?.width);
  const minWidth = styles?.["min-width"];
  return {
    followsRule: true,
    ...(width !== undefined && minWidth
      ? {
          parts: [
            {
              childType: "FieldError",
              layout: {},
              visual: { width, minWidth },
            },
          ],
        }
      : {}),
  };
};

const sizesOf = (type: string) =>
  (activeComponentRulesTable() as Record<string, ComponentRule>)[type]?.sizes ??
  {};

/**
 * ADR-256 Phase 9 — a calendar header's nav Button side · heading font (`CalendarCommon.css`). The
 * calendar has no size (사용자 2026-10-13 — RAC · S2 take none): the header is fixed.
 */
// nav Button 상자 = 날짜 칸 (`catalogCalendarCellSize` — DOM `--calendar-cell`).
const CALENDAR_HEADER = { font: "text-sm", triggerInset: 8 } as const;

/**
 * A calendar grid's own width: 7 cells (`CalendarGrid` rule `iconSize + 4`) plus the tds' 2px padding
 * each side (`rule/calendarDom.ts`) — a calendar given a width stretches it.
 */
const calendarMonthWidth = (): number | undefined => {
  const cell = catalogCalendarCellSize(7);
  return cell === undefined ? undefined : 7 * (cell + 2 * space("2xs"));
};

/** RAC reference header gap (Calendar.md 「Month and year pickers」 `gap: 4`) — `CalendarCommon.css`. */
const CALENDAR_HEADER_GAP = 4;

/** S2 `headerStyles` `columnGap` · the grid row's `gap` (`Calendar.tsx` — 24) — `CalendarCommon.css`. */
const CALENDAR_ROW_GAP = 24;

/**
 * The gap between a ButtonGroup's buttons at a size — the active rule's `sizes[size].gap` (S2
 * `ButtonGroup.tsx` `buttongroup`: S 8 · M · L · XL 12; XS, not in S2, takes S's — 2026-11-18). The Canvas
 * reads it here (the size's conditional visual), the DOM `buttongroup` renderer the same rule
 * (`delegatedDom.runtime.ts`), so a design system set that changes it moves both.
 */
export function catalogButtonGroupGap(size: string): number {
  const gap = activeComponentRulesTable().ButtonGroup.sizes?.[size]?.gap;
  return typeof gap === "number" ? gap : 0;
}
const BUTTON_GROUP_ALIGN: Readonly<Record<string, string>> = {
  start: "flex-start",
  center: "center",
  end: "flex-end",
};

/**
 * How a ButtonGroup places its buttons (S2 1.8.2 `ButtonGroup.tsx` `buttongroup`): `align` is read by a vertical
 * group only, on both axes; a row is `center` across and starts at its start. (Where the group itself stands is its
 * parent's — a Dialog gives it `margin-inline-start: auto`.) The Canvas and the DOM renderer both read this.
 */
export function catalogButtonGroupAlignment(
  orientation: string,
  align: string,
): { alignItems: string; justifyContent: string } {
  if (orientation !== "vertical")
    return { alignItems: "center", justifyContent: "flex-start" };
  const place = BUTTON_GROUP_ALIGN[align] ?? "flex-start";
  return { alignItems: place, justifyContent: place };
}

/** A `{typography.text-*}` font size in px. */
/** A rule size value (token ref or number) in px. */
const px = (value: unknown): number | undefined => {
  const resolved =
    typeof value === "string" ? resolveToken(value as TokenRef) : value;
  return typeof resolved === "number" ? resolved : undefined;
};
/**
 * A crumb separator's S2 Chevron M length (`10 × --s2-scale`): the size block's own length ref when it has one (its
 * px is already the installed set's — scaling that again doubled it at touch), else the desktop px scaled.
 */
const scaledIcon = (
  block: object | undefined,
  key: string,
  px: number,
): TokenRef => (block && ruleSizeLengthRef(block, key)) || scaledLengthRef(px);
/** A crumb's label ↔ separator gap: the size block's own length ref when it has one, else its px. */
const crumbGap = (
  block: ComponentRule["sizes"][string] | undefined,
): number | TokenRef =>
  (block && ruleSizeLengthRef(block, "gap")) ||
  (typeof block?.gap === "number" ? block.gap : 0);
const textPx = (name: string): number | undefined => {
  const resolved = resolveToken(`{typography.${name}}` as TokenRef);
  return typeof resolved === "number" ? resolved : undefined;
};
/**
 * ADR-345 Phase 1 — a `{spacing.*}` step in px, read when the library is built (the installed table —
 * the active design system set's). The manual sheets state the same step as `var(--spacing-*)`.
 */
const space = (name: string): number => {
  const resolved = resolveToken(`{spacing.${name}}` as TokenRef);
  if (typeof resolved !== "number")
    throw new Error(`manualBoxRules: no {spacing.${name}}`);
  return resolved;
};
/**
 * ADR-295 Phase 2 — a part's font size as written: the typography token ref (the library makes it a
 * token value, so the resolver knows the size is a token's — the DOM writes its device variable), or
 * the px of a non-token source.
 */
const textFont = (name: string): `{${string}}` => `{typography.${name}}`;
const fontOf = (value: unknown, pixels: number): Scalar =>
  typeof value === "string" && /^\{typography\.text-[\w-]+\}$/.test(value)
    ? value
    : pixels;

/** A Tag size's glyph ↔ label gap (the rule's `leadingGap`) — the length ref where the rule states one. */
function tagContentGap(size: string): Scalar {
  const block = sizesOf("Tag")[size]!;
  return (
    ruleSizeLengthRef(block, "leadingGap") ??
    (block as { leadingGap?: number }).leadingGap ??
    4
  );
}

/**
 * `TabsIndicator.css` `.react-aria-Tab .react-aria-Text.react-aria-Text` / `TagGroup.css`
 * `.react-aria-Tag .react-aria-Text.react-aria-Text` { font-size · font-weight · line-height:
 * inherit }: the item's label Text takes the item's own size font, not the Text rule's. A line
 * height the item rule does not declare stays inherited (no part value — the Canvas inherits up the
 * chain to the installed base line height, as the DOM's `inherit` does; ADR-345 2e — was a fixed 1.5).
 */
const itemLabelFontParts = (
  itemType: string,
  childType = "Text",
  via?: string,
): CompiledPartRule[] => {
  const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
    itemType
  ];
  const weight =
    rule?.defaultVariant !== undefined
      ? rule.variants[rule.defaultVariant]?.textWeight
      : undefined;
  return Object.entries(rule?.sizes ?? {}).flatMap(
    ([size, values]): CompiledPartRule[] => {
      const fontSize = px(values.fontSize);
      if (!fontSize) return [];
      const lineHeight = px(values.lineHeight);
      const fontWeight =
        typeof values.fontWeight === "number" ? values.fontWeight : weight;
      return [
        {
          childType,
          ...(via ? { via } : {}),
          size,
          layout: {},
          visual: {
            fontSize: fontOf(values.fontSize, fontSize),
            ...(lineHeight ? { lineHeight: lineHeight / fontSize } : {}),
            ...(fontWeight !== undefined ? { fontWeight } : {}),
          },
        },
      ];
    },
  );
};

/**
 * Items of a group whose manual sheet sizes the item indicator by the group size
 * (`.react-aria-RadioGroup[data-radio-size] .react-aria-Radio:before` / `.react-aria-CheckboxGroup
 * [data-checkbox-size] .react-aria-Checkbox .checkbox`), while the gap after it stays the item's own
 * generated `[data-size]` gap (higher specificity than the manual `var(--radio-gap)`). The item row
 * is at least as tall as the indicator; its Label starts after indicator + gap.
 *
 * ADR-251: the items sit in the group's items wrapper (RadioItems / CheckboxItems); the group
 * reaches them through it (`via`). The item's Label offset needs no group rule: the group size
 * reaches the item (`CATALOG_SIZE_PROPAGATION`), so the item's own rule gives the same offset.
 */
// 그룹 항목 indicator 상자 — S2 `controlSize('sm')` (ADR-295 Phase 3c-2b). 항목 rule 의 `size.indicator.boxSize`
//   를 읽는다 (ADR-345 2e-2 — 코드 표가 아니라 활성 한 벌의 항목 rule: 한 벌이 상자를 바꾸면 그룹 행 최소 높이가
//   같이 움직인다). 항목 행은 그 높이 이상이다.
const groupItemIndicatorParts = (
  itemType: string,
  wrapperType: string,
): CompiledPartRule[] => {
  const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)[
    itemType
  ];
  return Object.entries(rule?.sizes ?? {}).flatMap(
    ([size, values]): CompiledPartRule[] => {
      const indicator = (
        values as { indicator?: { boxSize?: string | number } }
      ).indicator?.boxSize;
      return indicator === undefined
        ? []
        : [
            {
              childType: itemType,
              via: wrapperType,
              size,
              layout: {},
              visual: { minHeight: indicator },
            },
          ];
    },
  );
};
/** The Link sheet's default-size unitless `line-height` (a Breadcrumb crumb's text line box). */
const linkLineHeightRatio = (): number | undefined => {
  const link = (activeComponentRulesTable() as Record<string, ComponentRule>)
    .Link;
  const size = link?.defaultSize ? link.sizes[link.defaultSize] : undefined;
  const fontSize = px(size?.fontSize);
  const lineHeight = px(size?.lineHeight);
  return fontSize && lineHeight ? lineHeight / fontSize : undefined;
};

/**
 * A `grid` GridList's columns: two equal columns (user 2026-10-25 「gridlist - items - columns:2,
 * rows: auto」 — the reference's `repeat(auto-fit, minmax(100px, 200px))` before), rows `auto`.
 */
const GRID_LIST_TRACKS = "repeat(2, minmax(0, 1fr))";

/**
 * S2 TreeView 행 40 (`TreeView.tsx` `height: 40` — ADR-295 Phase 3c-3c, 전 32) — `Tree.css` 행의 `min-height` 와 같은 값.
 * S2 sizing 숫자라 터치 × 1.25 (ADR-295 후속 — `scaledLengthRef`, 정의가 토큰 사용으로 바꾼다).
 */
const TREE_ROW_HEIGHT = scaledLengthRef(40);
/**
 * The Tree row's box as the active Tree rule states it — `default` leaves of its `partStateStyles` row key (the
 * manual `Tree.css` before ADR-345): gap · padding (the spacing steps, or a set's px) and the minimum height (S2's
 * sizing 40 as a length ref, or a set's px). The Canvas reads them here, so a set that writes them moves both.
 */
const treeRowLeaf = (property: string): string | undefined => {
  const tree = (
    activeComponentRulesTable().Tree?.partStateStyles?.[TREE_ROW_KEY] as
      Record<string, { default?: unknown }> | undefined
  )?.[property];
  return typeof tree?.default === "string" ? tree.default : undefined;
};
const treeRowBox = () => {
  const [y, x = y] = (treeRowLeaf("padding") ?? "").trim().split(/\s+/);
  const height = treeRowLeaf("minHeight");
  // (a set states a side · gap as a length ref — kept, so a row drawn on its own, a TreeItem outside a Tree,
  //  writes its device formula inline)
  const side = (value: string | undefined) =>
    value?.startsWith("{length.") ? value : cssLength(value);
  return {
    gap: side(treeRowLeaf("gap")) ?? space("2xs"),
    paddingY: side(y) ?? space("xs"),
    paddingX: side(x) ?? space("sm"),
    minHeight: height?.startsWith("{")
      ? height
      : (cssLength(height) ?? TREE_ROW_HEIGHT),
  };
};

const RULES: Readonly<Record<string, () => ManualBoxRule>> = {
  // S2 Divider: one borderless rounded leaf, zero margin, stretches along its length.
  // The manual sheet switches the size's fixed-pixel thickness to width when vertical.
  // The Image's default box: its container's width × the rule size's height (2026-12-24). The
  // palette's default `width: 100%` never reached the document or the rule, so only a stretching
  // container (a block · a column) gave the box a width: in a row, or a column aligned to its
  // start, the engine had none (an invisible Image on the Canvas) and the DOM took its `img`'s alt
  // text's. An authored width wins. (Here, not the rule's top-level box: that replaces the size axis.)
  // It clips (S2 `Image`'s wrapper — `overflow: hidden`): the picture fills it, so the box may be
  // narrower or shorter than the picture — in a row or column that overflows it shrinks to nothing
  // (a clipping box's automatic minimum is 0), which the engine reads with the DOM (2026-12-24: the
  // value was the DOM adapter's inline alone).
  Image: () => ({ visual: { width: "100%", overflow: "hidden" } }),
  Separator: () => ({
    layout: {
      alignSelf: "stretch",
      flexGrow: "0",
      flexShrink: "0",
      marginTop: "0px",
      marginRight: "0px",
      marginBottom: "0px",
      marginLeft: "0px",
    },
    visual: { width: "auto" },
    conditional: Object.entries(sizesOf("Separator")).flatMap(
      ([size, values]): NonNullable<ManualBoxRule["conditional"]> => [
        {
          when: { size, orientation: "horizontal" },
          visual: { width: "auto", height: px(values.height) ?? 2 },
        },
        {
          when: { size, orientation: "vertical" },
          visual: { width: px(values.height) ?? 2, height: "auto" },
        },
      ],
    ),
  }),
  // The renderer's div has no rule class: its inline flex box is the whole DOM box.
  ButtonGroup: () => ({
    followsRule: true,
    replace: true,
    // The typed root becomes the DOM inline box; retain its catalog intrinsic height.
    visual: {
      height:
        activeComponentRulesTable().ButtonGroup.structure!.containerStyles!
          .height!,
    },
    layout: {
      display: "flex",
      flexDirection: "row",
      ...catalogButtonGroupAlignment("horizontal", "start"),
    },
    conditional: [
      ...Object.keys(activeComponentRulesTable().ButtonGroup.sizes ?? {}).map(
        (size) => ({
          when: { size },
          // (a set's length ref — a token use in the definition: the record's gap goes inline as its formula)
          visual: {
            gap:
              ruleSizeLengthRef(
                activeComponentRulesTable().ButtonGroup.sizes?.[size] ?? {},
                "gap",
              ) ?? catalogButtonGroupGap(size),
          },
        }),
      ),
      {
        when: { orientation: "vertical" },
        layout: {
          flexDirection: "column",
          ...catalogButtonGroupAlignment("vertical", "start"),
        },
      },
      // (after the vertical box — a later match wins)
      ...Object.keys(BUTTON_GROUP_ALIGN).map((align) => ({
        when: { orientation: "vertical", align },
        layout: catalogButtonGroupAlignment("vertical", align),
      })),
    ],
  }),
  // 2026-10-25 (사용자 「GridList 를 S2 ListView 처럼 목록 행으로」 — the 10-13 reference image
  // cards before): the S2 ListView (`@react-spectrum/s2` 1.8.1 `ListView.tsx` `listView`) — a list
  // of full-width rows in a 1px `--border` box, radius 8, on the base surface, no padding or gap
  // (each row draws its separator). `stack` (the default) = one column; `grid` (RAC) = two equal
  // columns of rows (`GRID_LIST_TRACKS`). A section is the same column with its header across.
  GridList: () => ({
    replace: true,
    layout: {
      display: "grid",
      gridTemplateColumns: GRID_LIST_TRACKS,
    },
    visual: {
      width: "100%",
      gap: 0,
      paddingX: 0,
      paddingY: 0,
      radius: 8,
      fill: "var(--bg)",
      borderStyle: "solid",
      borderColor: "var(--border)",
      borderWidth: 1,
      overflow: "clip",
    } as ManualBoxRule["visual"],
    conditional: <NonNullable<ManualBoxRule["conditional"]>>[
      {
        when: { layout: "stack" },
        layout: { gridTemplateColumns: "minmax(0, 1fr)" },
      },
      // S2 `isQuiet`: no box — no border, fill or radius (its rows keep their lines).
      {
        when: { isQuiet: true },
        visual: { borderWidth: 0, fill: "transparent", radius: 0 },
      },
    ],
    parts: <CompiledPartRule[]>[
      {
        childType: "GridListSection",
        layout: {
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
        },
        visual: { width: "100%", gap: 0 },
      },
      // `.react-aria-GridListHeader` (RAC `GridListHeader` — no Header sheet reaches it): across the
      // section's columns, `--text-base` 500, `padding: 4 16`, the overlay surface in a hairline
      // border, `--radius-lg` (`GridList.css`). Its line height is inherited (no own value — the
      // Canvas inherits up the chain to the installed base, as the DOM does). ADR-345 2e: the corner
      // and the border are token values read when drawn, so a theme's Radius scale and border axis
      // reach them (they were 8 · 0.5 fixed — the DOM's `--radius-lg` is 10 at the default preset).
      {
        childType: "Header",
        via: "GridListSection",
        layout: { display: "block", gridColumnStart: "1", gridColumnEnd: "-1" },
        visual: {
          fontSize: textFont("text-base"),
          fontWeight: 500,
          paddingX: space("lg"),
          paddingY: space("xs"),
          radius: "{radius.lg}",
          fill: "var(--bg-overlay)",
          color: "{color.neutral}",
          borderStyle: "solid",
          borderColor: "var(--border)",
          borderWidth: "{border.width.hairline}",
        } as CompiledPartRule["visual"],
      },
    ],
  }),
  // 2026-10-13 (사용자 「listbox 를 RAC 레퍼런스 테마 기준으로」) — the ListBox rule's item
  // selectors (`rootSelectors["&:not(.react-aria-Popover *)"]`, the reference `ListBox.css`) over
  // the generated Header · Text sheets:
  // - a section header: sticky, `--text-xs` 600, `padding: 4 16`, the overlay surface (its line
  //   height inherited — no own value) — no lines since 2026-11-22: S2's Divider after a section
  //   separates them (the ListBox rule's `.react-aria-Separator` place);
  // - the label: weight 500 in the item's color (`MANUAL_ITEM_LABEL_COLORS`); the label · description
  //   text steps the ListBoxItem rule's `sizeSelectors`, the description's color
  //   `catalogListBoxDescriptionColor`.
  // Item slot roles: the Preview puts `slot` on an item child only inside a ListBox
  // (`itemSlotAttr`), hence the owner is the ListBox, through the item. An item with an icon is S2's
  // grid (`ListBox.css` `:has(> [slot="icon"])` — `CATALOG_LIST_BOX_ITEM_ICON_GRID`, the presence value
  // `catalogItemIconGrid`): the icon `1lh` in the label's row, `text-to-visual` before the text.
  ListBox: () => {
    const descSize = textPx("text-xs");
    const parts: CompiledPartRule[] = [
      ...(descSize
        ? [
            {
              childType: "Header",
              via: "ListBoxSection",
              layout: { display: "block" },
              visual: {
                fontSize: textFont("text-xs"),
                fontWeight: 600,
                paddingX: space("lg"),
                paddingY: space("xs"),
                fill: "var(--bg-overlay)",
                color: "{color.neutral}",
              } as CompiledPartRule["visual"],
            },
          ]
        : []),
      ...listBoxItemParts(),
    ];
    return { parts };
  },
  // A section's items take the same item parts (the sheet's descendant selectors reach them).
  ListBoxSection: () => ({ parts: listBoxItemParts() }),
  // `TagGroup.css` `.react-aria-TagList { display: contents }`: the visible box is
  // `.tag-list-wrapper` (flex wrap, centered, catalog `TagList` size gap/min-height) with the
  // catalog `height: 100%` — the RAC TagGroup fills the styled outer div (4e-11), so the wrapper
  // fills what the label leaves (a flex item shrinking to the column, floored by min-height).
  // The wrapper's size values follow the group's `data-tag-size` (TagGroup parts below), not the
  // TagList's own size prop.
  TagList: () => {
    const wrapper = tagDom("& .tag-list-wrapper");
    return {
      followsRule: true,
      replace: true,
      layout: {
        display: wrapper?.display ?? "flex",
        flexWrap: wrapper?.["flex-wrap"] ?? "wrap",
        alignItems: wrapper?.["align-items"] ?? "center",
      },
      visual: { height: wrapper?.height ?? "100%" },
    };
  },
  // The reference card (`GridList.css` — 2026-10-13 「이미지 카드로」): padded only at its bottom
  // (16), at most 250 wide, clipped. Its photo (an Image child) the card's width, 200 high, 8 above
  // the texts; its texts inset 16 a side — the label 500, the description `--text-xs`, both in the
  // card's color (`MANUAL_ITEM_LABEL_COLORS`); the selection checkbox over the photo, 16 in.
  // The S2 ListView row (`ListView.tsx` `listitem`, 2026-10-25 — the reference image card before):
  // a grid — the selection checkbox, then a leading visual (Image 32 square · Icon), each across both
  // rows in its own column and 8 before what follows (`gridListDom.ts` `GRID_LIST_ITEM_COLUMNS`); the label over its description (2 apart) — at least 40 high, padded 8 · 12,
  // a 1px `--border` line under each row. Its fill (hover · selected) is the GridListItem rule's.
  GridListItem: () => {
    const fontSize = textPx("text-sm");
    const lineHeight = textPx("text-sm--line-height");
    const descSize = textPx("text-xs");
    const descLine = textPx("text-xs--line-height");
    // ADR-345: the row's padding · minimum height · leading margin are the active rule's (the size block and its
    // `sizeSelectors` — the DOM's sheet is generated from them), so a design system set that changes them moves
    // the Canvas with the DOM.
    const block = sizesOf("GridListItem").M;
    const paddingX = px(block?.paddingX) ?? space("md");
    const paddingY = px(block?.paddingY) ?? space("sm");
    const leadingMargin =
      cssLength(
        (
          activeComponentRulesTable().GridListItem?.structure?.composition as
            | {
                sizeSelectors?: Record<
                  string,
                  Record<string, Record<string, string>>
                >;
              }
            | undefined
        )?.sizeSelectors?.M?.[".react-aria-Image"]?.["margin-right"],
      ) ?? space("sm");
    const leading = (
      column: keyof typeof GRID_LIST_ITEM_COLUMN,
    ): CompiledPartRule["layout"] => ({
      gridColumnStart: GRID_LIST_ITEM_COLUMN[column],
      gridRowStart: "1",
      gridRowEnd: "3",
      marginRight: `${leadingMargin}px`,
    });
    return {
      followsRule: true,
      layout: {
        display: "grid",
        gridTemplateColumns: GRID_LIST_ITEM_COLUMNS,
        alignItems: "center",
        rowGap: "2px",
        columnGap: "0px",
      },
      visual: {
        width: "100%",
        minHeight: px(block?.minHeight) ?? 40,
        paddingTop: paddingY,
        paddingBottom: paddingY,
        paddingLeft: paddingX,
        paddingRight: paddingX,
        borderStyle: "solid",
        borderColor: "var(--border)",
        borderTopWidth: 0,
        borderRightWidth: 0,
        borderLeftWidth: 0,
        borderBottomWidth: 1,
      } as ManualBoxRule["visual"],
      parts: <CompiledPartRule[]>[
        {
          childType: "Image",
          layout: leading("visual"),
          // (`GridList.css` `var(--radius-sm)` — a token value, read when drawn: ADR-345 2e)
          visual: { width: 32, height: 32, radius: "{radius.sm}" },
        },
        { childType: "Icon", layout: leading("visual"), visual: {} },
        {
          childType: "Text",
          layout: { gridColumnStart: GRID_LIST_ITEM_COLUMN.text },
          visual: {
            ...(fontSize && lineHeight
              ? {
                  fontSize: textFont("text-sm"),
                  lineHeight: lineHeight / fontSize,
                }
              : {}),
          },
        },
        {
          childType: "Text",
          childProps: { slot: "description" },
          layout: {
            gridColumnStart: GRID_LIST_ITEM_COLUMN.text,
            gridRowStart: "2",
          },
          visual: {
            fontWeight: 400,
            ...(descSize && descLine
              ? {
                  fontSize: textFont("text-xs"),
                  lineHeight: descLine / descSize,
                }
              : {}),
          },
        },
        {
          childType: "Checkbox",
          childProps: { slot: "selection" },
          layout: leading("selection"),
          visual: {},
        },
      ],
    };
  },
  // ADR-256 Phase 9 · S2 1.8.2 `Calendar.tsx` (2026-11-18 사용자 「S2 와 같게」): a calendar is a column
  // (the Calendar rule's gap — S2 `calendarStyles` 24) of its header row and its grid row
  // (`generated/CalendarHeader.css` is not loaded, `UNLOADED_GENERATED_CSS` D — the DOM boxes are
  // `CalendarCommon.css`'s). The header row (`CalendarHeader` = S2 `headerStyles`) holds one heading
  // group per shown month (`CalendarMonth` = S2 `headingStyles` — a flex row, space-between,
  // centered, growing alike, 4 apart) around the author's parts: its nav Buttons
  // (`Button[slot=previous|next]` — plain RAC Buttons, `.month > .react-aria-Button` boxes:
  // `--text-3xl` squares, no padding, border or fill, `--fg` glyph) and its RAC `CalendarHeading`
  // (the rest — `flex: 1`, `--text-sm`, bold, centered, `--text-base--line-height`).
  Calendar: () => calendarErrorBox("Calendar"),
  RangeCalendar: () => calendarErrorBox("RangeCalendar"),
  // ADR-256 Phase 9 — RAC's month · year pickers render no element: their Select is the heading
  // group's item (`display: contents` — the engine lays their children out in the parent's flow).
  CalendarMonthPicker: () => ({
    replace: true,
    layout: { display: "contents" },
  }),
  CalendarYearPicker: () => ({
    replace: true,
    layout: { display: "contents" },
  }),
  // (No size — 2026-10-13: a grid is 7 cells of 30 wide unless the calendar is given a width, which
  // it then fills, wider or narrower — the DOM's `.react-aria-CalendarGrid` `width: 238px; flex: 1 1
  // auto; max-width: 100%; min-width: 0` (`table-layout: fixed` — its cells a seventh of it); its
  // cells follow its width — `catalogCalendarGridSize`. Before 2026-11-18 the month block held it.)
  CalendarGrid: (): ManualBoxRule => {
    const width = calendarMonthWidth();
    return {
      followsRule: true,
      layout: { flexGrow: "1", flexShrink: "1", maxWidth: "100%" },
      ...(width ? { visual: { width, minWidth: 0 } } : {}),
    };
  },
  // The header row (S2 `headerStyles`: a flex row, space-between, centered, `columnGap: 24` — the
  // grid row's gap, so each heading group stands over its grid).
  CalendarHeader: () => ({
    replace: true,
    layout: {
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    visual: { gap: CALENDAR_ROW_GAP },
  }),
  // A heading group (S2 `headingStyles`: a flex row, space-between, centered, growing alike — `flex:
  // 1 1 0%`, so the groups share the row like the grids below them).
  CalendarMonth: () => ({
    replace: true,
    layout: {
      display: "flex",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      flexGrow: "1",
      flexShrink: "1",
      flexBasis: "0%",
    },
    // RAC reference (Calendar.md 「Month and year pickers」 — `header style={{display: 'flex', gap:
    // 4}}`): 4px between the group's parts (`CalendarCommon.css`, 2026-10-13).
    visual: { gap: CALENDAR_HEADER_GAP, minWidth: 0 },
    parts: ((): CompiledPartRule[] => {
      const navHeight = catalogCalendarCellSize(7);
      const fontSize = textPx(CALENDAR_HEADER.font);
      const ratio =
        (px("{typography.text-base--line-height}") ?? 0) /
        (textPx("text-base") ?? 1);
      if (navHeight === undefined || fontSize === undefined) return [];
      const button = (slot: string): CompiledPartRule => ({
        childType: "Button",
        childProps: { slot },
        // (The reference starter's Buttons do not shrink — `Button.css` `flex-shrink: 0`.)
        layout: { flexShrink: "0" },
        // A square (사용자 2026-10-13 「높이가 30 이면 넓이도 30」 — the reference starter's
        // icon-only Button: `width: var(--spacing-8)` = its height).
        visual: {
          width: navHeight,
          height: navHeight,
          minWidth: 0,
          // (ADR-295 Phase 3: not the Button's S2 min-height — the square is the nav side.)
          minHeight: 0,
          paddingTop: 0,
          paddingRight: 0,
          paddingBottom: 0,
          paddingLeft: 0,
          fill: "transparent",
          borderWidth: 0,
          color: "{color.neutral}",
        },
      });
      // A month · year picker's Select (through the picker — RAC renders no element for it): the
      // two share what the nav Buttons leave equally — the reference's equal-width Selects
      // (starter `Select.css` `width: 200px`, shrunk alike; the trigger `width: 100%; min-width:
      // 0`, the value ellipsized).
      const picker = (via: string): CompiledPartRule => ({
        childType: "Select",
        via,
        layout: { flexGrow: "1", flexShrink: "1", flexBasis: "0%" },
        visual: { width: "auto", minWidth: 0 },
      });
      return [
        button("previous"),
        button("next"),
        picker("CalendarMonthPicker"),
        picker("CalendarYearPicker"),
        // A picker's Select trigger starts 8 in (사용자 2026-10-13 — 8, then twice the Button's paddingY;
        // ADR-295 Phase 3 moved that paddingY to the S2 centring padding, the 8 stays — through the
        // picker — `PART_RULE_PASS_HOSTS`; `CalendarCommon.css`).
        {
          childType: "Button",
          via: "Select",
          layout: {},
          visual: { paddingLeft: CALENDAR_HEADER.triggerInset },
        } satisfies CompiledPartRule,
        // (Their chevron Icon takes the Button's `--fg` — `currentColor`.)
        {
          childType: "Icon",
          via: "Button",
          layout: { flexShrink: "0" },
          visual: { color: "{color.neutral}" },
        },
        {
          childType: "CalendarHeading",
          layout: {
            display: "block",
            flexGrow: "1",
            flexShrink: "1",
            flexBasis: "0%",
          },
          visual: {
            fontSize: textFont(CALENDAR_HEADER.font),
            fontWeight: 700,
            ...(ratio > 0 ? { lineHeight: ratio } : {}),
            textAlign: "center",
            color: "{color.neutral}",
          },
        },
      ];
    })(),
  }),
  // `generated/ProgressBarValue.css` / `MeterValue.css` are not loaded (`UNLOADED_GENERATED_CSS`
  // D): the owner's `.value` span sets only its font size, so its line height is the root's
  // (inherited).
  ProgressBarValue: () => ({ omit: ["lineHeight"] }),
  MeterValue: () => ({ omit: ["lineHeight"] }),
  SelectValue: () => ({ omit: ["height"] }),
  // The crumb's own sheet is not loaded (below): its text inherits the Breadcrumbs size font.
  // S2 structure (2026-11-13): `Breadcrumbs.css` gives the crumb row its content ↔ separator gap (S2
  // `text-to-visual` — catalog `Breadcrumb.sizes[size].gap`) and the separator Icon S2's Chevron M box
  // (`Breadcrumb.sizes[size].iconSize` — 10, the desktop set: a part rule's `iconSize` is a number). A crumb's
  // label Text sits in its `.breadcrumb-link` (RAC Link) or `.breadcrumb-current` and inherits its font
  // (`.react-aria-Text { inherit }`): the size font at the Link sheet's line-height ratio and the
  // crumb's weight (the current crumb's bold — `compositionRoot` `declaredFont`; its color is
  // `catalogTextMetrics`').
  Breadcrumbs: () => ({
    followsRule: true,
    parts: Object.entries(sizesOf("Breadcrumbs")).flatMap(
      ([name, values]): CompiledPartRule[] => {
        const crumbFont = px(values.fontSize);
        if (!crumbFont) return [];
        const crumb = sizesOf("Breadcrumb")[name];
        // (S2 `text-to-visual` — a length ref of this size's own font: a token use, so the DOM writes the device
        //  formula; the number alone is the desktop value and stayed px on a touch device.)
        const gap = crumbGap(crumb);
        const iconSize = px(crumb?.iconSize) ?? 10;
        const crumbText = paintAt(
          (activeComponentRulesTable() as Record<string, ComponentRule>)
            .Breadcrumb?.variants.default?.paint.color,
        );
        return [
          {
            childType: "Breadcrumb",
            size: name,
            layout: {},
            visual: { fontSize: fontOf(values.fontSize, crumbFont), gap },
          },
          {
            childType: "Text",
            via: "Breadcrumb",
            size: name,
            layout: {},
            visual: {
              fontSize: fontOf(values.fontSize, crumbFont),
              ...(linkLineHeightRatio()
                ? { lineHeight: linkLineHeightRatio()! }
                : {}),
              // (No weight of its own — the words inherit the crumb's: regular, or the current
              //  crumb's S2 `currentStyles` bold — `declaredFont`, `.claude/rules/text-font.md`.)
              // The link's color (`.breadcrumb-link { color: var(--fg-muted) }`) = catalog
              // `Breadcrumb` paint color (S2 `neutral-subdued`); the current crumb's `neutral` bold is
              // `catalogTextMetrics`'.
              ...(crumbText ? { color: crumbText } : {}),
            },
          },
          // An authored Link label (a crumb whose content holds a Link node draws it as its link) —
          // the same font and color (`.react-aria-Breadcrumb > .react-aria-Link`; its resting
          // underline is off — the derived `_noUnderline`, Canvas only: the hover underline is the sheet's).
          {
            childType: "Link",
            via: "Breadcrumb",
            size: name,
            layout: {},
            visual: {
              fontSize: fontOf(values.fontSize, crumbFont),
              ...(linkLineHeightRatio()
                ? { lineHeight: linkLineHeightRatio()! }
                : {}),
              fontWeight: 400,
              ...(crumbText ? { color: crumbText } : {}),
            },
          },
          {
            childType: "Icon",
            via: "Breadcrumb",
            childProps: { slot: "separator" },
            size: name,
            layout: {},
            // (S2 Chevron M = `10 × --s2-scale`: a length ref — the Canvas reads 10, the DOM the device
            //   formula — `catalogDeviceGlyphSize`.)
            visual: {
              width: scaledIcon(crumb, "iconSize", iconSize),
              height: scaledIcon(crumb, "iconSize", iconSize),
              iconSize: scaledIcon(crumb, "iconSize", iconSize),
            },
          },
        ];
      },
    ),
  }),
  // `generated/Breadcrumb.css` is not loaded (`UNLOADED_GENERATED_CSS` B): the crumb box is the
  // manual `Breadcrumbs.css` `.react-aria-Breadcrumb { display: inline-flex; align-items: center }`
  // (no size height/padding), sized by its content's line box. The crumb's text is in its
  // `.breadcrumb-link` / `.breadcrumb-current` (the orphan host alike): its line box is the Link
  // sheet's default-size `line-height` ratio (unitless `--text-sm--line-height`) at the crumb font.
  // The default size's gap · separator box (a crumb outside Breadcrumbs is hosted without
  // `data-size`); inside Breadcrumbs the owner's per-size parts (above, applied after these) take over.
  Breadcrumb: () => {
    const ratio = linkLineHeightRatio();
    const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)
      .Breadcrumb;
    const base = rule?.defaultSize ? rule.sizes[rule.defaultSize] : undefined;
    const gap = crumbGap(base);
    const iconSize = px(base?.iconSize) ?? 10;
    return {
      followsRule: true,
      replace: true,
      // (S2 `breadcrumbStyles` `flexShrink: 0` — the Breadcrumb rule's.)
      layout: { display: "inline-flex", alignItems: "center", flexShrink: "0" },
      visual: { ...(ratio ? { lineHeight: ratio } : {}), gap },
      parts: [
        {
          childType: "Icon",
          childProps: { slot: "separator" },
          layout: {},
          // (S2 Chevron M = `10 × --s2-scale`: a length ref — the Canvas reads 10, the DOM the device
          //   formula — `catalogDeviceGlyphSize`.)
          visual: {
            width: scaledIcon(base, "iconSize", iconSize),
            height: scaledIcon(base, "iconSize", iconSize),
            iconSize: scaledIcon(base, "iconSize", iconSize),
          },
        },
        // The label Text (and an authored Link label) takes the crumb's font and color — inside
        // Breadcrumbs the owner's per-size parts take over.
        ...(["Text", "Link"] as const).map((childType): CompiledPartRule => ({
          childType,
          layout: {},
          visual: {
            ...(px(base?.fontSize)
              ? { fontSize: fontOf(base?.fontSize, px(base?.fontSize)!) }
              : {}),
            ...(ratio ? { lineHeight: ratio } : {}),
            // (A Link keeps its regular weight; a Text inherits the crumb's — the current crumb's
            //  bold, `.claude/rules/text-font.md`.)
            ...(childType === "Link" ? { fontWeight: 400 } : {}),
            ...(paintAt(rule?.variants.default?.paint.color)
              ? { color: paintAt(rule?.variants.default?.paint.color) }
              : {}),
          } as CompiledPartRule["visual"],
        })),
      ],
    };
  },
  // ADR-256 후속 15: a node tree Table's paint — the data table's (`Table.css`): the header row on
  // `--bg-inset` (ADR-302 결정 3 — raised → layer-2), a 1px `--border-hover` line under the header cells, a 1px `--border` line under
  // each body row. Stated as the Table's part values, so both consumers read them (the parts have
  // no generated sheet — their resolved values go inline in the DOM). Every side's width is
  // stated: an inline `border-style: solid` alone would give the others the medium width.
  // The header stays at the top of the Table's scroll box: stated as the header part's layout, so
  // the Canvas reads it (the engine's sticky constraints — ADR-267) and the DOM takes it inline.
  // (`Table.css` states the same on `[data-node-table] .react-aria-TableHeader`, with the `z-index`
  //  that keeps it over the rows — `collectionBoxParity.test.ts` holds the two together.)
  Table: () => ({
    parts: [
      {
        childType: "TableHeader",
        layout: {
          position: "sticky",
          insetTop: "0px",
        } as CompiledPartRule["layout"],
        visual: { fill: "var(--bg-inset)" },
      },
      {
        childType: "Column",
        via: "TableHeader",
        layout: {},
        visual: {
          borderStyle: "solid",
          borderColor: "var(--border-hover)",
          borderTopWidth: 0,
          borderRightWidth: 0,
          borderLeftWidth: 0,
          borderBottomWidth: 1,
        } as CompiledPartRule["visual"],
      },
      // S2 `ColumnWithMenu`: a column with its menu ends in a line (`columnStyles`
      // `borderEndWidth: isMenu 1`, the bottom line's color — `isMenu` the resolver's,
      // `catalogColumnHasMenu`).
      {
        childType: "Column",
        via: "TableHeader",
        childProps: { isMenu: true },
        layout: {},
        visual: { borderRightWidth: 1 } as CompiledPartRule["visual"],
      },
      {
        childType: "Row",
        via: "TableBody",
        layout: {},
        visual: {
          borderStyle: "solid",
          borderColor: "var(--border)",
          borderTopWidth: 0,
          borderRightWidth: 0,
          borderLeftWidth: 0,
          borderBottomWidth: 1,
        } as CompiledPartRule["visual"],
      },
    ],
  }),
  // ADR-295 후속: a header cell's name takes the cell's font — S2 Column `fontSize: controlFont()` ·
  // bold (the name's own Text default was a step above, the header 43 tall). The name is the Column's
  // Text, or the Text in its sortable name Group (`.column-header`).
  Column: () => {
    const rule = (activeComponentRulesTable() as Record<string, ComponentRule>)
      .Column;
    const base = rule?.defaultSize ? rule.sizes[rule.defaultSize] : undefined;
    const font = px(base?.fontSize);
    const line = px(base?.lineHeight);
    const visual = {
      ...(font ? { fontSize: fontOf(base?.fontSize, font) } : {}),
      ...(font && line ? { lineHeight: line / font } : {}),
      ...(typeof base?.fontWeight === "number"
        ? { fontWeight: base.fontWeight }
        : {}),
    } as CompiledPartRule["visual"];
    return {
      followsRule: true,
      parts: [
        { childType: "Text", layout: {}, visual },
        { childType: "Text", via: "Group", layout: {}, visual },
      ],
    };
  },
  // ADR-256 Phase 5b: a picker item is the sheet's `.react-aria-ColorSwatchPicker >
  // .react-aria-ColorSwatchPickerItem { display: flex }` box, `width: fit-content` (manual
  // `ColorSwatchPicker.css`) around its ColorSwatch.
  ColorSwatchPicker: () => ({
    parts: [
      {
        childType: "ColorSwatchPickerItem",
        layout: { display: "flex" },
        visual: { width: "fit-content" },
      },
    ],
  }),
  // `Tree.css` row (`:where(.react-aria-Tree[data-composition-tree]) .react-aria-TreeItem`): flex,
  // centered, `gap: --spacing-2xs`, `min-height: 40px` (S2 TreeView 행 — ADR-295 Phase 3c-3c, 전 32),
  // `padding: --spacing-xs --spacing-sm`. Its
  // chevron button is an owner-composed part (`catalogComposedParts`).
  // (Its list's width — user 2026-10-25 「treeItem(origin) 에 width:100%」: an item drawn alone, the
  // Library page's ◆, hugged its label.)
  TreeItem: (): ManualBoxRule => {
    const row = treeRowBox();
    return {
      followsRule: true,
      layout: { display: "flex", flexDirection: "row", alignItems: "center" },
      visual: {
        width: "100%",
        gap: row.gap,
        minHeight: row.minHeight,
        paddingY: row.paddingY,
        paddingX: row.paddingX,
      },
      parts: [
        // ADR-256 Phase 5h: the row content (RAC `TreeItemContent` — no element: its children sit in
        // the row's `display: contents` cell, so they are the row's flex items). The Canvas lays it
        // out as the row itself — the `Tree.css` row box above, while the item is a column holding
        // the row and then its child items (`catalogTreeItemLayout` — RAC draws them as the next
        // rows, ADR-256 후속 14). The chevron's `height: 100%` reads an indefinite row height: its own.
        // (No minimum of its own — user 2026-10-25 「treeItemcontent 에 minWidth 0 → auto, minHeight
        // auto」: the row's height is its item's.) Its engine box takes the item's minimum height
        // (`contentRowWrites`) and centres its line there, as the DOM row — the paddings are the sheet's,
        // so words of two lines grow the row by what they pass the minimum, not by a centring padding.
        {
          childType: "TreeItemContent",
          layout: {
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
          },
          visual: {
            gap: px(row.gap) ?? 0,
            paddingY: px(row.paddingY) ?? 0,
            paddingX: px(row.paddingX) ?? 0,
          },
        },
        {
          childType: "Checkbox",
          via: "TreeItemContent",
          childProps: { slot: "selection" },
          layout: {},
          visual: { paddingY: 0, paddingX: 0, minHeight: 0 },
        },
        // Its chevron button: the sheet's `.react-aria-Button[slot=chevron]` (`all: unset` — a bare
        // box around the svg). Its width and level indent are `catalogTreeChevronLayout` on the
        // Canvas and the sheet's in the DOM.
        {
          childType: "Button",
          via: "TreeItemContent",
          childProps: { slot: "chevron" },
          layout: {},
          visual: {
            minWidth: 0,
            minHeight: 0,
            paddingRight: 0,
            paddingY: 0,
            borderWidth: 0,
            radius: 0,
            fill: "transparent",
          },
        },
      ],
    };
  },
  // The Switch's text (a Label node in its RAC SwitchButton — ADR-256 Phase 3) takes the Switch rule's
  // size font (2e-2 — the sheet's `font-size` · `line-height` moved into the rule's `sizes`).
  Switch: () => ({
    followsRule: true,
    parts: itemLabelFontParts("Switch", "Label", "SwitchButton"),
  }),
  // S2 `SelectBox` sets the item's `font: ui` and its label · description inherit it (`TextContext`
  // gives them no font) — the item's size font, not the Text rule's (2026-11-08 사용자 「label 의
  // font-size 도 레퍼런스와 같이」). The DOM side is the rule's `> .react-aria-Text` inherit block.
  SelectBox: () => ({ parts: itemLabelFontParts("SelectBox") }),
  // (The item's box — height · paddingX · gap — is its rule's size block, so a set may write it; the selection
  //  indicator's box is the same for every set.)
  SegmentedControlItem: () => ({
    followsRule: true,
    parts: [
      {
        childType: "SelectionIndicator",
        layout: SEGMENTED_INDICATOR_BOX,
        visual: SEGMENTED_INDICATOR_VISUAL,
      },
    ],
  }),
  // S2 Tabs: the TabList's gaps (label behavior × density) and vertical margins are its rule's
  // `containerVariants` — the Canvas reads them (ADR-345 2e).
  // (The TabPanel's `flex-grow: 1` and the Tab's `position: relative` are the rules' `containerStyles` —
  //  the Canvas reads them, ADR-345 2e-2. The vertical min height per density and the hidden-label padding
  //  are the Tab rule's `containerVariants`, ADR-345 2e.)
  Tab: (): ManualBoxRule => {
    const bar = catalogTabIndicatorStyles("horizontal");
    const height = cssLength(bar.height);
    const radius = cssLength(bar["border-radius"]);
    return {
      followsRule: true,
      parts: [
        // (The hidden label — `> .react-aria-Text { display: none }` — is the rule's `label-behavior`
        //  block, read with the axis: ADR-345 2e.)
        ...itemLabelFontParts("Tab"),
        {
          childType: "SelectionIndicator",
          layout: {
            ...(bar.position ? { position: bar.position } : {}),
            ...(bar.left ? { insetLeft: bar.left } : {}),
            ...(bar.bottom ? { insetBottom: bar.bottom } : {}),
          },
          visual: {
            ...(bar.width ? { width: bar.width } : {}),
            ...(height !== undefined ? { height } : {}),
            ...(radius !== undefined ? { radius } : {}),
          },
        },
      ],
    };
  },
  // `TagGroup.css` `.react-aria-Tag > .react-aria-Icon[slot=icon]` (14px) and
  // `> .react-aria-Avatar[slot=avatar]` (16px, no shrink); the label gap is the Tag's flex gap
  // (catalog leading gap 4). The Preview marks the slots in a TagGroup and in a standalone Tag's
  // TagGroup host (4e-11).
  // A Badge's `isDot`: the sheet's square at its size, no padding (the Badge rule's `rootSelectors`
  //   `[data-dot]` blocks) — the laid-out box, which the `dot` primitive fills.
  Badge: () => ({
    followsRule: true,
    conditional: Object.keys(sizesOf("Badge")).flatMap((size) => {
      const side = cssLength(badgeDotSide(size));
      return side === undefined
        ? []
        : [
            {
              when: { isDot: true, size },
              visual: {
                width: side,
                height: side,
                minWidth: side,
                minHeight: side,
                paddingX: 0,
                paddingY: 0,
              },
            },
          ];
    }),
  }),
  // (2026-11-14) An ActionButton's count badge: a pill (`rule/actionBadge.ts` — the sheet's
  //   `border-radius`, paint the part-rule compiler leaves).
  ActionButton: () => ({
    followsRule: true,
    parts: catalogActionBadgeCornerParts(
      (
        activeComponentRulesTable().ActionButton.structure?.composition as
          | {
              sizeSelectors?: Record<
                string,
                Record<string, Record<string, string>>
              >;
            }
          | undefined
      )?.sizeSelectors,
    ),
  }),
  Tag: () => ({
    followsRule: true,
    // (The chip's content ↔ remove button, and inside the content its glyph ↔ label: the size's glyph gap.)
    conditional: Object.keys(sizesOf("Tag")).map((size) => ({
      when: { size },
      visual: { gap: tagContentGap(size) },
    })),
    parts: [
      ...itemLabelFontParts("Tag"),
      ...Object.keys(sizesOf("Tag")).map((size): CompiledPartRule => ({
        childType: "frame",
        size,
        layout: {},
        visual: { gap: tagContentGap(size) },
      })),
      // The slot glyphs by group size — the TagGroup rule's per-size blocks (`tagGlyphSizeStyles`).
      ...Object.keys(sizesOf("Tag")).flatMap((size): CompiledPartRule[] => [
        {
          childType: "Icon",
          childProps: { slot: "icon" },
          size,
          layout: {},
          visual: {
            width: tagGlyph(
              size,
              '.react-aria-Tag > .react-aria-Icon[slot="icon"]',
              "width",
              14,
            ),
            height: tagGlyph(
              size,
              '.react-aria-Tag > .react-aria-Icon[slot="icon"]',
              "height",
              14,
            ),
            iconSize: tagGlyph(
              size,
              '.react-aria-Tag > .react-aria-Icon[slot="icon"]',
              "width",
              14,
            ),
          },
        },
        {
          childType: "Avatar",
          childProps: { slot: "avatar" },
          size,
          layout: { flexShrink: "0" },
          visual: {
            width: tagGlyph(
              size,
              '.react-aria-Tag > .react-aria-Avatar[slot="avatar"]',
              "width",
              16,
            ),
            height: tagGlyph(
              size,
              '.react-aria-Tag > .react-aria-Avatar[slot="avatar"]',
              "height",
              16,
            ),
          },
        },
      ]),
      // ADR-256 Phase 5d: the remove button (RAC `Button[slot=remove]`, the reference's) is the
      // sheet's `.tag-remove-btn` — a bare round 18px box around the 14px glyph, 2px after the
      // label — and the chip's `[data-allows-removing] { padding-right: --spacing-xs }`: the button
      // takes back the chip's right padding beyond 4px (per chip size).
      ...Object.entries(sizesOf("Tag")).map(
        ([size, values]): CompiledPartRule => ({
          childType: "Button",
          childProps: { slot: "remove" },
          size,
          layout: {
            flexShrink: "0",
            marginLeft: `${tagRemoveButton("margin-left")}px`,
            marginRight: `${tagRemovePaddingRight(size) - (px(values.paddingX) ?? 0)}px`,
          },
          visual: {
            width: tagGlyph(size, REMOVE_BUTTON, "width", 18),
            height: tagGlyph(size, REMOVE_BUTTON, "height", 18),
            // (not the Button rule's S2 control minimums — `{size.height.*}` would grow the chip)
            minWidth: 0,
            minHeight: 0,
            paddingX: tagRemoveButton("padding"),
            paddingY: tagRemoveButton("padding"),
            borderWidth: 0,
            radius: tagGlyph(size, REMOVE_BUTTON, "border-radius", 9),
            fill: "transparent",
          },
        }),
      ),
      ...Object.keys(sizesOf("Tag")).map((size): CompiledPartRule => ({
        childType: "Icon",
        via: "Button",
        viaProps: { slot: "remove" },
        size,
        layout: {},
        visual: {
          width: tagGlyph(size, REMOVE_GLYPH, "width", 14),
          height: tagGlyph(size, REMOVE_GLYPH, "height", 14),
          iconSize: tagGlyph(size, REMOVE_GLYPH, "width", 14),
        },
      })),
    ],
  }),
  // `RadioGroup.tsx` / `CheckboxGroup.tsx` also carry `data-size` (4e-11 — the generated
  // `[data-size]` blocks apply); `TagGroup.tsx` puts the size on `data-tag-size` only. The group
  // Label is an instance of the Label origin, sized by the Label rule at the group's size
  // (ADR-253 — `CATALOG_SIZE_PROPAGATION`).
  RadioGroup: () => ({
    followsRule: true,
    parts: [...groupItemIndicatorParts("Radio", "RadioItems")],
  }),
  CheckboxGroup: () => ({
    followsRule: true,
    parts: [...groupItemIndicatorParts("Checkbox", "CheckboxItems")],
  }),
  // The chip wrapper (`.tag-list-wrapper`, typed TagList) takes the catalog `TagList` size gap and
  // min-height by the same group size (`TagGroup.tsx` writes `data-tag-size` on both).
  TagGroup: () => ({
    followsRule: true,
    rootSizeAttribute: "data-tag-size",
    parts: [
      ...Object.entries(sizesOf("TagList")).map(
        ([size, values]): CompiledPartRule => ({
          childType: "TagList",
          size,
          layout: {},
          visual: {
            ...(typeof values.gap === "number"
              ? { gap: ruleSizeLengthRef(values, "gap") ?? values.gap }
              : {}),
            // (ADR-295 Phase 3b: the Tag's S2 control height `{size.height.<S>}` keeps its ref — the
            //   library makes it a token value, the DOM writes the device variable.)
            ...(typeof values.minHeight === "number" ||
            (typeof values.minHeight === "string" &&
              /^\{size\.height\.[A-Z]+\}$/.test(values.minHeight))
              ? { minHeight: values.minHeight }
              : {}),
          },
        }),
      ),
    ],
  }),
  // (Form: `Form.tsx` carries `data-size` since 2026-10-14 — the generated `[data-size]` gap ·
  //  font · radius blocks apply, so the Form's size reaches the Canvas too. Before, neither drew it.)
};

/**
 * A ListBox item's slot children (the ListBox rule's item selectors — the RAC reference): the label
 * weight 500 (`MANUAL_ITEM_LABEL_COLORS` its color); the icon absolutely placed at `left:
 * --spacing-md`, vertically centred, 16 square (`ListBox.css` `[slot="icon"]`). Reached through the
 * item from the list and from a section. The label · description text steps are the item's size —
 * the ListBoxItem rule's `sizeSelectors` (S2 체크리스트 §4.1, 2026-11-22; before, 14 · 12 here at
 * every size).
 */
function listBoxItemParts(): CompiledPartRule[] {
  return [
    {
      childType: "Text",
      via: "ListBoxItem",
      childProps: { slot: "label" },
      // (An item with an icon is S2's grid — its text's column: `catalogInItemTextColumn`.)
      layout: {},
      visual: { fontWeight: 500 },
    },
    // S2 `Menu.tsx` `icon` (Picker · ComboBox items — `listboxItem`'s `icon` area): `size: '1lh'` — the
    //   item text's line — and `marginEnd: 'text-to-visual'` (6/14 em, touch 8/17), in the label's row
    //   (`ListBox.css` — the item's grid when it holds an icon). Per item size: its text step's refs.
    ...Object.entries(sizesOf("ListBoxItem")).flatMap(
      ([size, values]): CompiledPartRule[] => {
        const step = /^\{typography\.(text-[\w-]+)\}$/.exec(
          String(values.fontSize ?? ""),
        )?.[1];
        if (!step) return [];
        const line = `{length.typography.${step}--line-height*1/1}`;
        const gap = `{length.typography.${step}*6/14~8/17}`;
        const linePx = resolveToken(line as TokenRef);
        // (the icon's `marginEnd` is the item rule's size block — a set that states it as a length is read as written;
        //  the default's is S2's `text-to-visual`, a calc of the item's font, so its token form above stands)
        const authoredGap = cssLength(
          (
            activeComponentRulesTable().ListBoxItem?.structure?.composition as
              | {
                  sizeSelectors?: Record<
                    string,
                    Record<string, Record<string, string>>
                  >;
                }
              | undefined
          )?.sizeSelectors?.[size]?.['.react-aria-Icon[slot="icon"]']?.[
            "margin-inline-end"
          ],
        );
        const gapPx = authoredGap ?? resolveToken(gap as TokenRef);
        if (typeof linePx !== "number" || typeof gapPx !== "number") return [];
        return [
          {
            childType: "Icon",
            via: "ListBoxItem",
            viaProps: { size },
            childProps: { slot: "icon" },
            layout: {
              gridColumnStart: "1",
              gridRowStart: "1",
              marginRight: `${gapPx}px`,
            },
            ...(authoredGap === undefined
              ? { layoutRefs: { marginRight: gap } }
              : {}),
            visual: { width: line, height: line, iconSize: line },
          },
        ];
      },
    ),
  ];
}

/**
 * `ListBox.css` — an item holding an icon (not a selection-mark row) is S2's `listboxItem` grid: the
 * icon's column (`auto`) beside the text's (`minmax(0, 1fr)`), the rows centred in the item, no column
 * gap (the icon's own `text-to-visual` margin). The Canvas's engine input for that item.
 */
export const CATALOG_LIST_BOX_ITEM_ICON_GRID = {
  display: "grid",
  gridTemplateColumns: "auto minmax(0, 1fr)",
  alignContent: "center",
  alignItems: "center",
  columnGap: "0px",
} as const;

/**
 * Item types whose label Text takes the item's color: `TabsIndicator.css` / `TagGroup.css`
 * `.react-aria-Tab/Tag .react-aria-Text.react-aria-Text { color: inherit }` (the Text rule's own
 * color does not apply). Each entry holds the item colors a manual sheet declares over the rule's
 * variant colors: `TabsIndicator.css` `.react-aria-Tab[data-selected] { color: var(--fg) }`.
 */
export const MANUAL_ITEM_LABEL_COLORS: Readonly<
  Record<
    string,
    {
      readonly selectedText?: string;
      /** The Icon slots that take the item's color too (S2 `--iconPrimary: currentColor`). */
      readonly iconSlots?: readonly string[];
    }
  >
> = {
  // (A selected Tab's text color is the Tab rule's paint tree — `isSelected` — as in the DOM: ADR-345 2e-2.)
  Tab: {},
  Tag: {},
  // The reference ListBox item's label · description inherit its color (the selected white), and so
  // does its icon (S2 `Menu.tsx` `icon` — `currentColor`); its check mark stays accent (`checkmark`).
  ListBoxItem: { iconSlots: ["icon"] },
  // The reference GridList card's label · description inherit its color.
  GridListItem: {},
  // ADR-326: a Cascader's row (S2 menu item) — its label and its chevron (S2 `Menu.tsx` `descriptor`
  //   `--iconPrimary: currentColor`) take the row's color.
  CascaderItem: { iconSlots: ["descriptor"] },
};

export function manualBoxRule(type: string): ManualBoxRule | undefined {
  return RULES[type]?.();
}
