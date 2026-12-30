import { CODE_FONT_STACK } from "@composition/rendering/primitives/codeFont";
import { LISTBOX_JOINED_SELECTION_LINE_CSS } from "@composition/rendering/primitives/listBoxSelection";
import {
  TABLE_HIGHLIGHT_LINE_CSS,
  TABLE_HIGHLIGHT_ROW,
  tableHighlightWashCss,
} from "@composition/rendering/primitives/tableSelection";
import { catalogCssFontFamily } from "../runtime/fontDefaults";
import {
  GRID_LIST_ITEM_DROP_OVERLAY,
  GRID_LIST_ITEM_LEADING_CHILDREN,
  GRID_LIST_ITEM_ROOT_SELECTORS,
} from "../rule/gridListDom";
import {
  LISTBOX_ITEM_ROOT_SELECTORS,
  LISTBOX_ROOT_SELECTORS,
} from "../rule/listBoxDom";
import {
  BREADCRUMBS_LINK_STATE_STYLES,
  BREADCRUMBS_ROOT_SELECTORS,
  BREADCRUMBS_SIZE_SELECTORS,
} from "../rule/breadcrumbsDom";
import { TAG_GROUP_SIDE, tagGroupDomStyles } from "../rule/tagGroupDom";
import { TREE_PART_STATE_STYLES, TREE_ROW_RADIUS } from "../rule/treeDom";
import {
  CALENDAR_GRID_ROOT_SELECTORS,
  CALENDAR_ROOT_SELECTORS,
} from "../rule/calendarDom";
import {
  DIALOG_ROOT_SELECTORS,
  DIALOG_SIZE_SELECTORS,
  POPOVER_ROOT_SELECTORS,
  TOOLTIP_ROOT_SELECTORS,
} from "../rule/overlayDom";
import { FILTER_BAR_RULE, FILTER_CHIP_RULE } from "../rule/filterBar";
import {
  catalogFieldButtonFamilyKind,
  type FieldButtonFamily,
} from "../document/derivedVariantProps";
import { deriveTableCopies } from "../rule/ruleCopies";
import {
  AVATAR_SIZE_PRESETS,
  AVATAR_GROUP_SIZES,
} from "../document/avatarSizeValue";
import {
  SEGMENTED_GROUP_CONTAINER,
  SEGMENTED_ITEM_CONTAINER,
  SEGMENTED_INDICATOR_MOTION,
  SEGMENTED_INDICATOR_BORDER,
} from "../rule/segmentedControl";
import {
  ACTION_BAR_RULE,
  SELECT_BOX_GROUP_RULE,
  SELECT_BOX_RULE,
} from "../rule/selectionComposites";
import {
  RESIZABLE_HANDLE_RULE,
  RESIZABLE_PANEL_GROUP_RULE,
  RESIZABLE_PANEL_RULE,
} from "../rule/resizable";
import {
  STEP_LIST_RULE,
  STEP_PANEL_RULE,
  STEP_RULE,
  STEPPER_RULE,
} from "../rule/stepList";
import {
  EVENT_CALENDAR_RULE,
  EVENT_CALENDAR_VIEW_RULE,
  EVENT_CALENDAR_EVENT_RULE,
} from "../rule/eventCalendar";
import { TIMELINE_ITEM_RULE, TIMELINE_RULE } from "../rule/timeline";
import { GANTT_RULE } from "../rule/gantt";
import { RATING_RULE } from "../rule/rating";
import { OTP_INPUT_RULE } from "../rule/otpInput";
/**
 * SSOT (직접 편집 정본) — theme rule base D3 시각 SSOT (ADR-912 ②-6-A).
 *
 * **위상 전환 (ADR-912 1A-(a), 2026-06-03)**: 본 테이블은 더 이상 build-time 자동 생성물이 아니다.
 * `generate-rules.ts`(spec→table) 가 1회 생성한 결과를 **freeze 하여 직접 편집 정본으로 승격**했다
 * (build chain `pnpm generate:rules` step 제거됨 — `packages/specs/package.json`). 이후 컴포넌트 시각
 * 규칙(variants/sizes/fill) 변경은 **본 파일을 직접 편집**한다. 생성기 `generate-rules.ts` +
 * `generate:rules` script 는 ADR-912 단계 5 step 3 에서 물리 삭제됨(본 테이블이 독립 정본). 입력이던
 * 124 spec 은 단계 5 step 4 에서 삭제 예정.
 *
 * **소비자**: DOM(generated CSS — `generate-css` 가 본 테이블의 variant 색상 주입) / Skia(runtime
 * `resolveComponentRule`) / Properties·Style Panel — 모두 본 테이블 단일 source 파생(DOM/Skia 시각 대칭).
 * TokenRef(`{color.X}`)는 string 그대로 — runtime resolveCanonicalToken/resolveToken 이 변환.
 */
import type {
  ComponentRule,
  ComponentRulesTable,
} from "../../types/catalog-style.types";
import type { PaintImage, PaintTree } from "../rule/rulePaintTree";
import {
  PICKER_BACKGROUND,
  PICKER_CONTENT,
  PICKER_INVALID_WIDTH,
} from "../document/pickerTrigger";
import { SHEET_HANDLE_SELECTORS } from "../document/sheetChrome";
import {
  TOGGLE_FONT,
  TOGGLE_SIZES,
  toggleFieldLayout,
  type ToggleSize,
} from "../rule/toggleLayout";
import {
  catalogActionBadgeSizeSelectors,
  catalogBadgeStaticVariants,
} from "../rule/actionBadge";
import {
  CATALOG_PRESS_TRANSITION,
  CATALOG_PRESS_WILL_CHANGE,
  catalogPressTransform,
} from "../rule/pressScale";
import {
  centerPadding,
  controlRadiusToken,
  controlRadiusVar,
  defineRuleLengthForms,
  em,
  ofHeight,
  resolveToken,
  S2_STATIC_OVERLAY_ALPHA,
  scaled,
  scaledLengthRef,
  staticOverlayToken,
  tokenToCSSVar,
  CHART_CATEGORICAL_TOKENS,
  type StaticOverlayStep,
} from "@composition/rendering";

// S2 Menu/Picker: hover로 이동한 focus와 키보드 focus의 공통 배경.
const COLLECTION_ITEM_BACKGROUND = {
  default: "{color.transparent}",
  isFocused: "{color.collection-item-focus}",
  isDisabled: "{color.transparent}",
} as const;

/**
 * ADR-259 Phase 2 — S2 `prefix` (TextField · TextArea · NumberField · ComboBox · ColorField): the
 * Text · Icon node in the field's control Group's `prefix` slot. S2 `FieldGroup` (`Field.tsx:291-311`):
 * `gray-600` (field-placeholder), no shrink, `text-to-visual` before the input (6/14 of the
 * text — 4 · 5 · 6 · 7 · 8 px at XS … XL), the input's text size. One block per field rule — the
 * generated sheet and the Canvas part rules (through the Group) read it.
 */
const PREFIX =
  ':is(.react-aria-Text[slot="prefix"], .react-aria-Icon[slot="prefix"])';
const PREFIX_TEXT = '.react-aria-Text[slot="prefix"]';
const FIELD_PREFIX_STATIC = {
  [PREFIX]: {
    color: "var(--field-placeholder)",
    "flex-shrink": "0",
  },
  [PREFIX_TEXT]: { width: "auto" },
} as const;
// (The prefix → input room is the Input's start padding — `fieldPrefix.ts` `catalogFieldBoxInputStart`,
//  2026-11-13 사용자 「prefix 의 margin-inline-end 도 padding · gap 으로」 — not the prefix's margin.)
const prefixSize = (text: string) => ({
  [PREFIX_TEXT]: {
    "font-size": `var(--${text})`,
    "line-height": `var(--${text}--line-height)`,
  },
});
const FIELD_PREFIX_SIZES = {
  XS: prefixSize("text-2xs"),
  S: prefixSize("text-xs"),
  M: prefixSize("text-sm"),
  L: prefixSize("text-base"),
  XL: prefixSize("text-lg"),
} as const;

// S2 Button shape (2026-10-28 — 사용자 「Button 모서리를 S2 처럼 완전히 둥글게」): S2 `Button` is
// `control({shape: 'pill'})` at every size (Button.tsx); the button sizes' `borderRadius` is
// `{radius.full}`. A field's own button (Picker trigger · NumberField steppers · ComboBox · date
// picker · SearchField button — S2 field buttons, not `Button`s) keeps the corner of its own size:
// one table read by the Canvas (`containerVariants["field-button"]` — the derived `fieldButton`,
// `presence.ts` `catalogFieldButtonSize`) and the DOM (`rootSelectors` — `data-field-button`).
// (2026-10-30 — 사용자 「field 입력폼 부분 S:7, M:8, L:9, XL:10」: the field input box's corner
// (`Input` · `DateInput` · field `sizes`), so a Select trigger · NumberField stepper meets its box.)
// (ADR-295 후속 — S2 field buttons draw no border: Picker `inputButton` · NumberField · ComboBox ·
// DatePicker buttons are `borderStyle: 'none'`. The Canvas read the Button rule's 1px while the DOM
// dropped it by accident — `domBinding` wrapped every field button and its `stepper !== node`
// identity test zeroed the inline border; now both read this block.)

/**
 * ADR-317 Phase 5 — a 「Striped rows」 Table's shaded row (`{color.table-stripe}`) and the base a
 * merged run's Cell takes over a shaded row (the Table's own `{color.base}`): the Row · Cell rules'
 * derived blocks (the Canvas) and the Table rule's `data-striped` · `data-stripe` blocks (the DOM).
 */
const STRIPE_PAINT = "var(--table-stripe)";
const STRIPE_BASE = "var(--bg)";
/**
 * A Gantt's row hover · press (2026-12-06 사용자 「Gantt 행 배경 반투명」): its body's grid and today line
 * lie under the rows (`Table.css` `[data-gantt-body]`), so the state paint is see-through — S2
 * `TableView.tsx` `rowBackgroundColor`'s `colorMix('gray-25', 'gray-900', 7 · 10)` as the overlay it
 * is (`gray-900` = `--fg-emphasis`): over the base the same color, over the grid the grid shows.
 */
const GANTT_ROW_STATE = {
  rest: "color-mix(in srgb, var(--fg-emphasis) 7%, transparent)",
  active: "color-mix(in srgb, var(--fg-emphasis) 10%, transparent)",
} as const;
const FIELD_BUTTON_CORNERS = {
  XS: "var(--radius-sm)",
  S: controlRadiusVar("S"),
  M: controlRadiusVar("M"),
  L: controlRadiusVar("L"),
  XL: controlRadiusVar("XL"),
} as const;
/**
 * S2 `controlBorderRadius('sm')` — the NumberField steppers' · ComboBox · DatePicker buttons' smaller
 * corner (`NumberField.tsx:95` · `ComboBox.tsx:172` · `DatePicker.tsx:94`; 4 · 4 · 5 · 5). The derived
 * `fieldButton` is `sm-<size>` for those fields (`presence.ts` `catalogFieldButtonSize`). S2 has no XS
 * — an XS field's button takes the S step (사용자 결정 2026-12-05 「작은 차이 전부 S2」).
 */
const FIELD_BUTTON_SM_CORNERS = {
  XS: controlRadiusVar("S", "sm"),
  S: controlRadiusVar("S", "sm"),
  M: controlRadiusVar("M", "sm"),
  L: controlRadiusVar("L", "sm"),
  XL: controlRadiusVar("XL", "sm"),
} as const;
/**
 * The field buttons' glyph (chevron · calendar · eye · stepper sign): XS 12 · S 14 · M 16 · L 18 · XL 20
 * (× `--s2-scale`) — 사용자 2026-11-13 지정, not the Button's `1lh` icon step (14 ~ 22). The `sm` and
 * `picker` kinds' blocks give it, so every button of those kinds — a field's and a FieldButton placed
 * alone — draws the same glyph and no field repeats it in its own delegation.
 */
const FIELD_BUTTON_SIZES = ["XS", "S", "M", "L", "XL"] as const;
type FieldButtonSize = (typeof FIELD_BUTTON_SIZES)[number];
const FIELD_BUTTON_GLYPH: Record<FieldButtonSize, string> = {
  XS: scaledLengthRef(12),
  S: scaledLengthRef(14),
  M: scaledLengthRef(16),
  L: scaledLengthRef(18),
  XL: scaledLengthRef(20),
};
/**
 * S2 `ClearButton.tsx` — a SearchField's clear button is a circle at every size, and its cross is
 * the control height's share (XS 2/5 · S 1/3 · M ~ XL 1/4), not the field button glyph.
 */
const FIELD_BUTTON_FULL_CORNERS = Object.fromEntries(
  FIELD_BUTTON_SIZES.map((size) => [size, "var(--radius-full)"]),
) as Record<FieldButtonSize, string>;
const FIELD_BUTTON_CLEAR_GLYPH: Record<FieldButtonSize, string> = {
  XS: "{length.size.height.XS*2/5}",
  S: "{length.size.height.S*1/3}",
  M: "{length.size.height.M*1/4}",
  L: "{length.size.height.L*1/4}",
  XL: "{length.size.height.XL*1/4}",
};
/**
 * One `field-button` block: the corner, no border, and — `square` (S2 `inputButton`: the
 * `{size.field-button.<S>}` square the `sm`-corner fields' buttons are) — the box, and `glyph` the
 * Icon child's size. The Button rule owns all of it (one block both consumers read), so no field
 * repeats it in its own delegation.
 */
const fieldButtonBlock = (
  corner: string,
  size: FieldButtonSize,
  options: {
    square?: boolean;
    glyph?: Record<FieldButtonSize, string>;
    glyphFontSize?: boolean;
  } = {},
) => {
  const side = `var(--catalog-token-size-field-button-${size})`;
  const glyph = options.glyph?.[size];
  return {
    styles: {
      "border-radius": corner,
      "border-width": "0",
      ...(options.square && {
        width: side,
        height: side,
        "min-width": "0",
        "min-height": "0",
      }),
    },
    ...(glyph && {
      nested: [
        {
          selector: ".react-aria-Icon svg",
          styles: {
            width: glyph,
            height: glyph,
            // (The clear cross is the glyph's font size too — the old delegation's `font-size` bridge.)
            ...(options.glyphFontSize && { "font-size": glyph }),
          },
        },
      ],
    }),
  };
};
/** The blocks of one kind family (`undefined` = `<size>` alone), keyed by `catalogFieldButtonKind`. */
const fieldButtonKinds = (
  family: FieldButtonFamily | undefined,
  corners: Record<FieldButtonSize, string>,
  options?: Parameters<typeof fieldButtonBlock>[2],
) =>
  Object.fromEntries(
    FIELD_BUTTON_SIZES.map((size) => [
      family ? catalogFieldButtonFamilyKind(family, size) : size,
      fieldButtonBlock(corners[size], size, options),
    ]),
  );
const FIELD_BUTTON_CORNER_VARIANTS = {
  ...fieldButtonKinds(undefined, FIELD_BUTTON_CORNERS),
  ...fieldButtonKinds("picker", FIELD_BUTTON_CORNERS, {
    glyph: FIELD_BUTTON_GLYPH,
  }),
  ...fieldButtonKinds("sm", FIELD_BUTTON_SM_CORNERS, {
    square: true,
    glyph: FIELD_BUTTON_GLYPH,
  }),
  ...fieldButtonKinds("full", FIELD_BUTTON_FULL_CORNERS, {
    glyph: FIELD_BUTTON_CLEAR_GLYPH,
    glyphFontSize: true,
  }),
};
// Button and ToggleButton have one root box for CSS generation and Canvas typed definitions.
// Keeping separate copies dropped fit-content in Canvas when the parent became a flex column.
// ADR-295 Phase 3c-2b — toggle 표시 상자 = S2. Checkbox 상자 · Radio 고리 · Switch track 의 높이는 S2
//   `controlSize('sm')` (`{size.height-sm.<S>}` — 터치 × 1.25), Checkbox 모서리는 `controlBorderRadius('sm')`
//   (기기 배율 없음), Radio 의 선택 고리 = (높이 − 4) / 2 (가운데 흰 점 4 — S2 `(4 / 16) * 1rem`), Switch track
//   폭은 `fontRelative(26)` (그 size 의 글자 × 26 / 14), thumb 은 track 높이 − 8 (안쪽 4) · 선택이면 − 6
//   (안쪽 3 — S2 perspective 식의 결과). Canvas 는 `size.indicator` 를 `catalogToggleIndicatorMetrics` 로
//   풀어 읽고, DOM 은 아래 선택자 (생성 시트) 가 같은 값을 읽는다 — 수동 `Checkbox.css` · `Radio.css` ·
//   `Switch.css` 의 size 블록은 빌더 chrome (생성 toggle 시트를 싣지 않는다) 의 것으로 남는다. 선택자는
//   RAC 버튼 (`*Button`) 을 넣어 수동 시트의 그룹 위임 (`[data-radio-size]` …) 보다 specificity 가 같거나 높다.
const toggleBox = (size: ToggleSize) =>
  `var(--catalog-token-size-height-sm-${size})`;
const CHECKBOX_RADIUS = Object.fromEntries(
  TOGGLE_SIZES.map((size) => [size, controlRadiusToken(size, "sm")]),
) as Record<ToggleSize, ReturnType<typeof controlRadiusToken>>;
const RADIO_DOT = 4;
const SWITCH_TRACK_EM = 26 / 14;
const SWITCH_THUMB_INSET = 4;
const SWITCH_THUMB_INSET_SELECTED = 3;
// (S2's unselected track edge — the sheet's `border-width: var(--border-width-thick)`; a set may state another, ADR-345 Phase 3)
const SWITCH_TRACK_BORDER = "{border.width.thick}";
const togglePerSize = (
  make: (size: ToggleSize) => Record<string, Record<string, string>>,
): Record<string, { styles: Record<string, string> }> =>
  Object.fromEntries(
    TOGGLE_SIZES.flatMap((size) =>
      Object.entries(make(size)).map(([selector, styles]) => [
        selector,
        { styles },
      ]),
    ),
  );
const CHECKBOX_INDICATOR_SELECTORS = togglePerSize(
  (size): Record<string, Record<string, string>> => ({
    [`&[data-size="${size}"] .react-aria-CheckboxButton .checkbox`]: {
      width: toggleBox(size),
      height: toggleBox(size),
      "border-radius": controlRadiusVar(size, "sm"),
    },
    [`&[data-size="${size}"] .react-aria-CheckboxButton .checkbox svg`]: {
      width: toggleBox(size),
      height: toggleBox(size),
    },
  }),
);
const RADIO_INDICATOR_SELECTORS = togglePerSize(
  (size): Record<string, Record<string, string>> => ({
    [`&[data-size="${size}"] .react-aria-RadioButton .indicator`]: {
      width: toggleBox(size),
      height: toggleBox(size),
      "border-radius": "var(--radius-full)",
    },
    [`&[data-size="${size}"][data-selected] .react-aria-RadioButton .indicator`]:
      {
        "border-width": `calc((${toggleBox(size)} - ${RADIO_DOT}px) / 2)`,
      },
  }),
);
const switchTrackWidth = (size: ToggleSize) =>
  `calc(var(--catalog-token-${TOGGLE_FONT[size]}) * 26 / 14)`;
const SWITCH_INDICATOR_SELECTORS = togglePerSize(
  (size): Record<string, Record<string, string>> => ({
    [`&[data-size="${size}"] .react-aria-SwitchButton .indicator`]: {
      width: switchTrackWidth(size),
      height: toggleBox(size),
      "border-radius": "var(--radius-full)",
    },
    // (The track's border is 2 — the thumb's start margin is its inset less the border.)
    [`&[data-size="${size}"] .react-aria-SwitchButton .indicator::before`]: {
      width: `calc(${toggleBox(size)} - ${SWITCH_THUMB_INSET * 2}px)`,
      height: `calc(${toggleBox(size)} - ${SWITCH_THUMB_INSET * 2}px)`,
      "border-radius": "var(--radius-full)",
      margin: `0 ${SWITCH_THUMB_INSET - 2}px`,
    },
    // Selected: the thumb grows to height − 6 and its end sits 3 from the track's end.
    [`&[data-size="${size}"][data-selected] .react-aria-SwitchButton .indicator::before`]:
      {
        width: `calc(${toggleBox(size)} - ${SWITCH_THUMB_INSET_SELECTED * 2}px)`,
        height: `calc(${toggleBox(size)} - ${SWITCH_THUMB_INSET_SELECTED * 2}px)`,
        translate: `calc(${switchTrackWidth(size)} - ${toggleBox(size)} - ${SWITCH_THUMB_INSET - SWITCH_THUMB_INSET_SELECTED}px) 0`,
      },
  }),
);

/**
 * ADR-297 Phase 3b — 상태 스타일 트리 (`structure.stateStyles`) 에서 rule 대부분이 같이 쓰는 가지: 키보드 focus 의 ring
 * 과 disabled 의 흐림 · 조작 차단. 생성 CSS 는 `compileConditionTree` 로 (`:where([data-focus-visible])` ·
 * `:where([data-disabled])`), Canvas 는 disabled 흐림을 같은 트리에서 읽는다 (`disabledStateRules`).
 */
const FOCUS_RING_STATE = {
  focusRing: { isFocusVisible: "{focus.ring.default}" },
} as const;
const DISABLED_STATE = {
  opacity: { isDisabled: 0.38 },
  cursor: { isDisabled: "not-allowed" },
  pointerEvents: { isDisabled: "none" },
} as const;

/**
 * S2 press (`rule/pressScale.ts`) — 상태 트리 한 벌: 누르지 않을 때도 `will-change`, 누르면 perspective 축소.
 */
/** RAC `useSliderThumb` 의 inline `transform` (설치본 대조 — `pressScaleS2.test.ts`). */
export const SLIDER_THUMB_RAC_TRANSFORM = "translate(-50%, -50%)";
const PRESS_STATE = {
  willChange: CATALOG_PRESS_WILL_CHANGE,
  transform: { isPressed: catalogPressTransform() },
} as const;
// S2 1.8.2 Checkbox.box / Radio.circle / Switch.track. 같은 트리를 variant와 부품 CSS가 읽는다.
const toggleActive = (base: string, active: string) => ({
  default: `{color.${base}}`,
  isHovered: `{color.${active}}`,
  isFocusVisible: `{color.${active}}`,
  isPressed: `{color.${active}}`,
});
const TOGGLE_NEUTRAL = toggleActive("neutral-fill", "neutral-fill-hover");
const TOGGLE_ACCENT = toggleActive(
  "selection-accent",
  "selection-accent-hover",
);
const TOGGLE_NEGATIVE = toggleActive(
  "selection-negative",
  "selection-negative-hover",
);
/**
 * A toggle's indicator part without the fill and the edge: those are the variants' paint (the part's
 * `background` · `borderColor` are derived from it — `rule/ruleCopies.ts`), the rest is the part's own.
 */
const toggleBoxPart = <T extends object>(state: T) =>
  Object.fromEntries(
    Object.entries(state).filter(
      ([key]) => key !== "background" && key !== "borderColor",
    ),
  ) as Omit<T, "background" | "borderColor">;
const TOGGLE_LABEL = {
  ...toggleActive("neutral-content", "neutral-content-hover"),
  isDisabled: "{color.disabled-content}",
} as const;
// S2 1.8.2 FieldGroup: focus border and keyboard ring are separate.
const FIELD_INPUT_CONTENT = {
  default: "{color.neutral-content}",
  isHovered: "{color.neutral-content-hover}",
  isPressed: "{color.neutral-content-hover}",
  isFocusVisible: "{color.neutral-content-hover}",
  isDisabled: "{color.disabled-content}",
} as const;
// S2 SearchField icons inherit the field's resting color, even while hovered/pressed.
const SEARCH_FIELD_CONTENT = {
  default: "{color.neutral-content}",
  isDisabled: "{color.disabled-content}",
} as const;
const FIELD_INPUT_BORDER_STATES = {
  isHovered: "{color.neutral-outline-hover}",
  isPressed: "{color.neutral-outline-hover}",
  isInvalid: {
    default: "{color.selection-negative}",
    isHovered: "{color.selection-negative-hover}",
    isPressed: "{color.selection-negative-hover}",
  },
  isFocused: {
    default: "{color.neutral-content-hover}",
    isInvalid: "{color.selection-negative-hover}",
  },
  isFocusWithin: {
    default: "{color.neutral-content-hover}",
    isInvalid: "{color.selection-negative-hover}",
  },
  isDisabled: "{color.disabled-content}",
} as const;

const FIELD_INPUT_BORDER = {
  default: "{color.neutral-outline}",
  ...FIELD_INPUT_BORDER_STATES,
} as const;
const TOGGLE_GROUP_LABEL = {
  default: "{color.neutral-subdued}",
  isDisabled: "{color.disabled-content}",
} as const;
const CONTROL_FOCUS = {
  outline: {
    isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
  },
  outlineOffset: { isFocusVisible: "var(--focus-ring-offset)" },
} as const;
const TOGGLE_SELECTED_FILL = {
  ...TOGGLE_NEUTRAL,
  isEmphasized: TOGGLE_ACCENT,
  isDisabled: "{color.disabled-content}",
} as const;
const RADIO_RING_STATE = {
  borderColor: {
    ...TOGGLE_NEUTRAL,
    isSelected: { isEmphasized: TOGGLE_ACCENT },
    isInvalid: TOGGLE_NEGATIVE,
    isDisabled: "{color.disabled-content}",
  },
  background: "{color.base}",
  ...CONTROL_FOCUS,
  ...PRESS_STATE,
} as const;
const SWITCH_TRACK_STATE = {
  borderColor: {
    ...TOGGLE_NEUTRAL,
    isDisabled: "{color.disabled-content}",
    isSelected: "{color.transparent}",
  },
  background: { default: "{color.base}", isSelected: TOGGLE_SELECTED_FILL },
  ...CONTROL_FOCUS,
} as const;
const SWITCH_THUMB_STATE = {
  background: {
    ...TOGGLE_NEUTRAL,
    isDisabled: "{color.disabled-content}",
    isSelected: "{color.base}",
  },
  transformOrigin: "center",
  ...PRESS_STATE,
} as const;
/**
 * Calendar · RangeCalendar 의 날짜 셀 (RAC `CalendarCell` — rule 이 없는 RAC 부품) 의 선택 · focus. 옛 수동
 * `Calendar.css` · `RangeCalendar.css` · `CalendarCommon.css` 값 — 트리 블록 (0-3-0) 은 공통 시트 (hover · pressed ·
 * invalid, 0-3-0) 뒤 · 범위 시트 (`[data-selection-start]` …) 앞에 실린다.
 */
/**
 * S2 `Calendar.tsx:712` — the day cell presses (2026-11-04; was the manual `CalendarCommon.css` `scale: 0.9`).
 * The cell is the pressed element, so the runtime measures it.
 */
const CALENDAR_CELL_PRESS = {
  ...PRESS_STATE,
  transition: CATALOG_PRESS_TRANSITION,
} as const;
/**
 * ADR-344 Decision 4 — 선택 칸의 면 · 글자 (Calendar 의 선택 날짜 · RangeCalendar 의 시작 · 끝). S2 `cellInnerStyles`
 * 는 hover · pressed · focus-visible 이 같은 단이다.
 */
const CALENDAR_SELECTED_FACE = {
  default: "var(--accent-fill)",
  isHovered: "var(--accent-fill-hover)",
  isPressed: "var(--accent-fill-hover)",
  isFocusVisible: "var(--accent-fill-hover)",
  // RAC's invalid value — an unavailable day · past Min · Max · `isInvalid`.
  isInvalid: {
    default: "var(--negative-fill)",
    isHovered: "var(--negative-fill-hover)",
    isPressed: "var(--negative-fill-hover)",
    isFocusVisible: "var(--negative-fill-hover)",
  },
} as const;
const CALENDAR_SELECTED_TEXT = {
  default: "var(--fg-on-accent-fill)",
  isInvalid: "var(--fg-on-negative)",
} as const;
/**
 * ADR-344 Decision 4 (사용자 결정 2026-12-12 「S2와 같게 맞춤」) — 선택 칸은 설치된 S2 `Calendar.tsx:239-247`
 * `cellInnerStyles` 와 같은 단의 버튼 계열 역할이다: 면 `accent-fill`, hover · pressed · focus-visible
 * `accent-fill-hover` (S2 는 세 상태가 같은 단), 글자 `on-accent-fill`. 선택 + invalid (RAC 의 invalid 값 — 선택
 * 못 하는 날 · Min · Max 밖 · `isInvalid`) 는 `negative-fill` · `negative-fill-hover` · `on-negative`. 두 모델이 같이
 * 쓰는 rule 이라 기존 프로젝트의 선택 칸도 바뀐다 (G0 기준선 표 밖 — 변경 전후 값은 breakdown).
 */
const CALENDAR_CELL_STATE = {
  background: {
    isSelected: CALENDAR_SELECTED_FACE,
    // S2 `cellInnerStyles` `isHovered.isUnavailable: transparent` — an unavailable day takes no hover.
    isUnavailable: { isHovered: "transparent" },
  },
  // S2 `Calendar.tsx` cell `color.isDisabled: 'disabled'` — a day outside Min · Max (ADR-309; was the
  // manual `CalendarCommon.css` `[data-disabled]` color-mix).
  color: {
    isSelected: CALENDAR_SELECTED_TEXT,
    isDisabled: "var(--fg-disabled)",
  },
  cursor: { isDisabled: "not-allowed", isUnavailable: "default" },
  // S2 `Calendar.tsx:202-213` `focusRing()` — inside the day (−2), outside a selected one (+2, single).
  outline: {
    isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
  },
  outlineOffset: {
    isFocusVisible: {
      default: "var(--focus-ring-inset-offset)",
      isSelected: "var(--focus-ring-offset)",
    },
  },
  ...CALENDAR_CELL_PRESS,
} as const;
/**
 * S2 `isDateUnavailable` (부록 D.3 2단계, 2026-11-23) — RAC 의 `[data-unavailable]` 날짜: S2 `Calendar.tsx`
 * `unavailableStyles` — 칸 가운데 2px 둥근 막대 (칸 폭의 절반 + 양끝 1), −16° 기울기, 글자색. Canvas 는 같은 막대를
 * `calendar_month_grid` 가 그린다 (calendar model `unavailable`).
 */
const CALENDAR_CELL_UNAVAILABLE = {
  content: { isUnavailable: '""' },
  position: { isUnavailable: "absolute" },
  top: { isUnavailable: "calc(50% - 1px)" },
  left: { isUnavailable: "calc(25% - 1px)" },
  right: { isUnavailable: "calc(25% - 1px)" },
  height: { isUnavailable: "2px" },
  transform: { isUnavailable: "rotate(-16deg)" },
  borderRadius: { isUnavailable: "var(--radius-full)" },
  background: { isUnavailable: "currentColor" },
  pointerEvents: { isUnavailable: "none" },
} as const;
const RANGE_CALENDAR_CELL_STATE = {
  background: {
    isSelected: {
      default: "transparent",
      isInvalid: "transparent",
      // (S2 `cellInnerStyles` range hover `blue-500` · invalid `negative-300` — 테마 역할이 없는 단이라 가장 가까운
      //  역할 (사용자 결정 2026-12-06): accent 400 · negative 200/300. invalid 는 띠와 같은 역할이라 hover 가
      //  보이지 않는다 — 더 진한 negative 역할 (800 ~) 위에서는 글자 대비가 모자란다.)
      isHovered: {
        default: "var(--chart-accent-4)",
        isInvalid: "var(--negative-subtle)",
      },
    },
    // ADR-344 — a range's start · end cells are the filled circles: the same face · text as the Calendar's selected
    //   day (was the manual `RangeCalendar.css` block). After `isSelected` — the band's hover paint stays the middle's.
    isSelectionStart: CALENDAR_SELECTED_FACE,
    isSelectionEnd: CALENDAR_SELECTED_FACE,
    isUnavailable: { isHovered: "transparent" },
  },
  color: {
    isSelected: "var(--fg)",
    isSelectionStart: CALENDAR_SELECTED_TEXT,
    isSelectionEnd: CALENDAR_SELECTED_TEXT,
    isDisabled: "var(--fg-disabled)",
  },
  cursor: { isDisabled: "not-allowed", isUnavailable: "default" },
  outline: {
    isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
  },
  outlineOffset: {
    isFocusVisible: {
      default: "var(--focus-ring-inset-offset)",
      isSelectionStart: "var(--focus-ring-offset)",
      isSelectionEnd: "var(--focus-ring-offset)",
    },
  },
  ...CALENDAR_CELL_PRESS,
} as const;
/**
 * RangeCalendar 의 기간 띠 (S2 `selectionBackgroundStyles` · `selectionBorderStyles` — td 의 `::before`, 옛 수동
 * `RangeCalendar.css`): 선택된 날짜 칸 (`td:has(> cell%)`) 마다, 하루만 고른 기간 (시작 = 끝) 은 띠 없이.
 */
const RANGE_BAND = `& .react-aria-CalendarGridBody td:has(> .react-aria-CalendarCell%):not(:has(> [data-selection-start][data-selection-end]))`;
const RANGE_BAND_STATE = {
  content: { isSelected: '""' },
  position: { isSelected: "absolute" },
  zIndex: { isSelected: "-1" },
  inset: { isSelected: "var(--spacing-2xs) 0" },
  background: {
    isSelected: {
      default: "var(--accent-subtle)",
      isInvalid: "var(--negative-subtle)",
    },
  },
  border: { isSelected: "1px solid var(--focus-ring)" },
  borderInlineWidth: { isSelected: "0" },
  borderColor: { isSelected: { isInvalid: "var(--negative)" } },
} as const;
/** 띠의 둥근 시작 (기간 시작 · 주의 첫 날 · 달의 첫 날) · 끝. */
const RANGE_BAND_START = {
  insetInlineStart: { isSelected: "var(--spacing-2xs)" },
  borderInlineStartWidth: { isSelected: "1px" },
  borderStartStartRadius: { isSelected: "var(--radius-full)" },
  borderEndStartRadius: { isSelected: "var(--radius-full)" },
} as const;
const RANGE_BAND_END = {
  insetInlineEnd: { isSelected: "var(--spacing-2xs)" },
  borderInlineEndWidth: { isSelected: "1px" },
  borderStartEndRadius: { isSelected: "var(--radius-full)" },
  borderEndEndRadius: { isSelected: "var(--radius-full)" },
} as const;
const CHECKBOX_SELECTED_FILL = {
  ...TOGGLE_NEUTRAL,
  isEmphasized: TOGGLE_ACCENT,
  isInvalid: TOGGLE_NEGATIVE,
  isDisabled: "{color.disabled-content}",
} as const;
const CHECKBOX_BOX_STATE = {
  borderColor: {
    ...TOGGLE_NEUTRAL,
    isInvalid: TOGGLE_NEGATIVE,
    isDisabled: "{color.disabled-content}",
    isSelected: "{color.transparent}",
    isIndeterminate: "{color.transparent}",
  },
  background: {
    default: "{color.base}",
    isSelected: CHECKBOX_SELECTED_FILL,
    isIndeterminate: CHECKBOX_SELECTED_FILL,
  },
  ...CONTROL_FOCUS,
  "--checkmark-color": "{color.base}",
  ...PRESS_STATE,
} as const;

/**
 * ADR-295 Phase 3c-3 — S2's font-relative spacings (Decision 3, `spectrum-theme.ts` relative spacing):
 * `text-to-visual` (an icon to its text — 6/14 em, touch 8/17 em) and `text-to-control` (a label to its
 * toggle control — 10/14 em on both sets). The control-relative padding is `ofHeight` (`edge-to-text` 3/8 ·
 * `pill` 1/2). `defineRuleLengthForms` (end of file) reads them in the installed maps.
 */
/** A list option's icon ↔ label gap: S2 `text-to-visual` — 6/14 em of the item's font (touch 8/17). */
const ICON_TEXT_TO_VISUAL =
  "calc(var(--lb-item-font) * (6 / 14 + (8 / 17 - 6 / 14) * var(--catalog-token-size-device-touch, 0)))";
/** A selectable menu item's selection column (the `::before` box the glyph fills). */
const SELECTION_COLUMN = {
  content: '""',
  flex: "none",
  width: "1em",
  "text-align": "center",
  color: "var(--accent-content, var(--accent))",
} as const;
const TEXT_TO_VISUAL = em(6, 14, [8, 17]);
const TEXT_TO_CONTROL = em(10, 14);

const BUTTON_ROOT_BOX = {
  display: "inline-flex",
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "center",
  width: "fit-content",
  height: "fit-content",
} as const;

/**
 * Button's root box: an inline Button centres on its line (baseline + half the parent's x-height) —
 * the generated sheet and the engine's line box read this one value (2026-11-02: it lived only in
 * the manual Button.css, so the Canvas set Buttons on the baseline and a Badge beside one sat
 * 0.75px off). ToggleButton keeps the baseline (its sheet never declared `middle`).
 */
const BUTTON_INLINE_ROOT_BOX = {
  ...BUTTON_ROOT_BOX,
  verticalAlign: "middle",
} as const;

/**
 * ADR-297 Phase 3h — Button 칠 = 설치 S2 `Button.tsx` (사용자 결정 2: 확정 8 건 S2 대로 · 저장소에 없는 S2 토큰은
 * 역할별 토큰으로 정렬). 트리 순서 = S2 키 순서 (fill → outline → disabled → static).
 * - #5 pressed = hover 의 단 (`baseColor` 의 `:pressed` = `:hovered` 와 같은 다음 단 · accent `accent-1000`).
 *   S2 fill 은 테두리 폭 0 — 테두리 색은 바탕과 같은 값이라 pressed 에 테두리 링이 생기지 않는다.
 * - `isExpanded` (여는 overlay 가 열린 동안) = hover 의 단 — S2 `isHovered || overlayTriggerState.isOpen`.
 * - #2 outline: 휴지 투명 · hover · pressed `gray-100` (`neutral-surface`). 테두리 primary `baseColor('gray-800')`
 *   (`neutral-fill` → `neutral-fill-hover`) · secondary `baseColor('gray-300')` (`neutral-outline` → `neutral-outline-hover`); S2 에 outline
 *   테두리가 없는 variant 는 그대로.
 * - #7 disabled: S2 `disabled` 색 — 바탕 `{color.disabled}` · 글자는 `{color.disabled-content}` ·
 *   outline 테두리 `border-disabled`. opacity 없음 (`BUTTON_DISABLED_STATE`).
 * - #9 static (variant 바깥): `transparent-overlay-N` = static 색 (white · black) 의 α — S2 `spectrum-theme`
 *   (`lch(from --s2-container-bg …) / α`). primary 800 → hover 900 · secondary 100 → 200 · outline hover 100 ·
 *   disabled 바탕 100 · 글자 400 · outline 테두리 primary 800 → 900 · secondary 300 → 400. primary 글자 `auto` =
 *   바탕 반대색. accent · negative fill 기본색은 유지하고 outline·disabled 공통 static 가지를 적용한다. premium · genai 는 `gradientButtonPaint`.
 */
// (α 표는 rendering `S2_STATIC_OVERLAY_ALPHA` 하나 — 여기는 그 상수 토큰 `{color.static-<tone>-<N>}` 을 참조한다.)
type StaticTone = "white" | "black";
const overlay = staticOverlayToken;
const opaque = (tone: StaticTone) =>
  tone === "white" ? "{color.white}" : "{color.black}";
const opposite = (tone: StaticTone) =>
  opaque(tone === "white" ? "black" : "white");
const TRANSPARENT = "{color.transparent}";
const OUTLINE_HOVER_FILL = "{color.neutral-surface}";

interface ButtonPaintSpec {
  /** fill 바탕 — 휴지 · hover (pressed 도 같은 단). */
  readonly fill: readonly [string, string];
  readonly text: string;
  readonly textHover?: string;
  readonly outlineText: string;
  /** outline 테두리 — 휴지 · hover/pressed. */
  readonly outlineBorder: readonly [string, string];
  /**
   * fill 테두리 색 (없으면 바탕과 같은 값). S2 fill 폭은 0이고, 저작 borderWidth가 있으면 이 색을 쓴다.
   * secondary 는 S2 gray-300 테두리 역할을 사용한다.
   */
  readonly fillBorder?: readonly [string, string];
  /** S2 static 가지 — primary · secondary 의 overlay 단, colored = accent · negative (premium · genai 는 `gradientButtonPaint`). */
  readonly static: "primary" | "secondary" | "colored";
}

function buttonStaticPaint(spec: ButtonPaintSpec, tone: StaticTone) {
  const ov = (step: StaticOverlayStep) => overlay(tone, step);
  const [rest, hover] =
    spec.static === "primary"
      ? [ov(800), ov(900)]
      : spec.static === "colored"
        ? spec.fill
        : [ov(100), ov(200)];
  const [borderRest, borderHover] =
    spec.static === "primary"
      ? [ov(800), ov(900)]
      : spec.static === "colored"
        ? ["currentColor", "currentColor"]
        : [ov(300), ov(400)];
  return {
    backgroundColor: {
      default: rest,
      isHovered: hover,
      isExpanded: hover,
      isPressed: hover,
      isFocusVisible: hover,
      isDisabled: ov(100),
      fillStyle: {
        outline: {
          default: TRANSPARENT,
          isHovered: ov(100),
          isExpanded: ov(100),
          isPressed: ov(100),
          isFocusVisible: ov(100),
          isDisabled: TRANSPARENT,
        },
      },
    },
    color: {
      default:
        spec.static === "primary"
          ? opposite(tone)
          : spec.static === "colored"
            ? spec.text
            : opaque(tone),
      fillStyle: { outline: opaque(tone) },
      isDisabled: overlay(tone, 400),
    },
    borderColor: {
      default: TRANSPARENT,
      fillStyle: {
        outline: {
          default: borderRest,
          isHovered: borderHover,
          isExpanded: borderHover,
          isPressed: borderHover,
          isFocusVisible: borderHover,
          isDisabled: ov(300),
        },
      },
    },
  };
}

function buttonPaint(spec: ButtonPaintSpec) {
  const [rest, hover] = spec.fill;
  const [outlineRest, outlineHover] = spec.outlineBorder;
  const [borderRest, borderHover] = spec.fillBorder ?? spec.fill;
  const statics = {
    white: buttonStaticPaint(spec, "white"),
    black: buttonStaticPaint(spec, "black"),
  };
  const branch = (key: "backgroundColor" | "color" | "borderColor") => ({
    staticColor: {
      black: statics.black[key],
      white: statics.white[key],
    },
  });
  return {
    paint: {
      backgroundColor: {
        default: rest,
        isHovered: hover,
        isExpanded: hover,
        isPressed: hover,
        isFocusVisible: hover,
        isDisabled: "{color.disabled}",
        fillStyle: {
          outline: {
            default: TRANSPARENT,
            isHovered: OUTLINE_HOVER_FILL,
            isExpanded: OUTLINE_HOVER_FILL,
            isPressed: OUTLINE_HOVER_FILL,
            isFocusVisible: OUTLINE_HOVER_FILL,
            isDisabled: TRANSPARENT,
          },
        },
        ...branch("backgroundColor"),
      },
      color: {
        default: spec.text,
        isHovered: spec.textHover ?? spec.text,
        isExpanded: spec.textHover ?? spec.text,
        isPressed: spec.textHover ?? spec.text,
        isFocusVisible: spec.textHover ?? spec.text,
        isDisabled: "{color.disabled-content}",
        fillStyle: {
          outline: {
            default: spec.outlineText,
            isHovered: "{color.neutral-content-hover}",
            isExpanded: "{color.neutral-content-hover}",
            isPressed: "{color.neutral-content-hover}",
            isFocusVisible: "{color.neutral-content-hover}",
            isDisabled: "{color.disabled-content}",
          },
        },
        ...branch("color"),
      },
      borderColor: {
        default: borderRest,
        isHovered: borderHover,
        isExpanded: borderHover,
        isPressed: borderHover,
        isFocusVisible: borderHover,
        isDisabled: "{color.disabled}",
        fillStyle: {
          outline: {
            default: outlineRest,
            isHovered: outlineHover,
            isExpanded: outlineHover,
            isPressed: outlineHover,
            isFocusVisible: outlineHover,
            isDisabled: "{color.border-disabled}",
          },
        },
        ...branch("borderColor"),
      },
    },
  };
}

/**
 * ADR-297 후속 ⑥ — premium · genai 의 그라데이션 = 설치 S2 `Button.tsx` `gradient` (`linearGradient('to bottom right', …)`,
 * 정지점 색은 `dist/private/Button.css` 의 `--g0..2` light 값 — `colorScheme: 'light'` 로 테마와 무관하게 고정). 휴지 = 900 단,
 * hover · pressed · focus = 1000 단.
 */
const S2_GRADIENT = {
  premium: {
    rest: ["#b539c8", "#7155fa", "#3b63fb"], // fuchsia · indigo · blue 900
    hover: ["#9c28af", "#6338ee", "#274dea"], // 1000
    stops: [0, 66, 100],
  },
  genai: {
    rest: ["#d73220", "#d92361", "#7155fa"], // red · magenta · indigo 900
    hover: ["#b72818", "#ba1650", "#6338ee"], // 1000
    stops: [0, 33, 100],
  },
} as const;

/**
 * S2 premium · genai Button (`Button.tsx`): 바탕 `gray-100` (fill · outline 같음, fill disabled 만 `disabled`) 위에
 * 그라데이션 (disabled 면 없음), 테두리 폭 0 (= 투명 — 그라데이션이 border box 를 덮는다), 글자 흰색 (disabled 는 disabled
 * 글자). static: 바탕 `transparent-overlay-100` (그라데이션은 그대로 위), disabled 글자 `transparent-overlay-400`.
 */
function gradientButtonPaint(
  spec: (typeof S2_GRADIENT)[keyof typeof S2_GRADIENT],
) {
  const gradient = (colors: readonly string[]): PaintImage => [
    {
      to: "bottom right",
      stops: colors.map((color, i) => [color, spec.stops[i]!] as const),
    },
  ];
  const hover = gradient(spec.hover);
  const staticTone = (tone: StaticTone) => ({
    background: overlay(tone, 100),
    color: { default: "{color.white}", isDisabled: overlay(tone, 400) },
  });
  return {
    paint: {
      backgroundColor: {
        default: OUTLINE_HOVER_FILL,
        isDisabled: "{color.disabled}",
        fillStyle: { outline: OUTLINE_HOVER_FILL },
        staticColor: {
          black: staticTone("black").background,
          white: staticTone("white").background,
        },
      },
      backgroundImage: {
        default: gradient(spec.rest),
        isHovered: hover,
        isExpanded: hover,
        isPressed: hover,
        isFocusVisible: hover,
        isDisabled: null,
      },
      color: {
        default: "{color.white}",
        isDisabled: "{color.disabled-content}",
        staticColor: {
          black: staticTone("black").color,
          white: staticTone("white").color,
        },
      },
      borderColor: TRANSPARENT,
    },
  };
}

/** S2 Button — disabled 는 색 (`buttonPaint`) 이지 opacity 가 아니다 (ADR-297 3h #7). */
const BUTTON_DISABLED_STATE = {
  cursor: { isDisabled: "not-allowed" },
  pointerEvents: { isDisabled: "none" },
} as const;

const BUTTON_VARIANTS_BASE = {
  // (outline 글자 = S2 `baseColor('neutral')` — fill 밖 variant 색은 S2 outline 에 없다, #2)
  accent: buttonPaint({
    fill: ["{color.accent-fill}", "{color.accent-fill-hover}"],
    text: "{color.on-accent-fill}",
    outlineText: "{color.neutral-content}",
    outlineBorder: ["currentColor", "currentColor"],
    static: "colored",
  }),
  // 진한 바탕의 한 단 — `neutral-hover` 는 밝은 바탕 (neutral-subtle) 의 다음 단이라 흰 글자가
  // 사라진다 (ADR-293 결정 4, S2 `baseColor('neutral')`)
  primary: buttonPaint({
    fill: ["{color.neutral-fill}", "{color.neutral-fill-hover}"],
    text: "{color.on-neutral}",
    outlineText: "{color.neutral-content}",
    outlineBorder: ["{color.neutral-fill}", "{color.neutral-fill-hover}"],
    static: "primary",
  }),
  secondary: buttonPaint({
    fill: ["{color.neutral-surface}", "{color.neutral-surface-hover}"],
    fillBorder: ["{color.neutral-outline}", "{color.neutral-outline-hover}"],
    text: "{color.neutral-content}",
    textHover: "{color.neutral-content-hover}",
    outlineText: "{color.neutral-content}",
    outlineBorder: ["{color.neutral-outline}", "{color.neutral-outline-hover}"],
    static: "secondary",
  }),
  negative: buttonPaint({
    fill: ["{color.negative-fill}", "{color.negative-fill-hover}"],
    text: "{color.on-negative}",
    outlineText: "{color.neutral-content}",
    outlineBorder: ["currentColor", "currentColor"],
    static: "colored",
  }),
  premium: gradientButtonPaint(S2_GRADIENT.premium),
  genai: gradientButtonPaint(S2_GRADIENT.genai),
};

/**
 * ADR-335 Phase 2 (the completeness table — user answer 7(c), 「기준 쪽 수리 포함」): S2 `Button.tsx`
 * paints a button in forced colors itself (`forcedColorAdjust: 'none'` + system colors) — a fill
 * button is a ButtonText pill (Highlight hovered, GrayText disabled) with ButtonFace text, an outline
 * one ButtonFace with ButtonText text, the edge ButtonBorder. Left to the browser, a fill button with
 * no border lost its edge (the calendar's · Calendar's previous · next). A picker's trigger, a
 * SearchField's part and a field's button keep the browser's colors (`forced-color-adjust: auto` —
 * `BUTTON_FORCED_COLOR_ADJUST`; S2's Picker · field buttons paint differently): in forced colors they
 * keep their own (non-system) values — the browser replaces those, as before. A system color there
 * would stay (Chrome keeps an author's system color — a Select's trigger became a ButtonText pill).
 */
const BUTTON_FORCED_PAINT = {
  backgroundColor: {
    default: "ButtonText",
    isHovered: "Highlight",
    isDisabled: "GrayText",
    fillStyle: { outline: "ButtonFace" },
  },
  color: {
    default: "ButtonFace",
    isDisabled: "HighlightText",
    fillStyle: { outline: { default: "ButtonText", isDisabled: "GrayText" } },
  },
  borderColor: {
    default: "ButtonBorder",
    isHovered: "Highlight",
    isDisabled: "GrayText",
  },
} as const;
/**
 * S2's forced-color branch, then the parts the browser paints (`BUTTON_FORCED_COLOR_ADJUST` auto) with
 * their own values: a picker's · a SearchField part's, a field button's the variant's rest value.
 */
function browserPainted(
  forced: Readonly<Record<string, unknown>>,
  own: unknown,
  picker?: unknown,
  searchPart?: unknown,
): PaintTree {
  const rest =
    own && typeof own === "object" && "default" in own
      ? (own as { default: unknown }).default
      : own;
  return {
    ...forced,
    isPicker: picker ?? rest,
    isSearchFieldPart: searchPart ?? rest,
    fieldButton: Object.fromEntries(
      Object.keys(FIELD_BUTTON_CORNER_VARIANTS).map((size) => [size, rest]),
    ),
  } as PaintTree;
}
const BUTTON_FORCED_COLOR_ADJUST = {
  forcedColors: {
    // (Only a Button with a variant — S2's paint above. A part with no variant (a Calendar's
    //  previous · next, a chevron, a drag handle) keeps the browser's colors: its own color would
    //  stay dark on a dark forced palette.)
    variant: Object.fromEntries(
      Object.keys(BUTTON_VARIANTS_BASE).map((name) => [name, "none"]),
    ),
    isPicker: "auto",
    isSearchFieldPart: "auto",
    fieldButton: Object.fromEntries(
      Object.keys(FIELD_BUTTON_CORNER_VARIANTS).map((size) => [size, "auto"]),
    ),
  },
};

const BUTTON_VARIANTS = Object.fromEntries(
  Object.entries(BUTTON_VARIANTS_BASE).map(([name, variant]) => [
    name,
    {
      ...variant,
      paint: {
        ...variant.paint,
        backgroundColor: {
          ...variant.paint.backgroundColor,
          isPicker: PICKER_BACKGROUND,
          isSearchFieldPart: "{color.transparent}",
          forcedColors: browserPainted(
            BUTTON_FORCED_PAINT.backgroundColor,
            variant.paint.backgroundColor,
            PICKER_BACKGROUND,
            "{color.transparent}",
          ),
        },
        color: {
          ...variant.paint.color,
          isPicker: PICKER_CONTENT,
          isSearchFieldPart: SEARCH_FIELD_CONTENT,
          forcedColors: browserPainted(
            BUTTON_FORCED_PAINT.color,
            variant.paint.color,
            PICKER_CONTENT,
            SEARCH_FIELD_CONTENT,
          ),
        },
        borderColor: {
          ...(typeof variant.paint.borderColor === "object"
            ? variant.paint.borderColor
            : { default: variant.paint.borderColor }),
          forcedColors: browserPainted(
            BUTTON_FORCED_PAINT.borderColor,
            variant.paint.borderColor,
          ),
        },
        // (S2's premium · genai gradient is not drawn in forced colors.)
        ...("backgroundImage" in variant.paint
          ? {
              backgroundImage: {
                ...variant.paint.backgroundImage,
                forcedColors: null,
              },
            }
          : {}),
      },
    },
  ]),
);

/** S2 Button.tsx: fill 0 · outline 2; gradient/field buttons have no border. */
function buttonBoxValue<T extends string | number>(fill: T, outline: T) {
  return {
    default: fill,
    fillStyle: { outline },
    variant: { premium: fill, genai: fill },
  };
}
const BUTTON_BORDER_WIDTH = buttonBoxValue("0px", "2px");
const BUTTON_SIZES = {
  XS: {
    fontSize: "{typography.text-2xs}",
    lineHeight: "{typography.text-2xs--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.full}",
    borderWidth: "{border.width.none}",
    height: 0,
    minHeight: "{size.height.XS}",
    iconSize: "{typography.text-2xs--line-height}",
    paddingX: ofHeight(1, 2),
    paddingY: 3,
    gap: TEXT_TO_VISUAL,
    iconGap: TEXT_TO_VISUAL,
  },
  S: {
    fontSize: "{typography.text-xs}",
    lineHeight: "{typography.text-xs--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.full}",
    borderWidth: "{border.width.none}",
    height: 0,
    minHeight: "{size.height.S}",
    iconSize: "{typography.text-xs--line-height}",
    paddingX: ofHeight(1, 2),
    paddingY: 4,
    gap: TEXT_TO_VISUAL,
    iconGap: TEXT_TO_VISUAL,
  },
  M: {
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.full}",
    borderWidth: "{border.width.none}",
    height: 0,
    minHeight: "{size.height.M}",
    iconSize: "{typography.text-sm--line-height}",
    paddingX: ofHeight(1, 2),
    paddingY: 7,
    gap: TEXT_TO_VISUAL,
    iconGap: TEXT_TO_VISUAL,
  },
  L: {
    fontSize: "{typography.text-base}",
    lineHeight: "{typography.text-base--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.full}",
    borderWidth: "{border.width.none}",
    height: 0,
    minHeight: "{size.height.L}",
    iconSize: "{typography.text-base--line-height}",
    paddingX: ofHeight(1, 2),
    paddingY: 10,
    gap: TEXT_TO_VISUAL,
    iconGap: TEXT_TO_VISUAL,
  },
  XL: {
    fontSize: "{typography.text-lg}",
    lineHeight: "{typography.text-lg--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.full}",
    borderWidth: "{border.width.none}",
    height: 0,
    minHeight: "{size.height.XL}",
    iconSize: "{typography.text-lg--line-height}",
    paddingX: ofHeight(1, 2),
    paddingY: 13,
    gap: TEXT_TO_VISUAL,
    iconGap: TEXT_TO_VISUAL,
  },
} as const;

const ACTION_CONTROL_SIZES = {
  XS: {
    paddingX: ofHeight(3, 8),
    fontSize: "{typography.text-2xs}",
    lineHeight: "{typography.text-2xs--line-height}",
    fontWeight: 500,
    borderRadius: "{radius.sm}",
    borderWidth: "{border.width.thin}",
    height: 0,
    minHeight: "{size.height.XS}",
    paddingY: 2,
    gap: TEXT_TO_VISUAL,
    iconSize: "{typography.text-2xs--line-height}",
  },
  S: {
    paddingX: ofHeight(3, 8),
    fontSize: "{typography.text-xs}",
    lineHeight: "{typography.text-xs--line-height}",
    fontWeight: 500,
    borderRadius: controlRadiusToken("S"),
    borderWidth: "{border.width.thin}",
    height: 0,
    minHeight: "{size.height.S}",
    paddingY: 3,
    gap: TEXT_TO_VISUAL,
    iconSize: "{typography.text-xs--line-height}",
  },
  M: {
    paddingX: ofHeight(3, 8),
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    fontWeight: 500,
    borderRadius: controlRadiusToken("M"),
    borderWidth: "{border.width.thin}",
    height: 0,
    minHeight: "{size.height.M}",
    paddingY: 6,
    gap: TEXT_TO_VISUAL,
    iconSize: "{typography.text-sm--line-height}",
  },
  L: {
    paddingX: ofHeight(3, 8),
    fontSize: "{typography.text-base}",
    lineHeight: "{typography.text-base--line-height}",
    fontWeight: 500,
    borderRadius: controlRadiusToken("L"),
    borderWidth: "{border.width.thin}",
    height: 0,
    minHeight: "{size.height.L}",
    paddingY: 9,
    gap: TEXT_TO_VISUAL,
    iconSize: "{typography.text-base--line-height}",
  },
  XL: {
    paddingX: ofHeight(3, 8),
    fontSize: "{typography.text-lg}",
    lineHeight: "{typography.text-lg--line-height}",
    fontWeight: 500,
    borderRadius: controlRadiusToken("XL"),
    borderWidth: "{border.width.thin}",
    height: 0,
    minHeight: "{size.height.XL}",
    paddingY: 12,
    gap: TEXT_TO_VISUAL,
    iconSize: "{typography.text-lg--line-height}",
  },
} as const;

// S2 1.8.2 ActionButton.btnStyles: ActionButton과 ToggleButton은 같은 칠 계약이다.
const actionActive = (rest: string, active: string) => ({
  default: rest,
  isHovered: active,
  isExpanded: active,
  isPressed: active,
  isFocusVisible: active,
});
const actionRest = (color: string) => ({
  default: color,
  isQuiet: "{color.transparent}",
});
const actionStaticBackground = (tone: StaticTone) => {
  const rest = overlay(tone, 100);
  return {
    ...actionActive(rest, overlay(tone, 200)),
    isQuiet: actionActive("{color.transparent}", overlay(tone, 200)),
    isSelected: actionActive(overlay(tone, 800), overlay(tone, 900)),
    isDisabled: actionRest(rest),
  };
};
const ACTION_BUTTON_PAINT = {
  backgroundColor: {
    ...actionActive("{color.neutral-surface}", "{color.neutral-surface-hover}"),
    isQuiet: actionActive(
      "{color.transparent}",
      "{color.neutral-surface-hover}",
    ),
    isSelected: {
      ...actionActive("{color.neutral-fill}", "{color.neutral-fill-hover}"),
      isEmphasized: actionActive(
        "{color.accent-fill}",
        "{color.accent-fill-hover}",
      ),
    },
    isDisabled: actionRest("{color.disabled}"),
    staticColor: {
      black: actionStaticBackground("black"),
      white: actionStaticBackground("white"),
    },
  },
  color: {
    ...actionActive("{color.neutral-content}", "{color.neutral-content-hover}"),
    isSelected: {
      default: "{color.on-neutral}",
      isEmphasized: "{color.on-accent-fill}",
    },
    isDisabled: "{color.disabled-content}",
    staticColor: {
      black: {
        default: "{color.black}",
        isSelected: "{color.white}",
        isDisabled: overlay("black", 400),
      },
      white: {
        default: "{color.white}",
        isSelected: "{color.black}",
        isDisabled: overlay("white", 400),
      },
    },
  },
  borderColor: { default: "{color.transparent}" },
};
/**
 * ADR-335 Phase 2 (the completeness table — user answer 7(c)): S2 `ActionButton.tsx` (ToggleButton's
 * style too) paints itself in forced colors — ButtonFace, a selected one Highlight with HighlightText
 * (`forcedColorAdjust: 'none'`). Left to the browser, the selected view of a ToggleButtonGroup (the
 * calendar's view group) looked like the others.
 */
const ACTION_BUTTON_FORCED_PAINT = {
  backgroundColor: {
    ...ACTION_BUTTON_PAINT.backgroundColor,
    forcedColors: {
      default: "ButtonFace",
      isSelected: { default: "Highlight", isDisabled: "ButtonFace" },
    },
  },
  color: {
    ...ACTION_BUTTON_PAINT.color,
    forcedColors: {
      default: "ButtonText",
      isSelected: "HighlightText",
      isDisabled: "GrayText",
    },
  },
  borderColor: ACTION_BUTTON_PAINT.borderColor,
};
// S2 1.8.2 ActionButton과 ToggleButton의 그룹 레이아웃 정본.
const ACTION_FOCUS_RING_STATE = {
  outline: {
    isFocusVisible: {
      default: "var(--focus-ring-width) solid var(--focus-ring)",
      staticColor: {
        black: "var(--focus-ring-width) solid var(--color-black)",
        white: "var(--focus-ring-width) solid var(--color-white)",
      },
    },
  },
  outlineOffset: { isFocusVisible: "var(--focus-ring-offset)" },
};
const ACTION_GROUP_BUTTON_COMPOSITION = {
  delegation: [],
  // S2 ActionButton / ToggleButton TextContext의 truncate 기본값.
  staticSelectors: {
    ".react-aria-Text": {
      "min-width": "0px",
      "white-space": "nowrap",
      "text-overflow": "ellipsis",
      overflow: "hidden",
    },
  },
  rootSelectors: {
    "&[data-in-group]": { styles: { "flex-shrink": "0" } },
    "&[data-justified]": {
      styles: { "flex-grow": "1", "flex-basis": "0" },
    },
    // (S2 `btnStyles`: the group's width at the control height — an icon-only button is not
    //  square here, 2026-12-04.)
    '&[data-in-group][data-orientation="vertical"]': {
      styles: { width: "100%", "aspect-ratio": "auto" },
    },
    '&[data-density="compact"]': { styles: { "border-radius": "0" } },
    '&[data-density="compact"]:first-child': {
      styles: { "border-start-start-radius": "var(--action-corner)" },
    },
    '&[data-density="compact"]:last-child': {
      styles: { "border-end-end-radius": "var(--action-corner)" },
    },
    '&[data-density="compact"][data-orientation="horizontal"]:first-child': {
      styles: { "border-end-start-radius": "var(--action-corner)" },
    },
    '&[data-density="compact"][data-orientation="vertical"]:last-child': {
      styles: { "border-end-start-radius": "var(--action-corner)" },
    },
    '&[data-density="compact"][data-orientation="horizontal"]:last-child': {
      styles: { "border-start-end-radius": "var(--action-corner)" },
    },
    '&[data-density="compact"][data-orientation="vertical"]:first-child': {
      styles: { "border-start-end-radius": "var(--action-corner)" },
    },
    ...Object.fromEntries(
      Object.entries({
        ...FIELD_BUTTON_CORNERS,
        XS: controlRadiusVar("XS"),
      }).map(([size, corner]) => [
        `&[data-size="${size}"]`,
        { styles: { "--action-corner": corner } },
      ]),
    ),
  },
};

const ACTION_GROUP_SIZES = Object.fromEntries(
  Object.entries(ACTION_CONTROL_SIZES).map(([size, rule]) => [
    size,
    {
      fontSize: rule.fontSize,
      borderRadius: 0,
      height: 0,
      gap: size === "XS" || size === "S" ? 4 : 8,
    },
  ]),
);

// S2는 border:none. 종전 1px border 공간은 padding에 포함해 높이를 보존한다.
const ACTION_BUTTON_SIZES = Object.fromEntries(
  Object.entries(ACTION_CONTROL_SIZES).map(([size, rule]) => [
    size,
    {
      ...rule,
      minWidth: rule.minHeight,
      borderRadius:
        size === "XS" ? controlRadiusToken("XS") : rule.borderRadius,
      borderWidth: 0,
      paddingY: rule.paddingY + 1,
    },
  ]),
);

// ── 여러 rule 이 같이 쓰는 블록 (값이 통째로 같은 것 — 한 곳에서 고친다) ──
/** 자기 상자가 없는 감싸개 · 구획 (trigger · section · Skeleton …) 의 크기 — 글자 기준만. */
const CAROUSEL_LAYOUT = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  gap: "var(--spacing-sm)",
};
const CAROUSEL_TRACK_LAYOUT = {
  display: "flex",
  flexDirection: "row",
  width: "100%",
  overflow: "auto",
};
const CAROUSEL_SLIDE_LAYOUT = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  width: "100%",
  minHeight: "128px",
  flexShrink: "0",
};

const IMAGE_CROPPER_LAYOUT = {
  width: "100%",
  maxWidth: "360px",
  display: "flex",
  flexDirection: "column",
  alignItems: "flex-start",
  gap: "var(--spacing-sm)",
};

const NO_BOX_SIZES = {
  M: {
    height: 0,
    fontSize: "{typography.text-base}",
    borderRadius: "{radius.none}",
  },
} satisfies ComponentRule["sizes"];

/** Heading · Paragraph · Text 의 글자 단계. */
const TEXT_SIZES = {
  XS: {
    fontSize: "{typography.text-xs}",
    lineHeight: "{typography.text-xs--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  S: {
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  M: {
    fontSize: "{typography.text-base}",
    lineHeight: "{typography.text-base--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  L: {
    fontSize: "{typography.text-lg}",
    lineHeight: "{typography.text-lg--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  XL: {
    fontSize: "{typography.text-xl}",
    lineHeight: "{typography.text-xl--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  XXL: {
    fontSize: "{typography.text-2xl}",
    lineHeight: "{typography.text-2xl--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  XXXL: {
    fontSize: "{typography.text-3xl}",
    lineHeight: "{typography.text-3xl--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
} satisfies ComponentRule["sizes"];

/** Content · Footer · CardPreview — 상자 없는 slot 구획의 글자 단계. */
const SLOT_SECTION_SIZES = {
  XS: {
    fontSize: "{typography.text-xs}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  S: {
    fontSize: "{typography.text-sm}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  M: {
    fontSize: "{typography.text-base}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  L: {
    fontSize: "{typography.text-lg}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  XL: {
    fontSize: "{typography.text-lg}",
    borderRadius: "{radius.none}",
    height: 0,
  },
} satisfies ComponentRule["sizes"];

/** 값 글자 (MeterValue · ProgressBarValue · SliderOutput). */
const VALUE_LABEL_SIZES = {
  S: {
    fontSize: "{typography.text-xs}",
    lineHeight: "{typography.text-xs--line-height}",
    borderRadius: "{radius.none}",
    height: 16,
  },
  M: {
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    borderRadius: "{radius.none}",
    height: 18,
  },
  L: {
    fontSize: "{typography.text-base}",
    lineHeight: "{typography.text-base--line-height}",
    borderRadius: "{radius.none}",
    height: 20,
  },
  XL: {
    fontSize: "{typography.text-lg}",
    lineHeight: "{typography.text-lg--line-height}",
    borderRadius: "{radius.none}",
    height: 22,
  },
} satisfies ComponentRule["sizes"];

/**
 * ADR-345 — a field box's end padding and the gap between its Input and the control after it (a stepper · a
 * button · a clear button), per size. The box Group lays them out (`fieldPrefix.ts` `catalogFieldBoxStyle`, read
 * by both consumers). They are the field's own sizes keys so a design system set writes them like any other
 * length (`boxEnd` = the Group's end padding, `boxGap` = the row gap — a number or a spacing token).
 */
type FieldBoxSizes = Readonly<
  Record<"XS" | "S" | "M" | "L" | "XL", number | string>
>;
function withFieldBox<T extends Record<string, object>>(
  sizes: T,
  end: FieldBoxSizes,
  gap: FieldBoxSizes,
): T {
  const out: Record<string, object> = {};
  for (const [size, block] of Object.entries(sizes)) {
    // (the descriptors, not a spread: a size block's relative lengths are getters)
    const copy = Object.defineProperties(
      {},
      Object.getOwnPropertyDescriptors(block),
    ) as Record<string, unknown>;
    copy.boxEnd = end[size as keyof FieldBoxSizes];
    copy.boxGap = gap[size as keyof FieldBoxSizes];
    out[size] = copy;
  }
  return out as T;
}
const BOX_GAP_DATE: FieldBoxSizes = {
  XS: "{spacing.2xs}",
  S: "{spacing.xs}",
  M: "{spacing.xs}",
  L: "{spacing.xs}",
  XL: "{spacing.sm}",
};
const STEPPER_END: FieldBoxSizes = { XS: 2, S: 2, M: 4, L: 6, XL: 6 };
const FIELD_BOX_NUMBER = [
  STEPPER_END,
  { XS: 8, S: 8, M: 4, L: 8, XL: 8 },
] as const;
const FIELD_BOX_COMBO = [
  { XS: 1.75, S: 2.5, M: 4, L: 5.5, XL: 7 },
  { XS: 4, S: 4, M: 4, L: 4, XL: 4 },
] as const;
const FIELD_BOX_DATE_PICKER = [STEPPER_END, BOX_GAP_DATE] as const;
const FIELD_BOX_DATE_RANGE = [
  { XS: 4, S: 4, M: 4, L: 4, XL: 4 },
  BOX_GAP_DATE,
] as const;
const FIELD_BOX_SEARCH = [
  { XS: 0, S: 0, M: 0, L: 0, XL: 0 },
  { XS: 8, S: 8, M: 8, L: 8, XL: 8 },
] as const;

/** ComboBox · Select 의 루트 크기. */
const PICKER_SIZES = {
  XS: {
    paddingX: 4,
    fontSize: "{typography.text-2xs}",
    borderRadius: "{radius.xs}",
    height: 0,
    gap: centerPadding("XS"),
  },
  S: {
    paddingX: 8,
    fontSize: "{typography.text-xs}",
    borderRadius: controlRadiusToken("S"),
    height: 0,
    gap: centerPadding("S"),
  },
  M: {
    paddingX: 12,
    fontSize: "{typography.text-sm}",
    borderRadius: controlRadiusToken("M"),
    height: 0,
    gap: centerPadding("M"),
  },
  L: {
    paddingX: 16,
    fontSize: "{typography.text-base}",
    borderRadius: controlRadiusToken("L"),
    height: 0,
    gap: centerPadding("L"),
  },
  XL: {
    paddingX: 24,
    fontSize: "{typography.text-lg}",
    borderRadius: controlRadiusToken("XL"),
    height: 0,
    gap: centerPadding("XL"),
  },
} satisfies ComponentRule["sizes"];

/** 도움말 글자 (Description · FieldError). */
const HELP_TEXT_SIZES = {
  // S2 HelpText uses controlFont: the same text size as its input.
  XS: {
    fontSize: "{typography.text-2xs}",
    lineHeight: "{typography.text-2xs--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  S: {
    fontSize: "{typography.text-xs}",
    lineHeight: "{typography.text-xs--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  M: {
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  L: {
    fontSize: "{typography.text-base}",
    lineHeight: "{typography.text-base--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
  XL: {
    fontSize: "{typography.text-lg}",
    lineHeight: "{typography.text-lg--line-height}",
    borderRadius: "{radius.none}",
    height: 0,
  },
} satisfies ComponentRule["sizes"];

/** DatePicker · DateRangePicker 의 루트 크기. */
const DATE_PICKER_SIZES = {
  XS: {
    fontSize: "{typography.text-2xs}",
    borderRadius: "{radius.xs}",
    gap: centerPadding("XS"),
  },
  S: {
    fontSize: "{typography.text-xs}",
    borderRadius: controlRadiusToken("S"),
    gap: centerPadding("S"),
  },
  M: {
    fontSize: "{typography.text-sm}",
    borderRadius: controlRadiusToken("M"),
    gap: centerPadding("M"),
  },
  L: {
    fontSize: "{typography.text-base}",
    borderRadius: controlRadiusToken("L"),
    gap: centerPadding("L"),
  },
  XL: {
    fontSize: "{typography.text-lg}",
    borderRadius: controlRadiusToken("XL"),
    gap: centerPadding("XL"),
  },
} satisfies ComponentRule["sizes"];

/** 막대 track (MeterTrack · ProgressBarTrack). */
const PROGRESS_TRACK_SIZES = {
  S: {
    fontSize: "{typography.text-xs}",
    borderRadius: "{radius.sm}",
    height: scaled(4),
  },
  M: {
    fontSize: "{typography.text-sm}",
    borderRadius: "{radius.sm}",
    height: scaled(6),
  },
  L: {
    fontSize: "{typography.text-base}",
    borderRadius: "{radius.lg}",
    height: scaled(8),
  },
  XL: {
    fontSize: "{typography.text-lg}",
    borderRadius: "{radius.lg}",
    height: scaled(10),
  },
} satisfies ComponentRule["sizes"];

/** SheetOverlay · SheetBackdrop. */
const SHEET_LAYER_SIZES = {
  M: {
    height: 0,
    fontSize: "{typography.text-sm}",
    lineHeight: "{typography.text-sm--line-height}",
    borderRadius: "{radius.none}",
  },
} satisfies ComponentRule["sizes"];

/** 상자를 칠하지 않는 rule 의 variant — 바탕은 hover · pressed 에도 투명, 글자는 neutral.
 * 묶음 컨테이너 (Accordion · Form · Pagination · Toolbar): ADR-297 Phase 3 닫힘 — 묶음 컨테이너는 상자를
 * 칠하지 않는다 (S2 그대로). 생성 CSS 는 composition 이 상자를 가진 rule 의 variant 칠을 내지 않아 DOM 은
 * 투명이었고, Canvas 만 트리의 바탕 · 테두리를 그렸다.
 * Calendar · RangeCalendar: 레퍼런스가 바탕을 칠하지 않는다 (사용자 2026-10-13 「같이 지워」). */
const UNPAINTED_VARIANTS = {
  default: {
    paint: {
      backgroundColor: {
        default: "{color.transparent}",
        isHovered: "{color.transparent}",
        isPressed: "{color.transparent}",
      },
      color: {
        default: "{color.neutral}",
      },
    },
  },
} satisfies ComponentRule["variants"];

/** `UNPAINTED_VARIANTS` + `alpha: 0`. */
const UNPAINTED_ALPHA0_VARIANTS = {
  default: { ...UNPAINTED_VARIANTS.default, alpha: 0 },
} satisfies ComponentRule["variants"];

/** `UNPAINTED_VARIANTS` + 투명 테두리. */
const UNPAINTED_TRANSPARENT_BORDER_VARIANTS = {
  default: {
    paint: {
      ...UNPAINTED_VARIANTS.default.paint,
      borderColor: { default: "{color.transparent}" },
    },
  },
} satisfies ComponentRule["variants"];

/** 입력 상자 (DateInput · Input) 의 variant 칠. */
const FIELD_INPUT_VARIANTS = {
  default: {
    paint: {
      backgroundColor: "{color.base}",
      color: FIELD_INPUT_CONTENT,
      borderColor: FIELD_INPUT_BORDER,
    },
  },
  accent: {
    paint: {
      backgroundColor: "{color.base}",
      color: FIELD_INPUT_CONTENT,
      borderColor: {
        ...FIELD_INPUT_BORDER,
        default: "{color.accent-content}",
      },
    },
  },
  negative: {
    paint: {
      backgroundColor: "{color.base}",
      color: FIELD_INPUT_CONTENT,
      borderColor: {
        ...FIELD_INPUT_BORDER,
        default: "{color.selection-negative}",
      },
    },
  },
} satisfies ComponentRule["variants"];

/** ListBox · Menu 의 바탕. */
const MENU_SURFACE_VARIANTS = {
  default: {
    paint: {
      backgroundColor: {
        // ADR-303 (결정 4 a): S2 Menu · ListBox 는 자기 배경이 없고 컨테이너 (`--s2-container-bg`)
        //   를 따른다 — Popover 안이면 layer-2, Autocomplete · 카드 안이면 그 층.
        default: "{color.container}",
      },
      color: {
        default: "{color.neutral}",
      },
      borderColor: {
        default: "{color.border}",
      },
    },
  },
} satisfies ComponentRule["variants"];

/**
 * CheckboxGroup · RadioGroup 항목 사이 세로 간격 (S2 `CheckboxGroup.tsx:108` · `RadioGroup.tsx:121` — 항목 묶음의
 * `rowGap` = `--field-gap` = `calc(var(--field-height) - 1lh)`). `1lh` 는 항목 글자의 줄 (S2 `controlFont(size)` —
 * Checkbox · Radio 의 S · M · L · XL `text-xs` · `text-sm` · `text-base` · `text-lg`) 이고, 한 단계 큰 그룹 루트 글자가
 * 아니다: desktop 8 · 14 · 20 · 26. 가로 배치는 S2 `columnGap: 16` 고정 (사용자 결정 2026-12-05 「S2 식으로」).
 */
const TOGGLE_ITEM_FONT = {
  S: "text-xs",
  M: "text-sm",
  L: "text-base",
  XL: "text-lg",
} as const;
function toggleItemsGap(size: keyof typeof TOGGLE_ITEM_FONT): string {
  return `{length.size.height.${size}*1/1+typography.${TOGGLE_ITEM_FONT[size]}--line-height*-1/1}`;
}
function toggleItemsGapSizes(variable: string) {
  return {
    S: { styles: { [variable]: toggleItemsGap("S") } },
    L: { styles: { [variable]: toggleItemsGap("L") } },
    XL: { styles: { [variable]: toggleItemsGap("XL") } },
  };
}

/**
 * SideNav 행 아이콘 뒤 간격 — S2 `treeIcon` · `treeRowLink` 의 `marginEnd: 'text-to-visual'` (행 글자 `ui` = `text-sm`
 * × 6/14, 터치 8/17). 사용자 결정 2026-12-05 「작은 차이 전부 S2」 (종전 8).
 */
const SIDE_NAV_ICON_GAP = "{length.typography.text-sm*6/14~8/17}";

/**
 * Disclosure trigger 치수 — S2 `Disclosure.tsx` `buttonStyles`: `minHeight` (size × density 의 sizing 숫자 —
 * 터치 × 1.25), `paddingX` · `gap` = `calc(self(minHeight) * 3/8 - 1px)`, `paddingY` = `centerPadding()` =
 * (minHeight − 1lh) / 2 (1lh = 제목 글자 `title-*` 의 줄 — 크기 글자 `text-sm` ~ `text-xl`). 세 값 모두 그 높이에서
 * 나오므로 길이 ref 로 적어 터치 배율이 같이 닿는다 (desktop 값은 종전 px 그대로).
 */
const DISCLOSURE_TRIGGER = {
  S: { font: "text-sm", compact: 18, regular: 24, spacious: 32 },
  M: { font: "text-base", compact: 24, regular: 32, spacious: 40 },
  L: { font: "text-lg", compact: 32, regular: 40, spacious: 48 },
  XL: { font: "text-xl", compact: 40, regular: 48, spacious: 56 },
} as const;
function disclosureTriggerVariables(size: keyof typeof DISCLOSURE_TRIGGER) {
  const { font, ...heights } = DISCLOSURE_TRIGGER[size];
  const out: Record<string, string> = {};
  for (const [density, h] of Object.entries(heights)) {
    const suffix = density === "regular" ? "" : `-${density}`;
    out[`--disclosure-trigger-px${suffix}`] = `{length.size.unit*${h * 3}/8-1}`;
    // the chevron's side — the start padding and the chevron ↔ title gap (S2: the same length as the end)
    out[`--disclosure-trigger-inset${suffix}`] =
      `{length.size.unit*${h * 3}/8-1}`;
    out[`--disclosure-trigger-h${suffix}`] = scaledLengthRef(h);
    out[`--disclosure-trigger-py${suffix}`] =
      `{length.size.unit*${h}/2+typography.${font}--line-height*-1/2}`;
  }
  return out;
}

/** CheckboxGroup · RadioGroup. */
const TOGGLE_GROUP_VARIANTS = {
  default: {
    // ADR-297 Phase 3 닫힘 — 묶음 컨테이너는 상자를 칠하지 않는다 (S2 그대로). 생성 CSS 는 composition 이
    //   상자를 가진 rule 의 variant 칠을 내지 않아 DOM 은 투명이었고, Canvas 만 트리의 바탕 · 테두리를 그렸다.
    paint: {
      backgroundColor: {
        default: "{color.transparent}",
        isHovered: "{color.transparent}",
        isPressed: "{color.transparent}",
      },
      color: TOGGLE_GROUP_LABEL,
    },
  },
} satisfies ComponentRule["variants"];

/** field 의 라벨 옆 배치 (`labelPosition: side`). */
const FIELD_LABEL_SIDE_VARIANTS = {
  "label-position": {
    side: {
      styles: {
        display: "grid",
        "grid-template-columns": "auto minmax(0, 1fr)",
        "align-items": "start",
      },
    },
  },
} satisfies ComponentRule["containerVariants"];

/** Meter · ProgressBar 의 라벨 옆 배치. */
const PROGRESS_LABEL_SIDE_VARIANTS = {
  "label-position": {
    side: {
      styles: {
        display: "flex",
        "flex-direction": "row",
        "align-items": "center",
      },
    },
  },
} satisfies ComponentRule["containerVariants"];

/** Slider 굵은 track 의 모서리 (SliderFill · SliderTrackBar) — S2 `Slider.tsx:298` `thick: 'sm'`, 테마 Radius 배율을 따른다. */
const SLIDER_THICK_TRACK_VARIANTS = {
  "track-style": {
    thick: { styles: { "border-radius": "var(--radius-sm)" } },
  },
} satisfies ComponentRule["containerVariants"];

/** DOM 상자가 없는 감싸개 (`display: contents`, CSS 생성 없음). */
const WRAPPER_STRUCTURE = {
  archetype: "container",
  element: "div",
  skipCSSGeneration: true,
  containerStyles: {
    display: "contents",
  },
} satisfies ComponentRule["structure"];

/** Calendar · RangeCalendar. */
const CALENDAR_STRUCTURE = {
  archetype: "calendar",
  element: "div",
  containerStyles: {
    display: "flex",
    flexDirection: "column",
    width: "fit-content",
    maxWidth: "100%",
  },
  stateStyles: {
    ...FOCUS_RING_STATE,
    // (S2 `Calendar.tsx`: a disabled calendar dims nothing — its days and nav Buttons take the disabled
    //  color. A root opacity over the days' own color dimmed them twice.)
    ...BUTTON_DISABLED_STATE,
  },
  composition: {
    delegation: [],
    rootSelectors: CALENDAR_ROOT_SELECTORS,
  },
} satisfies ComponentRule["structure"];

/** Heading · Paragraph. */
const TEXT_BLOCK_STRUCTURE = {
  archetype: "text",
  element: "p",
  containerStyles: {
    display: "block",
    width: "100%",
  },
  stateStyles: {
    ...FOCUS_RING_STATE,
  },
} satisfies ComponentRule["structure"];

/** MeterTrack · ProgressBarTrack. */
const PROGRESS_TRACK_STRUCTURE = {
  archetype: "progress",
  element: "div",
  containerStyles: {
    display: "grid",
  },
  stateStyles: {
    opacity: { isDisabled: 0.38 },
    pointerEvents: { isDisabled: "none" },
  },
} satisfies ComponentRule["structure"];

/** MeterFill · ProgressBarFill. */
const PROGRESS_FILL_STRUCTURE = {
  archetype: "progress",
  element: "div",
  containerStyles: {
    display: "block",
  },
} satisfies ComponentRule["structure"];

/** MeterValue · ProgressBarValue. */
const PROGRESS_VALUE_STRUCTURE = {
  archetype: "progress",
  element: "output",
  containerStyles: {
    display: "grid",
  },
} satisfies ComponentRule["structure"];

/** ListBoxSection · MenuSection · GridListSection. */
const COLLECTION_SECTION_STRUCTURE = {
  archetype: "container",
  element: "section",
} satisfies ComponentRule["structure"];

/** Calendar · RangeCalendar 의 루트 배치. */
const CALENDAR_CONTAINER_STYLES = {
  display: "flex",
  flexDirection: "column",
  width: "fit-content",
  maxWidth: "100%",
} satisfies ComponentRule["containerStyles"];

/** ActionButtonGroup · ToggleButtonGroup 의 루트 배치. */
const BUTTON_GROUP_CONTAINER_STYLES = {
  display: "flex",
  alignItems: "center",
  width: "fit-content",
  height: "fit-content",
} satisfies ComponentRule["containerStyles"];

/**
 * The picker's open box (the RAC reference's `.select-popover` · S2 Picker): the trigger's width at
 * least, 300 high at most — Select's (a Cascader's takes its width, ADR-326 §4.6 — its list box is
 * the 300).
 */
const PICKER_POPOVER_BOX = {
  width: "var(--trigger-width)",
  "min-width": "var(--trigger-width)",
  "max-height": "300px",
  contain: "layout style",
};

/**
 * ADR-326 — a Cascader's open box (its Popover node, `trigger: "Cascader"`): the picker box over the
 * Popover's own 8 inset — the search field, (`drill`) the trail and 「Back」, then (8 below) the list
 * box scrolling in the rest (the search stays). One edge — the Popover's; the list box draws none.
 * The `tree` · `drill` RAC Dialog has no box (its parts are the Popover's — the Canvas has no Dialog);
 * while the search field holds a query the trail and 「Back」 step aside (the results take the list
 * box's place — RAC SearchField's `data-empty`).
 */
const CASCADER_POPOVER_STYLES = [
  {
    selector: '.react-aria-Popover[data-trigger="Cascader"]',
    styles: {
      // (ADR-326 Phase 5 G5 — no 300 cap on the box: its list box scrolls at 300 under the search
      //  field, and RAC's inline `max-height` (the viewport's room) bounds the DOM's box — the
      //  Canvas's box took the picker's 300 and cut the list's last rows.)
      width: PICKER_POPOVER_BOX.width,
      "min-width": PICKER_POPOVER_BOX["min-width"],
      contain: PICKER_POPOVER_BOX.contain,
      overflow: "hidden",
      gap: "var(--spacing-sm)",
    },
    nested: [
      {
        selector: ".react-aria-Dialog",
        styles: { display: "contents" },
      },
      // (A `tree` · `drill` row's pointer hover — RAC Tree · GridList rows hover without focus; a
      //  Menu row's hover is its focus. An authored Hover paint goes over it, `!important`.)
      {
        selector:
          ".react-aria-CascaderItem:where([data-hovered]:not([data-disabled]))",
        styles: { background: "var(--collection-item-focus)" },
      },
      // (A `tree` row: its level's indent (RAC's `--tree-item-level`) — in the open box, over the
      //  size block's padding — and the expand button holding the item's chevron Icon, turned while
      //  expanded, after the check mark.)
      {
        selector: ".react-aria-CascaderItem[data-level]",
        styles: {
          "padding-inline-start":
            "calc((var(--tree-item-level, 1) - 1) * var(--spacing-md) + var(--spacing-sm))",
        },
      },
      {
        selector: '.react-aria-CascaderItem .react-aria-Button[slot="chevron"]',
        styles: {
          display: "inline-flex",
          "align-items": "center",
          "justify-content": "center",
          // (Column 2 — the row's check mark holds column 1, Phase 4 판독 1.)
          "grid-column": "2",
          // (ADR-326 Phase 5 — the glyph's box, not a Button's control height: a branch row is as
          //  tall as a leaf's, S2 TreeView's rows.)
          "min-height": "0",
          "min-width": "0",
          height: "auto",
          padding: "0",
          border: "none",
          background: "transparent",
          color: "inherit",
          outline: "none",
        },
      },
      {
        selector:
          '.react-aria-CascaderItem[data-expanded] .react-aria-Button[slot="chevron"] .react-aria-Icon',
        styles: { transform: "rotate(90deg)" },
      },
      // (사용자 결정 2026-11-29 — the reference's head row: 「Back」 stands before the search box
      //  only below the top level. The open field marks it there (its `back` slot — by the level,
      //  not by a disabled state the document may write); the Canvas does not draw it —
      //  `catalogCascaderBackHidden`.)
      {
        selector: '[slot="back"][data-cascader-top]',
        // (Over the node's own inline layout — as the searching state below.)
        styles: { display: "none !important" },
      },
      // (ADR-326 Phase 5 — a leaf row keeps its expand button's room, undrawn: S2
      //  `ExpandableRowChevron` `isHidden` — the label lines up by its level.)
      {
        selector:
          '.react-aria-CascaderItem:not([data-has-child-items]) .react-aria-Button[slot="chevron"]',
        styles: { visibility: "hidden" },
      },
    ],
  },
  {
    selector:
      '.react-aria-Popover[data-trigger="Cascader"]:has([data-cascader-results]) :is(.react-aria-Breadcrumbs, [slot="back"])',
    // (The flat results of a search under the level or over every level take the levels' place — the
    //  results Menu's mark; a search of the level shown keeps its trail (사용자 결정 2026-11-29).
    //  Over the nodes' own inline layout — as the disabled paint is.)
    styles: { display: "none !important" },
  },
  // (A row's label takes the row's color — `MANUAL_ITEM_LABEL_COLORS.CascaderItem`, every level.)
  {
    selector: '.react-aria-CascaderItem .react-aria-Text[slot="label"]',
    styles: { color: "inherit" },
  },
];

/** ADR-326 §4.1 — a Cascader's level list box: a column with no box of its own (the Popover's inset). */
const CASCADER_LIST_BOX = {
  display: "flex",
  flexDirection: "column",
  outline: "none",
  // (It scrolls in the rest of the open box, 300 high at most as a picker's list — RAC's inline
  //  `max-height` is the Popover's, the viewport's room: it does not bound the list.)
  minHeight: "0",
  maxHeight: "300px",
  flex: "1 1 auto",
  overflow: "auto",
} satisfies ComponentRule["containerStyles"];

/** A delegation list with its prefixes and their CSS variables renamed (`--select-…` → `--cascader-…`). */
function renamedDelegation<T>(list: T, from: string, to: string): T {
  const rename = (value: unknown): unknown =>
    typeof value === "string"
      ? value
          .split(`--${from}`)
          .join(`--${to}`)
          .replace(new RegExp(`^${from}`), to)
      : Array.isArray(value)
        ? value.map(rename)
        : value && typeof value === "object"
          ? Object.fromEntries(
              Object.entries(value).map(([key, item]) => [
                rename(key),
                rename(item),
              ]),
            )
          : value;
  return rename(list) as T;
}

/**
 * The Select field rule — also the Cascader's closed field (ADR-322 Phase 1 — Select's part origins,
 * breakdown §4.1).
 */
const SELECT_RULE: ComponentRule = {
  defaultSize: "M",
  variants: {},
  // ADR-912 단계5 step4 (2026-06-17): SelectSpec.spec 삭제 대비 — generate-css virtual emit 이
  //   base/size block 의 `gap: Npx` 를 byte-identical 재현하려면 gap 필수(CSSGenerator.ts:983 size.gap
  //   → emit, composition.containerStyles.gap 미정의라 skipGap=false). paddingY 는 미보충(컨테이너
  //   box 가 ownsContainerBox=true → skipPadding, padding 은 composition.delegation --select-btn-padding
  //   가 담당, base block 미emit). Input 과 달리 padding 은 delegation 위임이라 paddingY 불요.
  sizes: PICKER_SIZES,
  structure: {
    archetype: "default",
    element: "div",
    stateStyles: {
      color: { isDisabled: "{color.picker-content-disabled}" },
    },
    composition: {
      layout: "flex-column",
      gap: "var(--spacing-xs)",
      containerStyles: {
        // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
        //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
        //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
        width: "100%",
        color: "var(--fg)",
      },
      containerVariants: {
        "label-position": {
          side: {
            styles: {
              display: "grid",
              "grid-template-columns": "auto minmax(0, 1fr)",
              "align-items": "start",
            },
            // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
            //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
            //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
            //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
            //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
            //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
            //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
            //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
            //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
            nested: [
              {
                selector: "> .react-aria-Label",
                styles: {
                  "grid-column": "1",
                  width: "var(--form-label-width)",
                  "align-self": "center",
                  "text-align": "var(--form-label-align, start)",
                  "justify-content": "var(--form-label-align, start)",
                },
              },
              {
                selector:
                  '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                styles: {
                  "grid-column": "2",
                  "min-width": "0",
                },
              },
              {
                selector: "> .react-aria-FieldError",
                styles: {
                  "grid-column": "2",
                },
              },
              {
                selector: '> [slot="description"]',
                styles: {
                  "grid-column": "2",
                },
              },
            ],
          },
        },
        "label-align": {
          end: {
            styles: {
              "--form-label-align": "end",
            },
          },
        },
      },
      externalStyles: [
        {
          // The reference's picker popover has no padding of its own (RAC `.select-popover`
          //   `padding: 0` · S2 `<Popover padding="none">`): the list's padding is the inset. It
          //   beats the Popover size's padding (`[data-size]`); (The Builder document no longer
          //   loads this sheet — ADR-305; `[data-catalog-id]` scopes it to document nodes.)
          selector:
            '.react-aria-Popover[data-trigger="Select"][data-catalog-id]',
          styles: { padding: "0" },
        },
        {
          selector: '.react-aria-Popover[data-trigger="Select"]',
          styles: { ...PICKER_POPOVER_BOX, overflow: "auto" },
          nested: [
            {
              selector: ".react-aria-ListBox",
              styles: {
                border: "none",
                background: "transparent",
                "max-height": "none",
                "min-height": "24px",
              },
            },
          ],
        },
      ],
      delegation: [
        // ADR-253: the trigger is an instance of the Button origin (secondary) — its paint, font
        //   and states are the Button rule's. The field only places it: full width, and a
        //   smaller end padding beside the glyph.
        {
          childSelector: ".react-aria-Button",
          prefix: "select-btn",
          // ADR-295 Phase 3c-3: the start padding is S2 Picker's `edge-to-text` (the field height × 3/8 —
          //   7.5 · 9 · 12 · 15 · 18), not the Button's `pill` (height / 2): S2's picker trigger is a field
          //   button, not a Button. The height variable carries the touch set (3c-3b).
          variables: {
            XS: {
              "--select-btn-pad-start":
                "calc(var(--catalog-token-size-height-XS) * 3 / 8)",
              "--select-btn-pad-end": "2px",
            },
            // 사용자 2026-10-13 「M 8 → 4」 · 「S · L 도 같은 식으로」: the end padding is the
            //   Button's size paddingY (S 2 · M 4 · L 8).
            S: {
              "--select-btn-pad-start":
                "calc(var(--catalog-token-size-height-S) * 3 / 8)",
              "--select-btn-pad-end": "2px",
            },
            // (사용자 2026-11-13 「select-group 에 padding-right 7px」 — M 4 → 7, 「select - button 에
            //  padding-right:8px」 — 7 → 8.)
            M: {
              "--select-btn-pad-start":
                "calc(var(--catalog-token-size-height-M) * 3 / 8)",
              "--select-btn-pad-end": "8px",
            },
            L: {
              "--select-btn-pad-start":
                "calc(var(--catalog-token-size-height-L) * 3 / 8)",
              "--select-btn-pad-end": "8px",
            },
            XL: {
              "--select-btn-pad-start":
                "calc(var(--catalog-token-size-height-XL) * 3 / 8)",
              "--select-btn-pad-end": "16px",
            },
          },
          bridges: {
            "text-align": "left",
            width: "100%",
            "min-width": "0",
            "padding-left": "var(--select-btn-pad-start)",
            "padding-right": "var(--select-btn-pad-end)",
            // 값 ↔ chevron 간격 4 (사용자 결정 2026-09-29). 없으면 Button rule 의 크기별 gap
            //   (md 8) 을 받는다.
            gap: "var(--spacing-xs)",
          },
        },
        // The value (RAC `SelectValue` — the field's own sub-part) fills the trigger and clips.
        {
          childSelector: ".react-aria-SelectValue",
          prefix: "select-value",
          variables: {
            XS: {
              "--select-value-font-size": "var(--text-2xs)",
            },
            S: {
              "--select-value-font-size": "var(--text-xs)",
            },
            M: {
              "--select-value-font-size": "var(--text-sm)",
            },
            L: {
              "--select-value-font-size": "var(--text-base)",
            },
            XL: {
              "--select-value-font-size": "var(--text-lg)",
            },
          },
          bridges: {
            "font-size": "var(--select-value-font-size)",
            // (The value's own weight — it does not take the trigger Button's 500.)
            "font-weight": "400",
            flex: "1",
            display: "flex",
            "text-align": "left",
            "justify-content": "flex-start",
            "white-space": "nowrap",
            "text-overflow": "ellipsis",
            overflow: "hidden",
          },
          states: {
            "[data-placeholder]": {
              "font-style": "normal",
              color: "inherit",
              opacity: "1",
            },
          },
        },
        {
          childSelector: '.react-aria-SelectValue [slot="description"]',
          bridges: {
            display: "none",
          },
        },
      ],
    },
  },
};

/**
 * The dot's side at each size (S2 `NotificationBadge` without a value: a square pill — its S · M are 8,
 * L · XL 12). The Canvas box reads the sheet's block below (`manualBoxRules` Badge).
 */
const BADGE_DOT_SIDE = {
  XS: "8px",
  S: "8px",
  M: "10px",
  L: "12px",
  XL: "14px",
} as const;

/**
 * S2 Badge `overflowMode` — one block, two readers: the rule's `containerVariants` (the Canvas — layout
 * measure · paint) and the DOM's `white-space` (`structure.composition.rootSelectors`, derived below, so a
 * design system set that changes a mode changes both).
 */
const BADGE_OVERFLOW_MODE = {
  truncate: {
    styles: {
      "white-space": "nowrap",
      "text-overflow": "ellipsis",
    },
  },
  wrap: {
    styles: {
      "white-space": "normal",
    },
  },
} as const;

/**
 * S2 Tabs — the selected Tab's bar (`SelectionIndicator`): 2px along the Tab's edge, a vertical list's bar
 * 12px before the Tab. One block, two readers: the Tab rule's `rootSelectors` (the base) and the TabList rule's
 * (the orientation boxes) — the DOM's `.react-aria-Tab .react-aria-SelectionIndicator` — and the Canvas
 * (`manualBoxRules` Tab · `catalogSelectionIndicatorLayout` read the same entries from the active rules, so a
 * design system set that changes the bar changes both).
 */
const TAB_INDICATOR_BOX = {
  base: {
    position: "absolute",
    "border-radius": "var(--radius-full)",
    "pointer-events": "none",
    transition:
      "translate 200ms cubic-bezier(0.16, 1, 0.3, 1), width 200ms cubic-bezier(0.16, 1, 0.3, 1), height 200ms cubic-bezier(0.16, 1, 0.3, 1)",
  },
  horizontal: { left: "0px", bottom: "0px", width: "100%", height: "2px" },
  vertical: { top: "0px", left: "-12px", width: "2px", height: "100%" },
} as const;

export const COMPONENT_RULES_TABLE: ComponentRulesTable = {
  ActionBar: ACTION_BAR_RULE,
  SelectBoxGroup: SELECT_BOX_GROUP_RULE,
  SelectBox: SELECT_BOX_RULE,
  // ADR-256 Phase 6g — Autocomplete: RAC Autocomplete has no element (its children sit in its
  //   parent's flow). The Canvas lays it out as `display: contents` (engine CSS-DISPLAY-3 §2.5 —
  //   its children are its parent's items; its own box is their union, for selection only).
  Autocomplete: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  Avatar: {
    defaultVariant: "default",
    defaultSize: "24",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      ...Object.fromEntries(
        AVATAR_SIZE_PRESETS.map((size) => [
          String(size),
          { height: size, borderRadius: "{radius.full}" },
        ]),
      ),
      XS: {
        fontSize: "{typography.text-2xs}",
        borderRadius: "{radius.full}",
        height: 24,
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.full}",
        height: 28,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
        height: 32,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.full}",
        height: 40,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.full}",
        height: 48,
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        // ADR-923 Phase 5 후속 HC2 전환 (2026-09-03): inline-flex → flex. DOM 실효값은 preview rendererMap
        //   `renderAvatar` (LayoutRenderers.tsx) 인라인 `display: "flex"` (shared Avatar.tsx:109 도 flex) 이고
        //   generated/Avatar.css 는 로드되지 않는다 — Canvas (resolveDefaultDisplay) 가 같은 outer 를 읽도록
        //   catalog 를 DOM 에 맞춘다. evidence/923-phase5-followup-hc2-conversion.md.
        display: "flex",
        alignItems: "center",
      },
    },
  },
  AvatarGroup: {
    defaultVariant: "default",
    defaultSize: "24",
    variants: UNPAINTED_ALPHA0_VARIANTS,
    sizes: {
      ...Object.fromEntries(
        AVATAR_GROUP_SIZES.map((size) => [
          String(size),
          { height: 0, borderRadius: "{radius.none}" },
        ]),
      ),
      XS: {
        fontSize: "{typography.text-2xs}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: undefined,
      // S2 AvatarGroup (`@react-spectrum/s2/src/AvatarGroup.tsx` `avatar`): each avatar overlaps the
      //   one before by a quarter of its size (`marginStart: calc(var(--size) / -4)`), the first
      //   none (`:first-child: 0`). Here every avatar takes the overlap and the group's start
      //   padding gives the first one's back — the same boxes, with no position condition (the
      //   Canvas part rules match by type and props).
      composition: {
        containerVariants: {
          size: {
            ...Object.fromEntries(
              AVATAR_GROUP_SIZES.map((size, index) => [
                String(size),
                {
                  styles: { padding: `0 0 0 ${size / 64}rem` },
                  nested: [
                    {
                      selector: "> .react-aria-Avatar",
                      styles: { "margin-inline-start": `${-size / 64}rem` },
                    },
                    {
                      selector: "> .react-aria-Text",
                      styles: {
                        "font-size": `${[11, 12, 14, 16, 18, 20, 22][index] / 16}rem`,
                        "line-height": `${[14, 16, 18, 20, 22, 24, 26][index] / 16}rem`,
                      },
                    },
                  ],
                },
              ]),
            ),
            XS: {
              styles: { padding: "0 0 0 6px" },
              nested: [
                {
                  selector: "> .react-aria-Avatar",
                  styles: { "margin-inline-start": "-6px" },
                },
              ],
            },
            S: {
              styles: { padding: "0 0 0 7px" },
              nested: [
                {
                  selector: "> .react-aria-Avatar",
                  styles: { "margin-inline-start": "-7px" },
                },
              ],
            },
            M: {
              styles: { padding: "0 0 0 8px" },
              nested: [
                {
                  selector: "> .react-aria-Avatar",
                  styles: { "margin-inline-start": "-8px" },
                },
              ],
            },
            L: {
              styles: { padding: "0 0 0 10px" },
              nested: [
                {
                  selector: "> .react-aria-Avatar",
                  styles: { "margin-inline-start": "-10px" },
                },
              ],
            },
            XL: {
              styles: { padding: "0 0 0 12px" },
              nested: [
                {
                  selector: "> .react-aria-Avatar",
                  styles: { "margin-inline-start": "-12px" },
                },
              ],
            },
          },
        },
        delegation: [],
      },
    },
  },
  Badge: {
    defaultVariant: "accent",
    defaultSize: "S",
    // ADR-257 후속 — S2 Badge `overflowMode` (default wrap — S2 `Badge.tsx` Text style): the text
    //   wraps at the badge width (`normal`), or stays on one line cut with an ellipsis. Canvas reads
    //   this top-level block (resolver → record visual — layout measure · paint); the DOM sheet is
    //   `Badge.css` `[data-overflow-mode]` (Badge.tsx writes the attribute), as ColorSwatch
    //   `rounding` — structure.composition would emit it but flips the size axis box ownership.
    containerVariants: {
      "overflow-mode": BADGE_OVERFLOW_MODE,
    },
    // (2026-11-14, 사용자 「S2 와 같게」) S2 NotificationBadge in a static-color ActionButton: the static
    //   color's surface (`transparent-overlay-1000`) and the contrast text (`auto`) — every variant, the
    //   derived `staticColor` (`presence.ts`, its button's; DOM `data-static-color`).
    variants: catalogBadgeStaticVariants({
      accent: {
        paint: {
          backgroundColor: {
            default: "{color.accent}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.accent-subtle}",
            },
          },
          color: {
            default: "{color.on-accent}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.accent-content}",
            },
          },
        },
      },
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.informative-background}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.informative-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.informative}",
            },
          },
        },
      },
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.neutral-subtle}",
            },
          },
          color: {
            default: "{color.base}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.neutral}",
            },
          },
        },
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.positive-background}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.positive-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.positive}",
            },
          },
        },
      },
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.notice-background}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.notice-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.notice}",
            },
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-background}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.negative-subtle}",
            },
          },
          color: {
            default: "{color.on-negative}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.negative}",
            },
          },
        },
      },
      gray: {
        paint: {
          backgroundColor: {
            default: "{color.gray}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.gray-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.gray}",
            },
          },
        },
      },
      red: {
        paint: {
          backgroundColor: {
            default: "{color.red}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.red-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.red}",
            },
          },
        },
      },
      orange: {
        paint: {
          backgroundColor: {
            default: "{color.orange}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.orange-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.orange}",
            },
          },
        },
      },
      yellow: {
        paint: {
          backgroundColor: {
            default: "{color.yellow}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.yellow-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.yellow}",
            },
          },
        },
      },
      green: {
        paint: {
          backgroundColor: {
            default: "{color.green-named}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.green-named-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.green-named}",
            },
          },
        },
      },
      blue: {
        paint: {
          backgroundColor: {
            default: "{color.blue}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.blue-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.blue}",
            },
          },
        },
      },
      purple: {
        paint: {
          backgroundColor: {
            default: "{color.purple}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.purple-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.purple}",
            },
          },
        },
      },
      indigo: {
        paint: {
          backgroundColor: {
            default: "{color.indigo}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.indigo-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.indigo}",
            },
          },
        },
      },
      cyan: {
        paint: {
          backgroundColor: {
            default: "{color.cyan}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.cyan-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.cyan}",
            },
          },
        },
      },
      pink: {
        paint: {
          backgroundColor: {
            default: "{color.pink}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.pink-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.pink}",
            },
          },
        },
      },
      turquoise: {
        paint: {
          backgroundColor: {
            default: "{color.turquoise}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.turquoise-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.turquoise}",
            },
          },
        },
      },
      fuchsia: {
        paint: {
          backgroundColor: {
            default: "{color.fuchsia}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.fuchsia-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.fuchsia}",
            },
          },
        },
      },
      magenta: {
        paint: {
          backgroundColor: {
            default: "{color.magenta}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.magenta-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.magenta}",
            },
          },
        },
      },
      chartreuse: {
        paint: {
          backgroundColor: {
            default: "{color.chartreuse}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.chartreuse-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.chartreuse}",
            },
          },
        },
      },
      celery: {
        paint: {
          backgroundColor: {
            default: "{color.celery}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.celery-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.celery}",
            },
          },
        },
      },
      seafoam: {
        paint: {
          backgroundColor: {
            default: "{color.seafoam}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.seafoam-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.seafoam}",
            },
          },
        },
      },
      brown: {
        paint: {
          backgroundColor: {
            default: "{color.brown}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.brown-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.brown}",
            },
          },
        },
      },
      cinnamon: {
        paint: {
          backgroundColor: {
            default: "{color.cinnamon}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.cinnamon-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.cinnamon}",
            },
          },
        },
      },
      silver: {
        paint: {
          backgroundColor: {
            default: "{color.silver}",
            fillStyle: {
              outline: "{color.transparent}",
              subtle: "{color.silver-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              outline: "{color.gray-1000}",
              subtle: "{color.gray-1000}",
            },
          },
          borderColor: {
            default: "{color.transparent}",
            fillStyle: {
              outline: "{color.silver}",
            },
          },
        },
      },
    }),
    // ADR-295 Phase 3c-3b: S2 Badge = `control({shape: 'default', wrap: true, icon: true})` — min-height
    //   the control height, padding-inline `edge-to-text` (height × 3/8), the control corner (7 · 8 · 9 · 10 —
    //   not a pill), `text-to-visual` gap, paddingY the S2 centring of the line ((height − line − border×2) / 2).
    sizes: {
      XS: {
        paddingX: ofHeight(3, 8),
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        fontWeight: 600,
        borderRadius: "{radius.sm}",
        borderWidth: "{border.width.thin}",
        height: 0,
        minHeight: "{size.height.XS}",
        paddingY: 2,
        gap: TEXT_TO_VISUAL,
      },
      S: {
        paddingX: ofHeight(3, 8),
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        fontWeight: 600,
        borderRadius: controlRadiusToken("S"),
        borderWidth: "{border.width.thin}",
        height: 0,
        minHeight: "{size.height.S}",
        paddingY: 3,
        gap: TEXT_TO_VISUAL,
      },
      M: {
        paddingX: ofHeight(3, 8),
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        fontWeight: 600,
        borderRadius: controlRadiusToken("M"),
        borderWidth: "{border.width.thin}",
        height: 0,
        minHeight: "{size.height.M}",
        paddingY: 6,
        gap: TEXT_TO_VISUAL,
      },
      L: {
        paddingX: ofHeight(3, 8),
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        fontWeight: 600,
        borderRadius: controlRadiusToken("L"),
        borderWidth: "{border.width.thin}",
        height: 0,
        minHeight: "{size.height.L}",
        paddingY: 9,
        gap: TEXT_TO_VISUAL,
      },
      XL: {
        paddingX: ofHeight(3, 8),
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        fontWeight: 600,
        borderRadius: controlRadiusToken("XL"),
        borderWidth: "{border.width.thin}",
        height: 0,
        minHeight: "{size.height.XL}",
        paddingY: 12,
        gap: TEXT_TO_VISUAL,
      },
    },
    structure: {
      archetype: "simple",
      element: "span",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "fit-content",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      // ADR-345 2e-2 — what `Badge.css` held (DOM-only values; the Canvas draws its own text box and has
      //   no transition): the colour transition, S2 `Text`
      //   clipping the line with the ellipsis (lines centred — the rule painter's box text; S2 starts a
      //   wrapped badge's lines, ADR-257 후속 편차), the `overflowMode` white-space (derived from the
      //   block above), the dot's indicator-only box, the pulse, forced colors. `@keyframes badge-pulse`
      //   stays in the sheet (a keyframe is no `.react-aria-Badge` declaration).
      composition: {
        delegation: [],
        rootSelectors: {
          "&[data-badge]:not([data-dot])": {
            styles: { transition: "all 200ms" },
          },
          "&[data-badge] > .badge-text": {
            styles: {
              overflow: "hidden",
              "text-overflow": "ellipsis",
              "text-align": "center",
            },
          },
          '&[data-badge][data-overflow-mode="wrap"]': {
            styles: {
              "white-space": BADGE_OVERFLOW_MODE.wrap.styles["white-space"],
            },
          },
          '&[data-badge][data-overflow-mode="truncate"]': {
            styles: {
              "white-space": BADGE_OVERFLOW_MODE.truncate.styles["white-space"],
            },
          },
          "&[data-badge][data-dot]": {
            styles: { padding: "0", "border-radius": "var(--radius-full)" },
          },
          ...Object.fromEntries(
            Object.entries(BADGE_DOT_SIDE).map(([size, side]) => [
              `&[data-badge][data-dot][data-size="${size}"]`,
              {
                styles: {
                  width: side,
                  height: side,
                  "min-width": side,
                  "min-height": side,
                },
              },
            ]),
          ),
          "&[data-badge][data-pulsing]": {
            styles: {
              animation: "badge-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
            },
          },
          // forced colors turn the fill into the page's Canvas — the border keeps the badge visible
          "&[data-badge]": {
            forcedColors: {
              border: "var(--border-width-thin) solid CanvasText",
            },
          },
          '&[data-badge][data-fill-style="outline"]': {
            forcedColors: {
              border: "var(--border-width-thick) solid CanvasText",
            },
          },
        },
      },
    },
  },
  // ADR-912 container shell 3 (2026-06-04): 키를 PascalCase "Body" → lowercase "body" 로 정합.
  //   canonical element.type 은 일관되게 lowercase "body"(elementUtils/pageFrameBinding/App.tsx)
  //   이고 resolveComponentRule 은 type 직접 조회(정규화 없음) → catalog generic 경로의 게이트
  //   type("body")와 일치해야 visual 해소. frame(L2426 lowercase) 선례와 동일 정합. PascalCase
  //   "Body" 키 참조 코드 0건(BodySpec 심볼만 PascalCase, element.type 미사용).
  body: {
    defaultVariant: "default",
    defaultSize: "M",
    // 페이지 body 기본 overflow = auto (스크롤). D3 SSOT 단일 기본값 source — 시스템 페이지
    //   Body factory는 Canvas 스크롤 runtime을 위해 raw overflow:auto만 보존한다. catalog는
    //   패널/Canvas layout fallback을 공급하고 structure mirror가 DOM generated CSS를 공급한다.
    //   overflow는 CONTAINER_STYLES_FALLBACK_KEYS whitelist 멤버다.
    //   (2026-07-21 사용자 요청: 모든 page 기본 overflow=auto, Components 페이지가 visible 이었음)
    containerStyles: {
      overflow: "auto",
      width: "100%",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.page-background}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      M: {
        fontSize: "{typography.text-md}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "body",
      // DOM generated CSS channel. top-level containerStyles는 Canvas/layout consumer가 읽고,
      // structure mirror는 CSSGenerator가 같은 값을 방출한다.
      containerStyles: {
        overflow: "auto",
        width: "100%",
        // 저작 높이 없는 body 가 페이지 프레임 높이를 채우는 fallback (사용자 결정 2026-09-18:
        //   조건부 `[data-body-viewport-fill] { height: 100vh }` 대신 base 무조건 min-height).
        //   저작 height/minHeight 는 inline 이라 이 값을 덮는다. DOM 채널 전용 — Canvas 는 body
        //   root 를 아트보드 높이로 그린다.
        minHeight: "100%",
        // height 는 두지 않는다 (size 블록 height 0 → 생성 CSS `height: auto`): body 는 최소
        //   페이지 높이에서 내용만큼 자란다 — Chrome 의 body 와 같다. 2026-10-21 의 `height: 100%`
        //   (Compare 모드 definite 높이) 는 세로 flex body 가 넘치는 자식 (overflow 가 visible 이 아닌
        //   Accordion · ListBox …) 을 0 까지 눌러 2026-11-13 사용자 결정으로 뺐다. Canvas 도 같은
        //   모델 — 프레임 = body 그대로, Height 가 없으면 내용만큼 (`compositionRoot` `pageBodySplit`).
      },
      composition: {
        rootSelectors: {},
        delegation: [],
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  Breadcrumb: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.container}",
            isHovered: "{color.container}",
            isPressed: "{color.container}",
          },
          // S2 `linkStyles` color `neutral-subdued` — a hovered link underlines, its color stays; a
          //   disabled link is `disabled` (no opacity — the current crumb stays `neutral`).
          color: {
            default: "{color.neutral-subdued}",
            isDisabled: "{color.disabled-content}",
          },
        },

        // 현재 페이지 조각 (RAC data-current = 마지막 조각) = S2 `currentStyles` `fontWeight: 'bold'` (700) ·
        //   color `neutral`. Canvas 는 이 값을 읽고, DOM 은 생성 Breadcrumb.css 가 로드되지 않아 손
        //   `Breadcrumbs.css` `.breadcrumb-current` 가 같은 값을 적는다.
        currentTextWeight: 700,

        // 조각 뒤 구분자 = 편집 가능한 Icon 자식 (`slot="separator"`, 사용자 결정 2026-09-29). 기본은 S2 가
        //   그리는 `<ChevronIcon size="M" />` (ui-icons Chevron M — `s2-chevron`), 색은 S2 `chevronStyles`
        //   `neutral` (2026-11-13 S2 구조 — 전에는 lucide `chevron-right` · `neutral-subdued`).
        trailingIcon: {
          name: "s2-chevron",
          color: "{color.neutral}",
        },
      },
    },
    // S2 `Breadcrumbs.tsx` (2026-11-13): iconSize = 구분자 Icon 크기 — S2 는 크기와 관계없이 Chevron M (10,
    //   × `--s2-scale`). gap = label ↔ 구분자 = S2 `chevronStyles` `marginStart: 'text-to-visual'` (6/14 em ·
    //   터치 8/17 em). 조각 사이 간격은 Breadcrumbs.sizes.gap (S2 wrapper gap).
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 24,
        iconSize: scaled(10),
        gap: TEXT_TO_VISUAL,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 32,
        iconSize: scaled(10),
        gap: TEXT_TO_VISUAL,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 40,
        iconSize: scaled(10),
        gap: TEXT_TO_VISUAL,
      },
    },
    structure: {
      archetype: "simple",
      element: "li",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
        // S2 `breadcrumbStyles` `flexShrink: 0` (`Breadcrumbs.tsx:261`) — a crumb keeps its width in a
        //   full row (the collapse judgement measures it so — ADR-326 Phase 0 P6).
        flexShrink: 0,
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        pointerEvents: { isDisabled: "none" },
      },
    },
  },
  Breadcrumbs: {
    // S2 `linkStyles` `focusRing()` — a crumb link's keyboard focus box is the outline (2 · offset 2,
    //   `focus-ring` color) around its `sm` corner, and it underlines (`textDecoration.isFocusVisible`)
    //   (2026-11-13 S2 구조 — 전에는 accent `::after` 테두리).
    partStateStyles: {
      "& .breadcrumb-link%": BREADCRUMBS_LINK_STATE_STYLES,
      // (an authored Link node standing as the crumb's link — the same states)
      //   Its disabled look is the color alone (S2 `linkStyles`), not the Link sheet's opacity: RAC marks the
      //   current crumb's Link disabled too, and that one is `neutral`.
      "& .react-aria-Breadcrumb > .react-aria-Link%": {
        ...BREADCRUMBS_LINK_STATE_STYLES,
        opacity: { isDisabled: 1 },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // (No fill — S2 Breadcrumbs draws none; the composition owns the box, ADR-297 gate.)
        paint: {
          color: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.neutral}",
          },
        },
      },
    },
    // gap = 조각 사이 간격 = S2 wrapper `gap: size(6)` (M) · `size(9)` (L) (× `--s2-scale`). S 는 S2 에 없어
    //   같은 비율 (M × 2/3) 의 4.
    // 글자 = S2 Breadcrumb 링크 `font: controlFont()` (S ui-sm 12 · M ui 14 · L ui-lg 16 — ADR-295 후속).
    // 높이 = S2 Breadcrumbs 항목 `height: controlSize()` (M 32 · L 40 — S 는 control S 24, ADR-295 Phase 3c-3c):
    //   최소 높이 control 토큰 (터치 × 1.25 도 S2 와 같다), 항목은 루트의 `align-items: center` 로 가운데.
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        minHeight: "{size.height.S}",
        gap: scaled(4),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        minHeight: "{size.height.M}",
        gap: scaled(6),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        minHeight: "{size.height.L}",
        gap: scaled(9),
      },
    },
    structure: {
      archetype: "simple",
      element: "nav",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        alignItems: "center",
      },
      // S2 wrapper `marginStart` (M `size(6)` · L `size(9)` — the gap's; S 4 like the gap). A size's
      //   root rule (`catalogContainerVariantRootRules`) — the Canvas start margin, the DOM's device length.
      composition: {
        delegation: [],
        rootSelectors: BREADCRUMBS_ROOT_SELECTORS,
        sizeSelectors: BREADCRUMBS_SIZE_SELECTORS,
        containerVariants: {
          size: {
            S: { styles: { "margin-inline-start": scaledLengthRef(4) } },
            M: { styles: { "margin-inline-start": scaledLengthRef(6) } },
            L: { styles: { "margin-inline-start": scaledLengthRef(9) } },
          },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        opacity: { isDisabled: 1 },
        cursor: { isDisabled: "default" },
        pointerEvents: { isDisabled: "auto" },
      },
    },
  },
  Button: {
    // S2 press (`rule/pressScale.ts`): S2 calls `pressScale` on Button · ActionButton · CloseButton · ClearButton
    //   and the field buttons (Picker · ComboBox · DatePicker · NumberField) — not on the RAC Buttons it draws
    //   bare: Disclosure's trigger (S2 `Disclosure.tsx:324`), TreeView's and SideNav's chevron
    //   (`TreeView.tsx:797` · `SideNav.tsx:579`) and the drag handle (`dnd-utils.tsx:120`). Those slots are
    //   excluded here, in one place.
    partStateStyles: {
      "&:not([slot='chevron'], [slot='drag'], [slot='trigger'])%": {
        willChange: CATALOG_PRESS_WILL_CHANGE,
        transform: { isPressed: catalogPressTransform() },
      },
    },
    defaultVariant: "primary",
    defaultSize: "M",
    // top-level containerStyles — Skia layout fallback(resolveContainerStylesFallback 경로 A,
    //   rule.containerStyles 직접 조회) + dirty baseline(resolveCatalogContainerBase line 3 last-wins)
    //   + 스타일 패널 Layout Direction(useLayoutValues specPreset.display) 양쪽이 읽는 단일 layout
    //   정본. structure.containerStyles 는 경로 A 가 못 읽어(top-level 만 조회) Skia 가
    //   INLINE_BLOCK_TAGS("button") → block 으로 자식(Icon/Text)을 세로로 쌓았다(CSS↔Skia 발산,
    //   2026-06-27). display 는 DOM 과 같은 `inline-flex` (ADR-923 Phase 5, 2026-09-02) — 종전
    //   `flex` 는 Direction selector 가 inline-flex 를 block 으로 표시하던 문제의 우회였고 (2026-06-27),
    //   그 표시는 Phase 4 가 패널 판정을 inner 기준(flex | inline-flex)으로 고쳐 해소했다. outer 가
    //   inline 이어야 block 부모 안에서 Button 2 개가 한 줄에 놓인다 (엔진 line box).
    //   gap 은 size 별(sizes[size].gap 4~12px)이라 여기 두지 않음.
    //   justifyContent (ADR-253): 생성 sheet 는 내용을 가운데에 둔다 (`structure.containerStyles`) —
    //   내용보다 넓은 Button (field 의 증감 버튼 · minWidth 가 남는 아이콘 Button) 의 Canvas 자식도 같다.
    containerStyles: BUTTON_INLINE_ROOT_BOX,
    variants: BUTTON_VARIANTS,
    // fontWeight 500 (사용자 결정 2026-09-29 — 버튼 500 · 링크 400): 생성 CSS 는 sizes.fontWeight 만
    //   `font-weight` 로 내보내고 (variant.textWeight 는 Canvas 전용 채널), Canvas 는 textWeight 미선언 시
    //   500 이라 두 소비자가 같은 값이 된다. 안의 Text/Label 자식은 Button 척도를 받았다 (옛 propagationRegistry — 2026-10-05 삭제).
    // minWidth 없음 (사용자 결정 2026-10-14): 2026-08-20 에 넣었던 Spectrum 1 의 "min-width =
    //   2.25 × height" 하한 (XS 45 · S 50 · M 68 · L 95 · XL 122) 을 뺐다 — 설치 S2 1.8.1 `Button.tsx`
    //   에는 min-width 가 없고, paddingX 가 짧은 라벨의 모양을 지킨다. 두 consumer 가 같이 읽던 값이라
    //   생성 CSS `min-width` 와 Canvas `styleOf` 의 min_width 가 함께 사라진다.
    // (A field's own button: its size's corner — `FIELD_BUTTON_CORNERS`; the sizes are S2's pill.)
    containerVariants: { "field-button": FIELD_BUTTON_CORNER_VARIANTS },
    // iconSize = 그 크기 글자의 행간 (ADR-295 Phase 3c — S2 Button 아이콘 `size: '1lh'`: desktop 14 · 16 · 18 · 20 · 22 는
    //   S2 아이콘 단과 같고, 터치는 글자 15 · 17 · 19 · 22 의 행간 18 · 22 · 24 · 26 — × 1.25 가 아니다).
    sizes: BUTTON_SIZES,
    structure: {
      archetype: "button",
      element: "button",
      containerStyles: BUTTON_INLINE_ROOT_BOX,
      stateStyles: {
        // (S2 `Picker.tsx` `inputButton` — `borderStyle.forcedColors: 'solid'`: a picker's trigger has
        //  no border but its fill, which forced colors take away; there it draws its edge. The padding
        //  keeps reading the fill's width — the edge is forced colors' only.)
        borderWidth: {
          ...BUTTON_BORDER_WIDTH,
          forcedColors: { isPicker: "2px" },
        },
        // (A pressed Button sinks: the inset shadow — the last branch, so it wins over a picker's ring
        //  as the sheet's `[data-pressed]` rule did. 2e-2: it was `Button.css`.)
        boxShadow: {
          isPicker: {
            default: "none",
            isInvalid: `inset 0 0 0 ${PICKER_INVALID_WIDTH}px var(--negative)`,
            isQuiet: {
              default: "none",
              isFocusVisible: `inset 0 -${PICKER_INVALID_WIDTH}px var(--accent)`,
            },
            isDisabled: "none",
          },
          isPressed: "var(--inset-shadow-sm)",
        },
        // (The border's width is the paint's; a Button draws it solid — 2e-2: it was `Button.css`.)
        borderStyle: "solid",
        forcedColorAdjust: BUTTON_FORCED_COLOR_ADJUST,
        // (S2 `Button.tsx` `outlineColor.forcedColors` — the focus ring in forced colors.)
        outlineColor: { forcedColors: "Highlight" },
        ...FOCUS_RING_STATE,
        ...BUTTON_DISABLED_STATE,
        outline: {
          isPicker: { isQuiet: "none" },
          isSearchFieldPart: {
            isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          },
        },
        outlineOffset: { isSearchFieldPart: "-4px" },
        paddingLeft: { isPicker: { isQuiet: "0" } },
        paddingRight: { isPicker: { isQuiet: "0" } },
      },
      // ADR-297 Phase 3: paint = the variant trees (generated `:where` blocks) — the class stays for
      //   the Skia child-color gate (the Builder chrome ramp is the Builder's own copy — ADR-305 `styles/widgets/utilities.css`).
      buttonBase: true,
      defaultBorder: "color",
      composition: {
        delegation: [],
        // S2 `Button.tsx` `textAlign: 'start'` (Button · LinkButton): lines that wrap start together —
        //   not at the native `<button>`'s centre, nor where an ancestor's `text-align` puts them.
        rootSelectors: { "&": { styles: { "text-align": "start" } } },
      },
    },
  },
  ButtonGroup: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_TRANSPARENT_BORDER_VARIANTS,
    // The gap between the buttons is S2's (`ButtonGroup.tsx` `buttongroup` — S 8 · M · L · XL 12; XS, not in
    //   S2, takes S's): the renderer's inline flex box and the Canvas both read it from here
    //   (`catalogButtonGroupGap`, 2e-2 — it was a code table `CATALOG_BUTTON_GROUP_GAP`).
    sizes: {
      XS: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 8,
      },
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 8,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
      XL: {
        fontSize: "{typography.text-xl}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: { height: "fit-content" },
      stateStyles: {
        opacity: { isDisabled: 0.38 },
      },
    },
  },
  Calendar: {
    originSpacing: {
      "component-calendar__months": {
        gap: 24,
      },
      // (each month's heading group stands over its grid — the header row's gap is the months')
      "component-calendar__header": {
        gap: 24,
      },
    },
    // ADR-297 Phase 3g — the day cells' selected · focus (옛 수동 `Calendar.css` · `CalendarCommon.css`).
    partStateStyles: {
      "& .react-aria-CalendarCell%": CALENDAR_CELL_STATE,
      "& .react-aria-CalendarCell%::before": CALENDAR_CELL_UNAVAILABLE,
      // ADR-344 — the today mark on a selected cell takes that cell's text role (on a negative face: `on-negative`).
      "& .react-aria-CalendarCell%::after": {
        background: {
          isToday: {
            isSelected: {
              default: "var(--fg-on-accent-fill)",
              isInvalid: "var(--fg-on-negative)",
            },
            // (S2: the dot is the day's `currentColor`.)
            isDisabled: "var(--fg-disabled)",
          },
        },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 2026-07-07 전수조사 fix: top-level containerStyles 추가 — Calendar 는 spec 삭제(ADR-912
    //   cutover) + structure.composition 부재(archetype "calendar") 라, layout 이
    //   structure.containerStyles(아래)에만 있으면 resolveContainerStylesFallback("calendar") 이
    //   경로 A(top-level rule.containerStyles)·경로 B(structure.composition) 둘 다 미도달 → {}
    //   반환 → 부모 flex-column 에서 align-items:stretch 로 Calendar 가 부모 폭 전체로 stretch
    //   (Skia 350px vs CSS .react-aria-Calendar { width: fit-content } 256px 발산).
    //   TabPanel/Tree 선례처럼 top-level containerStyles 로 승격해 경로 A 가 Skia layout 에 공급.
    //   structure.containerStyles(아래)는 dirty baseline(resolveCatalogContainerBase)용 유지 —
    //   동일값이라 baseline drift 0.
    containerStyles: CALENDAR_CONTAINER_STYLES,
    // 사용자 2026-10-13 「RAC, RSC 레퍼런스 모두 border 가 존재하지 않고 padding 도 없다」: RAC
    //   starter `.react-aria-Calendar` · S2 `calendarStyles` 둘 다 border · padding · 배경이 없다 —
    //   picker 안 달력의 여백은 Popover 의 padding (S2 `CalendarPopover` · Popover rule).
    sizes: {
      // ADR-912 단계5 step4 date-color (2026-06-16): paddingY/gap 보강 —
      //   Calendar.spec.ts 삭제 대비 generated Calendar.css(padding NNpx NNpx / gap NNpx) diff-0 유지.
      //   값은 (구) CalendarSpec.sizes 와 동일 (paddingX==paddingY, gap sm:4/md:6/lg:8).
      M: {
        paddingX: 0,
        paddingY: 0,
        gap: 24,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: 0,
        iconSize: 26,
      },
    },
    structure: CALENDAR_STRUCTURE,
  },
  CalendarGrid: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_TRANSPARENT_BORDER_VARIANTS,
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        iconSize: 26,
        gap: 0,
      },
    },
    // ADR-345 — the table's DOM look (was `CalendarCommon.css`); the box itself is the record's.
    structure: {
      archetype: "simple",
      element: "table",
      skipCSSGeneration: true,
      composition: {
        delegation: [],
        rootSelectors: CALENDAR_GRID_ROOT_SELECTORS,
      },
    },
  },
  CalendarHeader: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      // ADR-256 Phase 9: the header is a container of nodes (Button[previous] · CalendarHeading ·
      //   Button[next]) — the chevrons are the Buttons' Icon nodes (the old `inline_icon_text`
      //   leadingIcon / trailingIcon are deleted).
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        textAlign: "center",
      },
      accent: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        textAlign: "center",
      },
    },
    sizes: {
      // ADR-912 (B+icon): iconSize/gap 은 spec CALENDAR_HEADER_DIMS(sm{20,4}/md{26,6}/lg{32,8}) 동형.
      //   (Phase 9: the nav Button size reads `CALENDAR_HEADER` — manualBoxRules.ts. The calendar has no
      //   size, 2026-10-13: M is its one size.)
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 32,
        iconSize: 26,
        gap: 24,
        paddingX: 0,
      },
    },
    // 2026-07-02: CalendarHeader 는 DOM `<header>`(CalendarCommon.css: display:flex, align-items:center,
    //   Heading flex:1 center)가 이미 flex 컨테이너다. Skia inline_icon_text + DOM `<header>` 양쪽이
    //   동일 layout 을 소비하도록 flex 기본값을 structure.containerStyles baseline 으로 공급 →
    //   Style 패널 Transform/Layout 에 표시되고 편집이 양쪽 동기화(DisclosureHeader 동형). justify-content
    //   space-between = prev chevron 좌 / heading 중앙(flex:1) / next chevron 우. element="header"(시맨틱).
    //   verticalAlign:"middle" = Style 패널 Typography Vertical Align:center 기본값(dirty baseline +
    //   synthetic). Skia inline_icon_text center text 의 실제 세로 중앙 렌더는 primitive text shape 의
    //   verticalAlign:"middle" + specShapeConverter 전달로 처리(structure.containerStyles 는 Skia
    //   primitive 에 직접 안 흐름 — 패널 표시/baseline 전용).
    structure: {
      archetype: "simple",
      element: "header",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        verticalAlign: "middle",
      },
    },
  },
  // ADR-912 R6 (2026-06-15): Card 본체 S2 재설계 catalog cutover. 구 Card.spec 의 비표준
  //   `isQuiet` boolean 분기(transparent vs layer-2)를 S2 정본 variant 모델(primary/secondary/
  //   tertiary/quiet)로 흡수 — quiet = base transparent. 선택 표시는 2026-11-18 S2 대로 바탕 ·
  //   테두리 칠을 바꾸지 않고 (tertiary 테두리만 걷힘) Card 원본의 SelectionIndicator 노드 (2px
  //   gray-1000 덮개) 와 elevated 그림자가 맡는다 (사용자 「S2 대로」 — 옛 accent 바탕 · 테두리 삭제).
  //   ToggleButton variant fill 구조 동형. layout(flex/gap/padding)은 factory props.style SSOT
  //   (ADR-907 Layer B) — sizes 의 paddingX/gap 은 DOM base fallback + Skia shell 메트릭.
  Card: {
    originSpacing: {
      "component-assetcard__content": {
        columnGap: 8,
      },
    },
    // (the palette M presets' fixed section padding at every density — `catalogCardPresetSpacing`)
    presetSpacing: 16,
    // S2 quiet Card: 「Only the preview in quiet cards scales」 (`Card.tsx:510-514` · `:614`).
    partStateStyles: {
      "&% .react-aria-CardPreview": {
        willChange: { variant: { quiet: CATALOG_PRESS_WILL_CHANGE } },
        transform: {
          variant: { quiet: { isPressed: catalogPressTransform() } },
        },
        transition: { variant: { quiet: CATALOG_PRESS_TRANSITION } },
        // ADR-303 (리뷰 m4): S2 `Card.tsx:251` `preview` 스타일 (CardPreview `:609`) — quiet 는 루트가
        //   아니라 미리보기에 hover · focus · selected `elevated`.
        boxShadow: {
          variant: {
            quiet: {
              isHovered: "{shadow.md}",
              isFocusVisible: "{shadow.md}",
              isSelected: "{shadow.md}",
            },
          },
        },
      },
    },
    defaultVariant: "primary",
    defaultSize: "M",
    variants: {
      // primary — 기본 표면(구 spec 의 비-quiet 기본값 보존: layer-2/layer-1/neutral-subtle).
      primary: {
        paint: {
          backgroundColor: {
            // ADR-303 (사용자 결정 1 a): S2 `Card.tsx:94` primary `--s2-container-bg: elevated` 고정 —
            //   hover · focus · selected 는 배경 단이 아니라 그림자 (`structure.stateStyles.boxShadow`).
            default: "{color.elevated}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
      // secondary — 약한 elevation(layer-1 base). S2 secondary 대응.
      secondary: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Card.tsx:94` secondary `layer-1` 고정 (그림자는 primary 와 같다).
            default: "{color.layer-1}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
      // tertiary — outline 형(transparent base + 가시 border). S2 tertiary 대응.
      tertiary: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Card.tsx:104` tertiary · quiet `transparent` 고정.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            // ADR-303: S2 `Card.tsx:117` tertiary 테두리 `gray-100` → hover · focus `gray-200`
            //   (= `neutral-surface` · `neutral-surface-hover`, 두 모드 같은 단). S2 는 box-shadow 2px,
            //   여기는 레이아웃 테두리 1px (`border.width.thin`) — 두께 차이는 ADR-303 breakdown §6.
            default: "{color.neutral-surface}",
            isHovered: "{color.neutral-surface-hover}",
            isFocusVisible: "{color.neutral-surface-hover}",
            // (S2 tertiary `isSelected: 'none'` — its border goes; the SelectionIndicator draws.)
            isSelected: {
              default: "{color.transparent}",
            },
          },
        },
      },
      // quiet — 무배경(hover 시만 표시). 구 spec 의 isQuiet=true 흡수.
      quiet: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Card.tsx:104` tertiary · quiet `transparent` 고정.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
    },
    sizes: {
      // Direct Content and Footer own the spacing. Preview fills the inner border.
      XS: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        cardSpacing: 8,
        densitySpacing: { compact: 6, spacious: 12 },
        paddingX: 0,
        paddingY: 0,
        gap: 0,
        borderWidth: "{border.width.thin}",
        height: 0,
      },
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        cardSpacing: 12,
        densitySpacing: { compact: 8, spacious: 16 },
        paddingX: 0,
        paddingY: 0,
        gap: 0,
        borderWidth: "{border.width.thin}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.lg}",
        cardSpacing: 16,
        densitySpacing: { compact: 12, spacious: 20 },
        paddingX: 0,
        paddingY: 0,
        gap: 0,
        borderWidth: "{border.width.thin}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.xl}",
        cardSpacing: 20,
        densitySpacing: { compact: 16, spacious: 24 },
        paddingX: 0,
        paddingY: 0,
        gap: 0,
        borderWidth: "{border.width.thin}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.xl}",
        cardSpacing: 24,
        densitySpacing: { compact: 20, spacious: 28 },
        paddingX: 0,
        paddingY: 0,
        gap: 0,
        borderWidth: "{border.width.thin}",
        height: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      // 2026-06-24 잔존 catalog 이관 — RSP Card 정본(preview/content/footer 세로 스택)에 맞춰
      //   containerStyles 신설. archetype "default" base CSS 는 display:inline-flex 였는데 factory/
      //   Taffy 는 flex/column → generated CSS(Preview)↔Skia 비대칭(D3 위반)이었음. containerStyles
      //   명시로 generate-css 가 flex/column/width:100% 재생성 → CSS=Skia=factory 3자 정합.
      // overflow 는 두지 않는다 (사용자 결정 2026-11-13): `hidden` 이면 flex item 의 자동 최소 크기가
      //   0 이라, 높이가 정해진 세로 flex 부모 (Height 100% page body) 가 넘칠 때 Card 를 내용보다
      //   작게 눌렀다 (Chrome 과 Canvas 엔진 같은 규칙). 그래서 CardPreview 상단 모서리는 Card 의
      //   radius 로 잘리지 않는다 (2026-06-24 부터 root clip 이 하던 일).
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        // (S2 체크리스트 §9.3 (6-7), 사용자 결정 2026-11-24 「S2 크기별 폭」: no `100%` — a standalone
        //   card's width is its size's, `containerVariants.size`; a CardView's fills its cell.)
        // ADR-171 Phase 3 (2026-07-29): archetype base 가 생성 CSS 에만 emit 하던 값이라
        //   catalog 를 읽는 Skia 에는 안 갔다 (G2 잔존). 실효 DOM 값 그대로 이관 — 값 불변.
        alignItems: "center",
        justifyContent: "center",
        // S2 `Card.tsx` `overflow: clip` (quiet `visible` — the variant block below): the preview's
        //   corners follow the card's. `clip` is not a scroll container, so a flex item keeps its
        //   content minimum (사용자 결정 2026-11-13 — `hidden` pressed the card below its content
        //   in a Height 100% column body; the engine's `is_scrollable_overflow` agrees).
        overflow: "clip",
      },
      // ADR-223 (2026-09-18): 미지정 archetype base 가 DOM 에만 주던 cursor:pointer 를 generator 전용
      //   rootSelectors 채널에 명시 (Card 는 onPress 를 받는 상호작용 컴포넌트). user-select/transition 은 제거.
      composition: {
        rootSelectors: {
          "&": {
            styles: {
              // S2 Card `textDecoration: 'none'` — a link Card (`href` → RAC Link `<a>`) keeps its
              //   text undecorated (the UA underline would reach every line inside). The Canvas draws
              //   no decoration either.
              "text-decoration": "none",
            },
          },
        },
        // ADR-256 Phase 10 (2026-10-11): S2 Card gives its sections their arrangement and its title ·
        //   description their text (`@react-spectrum/s2/src/Card.tsx` `content` · `footer` · `title` ·
        //   `description` — the Card's `ContentContext` · `FooterContext` · `TextContext`). Content
        //   stacks its title over its description; Footer is the right-aligned action row. Title =
        //   `title` font (bold), description = `body` font; per-size sizes below (desktop scale —
        //   title-xs 12 · title-sm 14 · title 16 · title-lg 18, body-2xs 11 · body-xs 12 · body-sm 14 ·
        //   body 16).
        staticSelectors: {
          // (Its own sections only — `>`: a Content deeper in the Card (an InlineAlert's) keeps its
          //   own arrangement, as the Canvas part rules reach the Card's children only. 판독 M1.)
          "> .react-aria-Content": {
            display: "flex",
            "flex-direction": "column",
            "align-items": "stretch",
            // User 2026-12-13: Content gap is fixed across all card sizes (spacing sm = 8).
            gap: "var(--spacing-sm)",
          },
          "> .react-aria-Footer": {
            display: "flex",
            "flex-direction": "row",
            "align-items": "center",
            "justify-content": "flex-end",
            // S2 `Card.tsx:368` footer `gap: 8`.
            gap: "var(--spacing-sm)",
          },
          '.react-aria-Text[slot="title"]': { "font-weight": "700" },
          // S2 체크리스트 §9.3 (6-7): S2 ProductCard's thumbnail (`Image slot="thumbnail"` — `Card.tsx`
          //   `ProductCard` ImageContext): its corner, square at the card's size (below — S2 `size` 24 · 36 ·
          //   40 · 44 · 56, sizing numbers: touch × 1.25). Over the
          //   preview it moves up half its height (`catalogCardSection`).
          '> .react-aria-Image[slot="thumbnail"]': {
            "border-radius": "var(--radius-md)",
          },
          '.react-aria-Text[slot="description"]': { "font-weight": "400" },
        },
        sizeSelectors: {
          XS: {
            "> .react-aria-Footer": { gap: "var(--spacing-sm)" },
            '.react-aria-Text[slot="title"]': { "font-size": "12px" },
            '.react-aria-Text[slot="description"]': { "font-size": "11px" },
            '> .react-aria-Image[slot="thumbnail"]': {
              width: scaledLengthRef(24),
              height: scaledLengthRef(24),
              "border-radius": "var(--radius-sm)",
            },
          },
          S: {
            "> .react-aria-Footer": { gap: "var(--spacing-sm)" },
            '.react-aria-Text[slot="title"]': { "font-size": "12px" },
            '.react-aria-Text[slot="description"]': { "font-size": "11px" },
            '> .react-aria-Image[slot="thumbnail"]': {
              width: scaledLengthRef(36),
              height: scaledLengthRef(36),
              "border-radius": "var(--radius-sm)",
            },
          },
          M: {
            "> .react-aria-Footer": { gap: "var(--spacing-sm)" },
            '.react-aria-Text[slot="title"]': { "font-size": "14px" },
            '.react-aria-Text[slot="description"]': { "font-size": "12px" },
            '> .react-aria-Image[slot="thumbnail"]': {
              width: scaledLengthRef(40),
              height: scaledLengthRef(40),
            },
          },
          L: {
            "> .react-aria-Footer": { gap: "var(--spacing-sm)" },
            '.react-aria-Text[slot="title"]': { "font-size": "16px" },
            '.react-aria-Text[slot="description"]': { "font-size": "14px" },
            '> .react-aria-Image[slot="thumbnail"]': {
              width: scaledLengthRef(44),
              height: scaledLengthRef(44),
            },
          },
          XL: {
            "> .react-aria-Footer": { gap: "var(--spacing-sm)" },
            '.react-aria-Text[slot="title"]': { "font-size": "18px" },
            '.react-aria-Text[slot="description"]': { "font-size": "16px" },
            '> .react-aria-Image[slot="thumbnail"]': {
              width: scaledLengthRef(56),
              height: scaledLengthRef(56),
            },
          },
        },
        delegation: [],
        // S2 체크리스트 §9.3 (6-7): S2 `density` — the card spacing per size (`Card.tsx`
        //   `--card-spacing`: compact XS 6 · S 8 · M 12 · L 16 · XL 20, spacious 12 · 16 · 20 · 24 ·
        //   28; regular is the size block). A quiet card has no padding (S2 `--card-padding-x/y`
        //   quiet 0 — the spacing still places its sections · checkbox) and does not clip.
        // (They override the card's own box — its size block stays on the Canvas.)
        containerVariantsOverride: true,
        containerVariants: {
          // S2 `Card.tsx` `width` per size (a standalone card — XS 112 · S 192 · M 240 · L 320 ·
          //   XL 400 — sizing numbers: touch × 1.25, `scaledLengthRef`); in a CardView it fills its cell (`isCardView: 'full'` — `catalogCardSection`).
          size: {
            XS: { styles: { width: scaledLengthRef(112) } },
            S: { styles: { width: scaledLengthRef(192) } },
            M: { styles: { width: scaledLengthRef(240) } },
            L: { styles: { width: scaledLengthRef(320) } },
            XL: { styles: { width: scaledLengthRef(400) } },
          },
          variant: {
            quiet: { styles: { overflow: "visible" } },
          },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // (ADR-297 Phase 3b: the interactive pointer — was `rootSelectors["&"]`, after the state blocks)
        cursor: { default: "pointer", isDisabled: "not-allowed" },
        // S2 `Card.tsx:464` — a pressable card (link · CardView item) presses; a quiet card's preview
        //   presses instead (`partStateStyles`). A standalone `div` card has no press (S2 too).
        willChange: {
          default: CATALOG_PRESS_WILL_CHANGE,
          variant: { quiet: "auto" },
        },
        transform: {
          isPressed: {
            default: catalogPressTransform(),
            variant: { quiet: "none" },
          },
        },
        transition: CATALOG_PRESS_TRANSITION,
        // ADR-303 (사용자 결정 1 a): S2 `Card.tsx:111` — `emphasized` (= `{shadow.sm}`) → hover · focus ·
        //   selected `elevated` (= `{shadow.md}`); tertiary 는 테두리 (paint), quiet 는 CardPreview 그림자.
        boxShadow: {
          default: "{shadow.sm}",
          isHovered: "{shadow.md}",
          isFocusVisible: "{shadow.md}",
          isSelected: "{shadow.md}",
          variant: { tertiary: "none", quiet: "none" },
        },
      },
    },
  },
  Content: {
    defaultSize: "M",
    variants: {},
    sizes: SLOT_SECTION_SIZES,
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        // ADR-171 Phase 6 2b: CardPreview 와 같은 사유 — archetype base 의 center 를 덮는다.
        alignItems: "stretch",
        width: "100%",
        // (ADR-256 Phase 10: its gap is its owner's — the Card rule's `sizeSelectors`.)
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  // ADR-320: FilterBar · FilterChip (`rule/filterBar.ts`).
  FilterBar: FILTER_BAR_RULE,
  FilterChip: FILTER_CHIP_RULE,
  // ADR-318: Resizable 분할창 (`rule/resizable.ts`).
  ResizablePanelGroup: RESIZABLE_PANEL_GROUP_RULE,
  ResizablePanel: RESIZABLE_PANEL_RULE,
  ResizableHandle: RESIZABLE_HANDLE_RULE,
  // ADR-323 Phase 2: Timeline · TimelineItem (`rule/timeline.ts`).
  EventCalendar: EVENT_CALENDAR_RULE,
  // ADR-334: the Gantt root (`rule/gantt.ts`).
  Gantt: GANTT_RULE,
  EventCalendarView: EVENT_CALENDAR_VIEW_RULE,
  EventCalendarEvent: EVENT_CALENDAR_EVENT_RULE,
  Timeline: TIMELINE_RULE,
  TimelineItem: TIMELINE_ITEM_RULE,
  // ADR-321: StepList · Step (`rule/stepList.ts`).
  StepList: STEP_LIST_RULE,
  Step: STEP_RULE,
  // ADR-321 Phase 3: Stepper · StepPanel (결정 2).
  Stepper: STEPPER_RULE,
  StepPanel: STEP_PANEL_RULE,
  // ADR-321 Phase 4: Rating (`rule/rating.ts`).
  Rating: RATING_RULE,
  Footer: {
    defaultSize: "M",
    variants: {},
    sizes: SLOT_SECTION_SIZES,
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        width: "100%",
        // Card owns alignment, gap and section padding.
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  CardPreview: {
    defaultSize: "M",
    variants: {},
    sizes: SLOT_SECTION_SIZES,
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        // ADR-171 Phase 6 2b: alignItems 는 archetype "simple" base 가 생성 CSS 에만 center 를
        //   emit 하던 값이라 catalog(=Skia)에는 없었다 — 2a 로 CSS 채널이 열리자 DOM center ↔
        //   Skia stretch 잠재 발산이 됐다. 채널이 끊겨 있던 동안의 두 소비자 실효값(stretch)을
        //   명시해 base 를 덮는다. Phase 3 이 Card 본체에 한 처방과 동형.
        alignItems: "stretch",
        width: "100%",
        // origin 인라인에서 이관 (3자 대조: 인라인 = 실효 DOM = 이 값)
        overflow: "hidden",
        // height: "fit-content" 는 **이관 불가** — 생성기 `emitContainerStyles` allowlist 에
        //   `height` 키가 없어 DOM 에 안 실린다(ADR-171 은 Generator 스키마를 확장하지 않는다).
        //   catalog 에 두면 Skia 만 받아 역방향 발산이 되므로 인라인에 남긴다.
      },
      // S2 체크리스트 §9.3 (6-7): S2 `preview` `borderRadius: {isQuiet: borderRadius}` — a quiet
      //   card does not clip, its preview takes the card's corner (the derived `cardRadius` — the
      //   card's size radius, `presence.ts` `catalogCardSection`).
      composition: {
        containerVariantsOverride: true,
        containerVariants: {
          "card-radius": {
            sm: { styles: { "border-radius": "var(--radius-sm)" } },
            md: { styles: { "border-radius": "var(--radius-md)" } },
            lg: { styles: { "border-radius": "var(--radius-lg)" } },
            xl: { styles: { "border-radius": "var(--radius-xl)" } },
          },
        },
        delegation: [],
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  CardView: {
    defaultVariant: "primary",
    defaultSize: "M",
    variants: {
      // S2 1.8.0 값 정렬 (2026-10-10): primary · secondary · tertiary · quiet — view 상자는
      //   전부 투명 (S2 CardView 는 variant 를 안의 Card 로 전달한다 — resolver 가 채운다).
      primary: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      secondary: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      tertiary: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      quiet: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      XS: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: undefined,
      stateStyles: {
        opacity: { isDisabled: 0.38 },
      },
      // S2 체크리스트 §9.1 (2026-11-24) — S2 CardView's space between its cards: `layoutOptions`
      //   `minSpace` per size × `density` (regular XS 8 · S 12 · M 16 · L 20 · XL 24, compact one step
      //   less, spacious one more). The origin template no longer authors its gap.
      composition: {
        delegation: [],
        containerVariants: {
          size: {
            XS: { styles: { gap: "var(--spacing-sm)" } },
            S: { styles: { gap: "var(--spacing-md)" } },
            M: { styles: { gap: "var(--spacing-lg)" } },
            L: { styles: { gap: "20px" } },
            XL: { styles: { gap: "var(--spacing-xl)" } },
          },
          density: {
            compact: {
              nested: [
                { selector: '&[data-size="XS"]', styles: { gap: "6px" } },
                {
                  selector: '&[data-size="S"]',
                  styles: { gap: "var(--spacing-sm)" },
                },
                {
                  selector: '&[data-size="M"]',
                  styles: { gap: "var(--spacing-md)" },
                },
                {
                  selector: '&[data-size="L"]',
                  styles: { gap: "var(--spacing-lg)" },
                },
                { selector: '&[data-size="XL"]', styles: { gap: "20px" } },
              ],
            },
            spacious: {
              nested: [
                {
                  selector: '&[data-size="XS"]',
                  styles: { gap: "var(--spacing-md)" },
                },
                {
                  selector: '&[data-size="S"]',
                  styles: { gap: "var(--spacing-lg)" },
                },
                { selector: '&[data-size="M"]', styles: { gap: "20px" } },
                {
                  selector: '&[data-size="L"]',
                  styles: { gap: "var(--spacing-xl)" },
                },
                { selector: '&[data-size="XL"]', styles: { gap: "28px" } },
              ],
            },
          },
        },
      },
    },
  },
  Checkbox: {
    contrastFace: "container",
    // ADR-297 Phase 3g — the indicator box's states (옛 수동 `Checkbox.css` — specificity 순서를 트리 순서로:
    //   selected < invalid < disabled < pressed < selected·pressed < invalid·pressed). RAC 는 상태를 CheckboxButton
    //   (`label`) 에 싣는다. 선택 색은 root 의 `--selected-color` (emphasized 가 정한다 — 수동 sheet).
    partStateStyles: {
      "& .react-aria-CheckboxButton% .checkbox":
        toggleBoxPart(CHECKBOX_BOX_STATE),
      "& .react-aria-CheckboxButton% .checkbox svg": {
        strokeDashoffset: { isSelected: 44, isIndeterminate: 44 },
        visibility: {
          default: "hidden",
          isSelected: "visible",
          isIndeterminate: "visible",
        },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-912 단계 5 step 2: replace-primitive(checkbox indicator) measurement 를 generic
    //   (buildCatalogShapes) 으로 전환하기 위해 label fontWeight 를 rule variant 에 명시한다.
    //   Checkbox.spec.render.shapes 의 label text 는 fontWeight 미emit(→ 측정 fallback 400)
    //   이고 실제 label(자식 Label element)도 400 이므로, generic 측정의 fallback 500 과의
    //   drift 를 차단하려면 variant.textWeight=400 이 필요하다 (Badge 는 spec/generic 둘 다 500
    //   이라 불필요 — Checkbox/Radio/Switch 만 명시). textWeight 는 ComponentRuleVariant 필드.
    variants: {
      default: {
        paint: {
          backgroundColor: CHECKBOX_BOX_STATE.background,
          borderColor: CHECKBOX_BOX_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
      emphasized: {
        paint: {
          backgroundColor: CHECKBOX_BOX_STATE.background,
          borderColor: CHECKBOX_BOX_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
    },
    sizes: {
      // ADR-912 단계5 step4 toggle-indicator 그룹 (2026-06-16): Checkbox.spec 삭제 대비 gap/paddingX/
      //   paddingY 보강 (Checkbox.css size 별 gap 6/8/10 + padding 0px 0px 정합). indicator(boxSize/
      //   boxRadius)는 generated CSS 미emit(수동/React) → rule 불요.
      // indicator 채널 배선 + xl (2026-08-21, design-data 감사 §1-3): Skia `checkbox` primitive 는
      //   size.indicator.{boxSize,boxRadius} 를 읽으나 catalog 부재로 전 size 20px 고정이었다
      //   (DOM Checkbox.css --cb-box-size 16/20/24 와 비대칭).
      // ADR-295 Phase 3c-2b: 상자 = S2 `controlSize('sm')` 14 · 16 · 18 · 20 (토큰 — 터치 × 1.25) · 모서리
      //   4 · 4 · 5 · 5 (`CHECKBOX_RADIUS` — DOM 은 `CHECKBOX_INDICATOR_SELECTORS`).
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          boxSize: "{size.height-sm.S}",
          boxRadius: CHECKBOX_RADIUS.S,
        },
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          boxSize: "{size.height-sm.M}",
          boxRadius: CHECKBOX_RADIUS.M,
        },
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          boxSize: "{size.height-sm.L}",
          boxRadius: CHECKBOX_RADIUS.L,
        },
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-xl--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          boxSize: "{size.height-sm.XL}",
          boxRadius: CHECKBOX_RADIUS.XL,
        },
      },
    },
    // ADR-256 Phase 3 (2026-10-08): 레퍼런스 `CheckboxField > CheckboxButton (indicator + 글자) + Description +
    //   FieldError`. 이 rule 의 요소는 RAC `CheckboxField` (`div`) — 누르는 자리 · 도움말 · 오류를 세로로 둔다
    //   (size 의 gap 이 그 사이). indicator · 글자의 행 (종전 이 요소의 inline-flex 행 · size 별 gap) 은
    //   `.react-aria-CheckboxButton` 블록으로 옮겼다 — 같은 gap 값 (`--cb-button-gap`, sizes 파생). focus 표시는
    //   RAC 가 `data-focus-visible` 을 주는 CheckboxButton 의 것.
    structure: {
      archetype: "toggle-indicator",
      element: "div",
      // (A box taller than its content keeps the row vertically centered, as the old row's
      //   `align-items: center` did — `justify-content` on the column.)
      containerStyles: {
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
      },
      stateStyles: {
        cursor: { isDisabled: "not-allowed" },
        // (2e-2 — it was `Checkbox.css`: the box paints its own colours, forced colors hand them back; a
        //  disabled field's own colour — the label's is its button's.)
        forcedColorAdjust: { default: "none", forcedColors: "auto" },
        color: { isDisabled: "{color.disabled-content}" },
      },
      composition: {
        staticSelectors: {
          // (S2 `alignItems: baseline` + `CenterBaseline` — the indicator on the first line: rows from the
          //  top, the indicator's top margin in `toggleFieldLayout`, 2026-11-15.)
          ".react-aria-CheckboxButton": {
            display: "inline-flex",
            "align-items": "flex-start",
            gap: "var(--cb-button-gap)",
          },
        },
        rootSelectors: {
          ...CHECKBOX_INDICATOR_SELECTORS,
          // (2e-2 — what `Checkbox.css` gave a catalog Checkbox, DOM only: the positioned one-line root, the
          //  box's solid 2px edge · centred row · 200ms transition, the mark's stroke. The box's size and
          //  radius are the entries above, its colours and the mark's visibility the states.)
          "&": {
            styles: { position: "relative", "white-space": "nowrap" },
          },
          "& .react-aria-CheckboxButton .checkbox": {
            styles: {
              display: "flex",
              "align-items": "center",
              "justify-content": "center",
              "flex-shrink": "0",
              "border-style": "solid",
              "border-width": "var(--border-width-thick)",
              transition: "all 0.2s ease",
            },
          },
          "& .react-aria-CheckboxButton .checkbox svg": {
            styles: {
              fill: "none",
              stroke: "var(--checkmark-color)",
              transition: "all 0.2s ease",
            },
          },
        },
        delegation: [
          {
            // 행 gap — 크기별 gap 을 root 에 `--cb-button-gap` 으로 (sizes 파생, `variables: "auto"`).
            childSelector: ".react-aria-CheckboxButton",
            prefix: "cb-button",
            variables: "auto",
            autoKeys: ["gap"],
          },
          // (S2 field grid — help text start · distance, indicator on the first line: `toggleLayout.ts`.)
          ...toggleFieldLayout("cb", ".checkbox", "field", {
            groupItem: true,
          }),
        ],
      },
    },
  },
  CheckboxGroup: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: TOGGLE_GROUP_VARIANTS,
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS root `gap: Npx`
      //   재생성용 (CheckboxGroup.spec.sizes 미러). 자식 .checkbox-items gap 은 composition
      //   containerVariants.size 의 --cb-items-gap 별도 경로. padding 미emit(ownsContainerBox).
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 8,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 16,
      },
      // xl (2026-08-21, design-data 감사 §1-3): Checkbox xl 채택 동반 — RadioGroup xl(gap 20) 미러.
      XL: {
        fontSize: "{typography.text-xl}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 20,
      },
    },
    // ADR-912 단계5 step4 (2026-06-17): CheckboxGroup.spec.composition.containerVariants 의
    //   label-position:side Skia 복구 — spec 삭제(91c2be0dd) 시 resolveActiveContainerVariants 가
    //   spec-only 라 side variant(flex-direction:row) 가 Skia layout 에서 회귀했다(side variant
    //   test FAIL). catalog fallback 메커니즘 + 본 필드로 복구. CSS 변수(--cb-items-gap)/orientation
    //   nested 는 DOM generated CSS 전용(Skia 무관)이라 이관 제외 — Skia 가 읽는 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      // S2는 그룹 전체를 흐리게 하지 않는다. 상태 색상은 각 부품이 소비한다.
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        // (2e-2 — it was the manual sheet's `[data-checkbox-size] .react-aria-Checkbox`: the group's size gives its
        //  items' text step. DOM only — the Canvas reads each item's own size.)
        sizeSelectors: {
          S: {
            ".react-aria-Checkbox": {
              "font-size": "var(--catalog-token-text-sm)",
              "line-height": "var(--catalog-token-text-xs--line-height)",
            },
          },
          M: {
            ".react-aria-Checkbox": {
              "font-size": "var(--catalog-token-text-base)",
              "line-height": "var(--catalog-token-text-sm--line-height)",
            },
          },
          L: {
            ".react-aria-Checkbox": {
              "font-size": "var(--catalog-token-text-lg)",
              "line-height": "var(--catalog-token-text-base--line-height)",
            },
          },
          XL: {
            ".react-aria-Checkbox": {
              "font-size": "var(--catalog-token-text-xl)",
              "line-height": "var(--catalog-token-text-lg--line-height)",
            },
          },
        },
        containerStyles: {
          color: "var(--fg)",
          "--cb-items-gap": toggleItemsGap("M"),
        },
        containerVariants: {
          size: toggleItemsGapSizes("--cb-items-gap"),
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          // S2 labelAlign (2026-10-09): the side label column's text alignment — the label's
          //   `text-align: var(--form-label-align, start)` above reads it (as the fields' block).
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
          orientation: {
            vertical: {
              nested: [
                {
                  selector: ".checkbox-items",
                  styles: {
                    display: "flex",
                    "flex-direction": "column",
                    gap: "var(--cb-items-gap)",
                  },
                },
              ],
            },
            horizontal: {
              nested: [
                {
                  selector: ".checkbox-items",
                  styles: {
                    display: "flex",
                    "flex-direction": "row",
                    "align-items": "center",
                    // (S2 가로: `flexWrap: 'wrap'` — 좁으면 다음 줄로, 줄 사이 `rowGap: '--field-gap'` (세로와
                    //  같은 --cb-items-gap), 항목 사이 `columnGap: 16` — 크기와 무관.)
                    "flex-wrap": "wrap",
                    "row-gap": "var(--cb-items-gap)",
                    "column-gap": "var(--spacing-lg)",
                  },
                },
              ],
            },
          },
        },
        delegation: [],
      },
    },
  },
  Code: {
    defaultVariant: "default",
    defaultSize: "S",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-pressed}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        // The code font (Monoplex KR — a file of this repository, the face both consumers load) at weight 400; the
        //   Canvas draws this family (`buildCatalogShapes` reads `visual.fontFamily`), the DOM the root selector's.
        fontFamily: CODE_FONT_STACK,

        textWeight: 400,
      },
    },
    sizes: {
      XS: {
        paddingX: 4,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.xs}",
        height: 18,
      },
      S: {
        paddingX: 6,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.sm}",
        height: 22,
      },
      M: {
        paddingX: 8,
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.sm}",
        height: 26,
      },
      L: {
        paddingX: 10,
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.md}",
        height: 32,
      },
    },
    structure: {
      archetype: "simple",
      element: "code",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      // The element is `<code>`: the DOM draws the variant's code font (not the browser's monospace) at the
      //   variant's weight — what the Canvas draws; a glyph the code font lacks (kana · Han) takes the default
      //   family in both (`catalogCssFontFamily` — the Canvas's fallback chain), not an OS font.
      composition: {
        delegation: [],
        rootSelectors: {
          "&": {
            styles: {
              "font-family": catalogCssFontFamily(CODE_FONT_STACK),
              "font-weight": "400",
            },
          },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  // ADR-258 Phase 2: the area is RAC's gradient (`color_area_fill` — the Canvas paints the same
  //   layers, `colorAreaGradient`); the rule paints no box of its own. The box · disabled paint are the
  //   former manual `ColorArea.css` values (사용자 결정 2 — 지금 값 그대로).
  ColorArea: {
    defaultSize: "M",
    variants: {},
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        height: scaled(192),
        iconSize: 14,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        height: scaled(192),
        iconSize: 18,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.lg}",
        height: scaled(192),
        iconSize: 22,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // (RAC 의 상태 표시는 rootSelectors 가 정본 — 기본 ring · disabled opacity 없음.)
      skipStateStyles: true,
      composition: {
        delegation: [],
        // S2 ColorArea `size: 192` · `minSize: 64` (`ColorArea.tsx` — 정사각, size 축 없음, ADR-295 Phase 3c-3c — 전 100% × 180).
        containerStyles: {
          width: scaledLengthRef(192),
          height: scaledLengthRef(192),
          "min-width": scaledLengthRef(64),
          "min-height": scaledLengthRef(64),
          "border-radius": "var(--radius-md)",
          "flex-shrink": "0",
          contain: "layout style",
          "touch-action": "none",
        },
        rootSelectors: {
          "&[data-disabled] .react-aria-ColorThumb": {
            styles: {
              background: "var(--bg-disabled) !important",
              "border-color": "var(--border-disabled)",
            },
          },
        },
      },
      stateStyles: {
        // ADR-297 Phase 3c (was `rootSelectors["&[data-disabled]"]` — the Canvas reads it too, `colorControlParts`)
        background: { isDisabled: "var(--bg-disabled) !important" },
      },
    },
  },
  ColorField: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // gap = S2 `--field-gap` (높이 − 행간) / 2 · fontSize = S2 field 글자 (XS 2xs … XL lg — ADR-295 Phase 3c-3b
    //   ③ 까지 한 단 위였다, 3c-3c 에서 S2 로).
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
      //   재생성용 (ColorField.spec.sizes 미러). padding 은 composition.layout=flex-column root
      //   ownsContainerBox → 미emit 이라 보강 불요(gap 만).
      XS: {
        fontSize: "{typography.text-2xs}",
        borderRadius: "{radius.sm}",
        height: 0,
        gap: centerPadding("XS"),
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: controlRadiusToken("S"),
        height: 0,
        gap: centerPadding("S"),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: controlRadiusToken("M"),
        height: 0,
        gap: centerPadding("M"),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: controlRadiusToken("L"),
        height: 0,
        gap: centerPadding("L"),
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: controlRadiusToken("XL"),
        height: 0,
        gap: centerPadding("XL"),
      },
    },
    // ADR-913 후속 fix (2026-06-19): label-position:side 를 grid → flex-row 로 통일 (DateField/
    //   TimeField/TextField/NumberField/SearchField/TextArea 동형). field family side SSOT 일원화
    //   (generate-css.ts STRUCTURE_META 도 동시 flex-row 전환). Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: undefined,
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        // ADR-259 Phase 2: the S2 prefix in the control Group (`FIELD_PREFIX_*`).
        staticSelectors: { ...FIELD_PREFIX_STATIC },
        sizeSelectors: { ...FIELD_PREFIX_SIZES },
        // layout:flex-column (2026-10-07, 사용자 지시 「ColorField 레퍼런스에 맞춰」): RSP · RAC 의
        //   ColorField 는 라벨 위 · 입력칸 · 도움말 아래 (TextField 와 같은 field 배치). 2026-06-23 의
        //   flex-row 는 Label · hex 입력 · ColorSwatch 를 한 줄에 두는 옛 factory 모양이었고, 지금
        //   template 에는 ColorSwatch 가 없다 (Label · Input · Description · FieldError).
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          width: "100%",
          color: "var(--fg)",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        // (2026-10-25 사용자 요청 「colorfield (origin) - input 의 maxWidth 12 → auto」: 입력칸의 size 별
        //   최대 폭 (`--cf-input-max-width` 9 · 10 · 12 · 14 · 16ch delegation) 을 뺐다 — Input 은 field 폭을 채운다.)
        delegation: [],
      },
    },
  },
  ColorPicker: {
    defaultVariant: "default",
    defaultSize: "M",
    // RAC ColorPicker 는 자기 요소가 없다 (자식에게 색 context 만 준다 — react-aria.adobe.com
    //   ColorPicker). composition 의 DOM shell 도 상자를 그리지 않는다 (`ColorPicker.css` —
    //   `background: none; border: none`). 종전 variant 칠 (바탕 base · layer-2 + 테두리) 은
    //   Canvas 만 그려 1px 테두리가 Preview 와 갈렸다 (2026-10-12) → 세 variant 모두 투명.
    //   variant 이름은 남긴다 — S2 · RAC 에 없는 `variant` 의 존폐는 조사 §4.2 F 묶음 결정.
    variants: UNPAINTED_TRANSPARENT_BORDER_VARIANTS,
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.md}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
    },
  },
  // ADR-258 Phase 2: RAC's reference tree `ColorSlider > Label + SliderOutput + SliderTrack >
  //   ColorThumb` — the grid (label · output over the track) and the track's box are this rule's (the
  //   former manual `ColorSlider.css` values, 사용자 결정 2); the track's gradient is RAC's
  //   (`color_slider_track` on the Canvas). The rule paints no box of its own.
  ColorSlider: {
    defaultSize: "M",
    variants: {},
    containerStyles: {
      display: "grid",
      gridTemplateAreas: '"label output" "track track"',
      gridTemplateColumns: "1fr auto",
      width: scaledLengthRef(192),
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 4,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 4,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 4,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // (RAC 의 상태 표시는 rootSelectors 가 정본 — 기본 ring · disabled opacity 없음.)
      skipStateStyles: true,
      composition: {
        delegation: [],
        containerStyles: {
          display: "grid",
          "grid-template-areas": '"label output" "track track"',
          "grid-template-columns": "1fr auto",
          gap: "var(--spacing-xs)",
          width: scaledLengthRef(192),
          contain: "layout style",
        },
        staticSelectors: {
          ".react-aria-Label": { "grid-area": "label" },
          ".react-aria-SliderOutput": { "grid-area": "output" },
          ".react-aria-SliderTrack": { "grid-area": "track" },
        },
        // (`[data-orientation]` on both: the track's own sheet sizes it per `data-size` — these
        //  win by the attribute.) S2 `ColorSlider.tsx`: 가로 폭 · 세로 높이 192, 트랙 두께 24 — 모두 `size()`
        //  (터치 × 1.25) → `scaled`. 최대 폭은 없다 (전 300). 폭은 위 containerStyles (orientation 을 적지
        //  않은 노드도 가로다 — 변형 블록은 prop 이 있어야 Canvas 가 고른다), 세로는 폭을 풀고 (S2 block) 높이만.
        containerVariants: {
          orientation: {
            horizontal: {
              nested: [
                {
                  selector: ".react-aria-SliderTrack",
                  styles: {
                    width: "100%",
                    height: scaledLengthRef(24),
                    "border-radius": "var(--radius-md)",
                    "touch-action": "none",
                  },
                },
              ],
            },
            vertical: {
              styles: {
                width: "auto",
                height: scaledLengthRef(192),
                display: "block",
              },
              nested: [
                {
                  selector: ".react-aria-Label",
                  styles: { display: "none" },
                },
                {
                  selector: ".react-aria-SliderOutput",
                  styles: { display: "none" },
                },
                {
                  selector: ".react-aria-SliderTrack",
                  styles: {
                    width: scaledLengthRef(24),
                    height: "100%",
                    "border-radius": "var(--radius-md)",
                  },
                },
              ],
            },
          },
        },
        // The thumb sits on the track's middle across it (RAC places it along); the disabled paint.
        rootSelectors: {
          '&[data-orientation="horizontal"] .react-aria-ColorThumb': {
            styles: { top: "50%" },
          },
          '&[data-orientation="vertical"] .react-aria-ColorThumb': {
            styles: { left: "50%" },
          },
          // (S2 ColorSlider: the track is the 'disabled' color, not dimmed — over the SliderTrack rule's
          //  0.38 for a Slider.)
          "&[data-disabled] .react-aria-SliderTrack": {
            styles: {
              background: "var(--bg-disabled) !important",
              opacity: "1",
            },
          },
          "&[data-disabled] .react-aria-ColorThumb": {
            styles: {
              background: "var(--bg-disabled) !important",
              "border-color": "var(--border-disabled)",
            },
          },
        },
      },
    },
  },
  ColorSwatch: {
    defaultVariant: "default",
    defaultSize: "M",
    // S2 1.8.0 ColorSwatch `rounding` (2026-10-10): default → sm · none → 0 · full → 원 (S2 ColorSwatch.tsx
    //   borderRadius) — base (size 블록) 는 S2 기본 `default` 의 {radius.sm} (ADR-295 후속 2026-10-31, 전
    //   {radius.full}). Canvas 가 읽는 top-level 변형이다
    //   (`rulePaint.ts` containerVariantPaint); DOM 은 수동 `ColorSwatch.css` 의 `[data-rounding]`
    //   블록이 같은 값을 적는다. structure.composition 에 두면 `catalogSizeAxisSkip` 의
    //   ownsContainerBox 가 뒤집혀 per-size height 공급이 끊긴다 (live 실측 2×2 — CheckboxGroup
    //   의 top-level 선례와 같은 배치).
    containerVariants: {
      rounding: {
        default: { styles: { "border-radius": "var(--radius-sm)" } },
        none: { styles: { "border-radius": "0" } },
        full: { styles: { "border-radius": "var(--radius-full)" } },
      },
    },
    variants: {
      default: {
        // The border is S2's 1px `gray-1000/42` over the color (2026-11-18 — `colorHandle.ts`
        //   `CATALOG_COLOR_SWATCH_BORDER`: Canvas `color_swatch` · DOM inline), so the rule's own is
        //   transparent. A picker's selection is S2's `div` (ColorSwatchPicker — was this rule's
        //   `isSelected` accent border, which no consumer showed).
        paint: {
          backgroundColor: {
            default: "{color.base}",
            isHovered: "{color.layer-2}",
            isPressed: "{color.layer-1}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
    },
    sizes: {
      // ADR-295 후속: 상자 = S2 `ColorSwatch.tsx` `size` (XS 16 · S 24 · M 32 · L 40 — rem × `--s2-scale`, 터치 × 1.25) → `scaled`.
      // 모서리 = S2 `rounding` 기본 `default` 의 sm (ADR-295 후속 2026-10-31 — 전에는 2026-06-22 reference 의 원형
      //   {radius.full}). `rounding: full` 은 변형 블록이 원으로 (Skia 는 `min(w,h)/2` clamp).
      XS: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        height: scaled(16),
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        height: scaled(24),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.sm}",
        height: scaled(32),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.sm}",
        height: scaled(40),
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
      // Preview ColorSwatchPicker 항목 틀 = swatch 상자 (2026-09-25 Preview 확인). RAC `ColorSwatchPickerItem` 은 block
      //   div 이고 swatch 는 inline-flex 라 줄 상자 (line-height 24 + baseline 아래 여백) 가 생겨 항목이 28 → 35 로 커졌다
      //   — picker 줄바꿈 2 행이 Canvas 보다 7px 아래. flex 로 두면 swatch 가 flex item 이 되어 줄 상자가 없다 (origin style 의
      //   `display: inline-flex` 인라인도 blockify). Canvas 는 swatch 를 picker 의 직접 자식으로 쌓는다 (항목 틀 없음).
      composition: {
        delegation: [],
        externalStyles: [
          {
            selector:
              ".react-aria-ColorSwatchPicker > .react-aria-ColorSwatchPickerItem",
            styles: { display: "flex" },
          },
        ],
      },
    },
  },
  ColorSwatchPicker: {
    // S2 체크리스트 §9.1 (2026-11-24) — S2 `ColorSwatchPicker` box: `flex` · `wrap`, gap by `density`
    //   (compact `space(2)` · regular 4 · spacious `space(6)`). The origin template no longer authors
    //   its gap (an authored value would win over the rule — both consumers read these blocks).
    containerStyles: {
      display: "flex",
      flexWrap: "wrap",
      gap: "var(--spacing-xs)",
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexWrap: "wrap",
        gap: "var(--spacing-xs)",
      },
      composition: {
        delegation: [],
        containerVariants: {
          density: {
            compact: { styles: { gap: "var(--spacing-2xs)" } },
            spacious: { styles: { gap: "6px" } },
          },
        },
      },
    },
    // ADR-297 Phase 3g — the swatch items' focus ring (옛 수동 `ColorSwatchPicker.css` — 생성 sheet 가 없는
    //   rule 이라 상태 블록만 담은 `generated/ColorSwatchPicker.css`). The selected ring is S2's `div`
    //   (2026-11-18 — was this rule's `::after`): `delegatedDom` `swatchSelectionRing` · Canvas
    //   `color_swatch`, values `colorHandle.ts`.
    partStateStyles: {
      "& .react-aria-ColorSwatchPickerItem%": {
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-offset)" },
        // (S2 has no `isDisabled` here — was the manual sheet's, which the Canvas could not read.)
        opacity: { isDisabled: 0.2 },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_ALPHA0_VARIANTS,
    sizes: {
      XS: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        height: 0,
        iconSize: scaled(16),
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.md}",
        height: 0,
        iconSize: scaled(24),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: 0,
        iconSize: scaled(32),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.xl}",
        height: 0,
        iconSize: scaled(40),
      },
    },
  },
  // ADR-258 Phase 2: the handle of a ColorArea · ColorSlider · ColorWheel (RAC ColorThumb) — its
  //   color is RAC's (the displayed color, inline). Its box is S2 `ColorHandle` (2026-11-18 — was the
  //   former manual sheets' 4px `--bg-inset` ring + `shadow-sm`): 16 (focus 32), a 2px white border,
  //   a 1px `black/42` outline, no shadow; disabled = S2 'disabled' background · border (the
  //   controls' `rootSelectors` — was gray at 0.5). The inner ring · checkerboard are `runtime/colorHandle.ts`.
  //   The Canvas reads the same declarations (`catalogColorThumbRing` → `color_thumb`).
  ColorThumb: {
    defaultSize: "M",
    variants: {},
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
        height: scaled(16),
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // (RAC 의 상태 표시는 rootSelectors 가 정본 — 기본 ring · disabled opacity 없음.)
      skipStateStyles: true,
      composition: {
        delegation: [],
        containerStyles: {
          border: "2px solid var(--color-white)",
          outline: "1px solid rgb(0 0 0 / 0.42)",
          width: scaledLengthRef(16),
          height: scaledLengthRef(16),
          "border-radius": "50%",
          "box-sizing": "border-box",
          "will-change": "transform",
        },
        rootSelectors: {},
      },
      stateStyles: {
        // ADR-297 Phase 3c — the keyboard-focused thumb grows (was `rootSelectors["&[data-focus-visible]"]`)
        width: { isFocusVisible: "{length.size.unit*32/1}" },
        height: { isFocusVisible: "{length.size.unit*32/1}" },
      },
    },
  },
  // ADR-258 Phase 2: RAC's reference tree `ColorWheel > ColorWheelTrack + ColorThumb` — the ring is
  //   the ColorWheelTrack (RAC's conic sweep, `color_wheel_track` on the Canvas). The rule paints no
  //   box of its own; the disabled paint is the former manual `ColorWheel.css` values.
  ColorWheel: {
    defaultSize: "M",
    variants: {},
    // S2 1.8.0 ColorWheel `size` (2026-10-10): 지름은 숫자 prop 하나다 (S2 — size enum 아님).
    //   size 블록의 height 는 content-fit(0) 으로 두고, 지름 기본 192 · 고리 24 (S2) 와 175 floor 는
    //   `catalogColorWheelDiameter` (resolveCatalogRuleCanvasBox.ts) 가 Canvas (`styleOf`) · DOM
    //   (`domBinding` RAC outerRadius/innerRadius + 상자 width/height) 양쪽에 공급한다.
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.full}",
        height: 0,
        iconSize: 14,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
        height: 0,
        iconSize: 18,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.full}",
        height: 0,
        iconSize: 22,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // (RAC 의 상태 표시는 rootSelectors 가 정본 — 기본 ring · disabled opacity 없음.)
      skipStateStyles: true,
      composition: {
        delegation: [],
        // (The box is the diameter square — `domBinding` inline · `styleOf`.)
        containerStyles: {},
        rootSelectors: {
          "&[data-disabled] .react-aria-ColorWheelTrack": {
            styles: { background: "var(--bg-disabled) !important" },
          },
          "&[data-disabled] .react-aria-ColorThumb": {
            styles: {
              background: "var(--bg-disabled) !important",
              "border-color": "var(--border-disabled)",
            },
          },
          // S2 ColorWheel's inner border `div` (`outlineStyle.isDisabled: none`).
          "&[data-disabled] .color-wheel-inner-ring": {
            styles: { display: "none" },
          },
        },
      },
    },
  },
  // ADR-258 Phase 2: a ColorWheel's ring (RAC ColorWheelTrack — RAC sizes · paints · clips it).
  ColorWheelTrack: {
    defaultSize: "M",
    variants: {},
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        height: 0,
      },
    },
  },
  ComboBox: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // ADR-912 단계5 step4 (2026-06-17): ComboBoxSpec.spec 삭제 대비 — generate-css virtual emit 이
    //   base/size block 의 `gap: Npx` 를 byte-identical 재현하려면 gap 필수(Select 동형). paddingY 는
    //   미보충 (2026-11-13 — padding · 배치는 상자 Group 의 기본값 `fieldPrefix.ts` `catalogFieldBoxStyle`).
    sizes: withFieldBox(PICKER_SIZES, ...FIELD_BOX_COMBO),
    // ADR-913 slice 2 (2026-06-18): label-position:side Skia 복구 — DateField/TimeField 동형
    //   (flex-direction:row). ADR-912 단계5 step4 누락분(measure gap[4]). generated
    //   ComboBox.css:326-329 side 블록과 byte-identical. Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        // ADR-259 Phase 2: the S2 prefix in the control Group (`FIELD_PREFIX_*`).
        staticSelectors: { ...FIELD_PREFIX_STATIC },
        sizeSelectors: { ...FIELD_PREFIX_SIZES },
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
          color: "var(--fg)",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        externalStyles: [
          {
            // The reference's picker popover has no padding of its own (RAC `.combobox-popover`
            //   `padding: 0` · S2 `<Popover padding="none">`): the list's padding is the inset. It
            //   beats the Popover size's padding (`[data-size]`); (The Builder document no longer
            //   loads this sheet — ADR-305; `[data-catalog-id]` scopes it to document nodes.)
            selector:
              '.react-aria-Popover[data-trigger="ComboBox"][data-catalog-id]',
            styles: { padding: "0" },
          },
          {
            selector: '.react-aria-Popover[data-trigger="ComboBox"]',
            styles: {
              width: "var(--trigger-width)",
              "max-width": "none",
              "max-height": "300px",
              overflow: "auto",
              "box-sizing": "border-box",
              contain: "layout style",
            },
            nested: [
              {
                selector: ".react-aria-ListBox",
                styles: {
                  border: "none",
                  background: "transparent",
                  "max-height": "none",
                  "min-height": "24px",
                },
              },
            ],
          },
        ],
        // S2 ComboBox (2026-11-13, 사용자 「ComboBox 는 NumberField 처럼 S2 구조로 — margin 없이」): the
        //   control Group is the field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`, the Input rule's box
        //   on `.react-aria-FieldBox`, end padding `height × 3/16 − border` — `fieldPrefix.ts` `boxEnd`),
        //   the value an instance of the Input origin with its box laid down filling the row, and the
        //   button a FieldButton instance inside the box: the S2 `inputButton` square
        //   (`{size.field-button.<S>}` — S 16 · M 20 · L 24 · XL 32). The room before it is the box's gap 4
        //   — the Input has no end padding (사용자 2026-11-13), not a margin.
        delegation: [
          {
            childSelector: ".react-aria-Button",
            prefix: "combo-btn",
            bridges: {
              flex: "0 0 auto",
            },
          },
        ],
      },
    },
  },
  DateField: {
    // ADR-912 단계5 step4 (2026-06-17): DateField.spec.ts 삭제 — gap 은 base/size block byte-identical
    //   (composition flex-column → CSSGenerator size.gap emit), intrinsicHeight 는 layout-only
    //   (CSS 미emit, utils.ts calculateContentHeight datefield 분기가 resolveSkiaRule read-through).
    defaultSize: "M",
    // (2026-11-09: the TextField root's color tree — a disabled field's Label takes the disabled color
    //   (Canvas `catalogToggleButtonGlyphOwner` · DOM inherit), not a dim.)
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("S"),
        intrinsicHeight: 32,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("M"),
        intrinsicHeight: 40,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("L"),
        intrinsicHeight: 48,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("XL"),
        intrinsicHeight: 62,
      },
    },
    // ADR-912 단계5 step4 (2026-06-17): DateField.spec.composition.containerVariants 의
    //   label-position:side Skia 복구 — spec 삭제 회귀. DatePicker/TimeField 동형
    //   (flex-direction:row). resolveActiveContainerVariants 가 spec→catalog fallback 으로 읽음.
    //   Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        // (2026-11-09: no disabled dim — S2 fields paint disabled colors (the box part · Label), as TextField.
        //   No root ring either — S2 rings the box (`FieldGroup`), and RAC DatePicker · DateRangePicker set the
        //   root's `data-focus-visible` with `within: true`, so a root ring outlined the whole field.)
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [
          // S2 (2026-11-14 사용자 「DateField · TimeField 도 S2 구조 패턴으로」): the control Group is the
          //   field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`, the Input rule's box on
          //   `.react-aria-FieldBox`, `edge-to-text` both sides), the DateInput in it lays its box down
          //   (`CATALOG_FIELD_BOX_INPUT_STYLE`). The field places the box: its width and per-size minimum.
          {
            childSelector: ".react-aria-Group",
            prefix: "df-input",
            variables: {
              XS: {
                "--df-input-min-width": "100px",
              },
              S: {
                "--df-input-min-width": "120px",
              },
              M: {
                "--df-input-min-width": "150px",
              },
              L: {
                "--df-input-min-width": "180px",
              },
              XL: {
                "--df-input-min-width": "220px",
              },
            },
            bridges: {
              width: "100%",
              "min-width": "var(--df-input-min-width)",
            },
          },
        ],
      },
    },
  },
  DateInput: {
    defaultVariant: "default",
    defaultSize: "M",
    // (2026-11-09) S2 DateField draws its box with the same `FieldGroup` as TextField
    //   (`@react-spectrum/s2` src/DateField.tsx · Field.tsx `fieldGroupStyles`) — the Input rule's paint.
    variants: FIELD_INPUT_VARIANTS,
    // ADR-253: DateInput 은 날짜 field 의 입력 상자 부품이다 (DateField · TimeField · DatePicker 가 그 원본의
    //   instance 를 쓴다). 크기 단계는 Input rule 과 같다 — 한 form 안의 입력 상자가 같은 높이 · padding ·
    //   모서리를 갖는다. 높이는 내용 (줄 높이 + padding + border) 이다.
    sizes: {
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        borderRadius: "{radius.xs}",
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.XS}",
        paddingX: ofHeight(3, 8),
        paddingY: 1,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: controlRadiusToken("S"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 2,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: controlRadiusToken("M"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.M}",
        paddingX: ofHeight(3, 8),
        paddingY: 5,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: controlRadiusToken("L"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.L}",
        paddingX: ofHeight(3, 8),
        paddingY: 8,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: controlRadiusToken("XL"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.XL}",
        paddingX: ofHeight(3, 8),
        paddingY: 11,
      },
    },
    // 자기 stylesheet (ADR-253): 상자 · 크기 단계 · 상태 (hover · focus-within · invalid · disabled) 와 그 안의
    //   RAC 조각 (`DateSegment`) 을 이 rule 이 그린다. 부모 rule 은 배치만 한다. 상태 표시는 Input 과 같다
    //   (hover 는 테두리색, focus-within 은 진한 테두리색 — S2 `FieldGroup`).
    structure: {
      archetype: "input-base",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        opacity: { isDisabled: 1 },
        cursor: { isDisabled: "not-allowed" },
        pointerEvents: { isDisabled: "none" },
        // ADR-297 Phase 3c — the box's own states (was `rootSelectors` `&[data-*]`). Order = priority: hover,
        //   invalid, then focus (invalid wins inside it), quiet last. (3h — S2 `field`: invalid beats hover; the
        //   old sheet let hover win by specificity, 0-4-0 over 0-2-0. 사용자 결정 2 · breakdown §6.1 #6.)
        // (2026-11-09: the Input rule's S2 `FieldGroup` states — focus within darkens the border; the
        //   keyboard ring is `FOCUS_RING_STATE`. Was: an accent 2px outline over a 1px `--border` box.)
        background: { isQuiet: "transparent" },
        borderColor: { ...FIELD_INPUT_BORDER_STATES, isQuiet: "transparent" },
        boxShadow: { isQuiet: "none" },
        borderRadius: { isQuiet: "0" },
        borderBottom: { isQuiet: "1px solid var(--neutral-outline)" },
        borderBottomColor: { isQuiet: FIELD_INPUT_BORDER },
      },
      composition: {
        rootSelectors: {
          "&": {
            styles: {
              "white-space": "nowrap",
              "forced-color-adjust": "none",
              transition: "border-color 200ms ease, color 200ms ease",
            },
          },
        },
        delegation: [
          // RAC 조각: 글자 크기 · 줄 높이는 DateInput 의 것을 상속한다.
          // (S2 `DateField.tsx` `dateSegment` — paddingX 2 · 구두점 0 · paddingY 2. S2 의 조각은 block 안 inline
          //  span 이라 위아래 padding 이 focus 바탕만 키우고 줄 자리는 그대로다 — 여기 조각은 inline-flex 의
          //  flex item 이라 `margin-block` 음수로 같은 자리를 둔다. Canvas 는 가로 여백만 읽는다.)
          {
            childSelector: ".react-aria-DateSegment",
            bridges: {
              padding: "2px 2px",
              "margin-block": "-2px",
              border: "none",
              background: "transparent",
              height: "auto",
              "font-variant-numeric": "tabular-nums",
              "text-align": "end",
              color: "var(--fg)",
              "border-radius": "var(--radius-xs)",
              transition: "all 150ms ease",
            },
            states: {
              '[data-type="literal"]': {
                padding: "2px 0",
              },
              "[data-placeholder]": {
                color: "var(--fg-muted)",
                opacity: "0.6",
              },
              ":focus": {
                color: "var(--fg)",
                background: "var(--accent-subtle)",
                outline: "none",
                "border-radius": "var(--radius-xs)",
                "caret-color": "transparent",
              },
              // (S2 `DateField.tsx` `dateSegment` has no invalid color — the field's edge and icon show it.)
              // (2026-11-23: the DateInput rule's `isDisabled` text — `{color.disabled-content}`, the
              //  Canvas's color; a `color-mix` of `--fg` drew it darker on the DOM only — 174 vs 198.)
              // (After `[data-placeholder]`: an empty segment keeps the disabled color whole, S2.)
              "[data-disabled]": {
                color: "var(--fg-disabled)",
                opacity: "1",
                cursor: "not-allowed",
              },
            },
          },
        ],
      },
    },
  },
  DatePicker: {
    originSpacing: {
      "component-datepicker__dialog": {
        paddingTop: 24,
        paddingRight: 16,
        paddingBottom: 24,
        paddingLeft: 16,
      },
      "component-datepicker__time": {
        gap: 16,
      },
    },
    defaultSize: "M",
    // (2026-11-09: the TextField root's color tree — a disabled field's Label takes the disabled color
    //   (Canvas `catalogToggleButtonGlyphOwner` · DOM inherit), not a dim.)
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // ADR-912 단계5 step4 (2026-06-17): gap 보강 — spec.sizes(DATE_PICKER_SIZES) 의 gap 을 rule 로 이관
    //   (DatePicker.spec 삭제 시 virtual STRUCTURE_META 가 rule.sizes 에서 gap emit). Calendar/Section 동일 패턴.
    // height 키 제거 (2026-06-23): DatePicker 는 컨테이너(Label 행 + gap + 입력 box[Group>DateInput]
    //   + Calendar)라 height 는 자식 합산 auto(md=54) 여야 한다 — CSS preview 동일(.react-aria-DatePicker
    //   height 미지정 → 54). 기존 height(30) 는 입력 box height 인 척하던 잘못된 결합으로, 입력 box height 는
    //   입력 box (field 의 control Group, 옛 SelectTrigger — ADR-256 Phase 6b) 안 부품의 높이로 정해진다. Select/ComboBox/NumberField/SearchField 가 TRACK_HEIGHT_TYPES 로 패널 height 축 제외된 것과 동형.
    sizes: withFieldBox(DATE_PICKER_SIZES, ...FIELD_BOX_DATE_PICKER),
    // ADR-912 단계5 step4 (2026-06-17): DatePicker.spec.composition.containerVariants 의
    //   label-position:side Skia 복구 — spec 삭제(daaae6b82) 회귀. TagGroup/Checkbox 동형
    //   (flex-direction:row, Group 보정은 datepicker 분기 별도). Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        // (2026-11-09: no disabled dim — S2 fields paint disabled colors (the box part · Label), as TextField.
        //   No root ring either — S2 rings the box (`FieldGroup`), and RAC DatePicker · DateRangePicker set the
        //   root's `data-focus-visible` with `within: true`, so a root ring outlined the whole field.)
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
          color: "var(--fg)",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        externalStyles: [
          {
            selector: '.react-aria-Popover[data-trigger="DatePicker"]',
            styles: {
              width: "fit-content",
              "max-width": "unset",
            },
            nested: [
              {
                // The picker's Popover holds its calendar in a Dialog (S2 1.8.2 `CalendarPopover`, 2026-11-18
                //   — the Popover unpadded, the Dialog's 24 · 16 are template values): the Popover is the
                //   frame, the calendar's own box stays off.
                selector: ".react-aria-Calendar",
                styles: {
                  background: "transparent",
                  border: "none",
                  padding: "0",
                },
              },
            ],
          },
          {
            selector: ".react-aria-DatePicker-time-field",
            styles: {
              width: "100%",
            },
          },
        ],
        delegation: [
          // S2 DatePicker (2026-11-13, 사용자 「DatePicker 는 DateRangePicker 에서 구분 글자 · 둘째 DateInput 만
          //   뺀 것」): the control Group is the field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`, the
          //   Input rule's box on `.react-aria-FieldBox`, its end padding · gap `fieldPrefix.ts` `boxEnd`),
          //   the DateInput an instance with its box laid down (`CATALOG_FIELD_BOX_INPUT_STYLE` — both
          //   consumers, as an Input's) filling the row, the button a
          //   FieldButton instance inside the box — no margins: the box's gap is the room before it (the
          //   input has no end padding — 사용자 2026-11-13).
          {
            childSelector: ".react-aria-Group",
            // (S2 `FieldGroup` `shouldTurnOffFocusRing`: while the calendar Button has focus the box is
            //   neither focus-within (dark border) nor focus-visible (ring) — the Button rings itself. The
            //   Input sheet's `FieldBox` state blocks draw the rest; these restore its rest look.)
            states: {
              "[data-focus-within]:has(.react-aria-Button[data-focused])": {
                "border-color": "var(--neutral-outline)",
              },
              "[data-focus-within][data-invalid]:has(.react-aria-Button[data-focused])":
                {
                  "border-color": "var(--selection-negative)",
                },
              "[data-focus-visible]:has(.react-aria-Button[data-focused])": {
                outline: "none",
              },
            },
          },
          {
            childSelector: ".react-aria-Button",
            prefix: "dp-btn",
            bridges: {
              flex: "0 0 auto",
            },
          },
        ],
      },
    },
  },
  DateRangePicker: {
    originSpacing: {
      "component-daterangepicker__dialog": {
        paddingTop: 24,
        paddingRight: 16,
        paddingBottom: 24,
        paddingLeft: 16,
      },
      "component-daterangepicker__time": {
        gap: 16,
        marginTop: 24,
      },
    },
    defaultSize: "M",
    // (2026-11-09: the TextField root's color tree — a disabled field's Label takes the disabled color
    //   (Canvas `catalogToggleButtonGlyphOwner` · DOM inherit), not a dim.)
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // ADR-912 단계5 step4 (2026-06-17): gap 보강 — spec.sizes(DATE_PICKER_SIZES 공유) 의 gap 이관 (DatePicker 동일).
    // height 키 제거 (2026-06-23): DatePicker 동형 — 컨테이너 height 는 자식 합산 auto, 입력 box height 는
    //   control Group 안 부품의 높이. 상세는 DatePicker entry 주석 참조.
    sizes: withFieldBox(DATE_PICKER_SIZES, ...FIELD_BOX_DATE_RANGE),
    // ADR-913 slice 2 (2026-06-18): label-position:side Skia 복구 — DatePicker 동형
    //   (flex-direction:row). DatePicker entry 는 containerVariants 보유하나 DateRangePicker 누락
    //   (measure gap[9]/gap[10] — 두 컴포넌트 rule 비대칭). generated DateRangePicker.css:370-373
    //   side 블록과 byte-identical. Skia sideMode 트리거 styles 만 — quiet nested(.react-aria-Group)
    //   는 DOM generated CSS 전용 제외.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        // (2026-11-09: no disabled dim — S2 fields paint disabled colors (the box part · Label), as TextField.
        //   No root ring either — S2 rings the box (`FieldGroup`), and RAC DatePicker · DateRangePicker set the
        //   root's `data-focus-visible` with `within: true`, so a root ring outlined the whole field.)
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
          color: "var(--fg)",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        externalStyles: [
          {
            selector: '.react-aria-Popover[data-trigger="DateRangePicker"]',
            styles: {
              width: "fit-content",
              "max-width": "unset",
            },
            nested: [
              {
                // The picker's Popover holds its calendar in a Dialog (S2 1.8.2 `CalendarPopover`, 2026-11-18
                //   — the Popover unpadded, the Dialog's 24 · 16 are template values): the Popover is the
                //   frame, the calendar's own box stays off.
                selector: ".react-aria-RangeCalendar",
                styles: {
                  background: "transparent",
                  border: "none",
                  padding: "0",
                },
              },
            ],
          },
          {
            selector: ".react-aria-DateRangePicker-start-time",
            styles: {
              width: "100%",
            },
          },
          {
            selector: ".react-aria-DateRangePicker-end-time",
            styles: {
              width: "100%",
            },
          },
        ],
        delegation: [
          // S2 DateRangePicker (2026-11-14, 사용자 「DateRangePicker 를 DatePicker 와 같은 방식으로」): the
          //   control Group is the field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`, the Input rule's box
          //   on `.react-aria-FieldBox`, its end padding · gap `fieldPrefix.ts` `boxEnd`), the two DateInputs
          //   instances with their box laid down (`CATALOG_FIELD_BOX_INPUT_STYLE` — the start one keeps its
          //   content width, the end one fills the row), the button a FieldButton instance inside the box —
          //   no margins: the room between the parts is the box's gap (the inputs have no end padding).
          {
            childSelector: ".react-aria-Group",
            // (S2 `FieldGroup` `shouldTurnOffFocusRing`: while the calendar Button has focus the box is
            //   neither focus-within (dark border) nor focus-visible (ring) — the Button rings itself. The
            //   Input sheet's `FieldBox` state blocks draw the rest; these restore its rest look.)
            states: {
              "[data-focus-within]:has(.react-aria-Button[data-focused])": {
                "border-color": "var(--neutral-outline)",
              },
              "[data-focus-within][data-invalid]:has(.react-aria-Button[data-focused])":
                {
                  "border-color": "var(--selection-negative)",
                },
              "[data-focus-visible]:has(.react-aria-Button[data-focused])": {
                outline: "none",
              },
            },
          },
          // start 와 end 사이의 구분자 (Text 노드 — 색은 template 자리가 적는다). 글자 크기는 field 크기의 것.
          {
            childSelector: ".react-aria-Group > .react-aria-Text",
            prefix: "drp-dash",
            variables: {
              XS: { "--drp-dash-font-size": "var(--text-2xs)" },
              S: { "--drp-dash-font-size": "var(--text-xs)" },
              M: { "--drp-dash-font-size": "var(--text-sm)" },
              L: { "--drp-dash-font-size": "var(--text-base)" },
              XL: { "--drp-dash-font-size": "var(--text-lg)" },
            },
            bridges: {
              flex: "0 0 auto",
              width: "auto",
              // S2 `DateRangePicker.tsx:175` `paddingX: 2`.
              padding: "0 2px",
              "font-size": "var(--drp-dash-font-size)",
            },
          },
          // 버튼은 FieldButton 원본의 instance — Group 의 끝에 놓인다 (크기별 정사각형).
          {
            childSelector: ".react-aria-Button",
            prefix: "drp-btn",
            bridges: {
              flex: "0 0 auto",
            },
          },
        ],
      },
    },
  },
  Description: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-151 B22 잔여 (2026-07-16): Text 동형 — generated CSS base `width: 100%` 를
    //   layout 이 미소비 (flex 부모에서 fit-content 80 vs CSS 350 실측). layout
    //   fallback 채널(top-level)로 공급. CSS 는 기존 규칙 그대로 — generated CSS diff 0.
    containerStyles: {
      width: "100%",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral-subdued}",
            isDisabled: "{color.disabled-content}",
          },
        },

        // ADR-912 위험군 해소 (선행-6 field/form Description catalog 등록, 2026-06-04):
        //   spec render.shapes 기본 fontWeight=400(Description.spec.ts:111-116, fwRaw 미지정 시 400)
        //   → variant.textWeight=400 명시. 누락 시 catalog 가 default weight 로 drift. Label(600) 과 달리
        //   Description 은 보조 설명 텍스트라 normal weight 400 이 정본.
        textWeight: 400,
      },
    },
    sizes: HELP_TEXT_SIZES,
    structure: {
      archetype: "text",
      element: "span",
      containerStyles: {
        display: "block",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  // ADR-256 G5: RAC DialogTrigger has no element — `display: contents` (MenuTrigger 의 주석).
  PreviewTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  SheetOverlay: {
    defaultSize: "M",
    variants: {},
    sizes: SHEET_LAYER_SIZES,
    structure: {
      archetype: "container",
      element: "div",
      // S2 체크리스트 §4.1 (2026-11-22, 사용자 결정 「S2 값 그대로」): 닫힐 때 S2 Modal · ModalOverlay 처럼
      //   130ms 동안 투명해진다 (`Modal.tsx` — 둘 다 `isExiting` opacity 0 · 130). RAC 는 닫을 때 overlay
      //   요소 자신의 애니메이션만 기다려 (`useExitAnimation` — `ref.current.getAnimations()`) 자식
      //   backdrop 의 fade 는 시작 전에 지워지므로, 닫힘 fade 는 overlay 에 둔다. DOM 전환이라 Canvas 는
      //   읽지 않는다 (열린 상태만 그림). 열린 overlay 의 배치는 inline (`sheetLayout.ts`).
      composition: {
        delegation: [],
        rootSelectors: {
          "&": { styles: { transition: "opacity 130ms" } },
          "&[data-exiting]": { styles: { opacity: "0" } },
        },
      },
      containerStyles: {
        display: "flex",
        flexDirection: "column",
      },
    },
  },
  SheetBackdrop: {
    defaultSize: "M",
    variants: {
      default: {
        paint: { backgroundColor: { default: "{color.overlay-backdrop}" } },
      },
    },
    defaultVariant: "default",
    sizes: SHEET_LAYER_SIZES,
    structure: {
      archetype: "container",
      element: "div",
      // S2 체크리스트 §4.1 (2026-11-22, 사용자 결정 「S2 값 그대로」): S2 `ModalOverlay` 의 fade in —
      //   `opacity` 250ms (`Modal.tsx` `modalOverlayStyles`), RAC 가 여는 동안 주는 `data-entering` 에서.
      //   닫힘 130 은 SheetOverlay 가 맡는다 (RAC 가 자식의 닫힘 애니메이션을 기다리지 않음). DOM 전환이라
      //   Canvas 는 읽지 않는다 (열린 상태만 그림).
      composition: {
        delegation: [],
        rootSelectors: {
          "&": { styles: { transition: "opacity 250ms" } },
          "&[data-entering]": { styles: { opacity: "0" } },
        },
      },
      containerStyles: {
        display: "flex",
        flexDirection: "column",
      },
    },
  },
  Sheet: {
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 에 Sheet 가 없다 — 같은 계열 Modal (`Modal.tsx:145` layer-2 · 그림자 없음).
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: 16,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      composition: {
        rootSelectors: SHEET_HANDLE_SELECTORS,
        delegation: [],
      },
      containerStyles: {
        // Sheet 본체가 Dialog의 Modal과 같은 elevation을 소유한다.
        display: "flex",
        flexDirection: "column",
        // S2 Modal `size` M (기본) 480 — S 400 · M 480 (`Modal.tsx`, 사용자 결정 2026-11-22 「S2 값 그대로」) —
        //   a sizing number: touch × 1.25.
        width: scaledLengthRef(480),
        maxWidth: "100%",
        maxHeight: "90%",
        overflow: "hidden",
      },
    },
    defaultVariant: "default",
  },
  SheetContent: {
    originSpacing: {
      "component-appheader--navigation__phone-menu__content": {
        paddingTop: 16,
        paddingRight: 8,
        paddingBottom: 16,
        paddingLeft: 8,
      },
      "component-appheader--search__phone-menu__content": {
        paddingTop: 16,
        paddingRight: 8,
        paddingBottom: 16,
        paddingLeft: 8,
      },
    },
    defaultSize: "M",
    variants: {},
    sizes: {
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        // S2 Dialog 의 안쪽 여백 32 (header · content · footer 의 paddingX · 위 · 아래 — `Dialog.tsx`),
        //   제목 ↔ 본문 16 (header `marginBottom`) — 사용자 결정 2026-11-22 「S2 값 그대로」.
        paddingX: 32,
        paddingY: 32,
        gap: 16,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        overflow: "auto",
        outline: "none",
      },
      // (the Sheet has no S2 counterpart — its footer ButtonGroup stands at the end as a Dialog's does,
      //  as far under the content as the template's 16 put it)
      composition: {
        delegation: [],
        staticSelectors: {
          "> .react-aria-ButtonGroup": {
            "margin-left": "auto",
            "margin-top": "var(--spacing-lg)",
          },
        },
      },
    },
  },
  SheetTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  DialogTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  // ADR-259 Phase 3: S2 ContextualHelp is RAC DialogTrigger — no element (`display: contents`, as
  //   DialogTrigger). Its trigger is S2's quiet icon-only ActionButton (S2 마이그레이션 2026-11-18 —
  //   the ActionButton rule's square, XS · S by `size`), its Popover `Popover > frame (268 · 24)`.
  ContextualHelp: {
    defaultSize: "XS",
    variants: {},
    sizes: {
      XS: {
        height: 0,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
      },
      S: {
        height: 0,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
      },
    },
    structure: WRAPPER_STRUCTURE,
  },
  Dialog: {
    originSpacing: {
      "column-filter__dialog": {
        paddingX: 16,
        paddingY: 16,
      },
      "component-dialog__actions-region": {
        columnGap: 8,
      },
      "component-customdialog__body": {
        rowGap: 8,
      },
      "component-fullscreendialog__dialog": {
        gap: 32,
      },
      "component-fullscreendialog__header": {
        columnGap: 24,
        rowGap: 8,
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 Dialog 는 자기 배경이 없고 Modal · Popover 의 layer-2 위에 놓인다 — 같은 층.
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    // 모서리 16px — size 무관 (2026-10-30 사용자 「dialog · popover 의 border-radius: size 상관없이 16px」).
    sizes: {
      // S2 대조 (2026-11-24 사용자 「dialog · alert dialog · custom dialog · fullscreen dialog … padding 값이
      //   일정하지가 않다」): S2 의 Dialog 여백은 size 와 무관하다 — `Dialog.tsx` header · content · footer 의
      //   시작 · 끝 32 · 위 12 + 20 · 아래 32, `CustomDialog.tsx` · `FullscreenDialog.tsx` padding 32 (`sm` 이상 —
      //   S2 의 좁은 화면 24 는 두지 않는다: 사용자 결정 2026-11-24 「breakpoint 방식으로 충분」 — mobile 층에
      //   작성). size 는 Modal 폭만 고른다 (`Modal.tsx`). 제목 ↔ 본문 16 = header `marginBottom`.
      //   전에는 옛 RAC starter `Dialog.css` 40 을 기준으로 크기마다 16 ~ 56 이었다.
      XS: {
        paddingX: 32,
        paddingY: 32,
        gap: 16,
        fontSize: "{typography.text-sm}",
        borderRadius: 16,
        height: 0,
      },
      S: {
        paddingX: 32,
        paddingY: 32,
        gap: 16,
        fontSize: "{typography.text-base}",
        borderRadius: 16,
        height: 0,
      },
      M: {
        paddingX: 32,
        paddingY: 32,
        gap: 16,
        fontSize: "{typography.text-base}",
        borderRadius: 16,
        height: 0,
      },
      L: {
        paddingX: 32,
        paddingY: 32,
        gap: 16,
        fontSize: "{typography.text-lg}",
        borderRadius: 16,
        height: 0,
      },
      XL: {
        paddingX: 32,
        paddingY: 32,
        gap: 16,
        fontSize: "{typography.text-xl}",
        borderRadius: 16,
        height: 0,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // ADR-171 Phase 1 (2026-07-29): 수동 `overlays.css` 의 실효값을 catalog 로 이관.
      //   generated CSS root 는 overflow 미선언이었고 실효는 `auto` 였다 — 값 자체는 불변.
      // 기본 폭 400 · 상한 100% (2026-09-27 사용자 판정 "400px 로 복원"). `45bf29ae3` 가 `width: 100%` 로 바꿨으나
      //   Canvas 의 부모 DialogTrigger 는 `width: fit-content` 라 100% 가 풀리지 않아 본문이 min-content (156) 로
      //   찌그러졌고, DOM 은 Modal (폭 없음 · max-width min(500px, 90vw)) shrink-to-fit 이라 두 렌더러 폭이 갈렸다.
      //   고정 폭이면 두 부모 모두에서 400 — `maxWidth` 는 좁은 Modal (90vw) 에서 넘치지 않게.
      // 2026-10-25 사용자 요청 「Dialog 의 width 를 400 → 310」: Library page 를 잠금 해제한 mobile 에서
      //   Dialog 원본 복사본 (400) 이 카드 안쪽 폭 (310) 을 넘었다.
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        width: "310px",
        maxWidth: "100%",
        overflow: "auto",
        // (the dismissible Dialog's close button stands against the Dialog's box — below)
        position: "relative",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      // S2 Dialog `isDismissible` (2026-11-18): S2 `CloseButton` — control M, 12 from the top and end
      //   edges (S2 header `paddingTop` · `paddingEnd`), round, transparent · hover · press gray-200
      //   (`neutral-surface-hover`), the cross 12 in the Dialog's text color. Canvas =
      //   `ruleShapes.ts` `catalogDialogChromeShapes` (the resting glyph), DOM = `components/Dialog.tsx`.
      composition: {
        delegation: [],
        // S2 Dialog footer row (`Dialog.tsx` — `paddingTop: 32` over the ButtonGroup): content → buttons
        //   32 = the Dialog's gap 16 + this 16. Its own ButtonGroup only (`>` — a FullscreenDialog's sits in
        //   its header row; a dismissible Dialog hides it). It stands at the end by its own margin
        //   (S2 `buttonGroup` — `marginStart: auto`), not by aligning its buttons.
        staticSelectors: {
          "> .react-aria-ButtonGroup": {
            "margin-top": "var(--spacing-lg)",
            "margin-left": "auto",
          },
        },
        // S2 CustomDialog `padding: none` (S2 체크리스트 §9.3, 2026-11-23) — `dialogStyle` padding 0.
        sizeSelectors: DIALOG_SIZE_SELECTORS,
        containerVariantsOverride: true,
        containerVariants: {
          padding: { none: { styles: { padding: "0" } } },
        },
        rootSelectors: {
          ...DIALOG_ROOT_SELECTORS,
          "& > .dialog-close-button": {
            styles: {
              position: "absolute",
              top: "12px",
              right: "12px",
              display: "inline-flex",
              "align-items": "center",
              "justify-content": "center",
              width: "var(--catalog-token-size-height-M)",
              height: "var(--catalog-token-size-height-M)",
              padding: "0",
              border: "none",
              "border-radius": "var(--radius-full)",
              background: "transparent",
              color: "inherit",
              outline: "none",
              transition: `background-color 130ms ease-in-out, ${CATALOG_PRESS_TRANSITION}`,
              "will-change": CATALOG_PRESS_WILL_CHANGE,
            },
          },
          "& > .dialog-close-button[data-pressed]": {
            styles: { transform: catalogPressTransform() },
          },
          "& > .dialog-close-button svg": {
            styles: { width: "12px", height: "12px" },
          },
          "& > .dialog-close-button:is([data-hovered], [data-pressed], [data-focus-visible])":
            {
              styles: { background: "var(--neutral-surface-hover)" },
            },
          "& > .dialog-close-button[data-focus-visible]": {
            styles: {
              outline: "var(--focus-ring-width) solid var(--focus-ring)",
              "outline-offset": "var(--focus-ring-offset)",
            },
          },
        },
      },
    },
  },
  Disclosure: {
    defaultSize: "M",
    variants: {},
    // 테두리 (S2 1.8.0 Disclosure, 2026-10-10 사용자 결정 「S2 처럼 기본 Disclosure 에 위아래 테두리」): 위 · 아래
    //   1px (`composition.containerStyles` 의 `border-top` · `border-bottom`, S2 `gray-200`), quiet 와
    //   Accordion 안의 마지막이 아닌 항목의 아래는 없다 (`rootSelectors`). sizes 에 borderWidth 를 두지
    //   않는다 — `[data-size]` 의 `border-width` 가 위아래 테두리를 덮는다. Canvas 는 같은 선언을
    //   `catalogDisclosureBorders` 로 읽어 레이아웃 (변별 border) 과 칠 (`strokeWidths`) 에 쓴다.
    //   루트 모서리는 없다 (S2 — 둥근 모서리면 위아래 선 양 끝이 휜다).
    // 2026-11-24 S2 대조: the size font is the title's — S2 `DisclosureTitle` `title-sm` · `title` ·
    //   `title-lg` · `title-xl` (14 · 16 · 18 · 20, line height `ui`), bold; the panel's words are S2
    //   `body` (16) at every size (`.react-aria-DisclosurePanel > div`).
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-xl}",
        lineHeight: "{typography.text-xl--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    // ADR-912 후속 (2026-06-25): Disclosure generated CSS 는 spec 삭제(4a703828c) 후 virtual emit
    //   대상에서 빠져(structure 부재) stale 고아 파일로 방치 → DOM(stale leaf CSS) ↔ Skia(rule shell)
    //   ↔ 레퍼런스(starter) 3경로 발산. structure 추가로 generate-css buildVirtualSpecs 의 virtual
    //   spec 재생성 대상에 편입 → catalog rule SSOT 단일 소스로 3경로 동시 구동.
    //   레퍼런스 정합(RAC starter upstream `Disclosure.css`):
    //   루트=블록 컨테이너(padding 0), 헤더 버튼=flex+font-weight 600+hover bg, chevron rotate,
    //   패널 콘텐츠 div padding. composition.containerStyles 보유 → compositionOwnsContainerBox=true
    //   로 sizes.padding/height 의 컨테이너 leaf emit skip(이전 inline-flex+center+padding 발산 해소).
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "block",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        // (S2 `Disclosure.tsx`: a disabled one dims nothing — its trigger takes the disabled color, below.)
        ...BUTTON_DISABLED_STATE,
        // ADR-297 Phase 3c — quiet: no top · bottom border; in a group only the last keeps its bottom border
        //   (S2 `isInGroup` · `:last-child`). The Canvas reads the same tree (`catalogDisclosureBorders`).
        borderTopWidth: { isQuiet: "0" },
        borderBottomWidth: { isQuiet: "0", inGroup: "0" },
      },
      composition: {
        containerStyles: {
          display: "block",
          "border-top": "1px solid var(--border)",
          "border-bottom": "1px solid var(--border)",
        },
        // S2 `isQuiet` 는 위아래 테두리를 없애고, Accordion 안에서는 마지막 항목만 아래 테두리를
        //   남긴다 (S2 `isInGroup` · `:last-child`). `data-in-group` 은 Accordion 안의 Disclosure 에
        //   DOM 이 붙인다 (RAC 그룹 context 가 닿는 깊이 — `catalogAccordionOf`).
        rootSelectors: {
          // S2 `panelStyles`: the panel's height eases between closed and open (RAC writes
          //   `--disclosure-panel-height` while it moves); none with reduced motion. (Canvas draws
          //   the settled state — no part reads this selector.)
          "& .react-aria-DisclosurePanel": {
            styles: {
              height: "var(--disclosure-panel-height, auto)",
              overflow: "clip",
              transition: "height 150ms cubic-bezier(0.45, 0, 0.4, 1)",
            },
            reducedMotion: { transition: "none" },
          },
        },
        // S2 density · quiet (2026-10-10): trigger 높이 = S2 `minHeight` (size × density — S 18/24/32 ·
        //   M 24/32/40 · L 32/40/48) — `min-height` 와, 한 줄 내용 (S chevron 18 · M 줄 20 · L 줄 22 ·
        //   XL 줄 24 — 2026-11-24 제목 글자 title 단계)
        //   을 그 높이 안 가운데에 두는 세로 padding (S2 `centerPadding` — 내림, 남는 몫은 min-height).
        //   regular 는 static trigger 의 `--disclosure-trigger-*`, compact · spacious 는 아래 블록이
        //   바꾼다. quiet trigger 는 둥글다 (S2 `borderRadius.isQuiet`).
        containerVariants: {
          size: {
            S: {
              styles: {
                ...disclosureTriggerVariables("S"),
              },
            },
            M: {
              styles: {
                ...disclosureTriggerVariables("M"),
              },
            },
            L: {
              styles: {
                ...disclosureTriggerVariables("L"),
              },
            },
            XL: {
              styles: {
                ...disclosureTriggerVariables("XL"),
              },
            },
          },
          density: {
            compact: {
              nested: [
                {
                  selector: ".react-aria-Button[slot='trigger']",
                  styles: {
                    "min-height": "var(--disclosure-trigger-h-compact)",
                    "padding-left":
                      "var(--disclosure-trigger-inset-compact, var(--spacing-md))",
                    "padding-right":
                      "var(--disclosure-trigger-px-compact, var(--spacing-md))",
                    gap: "var(--disclosure-trigger-inset-compact, var(--spacing-xs))",
                    "padding-top": "var(--disclosure-trigger-py-compact)",
                    "padding-bottom": "var(--disclosure-trigger-py-compact)",
                  },
                },
              ],
            },
            spacious: {
              nested: [
                {
                  selector: ".react-aria-Button[slot='trigger']",
                  styles: {
                    "min-height": "var(--disclosure-trigger-h-spacious)",
                    "padding-left":
                      "var(--disclosure-trigger-inset-spacious, var(--spacing-md))",
                    "padding-right":
                      "var(--disclosure-trigger-px-spacious, var(--spacing-md))",
                    gap: "var(--disclosure-trigger-inset-spacious, var(--spacing-xs))",
                    "padding-top": "var(--disclosure-trigger-py-spacious)",
                    "padding-bottom": "var(--disclosure-trigger-py-spacious)",
                  },
                },
              ],
            },
          },
          quiet: {
            true: {
              nested: [
                {
                  selector: ".react-aria-Button[slot='trigger']",
                  styles: {
                    "border-radius": "var(--radius-md)",
                  },
                },
              ],
            },
          },
        },
        // S2 `panelInner` `paddingX` by size: 8 · space(9) · 12 · space(15) — M's 9 is the static block's.
        // The trigger's title font by size — S2 `buttonStyles` `fontSize` title-sm · title · title-lg ·
        //   title-xl (= the Disclosure's size font) · `lineHeight: 'ui'` (`.claude/rules/text-font.md`).
        sizeSelectors: {
          S: {
            ".react-aria-Button[slot='trigger']": {
              "font-size": "var(--text-sm)",
              "line-height": "var(--text-sm--line-height)",
            },
            ".react-aria-DisclosurePanel > div": {
              "padding-left": "8px",
              "padding-right": "8px",
            },
          },
          M: {
            ".react-aria-Button[slot='trigger']": {
              "font-size": "var(--text-base)",
              "line-height": "var(--text-base--line-height)",
            },
          },
          L: {
            ".react-aria-Button[slot='trigger']": {
              "font-size": "var(--text-lg)",
              "line-height": "var(--text-lg--line-height)",
            },

            ".react-aria-DisclosurePanel > div": {
              "padding-left": "12px",
              "padding-right": "12px",
            },
          },
          XL: {
            ".react-aria-Button[slot='trigger']": {
              "font-size": "var(--text-xl)",
              "line-height": "var(--text-xl--line-height)",
            },
            ".react-aria-DisclosurePanel > div": {
              "padding-left": "15px",
              "padding-right": "15px",
            },
            // (2026-11-09 사용자: the chevron stays the trigger's lucide Icon box at XL too — no S2
            //   ui-icon 14px override; the Canvas drew a 18 glyph in that 14 box.)
          },
        },
        staticSelectors: {
          // 2026-11-18 S2: the title row (`DisclosureHeader`) passes the Disclosure's size font on to
          //   its Heading (its own sheet's size font would stop it — the Heading inherits).
          ".react-aria-DisclosureHeader": {
            "font-size": "inherit",
          },
          ".react-aria-Heading": {
            margin: "0",
            // S2 `headingStyle`: the Heading fills its row (`flexGrow: 1 · minWidth: 0`).
            "flex-grow": "1",
            "min-width": "0",
            // (No font: S2 `headingStyle` declares none — the browser's h3 of its row, 2026-11-24
            //   `.claude/rules/text-font.md`. The trigger has its own size font.)
          },
          // 헤더 trigger 버튼 — starter `.disclosure-button` 정합 (flex + font-weight 600 + hover bg).
          //   composition <Disclosure> 는 <Heading><Button slot="trigger"> 구조라 RAC 기본 .react-aria-Button.
          ".react-aria-Button[slot='trigger']": {
            background: "none",
            border: "none",
            "box-shadow": "none",
            width: "100%",
            color: "var(--fg)",
            // S2 `buttonStyles` `fontWeight: 'bold'`.
            "font-weight": "700",
            display: "flex",
            "align-items": "center",
            "text-align": "start",
            // RAC .react-aria-Button 기본 CSS 가 justify-content:center 를 주므로(Button.css:13/25)
            //   명시 flex-start 로 override — starter .disclosure-button(text-align:start, 기본
            //   justify normal=flex-start) 정합. 누락 시 헤더 chevron+title 이 중앙 정렬로 발산.
            "justify-content": "flex-start",
            // RAC `.react-aria-Button` base 가 `font-size: var(--text-sm)`(14) 를 **자기 값으로
            //   선언**해(Button.css:35) 부모 `.react-aria-Disclosure[data-size]` 의 font-size
            //   상속을 차단한다 → trigger 헤더가 전 size 14px 고정(사용자 적발 2026-07-15:
            //   "Disclosure size 변경 시 DisclosureHeader 변경 안 됨(css, skia)").
            //   Skia 는 `DisclosureHeader.sizes.fontSize`(sm 12 / md 14 / lg 16)를 그리므로
            //   sm/lg 에서 DOM↔Skia 비대칭. `inherit` 로 부모 size 폰트를 받는다 — 위
            //   justify-content 와 **동일한 "Button base 가 부모를 덮는다"** 함정.
            //   2026-11-24 (`.claude/rules/text-font.md` §2): not `inherit` any more — its parent is
            //   the Heading (the browser's h3, 1.17 ×). S2 `buttonStyles` gives the trigger its own
            //   `fontSize` (`title-sm` · `title` · `title-lg` · `title-xl`) and `lineHeight: 'ui'`:
            //   the size blocks below (`sizeSelectors`) — the Disclosure's size font.
            gap: "var(--disclosure-trigger-inset, var(--spacing-xs))",
            // 높이 = size · density 별 S2 trigger 높이 (`containerVariants` 의 변수).
            "min-height": "var(--disclosure-trigger-h)",
            padding:
              "var(--disclosure-trigger-py) var(--disclosure-trigger-px, var(--spacing-md)) var(--disclosure-trigger-py) var(--disclosure-trigger-inset, var(--spacing-md))",
            // S2: 모서리는 quiet 와 keyboard focus 에서만 둥글다.
            "border-radius": "0",
            transition: "all 200ms",
            outline: "none",
          },
          // 제목 Text 노드 (2026-10-07 — 레퍼런스 `<span>{children}</span>`): `.react-aria-Text` 의 자기
          //   font-size · line-height · color 선언을 풀어 trigger 의 글꼴 · 색 (hover 포함) 을 잇는다.
          //   weight 는 Text 가 선언하지 않아 trigger 의 600 을 상속한다. 폭은 Text 의 100% 그대로 — flex
          //   행에서 chevron 뒤 남은 폭으로 줄어든다 (Canvas 도 같은 값).
          ".react-aria-Button[slot='trigger'] > .react-aria-Text": {
            "font-size": "inherit",
            "line-height": "inherit",
            color: "inherit",
          },
          ".react-aria-Button[slot='trigger'][data-hovered]": {
            background: "var(--bg-muted)",
            color: "var(--fg-emphasis)",
          },
          ".react-aria-Button[slot='trigger'][data-pressed]": {
            background: "var(--bg-muted)",
          },
          ".react-aria-Button[slot='trigger'][data-focus-visible]": {
            outline: "var(--focus-ring-width) solid var(--focus-ring)",
            "border-radius": "var(--radius-md)",
          },
          // S2 `buttonStyles` `color.isDisabled` — its own Disclosure's or its Accordion's `isDisabled` (the
          //   Canvas: the Button rule's disabled content, `presence.ts` `contextDisabledButton`).
          ".react-aria-Button[slot='trigger'][data-disabled]": {
            color: "var(--fg-disabled)",
          },
          // chevron — ADR-256 Phase 8c: the trigger's Icon node (the reference `<ChevronRight />`):
          //   a fixed box in the flex row; its glyph turns with the expansion (below).
          ".react-aria-Button[slot='trigger'] > .react-aria-Icon": {
            "flex-shrink": "0",
          },
          ".react-aria-Button[slot='trigger'] .react-aria-Icon svg": {
            rotate: "0deg",
            transition: "rotate 200ms",
          },
          // The expanded trigger (RAC's `aria-expanded` on the trigger itself — any depth below the
          //   Disclosure, a nested Disclosure keeps its own) turns the chevron glyph; the Canvas
          //   draws the turned glyph (`chevron-down`), so only `chevron-right` turns (Phase 8 판독 M1 · M3).
          ".react-aria-Button[slot='trigger'][aria-expanded='true'] .react-aria-Icon[data-icon='chevron-right'] svg":
            {
              rotate: "90deg",
            },
          // 패널 콘텐츠 div — S2 `panelInner`: 위 8 · 아래 16 (좌우는 size 별 `sizeSelectors`), 글자는
          //   S2 `body` (16 — Disclosure size 와 무관, 2026-11-24 S2 대조).
          ".react-aria-DisclosurePanel > div": {
            padding: "8px 9px 16px",
            color: "var(--fg)",
            "font-size": "var(--text-base)",
            "line-height": "var(--text-base--line-height)",
          },
          // ADR-256 Phase 8c: the panel's content Text takes the Disclosure's size font and the
          //   panel color, as the old content div did (`.react-aria-Text` declares its own).
          ".react-aria-DisclosurePanel > div > .react-aria-Text": {
            "font-size": "inherit",
            "line-height": "inherit",
            color: "inherit",
          },
        },
        // generateCompositionCSS 가 comp.delegation 을 무조건 iterate (CSSGenerator:1218) —
        //   composition 보유 시 delegation 필수(빈 배열 허용). 삭제된 spec 도 delegation:[] 였음.
        delegation: [],
      },
    },
  },
  // 2026-11-18 — S2 `DisclosureHeader` (`Disclosure.tsx` `DisclosureHeaderWithForwardRef`): the title
  //   Heading's row — `display: flex · alignItems: center · gap: 4` (ActionButtons beside the title).
  //   Its font is its Disclosure's (the Disclosure sheet's `.react-aria-DisclosureHeader` inherit).
  DisclosureHeader: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: "var(--spacing-xs)",
      },
    },
  },
  Carousel: {
    variants: {},
    sizes: NO_BOX_SIZES,
    containerStyles: CAROUSEL_LAYOUT,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: CAROUSEL_LAYOUT,
    },
  },
  CarouselTrack: {
    variants: {},
    sizes: NO_BOX_SIZES,
    containerStyles: CAROUSEL_TRACK_LAYOUT,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: CAROUSEL_TRACK_LAYOUT,
      composition: {
        delegation: [],
        rootSelectors: {
          "&": { styles: { "scroll-snap-type": "x mandatory" } },
        },
      },
    },
  },
  CarouselSlide: {
    defaultVariant: "default",
    variants: {
      default: {
        paint: { backgroundColor: { default: "{color.neutral-subtle}" } },
      },
    },
    sizes: NO_BOX_SIZES,
    containerStyles: CAROUSEL_SLIDE_LAYOUT,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: CAROUSEL_SLIDE_LAYOUT,
      composition: {
        delegation: [],
        rootSelectors: { "&": { styles: { "scroll-snap-align": "start" } } },
      },
    },
  },
  Accordion: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 테두리 없음 (starter Accordion.css 정합 · Disclosure 2026-09-18 동형). sizes 에 borderWidth 가
    //   없으면 Skia generic shell 이 기본 thin (1px) 로 variant border 색을 그렸고, 생성 CSS 는
    //   border-style 이 없어 DOM 은 `0px none` — Skia 에만 테두리가 보였다 (2026-09-24 Compare Mode 실측).
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        borderWidth: "{border.width.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        borderWidth: "{border.width.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.lg}",
        borderWidth: "{border.width.none}",
        height: 0,
      },
      XL: {
        // (ADR-348 사용자 결정 2 — S2 Disclosure 제목 XL = title-xl; 비어 있을 때 DOM 은 M 의 text-sm 을 상속했다)
        fontSize: "{typography.text-xl}",
        borderRadius: "{radius.lg}",
        borderWidth: "{border.width.none}",
        height: 0,
      },
    },
    // ADR-912 후속 (2026-06-25): Accordion generated CSS 도 spec 삭제 후 virtual emit 제외 →
    //   stale 고아. structure 추가로 catalog rule SSOT 파생 복원 (삭제된 Accordion.spec.ts
    //   composition.layout="flex-column" + containerStyles 그대로 이전 — flex column 컨테이너,
    //   border-radius/overflow:hidden. variant border 는 Skia render.shapes 전용이라 DOM CSS 미emit
    //   유지 = spec 시절 동작 보존, byte-diff 0 목표).
    structure: {
      archetype: "default",
      element: "div",
      stateStyles: {
        ...FOCUS_RING_STATE,
        // (Its Disclosures are disabled with it — RAC's group context: their triggers show it.)
        ...BUTTON_DISABLED_STATE,
      },
      composition: {
        layout: "flex-column",
        containerStyles: {
          width: "100%",
          "font-size": "var(--text-base)",
          "border-radius": "var(--radius-md)",
          // overflow 는 두지 않는다 (사용자 결정 2026-11-13): `hidden` 이면 flex item 의 자동 최소
          //   크기가 0 이라, 높이가 정해진 세로 flex 부모 (Height 100% page body) 가 넘칠 때 Accordion 을
          //   0 까지 눌렀다 (Chrome 과 Canvas 엔진 같은 규칙). S2 Accordion 도 내용을 자르지 않는다.
        },
        delegation: [],
      },
    },
  },
  DropZone: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303 (결정 4 a): S2 DropZone 은 휴지 배경이 없다 — 컨테이너 층을 따른다.
            default: "{color.container}",
            isHovered: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.accent-content}",
          },
          borderColor: {
            default: "{color.border}",
            isHovered: "{color.accent-content}",
          },
        },

        borderStyle: "dashed",

        textWeight: 400,
      },
    },
    // S2 `DropZone.tsx` — the box is `padding: 24` · `borderWidth: 2` at every size (its `size` reaches the
    //   IllustratedMessage inside and the replace banner only). The gap is composition's (S2 states none);
    //   the origin template authors neither, so both consumers read them from here.
    sizes: {
      S: {
        paddingX: 24,
        paddingY: 24,
        gap: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        borderWidth: "{border.width.thick}",
        height: 0,
      },
      M: {
        paddingX: 24,
        paddingY: 24,
        gap: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        borderWidth: "{border.width.thick}",
        height: 0,
      },
      L: {
        paddingX: 24,
        paddingY: 24,
        gap: 12,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.xl}",
        borderWidth: "{border.width.thick}",
        height: 0,
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // ADR-297 Phase 3c — a drag over it (was `rootSelectors["&[data-drop-target]"]`)
        background: { isDropTarget: "var(--bg-inset)" },
        color: { isDropTarget: "var(--accent-content)" },
        // (S2 `borderStyle: {default: 'dashed', isDropTarget: 'solid'}` — 2026-11-18.)
        borderStyle: { isDropTarget: "solid" },
      },
      composition: {
        rootSelectors: {
          "&": {
            // S2 isFilled 배너의 absolute 기준 (끄는 중에만 보이는 DOM 전용 상태 — Canvas 비소비).
            styles: {
              position: "relative",
            },
          },
          // S2 1.8.0 isFilled · replaceMessage (2026-10-10): 채워진 영역 위로 끌 때의 교체 배너.
          //   배너 요소는 DropZone.tsx 가 isFilled 일 때 상주시키고, 여기서 drag 상태에만 보인다.
          "& .dropzone-replace": {
            styles: {
              display: "none",
            },
          },
          // S2 마이그레이션 (2026-11-18): S2 IllustratedMessage in a DropZone — its picture is accent
          //   while a drag is over the zone (`--iconPrimary` · `isDropTarget`; rest = the Icon sheet's
          //   `--fg`, the Canvas's neutral). DOM-only state, as the banner.
          "&[data-drop-target] .react-aria-Illustration": {
            styles: {
              color: "var(--accent-content)",
            },
          },
          "&[data-drop-target] .dropzone-replace": {
            styles: {
              display: "flex",
              position: "absolute",
              inset: "0",
              "align-items": "center",
              "justify-content": "center",
              background: "var(--bg-overlay)",
              color: "var(--accent-content)",
              "font-weight": "700",
              "border-radius": "inherit",
            },
          },
        },
        delegation: [],
      },
    },
  },
  Field: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        height: 32,
      },
    },
  },
  // ADR-259 Phase 3: a field's label row (S2 `FieldLabel` — `Field.tsx:96-184`): the Label and its
  //   ContextualHelp on one line, centered (S2 `CenterBaseline`), apart by S2's `&nbsp;` (a quarter
  //   em of the label font — 4px at its sizes). It stands in the Label's place in the field
  //   (`catalogFieldLabelSelector`): the field rule's Label placement reaches it.
  FieldLabel: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: "var(--spacing-xs)",
        width: "fit-content",
        // (Not stretched to its grid · flex line — as the Label, whose sheet is `height:
        //   fit-content`: a Slider's label row beside its output. A side field's rule centers it.)
        alignSelf: "flex-start",
      },
      // S2 `FieldLabel` paints its Label `fieldLabel()` — `neutral-subdued` — wherever it stands
      // (a field, Meter · ProgressBar, LabeledValue). The Label skips its sheet, so the color
      // reaches it as a typed part (`rulePartRules` — both consumers read the record).
      composition: {
        delegation: [],
        staticSelectors: {
          ".react-aria-Label": { color: "var(--fg-muted)" },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  FieldError: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // 에러 메시지 — negative(빨강) 텍스트. Description(neutral-subdued)/Label(neutral) 과 색만 다름.
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.selection-negative}",
            isDisabled: "{color.disabled-content}",
          },
        },

        textWeight: 400,
      },
    },
    sizes: HELP_TEXT_SIZES,
    structure: {
      archetype: "simple",
      element: "span",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
    },
  },
  // ADR-201 Phase 3 (2026-09-17) — 대용량 파일 업로드 compound 의 컨테이너 shell. D1 은 internal
  //   source (RAC 에 없음 — 자식 DropZone/FileTrigger 가 RAC), D3 는 여기 rule 이 정본이다.
  //   투명 fill · column flex · gap 만 갖고 자식 시각은 DropZone/FileTrigger/ProgressBar/frame
  //   기존 rule 이 그린다 — 신규 시각 채널 0 (generate-css 확장 없음). Skia/레이아웃 엔진 컨테이너
  //   배치는 factory props.style 이 SSOT (ADR-907 Layer B — DropZone 동형), rule 의 gap 은
  //   generated CSS emit 전용.
  ImageCropper: {
    variants: {},
    sizes: NO_BOX_SIZES,
    containerStyles: IMAGE_CROPPER_LAYOUT,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: IMAGE_CROPPER_LAYOUT,
      composition: {
        delegation: [],
        staticSelectors: {
          "> .react-aria-ImageCropper-preview": {
            "max-width": "100%",
            height: "auto",
          },
          "> .react-aria-Slider": { width: "100%" },
          "> .react-aria-ImageCropper-actions": {
            display: "flex",
            "flex-wrap": "wrap",
            gap: "var(--spacing-sm)",
          },
        },
      },
    },
  },
  FileUpload: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_ALPHA0_VARIANTS,
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
    },
    structure: {
      // "text" archetype = block + width 100% + border-box. "default" 는 DEFAULT_BASE_STYLES 의
      //   cursor:pointer 가 딸려와 컨테이너에 손가락 커서가 붙는다 (Chart 선례 2026-09-08).
      archetype: "text",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
      },
      // (S2 체크리스트 §4.1, 2026-11-23: disabled is its DropZone's and Button's own S2 color — derived
      //   `isDisabled`, `presence.ts` `catalogFileUploadOf` — not an opacity over the whole: ADR-297 no
      //   second formula, and the Canvas never drew one.)
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      composition: {
        // The runtime file list (Preview · Publish after a file comes in — `FileUploadActive`): rows
        // stacked at the FileUpload's own gap like the sample rows, each a thumbnail beside the S2
        // ProgressBar and, when the file failed, the S2 InlineAlert under it (`FileUploadAlert`).
        // Runtime-only — the Canvas draws the sample rows (the template's ProgressBars).
        delegation: [],
        staticSelectors: {
          "> .react-aria-FileUpload-list": {
            display: "flex",
            "flex-direction": "column",
            gap: "var(--spacing-md)",
            width: "100%",
          },
          ".react-aria-FileUpload-item": {
            display: "flex",
            "flex-direction": "column",
            gap: "var(--spacing-sm)",
            "border-radius": "var(--catalog-token-radius-sm)",
            outline: "none",
          },
          ".react-aria-FileUpload-item[data-focus-visible]": {
            outline: "var(--focus-ring-width) solid var(--focus-ring)",
            "outline-offset": "var(--focus-ring-offset)",
          },
          ".react-aria-FileUpload-row": {
            display: "flex",
            "align-items": "center",
            gap: "var(--spacing-md)",
          },
          ".react-aria-FileUpload-row > .react-aria-ProgressBar": {
            flex: "1 1 0",
            "min-width": "0px",
          },
          ".react-aria-FileUpload-thumb": {
            width: "40px",
            height: "40px",
            "flex-shrink": "0",
            "object-fit": "cover",
            "border-radius": "var(--catalog-token-radius-sm)",
          },
        },
      },
    },
  },
  // S2 체크리스트 §4.1 (2026-11-22): RAC FileTrigger has no element (a hidden file input and a
  //   `PressResponder` around its children) and S2 re-exports it as is — the origin is `FileTrigger >
  //   Button` (S2 `<FileTrigger><Button>…</Button></FileTrigger>`). Its children stand in its parent's
  //   flow (`display: contents`, as Autocomplete); what shows is the Button's own rule.
  FileTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "contents",
      },
    },
  },
  Form: {
    originSpacing: {
      "column-filter__form": {
        gap: 12,
      },
      "column-filter__range-fields": {
        gap: 8,
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
      //   재생성용 (Form.spec.sizes 미러). padding 은 composition.layout=flex-column + containerStyles
      //   ownsContainerBox → 미emit 이라 보강 불요(gap 만).
      S: {
        paddingX: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        height: 0,
        gap: 12,
      },
      M: {
        paddingX: 20,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.lg}",
        height: 0,
        gap: 16,
      },
      L: {
        paddingX: 28,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.xl}",
        height: 0,
        gap: 20,
      },
      XL: {
        paddingX: 36,
        fontSize: "{typography.text-xl}",
        borderRadius: "{radius.2xl}",
        height: 0,
        gap: 24,
      },
    },
    structure: {
      archetype: "default",
      element: "form",
      containerStyles: undefined,
      // (No disabled state — S2 Form draws none: its `isDisabled` is the Form context its fields
      //   take, each dimming itself — 2026-10-09. Before, nothing set it.)
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      composition: {
        layout: "flex-column",
        // (S2 와 일부러 다른 값 — field 사이 12 · 16 · 20 · 24, S2 `Form.tsx` rowGap 은 16 · 20 · 24 · 32 · 40.
        //   사용자 결정 2026-12-05 「지금 값 유지」.)
        gap: "16px",
        containerStyles: {
          "align-items": "start",
          "--form-label-width": "auto",
          "--form-label-align": "start",
          "--form-field-gap": "var(--spacing-md)",
        },
        containerVariants: {
          "label-position": {
            // side: 안의 field 들이 한 라벨 열을 쓴다 (S2 Form 의 subgrid 와 같은 정렬 — 2026-10-10). 변수는
            //   상속이라 깊이와 무관하게 가장 가까운 Form 의 값 (S2 Form context 와 같은 범위). Canvas 는
            //   `formFieldLabelPartRules` 가 같은 값을 가장 가까운 Form 에서 읽는다.
            side: {
              styles: {
                "--form-label-width": "11rem",
              },
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [],
      },
    },
  },
  frame: {
    defaultSize: "M",
    variants: {},
    sizes: {
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      skipCSSGeneration: true,
    },
  },
  GridList: {
    // ADR-297 Phase 3g — the list's focus · drop target (옛 수동 `GridList.css` — 생성 sheet 가 없는 rule 이라 상태
    //   블록만 담은 `generated/GridList.css`). ADR-345: the sheet's other declarations are the `default` leaves here —
    //   the list's box (display · gap · border · radius · fill · width) is the Canvas record's inline style, so only
    //   what no record carries stays: the colour, the box model, the focus outline's resting `none`, forced colors,
    //   the sections' column and header, the drop indicator.
    partStateStyles: {
      "&%": {
        color: { default: "var(--fg)" },
        boxSizing: { default: "border-box" },
        forcedColorAdjust: { default: "none", forcedColors: "auto" },
        background: { isDropTarget: "var(--accent-subtle)" },
        outline: {
          default: "none",
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isDropTarget: "-1px" },
      },
      // Sections: each a column of the same rows, its header across.
      "& > .react-aria-GridListSection%": {
        display: { default: "grid" },
        gap: { default: "0" },
        width: { default: "100%" },
        gridTemplateColumns: { default: "minmax(0, 1fr)" },
      },
      "& > .react-aria-GridListSection > .react-aria-GridListHeader%": {
        gridColumn: { default: "1 / -1" },
      },
      "& .react-aria-GridListHeader%": {
        position: { default: "sticky" },
        zIndex: { default: "2" },
        top: { default: "calc(var(--spacing-sm) * -1)" },
        fontSize: { default: "var(--text-base)" },
        fontWeight: { default: "500" },
        background: { default: "var(--bg-overlay)" },
        border: { default: "var(--border-width-hairline) solid var(--border)" },
        borderRadius: { default: "var(--radius-lg)" },
        padding: { default: "var(--spacing-xs) var(--spacing-lg)" },
        cursor: { default: "default" },
        userSelect: { default: "none" },
      },
      // A drop indicator: hidden until it is the target.
      "& .react-aria-DropIndicator%": {
        display: { default: "none", isDropTarget: "block" },
        outline: {
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isDropTarget: "-1px" },
        background: { isDropTarget: "var(--accent-subtle)" },
        borderRadius: { isDropTarget: "var(--radius-lg)" },
      },
    },
    // 2026-07-29 사용자 보고("components page 에서 Container Align 을 주면 GridList 자식이
    //   전부 깨진다. home page 에서는 멀쩡하다") 의 근본 원인 — GridList 는 **catalog 에
    //   containerStyles 가 아예 없었다**. 수동 CSS `.react-aria-GridList` 는 `width:100%` 를
    //   갖는데(실효 DOM 정본) 캔버스는 그 값을 factory 인라인(`createGridListDefinition` 의
    //   `style.width:"100%"`)으로만 받고 있었다. origin(`component-gridlist`)은 factory 를
    //   거치지 않으므로 아무것도 못 받는다 — 그게 페이지 비대칭의 정체다(origin↔instance
    //   차이지 페이지 차이가 아니다. 인스턴스에서 width 를 지우면 똑같이 깨진다).
    //
    //   왜 width 가 없으면 깨지는가: 부모에 Container Align(비-stretch `align-items`)이
    //   걸리면 자식은 shrink-to-fit 이 된다. 투영 행(`projection:gridlist-row:*`)은 레이아웃
    //   자식이 없어(내용은 렌더 층이 그린다) 미결정 available 에서 폭을 만들지 못하고 0 으로
    //   접힌다 — layout-engine.md §"늘어날 available 이 없으면 기여는 content 다" 의 잔존 1건.
    //   실측: rows-group 390→**12**, row 189→**0**. `alignSelf:"stretch"` 로는 안 고쳐진다
    //   (owner 상자만 390 이 되고 subtree 는 여전히 12/0) — stretch 는 자식 측정이 끝난 뒤
    //   상자를 정하기 때문이다. 확정 width 만이 측정 시점에 available 을 준다.
    //
    //   display/gap 은 여기 넣지 않는다 — `implicitStyles` 의 gridlist 분기가 rows-group 에
    //   열 구성을 위임하려고 owner 를 의도적으로 flex-column 으로 두고 있다(그 분기 주석 참조).
    //   catalog 가 `display:grid` 를 주면 그 의도와 충돌한다. 빠진 것은 box-model 채널 하나다.
    containerStyles: {
      width: "100%",
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        // The S2 ListView box's corner (`radius: default` — 8; `GridList.css` · `manualBoxRules`),
        //   2026-10-25 — 0 before (the reference image cards' list had no box).
        borderRadius: "{radius.lg}",
        height: 0,
      },
    },
  },
  /* ADR-913 slice 4 (2026-06-19): selected 카드 accent border — GridListItem rule colors 에
     selectedBorder 공급 → gridListCard(skiaPrimitives) 가 isSelected 시 visual.selectedBorder
     소비. DOM(builder GridList.css [data-selected] accent 2px)과 대칭. schema 기존 보유. */
  GridListItem: {
    // ADR-297 Phase 3g — the row's drag handle focus (옛 수동 `GridList.css`).
    partStateStyles: {
      // (the row's drop-target overlay — the sheet's `&[data-drop-target]::before`)
      "&%::before": GRID_LIST_ITEM_DROP_OVERLAY,
      '& .react-aria-Button[slot="drag"]%': {
        // (S2 `dnd-utils.tsx` `dragButton` `borderRadius: 'sm'`.)
        borderRadius: { isFocusVisible: "var(--radius-sm)" },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-257 후속 — the GridList's S2 `overflowMode` (ListView — carried here by the resolver):
    //   S2 `label` · `description` (DragPreview.tsx) truncate — one line, clipped with an ellipsis —
    //   or wrap (`normal`, the card grows). The item's label · description are its Text children,
    //   so the block gives them the text box (part rules → their records — Canvas text leaf and DOM
    //   inline read the same values).
    containerVariants: {
      "overflow-mode": {
        truncate: {
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: {
                overflow: "hidden",
                "white-space": "nowrap",
                "text-overflow": "ellipsis",
              },
            },
          ],
        },
        wrap: {
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: { "white-space": "normal" },
            },
          ],
        },
      },
    },
    // ADR-912 Phase 3-A-3b (2026-06-20): collection-item base-axis 를 catalog SSOT 로 도달.
    //   카드 컨테이너 flex-column layout(권위 source = starter GridList.css:112
    //   `.react-aria-GridListItem { display:flex; flex-direction:column; min-width:0 }`).
    //   gap 은 sizes.M.gap(2) 경유라 containerStyles 에 중복 미선언. implicitStyles
    //   gridlistitem 분기 인라인(display/flexDirection/minWidth)을 본 source 로 대체.
    structure: {
      archetype: "default",
      element: "div",
      // 2026-10-13 (사용자 「gridlist 를 RAC 레퍼런스 테마 기준으로」 · 「이미지 카드로」): the reference
      //   `.react-aria-GridListItem` — a flex column card (its photo, then its texts) on the overlay
      //   surface with the reference's one-layer shadow (the Canvas draws it too —
      //   `resolveEffectiveBoxShadow`), no border, its children from the top (no centring).
      //   (No `minWidth: 0` — user 2026-10-25 「gridlistitem(origin) - minWidth: auto」.)
      //   2026-10-25 (사용자 「GridList 를 S2 ListView 처럼 목록 행으로」): the S2 ListView row — no card
      //   shadow; its grid (leading visual · label over description) is `manualBoxRules` GridListItem's
      //   and `GridList.css`'s.
      containerStyles: {
        display: "grid",
        position: "relative",
      },
      stateStyles: {
        // (ADR-297 Phase 3g: the row's keyboard ring sits inside it — was the manual `GridList.css`)
        outline: {
          default: "none",
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-inset-offset)" },
        // (S2 `ListView` row: `color.isDisabled: 'disabled'` — a disabled row is its words' disabled color
        //   (the paint tree below), not an opacity; both consumers read the one tree. Was opacity 0.38 AND
        //   `color: var(--fg-disabled)` in the DOM, opacity alone in the Canvas — a double dimming.)
        pointerEvents: { isDisabled: "none" },
        // (ADR-297 Phase 3b: the row's resting cursor — was the manual `GridList.css` root, which a `:where` state
        //   block no longer outranks)
        cursor: { default: "default", isDisabled: "not-allowed" },
      },
      // The S2 ListView row's grid · line · slots (the old `GridList.css` row block — `rule/gridListDom.ts`); its
      //   leading visual's margin is the size block's (`sizeSelectors` — a set's `gap`).
      composition: {
        delegation: [],
        sizeSelectors: {
          M: Object.fromEntries(
            GRID_LIST_ITEM_LEADING_CHILDREN.map((selector) => [
              selector,
              { "margin-right": "var(--spacing-sm)" },
            ]),
          ),
        },
        rootSelectors: GRID_LIST_ITEM_ROOT_SELECTORS,
      },
    },
    // ADR-912 collection sub-part cutover (2026-06-14, TreeItem escape 선례 동형):
    //   GridListItem.spec.render.shapes(카드 box layer-1 + border + label fw600 +
    //   description neutral-subdued)를 rule + buildCatalogShapes(box+label) +
    //   card_description skiaPrimitive(append, 2번째 줄)로 이전. 카드 box border 는
    //   colors.border(TableRow 와 달리 GridListItem 은 카드 테두리 의도됨).
    variants: {
      default: {
        // The S2 ListView row (`listRowBackground`): transparent at rest, a light neutral wash on
        //   hover · press, the selection tint (S2 `highlight` — a blue wash; here the accent's).
        // The row's separator color (its 1px bottom line — `manualBoxRules` · `GridList.css`; the
        //   rule's own border width is none), clear while selected (S2 `isSelected: transparent`).
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            isSelected: {
              default: "{color.accent-subtle}",
            },
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: null,
            },
            // S2 `ListView` row `color.isDisabled: 'disabled'`.
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            default: "{color.border}",
            isSelected: {
              default: "{color.transparent}",
            },
          },
        },
      },
      /* quiet (2026-08-22, 감사 §1-2 축② 잔여) — 컬렉션 quiet 은 **컨테이너가 아니라 카드**
         에서 성립한다. GridList 컨테이너는 catalog·CSS 양쪽 다 이미 transparent/border none
         이라 거기에 quiet 를 두면 시각 변화가 0인 dead prop 이 된다. 실제 chrome(배경 layer-1
         + 1px border + radius)은 카드가 들고 있다.
         fill 축(`fill.quiet` preset)이 아니라 **variant** 인 이유: quiet 이 배경과 **테두리를
         함께** 지워야 하는데 fill preset 은 배경만 다룬다(ToggleButton 은 border 가 이미
         transparent 라 fill 만으로 충분했다). variant 는 fill+colors 를 한 벌로 갖고, 생성 CSS
         `[data-variant="quiet"]` 와 Skia 의 variant 해석이 추가 배선 없이 그대로 작동한다.
         selectedBorder 는 accent 를 유지한다 — 선택 표시까지 지우면 어떤 카드가 선택됐는지
         알 수 없다(ToggleButton quiet 이 selected 를 그대로 둔 것과 같은 판단). */
      quiet: {
        // 쉬는 상태만 비우고 hover/pressed 에서는 배경이 돌아온다 — Spectrum quiet 의
        //   정의이자 "누를 수 있는 것" 이라는 신호를 남기는 최소한이다. 테두리는
        //   hover 에서도 돌아오지 않는다(그러면 quiet 이 아니다).
        // The row's separator color (its 1px bottom line — `manualBoxRules` · `GridList.css`; the
        //   rule's own border width is none), clear while selected (S2 `isSelected: transparent`).
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-hover}",
            isSelected: {
              default: null,
            },
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: null,
            },
            // S2 `ListView` row `color.isDisabled: 'disabled'`.
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            default: "{color.border}",
            isSelected: {
              default: "{color.transparent}",
            },
          },
        },
      },
    },
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        // height 0 = content-fit (a row at least 40).
        height: 0,
        minHeight: 40,
        // The S2 ListView row padding (8 · 12 — the spacing steps, as the old sheet's `var(--spacing-sm|md)`:
        //   a theme's spacing axis reaches the rows); its label over its description 2 apart.
        paddingX: "{spacing.md}",
        paddingY: "{spacing.sm}",
        gap: 2,
        borderWidth: "{border.width.none}",
      },
    },
  },
  Group: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303: RAC Group 은 배경을 칠하지 않는다 (DOM 투명 · Canvas 상자 없음 — 실측). `base` 로
            //   두면 컨테이너 판정이 base 층 컨테이너로 읽어 안의 reader 가 바깥 층 대신 base 를 받는다.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      accent: {
        paint: {
          backgroundColor: {
            // ADR-303: RAC Group 은 배경을 칠하지 않는다 (DOM 투명 · Canvas 상자 없음 — 실측). `base` 로
            //   두면 컨테이너 판정이 base 층 컨테이너로 읽어 안의 reader 가 바깥 층 대신 base 를 받는다.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.accent-content}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      skipCSSGeneration: true,
    },
  },
  // ADR-912 단계5 step4 (2026-06-16): Header.spec.ts 삭제 — Section Header 시각 SSOT.
  //   paddingX/paddingY/fontWeight 보강(구 HeaderSpec.sizes 미러). 현재 CSS source 는 ListBox.spec
  //   inline child spec(childSpecs emit); 본 rule 은 SSOT 정합용(향후 rule 직접 source 전환 대비).
  // ADR-238 Phase 2 — ListBoxSection: 목록 묶음 층 (투명 — 상자 시각 없음). display 는 archetype container 기본 (block) —
  //   DOM `<section>` 과 같은 block flow 에 Header (inline-flex) · 항목 (block) 이 쌓인다.
  ListBoxSection: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: COLLECTION_SECTION_STRUCTURE,
  },
  // ADR-238 Phase 2 — MenuSection: 목록 묶음 층 (투명 — 상자 시각 없음). display 는 archetype container 기본 (block) —
  //   DOM `<section>` 과 같은 block flow 에 Header (inline-flex) · 항목 (block) 이 쌓인다.
  MenuSection: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: COLLECTION_SECTION_STRUCTURE,
  },
  // ADR-238 Phase 2 — GridListSection: 목록 묶음 층 (투명 — 상자 시각 없음). display 는 archetype container 기본 (block) —
  //   DOM `<section>` 과 같은 block flow 에 Header (inline-flex) · 항목 (block) 이 쌓인다.
  GridListSection: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: COLLECTION_SECTION_STRUCTURE,
  },
  Header: {
    defaultSize: "M",
    variants: {},
    // S2 Menu `sectionHeader` (`Menu.tsx`, ADR-295 Phase 3c-3c): 최소 높이 control · 위아래 centerPadding (생성기가 식과
    //   대조 — (높이 − 18) / 2) · 글자 `ui` bold (크기 무관) · 좌우 `edgeToText` 9 · 12 · 15 (rem — 터치에서 그대로).
    sizes: {
      S: {
        minHeight: "{size.height.S}",
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 9,
        paddingY: 3,
        fontWeight: 700,
      },
      M: {
        minHeight: "{size.height.M}",
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 12,
        paddingY: 7,
        fontWeight: 700,
      },
      L: {
        minHeight: "{size.height.L}",
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 15,
        paddingY: 11,
        fontWeight: 700,
      },
      XL: {
        minHeight: "{size.height.XL}",
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 18,
        paddingY: 15,
        fontWeight: 700,
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        position: "sticky",
        background: "{color.layer-2}",
        // S2 `sectionHeader` — `color: 'neutral'` (the title; its description stays `neutral-subdued`).
        text: "{color.neutral}",
        // ADR-171 Phase 3 (2026-07-29): archetype base 가 생성 CSS 에만 emit 하던 값이라
        //   catalog 를 읽는 Skia 에는 안 갔다 (G2 잔존). 실효 DOM 값 그대로 이관 — 값 불변.
        display: "inline-flex",
        // 2026-11-18 S2 `sectionHeader`: a section title over its description (`Header > Heading +
        //   Text[slot=description]`) — a column, still centred in the control height.
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "flex-start",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      // 2026-11-18 S2 Menu `HeadingContext` (`sectionHeading` — `font: ui`, bold, no margin) and the
      //   section's description Text (S2 `description` — one step down, `neutral-subdued`).
      composition: {
        delegation: [],
        staticSelectors: {
          ".react-aria-Heading": {
            margin: "0",
            "font-size": "var(--text-sm)",
            "line-height": "var(--text-sm--line-height)",
            "font-weight": "700",
            color: "var(--fg)",
          },
          '.react-aria-Text[slot="description"]': {
            "font-size": "var(--text-xs)",
            "line-height": "var(--text-xs--line-height)",
            "font-weight": "400",
            color: "var(--fg-muted)",
          },
        },
      },
    },
  },
  Heading: {
    defaultVariant: "default",
    defaultSize: "M",
    // (2026-11-24, 사용자 「1과2 모두」 · 「0 으로 진행해」) S2 `Heading` has no font of its own: a size
    //   step is an owner's context or a template's value; without one the browser's h rule scale of
    //   the parent's font (`headingFont.ts`). Its weight 600 and margin 0 stay (`Content.css`).
    inheritsFont: "size",
    // ADR-151 B22 잔여 (2026-07-16): Text 동형 — generated CSS base `width: 100%` 를
    //   layout 이 미소비 (flex 부모에서 Skia 80 vs CSS 350 실측). layout fallback
    //   채널(top-level)로 공급. CSS 는 기존 규칙 그대로 — generated CSS diff 0.
    containerStyles: {
      width: "100%",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        // 2026-06-24: textWeight 700 → 600 (Heading 시각 정본 정합). standalone/Toast/Card/Dialog
        //   Heading factory inline 이 fontWeight 600 으로 일관(4곳) — Skia(style.fontWeight 600 우선)
        //   ·CSS(inline 600) 둘 다 600 렌더라 catalog 700 은 dead 였고, dirty baseline 만 700 으로
        //   잡혀 false dirty. 600 흡수로 baseline=시각 정본. InlineAlert Heading 은 InlineAlert.sizes
        //   .headingFontWeight=700 별도 경로(당시 StoreRenderBridge/fullTreeLayout — 삭제됨)라 무영향.
        //   (이전: buildCatalogShapes fallback 500 drift 차단용 700 명시 — 정본 재판정으로 600)
        // 2026-11-24 (사용자 「700 으로 규칙 확정」 — `.claude/rules/text-font.md` §1): the browser's h
        //   rule bold, as S2 `Heading` (no font of its own) draws without an owner's.
        textWeight: 700,
      },
    },
    sizes: TEXT_SIZES,
    structure: TEXT_BLOCK_STRUCTURE,
  },
  Icon: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
            isSearchFieldPart: SEARCH_FIELD_CONTENT,
          },
        },
      },
    },
    sizes: {
      XS: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 14,
        iconSize: "{size.icon.XS}",
      },
      S: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 16,
        iconSize: "{size.icon.S}",
      },
      M: {
        fontSize: "{typography.text-2xl}",
        borderRadius: "{radius.none}",
        height: 18,
        iconSize: "{size.icon.M}",
      },
      L: {
        fontSize: "{typography.text-4xl}",
        borderRadius: "{radius.none}",
        height: 20,
        iconSize: "{size.icon.L}",
      },
      XL: {
        fontSize: "{typography.text-5xl}",
        borderRadius: "{radius.none}",
        height: 22,
        iconSize: "{size.icon.XL}",
      },
    },
    structure: {
      archetype: "simple",
      element: "span",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
    },
  },
  IllustratedMessage: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 2026-10-09 (사용자 「IllustratedMessage 제목 · 설명 노드 전환」 → 「레퍼런스에 맞게」 → 「(a) 로
    //   진행해, orientation 도 같이 넣어」): S2 `@react-spectrum/s2/src/IllustratedMessage.tsx` — no
    //   padding, no box; the picture · heading · content are child nodes (Illustration · Heading ·
    //   Content > Text — S2 마이그레이션 2026-11-18), their sizes from this size (`CATALOG_SIZE_STEP`). The parts' places are the
    //   `orientation` blocks below (`rulePartRules.ts` reads them for the Canvas, the generated sheet
    //   for the Preview).
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: "auto",
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      composition: {
        // S2 vertical rows: picture → heading 12 (L 8), heading → content 4.
        containerStyles: {
          "--im-illustration-gap": scaledLengthRef(12),
        },
        containerVariants: {
          size: {
            L: {
              styles: {
                "--im-illustration-gap": scaledLengthRef(8),
              },
            },
          },
          orientation: {
            // S2 vertical: centred column, `textAlign: center` (on the text parts — the Canvas
            //   paints a text leaf's alignment, not a container's), max width 380.
            vertical: {
              styles: {
                display: "flex",
                "flex-direction": "column",
                "align-items": "center",
                "max-width": scaledLengthRef(380),
              },
              nested: [
                {
                  selector: "> .react-aria-Illustration",
                  styles: {
                    "margin-bottom": "var(--im-illustration-gap)",
                  },
                },
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    "margin-bottom": scaledLengthRef(4),
                    "text-align": "center",
                  },
                },
                {
                  // (S2 Content holds the words: they sit centred in it — a Text is fit-content.)
                  selector: "> .react-aria-Content",
                  styles: {
                    "align-items": "center",
                    "text-align": "center",
                  },
                },
              ],
            },
            // S2 horizontal: the picture spans the rows left of the heading (row end) and the
            //   content (row start), 12 apart, 4 between them; max width 528, start-aligned text.
            horizontal: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto 1fr",
                "grid-template-rows": "1fr 1fr",
                "column-gap": scaledLengthRef(12),
                "row-gap": scaledLengthRef(4),
                "max-width": scaledLengthRef(528),
              },
              nested: [
                {
                  selector: "> .react-aria-Illustration",
                  styles: {
                    "grid-column": "1",
                    "grid-row": "1 / 3",
                    "align-self": "center",
                  },
                },
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    "grid-column": "2",
                    "grid-row": "1",
                    "align-self": "end",
                    "text-align": "start",
                  },
                },
                {
                  selector: "> .react-aria-Content",
                  styles: {
                    "grid-column": "2",
                    "grid-row": "2",
                    "align-self": "start",
                    "text-align": "start",
                  },
                },
              ],
            },
          },
        },
        delegation: [],
      },
    },
  },
  // 2026-10-09 — the S2 IllustratedMessage's svg picture (`@react-spectrum/s2/src/Icon.tsx`
  //   `illustrationStyles` size S 48 · M 96 · L 160, `--iconPrimary` neutral). `height === iconSize`:
  //   the glyph is its box (Icon 동형).
  Illustration: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    sizes: {
      S: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: scaled(48),
        iconSize: scaled(48),
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: scaled(96),
        iconSize: scaled(96),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: scaled(160),
        iconSize: scaled(160),
      },
    },
    structure: {
      archetype: "simple",
      element: "span",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
    },
  },
  Image: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
          },
          color: {
            default: "{color.neutral-subdued}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 120,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 200,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 320,
      },
    },
  },
  InlineAlert: {
    defaultVariant: "informative",
    defaultSize: "M",
    // S2 1.8.0 fillStyle — 값 이름은 S2 그대로 `border` · `subtleFill` · `boldFill` (2026-10-13 —
    //   2026-10-10 에는 house 이름 outline · subtle · bold 였다, 옛 문서는 로드 시 1회 전환).
    //   `fillStyleValues` 가 값 → fill 을 잇는다 (Canvas paint · 생성 CSS `[data-fill-style]` 이
    //   같이 읽음): border = fill.outline — 바탕 배경 + variant 색 테두리 (S2 기본), subtleFill =
    //   fill.subtle — variant-subtle 배경 (생성 CSS 가 테두리 transparent — S2), boldFill = 기본
    //   fill — variant 본색 배경 + 흰 글자 (notice 는 검정, neutral 의 본색은 neutral-subdued —
    //   S2 InlineAlert.tsx). colors.text 는 boldFill 의 글자색이고 subtleText · outlineText 가
    //   나머지를 준다. 제목 · 설명 자식의 boldFill 글자색은 파생 color (`presence.ts`
    //   catalogInlineAlertBoldText).
    fillStyleValues: { outline: "border", subtle: "subtleFill" },
    variants: {
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.neutral-subdued}",
            isPressed: "{color.neutral-subdued}",
            fillStyle: {
              border: "{color.base}",
              subtleFill: "{color.neutral-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              border: "{color.neutral}",
              subtleFill: "{color.neutral}",
            },
          },
          borderColor: {
            default: "{color.neutral-subdued}",
            // S2 `InlineAlert.tsx` — subtleFill 은 테두리 transparent (ADR-297 3h #11)
            fillStyle: {
              subtleFill: "{color.transparent}",
            },
          },
        },
      },
      // S2 1.8.0 값 정렬 (2026-10-10): info → informative.
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.informative-background}",
            isHovered: "{color.informative-background}",
            isPressed: "{color.informative-background}",
            fillStyle: {
              border: "{color.base}",
              subtleFill: "{color.informative-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              border: "{color.neutral}",
              subtleFill: "{color.neutral}",
            },
          },
          borderColor: {
            default: "{color.informative}",
            // S2 `InlineAlert.tsx` — subtleFill 은 테두리 transparent (ADR-297 3h #11)
            fillStyle: {
              subtleFill: "{color.transparent}",
            },
          },
        },
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.positive-background}",
            isHovered: "{color.positive-background}",
            isPressed: "{color.positive-background}",
            fillStyle: {
              border: "{color.base}",
              subtleFill: "{color.positive-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              border: "{color.neutral}",
              subtleFill: "{color.neutral}",
            },
          },
          borderColor: {
            default: "{color.positive}",
            // S2 `InlineAlert.tsx` — subtleFill 은 테두리 transparent (ADR-297 3h #11)
            fillStyle: {
              subtleFill: "{color.transparent}",
            },
          },
        },
      },
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.notice-background}",
            isHovered: "{color.notice-background}",
            isPressed: "{color.notice-background}",
            fillStyle: {
              border: "{color.base}",
              subtleFill: "{color.notice-subtle}",
            },
          },
          color: {
            default: "{color.black}",
            fillStyle: {
              border: "{color.neutral}",
              subtleFill: "{color.neutral}",
            },
          },
          borderColor: {
            default: "{color.notice}",
            // S2 `InlineAlert.tsx` — subtleFill 은 테두리 transparent (ADR-297 3h #11)
            fillStyle: {
              subtleFill: "{color.transparent}",
            },
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-background}",
            isHovered: "{color.negative-background}",
            isPressed: "{color.negative-background}",
            fillStyle: {
              border: "{color.base}",
              subtleFill: "{color.negative-subtle}",
            },
          },
          color: {
            default: "{color.white}",
            fillStyle: {
              border: "{color.neutral}",
              subtleFill: "{color.neutral}",
            },
          },
          borderColor: {
            default: "{color.negative}",
            // S2 `InlineAlert.tsx` — subtleFill 은 테두리 transparent (ADR-297 3h #11)
            fillStyle: {
              subtleFill: "{color.transparent}",
            },
          },
        },
      },
    },
    // ADR-912 단계5 step4 (2026-06-17): InlineAlert spec 삭제 대비 containerStyles 보충.
    //   factory createDefaultInlineAlertProps()={} 라 InlineAlert 컨테이너 base layout 이 100%
    //   spec.containerStyles 의존 → spec 삭제 시 resolveContainerStylesFallback("inlinealert")가
    //   {} 반환 → Skia/Taffy flexDirection:column 소실(자식 Heading/Description 가로 배치 회귀,
    //   DOM generated CSS 는 flex/column emit → D3 대칭 위반). builder LOWERCASE_COMPONENT_RULE_CONTAINER
    //   fallback 이 본 필드를 읽어 복구(ListBox/Menu/TagGroup 동형). STRUCTURE_META.containerStyles(CSS emit)와
    //   별개 역할 — 둘 다 동일 4필드 보유 필수.
    containerStyles: {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
      width: "100%",
    },
    sizes: {
      // ADR-912 단계5 step4 (2026-06-17): InlineAlert spec 삭제 대비 sizes 보충.
      //   paddingY/gap = generated CSS base block(`padding`/`gap`) emit + Canvas 의 catalog 해석이
      //   같이 읽는다 (당시 consumer implicitStyles/StoreRenderBridge/fullTreeLayout 는 삭제됨).
      //   accentWidth(3/4/4)는 generated CSS/Skia 미emit dead 필드 → 미이관.
      //   ADR-254: 제목 · 설명의 글자 (종전 headingFontSize/Weight · descFontSize/Weight) 는
      //   Heading · Description 원본의 instance 가 자기 rule 로 그린다 — InlineAlert 의 size 를
      //   받아서 (`CATALOG_SIZE_PROPAGATION` · `CATALOG_SIZE_STEP`, 설명은 한 단계 위).
      S: {
        paddingX: 8,
        paddingY: 8,
        gap: 8,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: "auto",
      },
      M: {
        paddingX: 16,
        paddingY: 16,
        gap: 12,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.lg}",
        height: "auto",
      },
      L: {
        paddingX: 24,
        paddingY: 24,
        gap: 16,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.lg}",
        height: "auto",
      },
    },
    structure: {
      archetype: "alert",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      // S2 InlineAlert icon (2026-10-13 — `inlineAlertIcon.ts`): the alert draws its variant's icon
      //   at the padding box's top end (S2 floats it inline-end; the engine has no float). The
      //   title keeps clear of it: placed (ADR-253 — a parent rule places its parts, their shape is
      //   their own) stretched to the content width less the icon's size
      //   (`CATALOG_INLINE_ALERT_ICON_SIZE`) as its end margin. Neutral has no icon.
      composition: {
        containerVariants: {
          variant: {
            informative: {
              nested: [
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    width: "auto",
                    "align-self": "stretch",
                    "margin-right": "20px",
                  },
                },
              ],
            },
            positive: {
              nested: [
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    width: "auto",
                    "align-self": "stretch",
                    "margin-right": "20px",
                  },
                },
              ],
            },
            notice: {
              nested: [
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    width: "auto",
                    "align-self": "stretch",
                    "margin-right": "20px",
                  },
                },
              ],
            },
            negative: {
              nested: [
                {
                  selector: "> .react-aria-Heading",
                  styles: {
                    width: "auto",
                    "align-self": "stretch",
                    "margin-right": "20px",
                  },
                },
              ],
            },
          },
        },
        delegation: [],
      },
    },
  },
  Input: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: FIELD_INPUT_VARIANTS,
    sizes: {
      // ADR-253 Phase 3: the Input rule is the one definition of a field's input box (the fields'
      //   rules declare none). Its height is its content — line height + paddingY×2 + border×2 —
      //   so the same block sizes the `<textarea>` of a TextArea, whose height is its `rows`.
      //   ADR-295 Phase 3: paddingY makes the one-line box the S2 control height on desktop (M 18 +
      //   5×2 + 4 = 32 — S2 line-height formula), and `minHeight` is that height token — the touch set
      //   (× 1.25) raises it in the Preview · Publish DOM (the text box is centred by `<input>`).
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.xs}",
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.XS}",
        paddingX: ofHeight(3, 8),
        paddingY: 1,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        fontWeight: 400,
        borderRadius: controlRadiusToken("S"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 2,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        fontWeight: 400,
        borderRadius: controlRadiusToken("M"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.M}",
        paddingX: ofHeight(3, 8),
        paddingY: 5,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        fontWeight: 400,
        borderRadius: controlRadiusToken("L"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.L}",
        paddingX: ofHeight(3, 8),
        paddingY: 8,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        fontWeight: 400,
        borderRadius: controlRadiusToken("XL"),
        borderWidth: "{border.width.thick}",
        height: 0,
        minHeight: "{size.height.XL}",
        paddingX: ofHeight(3, 8),
        paddingY: 11,
      },
    },
    // ADR-253 Phase 3: the generated sheet of the field input — `.react-aria-Input` and the
    //   `<textarea>` RAC classes `.react-aria-TextArea` (`classAliases`). It replaces the manual
    //   `base.css` block and the TextField · ColorField delegations (size variables + states).
    structure: {
      archetype: "input-base",
      element: "input",
      // ADR-259 Phase 2: a prefix field's box Group (`FieldBox` — S2 `FieldGroup`) draws this box too.
      classAliases: ["TextArea", "FieldBox"],
      containerStyles: {
        display: "block",
        width: "100%",
      },
      stateStyles: {
        ...CONTROL_FOCUS,
        cursor: { default: "text", isDisabled: "default" },
        color: FIELD_INPUT_CONTENT,
        background: { isQuiet: "transparent" },
        borderColor: { ...FIELD_INPUT_BORDER_STATES, isQuiet: "transparent" },
        boxShadow: { isQuiet: "none" },
        borderRadius: { isQuiet: "0" },
        borderBottom: { isQuiet: "1px solid var(--neutral-outline)" },
        borderBottomColor: { isQuiet: FIELD_INPUT_BORDER },
        // (the browser's autofill paint — kept to the field colors)
        WebkitTextFillColor: { isAutofilled: "var(--fg) !important" },
        WebkitBoxShadow: {
          isAutofilled: "0 0 0 1000px var(--bg-inset) inset !important",
        },
        caretColor: { isAutofilled: "var(--fg)" },
      },
      composition: {
        delegation: [],
        rootSelectors: {
          "&::placeholder": {
            styles: {
              color: "var(--field-placeholder)",
              opacity: "1",
            },
          },
          "&[data-authored-color]::placeholder": {
            styles: { color: "inherit" },
          },
          "&": {
            styles: {
              margin: "0",
              "font-family": "inherit",
              transition: "border-color 200ms ease, color 200ms ease",
            },
          },
          // S2 `Field.tsx` `Input` `truncate: true` — a one-line value · placeholder wider than the box ends in
          //   an ellipsis. On the `<input>` only: the sheet's other classes are the `<textarea>` (it wraps) and
          //   the box Group. The Canvas reads this block (`canvasBinding.ts` `inputTruncates`).
          "&:is(input)": {
            styles: { "text-overflow": "ellipsis" },
          },
          // The `<textarea>` (a TextArea's Input): S2 `TextField.tsx` `TextArea` `resize: 'none'` (the UA
          //   draws a resize grip the Canvas has none of), and its text is cut at its box where it runs
          //   past the rows (the UA's scroll box — the Canvas draws its top, `canvasBinding.ts`
          //   `inputClips` reads this block).
          "&:is(textarea)": {
            styles: { resize: "none", overflow: "auto" },
          },
        },
      },
    },
  },
  Kbd: {
    defaultVariant: "default",
    defaultSize: "S",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.layer-2}",
            isHovered: "{color.layer-2}",
            isPressed: "{color.neutral-pressed}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.border}",
          },
        },

        // The code font (as Code) at weight 500 (the font ships one Regular face — both consumers draw it); the Canvas draws this family,
        //   the DOM the root selector's.
        fontFamily: CODE_FONT_STACK,

        textWeight: 500,
      },
    },
    sizes: {
      XS: {
        paddingX: 4,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.xs}",
        borderWidth: "{border.width.thin}",
        height: 18,
      },
      S: {
        paddingX: 6,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.sm}",
        borderWidth: "{border.width.thin}",
        height: 22,
      },
      M: {
        paddingX: 8,
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.sm}",
        borderWidth: "{border.width.thin}",
        height: 26,
      },
      L: {
        paddingX: 10,
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.md}",
        borderWidth: "{border.width.thin}",
        height: 32,
      },
    },
    structure: {
      archetype: "simple",
      element: "kbd",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      // The element is `<kbd>`: the DOM draws the variant's code font (not the browser's monospace) at the
      //   variant's weight — what the Canvas draws; a glyph the code font lacks (kana · Han) takes the default
      //   family in both (`catalogCssFontFamily` — the Canvas's fallback chain), not an OS font.
      composition: {
        delegation: [],
        rootSelectors: {
          "&": {
            styles: {
              "font-family": catalogCssFontFamily(CODE_FONT_STACK),
              "font-weight": "500",
            },
          },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  // ADR-256 Phase 5g: a keyboard shortcut (RAC Keyboard — a MenuItem's shortcut). S2 `Menu.tsx`
  //   `keyboard` (2026-11-28 사용자 결정 — 옛 값은 RAC starter `Menu.css` `kbd` 칩): 글자뿐 — 바탕 · 테두리 ·
  //   모서리 · 여백 없음, `font: 'ui'` (크기 무관 14 · 행간 18), `gray-600` (= `field-placeholder`). 끝 정렬 ·
  //   label 과의 8 은 MenuItem grid (`keyboard` 열 · `marginStart: 8`). 비활성은 MenuItem 의 흐림이 덮는다.
  Keyboard: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          color: {
            default: "{color.field-placeholder}",
          },
        },

        textWeight: 400,
      },
    },
    sizes: {
      M: {
        paddingX: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        borderWidth: "{border.width.none}",
        height: 18,
      },
    },
    structure: {
      archetype: "simple",
      element: "kbd",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
      // The item's font (S2 `font: 'ui'` — the sans, not the `<kbd>` default monospace) — the Canvas
      //   draws the theme sans, the DOM inherits it.
      composition: {
        rootSelectors: {
          "&": {
            styles: {
              "font-family": "inherit",
            },
          },
        },
        delegation: [],
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  Label: {
    defaultVariant: "default",
    defaultSize: "M",
    // S2 1.8.2 controlFont: CJK는 크기와 관계없이 단위 없는 1.5.
    localeTypography: {
      ja: { lineHeight: 1.5 },
      ko: { lineHeight: 1.5 },
      zh: { lineHeight: 1.5 },
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            isDisabled: "{color.disabled-content}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // S2 1.8.2 fieldLabel uses controlFont (regular). Keep this on the editable
        // Label origin so a Library edit propagates to every field consumer.
        textWeight: 400,
      },
    },
    sizes: {
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    // S2 Field의 Label은 실제 inline Text/NBSP/Icon 자식으로 조립된다.
    // Label.css의 크기 변수 상속은 유지하며, typed part layout은 DOM과 Rust에 함께 전달한다.
    structure: {
      archetype: "simple",
      element: "label",
      skipCSSGeneration: true,
      // 실제 자식의 inline display와 Icon baseline을 양쪽 renderer가 함께 읽는다.
      composition: {
        staticSelectors: {
          '.react-aria-Text[slot="label-content"]': {
            display: "inline",
            width: "fit-content",
            color: "{color.neutral-subdued}",
          },
          '.react-aria-Text[slot="necessity-label"]': {
            display: "inline",
            width: "fit-content",
            "white-space": "nowrap",
            "flex-shrink": "0",
            color: "{color.neutral-subdued}",
          },
          '.react-aria-Text[slot="necessity-space"]': {
            display: "inline",
            width: "fit-content",
            "flex-shrink": "0",
            color: "{color.neutral-subdued}",
          },
          '.react-aria-Icon[slot="necessity-icon"]': {
            display: "inline-flex",
            "vertical-align": "baseline",
            color: "{color.neutral-subdued}",
          },
        },
      },

      containerStyles: {
        display: "inline",
        width: "fit-content",
        height: "fit-content",
      },
    },
  },
  Link: {
    defaultVariant: "primary",
    defaultSize: "M",
    // S2 1.8.0 Link `isStandalone` (2026-10-10): 문단 밖 단독 링크 = medium weight (S2 Link.tsx
    //   `fontWeight: { isStandalone: 'medium' }`). Canvas 가 읽는 top-level 변형
    //   (`rulePaint.ts` catalogContainerVariantPaint — 작성한 weight 가 이김) 이고, DOM 은 수동
    //   `Link.css` 의 `[data-standalone]` 블록이 같은 값. 밑줄 축은 우리 Link 가 이미 rest 에서
    //   없음 (hover 에만) 이라 바뀌는 것이 weight 뿐이다.
    containerVariants: {
      standalone: {
        true: { styles: { "font-weight": "500" } },
      },
    },
    variants: {
      primary: {
        paint: {
          backgroundColor: {
            default: "{color.base}",
            isHovered: "{color.base}",
            isPressed: "{color.base}",
            staticColor: {
              black: {
                default: "{color.base}",
                isHovered: "{color.base}",
                isPressed: "{color.base}",
              },
              white: {
                default: "{color.base}",
                isHovered: "{color.base}",
                isPressed: "{color.base}",
              },
            },
          },
          color: {
            default: "{color.accent-content}",
            isHovered: "{color.accent-content-hover}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        alpha: 0,

        // 링크 400 (사용자 결정 2026-09-29): Canvas 는 textWeight 를, 생성 CSS 는 sizes.fontWeight 를 읽는다.
        textWeight: 400,
      },
      secondary: {
        paint: {
          backgroundColor: {
            default: "{color.base}",
            isHovered: "{color.base}",
            isPressed: "{color.base}",
            staticColor: {
              black: {
                default: "{color.base}",
                isHovered: "{color.base}",
                isPressed: "{color.base}",
              },
              white: {
                default: "{color.base}",
                isHovered: "{color.base}",
                isPressed: "{color.base}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            isHovered: "{color.accent-content}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        alpha: 0,

        textWeight: 400,
      },
    },
    sizes: {
      // ADR-151 B4 (2026-07-16): lineHeight 토큰 pair 명시 — 미정의 시 DOM 은 상속 1.5(md 21px),
      //   Skia layout 은 estimateTextHeight fallback(md 16px) 으로 3자 발산. Description/Button 동형.
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.none}",
        height: 0,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.none}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        fontWeight: 400,
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    textDecoration: "underline",
    structure: {
      archetype: "button",
      element: "a",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "fit-content",
      },
      composition: {
        rootSelectors: {
          "&": {
            styles: {
              "text-decoration": "underline",
              // (the old manual `Link.css` root — ADR-345; its other declarations lost to the generated sheet that
              //  loads after it: the transition · corner · underline-at-rest · font weight · display ones)
              position: "relative",
              gap: "var(--spacing)",
              outline: "none",
            },
          },
        },
        delegation: [],
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // (forced colors: a disabled link reads as grey text)
        color: { forcedColors: { isDisabled: "GrayText" } },
        // S2 `Link.tsx` (2026-11-18): only a standalone quiet Link rests without its underline — an
        //   inline Link keeps it (accessibility); hover and keyboard focus bring it back. (2026-12-06: no
        //   hover thickness — S2 `Link.tsx` sets none; the 1.5px was the old manual sheet's.)
        textDecoration: {
          isStandalone: {
            isQuiet: {
              default: "none",
              isHovered: "underline",
              isFocusVisible: "underline",
            },
          },
        },
        // (2026-11-14) A Nav's current Link (RAC `data-current` — its `aria-current`): bold, S2 SideNav's
        //   current row weight. The Canvas reads the same value (`navRoute.ts` `catalogNavCurrentWeight`).
        // S2 1.8.0 `isStandalone` (2026-10-10): a Link outside a paragraph is medium weight (S2 Link.tsx
        //   `fontWeight: { isStandalone: 'medium' }`; the Canvas reads the rule's `containerVariants.standalone`).
        //   The current one stays bold — it comes later in the tree.
        fontWeight: { isStandalone: "500", isCurrent: "700" },
      },
    },
  },
  ListBox: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: MENU_SURFACE_VARIANTS,
    // ADR-912 단계5 step4 (2026-06-17): ListBox.spec.containerStyles 의 layout primitive 8필드 이관
    //   (Menu/TagGroup 선례). spec 삭제 후 builder resolveContainerStylesFallback 의 catalog 합성이
    //   본 필드를 읽어 Skia/Taffy layout(column-flex/gap/padding/maxHeight)을 보강 — 누락 시
    //   resolveContainerStylesFallback("listbox") 가 {} 반환 → column-flex 붕괴(DOM 정상=비대칭 회귀).
    //   색상(background/border)은 fallback KEYS 비대상 → Skia render shell variant 가 담당. gap 은
    //   spec `{spacing.2xs}`(=2), padding 은 `{spacing.xs}`(=4) 동일.
    // ADR-171 Phase 3-b (2026-07-29): `borderWidth: 1` 추가. top-level 은 structure 에서
    //   **시각 키(background/text/border/borderRadius)만** 뺀 layout subset 인데 borderWidth 를
    //   같이 뺐다 — borderWidth 는 시각이 아니라 box-model 키다(fallback allowlist 에 있는 이유가
    //   ADR-151 B1/B2 의 "generated CSS `border: 1px solid` 를 layout 이 미반영하는 border-box 2px
    //   발산 보정 채널"). 같은 슬립을 Calendar/RangeCalendar 는 B1/B2 때 이미 고쳤고 ListBox 만
    //   남아 있었다 — 실측 DOM h=52 / 캔버스 50 (Δ2, `catalogComponentBox.browser.test.ts`).
    //   생성기는 top-level 을 읽지 않고(`buildVirtualSpecs`) `resolveCatalogContainerBase` 는
    //   structure 에서 이미 같은 값을 받으므로, 변화는 캔버스 대체 경로 하나뿐이다.
    // 2026-07-29 사용자 결정: `maxHeight: "300px"` 고정값 제거. 컨테이너 높이는 내용이
    //   정하고, 잘라야 하면 요소별로 저작한다 — catalog 가 전 인스턴스에 300 을 강제할
    //   근거가 없다. `overflow:auto` 는 남긴다(높이를 저작하면 그때 스크롤이 살아난다).
    // 2026-10-13 (사용자 「listbox 를 RAC 레퍼런스 테마 기준으로」): the reference
    //   `ListBox.css` — no gap, a 0.5px border and the radius + spacing (12) corners. The 4 between
    //   the border and the items is the list's padding, not the items' margins (사용자 2026-10-13
    //   「margin은 없애고 react-aria-ListBox 에 padding으로」 — the reference puts it on the items).
    //   Its fixed sizes (250 wide · 100–300 high) stay out — 2026-07-29 사용자 결정: the author
    //   sizes the container.
    containerStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "0px",
      padding: "{spacing.xs}",
      width: "100%",
      // overflow 는 두지 않는다 (사용자 결정 2026-11-13) — 아래 structure 주석.
      outline: "none",
      borderWidth: "{border.width.hairline}",
    },
    // ADR-295 후속: S2 picker `listbox({size})` (`ComboBox.tsx`) — the list's font is the picker size's control
    //   font, and its size is its items' (`CATALOG_SIZE_PROPAGATION` Select · ComboBox → ListBox → ListBoxItem).
    sizes: {
      XS: {
        paddingX: 4,
        fontSize: "{typography.text-2xs}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
      S: {
        paddingX: 4,
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
      M: {
        paddingX: 4,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
      L: {
        paddingX: 4,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
      XL: {
        paddingX: 4,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
    },
    structure: {
      archetype: "collection",
      element: "div",
      containerStyles: {
        background: "{color.container}",
        text: "{color.neutral}",
        border: "{color.border}",
        borderWidth: "{border.width.hairline}",
        borderRadius: "{radius.xl}",
        padding: "{spacing.xs}",
        gap: "0px",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        // maxHeight 제거 — 위 top-level 주석 참조 (2026-07-29). 두 층을 같이 지워야
        //   생성 CSS(`.react-aria-ListBox { max-height }`)와 캔버스가 함께 풀린다.
        // overflow 도 두지 않는다 (사용자 결정 2026-11-13): `auto` 면 flex item 의 자동 최소 크기가 0 이라,
        //   높이가 정해진 세로 flex 부모 (Height 100% page body) 가 넘칠 때 목록을 눌렀다 (Chrome 과 Canvas
        //   엔진 같은 규칙). 스크롤은 picker 팝오버 안 목록만 — 아래 `overflow.inPopover` (S2 Picker ·
        //   ComboBox `listbox` 의 `overflow: auto`).
        outline: "none",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // (a drop over the list — the focus ring colours, S2 `isDropTarget`; was the sheet's `outline: 2px solid accent`)
        outline: {
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isDropTarget: "-1px" },
        // ADR-297 Phase 3c — a picker's list in its Popover (the RAC reference `.dropdown-listbox` — was
        //   `rootSelectors["&:is(.react-aria-Popover *)"]`): no box of its own; an empty one keeps a row.
        display: { inPopover: "block" },
        overflow: { inPopover: "auto" },
        border: { inPopover: "none" },
        // S2 Picker · ComboBox: Popover `padding="none"` + 목록 `padding: 8` — 두 picker 의 한 값.
        padding: { inPopover: "var(--spacing-sm)" },
        background: {
          inPopover: "transparent",
          isDropTarget: "color-mix(in srgb, var(--accent) 8%, transparent)",
        },
        borderRadius: { inPopover: "inherit" },
        minHeight: { inPopover: { isEmpty: "var(--spacing-2xl)" } },
        // (a document node's option row height — the Builder's own pickers have their own copy, ADR-305 `styles/widgets/ListBox.css`)
        "--lb-control-h": {
          inPopover: {
            isCatalogNode: {
              default: "var(--catalog-token-size-height-M)",
              size: {
                XS: "var(--catalog-token-size-height-XS)",
                S: "var(--catalog-token-size-height-S)",
                L: "var(--catalog-token-size-height-L)",
                XL: "var(--catalog-token-size-height-XL)",
              },
            },
          },
        },
      },
      // 2026-10-13 (사용자 「listbox 를 RAC 레퍼런스 테마 기준으로」) — the reference
      //   `ListBox.css` (stack · vertical) for a list standing on its own (a picker's list — in a
      //   Popover — is the reference's `.dropdown-listbox`, its own sheet). Over the manual
      //   `ListBox.css` (the Builder's own lists read their ADR-305 copy, `styles/widgets/ListBox.css` — not this
      //   generated sheet), hence the more specific selectors:
      //   - no item margins — the list's padding (4) holds the items off its border (사용자
      //     2026-10-13); the items do not shrink (`catalogListItemFlexShrink`);
      //   - a 0.5px line under each item but the last, inset 12 a side (`::after` — the Canvas
      //     draws it, `listBoxItem` `_lastItem`), hidden on a selected item, light between two;
      //   - adjacent selected items join: the touching corners square (multiple selection —
      //     사용자 2026-10-13 「인접한 두개를 선택시 border radius 가 인접한부분은 제외」);
      //   - the label 500 and the description in the item's color (their sizes — the ListBoxItem rule's
      //     `sizeSelectors`), the section header.
      //   (No margin between sections — the reference has none; G5 example 1's `--spacing-md` was
      //   the old starter's.)
      composition: {
        delegation: [],
        // S2 체크리스트 §4.1 (2026-11-22): S2 `PickerSection` puts a Divider after itself
        //   (`ComboBox.tsx` `separatorWrapper` — 12 high around the 2px line, `edge-to-text` = the item
        //   height × 3/8 at the sides): the Separator a section brings (「+ Section」 — the Menu's way).
        //   XS (not in S2) at its own height 20.
        sizeSelectors: {
          XS: { ".react-aria-Separator": { margin: "5px 7.5px" } },
          S: { ".react-aria-Separator": { margin: "5px 9px" } },
          M: { ".react-aria-Separator": { margin: "5px 12px" } },
          L: { ".react-aria-Separator": { margin: "5px 15px" } },
          XL: { ".react-aria-Separator": { margin: "5px 18px" } },
        },
        rootSelectors: {
          ...LISTBOX_ROOT_SELECTORS,
          "&:not(.react-aria-Popover *)": {
            nested: {
              // (`flex-shrink: 0`: with the reference's min-height — 32, the item's
              //   `sizes.M.minHeight` — a column list of a fixed height would squeeze a
              //   two-line item to 32, the 2026-07-22 note; it scrolls instead.)
              ".react-aria-ListBoxItem": {
                "flex-shrink": "0",
                "--listbox-separator": "var(--border)",
              },
              // (Both sides stated, 2026-12-24: a width alone left the start to the item's static
              //  position — the padding edge in a column item, the border edge in a grid one, an
              //  item with an icon — and the line began 12 early and ended 24 short.)
              ".react-aria-ListBoxItem:not(:last-child)::after": {
                content: "''",
                display: "block",
                position: "absolute",
                bottom: "0",
                "inset-inline": "calc(var(--spacing-xl) / 2)",
                "border-bottom":
                  "var(--border-width-hairline) solid var(--listbox-separator)",
              },
              ".react-aria-ListBoxItem[data-selected]": {
                "--listbox-separator": "transparent",
              },
              // (Two selected items that touch: the Canvas draws the same line and square
              //  corners — `catalogListItemEdges` `_joinPrevious` · `_joinNext`, `listbox_item`.)
              ".react-aria-ListBoxItem[data-selected]:has(+ [data-selected])": {
                "--listbox-separator": LISTBOX_JOINED_SELECTION_LINE_CSS,
                "border-end-start-radius": "0",
                "border-end-end-radius": "0",
              },
              ".react-aria-ListBoxItem[data-selected] + [data-selected]": {
                "border-start-start-radius": "0",
                "border-start-end-radius": "0",
              },
              ".react-aria-ListBoxItem[data-focus-visible]": {
                outline: "var(--focus-ring-width) solid var(--focus-ring)",
                "outline-offset": "var(--focus-ring-inset-offset)",
                "z-index": "2",
              },
              ".react-aria-ListBoxItem[data-selected][data-focus-visible]": {
                "outline-color": "var(--fg-on-accent)",
                "outline-offset": "-4px",
              },
              ".react-aria-ListBoxItem[data-selected][data-pressed]": {
                background: "var(--accent-pressed)",
              },
              // (The label is the item's text — its color the item's (the selected white); its size the
              //   item's step, the ListBoxItem rule's `sizeSelectors`.)
              '.react-aria-ListBoxItem [slot="label"]': {
                "font-weight": "500",
                color: "inherit",
              },
              // (Its text step is the item's size — the ListBoxItem rule's `sizeSelectors`.)
              '.react-aria-ListBoxItem [slot="description"]': {
                color: "inherit",
              },
              // S2 체크리스트 §4.1 (2026-11-22): S2 `description` `neutral-subdued` — a selected item keeps
              //   its on-accent text (the list's selection fill stays, 사용자 결정 2026-11-14). The Canvas
              //   reads this value (`catalogListBoxDescriptionColor`).
              '.react-aria-ListBoxItem:not([data-selected]) [slot="description"]':
                {
                  color: "var(--fg-muted)",
                },
              // (2026-11-24 S2 대조 — S2 `listboxItem` · `description` `isDisabled: 'disabled'`: a disabled
              //   item's words are the disabled color, the row not faded.)
              '.react-aria-ListBoxItem[data-disabled] [slot="description"]': {
                color: "var(--fg-disabled)",
              },
              // (No lines of its own since 2026-11-22 — S2's Divider after a section separates them,
              //   the ListBox rule's `.react-aria-Separator` place.)
              ".react-aria-ListBoxSection .react-aria-Header": {
                display: "block",
                position: "sticky",
                top: "calc(-1 * var(--border-width-hairline))",
                "z-index": "2",
                margin: "0",
                "font-size": "var(--text-xs)",
                "font-weight": "600",
                color: "var(--fg)",
                padding: "var(--spacing-xs) var(--spacing-lg)",
                background: "var(--bg-overlay)",
              },
            },
          },
          // Popover 목록의 실제 selection 부품은 item Layout이 배치한다. 옛 pseudo-check의
          // 24px gutter는 실제 부품이 없는 항목에만 적용한다. 양쪽 renderer의 기본 바깥
          // 여백은 ListBoxItem size rule의 edge-to-text가 소유한다.
          // ADR-295 후속 (사용자 결정 2026-10-31 「팝오버 안만 S2」): a picker's section header in a
          //   user component (`[data-catalog-id]` — the Builder's own pickers keep the block below,
          //   Decision 8) is S2 `listboxHeader` (`ComboBox.tsx` — Picker · ComboBox): minimum height
          //   the picker size's control height (the list's `data-size`), `centerPadding()` above and
          //   below, `edgeToText` (height × 3/8) at the sides, S2 `sectionHeading` text (ui bold),
          //   no surface or lines.
          "&[data-catalog-id]:is(.react-aria-Popover *)": {
            nested: {
              // ADR-295 후속: S2 `listboxItem` — the item's minimum height is the picker size's control
              //   height, its label centred in it (`(height − line) / 2`; the item's own line from its
              //   size block). Actual selection parts use the item's own size-based side padding.
              ".react-aria-ListBoxItem": {
                "min-height": "var(--lb-control-h)",
                "padding-top": "calc((var(--lb-control-h) - 1lh) / 2)",
                "padding-bottom": "calc((var(--lb-control-h) - 1lh) / 2)",
              },
              ".react-aria-Header": {
                "box-sizing": "border-box",
                "min-height": "var(--lb-control-h)",
                padding:
                  "calc((var(--lb-control-h) - var(--catalog-token-text-sm) * var(--catalog-token-text-sm--line-height)) / 2) calc(var(--lb-control-h) * 3 / 8)",
                "font-size": "var(--catalog-token-text-sm)",
                "line-height": "var(--catalog-token-text-sm--line-height)",
                "font-weight": "700",
                background: "transparent",
                "border-block": "0",
              },
            },
          },
          "&:is(.react-aria-Popover *)": {
            nested: {
              ".react-aria-ListBoxItem": { "font-weight": "500" },
              ".react-aria-ListBoxItem:not([data-selection-mark])": {
                padding:
                  "calc((var(--spacing-2xl) - 1lh) / 2) var(--spacing-md) calc((var(--spacing-2xl) - 1lh) / 2) var(--spacing-xl)",
              },
              ".react-aria-ListBoxItem[data-selected]:not([data-selection-mark])::before":
                {
                  content: "''",
                  position: "absolute",
                  top: "50%",
                  left: "var(--spacing-xs)",
                  translate: "0 -50%",
                  width: "var(--spacing-lg)",
                  height: "var(--spacing-lg)",
                  background: "currentColor",
                  mask: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M20 6 9 17l-5-5'/%3E%3C/svg%3E\") center / contain no-repeat",
                },
              // (No place for an Icon of no slot here: the option's check is its own part, placed by its Layout
              //   (`Icon[slot="selection"]`), and an Icon the author adds stands in the option's row, as the
              //   Canvas lays it out. Until 2026-12-29 the old slotless check's box put it over the check.)
              '.react-aria-ListBoxItem [slot="label"]': {
                "font-weight": "500",
                color: "inherit",
              },
              // (Its text step is the item's size — the ListBoxItem rule's `sizeSelectors`; S2 `description`
              //   `neutral-subdued` — a picker's list draws no selection fill, so always.)
              '.react-aria-ListBoxItem [slot="description"]': {
                color: "var(--fg-muted)",
              },
              '.react-aria-ListBoxItem[data-disabled] [slot="description"]': {
                color: "var(--fg-disabled)",
              },
              // (An item's icon sits in its grid after the check's 24 — the item's start padding; `ListBox.css`.)
              ".react-aria-Header": {
                display: "block",
                margin: "0",
                "font-size": "var(--text-xs)",
                "font-weight": "600",
                color: "var(--fg)",
                padding:
                  "var(--spacing-xs) var(--spacing-lg) var(--spacing-xs) calc(var(--spacing-xl) + var(--spacing-xs))",
                background: "var(--bg-overlay)",
                "border-block":
                  "var(--border-width-hairline) solid var(--border)",
              },
            },
          },
        },
      },
    },
  },
  ListBoxItem: {
    originSpacing: {
      "gantt-nav__create__modal__choice": {
        paddingY: 4,
      },
      "gantt-task-editor__choice": {
        paddingY: 4,
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-912 collection sub-part cutover (2026-06-14, gridlist_card escape 선례 동형):
    //   ListBoxItem.spec.render.shapes(selection/hover row-bg + icon + label fw600 +
    //   description neutral-subdued + check)를 rule + listbox_item skiaPrimitive(replace)로
    //   이전. 기본 행은 배경 없음(transparent) — selection(accent-subtle)/hover(layer-1)만
    //   row-bg 그림(escape 가 props.isSelected/state 보편 축으로 판정).
    // 2026-10-13 (사용자 「listbox 를 RAC 레퍼런스 테마 기준으로」): the reference
    //   `.react-aria-ListBoxItem` — no hover fill, the pressed highlight (`--highlight-hover` →
    //   the neutral-subtle wash), selected = the highlight pair (accent · on-accent; the item's
    //   Text children inherit it — `MANUAL_ITEM_LABEL_COLORS`). The DOM item carries
    //   `data-variant="default"` so this block reaches the sheet.
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.neutral-subtle}",
            isSelected: {
              default: "{color.accent}",
            },
            inPopover: COLLECTION_ITEM_BACKGROUND,
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: "{color.on-accent}",
            },
            inPopover: "{color.neutral}",
            // 2026-11-24 S2 대조 — S2 `listboxItem` `color.isDisabled: 'disabled'` (the row is not faded).
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            isSelected: {
              default: null,
            },
          },
        },

        // The item's own weight (`font: var(--font-size) system-ui`); its label is 500
        //   (`[slot='label']` — the ListBox part rule).
        textWeight: 400,
      },
    },
    // ADR-295 후속: S2 `listboxItem({size})` (`ComboBox.tsx` — Picker · ComboBox items) = `control({wrap, icon})`
    //   at the list's size (its picker's — `CATALOG_SIZE_PROPAGATION`): the control height as its minimum, the
    //   centring padding `(height − line) / 2`, `edge-to-text` at the sides, the control font. M keeps its
    //   notes below; the other sizes are the same form (MenuItem — S2 `menuitem` — has the same values).
    sizes: {
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.XS}",
        borderWidth: "{border.width.none}",
        fontWeight: 400,
        paddingX: ofHeight(3, 8),
        paddingY: 3,
        gap: 1,
        iconSize: 16,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.S}",
        borderWidth: "{border.width.none}",
        fontWeight: 400,
        paddingX: ofHeight(3, 8),
        paddingY: 4,
        gap: 1,
        iconSize: 16,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        // The reference's `--radius` (8).
        borderRadius: "{radius.lg}",
        // height 0 = content-fit (행 시각 = label(+description) + padding).
        height: 0,
        // S2 `menuitem` (`control({wrap, icon})` — Picker · ComboBox · Menu items): the control height M
        //   with no border, the label centred in it — paddingY = (32 − 18) / 2 = 7 (ADR-295 Phase 3c-2; the
        //   generated CSS writes the formula over the device variables). (2026-07-22: an explicit
        //   min-height drops a flex column item's automatic minimum — a fixed-height list squeezed its
        //   items; the ListBox rule's item selector gives `flex-shrink: 0`, so they stay whole and the
        //   list scrolls.)
        minHeight: "{size.height.M}",
        borderWidth: "{border.width.none}",
        // The item's weight (normal — the reference's `font` shorthand); the label slot's 500 is
        //   the ListBox rule's item selector (the Canvas's ListBox part rule).
        fontWeight: 400,
        // paddingX = S2 `edge-to-text` (height × 3/8 — desktop 12) · paddingY = the S2 centring above
        //   (desktop result).
        paddingX: ofHeight(3, 8),
        paddingY: 7,
        // label↔description 수직 간격 = S2 `listboxItem` `rowGap: space(1)` (2026-11-22 — 전 2).
        gap: 1,
        // selection indicator / icon glyph 크기 (spec iconSize 16).
        iconSize: 16,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.L}",
        borderWidth: "{border.width.none}",
        fontWeight: 400,
        paddingX: ofHeight(3, 8),
        paddingY: 10,
        gap: 1,
        iconSize: 16,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.XL}",
        borderWidth: "{border.width.none}",
        fontWeight: 400,
        paddingX: ofHeight(3, 8),
        paddingY: 13,
        gap: 1,
        iconSize: 16,
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        // ADR-171 Phase 1 (2026-07-29): 수동 `ListBox.css` 의 실효값 이관 (값 불변).
        position: "relative",
      },
      stateStyles: {
        borderRadius: { inPopover: { size: FIELD_BUTTON_CORNERS } },
        // (ADR-297 Phase 3g: the option's keyboard ring sits inside it, a selected one's deeper — was the manual
        //   `ListBox.css`)
        outline: {
          default: "none",
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          // (a drop over the option — S2 draws the drop target with the focus ring, user decision 2026-12-05)
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        background: {
          isDropTarget: "color-mix(in srgb, var(--accent) 12%, transparent)",
        },
        // (a link option is RAC's `<a>`: no underline)
        textDecoration: { isLink: "none" },
        outlineOffset: {
          isFocusVisible: {
            default: "var(--focus-ring-inset-offset)",
            isSelected: "-4px",
            inPopover: "var(--focus-ring-offset)",
          },
        },
        // (S2: a disabled option is its words' disabled color — the paint tree — not an opacity.)
        pointerEvents: { isDisabled: "none" },
        // (ADR-297 Phase 3b: the option's resting cursor — was the manual `ListBox.css` root)
        cursor: { default: "pointer", isDisabled: "not-allowed" },
        // S2 presses a picker's option (`Picker.tsx:783` · `ComboBox.tsx:467`) — not a standalone
        //   ListBox's (S2 `ListBox.tsx` has no `pressScale`).
        willChange: { inPopover: CATALOG_PRESS_WILL_CHANGE },
        transform: { isPressed: { inPopover: catalogPressTransform() } },
        transition: { inPopover: CATALOG_PRESS_TRANSITION },
      },
      // S2 체크리스트 §4.1 (2026-11-22): S2 `PickerItem` (`Picker.tsx` — Menu.tsx `label({size})` ·
      //   `description({size})`) — the label is the item's control font, medium; the description one
      //   step down (S ui-xs · M ui-sm · L ui · XL ui-lg; XS, not in S2, takes S's). One table for the
      //   generated sheet and the Canvas part rules (`compileRulePartRules`) — before, the Canvas drew
      //   the label 14 · the description 12 at every size and the sheet the description 12. A standalone
      //   list keeps its box and selection fill (사용자 결정 2026-11-14) — only the text steps.
      // The selection check (a picker's option — 사용자 결정 2026-11-22 「크기별로 키움」): S2 `PickerItem`
      //   draws `CheckmarkIcon` at `checkmarkIconSize[size]` — the ui-icon box S 10 (XS) · M 10 · L 12 ·
      //   XL 14. Our lucide check keeps its 16 at M (its strokes span 2/3 of the box — about S2's 10), the
      //   steps scale from there (× 16 / 10 — L 19.2 · XL 22.4); XS (not in S2) takes S's. Box and glyph
      //   (the Icon's font size — `catalogGlyphSize` · `Icon.tsx`).
      composition: {
        sizeSelectors: {
          XS: {
            '.react-aria-Icon[slot="selection"]': {
              width: "16px",
              height: "16px",
              "font-size": "16px",
            },
            // S2 `listboxItem` icon: `marginEnd: 'text-to-visual'` (6/14 em of the item's font, touch 8/17).
            '.react-aria-Icon[slot="icon"]': {
              "margin-inline-end": ICON_TEXT_TO_VISUAL,
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-2xs)",
              "line-height": "var(--text-2xs--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-2xs)",
              "line-height": "var(--text-2xs--line-height)",
            },
          },
          S: {
            '.react-aria-Icon[slot="selection"]': {
              width: "16px",
              height: "16px",
              "font-size": "16px",
            },
            // S2 `listboxItem` icon: `marginEnd: 'text-to-visual'` (6/14 em of the item's font, touch 8/17).
            '.react-aria-Icon[slot="icon"]': {
              "margin-inline-end": ICON_TEXT_TO_VISUAL,
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-xs)",
              "line-height": "var(--text-xs--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-2xs)",
              "line-height": "var(--text-2xs--line-height)",
            },
          },
          M: {
            '.react-aria-Icon[slot="selection"]': {
              width: "16px",
              height: "16px",
              "font-size": "16px",
            },
            // S2 `listboxItem` icon: `marginEnd: 'text-to-visual'` (6/14 em of the item's font, touch 8/17).
            '.react-aria-Icon[slot="icon"]': {
              "margin-inline-end": ICON_TEXT_TO_VISUAL,
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-sm)",
              "line-height": "var(--text-sm--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-xs)",
              "line-height": "var(--text-xs--line-height)",
            },
          },
          L: {
            '.react-aria-Icon[slot="selection"]': {
              width: "19.2px",
              height: "19.2px",
              "font-size": "19.2px",
            },
            // S2 `listboxItem` icon: `marginEnd: 'text-to-visual'` (6/14 em of the item's font, touch 8/17).
            '.react-aria-Icon[slot="icon"]': {
              "margin-inline-end": ICON_TEXT_TO_VISUAL,
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-base)",
              "line-height": "var(--text-base--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-sm)",
              "line-height": "var(--text-sm--line-height)",
            },
          },
          XL: {
            '.react-aria-Icon[slot="selection"]': {
              width: "22.4px",
              height: "22.4px",
              "font-size": "22.4px",
            },
            // S2 `listboxItem` icon: `marginEnd: 'text-to-visual'` (6/14 em of the item's font, touch 8/17).
            '.react-aria-Icon[slot="icon"]': {
              "margin-inline-end": ICON_TEXT_TO_VISUAL,
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-lg)",
              "line-height": "var(--text-lg--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-base)",
              "line-height": "var(--text-base--line-height)",
            },
          },
        },
        rootSelectors: LISTBOX_ITEM_ROOT_SELECTORS,
        delegation: [],
      },
    },
  },
  Menu: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-256 후속 4 (2026-10-09): a Menu node is RAC's `Menu` — the list — wherever it stands (in
    //   its MenuTrigger's Popover, open in an Autocomplete). The trigger is the MenuTrigger's
    //   Button node (its look the Button's): the top level is the list panel, the same values as
    //   `structure` (ListBox 동형). 종전 (ADR-151 B7 · 2026-10-06) top level 은 trigger 버튼
    //   (variant 색 · Button padding) 이었다 — Menu 노드가 trigger 와 목록을 같이 맡던 때.
    variants: MENU_SURFACE_VARIANTS,
    containerStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "{spacing.2xs}",
      padding: "{spacing.xs}",
      width: "100%",
      maxHeight: "300px",
      overflow: "auto",
      outline: "none",
      borderWidth: "{border.width.thin}",
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.md}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.md}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.md}",
        height: 0,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.md}",
        height: 0,
      },
    },
    structure: {
      archetype: "collection",
      element: "div",
      containerStyles: {
        background: "{color.container}",
        text: "{color.neutral}",
        border: "{color.border}",
        borderWidth: "{border.width.thin}",
        borderRadius: "{radius.md}",
        padding: "{spacing.xs}",
        gap: "{spacing.2xs}",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        maxHeight: "300px",
        overflow: "auto",
        outline: "none",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
      // S2 Menu는 Popover의 표면을 쓰고 목록은 8px inset만 갖는다.
      // standalone Menu의 표면은 유지하고 portal 안에서만 부모가 표면을 소유한다.
      composition: {
        delegation: [],
        // 2026-11-18 S2 Menu `Divider` (`dividerPlacement` — `gridColumn 2 / -2` · `marginY: size(5)`):
        //   between the items' `edge-to-text` columns (the item height × 3/8), 5 above and below.
        sizeSelectors: {
          S: { ".react-aria-Separator": { margin: "5px 9px" } },
          M: { ".react-aria-Separator": { margin: "5px 12px" } },
          L: { ".react-aria-Separator": { margin: "5px 15px" } },
          XL: { ".react-aria-Separator": { margin: "5px 18px" } },
        },
        externalStyles: [
          {
            selector:
              '.react-aria-Popover[data-trigger="MenuTrigger"][data-size]',
            styles: {
              padding: "0",
              width: "fit-content",
              // (S2 `menu` `maxWidth: { isPopover: 320 }` — a sizing number: touch × 1.25 — inside S2
              //  `Popover`'s `maxWidth: calc(100vw - 24px)`, which this declaration replaces: both bound it.)
              "max-width": `min(${scaledLengthRef(320)}, calc(100vw - 24px))`,
            },
            nested: [
              {
                selector: "> .react-aria-Menu",
                styles: {
                  background: "transparent",
                  border: "none",
                  "border-radius": "0",
                  "box-shadow": "none",
                  outline: "none",
                  padding: "8px",
                  gap: "0",
                },
              },
            ],
          },
          {
            selector:
              '.react-aria-Popover[data-trigger="SubmenuTrigger"][data-size]',
            styles: {
              padding: "0",
              width: "fit-content",
              // (S2 `menu` `maxWidth: { isPopover: 320 }` — a sizing number: touch × 1.25 — inside S2
              //  `Popover`'s `maxWidth: calc(100vw - 24px)`, which this declaration replaces: both bound it.)
              "max-width": `min(${scaledLengthRef(320)}, calc(100vw - 24px))`,
            },
            nested: [
              {
                selector: "> .react-aria-Menu",
                styles: {
                  background: "transparent",
                  border: "none",
                  "border-radius": "0",
                  "box-shadow": "none",
                  outline: "none",
                  padding: "8px",
                  gap: "0",
                },
              },
            ],
          },
        ],
      },
    },
  },
  MenuItem: {
    // ADR-297 Phase 3g — the selection glyph of a selectable menu's item (옛 수동 `Menu.css` — 지금은 아래 열 규칙과 함께 이 rule 의 것).
    partStateStyles: {
      // ADR-345 — what `Menu.css` held for a catalog item: the selection column of a selectable menu. An empty
      //   column is reserved whether or not the item is selected (so choosing one does not move its label —
      //   the starter's `check` grid column); the glyph below fills it. Its width is `1em` of the item's size font.
      '&[data-selection-mode="single"]::before': SELECTION_COLUMN,
      '&[data-selection-mode="multiple"]::before': SELECTION_COLUMN,
      '&[data-selection-mode="multiple"]%::before': {
        content: { isSelected: '"✓" / ""' },
      },
      '&[data-selection-mode="single"]%::before': {
        content: { isSelected: '"●" / ""' },
      },
      // an authored selection mark node (a reference Check · Dot — `data-selection-mark`) is the mark: the
      //   glyph column steps aside so the two do not overlap (a Cascader row's check node too, the item rule
      //   being the MenuItem's)
      "&[data-selection-mark][data-selection-mode]::before": {
        display: "none",
      },
    },
    defaultSize: "M",
    defaultVariant: "default",
    variants: {
      default: {
        paint: {
          backgroundColor: COLLECTION_ITEM_BACKGROUND,
        },
      },
    },
    // ADR-295 Phase 3c-3c ③: S2 `menuitem` = `control({ shape: 'default', icon: true })` — the control height as its
    //   minimum, the centring padding (`(height − line) / 2`), `edge-to-text` (height × 3/8) at both ends, an icon
    //   `text-to-visual` before its label; its size is its Menu's (`CATALOG_SIZE_PROPAGATION.Menu`).
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.sm}",
        borderWidth: "{border.width.none}",
        height: 0,
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 4,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.md}",
        borderWidth: "{border.width.none}",
        height: 0,
        minHeight: "{size.height.M}",
        paddingX: ofHeight(3, 8),
        paddingY: 7,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.lg}",
        borderWidth: "{border.width.none}",
        height: 0,
        minHeight: "{size.height.L}",
        paddingX: ofHeight(3, 8),
        paddingY: 10,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.xl}",
        borderWidth: "{border.width.none}",
        height: 0,
        minHeight: "{size.height.XL}",
        paddingX: ofHeight(3, 8),
        paddingY: 13,
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      // 2026-11-18 S2 `menuitem`: a grid — `checkmark icon label keyboard descriptor` with the
      //   description under the label (S2's areas, its `value` column unused here). No column gap:
      //   S2 spaces the parts with their own margins (an absent part leaves an empty track), and a
      //   1px row gap under a description (`space(1)`).
      containerStyles: {
        display: "grid",
        gridTemplateColumns: "auto auto minmax(0, 1fr) auto auto",
        alignItems: "center",
        columnGap: "0px",
        rowGap: "1px",
      },
      stateStyles: {
        // RAC MenuItem은 public variant 축이 없다. CSS는 같은 칠 트리를 클래스에 적용한다.
        background: COLLECTION_ITEM_BACKGROUND,
        outline: { default: "none" },
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // S2 `Menu.tsx:844` — every menu item presses (`transition: 'transform'`, `Menu.tsx:307`).
        ...PRESS_STATE,
        transition: CATALOG_PRESS_TRANSITION,
        // ADR-297 Phase 3c — a link item (RAC's `<a>`) keeps the item's text look (was `rootSelectors["&[href]"]`)
        textDecoration: { isLink: "none" },
        color: { isLink: "inherit" },
      },
      // ADR-259 Phase 1 (R4): a link MenuItem is RAC's `<a>` — no browser link underline or link
      //   color (the reference's `&[href]`): it keeps its Menu's text color like any item.
      composition: {
        // ADR-295 Phase 3c-3c ③: S2 menu `label` = the control font, medium; `description` one step down
        //   (`ui-xs` · `ui-sm` · `ui` · `ui-lg`) — the item's Text slots (a Text's own rule is the body font).
        sizeSelectors: {
          S: {
            // S2 checkmark · checkbox `marginEnd: text-to-control`, icon `marginEnd: text-to-visual`.
            '.react-aria-Icon[slot="selection"]': {
              "margin-right": "{length.typography.text-xs*10/14}",
            },
            '.react-aria-Checkbox[slot="selection"]': {
              "margin-right": "{length.typography.text-xs*10/14}",
            },
            '.react-aria-Icon[slot="icon"]': {
              "margin-right": "{length.typography.text-xs*6/14~8/17}",
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-xs)",
              "line-height": "var(--text-xs--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-2xs)",
              "line-height": "var(--text-2xs--line-height)",
            },
          },
          M: {
            // S2 checkmark · checkbox `marginEnd: text-to-control`, icon `marginEnd: text-to-visual`.
            '.react-aria-Icon[slot="selection"]': {
              "margin-right": "{length.typography.text-sm*10/14}",
            },
            '.react-aria-Checkbox[slot="selection"]': {
              "margin-right": "{length.typography.text-sm*10/14}",
            },
            '.react-aria-Icon[slot="icon"]': {
              "margin-right": "{length.typography.text-sm*6/14~8/17}",
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-sm)",
              "line-height": "var(--text-sm--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-xs)",
              "line-height": "var(--text-xs--line-height)",
            },
          },
          L: {
            // S2 checkmark · checkbox `marginEnd: text-to-control`, icon `marginEnd: text-to-visual`.
            '.react-aria-Icon[slot="selection"]': {
              "margin-right": "{length.typography.text-base*10/14}",
            },
            '.react-aria-Checkbox[slot="selection"]': {
              "margin-right": "{length.typography.text-base*10/14}",
            },
            '.react-aria-Icon[slot="icon"]': {
              "margin-right": "{length.typography.text-base*6/14~8/17}",
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-base)",
              "line-height": "var(--text-base--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-sm)",
              "line-height": "var(--text-sm--line-height)",
            },
          },
          XL: {
            // S2 checkmark · checkbox `marginEnd: text-to-control`, icon `marginEnd: text-to-visual`.
            '.react-aria-Icon[slot="selection"]': {
              "margin-right": "{length.typography.text-lg*10/14}",
            },
            '.react-aria-Checkbox[slot="selection"]': {
              "margin-right": "{length.typography.text-lg*10/14}",
            },
            '.react-aria-Icon[slot="icon"]': {
              "margin-right": "{length.typography.text-lg*6/14~8/17}",
            },
            '.react-aria-Text[slot="label"]': {
              "font-size": "var(--text-lg)",
              "line-height": "var(--text-lg--line-height)",
              "font-weight": "500",
            },
            '.react-aria-Text[slot="description"]': {
              "font-size": "var(--text-base)",
              "line-height": "var(--text-base--line-height)",
            },
          },
        },
        // 2026-11-18 S2 grid areas (`menuitem` `gridTemplateAreas`): the selection mark, the icon, the
        //   label over its description, the keyboard shortcut and the submenu chevron (S2 `descriptor`,
        //   `marginStart: 8` as the keyboard's).
        staticSelectors: {
          '.react-aria-Icon[slot="selection"]': {
            "grid-column": "1",
            "grid-row": "1",
          },
          '.react-aria-Checkbox[slot="selection"]': {
            "grid-column": "1",
            "grid-row": "1",
          },
          '.react-aria-Icon[slot="icon"]': {
            "grid-column": "2",
            "grid-row": "1",
          },
          '.react-aria-Text[slot="label"]': {
            "grid-column": "3",
            "grid-row": "1",
          },
          '.react-aria-Text[slot="description"]': {
            "grid-column": "3",
            "grid-row": "2",
          },
          ".react-aria-Keyboard": {
            "grid-column": "4",
            "grid-row": "1",
            "margin-left": "var(--spacing-sm)",
          },
          '.react-aria-Icon[slot="descriptor"]': {
            "grid-column": "5",
            "grid-row": "1",
            "margin-left": "var(--spacing-sm)",
          },
        },
        rootSelectors: {},
        delegation: [],
      },
    },
  },
  Meter: {
    defaultVariant: "informative",
    defaultSize: "M",
    // ADR-913 동형: label-position:side (Skia resolveActiveContainerVariants 소비 — 부모 flex-row).
    //   CSS 대칭 = structure.composition.containerVariants["label-position"], 자식 order 는 implicitStyles.
    containerVariants: PROGRESS_LABEL_SIDE_VARIANTS,
    variants: {
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
      },
      // S2 1.8.0 값 정렬 (2026-10-10): warning → notice.
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
      },
      // S2 1.8.0 값 정렬 (2026-10-10): critical → negative.
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.sm}",
        height: scaled(4),
        minWidth: "{size.bar.min-width}", // S2 `bar-utils.ts` `bar()` — Meter 도 ProgressBar 와 같은 최소 · 최대 폭 (ADR-295 Phase 3c-2b)
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.sm}",
        height: scaled(6),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.md}",
        height: scaled(8),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.lg}",
        height: scaled(10),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
    },
    structure: {
      archetype: "progress",
      element: "div",
      containerStyles: {
        display: "grid",
        gridTemplateAreas: '"label value" "bar bar"',
        gridTemplateColumns: "1fr auto",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
      composition: {
        layout: "grid",
        containerStyles: {
          "box-sizing": "border-box",
          "row-gap": "var(--spacing-xs)",
          "column-gap": "var(--spacing-md)",
          width: "100%",
          color: "var(--fg)",
          "font-size": "var(--text-sm)",
          "--fill-color": "var(--informative-visual)",
        },
        staticSelectors: {
          ".react-aria-Label": {
            "grid-area": "label",
            "white-space": "nowrap",
          },
          ".value": {
            "grid-area": "value",
            "font-size": "var(--text-sm)",
            color: "var(--fg-muted)",
            "white-space": "nowrap",
          },
          ".bar": {
            "grid-area": "bar",
            "box-shadow": "var(--inset-shadow-xs)",
            "forced-color-adjust": "none",
            height: scaledLengthRef(6),
            "border-radius": "var(--radius-sm)",
            overflow: "hidden",
            // (사용자 판정 2026-10-09: Meter track 은 회색 — MeterTrack rule 의 neutral-subtle 과 같은 값.)
            background: "var(--bg-muted)",
          },
          ".fill": {
            background: "var(--fill-color)",
            height: "100%",
            transition: "width 200ms ease-out",
            "forced-color-adjust": "auto",
          },
        },
        containerVariants: {
          // ADR-913 동형: label-position:side — progress 3요소(label/track/value) grid→flex-row.
          //   부모 flex-row + 자식 order(track 중간, value 끝) + track flex:1. Skia 자식 order 는
          //   implicitStyles ProgressBar/Meter 분기가 동일 값 주입 (D3 대칭).
          "label-position": {
            side: {
              styles: {
                display: "flex",
                "flex-direction": "row",
                "align-items": "center",
              },
              nested: [
                { selector: ".bar", styles: { order: "1", flex: "1" } },
                { selector: ".value", styles: { order: "2" } },
              ],
            },
          },
          variant: {
            informative: {
              styles: {
                "--fill-color": "var(--informative-visual)",
              },
            },
            positive: {
              styles: {
                "--fill-color": "var(--positive-visual)",
              },
            },
            // S2 1.8.0 값 정렬 (2026-10-10): warning → notice, critical → negative.
            notice: {
              styles: {
                "--fill-color": "var(--notice-visual)",
              },
            },
            negative: {
              styles: {
                "--fill-color": "var(--negative-visual)",
              },
            },
          },
          disabled: {
            true: {
              styles: {
                opacity: "0.38",
                cursor: "not-allowed",
                "pointer-events": "none",
              },
            },
          },
        },
        // S2 static color (`bar-utils.ts` — over a colored ground): track = `--static-<tone>-300`, fill =
        //   `-900`, label · value = the static color. The Canvas draws the same from `staticAlpha` and the
        //   children's derived `staticColor`.
        rootSelectors: {
          '&[data-static-color="white"]': {
            styles: {
              "--fill-color": "var(--static-white-900)",
              color: "var(--color-white)",
            },
          },
          '&[data-static-color="white"] .bar': {
            styles: { background: "var(--static-white-300)" },
          },
          '&[data-static-color="white"] :is(.react-aria-Label, .value)': {
            styles: { color: "var(--color-white)" },
          },
          '&[data-static-color="black"]': {
            styles: {
              "--fill-color": "var(--static-black-900)",
              color: "var(--color-black)",
            },
          },
          '&[data-static-color="black"] .bar': {
            styles: { background: "var(--static-black-300)" },
          },
          '&[data-static-color="black"] :is(.react-aria-Label, .value)': {
            styles: { color: "var(--color-black)" },
          },
        },
        // 막대 두께 = S2 `progress-bar-thickness-*` 4 · 6 · 8 · 10 (기본 6 — `Meter.tsx` · `ProgressBar.tsx` trackStyles,
        //   ADR-295 Phase 3c-3c). S2 는 터치에서 × 1.25 (sizing) — 여기는 desktop 값.
        sizeSelectors: {
          S: {
            ".bar": {
              height: scaledLengthRef(4),
              "border-radius": "var(--radius-sm)",
            },
            ".value": {
              "font-size": "var(--text-xs)",
            },
          },
          M: {
            ".bar": {
              height: scaledLengthRef(6),
              "border-radius": "var(--radius-sm)",
            },
            ".value": {
              "font-size": "var(--text-sm)",
            },
          },
          L: {
            ".bar": {
              height: scaledLengthRef(8),
              "border-radius": "var(--radius-lg)",
            },
            ".value": {
              "font-size": "var(--text-base)",
            },
          },
          XL: {
            ".bar": {
              height: scaledLengthRef(10),
              "border-radius": "var(--radius-lg)",
            },
            ".value": {
              "font-size": "var(--text-lg)",
            },
          },
        },
        delegation: [],
      },
    },
  },
  // ADR-256 Phase 7b: the filled part of a Meter's track (`div.fill`). It takes its owner's variant
  //   (`catalogDerivedProps`); its color is the owner's DOM `--fill-color` (Meter `composition`
  //   variant block — informative · positive · notice · negative).
  MeterFill: {
    contrastFace: "none",
    defaultVariant: "informative",
    defaultSize: "M",
    variants: {
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.informative-visual}",
            isHovered: "{color.informative-visual}",
            isPressed: "{color.informative-visual}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },

        // (A static color fills at S2 `transparent-overlay-900` — 0.94.)
        staticAlpha: S2_STATIC_OVERLAY_ALPHA[900],
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.positive-visual}",
            isHovered: "{color.positive-visual}",
            isPressed: "{color.positive-visual}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },

        // (A static color fills at S2 `transparent-overlay-900` — 0.94.)
        staticAlpha: S2_STATIC_OVERLAY_ALPHA[900],
      },
      // S2 1.8.0 값 정렬 (2026-10-10): warning → notice.
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.notice-visual}",
            isHovered: "{color.notice-visual}",
            isPressed: "{color.notice-visual}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },

        // (A static color fills at S2 `transparent-overlay-900` — 0.94.)
        staticAlpha: S2_STATIC_OVERLAY_ALPHA[900],
      },
      // S2 1.8.0 값 정렬 (2026-10-10): critical → negative.
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-visual}",
            isHovered: "{color.negative-visual}",
            isPressed: "{color.negative-visual}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },

        // (A static color fills at S2 `transparent-overlay-900` — 0.94.)
        staticAlpha: S2_STATIC_OVERLAY_ALPHA[900],
      },
    },
    // ADR-256 후속 11: the track's corners (the DOM fill is clipped by the rounded `.bar`; the Canvas
    //   clips to a rectangle, so the fill takes the track radius — a partial fill's end is rounded).
    sizes: {
      S: { borderRadius: "{radius.sm}" },
      M: { borderRadius: "{radius.sm}" },
      L: { borderRadius: "{radius.lg}" },
      XL: { borderRadius: "{radius.lg}" },
    },
    structure: PROGRESS_FILL_STRUCTURE,
  },
  MeterTrack: {
    defaultVariant: "informative",
    defaultSize: "M",
    variants: {
      // The track's own box (neutral-subtle — the Meter sheet's `.bar` --bg-muted); its fill is the
      //   MeterFill node (ADR-256 Phase 7b).
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // (A value-fill track: a static color paints it at S2 `transparent-overlay-300` — 0.17.)
        fillBar: "{color.informative}",

        staticAlpha: S2_STATIC_OVERLAY_ALPHA[300],
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // (A value-fill track: a static color paints it at S2 `transparent-overlay-300` — 0.17.)
        fillBar: "{color.positive}",

        staticAlpha: S2_STATIC_OVERLAY_ALPHA[300],
      },
      // S2 1.8.0 값 정렬 (2026-10-10): warning → notice.
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // (A value-fill track: a static color paints it at S2 `transparent-overlay-300` — 0.17.)
        fillBar: "{color.notice}",

        staticAlpha: S2_STATIC_OVERLAY_ALPHA[300],
      },
      // S2 1.8.0 값 정렬 (2026-10-10): critical → negative.
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // (A value-fill track: a static color paints it at S2 `transparent-overlay-300` — 0.17.)
        fillBar: "{color.negative}",

        staticAlpha: S2_STATIC_OVERLAY_ALPHA[300],
      },
    },
    // ADR-256 후속 11: the corners of the ProgressBar · Meter sheet's `.bar` · `.fill` (per size).
    sizes: PROGRESS_TRACK_SIZES,
    structure: PROGRESS_TRACK_STRUCTURE,
  },
  MeterValue: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    // S2 `valueStyles` = `fieldLabel()` — `neutral-subdued` (Meter.tsx · ProgressBar.tsx), the
    // label row's color.
    defaultVariant: "informative",
    defaultSize: "M",
    variants: {
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral-subdued}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        textWeight: 400,
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral-subdued}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        textWeight: 400,
      },
      // S2 1.8.0 값 정렬 (2026-10-10): warning → notice.
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral-subdued}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        textWeight: 400,
      },
      // S2 1.8.0 값 정렬 (2026-10-10): critical → negative.
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral-subdued}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        // (The value is the page's 400 in the DOM — the sheet states no weight: without it the
        //  Canvas drew the shape builder's fallback 500, 1.2 times the Preview's ink — 2026-12-24.)
        textWeight: 400,
      },
    },
    sizes: VALUE_LABEL_SIZES,
    structure: PROGRESS_VALUE_STRUCTURE,
  },
  Modal: {
    defaultVariant: "default",
    defaultSize: "M",
    // S2 1.8.1 `Modal.tsx` `modalOverlayStyles.bg: transparent-black-500` — the scrim under an open
    // modal (a Dialog that opens its own modal reads it too). Canvas backdrop · DOM `ModalOverlay`.
    underlay: "{color.overlay-backdrop}",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Modal.tsx:145` `--s2-container-bg: layer-2` (the box under the Dialog).
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      M: {
        // 사용자 2026-10-22 「`.react-aria-Modal { padding: 24px 24px }` 은 제거되는 게 맞다」: RAC
        //   starter `.react-aria-Modal` 은 padding 이 없다 — 본체 여백은 안의 Dialog 가 준다
        //   (Dialog rule paddingX/Y 24). 옛 24 는 spec 시대 값의 잔재 (ADR-912 단계5 step4, 2026-06-16)
        //   라 Modal 24 + Dialog 24 로 두 번 들어갔다 — Local page 카드가 본체를 열자 (ADR-279 후속)
        //   Canvas 에서도 드러났다. Calendar 선례 (`3f68a06b2`) 처럼 0 으로 명시.
        paddingX: 0,
        paddingY: 0,
        gap: 8,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.xl}",
        height: 0,
      },
    },
    structure: {
      archetype: "overlay",
      element: "div",
      // ADR-303 (사용자 결정 2 a, 2026-11-08): S2 `Modal.tsx` 는 boxShadow 가 없다 — 열린 Modal 은
      //   underlay (`overlay-backdrop`) 가 바탕과 분리한다 (Hub drop-shadow 「오버레이가 있으면 추가
      //   그림자는 필요 없다」). ADR-166 의 `{shadow.lg}` (= dragged) 상시 그림자 · 서열 주석은 대체됐다.
      composition: {
        rootSelectors: {},
        delegation: [],
        // S2 체크리스트 §9.3 (2026-11-23): S2 `Modal.tsx` `size` — the box's width per size (S 400 · M 480 ·
        //   L 640 · XL 960, at most 90vw · 90vh), `fullscreen` 20 in from every viewport edge,
        //   `fullscreenTakeover` the whole viewport, square. No size = no width: the Dialog's own
        //   (S2 `CustomDialog` passes an unset size through). The Dialog in a sized Modal fills it
        //   (S2 dialog `size: full`). Canvas: `catalogContainerVariantRootRules` · part rules.
        containerVariantsOverride: true,
        containerVariants: {
          size: {
            ...Object.fromEntries(
              (
                [
                  ["S", 400],
                  ["M", 480],
                  ["L", 640],
                  ["XL", 960],
                ] as const
              ).map(([size, width]) => [
                size,
                {
                  styles: {
                    // (S2 sizing numbers — touch × 1.25.)
                    width: scaledLengthRef(width),
                    "max-width": "90vw",
                    // (S2 `90%` of its wrapper — the viewport's height; a fixed box's `%` is not the
                    //  Canvas engine's viewport, so the unit says it.)
                    "max-height": "90vh",
                  },
                  nested: [
                    {
                      selector: "> .react-aria-Dialog",
                      styles: { width: "100%" },
                    },
                  ],
                },
              ]),
            ),
            fullscreen: {
              styles: {
                width: "calc(100% - 40px)",
                height: "calc(100% - 40px)",
                "max-width": "none",
                "max-height": "none",
              },
              nested: [
                {
                  selector: "> .react-aria-Dialog",
                  styles: { width: "100%", height: "100%" },
                },
              ],
            },
            fullscreenTakeover: {
              styles: {
                width: "100%",
                height: "100%",
                "max-width": "none",
                "max-height": "none",
                "border-radius": "0",
              },
              nested: [
                {
                  selector: "> .react-aria-Dialog",
                  styles: {
                    width: "100%",
                    height: "100%",
                    "border-radius": "0",
                  },
                },
              ],
            },
          },
        },
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        // ADR-297 Phase 3c — a DialogTrigger's Modal (was `rootSelectors["&[data-dialog-trigger]"]`)
        position: { isDialogTrigger: "relative" },
        maxHeight: { isDialogTrigger: "90vh" },
      },
    },
  },
  Nav: {
    originSpacing: {
      "component-navigation-menu": {
        columnGap: 4,
      },
      "component-navigation-menu__disclosure__panel": {
        columnGap: 12,
        rowGap: 8,
      },
      "component-navigation-menu__resources__panel": {
        columnGap: 12,
        rowGap: 8,
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          // 2026-11-14 (사용자 「S2 대응 없음 컴포넌트를 S2 패턴으로」): S2 에 칠하는 탐색 막대가 없다 — 묶음
          //   컨테이너는 상자를 칠하지 않는다 (Toolbar · Pagination 과 같다). 바탕 · 높이 · 여백은 작성 값.
          backgroundColor: {
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        gap: 8,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        gap: 12,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        gap: 16,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "container",
      element: "nav",
      // (The row layout is the rule's — both consumers read it; the DOM renderer no longer sets it inline.)
      containerStyles: {
        display: "flex",
        alignItems: "center",
      },
    },
  },
  NumberField: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    sizes: withFieldBox(
      {
        // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
        //   재생성용 (NumberField.spec.sizes 미러). padding 은 composition.layout=flex-column root
        //   ownsContainerBox → 미emit 이라 보강 불요(gap 만).
        XS: {
          paddingX: 4,
          fontSize: "{typography.text-2xs}",
          borderRadius: "{radius.xs}",
          height: 0,
          gap: centerPadding("XS"),
        },
        S: {
          paddingX: 8,
          fontSize: "{typography.text-xs}",
          borderRadius: controlRadiusToken("S"),
          height: 0,
          gap: centerPadding("S"),
        },
        M: {
          paddingX: 12,
          fontSize: "{typography.text-sm}",
          borderRadius: controlRadiusToken("M"),
          height: 0,
          gap: centerPadding("M"),
        },
        L: {
          paddingX: 16,
          fontSize: "{typography.text-base}",
          borderRadius: controlRadiusToken("L"),
          height: 0,
          gap: centerPadding("L"),
        },
        XL: {
          paddingX: 24,
          fontSize: "{typography.text-lg}",
          borderRadius: controlRadiusToken("XL"),
          height: 0,
          gap: centerPadding("XL"),
        },
      },
      ...FIELD_BOX_NUMBER,
    ),
    // ADR-913 후속 fix (2026-06-19): label-position:side 를 grid → flex-row 로 통일 (DateField/
    //   TimeField 동형). 기존 grid 정의는 CSS 만 grid 였고 Skia getSideLabelParentStyle 은 flex-row
    //   시뮬레이션이라 CSS↔Skia 비대칭이었다(+ factory inline flexDirection:column 이 CSS specificity
    //   로 grid selector 를 이겨 실제로는 양쪽 다 column 으로 무력화). flex-row 로 통일하면 generated
    //   CSS = Skia(getSideLabelParentStyle) 대칭 + Label fit-content 옆 정렬. Skia 는 styles 만 사용
    //   (nested DOM selector 는 generated CSS 전용 제외).
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        // ADR-259 Phase 2: the S2 prefix in the control Group (`FIELD_PREFIX_*`).
        staticSelectors: { ...FIELD_PREFIX_STATIC },
        sizeSelectors: { ...FIELD_PREFIX_SIZES },
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
          color: "var(--fg)",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        // ADR-253: the Group only places its parts. S2 NumberField (`NumberField.tsx`): the control
        //   Group is the field's box (S2 `FieldGroup` — it draws the Input rule's box with or without
        //   a prefix, `CATALOG_BOXED_FIELDS`), the value is an instance of the Input origin with its box
        //   laid down, and the steppers are instances of the Button origin (secondary — S2 gray-100)
        //   inside the box: S2 `inputButton` squares (`{size.field-button.<S>}` S 16 · M 20 · L 24 ·
        //   XL 32). The spacing is the parts' own layout, not margins (2026-11-13): the Group's gap is
        //   S2's stepper gap (S 8 · M 4 · L 8 · XL 8) and its end padding the stepper end margin
        //   (S 2 · M 4 · L 6 · XL 6); the Input has no end padding (사용자 2026-11-13 — the gap is the room,
        //   `fieldPrefix.ts` `catalogFieldBoxStyle` · `catalogFieldBoxInputEnd`). Corners: the
        //   template positions.
        delegation: [
          {
            // A stepper: the S2 field-button square, centred in the box's row (the box's height).
            childSelector: ".react-aria-Button",
            prefix: "nf-btn",
            bridges: {
              flex: "0 0 auto",
            },
          },
        ],
      },
    },
  },
  Pagination: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 2026-11-14 (사용자 「S2 대응 없음 컴포넌트를 S2 패턴으로」): S2 · RAC 에 Pagination 이 없다 — 가장 가까운
    //   조립은 버튼 묶음 `ActionButtonGroup.tsx:64-89` (간격 XS · S 4, M ~ XL 8, 상자 칠 · 상태 칠 없음).
    //   묶음의 size 는 안의 버튼 것 (`CATALOG_SIZE_PROPAGATION.Pagination`).
    sizes: ACTION_GROUP_SIZES,
    structure: {
      archetype: "default",
      element: "nav",
      // ADR-171 Phase 1 (2026-07-29): 수동 `Table.css` 의 Pagination 규칙 실효값 이관.
      //   archetype "default" base 가 emit 하던 inline-flex / center 는 실효가 아니었다 (값 불변).
      containerStyles: {
        display: "flex",
        // (2026-11-14, 사용자 「Pagination width · height fit-content」) 버튼 줄만큼의 상자 — 그전에는 flex
        //   block 이라 부모 폭을 채웠다.
        width: "fit-content",
        height: "fit-content",
        // ADR-223 (2026-09-18): 미지정 archetype base 가 DOM 에만 주던 align-items:center 를 geometry
        //   채널로 이관 — row 의도와 일치하고 Skia 도 같은 값을 읽는다.
        alignItems: "center",
      },
      composition: {
        // (ADR-297 후속 ④: the page buttons are Button instances — their paint is the Button rule's tree per
        //  instance variant, on both consumers. The pre-node-tree renderer's `.pagination-*` blocks and the
        //  `--btn-*` variables the manual Button sheet read are gone — 2026-11-14: no node carries those
        //  classes, and the variables overrode the buttons' own size font in the DOM only.)
        delegation: [],
      },
    },
  },
  Paragraph: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-151 B22 잔여 (2026-07-16): Text 동형 — generated CSS base `width: 100%` 를
    //   layout 이 미소비 (flex 부모에서 fit-content 80 vs CSS 350 실측). layout
    //   fallback 채널(top-level)로 공급. CSS 는 기존 규칙 그대로 — generated CSS diff 0.
    containerStyles: {
      width: "100%",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        // ADR-912 위험군 해소(2026-06-04): Paragraph spec render.shapes fontWeight 400 ↔
        //   buildCatalogShapes fallback 500 drift 차단. variant.textWeight=400 명시.
        textWeight: 400,
      },
    },
    sizes: TEXT_SIZES,
    structure: TEXT_BLOCK_STRUCTURE,
  },
  Popover: {
    originSpacing: {
      "component-popover__content-region": {
        rowGap: 12,
      },
      "component-previewtrigger__content-region": {
        rowGap: 12,
      },
      "component-appheader--navigation__info__content": {
        rowGap: 8,
      },
      "component-appheader--navigation__notifications__content": {
        rowGap: 8,
      },
      "component-appheader--search__info__content": {
        rowGap: 8,
      },
      "component-appheader--search__notifications__content": {
        rowGap: 8,
      },
      "component-table__cell-editor__body": {
        paddingX: 8,
        paddingY: 8,
        gap: 16,
      },
      "component-gantt__cell-editor__body": {
        paddingX: 8,
        paddingY: 8,
        gap: 16,
      },
      "component-contextualhelp__body": {
        paddingTop: 24,
        paddingRight: 24,
        paddingBottom: 24,
        paddingLeft: 24,
      },
    },
    defaultVariant: "surface",
    defaultSize: "M",
    variants: {
      accent: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Popover.tsx:83` `--s2-container-bg: layer-2` — every variant's surface.
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.accent-content}",
          },
        },
      },
      neutral: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Popover.tsx:83` `--s2-container-bg: layer-2` — every variant's surface.
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.neutral-subtle}",
          },
        },
      },
      surface: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `Popover.tsx:83` `--s2-container-bg: layer-2` — every variant's surface.
            default: "{color.layer-2}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
    },
    // S2 Popover.tsx: 고정 size 폭, 8px 기본 content inset, size 무관 10px 모서리.
    // (No font — S2 `Popover` declares none: its content takes the page's, `.claude/rules/text-font.md`
    //  2026-11-24; was text-sm 14.)
    sizes: {
      S: {
        width: 336,
        paddingX: 8,
        paddingY: 8,
        gap: 0,
        borderRadius: "{radius.lg}",
        borderWidth: 0,
        height: 0,
      },
      M: {
        width: 416,
        paddingX: 8,
        paddingY: 8,
        gap: 0,
        borderRadius: "{radius.lg}",
        borderWidth: 0,
        height: 0,
      },
      L: {
        width: 576,
        paddingX: 8,
        paddingY: 8,
        gap: 0,
        borderRadius: "{radius.lg}",
        borderWidth: 0,
        height: 0,
      },
    },
    structure: {
      archetype: "overlay",
      element: "div",
      // 2026-07-25: overlay elevation 정본 이관. 값은 수동 `Popover.css` 의 실효값
      //   (index.css 로드 순서상 마지막이라 승리하던 선언) 그대로 — 시각 불변.
      //   **Why**: 그림자 정본이 수동 CSS 에만 있어 catalog 를 읽는 Style Panel 이
      //   Appearance → Box Shadow 를 "none" 으로 표시했다(D3 위반 — 수동 CSS 독립 정의).
      //   ADR-166 Phase 2: `{shadow.md}` = SP2 `elevated`. 구 값의 기하(0 4px 12px)가 SP2
      //   `elevated` 최상위 레이어와 정확히 일치하므로 근사가 아니라 **출처 복귀**다(ADR §9-4).
      //   ADR-166 Phase 4: 구 `popover_shadow` primitive(테마 무관 상수, 실측 결과 캔버스 출력
      //   0)를 은퇴시켜, 이 값이 DOM·Skia 양쪽의 유일한 그림자 소스가 됐다.
      containerStyles: {
        boxShadow: "{shadow.md}",
        maxWidth: "100%",
        outline: "1px solid var(--popover-outline)",
        // ADR-171 Phase 1 (2026-07-29): 수동 `Popover.css` 의 실효값 이관 (값 불변).
        display: "flex",
        flexDirection: "column",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          ...POPOVER_ROOT_SELECTORS,
          "&": {
            ...POPOVER_ROOT_SELECTORS["&"],
            styles: {
              ...POPOVER_ROOT_SELECTORS["&"]!.styles,
              "max-width": "calc(100vw - 24px)",
            },
          },
          // S2 체크리스트 §9.3 (6-6) — S2 `EditableCell`'s popover (`TableView.tsx` `editPopover`
          //   padding 8 · its Form `width: full` · `gap: 16` · the quiet cancel · save ActionButtons —
          //   `editableCell.components.tsx`). Runtime chrome — not nodes (S2 draws them itself).
          // (S2's padding 8 on the popover's body: `&` keys carry no styles — the root's are its
          //  containerStyles · state tree, ADR-297 G3 (e).)
          "& > .catalog-edit-cell-body": {
            styles: {
              padding: "8px",
              "box-sizing": "border-box",
              display: "flex",
              "align-items": "center",
              gap: "var(--spacing-lg)",
              width: "100%",
            },
          },
          "& > .catalog-edit-cell-body > .react-aria-Form": {
            styles: { flex: "1 1 auto", "min-width": "0" },
          },
          "& .catalog-edit-cell-actions": {
            styles: { display: "flex", "flex-shrink": "0" },
          },
          "& .catalog-edit-cell-button": {
            styles: {
              display: "inline-flex",
              "align-items": "center",
              "justify-content": "center",
              width: "var(--catalog-token-size-height-M)",
              height: "var(--catalog-token-size-height-M)",
              padding: "0",
              border: "none",
              "border-radius": "8px",
              background: "transparent",
              color: "inherit",
              outline: "none",
            },
          },
          "& .catalog-edit-cell-button:is([data-hovered], [data-pressed], [data-focus-visible])":
            { styles: { background: "var(--neutral-surface-hover)" } },
          "& .catalog-edit-cell-button[data-focus-visible]": {
            styles: {
              outline: "var(--focus-ring-width) solid var(--focus-ring)",
              "outline-offset": "var(--focus-ring-offset)",
            },
          },
        },
      },
    },
  },
  ProgressBar: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-913 동형: label-position:side (Skia resolveActiveContainerVariants 소비 — 부모 flex-row).
    //   CSS 대칭 = structure.composition.containerVariants["label-position"], 자식 order 는 implicitStyles.
    containerVariants: PROGRESS_LABEL_SIDE_VARIANTS,
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.sm}",
        height: scaled(4),
        minWidth: "{size.bar.min-width}", // S2 `bar-utils.ts` `minWidth: 48` (`size()` — 터치 60, ADR-295 Phase 3c-2)
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.sm}",
        height: scaled(6),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.md}",
        height: scaled(8),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.md}",
        height: scaled(10),
        minWidth: "{size.bar.min-width}",
        maxWidth: scaled(768),
        gap: 4,
        columnGap: 12, // S2 `bar-utils.ts` `columnGap: 12` (side 라벨 ↔ 막대 ↔ 값) — `gap` 뒤에 나와 column 축만 덮는다
      },
    },
    structure: {
      archetype: "progress",
      element: "div",
      containerStyles: {
        display: "grid",
        gridTemplateAreas: '"label value" "bar bar"',
        gridTemplateColumns: "1fr auto",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
      composition: {
        layout: "grid",
        containerStyles: {
          "box-sizing": "border-box",
          "row-gap": "var(--spacing-xs)",
          "column-gap": "var(--spacing-md)",
          width: "100%",
          color: "var(--fg)",
          "font-size": "var(--text-sm)",
          "--fill-color": "var(--accent-content)",
          "--track-color": "var(--accent-subtle)",
        },
        staticSelectors: {
          ".react-aria-Label": {
            "grid-area": "label",
            "white-space": "nowrap",
          },
          ".value": {
            "grid-area": "value",
            "font-size": "var(--text-sm)",
            color: "var(--fg-muted)",
            "white-space": "nowrap",
          },
          ".bar": {
            "grid-area": "bar",
            "box-shadow": "var(--inset-shadow-xs)",
            "forced-color-adjust": "none",
            height: scaledLengthRef(6),
            "border-radius": "var(--radius-sm)",
            overflow: "hidden",
            "will-change": "transform",
            background: "var(--track-color)",
          },
          ".fill": {
            "border-radius": "var(--radius-sm)",
            background: "var(--fill-color)",
            height: "100%",
            transition: "width 200ms ease-out",
          },
        },
        containerVariants: {
          // ADR-913 동형: label-position:side — progress 3요소(label/track/value) grid→flex-row.
          //   부모 flex-row + 자식 order(track 중간, value 끝) + track flex:1. Skia 자식 order 는
          //   implicitStyles ProgressBar/Meter 분기가 동일 값 주입 (D3 대칭).
          "label-position": {
            side: {
              styles: {
                display: "flex",
                "flex-direction": "row",
                "align-items": "center",
              },
              nested: [
                { selector: ".bar", styles: { order: "1", flex: "1" } },
                { selector: ".value", styles: { order: "2" } },
              ],
            },
          },
          indeterminate: {
            true: {
              nested: [
                {
                  // ADR-256 G5 (example 14): the reference's indeterminate fill keeps its box (the
                  //   whole track) and moves only its paint — the Canvas lays out the same box
                  //   (`catalogProgressFillLayout`) and draws it still.
                  selector: ".fill",
                  styles: {
                    width: "100%",
                    "border-radius": "inherit",
                    animation:
                      "ProgressBar-indeterminate 1.5s infinite ease-in-out",
                    "will-change": "opacity",
                  },
                },
              ],
            },
          },
          disabled: {
            true: {
              styles: {
                opacity: "0.38",
                cursor: "not-allowed",
                "pointer-events": "none",
              },
            },
          },
        },
        // S2 static color (`bar-utils.ts` — over a colored ground): track = `--static-<tone>-300`, fill =
        //   `-900`, label · value = the static color. The Canvas draws the same from `staticAlpha` and the
        //   children's derived `staticColor`.
        rootSelectors: {
          '&[data-static-color="white"]': {
            styles: {
              "--fill-color": "var(--static-white-900)",
              "--track-color": "var(--static-white-300)",
              color: "var(--color-white)",
            },
          },
          '&[data-static-color="white"] :is(.react-aria-Label, .value)': {
            styles: { color: "var(--color-white)" },
          },
          '&[data-static-color="black"]': {
            styles: {
              "--fill-color": "var(--static-black-900)",
              "--track-color": "var(--static-black-300)",
              color: "var(--color-black)",
            },
          },
          '&[data-static-color="black"] :is(.react-aria-Label, .value)': {
            styles: { color: "var(--color-black)" },
          },
        },
        // 막대 두께 = S2 `progress-bar-thickness-*` 4 · 6 · 8 · 10 (기본 6 — `Meter.tsx` · `ProgressBar.tsx` trackStyles,
        //   ADR-295 Phase 3c-3c). S2 는 터치에서 × 1.25 (sizing) — 여기는 desktop 값.
        sizeSelectors: {
          S: {
            ".bar": {
              height: scaledLengthRef(4),
              "border-radius": "var(--radius-sm)",
            },
            ".fill": {
              "border-radius": "var(--radius-sm)",
            },
            ".value": {
              "font-size": "var(--text-xs)",
            },
          },
          M: {
            ".bar": {
              height: scaledLengthRef(6),
              "border-radius": "var(--radius-sm)",
            },
            ".fill": {
              "border-radius": "var(--radius-sm)",
            },
            ".value": {
              "font-size": "var(--text-sm)",
            },
          },
          L: {
            ".bar": {
              height: scaledLengthRef(8),
              "border-radius": "var(--radius-lg)",
            },
            ".fill": {
              "border-radius": "var(--radius-md)",
            },
            ".value": {
              "font-size": "var(--text-base)",
            },
          },
          XL: {
            ".bar": {
              height: scaledLengthRef(10),
              "border-radius": "var(--radius-lg)",
            },
            ".fill": {
              "border-radius": "var(--radius-lg)",
            },
            ".value": {
              "font-size": "var(--text-lg)",
            },
          },
        },
        animations: {
          indeterminate: {
            keyframes: {
              "0%, 100%": {
                opacity: "1",
              },
              "50%": {
                opacity: "0.4",
              },
            },
            reducedMotion: {
              "transition-duration": "0s",
            },
          },
        },
        delegation: [],
      },
    },
  },
  ProgressBarTrack: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.accent-subtle}",
            isHovered: "{color.accent-subtle}",
            isPressed: "{color.accent-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },

        // (A value-fill track: a static color paints it at S2 `transparent-overlay-300` — 0.17.)
        fillBar: "{color.accent-content}",

        staticAlpha: S2_STATIC_OVERLAY_ALPHA[300],
      },
    },
    // ADR-256 후속 11: the corners of the ProgressBar · Meter sheet's `.bar` · `.fill` (per size).
    sizes: PROGRESS_TRACK_SIZES,
    structure: PROGRESS_TRACK_STRUCTURE,
  },
  // ADR-256 Phase 7a: the filled part of a ProgressBar's track (reference `div.fill`). It takes its
  //   owner's variant (`catalogDerivedProps`); its color is the owner's DOM `--fill-color` (ProgressBar
  //   `composition` variant block) — default · accent: accent, neutral: neutral-subdued. Its box
  //   (radius · height) is the ProgressBar sheet's `.fill` (part rule), its width `{percentage}%`.
  ProgressBarFill: {
    contrastFace: "none",
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.accent-content}",
            isHovered: "{color.accent-content}",
            isPressed: "{color.accent-content}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },

        // (A static color fills at S2 `transparent-overlay-900` — 0.94.)
        staticAlpha: S2_STATIC_OVERLAY_ALPHA[900],
      },
    },
    // ADR-256 후속 11: the corners of the ProgressBar · Meter sheet's `.bar` · `.fill` (per size).
    sizes: {
      S: { borderRadius: "{radius.sm}" },
      M: { borderRadius: "{radius.sm}" },
      L: { borderRadius: "{radius.md}" },
      XL: { borderRadius: "{radius.lg}" },
    },
    structure: PROGRESS_FILL_STRUCTURE,
  },
  ProgressBarValue: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    // S2 `valueStyles` = `fieldLabel()` — `neutral-subdued` (Meter.tsx · ProgressBar.tsx), the
    // label row's color.
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral-subdued}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
        },
        // (The value is the page's 400 in the DOM — the sheet states no weight: without it the
        //  Canvas drew the shape builder's fallback 500, 1.2 times the Preview's ink — 2026-12-24.)
        textWeight: 400,
      },
    },
    sizes: VALUE_LABEL_SIZES,
    structure: PROGRESS_VALUE_STRUCTURE,
  },
  ProgressCircle: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
              white: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
            },
          },
        },
      },
    },
    // ADR-295 후속: 지름 = S2 `ProgressCircle.tsx` wrapper `size` (rem × `--s2-scale` — 터치 × 1.25) → `scaled`.
    //   선 굵기 = S2 `strokeWidth` S 2 · M 3 · L 4 (`pxToRem` — 터치에서도 그대로).
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: scaled(16),
        indicator: { strokeWidth: 2 },
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: scaled(32),
        indicator: { strokeWidth: 3 },
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: scaled(64),
        indicator: { strokeWidth: 4 },
      },
    },
    structure: {
      archetype: "progress",
      element: "div",
      containerStyles: {
        display: "grid",
        // 지름은 줄어들지 않는다 — DOM 어댑터 (`ProgressCircle.tsx`) 가 늘 `flex-shrink: 0` 이었고
        //   Canvas 는 그 값을 몰라 높이가 정해진 세로 flex 부모에서 원을 눌렀다 (사용자 보고 2026-11-13
        //   「ProgressCircle 높이 0」). 두 consumer 가 이 값을 같이 읽는다.
        flexShrink: "0",
      },
    },
  },
  Radio: {
    contrastFace: "container",
    // ADR-297 Phase 3g — the ring's states (옛 수동 `Radio.css`); 선택 고리 두께는 위 size 선택자.
    partStateStyles: {
      "& .react-aria-RadioButton% .indicator": toggleBoxPart(RADIO_RING_STATE),
    },
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-912 단계 5 step 2: replace-primitive measurement generic 전환 — variant.textWeight=400
    //   (Radio.spec label fontWeight 미emit → 측정 fallback 400 정합). [[Checkbox 참조]]
    variants: {
      default: {
        paint: {
          backgroundColor: RADIO_RING_STATE.background,
          borderColor: RADIO_RING_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
      emphasized: {
        paint: {
          backgroundColor: RADIO_RING_STATE.background,
          borderColor: RADIO_RING_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
    },
    sizes: {
      // ADR-912 단계5 step4 toggle-indicator 그룹 (2026-06-16): Radio.spec 삭제 대비 gap/paddingX/
      //   paddingY 보강 (Radio.css size 별 gap 6/8/10/12 + padding 0px 0px 정합). indicator(boxSize/
      //   dotSize)는 generated CSS 미emit(수동/React) → rule 불요.
      // indicator 채널 배선 (2026-08-21, design-data 감사 §1-3): Skia `radio` primitive 는
      //   size.indicator.{boxSize,dotSize} 를 읽으나 catalog 부재로 전 size 20/8 고정이었다.
      // ADR-295 Phase 3c-2b: 고리 = S2 `controlSize('sm')` (토큰 — 터치 × 1.25), 선택 고리 두께 = (높이 − 4) / 2
      //   라 가운데 흰 점은 늘 4 (`RADIO_DOT` — DOM 은 `RADIO_INDICATOR_SELECTORS`).
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: { boxSize: "{size.height-sm.S}", dotSize: RADIO_DOT },
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: { boxSize: "{size.height-sm.M}", dotSize: RADIO_DOT },
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: { boxSize: "{size.height-sm.L}", dotSize: RADIO_DOT },
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: { boxSize: "{size.height-sm.XL}", dotSize: RADIO_DOT },
      },
    },
    // ADR-256 Phase 3 (2026-10-08): 레퍼런스 `RadioField > RadioButton (div.indicator + 글자) + Description`.
    //   이 rule 의 요소는 RAC `RadioField` (`div`) — 누르는 자리 · 도움말을 세로로. indicator · 글자의 행 (종전
    //   이 요소의 inline-flex 행 · size 별 gap) 은 `.react-aria-RadioButton` 블록 (`--radio-button-gap`, sizes
    //   파생). focus 표시는 RadioButton 의 것.
    structure: {
      archetype: "toggle-indicator",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        // (2e-2 — it was `Radio.css`'s `width: fit-content`, which the Canvas box rule restated: a radio keeps
        //  its content width inside the group's stretching items column.)
        width: "fit-content",
      },
      stateStyles: {
        cursor: { isDisabled: "not-allowed" },
        // (2e-2 — it was `Radio.css`: the ring paints its own colours, forced colors hand them back.)
        forcedColorAdjust: { default: "none", forcedColors: "auto" },
      },
      composition: {
        staticSelectors: {
          // (S2 `alignItems: baseline` + `CenterBaseline` — the indicator on the first line: rows from the
          //  top, the indicator's top margin in `toggleFieldLayout`, 2026-11-15.)
          ".react-aria-RadioButton": {
            display: "inline-flex",
            "align-items": "flex-start",
            gap: "var(--radio-button-gap)",
          },
        },
        rootSelectors: {
          ...RADIO_INDICATOR_SELECTORS,
          // (2e-2 — what `Radio.css` gave a catalog Radio, DOM only: the positioned root with the default
          //  text step's line, the ring's solid 2px edge · block box · 200ms transition. The ring's size,
          //  radius and colours are the entries above and the states.)
          "&": {
            styles: {
              position: "relative",
              "line-height": "var(--catalog-token-text-base--line-height)",
            },
          },
          "& .react-aria-RadioButton .indicator": {
            styles: {
              display: "block",
              "flex-shrink": "0",
              "box-sizing": "border-box",
              "border-style": "solid",
              "border-width": "var(--border-width-thick)",
              transition: "all 0.2s ease",
            },
          },
        },
        delegation: [
          {
            // 행 gap — 크기별 gap 을 root 에 `--radio-button-gap` 으로 (sizes 파생, `variables: "auto"`).
            childSelector: ".react-aria-RadioButton",
            prefix: "radio-button",
            variables: "auto",
            autoKeys: ["gap"],
          },
          // (S2 field grid — help text start · distance, indicator on the first line: `toggleLayout.ts`.)
          ...toggleFieldLayout("radio", ".indicator", "item"),
        ],
      },
    },
  },
  RadioGroup: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: TOGGLE_GROUP_VARIANTS,
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS root `gap: Npx`
      //   재생성용 (RadioGroup.spec.sizes 미러). 자식 .radio-items gap 은 composition
      //   containerVariants.size 의 --radio-items-gap 별도 경로. padding 미emit(ownsContainerBox).
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 8,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 12,
      },
      L: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 16,
      },
      XL: {
        fontSize: "{typography.text-xl}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: 20,
      },
    },
    // ADR-912 단계5 step4 (2026-06-17): RadioGroup.spec.composition.containerVariants 의
    //   label-position:side Skia 복구 — CheckboxGroup 동형(spec 삭제 91c2be0dd 로 side variant 회귀).
    //   catalog fallback 메커니즘 + 본 필드. CSS 변수/orientation nested 는 DOM generated CSS 전용.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      // S2는 그룹 전체를 흐리게 하지 않는다. 상태 색상은 각 부품이 소비한다.
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        // (2e-2 — it was the manual sheet's `[data-radio-size] .react-aria-Radio`: the group's size gives its
        //  items' text step. DOM only — the Canvas reads each item's own size.)
        sizeSelectors: {
          S: {
            ".react-aria-Radio": {
              "font-size": "var(--catalog-token-text-sm)",
              "line-height": "var(--catalog-token-text-sm--line-height)",
            },
          },
          M: {
            ".react-aria-Radio": {
              "font-size": "var(--catalog-token-text-base)",
              "line-height": "var(--catalog-token-text-base--line-height)",
            },
          },
          L: {
            ".react-aria-Radio": {
              "font-size": "var(--catalog-token-text-lg)",
              "line-height": "var(--catalog-token-text-lg--line-height)",
            },
          },
          XL: {
            ".react-aria-Radio": {
              "font-size": "var(--catalog-token-text-xl)",
              "line-height": "var(--catalog-token-text-xl--line-height)",
            },
          },
        },
        containerStyles: {
          color: "var(--fg)",
          "--radio-items-gap": toggleItemsGap("M"),
        },
        containerVariants: {
          size: toggleItemsGapSizes("--radio-items-gap"),
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          // S2 labelAlign (2026-10-09): the side label column's text alignment — the label's
          //   `text-align: var(--form-label-align, start)` above reads it (as the fields' block).
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
          orientation: {
            vertical: {
              nested: [
                {
                  selector: ".radio-items",
                  styles: {
                    display: "flex",
                    "flex-direction": "column",
                    gap: "var(--radio-items-gap)",
                  },
                },
              ],
            },
            horizontal: {
              nested: [
                {
                  selector: ".radio-items",
                  styles: {
                    display: "flex",
                    "flex-direction": "row",
                    "align-items": "center",
                    // (S2 가로: `flexWrap: 'wrap'` — 좁으면 다음 줄로, 줄 사이 `rowGap: '--field-gap'` (세로와
                    //  같은 --radio-items-gap), 항목 사이 `columnGap: 16` — 크기와 무관.)
                    "flex-wrap": "wrap",
                    "row-gap": "var(--radio-items-gap)",
                    "column-gap": "var(--spacing-lg)",
                  },
                },
              ],
            },
          },
        },
        delegation: [],
      },
    },
  },
  RangeCalendar: {
    originSpacing: {
      "component-rangecalendar__months": {
        gap: 24,
      },
      // (each month's heading group stands over its grid — the header row's gap is the months')
      "component-rangecalendar__header": {
        gap: 24,
      },
    },
    // ADR-297 Phase 3g — the day cells' selected · focus (옛 수동 `RangeCalendar.css` · `CalendarCommon.css` —
    //   기간 시작 · 끝의 원과 띠는 수동 sheet 에 남는다).
    partStateStyles: {
      [RANGE_BAND]: { position: { isSelected: "relative" } },
      [`${RANGE_BAND}::before`]: RANGE_BAND_STATE,
      [`${RANGE_BAND}:has(> [data-selection-start])::before`]: RANGE_BAND_START,
      [`${RANGE_BAND}:first-child::before`]: RANGE_BAND_START,
      [`& .react-aria-CalendarGridBody td:has(> [data-outside-month]) + td:has(> .react-aria-CalendarCell%):not(:has(> [data-selection-start][data-selection-end]))::before`]:
        RANGE_BAND_START,
      [`${RANGE_BAND}:has(> [data-selection-end])::before`]: RANGE_BAND_END,
      [`${RANGE_BAND}:last-child::before`]: RANGE_BAND_END,
      [`${RANGE_BAND}:has(+ td > [data-outside-month])::before`]:
        RANGE_BAND_END,
      "& .react-aria-CalendarCell%": RANGE_CALENDAR_CELL_STATE,
      "& .react-aria-CalendarCell%::before": CALENDAR_CELL_UNAVAILABLE,
      "& .react-aria-CalendarCell%::after": {
        background: {
          isToday: {
            isSelected: {
              default: "var(--accent)",
              // ADR-344 — the start · end cells' face is `accent-fill` (manual sheet) → the mark takes its text role.
              isSelectionStart: {
                default: "var(--fg-on-accent-fill)",
                isInvalid: "var(--fg-on-negative)",
              },
              isSelectionEnd: {
                default: "var(--fg-on-accent-fill)",
                isInvalid: "var(--fg-on-negative)",
              },
            },
            isDisabled: "var(--fg-disabled)",
          },
        },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 2026-07-07 전수조사 fix: top-level containerStyles 추가 — Calendar 동형(spec 삭제 +
    //   structure.composition 부재). structure.containerStyles(width:fit-content)가 layout
    //   fallback 경로 A·B 둘 다 미도달 → 부모 flex-column stretch 발산. top-level 승격으로 경로 A
    //   도달. 상세는 Calendar rule 주석 참조.
    containerStyles: CALENDAR_CONTAINER_STYLES,
    // 사용자 2026-10-13 「RAC, RSC 레퍼런스 모두 border 가 존재하지 않고 padding 도 없다」: RAC
    //   starter `.react-aria-Calendar` · S2 `calendarStyles` 둘 다 border · padding · 배경이 없다 —
    //   picker 안 달력의 여백은 Popover 의 padding (S2 `CalendarPopover` · Popover rule).
    sizes: {
      // ADR-912 단계5 step4 date-color (2026-06-16): paddingX/paddingY/gap 보강 —
      //   RangeCalendar.spec(=...CalendarSpec spread) 삭제 대비 generated RangeCalendar.css
      //   (padding NNpx NNpx / gap NNpx) diff-0 유지. 값은 (구) CalendarSpec.sizes 와 동일
      //   (RangeCalendar 는 시각 = Calendar — selector 이름만 차이).
      M: {
        paddingX: 0,
        paddingY: 0,
        gap: 24,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: 0,
        iconSize: 26,
      },
    },
    structure: CALENDAR_STRUCTURE,
  },
  SearchField: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // minWidth 없음 (ADR-295 Phase 3c-2): S2 TextField · SearchField 에는 min-width 가 없다 (2026-08-21 의 1.5 × · 3 ×
    //   높이는 Spectrum 1). 빌더 위젯은 이 시트를 싣지 않는다 — 295 전 하한은 빌더 사본 (ADR-305 `styles/widgets/`) 이 가진다.
    sizes: withFieldBox(
      {
        // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
        //   재생성용 (SearchField.spec.sizes 미러). paddingY 는 composition.layout=flex-column root 가
        //   ownsContainerBox → padding 미emit 이라 보강 불요(gap 만).
        S: {
          fontSize: "{typography.text-xs}",
          borderRadius: "{radius.sm}",
          height: 0,
          gap: centerPadding("S"),
        },
        M: {
          fontSize: "{typography.text-sm}",
          borderRadius: "{radius.md}",
          height: 0,
          gap: centerPadding("M"),
        },
        L: {
          fontSize: "{typography.text-base}",
          borderRadius: "{radius.lg}",
          height: 0,
          gap: centerPadding("L"),
        },
        XL: {
          fontSize: "{typography.text-lg}",
          borderRadius: "{radius.xl}",
          height: 0,
          gap: centerPadding("XL"),
        },
      },
      ...FIELD_BOX_SEARCH,
    ),
    // 2026-11-13 (사용자 「SearchField 는 NumberField 처럼 S2 구조로 — margin 제외」): S2 SearchField is
    //   `Label + FieldGroup(SearchIcon + Input + ClearButton) + HelpText` — the field's column (side: S2
    //   `field()` grid `auto 1fr`), as NumberField. Was the RAC reference's flat grid (ADR-256 G5 example 5:
    //   the glyph over the Input's start, the clear button over its end by margins).
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-06-24: width fit-content → 100% (field 패밀리 정본, TextField 와 동형 정정).
          width: "100%",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열: S2 `field()` grid — 라벨 1열 (글자 폭), 상자 · 도움말 · 오류 문구 2열 (NumberField 와 같다).
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
          // S2 omits the clear button while the field is empty or read-only (RAC's `data-empty` ·
          //   `data-readonly` — the Canvas reads the same authored states, `presence.ts`). `--sf-no-clear`: the
          //   Input keeps the end padding then (`catalogFieldBoxInputEndCss`).
          empty: {
            true: {
              styles: { "--sf-no-clear": "1" },
              nested: [
                {
                  selector: ".react-aria-Group > .react-aria-Button",
                  styles: { display: "none" },
                },
              ],
            },
          },
          readonly: {
            true: {
              styles: { "--sf-no-clear": "1" },
              nested: [
                {
                  selector: ".react-aria-Group > .react-aria-Button",
                  styles: { display: "none" },
                },
              ],
            },
          },
        },
        // The control Group is the field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`: the Input rule's box
        //   on `.react-aria-FieldBox`, pill corners from the template, its start padding the fields'
        //   `edge-to-text` and no end padding — `fieldPrefix.ts` `boxEnd`). In it, in order: the
        //   search glyph (an Icon — S2 `1lh`), the Input (no padding of its own beside the clear button) and the clear
        //   button (an instance of the Button origin — S2 `ClearButton`: the control height wide, the box's
        //   inner height tall), the box's gap 8 between them (사용자 2026-11-13). No margins.
        delegation: [
          {
            // The browser's own clear button of `<input type="search">` — S2 hides it (`SearchField.tsx`
            //   `&::-webkit-search-cancel-button { display: none }`): the field's clear button is the Button
            //   (사용자 2026-11-13 「입력 시 기본 x 와 중복되어 x 가 두 개」).
            childSelector: ".react-aria-Input::-webkit-search-cancel-button",
            bridges: {
              display: "none",
            },
          },
          {
            // The search glyph: S2 `size: '1lh'` — the field text's line height.
            childSelector: ".react-aria-Group > .react-aria-Icon",
            prefix: "sf-icon",
            variables: {
              XS: {
                "--sf-icon-size":
                  "{length.typography.text-2xs--line-height*1/1}",
              },
              S: {
                "--sf-icon-size":
                  "{length.typography.text-xs--line-height*1/1}",
              },
              M: {
                "--sf-icon-size":
                  "{length.typography.text-sm--line-height*1/1}",
              },
              L: {
                "--sf-icon-size":
                  "{length.typography.text-base--line-height*1/1}",
              },
              XL: {
                "--sf-icon-size":
                  "{length.typography.text-lg--line-height*1/1}",
              },
            },
            bridges: {
              flex: "0 0 auto",
              height: "auto",
            },
          },
          {
            childSelector: ".react-aria-Group > .react-aria-Icon svg",
            bridges: {
              width: "var(--sf-icon-size)",
              height: "var(--sf-icon-size)",
            },
          },
          {
            // S2 ClearButton: the control height wide (`controlSize()`), the box's inner height tall.
            childSelector: ".react-aria-Group > .react-aria-Button",
            prefix: "sf-btn",
            variables: {
              XS: {
                "--sf-btn-size": "{length.size.height.XS*1/1}",
                "--sf-btn-height": "{length.size.height.XS*1/1-4}",
              },
              S: {
                "--sf-btn-size": "{length.size.height.S*1/1}",
                "--sf-btn-height": "{length.size.height.S*1/1-4}",
              },
              M: {
                "--sf-btn-size": "{length.size.height.M*1/1}",
                "--sf-btn-height": "{length.size.height.M*1/1-4}",
              },
              L: {
                "--sf-btn-size": "{length.size.height.L*1/1}",
                "--sf-btn-height": "{length.size.height.L*1/1-4}",
              },
              XL: {
                "--sf-btn-size": "{length.size.height.XL*1/1}",
                "--sf-btn-height": "{length.size.height.XL*1/1-4}",
              },
            },
            bridges: {
              flex: "0 0 auto",
              width: "var(--sf-btn-size)",
              height: "var(--sf-btn-height)",
              // ADR-295 Phase 3: a field button (S2 — not a Button) does not take the Button's S2
              //   min-height (`{size.height.<S>}`) — its square is this size (placement, as `height`).
              "min-height": "0",
              "min-width": "0",
            },
          },
        ],
      },
    },
  },
  Select: SELECT_RULE,
  // ADR-322 Phase 1: Cascader — the closed field is Select's (sizes · composition · the trigger's
  //   delegation); not the picker Popover's sheet (its open content is a RAC Menu · Tree · GridList).
  Cascader: {
    originSpacing: {
      "component-cascader__head": {
        columnGap: 4,
      },
    },
    ...SELECT_RULE,
    structure: {
      ...SELECT_RULE.structure,
      composition: {
        ...SELECT_RULE.structure?.composition,
        // ADR-326 §4.6: the open box (its Popover node) — one block, and its parts' rules.
        externalStyles: CASCADER_POPOVER_STYLES,
        // (A delegation prefix is one rule's — the trigger's variables take the field's name.)
        delegation: renamedDelegation(
          SELECT_RULE.structure?.composition?.delegation,
          "select-",
          "cascader-",
        ),
      },
    },
  } as ComponentRule,
  // ADR-326 §4.1 · §4.6: a Cascader's level list box (its items' column) — in the Popover's 8 inset
  //   (S2 Menu's), no surface of its own. The Popover draws the one edge.
  CascaderList: {
    variants: {},
    sizes: {},
    containerStyles: CASCADER_LIST_BOX,
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: CASCADER_LIST_BOX,
    },
  } as ComponentRule,
  SelectValue: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        textAlign: "left",
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: PICKER_CONTENT,
        },
      },
    },
    sizes: {
      XS: {
        fontSize: "{typography.text-2xs}",
        borderRadius: "{radius.none}",
        height: 14,
      },
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 16,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 18,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 20,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 22,
      },
    },
  },
  SelectionIndicator: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral}",
            isDisabled: "{color.disabled}",
          },
        },
      },
    },
    sizes: { M: { height: 0, borderRadius: "{radius.full}" } },
    structure: { archetype: "default", element: "div" },
  },
  Separator: {
    contrastFace: "none",
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // S2 Divider: gray-200 at S/M, gray-800 at L; static colors use the same
        // transparent overlay steps. Both DOM and Canvas consume this paint tree.
        paint: {
          backgroundColor: {
            default: "{color.neutral-surface-hover}",
            size: { L: "{color.neutral-content}" },
            staticColor: {
              white: {
                default: overlay("white", 200),
                size: { L: overlay("white", 800) },
              },
              black: {
                default: overlay("black", 200),
                size: { L: overlay("black", 800) },
              },
            },
          },
        },
      },
    },
    sizes: {
      S: {
        height: 1,
        borderRadius: "{radius.full}",
        borderWidth: 0,
        paddingX: 0,
        paddingY: 0,
      },
      M: {
        height: 2,
        borderRadius: "{radius.full}",
        borderWidth: 0,
        paddingX: 0,
        paddingY: 0,
      },
      L: {
        height: 4,
        borderRadius: "{radius.full}",
        borderWidth: 0,
        paddingX: 0,
        paddingY: 0,
      },
    },
    structure: {
      archetype: "simple",
      element: "hr",
      containerStyles: {
        display: "block",
        alignSelf: "stretch",
        flexGrow: 0,
        flexShrink: 0,
        margin: 0,
        borderStyle: "none",
      },
    },
  },
  // ADR-314 Phase 1 (2026-11-18): S2 `Skeleton` has no element — a context around its content
  //   (`<SkeletonContext.Provider value={isLoading}>{children}</…>`). The Canvas lays it out as
  //   `display: contents` (its children are its parent's items, its own box their union — selection
  //   only, as Autocomplete). No paint and no size of its own: the loading look is the wrapped
  //   components' (Phase 3). An empty Skeleton's edit-only placeholder is the Canvas's
  //   (`catalogEmptyDropSpot`), not this rule's. The `default` variant stays empty (the
  //   removed variant axis — `s2VariantRemoval`).
  Skeleton: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  // S2 체크리스트 부록 D.2 (2026-11-24) — S2 `ImageCoordinator` has no element: a context around its Images
  //   (`<group.Provider>{children}</…>`). The Canvas lays it out as `display: contents`, as Skeleton; no
  //   paint and no size of its own. Empty, the Canvas alone shows the edit-only drop spot.
  ImageCoordinator: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  // ADR-314 Phase 4 — S2 SkeletonCollection: no element (its Card template is the CardView's item).
  SkeletonCollection: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  // ADR-912 단계5 step4 (2026-06-17): Slider.spec.ts 삭제 대비 시각/layout 값 SSOT 보강.
  //   containerStyles(grid) → resolveContainerStylesFallback 경유 Skia/Taffy grid 배치 fallback
  //   (spec.containerStyles 끊김 대체). sizes 의 gap/columnGap/indicator → generated CSS column-gap +
  //   track/thumb metric 재생성 (ruleSizeToSizeSpec passthrough) + implicitStyles specSizeField rule
  //   fallback (columnGap/indicator.thumbSize). Slider.spec.ts:100-160 SSOT 1:1 미러.
  Slider: {
    // S2 `Slider.tsx:493` · `RangeSlider.tsx:111/136` — the thumb presses while dragged (S2 passes
    //   `isPressed: isDragging`) on top of its own `translate(-50%, -50%)` — RAC writes that inline
    //   (`useSliderThumb` style), so the pressed value repeats it and wins with `!important`.
    partStateStyles: {
      "& .react-aria-SliderThumb%": {
        willChange: CATALOG_PRESS_WILL_CHANGE,
        transform: {
          isDragging: `${catalogPressTransform(SLIDER_THUMB_RAC_TRANSFORM)} !important`,
        },
      },
    },
    defaultSize: "M",
    // (S2 1.8.2 `Slider.tsx` `slider` `color`: `neutral-subdued`, `disabled` while disabled — the
    //  Label takes it (Canvas `catalogToggleButtonGlyphOwner` · DOM inherit), not a dimmed root.)
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // S2 1.8.2 `Slider.tsx` (2026-11-18): the S2 `field()` grid — the label container
    //   (`SliderLabelContainer`) above the field input (`SliderFieldInput` — the track, and the value
    //   text beside it when the label is at the side). No row gap (S2's `--field-gap` is 0 in a
    //   slider's label container); `side` = two columns `auto 1fr`, centered, column gap 16 · 16 · 20 · 24.
    containerStyles: {
      display: "grid",
      gridTemplateAreas: '"label" "input"',
      gridTemplateColumns: "1fr",
    },
    containerVariants: {
      "label-position": {
        side: {
          styles: {
            "grid-template-areas": '"label input"',
            "grid-template-columns": "auto 1fr",
            "align-items": "center",
          },
        },
      },
    },
    // ADR-295 Phase 3c-3c ②c: `height` · `indicator.trackHeight` = the S2 thin bar 4 (no reader — the
    //   bar is the SliderTrackBar rule's, the row the SliderTrack's).
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.full}",
        height: scaled(4),
        gap: 0,
        columnGap: 16,
        indicator: { trackHeight: scaled(4), thumbSize: scaled(18) },
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.full}",
        height: scaled(4),
        gap: 0,
        columnGap: 16,
        indicator: { trackHeight: scaled(4), thumbSize: scaled(20) },
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.full}",
        height: scaled(4),
        gap: 0,
        columnGap: 20,
        indicator: { trackHeight: scaled(4), thumbSize: scaled(22) },
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.full}",
        height: scaled(4),
        gap: 0,
        columnGap: 24,
        indicator: { trackHeight: scaled(4), thumbSize: scaled(24) },
      },
    },
    structure: {
      archetype: "slider",
      element: "div",
      containerStyles: {
        display: "grid",
        gridTemplateAreas: '"label" "input"',
        gridTemplateColumns: "1fr",
      },
      // (S2 dims nothing while disabled — the parts take S2's `disabled` colors.)
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      composition: {
        // (The track row — S2 `track` 24 · 32 · 40 · 48 — is the SliderTrack rule's height, 2026-11-18.)
        sizeSelectors: {
          S: {
            ".react-aria-Label": {
              "font-size": "var(--text-xs)",
            },
            ".react-aria-SliderOutput": {
              "font-size": "var(--text-xs)",
            },
          },
          M: {
            ".react-aria-Label": {
              "font-size": "var(--text-sm)",
            },
            ".react-aria-SliderOutput": {
              "font-size": "var(--text-sm)",
            },
          },
          L: {
            ".react-aria-Label": {
              "font-size": "var(--text-base)",
            },
            ".react-aria-SliderOutput": {
              "font-size": "var(--text-base)",
            },
          },
          XL: {
            ".react-aria-Label": {
              "font-size": "var(--text-lg)",
            },
            ".react-aria-SliderOutput": {
              "font-size": "var(--text-lg)",
            },
          },
        },
        containerVariants: {
          // S2 `field()` side: label column `auto`, the field input `1fr`, centered (S2 `slider`
          //   `alignItems: { labelPosition: { side: 'center' } }`). The label container aligns the
          //   label at `--form-label-align` (S2 `labelContainer` `textAlign`).
          "label-position": {
            side: {
              styles: {
                "grid-template-areas": '"label input"',
                "grid-template-columns": "auto 1fr",
                "align-items": "center",
              },
              nested: [
                {
                  selector: ".react-aria-SliderLabelContainer",
                  styles: {
                    display: "flex",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
              ],
            },
          },
          // S2 labelAlign (2026-10-10): the side label's text alignment in its column.
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [],
      },
    },
  },
  // ADR-256 Phase 7c: RAC's SliderFill — the filled part of the bar, placed by RAC (`insetInlineStart` ·
  //   width — the thumbs' range). S2 1.8.2 `Slider.tsx` `filledTrack` (2026-11-18): in the bar
  //   (`SliderTrackBar` — S2 `upperTrack > SliderFill`), `gray-700`, `accent-900` when the Slider is
  //   emphasized (the variant is derived from the Slider — `presence.ts`), `disabled` while disabled
  //   (no dimming); the bar's corner (thin lg — a pill at 4 · thick sm 4, the derived `trackStyle`).
  SliderFill: {
    contrastFace: "none",
    defaultVariant: "default",
    defaultSize: "M",
    containerVariants: SLIDER_THICK_TRACK_VARIANTS,
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subdued}",
            isDisabled: "{color.disabled}",
            // (ADR-335 Phase 1 — S2 `filledTrack`: forced colors fill it with the selection color,
            //  GrayText disabled.)
            forcedColors: { default: "Highlight", isDisabled: "GrayText" },
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      emphasized: {
        paint: {
          backgroundColor: {
            default: "{color.accent-content}",
            isDisabled: "{color.disabled}",
            forcedColors: { default: "Highlight", isDisabled: "GrayText" },
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.full}",
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.full}",
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.full}",
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      // (S2 `filledTrack`'s hairline edge in forced colors — ButtonText, GrayText disabled.)
      composition: {
        delegation: [],
        rootSelectors: {
          "&": {
            forcedColors: {
              outline: "0.5px solid ButtonText",
              "outline-offset": "-0.5px",
            },
          },
          "&[data-disabled]": { forcedColors: { "outline-color": "GrayText" } },
        },
      },
    },
  },
  // S2 1.8.2 `Slider.tsx` (2026-11-18): the value text takes the Slider's `color` — `neutral-subdued`,
  //   `disabled` while disabled (no dimming).
  SliderOutput: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral-subdued}",
            isDisabled: "{color.disabled-content}",
          },
        },
        // (The value is the page's 400 in the DOM — the sheet states no weight: without it the
        //  Canvas drew the shape builder's fallback 500, 1.2 times the Preview's ink — 2026-12-24.)
        textWeight: 400,
      },
    },
    sizes: VALUE_LABEL_SIZES,
    structure: {
      archetype: "simple",
      element: "output",
      // (S2 gives the value text a `minWidth` — it never shrinks beside the track at the side.)
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
        flexShrink: 0,
        // (Its width is its digits' — `minWidth: ${n}ch`: a wider letter spacing runs on, on one line.)
        whiteSpace: "nowrap",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  // ADR-912 SliderThumb: the handle leaf (`slider_thumb` draws it in its box). height = the S2 thumb
  //   (`thumbStyle: default` 18 · 20 · 22 · 24). S2 1.8.2 `Slider.tsx` `thumb` (2026-11-18): `gray-25`
  //   with a 2px `gray-800` border — `gray-900` hovered · dragged, `disabled` border while disabled
  //   (no emphasized look — S2's thumb has none). The DOM paints the same values from the slider
  //   archetype sheet (`CSSGenerator.ts` — RAC's `data-hovered` · `data-dragging` · `data-disabled`).
  SliderThumb: {
    contrastFace: "none",
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.base}",
          },
          borderColor: {
            default: "{color.neutral}",
            isHovered: "{color.neutral-content-hover}",
            isDisabled: "{color.border-disabled}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.full}",
        height: scaled(18),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
        height: scaled(20),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.full}",
        height: scaled(22),
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.full}",
        height: scaled(24),
      },
    },
  },
  // S2 1.8.2 `Slider.tsx` `track` (2026-11-18): RAC's SliderTrack is the row a press moves the thumb
  //   in — 24 · 32 · 40 · 48, no paint of its own. Its bar is the `SliderTrackBar` node (S2
  //   `upperTrack`, centered across the row — the row is a flex line), holding the SliderFill; the
  //   SliderThumb nodes sit on the row's middle (RAC places them). thumbSize = the handle diameter.
  //   (A ColorSlider's track is its gradient face — the ColorSlider rule sizes and rounds it.)
  SliderTrack: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: scaled(24),
        thumbSize: scaled(18),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: scaled(32),
        thumbSize: scaled(20),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: scaled(40),
        thumbSize: scaled(22),
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: scaled(48),
        thumbSize: scaled(24),
      },
    },
    structure: {
      archetype: "slider",
      element: "div",
      // (S2 `track` `width: 'full'` — a rule length, so in the field input's flex row it shrinks
      //  for the side value text; a template-written `100%` read as the author's fixed size and
      //  did not — `catalogFixedMainShrink`, 2026-11-18.)
      containerStyles: {
        display: "flex",
        alignItems: "center",
        position: "relative",
        width: "100%",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
      composition: {
        delegation: [],
      },
    },
  },
  // S2 1.8.2 `Slider.tsx` `upperTrack` (2026-11-18): the bar across the track row — full width, S2
  //   `trackStyling` thin 4 · thick 16 (`CATALOG_SLIDER_THICK_TRACK` — the derived `trackStyle`),
  //   corner thin lg (a pill at 4) · thick sm 4; `gray-300`, `disabled` while disabled (no dimming).
  //   Positioned: its SliderFill is placed in it (RAC — `insetInlineStart` · width, height 100%).
  SliderTrackBar: {
    defaultVariant: "default",
    defaultSize: "M",
    containerVariants: SLIDER_THICK_TRACK_VARIANTS,
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-outline}",
            isDisabled: "{color.disabled}",
            // (ADR-335 Phase 1 — S2 `upperTrack`: forced colors turned the bar into the page's Canvas;
            //  ButtonFace with a hairline ButtonText edge, GrayText disabled.)
            forcedColors: "ButtonFace",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.full}",
        height: scaled(4),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.full}",
        height: scaled(4),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.full}",
        height: scaled(4),
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.full}",
        height: scaled(4),
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "block",
        position: "relative",
        width: "100%",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          "&": {
            forcedColors: {
              outline: "0.5px solid ButtonText",
              "outline-offset": "-0.5px",
            },
          },
          "&[data-disabled]": { forcedColors: { "outline-color": "GrayText" } },
        },
      },
    },
  },
  // S2 1.8.2 `Slider.tsx` `labelContainer` (2026-11-18): the label row and, with the label on top,
  //   the value text at its end — a grid `1fr auto` (S2 `gridTemplateColumns: ['1fr', 'auto']`). With
  //   the label at the side it holds the label only (the Slider's `side` block — flex at the label
  //   alignment).
  SliderLabelContainer: {
    defaultSize: "M",
    variants: {},
    sizes: {
      M: { borderRadius: "{radius.none}" },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "grid",
        gridTemplateColumns: "1fr auto",
        alignItems: "center",
        width: "100%",
      },
      composition: {
        delegation: [],
      },
    },
  },
  // S2 1.8.2 `Slider.tsx` field input `div` (2026-11-18 — `fieldInput()` · `inline-flex`, centered):
  //   the track, and the value text after it when the label is at the side; gap S 16 · M 16 · L 20 ·
  //   XL 24 (the Slider's size).
  SliderFieldInput: {
    defaultSize: "M",
    variants: {},
    sizes: {
      S: { borderRadius: "{radius.none}", gap: 16 },
      M: { borderRadius: "{radius.none}", gap: 16 },
      L: { borderRadius: "{radius.none}", gap: 20 },
      XL: { borderRadius: "{radius.none}", gap: 24 },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        alignItems: "center",
        width: "100%",
      },
      composition: {
        delegation: [],
      },
    },
  },
  // Slot 은 고유 높이가 없다 — 프레임 안에서 flex/grid 가 크기를 정하는 배치 자리다.
  //   그래서 `height: 0` (= 고유 높이 없음) 으로 둔다. 같은 composition-native 레이아웃
  //   컨테이너인 `body`/`frame` 과 동일한 표기다.
  //   **Why (2026-07-27 실측)**: 구 값 40/60/80 은 렌더·레이아웃 소비자가 **0건**인데
  //   (Skia box 는 layout 결과를, 레이아웃 분기는 type 별 명시 분기만 읽는다) Style 패널의
  //   Transform Height 가 inline 부재 시 catalog 로 fallback 하면서 **실제 1024px 인 슬롯을
  //   60px 로 표시**했다. 빈 슬롯이 보이게 하는 하한은 프리셋의 `minHeight` 가 담당한다.
  Slot: {
    defaultSize: "M",
    variants: {},
    sizes: {
      S: {
        minHeight: 40,
        paddingX: 8,
        paddingY: 8,
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.md}",
        gap: 4,
      },
      M: {
        minHeight: 60,
        paddingX: 12,
        paddingY: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        gap: 8,
      },
      L: {
        minHeight: 80,
        paddingX: 16,
        paddingY: 16,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.lg}",
        gap: 12,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "block",
      },
      composition: {
        delegation: [],
        externalStyles: [
          {
            selector: ".react-aria-Slot > .react-aria-Slot-placeholder",
            styles: {
              display: "flex",
              "align-items": "center",
              gap: "var(--spacing-sm)",
              "min-width": "0",
            },
          },
          {
            selector: ".react-aria-Slot .react-aria-Slot-icon",
            styles: {
              display: "flex",
              flex: "none",
              "align-items": "center",
            },
          },
          {
            selector: ".react-aria-Slot .react-aria-Slot-info",
            styles: {
              display: "flex",
              "flex-direction": "column",
              "min-width": "0",
            },
          },
        ],
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  StatusLight: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    contrastFace: "container",
    defaultVariant: "neutral",
    defaultSize: "M",
    variants: {
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.neutral-subdued}",
            isPressed: "{color.neutral-subdued}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.informative-visual}",
            isHovered: "{color.informative-visual}",
            isPressed: "{color.informative-visual}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.positive-visual}",
            isHovered: "{color.positive-visual}",
            isPressed: "{color.positive-visual}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      notice: {
        paint: {
          backgroundColor: {
            default: "{color.notice-visual}",
            isHovered: "{color.notice-visual}",
            isPressed: "{color.notice-visual}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-visual}",
            isHovered: "{color.negative-visual}",
            isPressed: "{color.negative-visual}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      celery: {
        paint: {
          backgroundColor: {
            default: "{color.celery}",
            isHovered: "{color.celery}",
            isPressed: "{color.celery}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      chartreuse: {
        paint: {
          backgroundColor: {
            default: "{color.chartreuse}",
            isHovered: "{color.chartreuse}",
            isPressed: "{color.chartreuse}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      cyan: {
        paint: {
          backgroundColor: {
            default: "{color.cyan}",
            isHovered: "{color.cyan}",
            isPressed: "{color.cyan}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      fuchsia: {
        paint: {
          backgroundColor: {
            default: "{color.fuchsia}",
            isHovered: "{color.fuchsia}",
            isPressed: "{color.fuchsia}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      indigo: {
        paint: {
          backgroundColor: {
            default: "{color.indigo}",
            isHovered: "{color.indigo}",
            isPressed: "{color.indigo}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      magenta: {
        paint: {
          backgroundColor: {
            default: "{color.magenta}",
            isHovered: "{color.magenta}",
            isPressed: "{color.magenta}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      purple: {
        paint: {
          backgroundColor: {
            default: "{color.purple}",
            isHovered: "{color.purple}",
            isPressed: "{color.purple}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      yellow: {
        paint: {
          backgroundColor: {
            default: "{color.yellow}",
            isHovered: "{color.yellow}",
            isPressed: "{color.yellow}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      seafoam: {
        paint: {
          backgroundColor: {
            default: "{color.seafoam}",
            isHovered: "{color.seafoam}",
            isPressed: "{color.seafoam}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      pink: {
        paint: {
          backgroundColor: {
            default: "{color.pink}",
            isHovered: "{color.pink}",
            isPressed: "{color.pink}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      turquoise: {
        paint: {
          backgroundColor: {
            default: "{color.turquoise}",
            isHovered: "{color.turquoise}",
            isPressed: "{color.turquoise}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      cinnamon: {
        paint: {
          backgroundColor: {
            default: "{color.cinnamon}",
            isHovered: "{color.cinnamon}",
            isPressed: "{color.cinnamon}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      brown: {
        paint: {
          backgroundColor: {
            default: "{color.brown}",
            isHovered: "{color.brown}",
            isPressed: "{color.brown}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      silver: {
        paint: {
          backgroundColor: {
            default: "{color.silver}",
            isHovered: "{color.silver}",
            isPressed: "{color.silver}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    // `indicator.dotSize`: the dot diameter (DOM inline style · Skia `status_light` · the Canvas
    //   content width) — not emitted to CSS.
    // S2 StatusLight (`StatusLight.tsx`, ADR-295 Phase 3c-3c): 행 = controlFont 한 줄 — 높이 지정 없음 (height 0 =
    //   글자 줄이 정한다 — 터치 행간도 따라간다, ADR-295 후속 B3. 전에는 desktop 행간 16 · 18 · 20 · 22 리터럴) · 점 8 · 10 · 12 · 14 · 점 ↔ 글자 = S2 wrapper `gap: 'text-to-visual'` (6/14 em, 터치 8/17 em — ADR-295 후속).
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: em(6, 14, [8, 17]),
        indicator: { dotSize: scaled(8) },
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: em(6, 14, [8, 17]),
        indicator: { dotSize: scaled(10) },
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: em(6, 14, [8, 17]),
        indicator: { dotSize: scaled(12) },
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: em(6, 14, [8, 17]),
        indicator: { dotSize: scaled(14) },
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
      },
    },
  },
  Switch: {
    contrastFace: "container",
    // ADR-297 Phase 3g — the track's and thumb's states (옛 수동 `Switch.css`); 선택 thumb 자리는 위 size 선택자.
    partStateStyles: {
      "& .react-aria-SwitchButton% .indicator":
        toggleBoxPart(SWITCH_TRACK_STATE),
      "& .react-aria-SwitchButton% .indicator::before": SWITCH_THUMB_STATE,
    },
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-912 단계 5 step 2: replace-primitive measurement generic 전환 — variant.textWeight=400
    //   (Switch.spec label fontWeight 미emit → 측정 fallback 400 정합). [[Checkbox 참조]]
    variants: {
      default: {
        paint: {
          backgroundColor: SWITCH_TRACK_STATE.background,
          borderColor: SWITCH_TRACK_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
      emphasized: {
        paint: {
          backgroundColor: SWITCH_TRACK_STATE.background,
          borderColor: SWITCH_TRACK_STATE.borderColor,
          color: TOGGLE_LABEL,
        },
        textWeight: 400,
      },
    },
    sizes: {
      // ADR-912 단계5 step4 toggle-indicator 그룹 (2026-06-16): Switch.spec 삭제 대비 gap/paddingX/
      //   paddingY 보강. generate-css virtual 이 size 별 `gap`/`padding: 0px 0px` 를 emit (Switch.css
      //   정합). indicator(trackWidth/thumbSize)는 generated CSS 미emit(수동/React) → rule 불요.
      // ADR-171 Phase 1 (2026-07-29): paddingY 0 → 4 (수동 `Switch.css` 의 `padding: var(--spacing) 0` 이관).
      //   2026-11-15 (사용자 「S2 에 맞춰」): 0 — S2 `Switch.tsx` field 에는 세로 여백이 없다.
      // indicator 채널 배선 (2026-08-21, design-data 감사 §1-3): Skia `switch_toggle` 은
      //   size.indicator.{trackWidth,trackHeight,thumbSize,thumbOffset} 를 읽으나 catalog
      //   부재로 전 size 36/20/16/2(md) 고정이었다.
      // ADR-295 Phase 3c-2b: track = S2 — 높이 `controlSize('sm')` (토큰), 폭 글자 × 26 / 14 (`fontRelative(26)`),
      //   thumb 은 track 안쪽 4 (선택 3). DOM 은 `SWITCH_INDICATOR_SELECTORS`.
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.full}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          trackHeight: "{size.height-sm.S}",
          trackWidthEm: SWITCH_TRACK_EM,
          thumbInset: SWITCH_THUMB_INSET,
          thumbInsetSelected: SWITCH_THUMB_INSET_SELECTED,
          trackBorderWidth: SWITCH_TRACK_BORDER,
        },
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.full}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          trackHeight: "{size.height-sm.M}",
          trackWidthEm: SWITCH_TRACK_EM,
          thumbInset: SWITCH_THUMB_INSET,
          thumbInsetSelected: SWITCH_THUMB_INSET_SELECTED,
          trackBorderWidth: SWITCH_TRACK_BORDER,
        },
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.full}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          trackHeight: "{size.height-sm.L}",
          trackWidthEm: SWITCH_TRACK_EM,
          thumbInset: SWITCH_THUMB_INSET,
          thumbInsetSelected: SWITCH_THUMB_INSET_SELECTED,
          trackBorderWidth: SWITCH_TRACK_BORDER,
        },
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.full}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        gap: TEXT_TO_CONTROL,
        indicator: {
          trackHeight: "{size.height-sm.XL}",
          trackWidthEm: SWITCH_TRACK_EM,
          thumbInset: SWITCH_THUMB_INSET,
          thumbInsetSelected: SWITCH_THUMB_INSET_SELECTED,
          trackBorderWidth: SWITCH_TRACK_BORDER,
        },
      },
    },
    // ADR-256 Phase 3 (2026-10-08): 레퍼런스 `SwitchField > SwitchButton (indicator + 글자) + Description +
    //   FieldError`. 이 rule 의 요소는 RAC `SwitchField` (`div`) — 누르는 자리 · 도움말 · 오류를 세로로 (size 의
    //   paddingY 는 그대로 이 요소). indicator · 글자의 행 (종전 이 요소의 inline-flex 행 · size 별 gap) 은
    //   `.react-aria-SwitchButton` 블록 (`--sw-button-gap`, sizes 파생). focus 표시는 SwitchButton 의 것.
    structure: {
      archetype: "toggle-indicator",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        // ADR-171 Phase 1 (2026-07-29): 수동 `Switch.css` 의 실효값 이관 (값 불변).
        position: "relative",
      },
      stateStyles: {
        cursor: { isDisabled: "not-allowed" },
        // (2e-2 — it was `Switch.css`: the toggle paints its own colours, forced colors included — the
        //  forced colors hand them back to the browser, as the archetype does.)
        forcedColorAdjust: { default: "none", forcedColors: "auto" },
      },
      composition: {
        staticSelectors: {
          // (S2 `alignItems: baseline` + `CenterBaseline` — the indicator on the first line: rows from the
          //  top, the indicator's top margin in `toggleFieldLayout`, 2026-11-15.)
          ".react-aria-SwitchButton": {
            display: "inline-flex",
            "align-items": "flex-start",
            gap: "var(--sw-button-gap)",
          },
        },
        rootSelectors: {
          ...SWITCH_INDICATOR_SELECTORS,
          // (2e-2 — what `Switch.css` gave a catalog Switch's track and thumb: the track's row · solid edge ·
          //  200ms transition, and the thumb's pseudo box. Their sizes are the entries above.)
          "& .react-aria-SwitchButton .indicator": {
            styles: {
              display: "flex",
              "align-items": "center",
              "border-style": "solid",
              "border-width": "var(--border-width-thick)",
              transition: "all 200ms",
            },
          },
          "& .react-aria-SwitchButton .indicator::before": {
            styles: {
              content: '""',
              display: "block",
              transition: "all 200ms",
            },
          },
        },
        delegation: [
          {
            // 행 gap — 크기별 gap 을 root 에 `--sw-button-gap` 으로 (sizes 파생, `variables: "auto"`).
            childSelector: ".react-aria-SwitchButton",
            prefix: "sw-button",
            variables: "auto",
            autoKeys: ["gap"],
          },
          // (S2 field grid — help text start · distance, indicator on the first line: `toggleLayout.ts`.)
          ...toggleFieldLayout("sw", ".indicator", "field"),
        ],
      },
    },
  },
  // ADR-912 Switcher cleanup — Switcher rule 제거 (RAC ToggleButtonGroup 으로 대체, 노드 type
  // 자체가 hydration 으로 ToggleButtonGroup 변환되어 Switcher rule 소비 0).
  Tab: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            isSelected: {
              default: null,
            },
          },
          // S2 `tab` color: neutral-subdued · selected neutral (stated — `null` inherited the Tabs root's,
          //   ADR-297 후속 ⑤).
          //   S2 `baseColor` bumps one stop on hover · focus-visible · press (`nextColorStop`): neutral-subdued
          //   gray-700 → gray-800 (= `{color.neutral}`), neutral gray-800 → gray-900 (2026-11-23 — 7f76a6ee8
          //   gave the unselected tab gray-900 and the selected tab no hover stop).
          color: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.neutral}",
            isFocusVisible: "{color.neutral}",
            isPressed: "{color.neutral}",
            isSelected: {
              default: "{color.neutral}",
              isHovered: "{color.neutral-content-hover}",
              isFocusVisible: "{color.neutral-content-hover}",
              isPressed: "{color.neutral-content-hover}",
            },
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            isSelected: {
              default: null,
            },
          },
        },
      },
    },
    // ADR-295 Phase 3c-3c ②c: S2 Tabs has no size axis — a tab's height is its density's
    //   (`Tabs.tsx` `tab` height: compact 32 · regular 48), paddingX 0 (the spacing between tabs
    //   is the TabList's gap). The height is `containerVariants.density` below. The font is S2
    //   Tabs' root `font: 'ui'` at every size (ADR-295 후속 — it was a step per size).
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.sm}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        fontWeight: 400,
        gap: TEXT_TO_VISUAL,
        lineHeight: "{typography.text-sm--line-height}",
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.sm}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        fontWeight: 400,
        gap: TEXT_TO_VISUAL,
        lineHeight: "{typography.text-sm--line-height}",
      },
      L: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.sm}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
        fontWeight: 400,
        gap: TEXT_TO_VISUAL,
        lineHeight: "{typography.text-sm--line-height}",
      },
    },
    structure: {
      archetype: "default",
      element: "button",
      // ADR-171 Phase 1 (2026-07-29): 수동 `TabsIndicator.css` 의 실효값 이관 (값 불변).
      //   ::before / SelectionIndicator 앵커라 relative 가 필수다.
      containerStyles: {
        position: "relative",
        // ADR-171 Phase 3 (2026-07-29): archetype base 가 생성 CSS 에만 emit 하던 값이라
        //   catalog 를 읽는 Skia 에는 안 갔다 (G2 잔존). 실효 DOM 값 그대로 이관 — 값 불변.
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-start",
        flexShrink: 0,
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        // (ADR-297 Phase 3b: the interactive pointer — was `rootSelectors["&"]`, after the state blocks)
        cursor: { default: "default" },
        // ADR-259 Phase 1 (R4) · ADR-297 Phase 3c: a link Tab is RAC's `<a>` — no browser link underline
        textDecoration: { isLink: "none" },
      },
      // ADR-223 (2026-09-18): 미지정 archetype base 가 DOM 에만 주던 interaction 세 선언을 generator 전용
      //   rootSelectors 채널에 명시. `archetype: "button"` 은 width:fit-content 가 딸려와 TabList 안 폭이 바뀐다.
      composition: {
        // ADR-295 Phase 3c-3c ②c: S2 tab height per density (the Tabs' value, carried by the
        //   resolver — `CATALOG_DENSITY_PROPAGATION_OWNER.Tab`).
        containerVariants: {
          // (S2 sizing numbers — `scaled`: desktop px, touch × 1.25.)
          density: {
            compact: { styles: { height: scaledLengthRef(32) } },
            regular: { styles: { height: scaledLengthRef(48) } },
          },
          orientation: {
            // S2 `Tabs.tsx:432` vertical `minHeight`: regular 48 · compact 32 (the Canvas's
            //   `manualBoxRules` Tab conditional — 사용자 결정 2026-12-05 「S2 값으로」, the DOM had no regular 48).
            vertical: {
              styles: { height: "auto", "min-height": scaledLengthRef(48) },
              nested: [
                {
                  selector: '&[data-density="compact"]',
                  styles: { "min-height": scaledLengthRef(32) },
                },
              ],
            },
          },
          "label-behavior": {
            hide: {
              // (S2 `paddingX: { labelBehavior: { hide: size(6) } }`.)
              styles: { "padding-inline": scaledLengthRef(6) },
              nested: [
                { selector: "> .react-aria-Text", styles: { display: "none" } },
              ],
            },
          },
        },
        rootSelectors: {
          "&": {
            styles: {
              "user-select": "none",
              transition:
                "background 0.15s ease, border-color 0.15s ease, transform 0.15s ease",
            },
          },
          // ADR-345 2e-2 — what `TabsIndicator.css` held for a catalog Tab (DOM; the Canvas reads the bar's
          //   box from `TAB_INDICATOR_BOX` through the same entries). The selectors keep the sheet's specificity
          //   class for class: `.react-aria-Tab .react-aria-SelectionIndicator`.
          "& .react-aria-SelectionIndicator": {
            styles: { ...TAB_INDICATOR_BOX.base },
            forcedColors: {
              "forced-color-adjust": "none",
              background: "Highlight",
            },
            reducedMotion: { transition: "none" },
          },
          "&[data-disabled] .react-aria-SelectionIndicator": {
            forcedColors: { background: "GrayText" },
          },
          // ADR-234 Phase 3c — the label Text takes the Tab's own font and color (`.react-aria-Text` declares
          //   its own, which cuts the inheritance); the doubled class beats `.react-aria-Text[data-size]`.
          "& .react-aria-Text.react-aria-Text": {
            styles: {
              "font-size": "inherit",
              "font-weight": "inherit",
              "line-height": "inherit",
              color: "inherit",
            },
          },
        },
        delegation: [],
      },
    },
  },
  TabList: {
    defaultSize: "M",
    variants: {},
    // density (2026-08-21) — Spectrum 규칙 채택: 폰트(size 축)는 유지하고 **탭 항목 사이
    //   간격만** 바꾼다 (design-data tabs tokenBindings `tab-item-to-tab-item-compact-
    //   horizontal-medium` = "Spacing (between tab items, horizontal)").
    //   기본은 Spectrum 스키마 default 인 regular (design-data `tabs.options.items.density.default`
    //   = "regular", ActionGroup 도 동일). 2026-08-21 사용자 결정으로 구 compact 기본에서
    //   전환 — 탭 사이 간격이 0 에서 8 로 벌어진다.
    defaultDensity: "regular",
    // ADR-295 Phase 3c-3c ②c: S2 `tablist` gap — compact 24 · regular 32 (the tabs have no
    //   paddingX of their own).
    densities: {
      compact: { gap: 24 },
      regular: { gap: 32 },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "stretch",
        flexShrink: 0,
      },
      composition: {
        containerVariants: {
          "label-behavior": {
            hide: {
              styles: { gap: "var(--spacing-xl)" },
              nested: [
                {
                  selector: '&[data-density="compact"]',
                  styles: { gap: "var(--spacing-lg)" },
                },
              ],
            },
          },
          orientation: {
            vertical: {
              styles: {
                "flex-direction": "column",
                gap: "0px",
                "margin-inline-start": "var(--spacing-md)",
                "margin-inline-end": "20px",
              },
            },
          },
        },
        // ADR-345 2e-2 — the bar's box by the list's orientation (`TabsIndicator.css`: the TabList carries
        //   `data-orientation`, a RAC Tab does not). The Canvas reads these entries (`catalogTabIndicatorStyles`).
        rootSelectors: {
          '&[data-orientation="horizontal"] .react-aria-Tab .react-aria-SelectionIndicator':
            { styles: { ...TAB_INDICATOR_BOX.horizontal } },
          '&[data-orientation="vertical"] .react-aria-Tab .react-aria-SelectionIndicator':
            { styles: { ...TAB_INDICATOR_BOX.vertical } },
        },
        delegation: [],
      },
    },
  },
  TabPanel: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral-content}",
          },
        },
      },
    },
    // S2 TabPanel: block content, zero padding, 4px separation from the tab row.
    containerStyles: {
      display: "block",
      flexGrow: "1",
      minHeight: "0px",
      marginTop: "4px",
    },
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
      L: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "block",
        flexGrow: 1,
        minHeight: 0,
        marginTop: "4px",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  TabPanels: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // padding 0 (2026-09-18): Preview 는 이 래퍼 상자를 그리지 않는다 (`renderTabs` 가 RAC Tabs 안에 TabPanel
    //   직계 — `.react-aria-TabPanels` 는 어느 DOM 에도 없다). 종전 12 는 Skia 만 읽어 TabPanel 이 (12,12) 에
    //   놓이고 Tabs 가 DOM 보다 24 컸다. 패널 padding 은 TabPanel 자기 sizes 가 정본.
    sizes: {
      S: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        paddingX: 0,
        paddingY: 0,
      },
    },
    structure: {
      archetype: "collection",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
    },
  },
  TableHeader: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
        // ADR-297 후속 ②: no `alpha: 0` — the Table's header row paints the Table part rule's
        //   `--bg-inset` (ADR-302 결정 3 — `raised` → layer-2; S2 TableView `tableHeader` gray-75 은 ADR-303) on both consumers.
      },
    },
    sizes: {
      M: {},
    },
    containerStyles: {
      display: "flex",
      flexDirection: "row",
    },
  },
  TableBody: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_ALPHA0_VARIANTS,
    sizes: {
      M: {},
    },
    containerStyles: {
      display: "flex",
      flexDirection: "column",
    },
  },
  // ADR-315 Phase 5 증분 5c — 합계 행의 바닥글: TableBody 와 같은 상자 (행이 칸을 그린다).
  TableFooter: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_ALPHA0_VARIANTS,
    sizes: {
      M: {},
    },
    containerStyles: {
      display: "flex",
      flexDirection: "column",
    },
  },
  Row: {
    defaultVariant: "default",
    defaultSize: "M",
    // A selected row (2026-10-13 — a Row set Selected starts its Table's selection): the DOM's
    // `Table.css` `.react-aria-Row[data-selected]` accent fill and on-accent text.
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            isSelected: {
              default: "{color.accent}",
            },
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: "{color.on-accent}",
            },
          },
          borderColor: {
            isSelected: {
              default: null,
            },
          },
        },
      },
    },
    sizes: {
      M: {},
    },
    containerStyles: {
      display: "flex",
      flexDirection: "row",
    },
    // ADR-315 Phase 6 — a Table with a merged Column (「Merge same values」): its body rows' line is
    //   their Cells' (the Cell rule's `merge-line`), so a merged cell runs into the row below with
    //   no line under it (composition 확장 — S2 TableView has no merge; its line is the row's).
    containerVariants: {
      "cell-lines": {
        cells: { styles: { "border-bottom-width": "0px" } },
      },
      // (2026-12-05 사용자 — a Gantt's 「Grid lines」 `vertical` · `none` (derived `rowLine` —
      //   `tableColumns.ts`): the row keeps its 1px line, unseen — a row is as tall with lines as
      //   without, as ReUI's Gantt.)
      "row-line": {
        clear: { styles: { "border-color": "transparent" } },
      },
      // S2 체크리스트 §9.3 (6-6) — S2 `TableFooter`'s row (`TableView.tsx` Row `isInFooter`):
      //   `rowBackgroundColor` gray-200 (its bold — the Cells' `in-footer`; its text `neutral` — the
      //   Cell's own). Derived for a Row in the Table's footer (`presence.ts` `inFooter` — the totals row).
      "in-footer": {
        true: { styles: { "background-color": "var(--table-footer)" } },
      },
      // ADR-317 Phase 5 — a 「Striped rows」 Table's shaded row (derived `striped` — every second data
      //   row in the order shown, `catalogStripedRows`; composition 확장 — S2 TableView has none). The
      //   Canvas paints it; the DOM's is the Table rule's `data-striped` block (under the row's hover ·
      //   selection — `STRIPE_PAINT` there: an inline value would cover them).
      striped: {
        true: { styles: { "background-color": STRIPE_PAINT } },
      },
    },
    // A disabled row (S2 Row `isDisabled`) — the DOM's is `Table.css` `.react-aria-Row[data-disabled]`
    // (the sheet owns the row, so no generated CSS — ADR-223: a new entry names its archetype).
    structure: {
      archetype: "container",
      element: "div",
      skipCSSGeneration: true,
      stateStyles: {
        opacity: { isDisabled: 0.38 },
      },
    },
  },
  Column: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            isSelected: {
              default: null,
            },
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: null,
            },
          },
          borderColor: {
            isSelected: {
              default: null,
            },
          },
        },
        alpha: 0,

        // textAlign left: react-aria-starter Table.css `.react-aria-Cell,.react-aria-Column
        //   { text-align: left }`(line 162) 정본. buildCatalogShapes 는 transparent-fill +
        //   size.height>0 인 Column/Cell 을 box 로 판정해 기본 center 로 그렸다(Skia=center,
        //   CSS Preview=left 발산). rule.textAlign 이 visual.textAlign(resolveSkiaVisualRule:56)로
        //   전달돼 box 기본 center 를 override → Skia 도 left. catalog SSOT 단일 결과.
        textAlign: "left",
      },
    },
    sizes: {
      M: {
        fontWeight: 600,
        // fontSize/lineHeight: CSS Preview(옛 표 subtree generic div)는 fontSize 미명시 →
        //   부모 body 상속 16px + line-height normal 24px. Skia 셀 height(calculateContentHeight)와
        //   텍스트 크기를 CSS 와 일치시키려면 catalog 가 동일 값을 명시해야 한다(미명시 시 Skia
        //   기본 14 + estimateTextHeight≈16 → 행 height 32 vs CSS 40 발산). 양쪽 모두 catalog 파생
        //   으로 SSOT 통일(CSS=상속 → catalog 명시 미러).
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        // paddingX/Y 8: buildCatalogShapes 의 textX = paddingX(= size.paddingX ?? 0)로 텍스트를
        //   셀 안쪽으로 민다. containerStyles.padding(8px)은 Taffy box / Preview CSS 용이고 leaf
        //   Column/Cell 의 Skia 텍스트 x offset 에는 도달 안 함(resolveMergedStyle base=sizes 만,
        //   containerStyles 미포함) → Skia paddingX=0 으로 텍스트가 좌측 가장자리 붙음(Skia=0,
        //   CSS=8px 발산). Button(sizes.paddingX:4) 동형 — box leaf 텍스트 padding 정본 채널=sizes.
        //   값 8 = {spacing.sm}(containerStyles.padding)과 동일 → 시각 일치.
        //   세로 정합: calculateContentHeight(utils.ts §1.56)가 estimateTextHeight(16,24)=24 +
        //   paddingY*2(16) = 40 = CSS border-box height. baseline middle 이 텍스트를 셀 세로 중앙 배치.
        // ADR-295 후속 C7: 좌우 = S2 `columnStyles` `paddingX: 16` (table-edge-to-content, rem — 터치 그대로).
        paddingX: 16,
        // ADR-295 후속 B2: 머리글 = S2 `DEFAULT_HEADER_HEIGHT` (32 · 터치 40 — `TableView.tsx` component-height-100,
        //   density 무관) → 최소 높이 `scaled(32)`. 여백 = (32 − 줄 18 − 아래 선 1) / 2.
        paddingY: 6.5,
        minHeight: scaled(32),
      },
    },
    // (머리글은 density 를 따르지 않는다 — S2 `headingHeight: DEFAULT_HEADER_HEIGHT[scale]`. 칸 (Cell) 만 density 축.)
    // ADR-257: no flex share — the column's width is its track in the row grid (`tableTracks.ts`).
    // (머리글 위아래 여백 = S2 32 의 6.5 — 아래 size 블록 주석. 좌우 = S2 16 (ADR-295 후속 C7) — 선택
    //  checkbox 열은 끝 8 (`catalogBoxModel` 의 `_tableSelectionPart`).)
    containerStyles: {
      paddingTop: "6.5px",
      paddingRight: "{spacing.lg}",
      paddingBottom: "6.5px",
      paddingLeft: "{spacing.lg}",
    },
    // ADR-257 Phase 3: the header cell's own alignment (S2 Column `align` — not its Cells').
    containerVariants: {
      // ADR-315 Phase 4 — a pinned column's edge: the line between the pinned columns and the ones
      //   scrolling under them (composition 확장 — S2 TableView has no pinned columns). The start
      //   side's last column draws it at its end, the end side's first at its start. (A header
      //   cell's line style · color are its Table's part value — the bottom line's, as S2
      //   `ColumnWithMenu`'s end line: only the width here.)
      "pinned-edge": {
        start: { styles: { "border-right-width": "1px" } },
        end: { styles: { "border-left-width": "1px" } },
      },
      // (2026-12-04 사용자 요청 — a Gantt's list column header (composition 확장, derived
      //   `ganttListHeader`): no line of its own — not the Table's bottom line, not the pinned task
      //   column's edge. Its label spans the whole header and draws the bottom line
      //   (`[data-gantt-list-header]` · Canvas `catalogRuleShapes`).)
      "gantt-list-header": {
        true: {
          styles: {
            "border-top-width": "0px",
            "border-right-width": "0px",
            "border-bottom-width": "0px",
            "border-left-width": "0px",
          },
        },
      },
      // S2 `ColumnWithMenu` (2026-11-19): a column with its menu (`isMenu` — ADR-315 Phase 4: the
      //   resolver's `catalogColumnHasMenu`, its resize · hide · pin · filter or its Table's reorder) has no
      //   side padding (`columnStyles` `paddingX: isMenu 0`); its content wrapper is the menu Button
      //   (`resizableMenuButtonWrapper` `paddingX: 16`, full height).
      "is-menu": {
        true: {
          // (Its end line is the Table's part value — `manualBoxRules` Table, after the header
          //  cells' bottom-only border.)
          styles: {
            "padding-left": "0px",
            "padding-right": "0px",
          },
          nested: [
            {
              selector: "> div",
              styles: {
                "padding-left": "16px",
                "padding-right": "16px",
              },
            },
          ],
        },
      },
      // ADR-257 Phase 3 — S2 `align` (start · center · end). S2 `ColumnContents` puts it on the
      //   content wrapper (`columnContentWrapper` `justifyContent` — the frame, `> div`); the
      //   column's own `text-align` keeps a wrapped name's lines with it.
      align: {
        center: {
          styles: { "text-align": "center" },
          nested: [
            { selector: "> div", styles: { "justify-content": "center" } },
          ],
        },
        end: {
          styles: { "text-align": "right" },
          nested: [
            { selector: "> div", styles: { "justify-content": "flex-end" } },
          ],
        },
      },
      // ADR-257 Phase 3 — the Table's S2 `overflowMode` (carried here by the resolver): S2
      //   `cellContent` truncates (one line, ellipsis) or wraps (the row grows with the text).
      "overflow-mode": {
        truncate: {
          styles: {
            overflow: "hidden",
            "white-space": "nowrap",
            "text-overflow": "ellipsis",
          },
        },
        wrap: {
          styles: {
            overflow: "hidden",
            "white-space": "normal",
            "text-overflow": "ellipsis",
          },
        },
      },
    },
  },
  Cell: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
        alpha: 0,

        // textAlign left: starter Table.css 정본(Column 과 동일 규칙). box 기본 center override.
        textAlign: "left",
        // S2 cell `controlFont()` — `ui` normal 400 (the DOM cell inherits the page's 400). Without
        //   it the Canvas drew a cell's own words at the shape builder's fallback 500, about 2% wider
        //   (2026-12-24 — a Gantt's task names). A footer cell's bold is its `in-footer` block.
        textWeight: 400,
      },
    },
    sizes: {
      M: {
        // fontSize/lineHeight text-sm 토큰 (ADR-295 후속 — S2 cell controlFont 14/18): Column 과 동형 — CSS Preview 와 Skia 텍스트·
        //   셀 height 정합(calculateContentHeight estimateTextHeight(16,24)=24 + paddingY*2=40).
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        // paddingX: Column 과 동형 — containerStyles.padding 은 Skia 텍스트 x 에 미도달이라
        //   sizes.paddingX 가 텍스트 padding 정본 채널(buildCatalogShapes textX). ADR-295 후속 C7: S2
        //   `commonCellStyles` `paddingX: 16` (table-edge-to-content — `cellContent` 의 padding 4 · margin −4 는
        //   focus 링 몫이라 글자는 16 에서 시작).
        paddingX: 16,
        paddingY: 11,
      },
    },
    // density (2026-08-21): Spectrum `table.item.padding` × density 모델 — 폰트는 그대로, 여백만 바꾼다.
    //   행 높이 = 줄 18 (S2 cell `controlFont()` 14) + paddingY × 2 → compact 32 · regular 40 · spacious 48.
    //   머리글 (Column) 은 density 를 따르지 않는다 (S2 32 고정, ADR-295 후속 B2). 최소 높이 = S2 cell `minHeight` (compact 32 · regular 40 ·
    //   spacious 48 — rem × `--s2-scale`, 터치 × 1.25 → `scaled`, ADR-295 후속): desktop 은 여백 + 행간과 같은 값,
    //   터치는 행간 22 + 여백보다 큰 40 · 50 · 60.
    defaultDensity: "regular",
    densities: {
      compact: { paddingY: 7, minHeight: scaled(32) },
      regular: { paddingY: 11, minHeight: scaled(40) },
      spacious: { paddingY: 15, minHeight: scaled(48) },
    },
    // ADR-257: no flex share — the column's width is its track in the row grid (`tableTracks.ts`).
    // (좌우 = S2 16, ADR-295 후속 C7 — 선택 checkbox 칸은 끝 8, `catalogBoxModel` 의 `_tableSelectionPart`.)
    containerStyles: {
      paddingTop: "{spacing.sm}",
      paddingRight: "{spacing.lg}",
      paddingBottom: "{spacing.sm}",
      paddingLeft: "{spacing.lg}",
    },
    // ADR-257 Phase 3: the cell's own S2 `align` · `showDivider` (S2 Cell reads neither from its
    //   Column — 사용자 결정 7) and the Table's `overflowMode`.
    containerVariants: {
      // ADR-315 Phase 6 — the row's line drawn by its Cell (a Table with a merged Column — the Row
      //   rule's `cell-lines`): the Table's body row line (1px `--border`), but under a merged cell
      //   that runs into the row below. Every side's width is stated (an inline `border-style`
      //   alone would give the others the medium width); `pinned-edge` · `show-divider` after it
      //   draw their end lines over it.
      // S2 체크리스트 §9.3 (6-6) — a footer row's cell (S2 Row `isInFooter` `fontWeight: bold`, the
      //   row's text the cell's — the Canvas text is the Cell's own). Derived (`presence.ts` `inFooter`).
      "in-footer": {
        true: { styles: { "font-weight": "700" } },
      },
      // ADR-317 Phase 5 — a striped Table's merged run (one cell to the eye over several rows):
      //   its Cells take the run's first row's stripe where their row's differs (derived `cellStripe`
      //   — the DOM's is the Table rule's `data-stripe` block).
      stripe: {
        on: { styles: { "background-color": STRIPE_PAINT } },
        off: { styles: { "background-color": STRIPE_BASE } },
      },
      // ADR-342 Decision 2 — a parent row's Cell showing its branch's aggregate (a reference the
      //   Table computed, not the row's value): a lowered text color (derived `reference`).
      reference: {
        true: { styles: { color: "var(--fg-muted)" } },
      },
      "merge-line": {
        bottom: {
          styles: {
            "border-top-width": "0px",
            "border-right-width": "0px",
            "border-bottom-width": "1px",
            "border-left-width": "0px",
            "border-style": "solid",
            "border-color": "var(--border)",
          },
        },
        // (A Gantt without row lines (`row-line` clear on its Row): the line's pixel, unseen.)
        clear: {
          styles: {
            "border-top-width": "0px",
            "border-right-width": "0px",
            "border-bottom-width": "1px",
            "border-left-width": "0px",
            "border-style": "solid",
            "border-color": "transparent",
          },
        },
        // (No line: every side 0 and no line style — a `pinned-edge` · `show-divider` end line after
        //  it brings its own.)
        none: {
          styles: {
            "border-top-width": "0px",
            "border-right-width": "0px",
            "border-bottom-width": "0px",
            "border-left-width": "0px",
          },
        },
      },
      // ADR-257 Phase 3 — S2 `align` (start · center · end — S2 `cellContent` textAlign; start is
      //   the variant's left). S2 TableView (2026-11-19): the content is the Cell's Text (S2
      //   `cellContent` span) — the alignment is its own; a Cell holding its text directly keeps
      //   the root's.
      align: {
        center: {
          styles: { "text-align": "center" },
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: { "text-align": "center" },
            },
          ],
        },
        end: {
          styles: { "text-align": "right" },
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: { "text-align": "right" },
            },
          ],
        },
      },
      // ADR-315 Phase 4 — a pinned column's edge: the line between the pinned columns and the ones
      //   scrolling under them (composition 확장 — S2 TableView has no pinned columns; the line is
      //   S2 `showDivider`'s, the border color). The start side's last column draws it at its end,
      //   the end side's first at its start.
      "pinned-edge": {
        start: {
          styles: {
            "border-right-width": "1px",
            "border-style": "solid",
            "border-color": "var(--border)",
          },
        },
        end: {
          styles: {
            "border-left-width": "1px",
            "border-style": "solid",
            "border-color": "var(--border)",
          },
        },
      },
      // S2 `showDivider`: a 1px line at the cell's end, the border color (S2 `--borderColorGray`).
      "show-divider": {
        true: {
          styles: {
            "border-right-width": "1px",
            "border-style": "solid",
            "border-color": "var(--border)",
          },
        },
      },
      // ADR-257 Phase 3 — the Table's S2 `overflowMode` (carried here by the resolver): S2
      //   `cellContent` truncates (one line, ellipsis) or wraps (the row grows with the text).
      "overflow-mode": {
        truncate: {
          styles: {
            overflow: "hidden",
            "white-space": "nowrap",
            "text-overflow": "ellipsis",
          },
          // (S2 `cellContent` `truncate` — the Cell's Text, S2 TableView 2026-11-19.)
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: {
                overflow: "hidden",
                "white-space": "nowrap",
                "text-overflow": "ellipsis",
              },
            },
          ],
        },
        wrap: {
          styles: {
            overflow: "hidden",
            "white-space": "normal",
            "text-overflow": "ellipsis",
          },
          nested: [
            {
              selector: "> .react-aria-Text",
              styles: { "white-space": "normal" },
            },
          ],
        },
      },
    },
  },
  Table: {
    // ADR-297 Phase 3g — the table's, rows' and cells' states (옛 수동 `Table.css` — 생성 sheet 가 없는 rule 이라
    //   상태 블록만 담은 `generated/Table.css`). 행의 hover · pressed · selected · drop target 은 같은 바탕에서 옛 순서
    //   그대로, S2 `selectionStyle="highlight"` 는 그 위 층 (연한 accent + 이어진 선택마다 테두리 하나).
    partStateStyles: {
      "&%": {
        background: {
          isDropTarget: "color-mix(in srgb, var(--accent) 8%, transparent)",
        },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        // S2 `TableView.tsx:282` `focusRing()` — the table's ring is outside (+2).
        outlineOffset: {
          isFocusVisible: "var(--focus-ring-offset)",
          isDropTarget: "-1px",
        },
      },
      // ADR-317 Phase 5 — a 「Striped rows」 Table (`data-striped` — every second data row in the
      //   order shown, `catalogStripedRows`): before the row's states below, so its hover · press ·
      //   selection · drop target win (the same `:where` weight — the later block); a cell's own
      //   paint (an edit mark · a selected cell) is over the row. A merged run's Cell takes the run's
      //   first row's (`data-stripe`) while its row shows no state. Canvas: the Row · Cell rules'
      //   derived `striped` · `stripe` blocks, the same colors.
      "& .react-aria-Row:where([data-striped])%": {
        background: { default: STRIPE_PAINT },
      },
      // ADR-352 Phase 3 — the row a Chart of its 「Sync Group」 points at (`tableChartSync.ts`): the row's own hover
      //   colour, under its states. Run state of Preview · Publish — the Canvas has no pointer.
      "& .react-aria-Row:where([data-sync-active])%": {
        background: { default: "var(--bg-muted)" },
      },
      '& :where(.react-aria-Row:not([data-hovered], [data-pressed], [data-selected], [data-drop-target])) .react-aria-Cell:where([data-stripe="on"])%':
        { background: { default: STRIPE_PAINT } },
      '& :where(.react-aria-Row:not([data-hovered], [data-pressed], [data-selected], [data-drop-target])) .react-aria-Cell:where([data-stripe="off"])%':
        { background: { default: STRIPE_BASE } },
      "& .react-aria-Row%": {
        // A selected row recolors its cells' words: their inline color reads this first (the Text · Icon
        //   nodes carry their resting color — `domBinding`).
        "--catalog-row-text": {
          default: "initial",
          isSelected: "currentColor",
        },
        background: {
          isHovered: "var(--bg-muted)",
          isPressed: "var(--bg-overlay)",
          isSelected: "var(--tbl-selected-bg)",
          isDropTarget: "color-mix(in srgb, var(--accent) 12%, transparent)",
        },
        color: { isSelected: "var(--tbl-selected-color)" },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          isDropTarget: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: {
          isFocusVisible: {
            default: "var(--focus-ring-inset-offset)",
            isSelected: "-4px",
          },
        },
      },
      // (A Gantt's rows hovered · pressed — see-through: `GANTT_ROW_STATE`. The Canvas draws neither
      //  state. A selected row keeps the Table's accent, as the Canvas's Row rule paints it.)
      "&[data-gantt-body] .react-aria-Row:where(:not([data-selected]))%": {
        background: {
          isHovered: GANTT_ROW_STATE.rest,
          isPressed: GANTT_ROW_STATE.active,
        },
      },
      "& .react-aria-Row[data-selected] .react-aria-Cell%": {
        outlineColor: { isFocusVisible: "var(--focus-ring)" },
        outlineOffset: { isFocusVisible: "-4px" },
      },
      "& .react-aria-Row%:has(+ [data-selected])": {
        "--radius-bottom": { isSelected: "0px" },
      },
      "& .react-aria-Row%:has(+ .react-aria-DropIndicator + [data-selected])": {
        "--radius-bottom": { isSelected: "0px" },
      },
      "& .react-aria-Row[data-selected] + .react-aria-Row%": {
        "--radius-top": { isSelected: "0px" },
      },
      "& .react-aria-Row[data-selected] + .react-aria-DropIndicator + .react-aria-Row%":
        {
          "--radius-top": { isSelected: "0px" },
        },
      "& .react-aria-Row% .react-aria-Checkbox": {
        "--selected-color": { isSelected: "var(--tbl-cb-selected-on)" },
        "--checkmark-color": { isSelected: "var(--tbl-cb-checkmark-on)" },
      },
      // S2 체크리스트 §9.3 (6-6) — S2 `EditableCell`'s edit button is not drawn at rest: the row's hover
      //   · focus within shows it (S2 `:is([role="row"]:hover *)` — CSS `:hover`: a Row without
      //   selection · action has no `data-hovered`), an open popover keeps it (`data-editing` — S2
      //   `isForcedVisible`). `opacity`, not S2's `visibility: hidden`: that one takes no focus — a
      //   press on the cell focuses the button (no ring) and lost it as the pointer left, a closed
      //   popover could not give it back, and the Table's keys went nowhere (2026-12-30). Not drawn it
      //   takes no press: a tap has no hover before it. The Canvas draws its box, not its glyph
      //   (`_editButtonHidden`).
      '& .react-aria-Row:not(:hover, :focus-within) .react-aria-Cell:not([data-editing]) [slot="edit"]%':
        { opacity: { default: "0" }, pointerEvents: { default: "none" } },
      "& .react-aria-Cell%": {
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-inset-offset)" },
      },
      "& .react-aria-Column%": {
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-inset-offset)" },
      },
      '& .react-aria-Row [slot="drag"]%': {
        // (S2 `dnd-utils.tsx` `dragButton` `borderRadius: 'sm'`.)
        borderRadius: { isFocusVisible: "var(--radius-sm)" },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
      },
      "&[data-node-table] .react-aria-Cell[data-drag-cell] > .catalog-drag-handle%":
        {
          outline: {
            isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
          },
        },
      "& .react-aria-ColumnResizer%": {
        display: { isFocusVisible: "block" },
      },
      "& .react-aria-ColumnResizer%::before": {
        width: { isFocusVisible: "2px" },
        background: { isFocusVisible: "var(--informative)" },
      },
      // (The Canvas paints the same row — `TABLE_HIGHLIGHT_ROW`: the wash, the neutral words, the
      //  thin accent line around the rows that touch; `presence.ts` `_selectionHighlight` ·
      //  `_joinPrevious` · `_joinNext` are its `[data-selected]` neighbours. 2026-12-24.)
      '&[data-selection-style="highlight"] .react-aria-Row%': {
        "--row-highlight-top": {
          isSelected: `inset 0 ${TABLE_HIGHLIGHT_LINE_CSS} var(--accent)`,
        },
        "--row-highlight-bottom": {
          isSelected: `inset 0 calc(-1 * ${TABLE_HIGHLIGHT_LINE_CSS}) var(--accent)`,
        },
        background: {
          isSelected: {
            default: tableHighlightWashCss(TABLE_HIGHLIGHT_ROW.rest),
            isHovered: tableHighlightWashCss(TABLE_HIGHLIGHT_ROW.active),
            isPressed: tableHighlightWashCss(TABLE_HIGHLIGHT_ROW.active),
          },
        },
        color: { isSelected: "var(--fg)" },
        boxShadow: {
          isSelected: `inset ${TABLE_HIGHLIGHT_LINE_CSS} 0 var(--accent), inset calc(-1 * ${TABLE_HIGHLIGHT_LINE_CSS}) 0 var(--accent), var(--row-highlight-top), var(--row-highlight-bottom)`,
        },
      },
      '&[data-selection-style="highlight"] .react-aria-Row%:has(+ [data-selected])':
        {
          "--row-highlight-bottom": { isSelected: "0 0 transparent" },
        },
      '&[data-selection-style="highlight"] .react-aria-Row[data-selected] + .react-aria-Row%':
        {
          "--row-highlight-top": { isSelected: "0 0 transparent" },
        },
      // ADR-317 Phase 4 — a Table 「Edit marks」 (the Preview session's edits not saved yet): the
      //   row's first data cell draws a line at the row's start edge — new row positive, changed
      //   row notice — and says the status (a hidden text, never only a color); a changed cell has
      //   a notice wash. Before the cell selection's wash (a selected cell shows its selection). No
      //   S2 row status — Preview runtime state, the Canvas draws none.
      // (ADR-324 — a create waiting for its server row (`unlinked`) draws the new row's line.)
      '& .react-aria-Cell:is([data-row-edit="new"], [data-row-edit="unlinked"])%':
        {
          boxShadow: { default: "inset 3px 0 var(--positive-visual)" },
        },
      '& .react-aria-Cell[data-row-edit="dirty"]%': {
        boxShadow: { default: "inset 3px 0 var(--notice-visual)" },
      },
      "& .react-aria-Cell[data-edited]%": {
        background: {
          default: "color-mix(in srgb, var(--notice-visual) 14%, transparent)",
        },
      },
      // ADR-324 — a 「모아서 저장」 row's save status on the same edge line: a conflict · a refused
      //   save negative, a result to check informative; a conflict · refused row's changed cells a
      //   negative wash. The words under the first cell (`data-edit-note` — the server's values,
      //   the fields' messages) are shown, a smaller line in the negative color. Same values share
      //   one rule (`:is`) — the Preview initial CSS. Preview runtime state — the Canvas draws none.
      '& .react-aria-Cell:is([data-row-edit="conflict"], [data-row-edit="failed"])%':
        {
          boxShadow: { default: "inset 3px 0 var(--negative-visual)" },
        },
      '& .react-aria-Cell[data-row-edit="pending"]%': {
        boxShadow: { default: "inset 3px 0 var(--informative-visual)" },
      },
      '& .react-aria-Row:is([data-edit-status="conflict"], [data-edit-status="failed"]) .react-aria-Cell[data-edited]%':
        {
          background: {
            default:
              "color-mix(in srgb, var(--negative-visual) 14%, transparent)",
          },
        },
      "& .react-aria-Cell [data-edit-note]%": {
        display: { default: "block" },
        fontSize: { default: "var(--text-xs)" },
        color: { default: "var(--negative)" },
      },
      // ADR-315 Phase 6 — a Table 「Cell selection」 (`tableCellSelection.ts` marks it and its cells):
      //   a selected cell is the highlight wash of a selected row (S2 `highlight` — there is no S2
      //   cell selection); a drag over the cells selects them, not their text. Preview runtime
      //   state — the Canvas draws none.
      "&[data-cell-selection]%": {
        userSelect: { default: "none" },
      },
      "&[data-cell-selection] .react-aria-Cell%": {
        background: {
          isSelected: "color-mix(in srgb, var(--accent) 10%, var(--bg))",
        },
      },
      // ADR-317 Phase 3 — the fill handle (`tableCellSelection.ts` puts it in the last range's
      //   bottom-right cell — `data-fill-corner`): a small accent square at the cell's corner, a
      //   crosshair; the cells a drag reaches are outlined (`data-fill-target`). No S2 handle —
      //   ReUI's `cellFillHandle` is the reference. Preview runtime state — the Canvas draws none.
      "&[data-cell-selection] .react-aria-Cell[data-fill-corner]%": {
        position: { default: "relative" },
      },
      "&[data-cell-selection] .table-fill-handle%": {
        position: { default: "absolute" },
        insetInlineEnd: { default: "0" },
        insetBlockEnd: { default: "0" },
        width: { default: "7px" },
        height: { default: "7px" },
        background: { default: "var(--accent)" },
        boxShadow: { default: "0 0 0 1px var(--bg)" },
        cursor: { default: "crosshair" },
        touchAction: { default: "none" },
        zIndex: { default: "1" },
      },
      "&[data-cell-selection] .react-aria-Cell[data-fill-target]%": {
        outline: { default: "1px dashed var(--accent)" },
        outlineOffset: { default: "-1px" },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    // S2 1.8.0 Table `density` (2026-10-10): 값은 Table 의 prop 하나 — 그 안의 Column · Cell 로
    //   전파돼 (resolver `CATALOG_DENSITY_PROPAGATION`) 각자의 densities 채널 (paddingY 4 · 8 ·
    //   12 → 행 높이 32 · 40 · 48) 이 적용된다. Table 자체 여백 채널은 없어 densities 를 두지
    //   않는다.
    // ADR-151 B22 (2026-07-16): generated/수동 CSS 의 base `width: 100%` 를 layout 이
    //   미소비 — flex 부모에서 fit-content 붕괴 (block 부모는 IFC 주입이 가림). layout
    //   fallback 채널(top-level)로 공급. CSS 는 기존 규칙 그대로 — generated CSS diff 0.
    // ADR-923 r21m1 (2026-09-02): 수동 Table.css `min-height: 40px` 도 같은 채널 — 높이 없는
    //   빈 Table 이 DOM 40 vs layout 0 이었다. (2026-11-19: `heightMode` · `height` prop 삭제 —
    //   높이는 Styles 높이, 원본의 기본 400 은 template `visual.height`.)
    // `overflow: auto` (2026-12-24): the sheet's `.react-aria-Table[data-node-table]` scrolls its rows and
    //   clips them — and the header's own background — to the table's rounded padding box. The Canvas
    //   read no overflow, so the header's square box covered the table's rounded border at the two
    //   top corners and rows past the height were drawn outside the box.
    containerStyles: {
      width: "100%",
      minHeight: "40px",
      overflow: "auto",
    },
    // S2 1.8.0 Table `isQuiet` (2026-10-10): 바깥 틀이 없다 — 배경 transparent (fill.quiet) ·
    //   테두리 transparent · radius 0 (아래 containerVariants.quiet — Canvas 는 rule 집행기의
    //   containerVariantPaint, DOM 은 수동 Table.css 의 `[data-quiet]` 블록이 같은 값). 테두리는
    //   폭을 지우지 않고 색만 지운다 — 양 consumer 의 기하 (border-box 높이) 가 그대로다
    //   (S2 는 width 0 이지만 우리 Table 은 1px 테두리를 border-box 높이 안에 둔다).
    containerVariants: {
      quiet: {
        true: {
          styles: {
            "border-color": "transparent",
            "border-radius": "0",
          },
        },
      },
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // ADR-303: S2 `TableView.tsx:251` `table` — `gray-25` (= base) · quiet transparent, 상태 없음
            //   (행 hover · pressed 는 Row 의 몫). 테두리 1px `gray-300` = `{color.border}` 는 그대로.
            default: "{color.base}",
            isQuiet: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.border}",
          },
        },
      },
    },
    // ADR-295 후속 C1 (2026-10-31, 사용자 「Table S/M/L 크기 축 제거」): S2 TableView 에 size 축이 없다 —
    //   한 벌. 모서리 = S2 `table` style `borderRadius: '[6px]'` (임의 px — scale 무관). 글자는 팔레트
    //   Table 이 쓰던 S 의 단 (칸 · 머리글은 각자 controlFont — Column · Cell rule). 여백 · 높이는
    //   Table 상자가 읽지 않아 (행 높이 = Column · Cell density, 상자 높이 = Styles 높이) 뺐다.
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: 6,
      },
    },
  },
  // ADR-194 — 차트. D1 은 internal source(RAC 에 chart primitive 없음)라 role="img" 를
  //   binding.staticAttrs 가 부여하고, D3 는 여기 rule 이 정본이다. `chart` 채널의 시리즈
  //   색은 Theme Accent 공통 원색표에서 파생한다.
  Chart: {
    // (its sheet writes no weight: the words take the page's · an ancestor's, as CSS inherits it)
    inheritsFont: "weight",
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.layer-1}",
            isHovered: "{color.layer-1}",
            isPressed: "{color.layer-1}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.border}",
          },
        },
      },
    },
    // ADR-306 — 공개 size 축 삭제. M 한 벌은 rule 타입이 요구하는 기본값이다 (data-size 를 내지 않는다).
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        paddingX: 12,
        paddingY: 12,
      },
    },
    // 2026-11-13 사용자 결정 — 단계별 높이 (160/240/320) 대신 16:9 비율 상자. 높이 px 는 flex 의
    //   기본 shrink 를 받아 세로 flex body (Height 100%, 넘침) 에서 테두리 · 여백만 남기고 눌렸다
    //   (안쪽 차트가 height 100% 라 자동 최소 높이가 0 에 가깝다). 비율 상자는 자동 최소 높이가
    //   비율 높이라 눌리지 않는다 — overflow 를 숨기면 이 최소 높이가 0 이 되므로 두지 않는다.
    // ADR-352 Phase 1-A — 320px 바닥은 부모 폭을 넘지 않는다 (320px 카드 안 288px). 폭을 정할 것이 없는 부모
    //   (fit-content) 에서는 `contain-intrinsic-width` 가 320 상자를 낸다 (content 294 + 여백 24 + 테두리 2).
    containerStyles: {
      display: "block",
      width: "100%",
      minWidth: "min(320px, 100%)",
      contain: "inline-size",
      containIntrinsicWidth: "294px",
      aspectRatio: "16 / 9",
      borderWidth: "{border.width.thin}",
    },
    chart: {
      // Theme accent 정본의 선언 순서. 프리셋을 추가하면 토큰과 슬롯도 함께 늘어난다.
      series: CHART_CATEGORICAL_TOKENS.map((token) => `{color.${token}}`),
      // ADR-215 — 대안 팔레트. mono = accent 사다리 단 7 (ADR-302) + neutral 5 (단일 시리즈 ·
      //   대시보드 단색 어법). categorical과 독립적으로 선택한 팔레트의 길이를 사용한다.
      palettes: {
        mono: [
          "{color.chart-accent-1}",
          "{color.chart-accent-2}",
          "{color.chart-accent-3}",
          "{color.chart-accent-4}",
          "{color.neutral-subdued}",
          "{color.chart-neutral}",
          "{color.silver}",
          "{color.border}",
          "{color.chart-accent-5}",
          "{color.neutral}",
          "{color.chart-accent-6}",
          "{color.chart-accent-7}",
        ],
      },
      // 축 글자 · 축선 = 본문보다 옅은 회색 (참조의 `muted-foreground` — 사용자 결정 2026-12-28).
      axis: "{color.chart-muted}",
      grid: "{color.border}",
      strokeWidth: 2,
      // 선 · 면 차트의 시리즈 선 두께 (면은 위 경계선만). 2 → 3 사용자 결정 2026-11-29 — 다각형 · 점은
      //   `strokeWidth` 그대로다.
      lineWidth: 3,
      // 격자선 점선 — 참조의 `4 4` (사용자 결정 2026-12-28, 그전 reaviz `2 5`).
      gridDash: [4, 4],
      // 직교 축 — 눈금 자리마다 축선 바깥 5px 눈금 표시 (reaviz `LinearAxisTickLine` size 5) · 축선과 눈금 표시는
      //   반투명 (축 글자는 그대로) — 사용자 결정 2026-11-30 「격자 · 축」 (범주 방향 격자선은 `axes.ts`).
      tickSize: 5,
      axisOpacity: 0.5,
      // 산점도 점 반지름 (reaviz `ScatterPoint` size 4 — 사용자 결정 2026-11-30). 선 · 면 · radar 의 점은
      //   `strokeWidth` 에서 파생 (`dotRadius`).
      pointRadius: 4,
      // ADR-352 Phase 1 (사용자 결정 2026-12-25) — 산점도 점은 바깥 고리와 한 쌍: 고리 반지름 = 점 반지름 × 2, 두께
      //   `strokeWidth`, 점과 같은 색 (참조 scatter 측정 — 점 4 · 고리 8 · 선 2).
      pointRing: 2,
      // 막대 모서리 기본값 = 테마 radius 토큰 (사용자 결정 2026-12-25 「theme 의 round 값 연동」) — 테마의 모서리 단계
      //   (none ~ xl) 를 따른다. prop `barRadius` 를 주면 그 값.
      barRadius: "{radius.sm}",
      // 선 · 면 끝 흐림 (prop `edgeFade`) 의 한쪽 구간 = 그림 영역 진행축의 15 % (참조 line · area 측정 — 0 / 15 / 85 / 100).
      edgeFade: 0.15,
      // 격자 끝 흐림 (prop `gridFade`) 의 한쪽 구간 = 그림 영역 가로의 10 % (참조 격자 mask 측정 — 0 / 10 / 90 / 100).
      gridFade: 0.1,
      // 새 차트의 값 눈금 상한 (prop `tickDensity: few` — 사용자 결정 2026-12-26, 참조 화면의 4 ~ 6 개).
      valueTickLimit: 6,
      // 면 차트 채움 = 값 쪽 끝 0.3 → 바닥선 0 (사용자 결정 2026-12-25 — 참조 area 는 좌우 끝뿐 아니라 아래로도
      //   흐려진다: 예제 20 개의 세로 stop 이 모두 「위 0.3 ~ 0.4 → 아래 0」). 선이 값을 싣고 면은 옅게 받친다.
      areaFill: { peak: 0.3, base: 0 },
      // 가리킴 강조 (`hoverStyle: spotlight` — ADR-352 Phase 1-C, 참조의 마우스 오버 실측): 가리킨 것이 있을 때 나머지의
      //   불투명도 — 선 0.3 · 면 0.6 · 막대 0.3 · 원형 조각 0.4. 가리킨 조각은 바깥으로 8px, 가리킨 점은 반지름 5 에
      //   둘레 13 · 0.3 의 옅은 원, 전환 120ms (동작 줄이기에서는 바로 바뀐다).
      spotlight: {
        // 종류마다의 나머지 불투명도 (참조 45 그룹 실측 2026-12-28 — `hoverKinds.ts` `CHART_EMPHASIS` 가 고른다): 막대 · 분포 ·
        //   칸 0.3, 덩이 · 관계 0.4, 고리 · 지점 0.35, 순위 선 0.18, 조상 경로 0.25, 작은 선 0.5, 흐름 띠 0.2, 항로 0.25,
        //   등고선 0.5, 나라 0.47.
        restMark: 0.3,
        restCell: 0.4,
        restPin: 0.35,
        restRank: 0.18,
        restTrail: 0.25,
        restSpark: 0.5,
        restFlow: 0.2,
        restRoute: 0.25,
        restContour: 0.5,
        restRegion: 0.47,
        line: 0.3,
        area: 0.6,
        bar: 0.3,
        arc: 0.4,
        arcShift: 8,
        pointRadius: 5,
        haloRadius: 13,
        haloOpacity: 0.3,
        duration: 120,
        // 안내선 = 1px 실선, 위아래 10 % 가 흐려진다. 막대 값 끝 점은 바탕색 테두리 2 (선 · 면의 점은 테두리 없음).
        //   범주 배지는 그림 영역 아래 4px 에 선다 (참조 2026-12-25 재측정 — `p1/ref-hover/`).
        guideFade: 0.1,
        barRing: 2,
        pillGap: 4,
        pillWeight: 500,
        // 산점도 (참조 scatter 의 가리킴 실측 — `p1/ref-hover/scatter-default-overlay.json`): 가리킨 대상이 있으면 점
        //   전체가 0.5 로 옅어지고 2px 흐려진다. 가리킨 점은 표식 (점 + 고리) 을 1.35 배로 다시 그리고 그 위에 막대와 같은
        //   활성점 (반지름 5 · 바탕색 테두리 2) 을 얹는다.
        point: 0.5,
        pointBlur: 2,
        pointScale: 1.35,
        // 도형 · 고리 · 칸의 강조 (참조 `radar-default` · `ring-default` 실측 2026-12-28).
        shapeScale: 1.05,
        shapeStroke: 3,
        shapeGlow: 12,
        shapeFill: 0.35,
        ringScale: 1.03,
        cellScale: 1.3,
      },
      // 범주 배지 (가리킴 강조 — 가리킨 범주의 이름을 축 자리에 띄운다, 참조 `bkm-hov-pill`): 본문 전경색 면에 바탕색
      //   글자 · 알약 모양 · 높이 32 · 여백 4 / 16 (높이의 1/8 · 1/2) · 글자 14 / 20 · 그림자 `shadow-lg`. 이름의 조각은
      //   위아래 여백 안쪽 창 (높이 − 여백 × 2) 에서 세로로 굴러 바뀐다.
      pillBackground: "{color.neutral}",
      pillText: "{color.base}",
      pillRadius: "{radius.full}",
      pillHeight: "{length.size.height.M*1/1}",
      pillPaddingX: "{length.size.height.M*1/2}",
      pillPaddingY: "{length.size.height.M*1/8}",
      pillFontSize: "{typography.text-sm}",
      pillLineHeight: "{typography.text-sm--line-height}",
      pillShadow: "{shadow.lg}",
      // 가리킴 강조에서 막대 값 끝 점의 테두리 = 차트 바탕색 (참조 `--chart-background` — 점이 막대에서 떨어져 보인다).
      //   차트 variant 의 바탕과 같은 토큰이라 다크 테마에서도 바탕을 따른다 (흰 고리 `halo` 가 아니다).
      spotlightRing: "{color.layer-1}",
      // 툴팁 표면 — Tooltip 컴포넌트 rule 과 같은 계열 토큰 (neutral-subtle 면).
      tooltipBackground: "{color.neutral-subtle}",
      tooltipBorder: "{color.border}",
      tooltipText: "{color.neutral}",
      // S2 체크리스트 §4.1 (2026-11-22) — 툴팁 모양 = S2 Tooltip (`Tooltip.tsx`): 모서리 `default` 8 ·
      //   좌우 `edge-to-text` (control S 높이 × 3/8) · 위아래 centerPadding ((24 − 1lh) / 2) · 글자 `ui-sm`.
      tooltipRadius: "{radius.md}",
      tooltipPaddingX: "{length.size.height.S*3/8}",
      tooltipPaddingY:
        "{length.size.height.S*1/2+typography.text-xs--line-height*-1/2}",
      tooltipFontSize: "{typography.text-xs}",
      tooltipLineHeight: "{typography.text-xs--line-height}",
      // 툴팁 제목 (범주 이름) 은 값 줄보다 한 단계 큰 글자 — reaviz `TooltipTemplate` 의 제목 16 · 값 13 위계를
      //   글자 토큰 한 단계로 옮겼다 (사용자 결정 2026-11-30). 표면 · 값 줄은 S2 Tooltip 값 그대로.
      tooltipTitleFontSize: "{typography.text-sm}",
      tooltipTitleLineHeight: "{typography.text-sm--line-height}",
      // ADR-211 others ("기타") 범주 — 시리즈 팔레트 밖의 중립 면 (light/dark 는 토큰이 푼다).
      others: "{color.neutral-subdued}",
      // ADR-217 기준선 — 강한 중립 (RSC gray-800 상당), 라벨도 같은 토큰.
      reference: "{color.neutral}",
      // ADR-306 — paint 역할 (뜻 있는 색 — 시리즈 팔레트 밖). accent = 강조 · 값 (accent 사다리 1200),
      //   neutral = 비강조 · 구간 (others 와 같은 중립), positive · negative = 증감 (ADR-302 두 축),
      //   step = 값 단계 (빈 칸 + accent 사다리 400 → 1200, 보간 없음).
      paint: {
        accent: "{color.chart-accent-1}",
        neutral: "{color.neutral-subdued}",
        positive: "{color.positive}",
        negative: "{color.negative}",
        "step-0": "{color.neutral-subtle}",
        "step-1": "{color.chart-accent-4}",
        "step-2": "{color.chart-accent-3}",
        "step-3": "{color.chart-accent-2}",
        "step-4": "{color.chart-accent-1}",
        // ADR-306 Phase 5 — 칸 안 글자 (treemap · sunburst). accent-1 · neutral-subdued 위 대비 짝.
        "on-fill": "{color.on-neutral}",
        // 선 · 면 점 고리 — reaviz `PointSeries` 흰 0.5 테두리 (2026-12-01, 불투명도는 mark).
        halo: "{color.white}",
        // 차트 바탕 — 겹친 도형을 가르는 테두리 · 뒤를 가리는 면 (`spotlightRing` 과 같은 토큰).
        surface: "{color.layer-1}",
      },
      // 기하가 쓰는 값 — sizes[*].fontSize 와 별개 채널이다. 두 consumer 가 같은 숫자로 축 여백·레이블
      //   솎아내기를 판정해야 좌표가 갈리지 않는다 — 글자는 토큰이고
      //   `resolveChartMetrics` 가 한 곳에서 px 로 푼다 (S2 체크리스트 §4.1, 2026-11-22).
      metrics: {
        padding: 12,
        // 축 글자 12 = 범례와 같은 단계 (참조 — 사용자 결정 2026-12-28, 그전 11).
        fontSize: "{typography.text-xs}",
        legendFontSize: "{typography.text-xs}",
      },
      // ADR-211 표시 예산 — P0 실측 확정값 (docs/adr/evidence/211-p0-spike.md). light/dark 동일.
      budget: {
        minSlot: 8,
        minPointGap: 3,
        minArc: 5,
        minAxisGap: 12,
        minRing: 5,
        markBudget: 800,
        pointBudget: 5000,
        rowCap: 20000,
        windowTrackHeight: 24,
      },
    },
    structure: {
      // "text" archetype = block + width 100% + border-box. "default" 를 쓰면
      //   DEFAULT_BASE_STYLES 의 cursor:pointer / user-select:none 이 딸려와
      //   클릭 대상이 아닌 차트에 손가락 커서가 붙는다 (생성 CSS 실측 2026-09-08).
      archetype: "text",
      element: "div",
      containerStyles: {
        display: "block",
        width: "100%",
        minWidth: "min(320px, 100%)",
        contain: "inline-size",
        containIntrinsicWidth: "294px",
        aspectRatio: "16 / 9",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  Tabs: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // ADR-912 단계 4 C2 (rule fill 정렬, 2026-06-03): 컨테이너 `colors.border` 제거.
        //   `.react-aria-Tabs` 는 배경/박스 border 없음 — tab indicator `::before` 선만 있다(컨테이너
        //   border 아님). buildCatalogShapes 가 `visual.border`(=colors.border)를 컨테이너 박스 border 로
        //   그리면 legacy render.shapes `[]` 와 불일치(kill: "Tabs border 추가"). text/textHover 는 유지.
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          // (The tabs' own colors are the Tab rule's — S2 `tabs` states none; the container keeps the body text.)
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    // 글자 = S2 Tabs 루트 `font: 'ui'` (크기 무관 — ADR-295 후속).
    sizes: {
      S: {
        paddingX: 0,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      M: {
        paddingX: 0,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
      L: {
        paddingX: 0,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
      },
    },
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        position: "relative",
        flexShrink: 0,
        display: "flex",
        alignItems: "stretch",
        flexDirection: "column",
      },
      composition: {
        containerVariants: {
          orientation: { vertical: { styles: { "flex-direction": "row" } } },
        },
        delegation: [],
      },
    },
  },
  Tag: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // ADR-297 Phase 3d — a selected Tag (S2 TagGroup: neutral, accent in an emphasized group) is its own
        //   `isSelected` branch (was the `selected` · `selectedEmphasized` variants the Canvas swapped in).
        paint: {
          backgroundColor: {
            default: "{color.layer-1}",
            isHovered: "{color.layer-1}",
            isPressed: "{color.layer-1}",
            isSelected: {
              default: "{color.neutral}",
              isEmphasized: "{color.accent}",
            },
          },
          color: {
            default: "{color.neutral}",
            isSelected: {
              default: "{color.base}",
              isEmphasized: "{color.on-accent}",
            },
            // S2 `tagStyles` `color.isDisabled: 'disabled'` — a disabled Tag (its own or its group's
            //   `disabledKeys`) on both consumers (was the manual `TagGroup.css` only, 2026-11-18).
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            default: "{color.border}",
            isSelected: {
              default: "{color.neutral}",
              isEmphasized: "{color.accent}",
            },
          },
        },

        // DOM `.react-aria-Tag` 는 font-weight 미선언 (상속 400) — generic 폴백 500 이면 캔버스 chip 글자만
        //   굵고 폭이 DOM 보다 넓다 (2026-09-21, Checkbox/Radio/Switch 와 같은 명시).
        textWeight: 400,

        // ADR-912 영역 B (A) Tag cutover (2026-06-12): allowsRemoving remove X 를
        //   trailing_icon(Lucide "x" glyph)으로 그린다 — buildCatalogShapes 가 showProp(allowsRemoving)
        //   true 일 때만 text 우측에 덧그림(SearchField clear / DOM Button slot=remove 와 동일 icon).
        //   color 는 variant text 와 동일(default=neutral). showProp = generic 렌더러가 Tag 전용
        //   prop 이름을 모르도록 데이터로 가시성 조건 격리(ADR-142 §3 컴포넌트 식별 분기 금지).
        // leading icon (2026-08-21, design-data 감사 §2-? Tag avatar/icon 슬롯):
        //   chip 아이콘은 **항목별 데이터**라 rule 에 정적 이름을 둘 수 없다 → `nameProp` 으로
        //   `props.icon`(itemSchema 의 icon 필드)을 읽는다. 값이 없는 chip 은 아이콘도, 텍스트
        //   shift 도 없다(폭 = 라벨 + padding 그대로). trailingIcon 의 `showProp` 과 같은
        //   데이터-게이팅 idiom — 컴포넌트 식별 분기 아님(ADR-142 §3).
        //   크기는 `sizes[*].iconSize`(전 size 14 — DOM 고정 14px glyph 컨벤션과 대칭).
        leadingIcon: {
          nameProp: "icon",
          gap: 4,
          // (no color — the glyph is the chip's text color in every state, the primitive's paint fallback;
          //   the DOM `.tag-leading-icon { color: inherit }`)
        },

        // leading avatar (2026-08-21, design-data 감사 §2-C Tag avatar 슬롯):
        //   icon 과 **같은 좌측 슬롯**의 이미지 표현 — 항목이 둘 다 가지면 avatar 가 이긴다
        //   (resolveLeadingSlot 단일 판정). `srcProp` 으로 `props.avatar`(itemSchema)를 읽고,
        //   비면 이미지도 text shift 도 없다(leadingIcon nameProp 과 동형 게이팅).
        //   지름은 chip size 무관 고정 16 — DOM `.tag-leading-avatar` 와 같은 값.
        leadingAvatar: {
          srcProp: "avatar",
          size: 16,
          gap: 4,
          fallbackFill: "{color.neutral-subtle}",
        },

        trailingIcon: {
          name: "x",
          gap: 2,
          showProp: "allowsRemoving",
          // remove X 우측 여백 = paddingY + insetRight. CSS 실측(md chip): icon 우측 → chip 경계 7px =
          //   paddingY(4) + .tag-remove-btn padding(2) + chip border(1). insetRight=3 으로 대칭.
          insetRight: 3,
        },
      },
    },
    sizes: {
      // ADR-295 Phase 3: a chip is an S2 control box — `minHeight` is the S2 control height token and
      //   paddingY centres the line in it ((height − line − border × 2) / 2, the generated
      //   `controlPaddingBlock` · Canvas `s2ControlPaddingY`); `height: 0` = content-fit (both legs).
      //   (Before: height 는 DOM chip 의 border-box 실측 (TagGroup.css: height 없음 = lineHeight + paddingY×2 + border 1×2).)
      //   종전 28 (md) 은 border 미포함 값이라 implicitStyles height 미러가 캔버스 chip 을 2px 낮게 잡았고,
      //   borderWidth 미선언으로 엔진 폭에도 border 가 빠져 DOM 보다 2px 좁았다 (2026-09-21, Badge r22m1 동형).
      // ADR-912 영역 B (A) Tag cutover (2026-06-12): paddingX 보강 — buildCatalogShapes 가
      //   text x = paddingX 로 좌측 정렬. Tag.spec sizes.paddingX(xs4/sm8/md12/lg16/xl24) 이전.
      //   미보강 시 `?? 0` fallback 으로 text 가 box 좌측 끝(padding 없음)에 붙음(chip 시각 깨짐).
      // iconSize: remove X(trailing_icon) glyph 크기 = **전 size 14 고정** (2026-07-02). CSS(DOM)는
      //   TagGroup.tsx `<Button slot="remove"><X size={14} /></Button>` 로 모든 size 14px 고정 —
      //   Skia trailingIcon 도 동일 14 로 맞춰 CSS↔Skia 시각 대칭(D3). 구 `round(fontSize×0.75)`
      //   (xs8/sm9/md11/lg12/xl14)는 md 11 vs CSS 14 로 Skia X 가 작았다(사용자 관찰). Tag 는 leading
      //   icon 이 없어 iconSize=remove X 전용 → 14 통일 부작용 없음. layout chip width(resolveTagChipMetric)
      //   는 fontSize 로 remove 예약 폭을 잡아 iconSize 무관. Tag 는 generated CSS 없음(부모 self-compose).
      // ADR-912 단계5 step4 (2026-06-17): paddingY 보강 — layout TAG_SIZE_CONFIG 가 spec.sizes 대신
      //   ruleSizesToSizeSpecMap("Tag") 파생으로 이관(deriveSizeConfig 가 paddingY 소비 — allowsRemoving
      //   우측 패딩 축소 계산). Tag.spec paddingY(xs1/sm2/md4/lg8/xl12 = (height-lineHeight)/2 동일값) 이전.
      XS: {
        fontSize: "{typography.text-2xs}",
        lineHeight: "{typography.text-2xs--line-height}",
        borderRadius: "{radius.sm}",
        height: 0,
        minHeight: "{size.height.XS}",
        borderWidth: "{border.width.thin}",
        paddingX: ofHeight(3, 8),
        paddingY: 2,
        iconSize: 14,
        // the chip's leading glyph and the gap to the label (the data-driven chip the Canvas draws — the DOM's are
        //   `tagGlyphSizeStyles`): S2 draws an icon 14, an avatar 16, both 4 from the label at every size
        leadingIconSize: 14,
        leadingAvatarSize: 16,
        leadingGap: 4,
      },
      S: {
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: "{radius.sm}",
        height: 0,
        minHeight: "{size.height.S}",
        borderWidth: "{border.width.thin}",
        paddingX: ofHeight(3, 8),
        paddingY: 3,
        iconSize: 14,
        // the chip's leading glyph and the gap to the label (the data-driven chip the Canvas draws — the DOM's are
        //   `tagGlyphSizeStyles`): S2 draws an icon 14, an avatar 16, both 4 from the label at every size
        leadingIconSize: 14,
        leadingAvatarSize: 16,
        leadingGap: 4,
      },
      M: {
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.md}",
        height: 0,
        minHeight: "{size.height.M}",
        borderWidth: "{border.width.thin}",
        paddingX: ofHeight(3, 8),
        paddingY: 6,
        iconSize: 14,
        // the chip's leading glyph and the gap to the label (the data-driven chip the Canvas draws — the DOM's are
        //   `tagGlyphSizeStyles`): S2 draws an icon 14, an avatar 16, both 4 from the label at every size
        leadingIconSize: 14,
        leadingAvatarSize: 16,
        leadingGap: 4,
      },
      L: {
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.L}",
        borderWidth: "{border.width.thin}",
        paddingX: ofHeight(3, 8),
        paddingY: 9,
        iconSize: 14,
        // the chip's leading glyph and the gap to the label (the data-driven chip the Canvas draws — the DOM's are
        //   `tagGlyphSizeStyles`): S2 draws an icon 14, an avatar 16, both 4 from the label at every size
        leadingIconSize: 14,
        leadingAvatarSize: 16,
        leadingGap: 4,
      },
      XL: {
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: "{size.height.XL}",
        borderWidth: "{border.width.thin}",
        paddingX: ofHeight(3, 8),
        paddingY: 12,
        iconSize: 14,
        // the chip's leading glyph and the gap to the label (the data-driven chip the Canvas draws — the DOM's are
        //   `tagGlyphSizeStyles`): S2 draws an icon 14, an avatar 16, both 4 from the label at every size
        leadingIconSize: 14,
        leadingAvatarSize: 16,
        leadingGap: 4,
      },
    },
  },
  TagGroup: {
    // ADR-297 Phase 3g — the Tags' selected · focus (옛 수동 `TagGroup.css` — 생성 sheet 가 없는 rule 이라
    //   상태 블록만 담은 `generated/TagGroup.css`). 선택 Tag 는 neutral 쌍, 강조 그룹은 accent 쌍 (S2) — Tag 의 칠은
    //   `--tag-*` 변수로 (수동 sheet 의 바탕 · 글자 · 테두리가 읽는다).
    partStateStyles: {
      // ADR-345 2e-2 — the manual `TagGroup.css`'s declarations (chip · list · mirror · slots), before the state blocks
      //   below so those keep winning by source order (`rule/tagGroupDom.ts`).
      ...tagGroupDomStyles(),
      "& .react-aria-Tag%": {
        // (the chip's own hover · disabled — the manual sheet's `[data-hovered]` · `[data-disabled]`)
        "border-color": {
          isHovered: "var(--border-hover)",
          isDisabled: "var(--border-disabled)",
        },
        background: {
          isHovered: "color-mix(in srgb, var(--tag-color) 92%, black)",
        },
        color: { isDisabled: "var(--fg-disabled)" },
        "--tag-color": { isSelected: "var(--fg)" },
        "--tag-text": { isSelected: "var(--bg)" },
        "--tag-border": { isSelected: "var(--fg)" },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-offset)" },
        // S2 `TagGroup.tsx:599` — the tag presses (the manual sheet's `scale: 0.96` was the Builder
        //   widgets' — ADR-305 moved it to the Builder copy; a catalog tag turns it off).
        scale: { isPressed: "none" },
        ...PRESS_STATE,
      },
      "& .react-aria-Tag% .tag-remove-btn": {
        color: { isSelected: "inherit" },
      },
      "& .react-aria-Tag .tag-remove-btn%": {
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "-1px" },
        // S2 ClearButton (`ClearButton.tsx:73`) — likewise for the manual `scale: 0.9`.
        scale: { isPressed: "none" },
        ...PRESS_STATE,
        transition: `color 200ms, ${CATALOG_PRESS_TRANSITION}`,
      },
      // (The catalog's Tag draws its remove button as the template's `Button[slot=remove]` — S2 `TagGroup.tsx`
      //  `ClearButton`, `outlineOffset: -4` (`ClearButton.tsx:50`). The `.tag-remove-btn` keys above are the
      //  old shared component's — 2026-12-06.)
      "& .react-aria-Tag .react-aria-Button[slot=remove]%": {
        outlineOffset: { isFocusVisible: "-4px" },
      },
      "&[data-emphasized] .react-aria-Tag%": {
        "--tag-color": { isSelected: "var(--accent)" },
        "--tag-text": { isSelected: "var(--fg-on-accent)" },
        "--tag-border": { isSelected: "var(--accent)" },
      },
      "& .tag-show-all-btn:focus-visible": {
        outline: "var(--focus-ring-width) solid var(--focus-ring)",
        outlineOffset: "var(--focus-ring-offset)",
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // ADR-912 단계 4 C2 (rule fill 정렬, 2026-06-03): 컨테이너 fill base→transparent + `colors.border`
        //   제거. `.react-aria-TagGroup` 컨테이너는 transparent — 배경/border 는 Tag 자식 칩(별도 `Tag`
        //   entry: fill `{color.layer-1}` + border)이 담당한다. 발효 시 buildCatalogShapes 가 default
        //   variant 의 불투명 `{color.layer-2}` + border 를 컨테이너 박스로 그리면 legacy `[]` 와 불일치
        //   (kill: "TagGroup 배경+border 추가"). accent/neutral/negative variant(사용자 명시 강조)는 유지.
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      accent: {
        paint: {
          backgroundColor: {
            default: "{color.accent-subtle}",
            isHovered: "{color.accent-subtle}",
            isPressed: "{color.accent-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.accent-content}",
          },
        },
      },
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.neutral-subtle}",
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-subtle}",
            isHovered: "{color.negative-subtle}",
            isPressed: "{color.negative-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.negative}",
          },
        },
      },
    },
    sizes: {
      S: {
        paddingX: 8,
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.sm}",
        height: 24,
      },
      M: {
        paddingX: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.md}",
        height: 32,
      },
      L: {
        paddingX: 16,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.md}",
        height: 40,
      },
    },
    // ADR-912 단계5 step4 (2026-06-17): TagGroup.spec.containerStyles 이관 — self-render 컨테이너
    //   base layout(Label↔TagList 세로 배치). spec 삭제 후 resolveContainerStylesFallback(builder
    //   catalog 합성)이 본 필드를 읽는다. gap 은 spec `{spacing.xs}` 동일.
    containerStyles: {
      display: "flex",
      flexDirection: "column",
      gap: "{spacing.xs}",
    },
    // ADR-912 단계5 step4 (2026-06-17): TagGroup.spec.composition.containerVariants 이관 —
    //   RSP TagGroup `labelPosition="side"` 정본 (S2 `field()` grid — 라벨 1열, 목록 · 설명 · 오류 문구 2열).
    //   Canvas 배치가 읽고, DOM 은 `partStateStyles` 의 같은 블록 (`rule/tagGroupDom.ts` `TAG_GROUP_SIDE`).
    containerVariants: {
      "label-position": {
        side: {
          styles: TAG_GROUP_SIDE.root,
          nested: [
            // S2 labelAlign (2026-10-10): the side label's text at `--form-label-align` (the fields' block).
            { selector: "> .react-aria-Label", styles: TAG_GROUP_SIDE.label },
            {
              selector: "> .react-aria-TagList",
              styles: TAG_GROUP_SIDE.content,
            },
            {
              selector: '> [slot="description"]',
              styles: TAG_GROUP_SIDE.content,
            },
            {
              selector: "> .react-aria-FieldError",
              styles: TAG_GROUP_SIDE.content,
            },
          ],
        },
      },
      // S2 labelAlign (2026-10-10): the side label's text alignment in its column.
      "label-align": {
        end: {
          styles: {
            "--form-label-align": "end",
          },
        },
      },
    },
  },
  // TagList — chip 컨테이너 shell (ADR-912 collection sub-part cutover, 2026-06-15). 시각 없음:
  //   chip 시각은 cutover 된 Tag(appendTagRowProjection → Tag SceneNode)가 단독 담당. TagList
  //   SceneNode 는 transparent box shell(rowsGroup projection owner). 기존 accent/neutral/negative
  //   variant 는 Tag chip semantic 이라 컨테이너 rule 에 dead → 단일 transparent default 로 정리.
  TagList: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.transparent}",
          },
        },
      },
    },
    // 기본 크기 (사용자 지시 2026-09-24): height 100% · minHeight = TagGroup size 의 chip 높이 (아래 sizes) —
    //   Tag 가 하나도 없어도 목록 틀이 기본 높이를 가진다 (Slot "+" 로 채울 자리). top-level containerStyles =
    //   Canvas layout fallback (resolveContainerStylesFallback 경로 A). DOM 은 TagList 가 display: contents 라
    //   실제 상자 `.tag-list-wrapper` (TagGroup.css) 가 같은 값을 쓴다.
    containerStyles: {
      height: "100%",
    },
    // gap = chip 간(inter-chip) 간격 — TagList(컨테이너) 소관 layout gap (ADR-912 cutover
    //   2026-06-15: TAG_CHIP_SIZES.gap 이관). chip 자체 치수(lineHeight/paddingX/fontSize/
    //   borderRadius/height)는 Tag rule 에 존재 — utils.ts calculateContentHeight 가 chip 치수=
    //   Tag rule, gap=본 TagList rule 로 분리 read. 값 보존: sm/md=4, lg=6.
    sizes: {
      S: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        // minHeight = Tag 의 S2 control 높이 (chip border-box, ADR-295 Phase 3b) — 빈 목록 틀의 기본 높이.
        minHeight: "{size.height.S}",
        gap: 8,
      },
      M: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        // minHeight = Tag 의 S2 control 높이 (chip border-box, ADR-295 Phase 3b) — 빈 목록 틀의 기본 높이.
        minHeight: "{size.height.M}",
        gap: 8,
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        // minHeight = Tag 의 S2 control 높이 (chip border-box, ADR-295 Phase 3b) — 빈 목록 틀의 기본 높이.
        minHeight: "{size.height.L}",
        gap: 8,
      },
    },
  },
  Text: {
    defaultVariant: "default",
    defaultSize: "M",
    // (2026-11-24, 사용자 「B 로 진행해 — S2 레퍼런스 대로」) S2 `Text` has no font of its own: the size
    //   blocks are the owners' context steps (`CATALOG_SIZE_PROPAGATION`); a Text without one takes its
    //   parent's font. `defaultSize` stays the panel's reference block only.
    inheritsFont: "font",
    // (2026-11-14, 사용자 「Text 기본값은 width · height fit-content」) 글자 상자는 글자 크기다 — 그전에는
    //   `width: 100%` (ADR-151 B22). layout fallback 채널 (top-level) 과 `structure.containerStyles`
    //   (생성 CSS) 가 같은 값을 든다.
    containerStyles: {
      width: "fit-content",
      height: "fit-content",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
        },

        // ADR-912 위험군 해소(2026-06-04): TEXT_LEAF catalog 측정/렌더 fontWeight drift 차단.
        //   buildCatalogShapes fallback 500 ↔ Text spec render.shapes 400 → variant.textWeight=400
        //   명시(Checkbox/Radio step 2 선례 동형). 누락 시 catalog 전환으로 Text 가 400→500 굵어짐.
        textWeight: 400,
      },
    },
    sizes: TEXT_SIZES,
    structure: {
      archetype: "text",
      element: "span",
      containerStyles: {
        display: "block",
        width: "fit-content",
        height: "fit-content",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
      },
    },
  },
  TextArea: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
      //   재생성용 (TextArea.spec.sizes 미러). padding 은 input-base archetype + composition
      //   ownsContainerBox → 미emit 이라 paddingX/paddingY 보강 불요(gap 만).
      //
      // 2026-08-21 — fontSize / paddingX / borderRadius 를 **field 패밀리 스케일(TextField)** 로
      //   정렬했다. 이 rule 은 DOM 에 도달하지 않는다(컨테이너 클래스가 `.react-aria-TextField` —
      //   generate-css.ts 의 binding 파생 게이트 참조). 즉 CSS 는 TextField 값을, Skia 는 이 값을
      //   읽고 있었고 **한 단계 어긋나 있었다**. 라이브 실측(preview computed style):
      //     paddingX  DOM 8/12/16/24  ↔ 구 rule 10/14/16/24  (md 2px 어긋남)
      //     radius    DOM 4/6/8/12    ↔ 구 rule sm/md/md/lg = 4/6/6/8  (lg·xl 어긋남)
      //     fontSize  DOM xs/sm/base/lg ↔ 구 rule sm/base/lg/xl  (전 구간 한 단계 큼)
      //   Spectrum 도 text-area 를 "text field 가 지원하는 표준 옵션 전부"로 규정하므로 타입
      //   스케일 공유가 정본이다 — 어긋난 쪽은 Skia. gap 은 원래 동일.
      //
      // 2026-09-04 (ADR-923 Phase 5 후속 착수 7) — `height`(64/80/120/160) **삭제**. TextArea 본체
      //   높이의 정본은 `rows × Input 줄 높이 + padding + border` 계약이다 (착수 2, DOM `<textarea
      //   rows>` 와 같은 식): Canvas 는 implicitStyles 가 그 식으로 계산하고 DOM 은 브라우저가 rows 로
      //   계산한다 — **이 값은 어느 쪽도 읽지 않았다**. 전 표면 변이 대조로 확인 (64/80/120/160 →
      //   641/801/1201/1601: parity 1090 · builder 5246 · shared 972 중 반응한 것은 이 값을 고정하던
      //   테스트 하나뿐). 남겨두면 "여러 줄 상자 높이의 SSOT" 로 잘못 읽힌다.
      S: {
        paddingX: 8,
        fontSize: "{typography.text-xs}",
        borderRadius: controlRadiusToken("S"),
        gap: centerPadding("S"),
        boxPaddingY: "input",
      },
      M: {
        paddingX: 12,
        fontSize: "{typography.text-sm}",
        borderRadius: controlRadiusToken("M"),
        gap: centerPadding("M"),
        boxPaddingY: "input",
      },
      L: {
        paddingX: 16,
        fontSize: "{typography.text-base}",
        borderRadius: controlRadiusToken("L"),
        gap: centerPadding("L"),
        boxPaddingY: "input",
      },
      XL: {
        paddingX: 24,
        fontSize: "{typography.text-lg}",
        borderRadius: controlRadiusToken("XL"),
        gap: centerPadding("XL"),
        boxPaddingY: "input",
      },
    },
    // ADR-913 후속 fix (2026-06-19): label-position:side 를 grid → flex-row 로 통일 (DateField/
    //   TimeField/TextField/NumberField/SearchField/ColorField 동형). field family side SSOT
    //   일원화 (generate-css.ts STRUCTURE_META 도 동시 flex-row). Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "input-base",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        // ADR-259 Phase 2: the S2 prefix in the control Group (`FIELD_PREFIX_*`).
        staticSelectors: { ...FIELD_PREFIX_STATIC },
        sizeSelectors: { ...FIELD_PREFIX_SIZES },
        layout: "flex-column",
        containerStyles: {
          // 2026-06-24: width fit-content → 100% (field 패밀리 정본, TextField/SearchField 동형 정정).
          //   factory inline(width:100%, FormComponents createDefaultTextAreaProps) ↔ CSS Preview
          //   (fit-content) 시각 비대칭 + Style Panel false dirty 해소. CSS 재생성 시 width:100%.
          width: "100%",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
          // quiet: **여기 두지 않는다** (2026-08-21 라이브 실측). TextArea 는 DOM 에서
          //   `.react-aria-TextArea` 가 아니라 **`.react-aria-TextField` 클래스로 렌더된다** —
          //   binding 의 `source.component` 가 `TextField` 라(RAC 에 TextArea **컨테이너**
          //   primitive 가 없다) renderCatalogDom 의 cutover 경로가 `RAC.TextField` 를
          //   그대로 렌더하고 RAC 가 자기 이름으로 클래스를 붙이기 때문이다. 실제 시각은
          //   TextField 의 generated CSS 가 담당한다. (ADR-253: quiet 는 입력칸 — Input rule 의
          //   `&[data-quiet]` — 이 그린다. `<textarea>` 도 같은 rule 의 요소다.)
          //   그래서 이 rule 은 **CSS 를 아예 생성하지 않는다** — generate-css.ts 가 binding 에서
          //   파생한 게이트로 skip 한다(2026-08-21). 여기에 컨테이너 규칙을 더해도 emit 되지 않고,
          //   `.react-aria-TextArea` 라는 이름은 RAC 에서 **안쪽 `<textarea>`** 의 클래스라
          //   되살리면 엉뚱한 요소에 걸린다.
        },
        // Label 은 Label 원본의 instance 다 (ADR-253) — 글자 크기 · 굵기는 Label rule 이 field 의
        //   size 로 정한다. 이 rule 은 부품의 모양을 선언하지 않는다.
      },
    },
  },
  // S2 체크리스트 §4.1 (2026-11-22): S2 에 TokenField 가 없어 TextArea 를 따른다 (`TextField.tsx` — FieldLabel +
  //   FieldGroup + HelpText). 상자는 control Group (S2 `FieldGroup`, `CATALOG_BOXED_FIELDS`) 이 Input rule 의 크기별
  //   값 · 상태 트리로 그리고, TokenInput 은 상자를 내려놓는다 (`CATALOG_FIELD_BOX_INPUT_STYLE`). 크기는 TextArea 의
  //   S · M · L · XL (글자 단계 = Input rule), 부품 사이 간격은 TextArea 와 같은 `centerPadding`.
  TokenField: {
    defaultSize: "M",
    defaultVariant: "default",
    // (라벨 · 설명 글자색 = TextArea · TextField 의 상태 트리 — S2 `fieldLabel()` neutral-subdued, disabled.)
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // (the side grid's mirror — the Style panel's preset reads it; the canonical block is below)
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    sizes: {
      S: {
        height: 0,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: 0,
        gap: centerPadding("S"),
        boxPaddingY: "input",
      },
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: 0,
        gap: centerPadding("M"),
        boxPaddingY: "input",
      },
      L: {
        height: 0,
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: 0,
        gap: centerPadding("L"),
        boxPaddingY: "input",
      },
      XL: {
        height: 0,
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: 0,
        gap: centerPadding("XL"),
        boxPaddingY: "input",
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
      },
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      // Phase 2 (2026-11-23): S2 TextArea 의 라벨 배치 — side 는 S2 `field()` grid (`auto 1fr`), 라벨은 입력
      //   첫 줄에 (TextField rule 의 TextArea 블록과 같은 `--tf-side-label-offset`), 정렬은 `--form-label-align`.
      composition: {
        layout: "flex-column",
        containerStyles: {
          width: "100%",
        },
        containerVariants: {
          size: {
            S: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-S, 4px)",
              },
            },
            M: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-M, 7px)",
              },
            },
            L: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-L, 10px)",
              },
            },
            XL: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-XL, 13px)",
              },
            },
          },
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  // (the label at the TokenInput's first line, not its middle — a TextArea's)
                  selector:
                    "> .react-aria-Label:has(~ .react-aria-FieldBox > .react-aria-TokenInput)",
                  styles: {
                    "align-self": "start",
                    "margin-top": "var(--tf-side-label-offset)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [],
      },
    },
  },
  TokenInput: {
    defaultSize: "M",
    defaultVariant: "default",
    // (글자색 = Input rule 의 글자 상태 트리 — 바탕 · 테두리는 상자 Group 의 것이라 투명.)
    variants: {
      default: {
        paint: {
          backgroundColor: "{color.transparent}",
          color: FIELD_INPUT_CONTENT,
        },
        // (The typed text is the page's 400 in the DOM — as the Input's: without it the Canvas drew
        //  the shape builder's fallback 500 and a long line broke elsewhere, 2026-12-24.)
        textWeight: 400,
      },
    },
    sizes: {
      S: {
        height: 0,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderRadius: 0,
      },
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: 0,
      },
      L: {
        height: 0,
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        borderRadius: 0,
      },
      XL: {
        height: 0,
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        borderRadius: 0,
      },
    },
    structure: {
      archetype: "text",
      element: "div",
      containerStyles: {
        display: "block",
        width: "100%",
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          "&:empty::before": {
            content: "attr(data-placeholder)",
            opacity: "0.5",
          },
          "& .react-aria-Token[data-selected]": {
            "text-decoration": "underline",
          },
        },
      },
    },
  },
  // S2 체크리스트 §4.1 TokenField Phase 3 (사용자 결정 2026-11-23 「Tag 칠을 줄 안에」): design-data
  //   `tag-field` 의 토큰은 S2 Tag 다 — 칠 · 글자색 · 테두리 · 선택 상태는 Tag rule 의 트리 그대로, 모서리는
  //   Tag 의 `{radius.sm}`. 상자는 줄 높이를 바꾸지 않는 CSS inline 상자 (RAC TokenInput 은 글자 줄 안의
  //   구간이다 — Tag 의 control 높이를 두지 않는다): 좌우 여백 = S2 `text-to-visual` (글자 × 6/14 — 5 · 6 ·
  //   7 · 8), 위아래 여백 0. Canvas 는 TokenInput 문단 안 토큰 구간 앞뒤에 같은 폭의 자리를 두고 그 뒤에
  //   칩을 그린다 (`runtime/tokenChip.ts` — 측정 · 그리기가 이 값을 읽는다).
  Token: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.layer-1}",
            isSelected: "{color.neutral}",
          },
          color: {
            default: "{color.neutral}",
            isSelected: "{color.base}",
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            default: "{color.border}",
            isSelected: "{color.neutral}",
          },
        },
      },
    },
    sizes: {
      S: {
        height: 0,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        fontWeight: 600,
        paddingX: 5,
        paddingY: 0,
        borderWidth: "{border.width.thin}",
        borderRadius: "{radius.sm}",
      },
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        fontWeight: 600,
        paddingX: 6,
        paddingY: 0,
        borderWidth: "{border.width.thin}",
        borderRadius: "{radius.sm}",
      },
      L: {
        height: 0,
        fontSize: "{typography.text-base}",
        lineHeight: "{typography.text-base--line-height}",
        fontWeight: 600,
        paddingX: 7,
        paddingY: 0,
        borderWidth: "{border.width.thin}",
        borderRadius: "{radius.sm}",
      },
      XL: {
        height: 0,
        fontSize: "{typography.text-lg}",
        lineHeight: "{typography.text-lg--line-height}",
        fontWeight: 600,
        paddingX: 8,
        paddingY: 0,
        borderWidth: "{border.width.thin}",
        borderRadius: "{radius.sm}",
      },
    },
    structure: {
      archetype: "text",
      element: "span",
      containerStyles: {
        display: "inline",
        // (an inline chip has no width of its own; the `text` archetype's base is a full-width block, which a set's
        //   `inline-block` chip would otherwise keep)
        width: "fit-content",
        borderStyle: "solid",
        whiteSpace: "nowrap",
      },
    },
  },
  OtpInput: OTP_INPUT_RULE,
  TextField: {
    defaultSize: "M",
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // minWidth 없음 (ADR-295 Phase 3c-2): S2 TextField · SearchField 에는 min-width 가 없다 (2026-08-21 의 1.5 × · 3 ×
    //   높이는 Spectrum 1). 빌더 위젯은 이 시트를 싣지 않는다 — 295 전 하한은 빌더 사본 (ADR-305 `styles/widgets/`) 이 가진다.
    sizes: withFieldBox(
      {
        // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
        //   재생성용 (TextField.spec.sizes 미러). padding 은 composition.layout=flex-column root
        //   ownsContainerBox → 미emit 이라 보강 불요(gap 만).
        XS: {
          paddingX: 4,
          fontSize: "{typography.text-2xs}",
          borderRadius: "{radius.sm}",
          height: 0,
          gap: centerPadding("XS"),
        },
        S: {
          paddingX: 8,
          fontSize: "{typography.text-xs}",
          borderRadius: controlRadiusToken("S"),
          height: 0,
          gap: centerPadding("S"),
        },
        M: {
          paddingX: 12,
          fontSize: "{typography.text-sm}",
          borderRadius: controlRadiusToken("M"),
          height: 0,
          gap: centerPadding("M"),
        },
        L: {
          paddingX: 16,
          fontSize: "{typography.text-base}",
          borderRadius: controlRadiusToken("L"),
          height: 0,
          gap: centerPadding("L"),
        },
        XL: {
          paddingX: 24,
          fontSize: "{typography.text-lg}",
          borderRadius: controlRadiusToken("XL"),
          height: 0,
          gap: centerPadding("XL"),
        },
      },
      ...FIELD_BOX_DATE_PICKER,
    ),
    // ADR-913 후속 fix (2026-06-19): label-position:side 를 grid → flex-row 로 통일 (DateField/
    //   TimeField/NumberField/SearchField 동형). TextField 는 별도 결함(DELEGATING 미등록 → generic
    //   경로 → data-label-position DOM 미emit → side selector 영원히 미매칭)도 함께 수정됨
    //   (domRegistry DELEGATING_RAC_RENDERERS 등록). flex-row 통일로 emit 복원 후 generated
    //   CSS = Skia(getSideLabelParentStyle) 대칭. Skia sideMode 트리거 styles 만(nested DOM 제외).
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        color: TOGGLE_GROUP_LABEL,
        cursor: { isDisabled: "default" },
      },
      composition: {
        // ADR-259 Phase 2: the S2 prefix in the control Group (`FIELD_PREFIX_*`).
        staticSelectors: { ...FIELD_PREFIX_STATIC },
        sizeSelectors: { ...FIELD_PREFIX_SIZES },
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-06-24: width fit-content → 100% (field 패밀리 정본). TextField/SearchField 만
          //   stale fit-content 가 남아 factory inline(width:100%, FormComponents) ↔ CSS Preview
          //   (fit-content) 시각 비대칭 + Style Panel false dirty 였다. NumberField/DateField/TimeField
          //   는 catalog 가 width 를 안 채워(factory 100% 가 baseline) 정합 — 같은 패밀리 outlier 정정.
          //   ColorField 가 이미 width:100% 정본(2026-06-23). CSS 재생성 시 .react-aria-TextField
          //   width:100% 로 Skia(factory) 대칭.
          width: "100%",
        },
        containerVariants: {
          // A TextArea's side label offset (2026-10-10 사용자 「Text Area 는 세로 가운데 정렬이 되면 안된다
          //   side 일때 상단 위치해야하지만 여백은 가져야 한다」): S2 aligns the label with the control's
          //   first text line (`alignItems: 'baseline'`) — the textarea's border + top padding (Input
          //   rule per size — ADR-295 Phase 3, the S2 centring padding: S 3 · M 6 · L 9 · XL 12, border 1).
          //   A one-line control's middle is the same line. The value is a per-size `--catalog-token-*`
          //   with its desktop px as the fallback (ADR-295 Decision 9): the Builder document no longer loads
          //   this sheet (ADR-305 — its widgets' copy holds the 295-before offset); the Preview · Publish read the fallback.
          size: {
            S: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-S, 4px)",
              },
            },
            M: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-M, 7px)",
              },
            },
            L: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-L, 10px)",
              },
            },
            XL: {
              styles: {
                "--tf-side-label-offset":
                  "var(--catalog-token-field-side-label-offset-XL, 13px)",
              },
            },
          },
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  // (a TextArea: the label at the textarea's first line, not its middle)
                  selector:
                    "> .react-aria-Label:has(~ .react-aria-TextArea, ~ .react-aria-FieldBox > .react-aria-TextArea)",
                  styles: {
                    "align-self": "start",
                    "margin-top": "var(--tf-side-label-offset)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [
          // type=password 의 보기 · 숨기기 버튼 (2026-12-18, 사용자 「DatePicker 와 같은 디자인 패턴」): the
          //   control Group is the field's box (`CATALOG_BOXED_FIELDS`), the button a FieldButton instance
          //   inside it — the S2 `inputButton` square (`{size.field-button.<S>}`), no margins (the box's
          //   gap is the room before it). DatePicker's button · glyph delegation.
          {
            childSelector: ".react-aria-Button",
            prefix: "tf-btn",
            bridges: {
              flex: "0 0 auto",
            },
          },
        ],
      },
    },
  },
  TimeField: {
    defaultSize: "M",
    // (2026-11-09: the TextField root's color tree — a disabled field's Label takes the disabled color
    //   (Canvas `catalogToggleButtonGlyphOwner` · DOM inherit), not a dim.)
    defaultVariant: "default",
    variants: { default: { paint: { color: TOGGLE_GROUP_LABEL } } },
    // gap = S2 `--field-gap` (높이 − 행간) / 2 · fontSize = S2 field 글자 (S xs … XL lg — ADR-295 Phase 3c-3b
    //   ③ 까지 한 단 위였다, 3c-3c 에서 S2 로).
    sizes: {
      // ADR-912 단계5 step4 small-B (2026-06-16): gap 보강 — spec 삭제 후 generated CSS `gap: Npx`
      //   재생성용 (TimeField.spec.sizes 미러). padding 은 composition.layout=flex-column root
      //   ownsContainerBox → 미emit 이라 보강 불요(gap 만). borderRadius:0 은 spec 일치.
      S: {
        fontSize: "{typography.text-xs}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("S"),
      },
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("M"),
      },
      L: {
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("L"),
      },
      XL: {
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.none}",
        height: 0,
        gap: centerPadding("XL"),
      },
    },
    // ADR-913 slice 2 (2026-06-18): label-position:side Skia 복구 — DateField/ComboBox 동형
    //   (flex-direction:row). ADR-912 단계5 step4 누락분(measure gap[7], breakdown §5 lock-in).
    //   generated TimeField.css:237-240 side 블록과 byte-identical. Skia sideMode 트리거 styles 만.
    // 2026-10-10: side 는 S2 `field()` 의 grid (`auto 1fr`) — structure.composition 의 side 블록 거울.
    containerVariants: FIELD_LABEL_SIDE_VARIANTS,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
      },
      stateStyles: {
        // (2026-11-09: no disabled dim — S2 fields paint disabled colors (the box part · Label), as TextField.
        //   No root ring either — S2 rings the box (`FieldGroup`), and RAC DatePicker · DateRangePicker set the
        //   root's `data-focus-visible` with `within: true`, so a root ring outlined the whole field.)
      },
      composition: {
        layout: "flex-column",
        gap: "var(--spacing-xs)",
        containerStyles: {
          // 2026-07-15: field 패밀리 root width catalog 정본 (fieldFamilyWidthContract.test.ts).
          //   패널 Transform width = toStr(inline, specDefault, "auto") 이고 specDefault 가 이 값 →
          //   부재 시 "auto" 로 떨어진다 (DatePicker 적발 지점).
          width: "100%",
        },
        containerVariants: {
          "label-position": {
            side: {
              styles: {
                display: "grid",
                "grid-template-columns": "auto minmax(0, 1fr)",
                "align-items": "start",
              },
              // side 라벨 열 (2026-10-10 사용자 「모든 field · picker 컴퍼넌트 Label Position - Side 의 label width 가
              //   fit content 가 아니다 — slider 와 같은 패턴」): S2 `field()` (`style-utils.ts`) 처럼 grid —
              //   `auto 1fr` 두 열, 라벨은 1열 (글자 폭), 입력칸 · 도움말 · 오류 문구는 2열 (도움말이 입력칸 아래 같은 x).
              //   라벨 세로 위치: S2 는 baseline (입력칸 글자와 같은 줄) — 엔진에 grid baseline 이 없어 입력칸
              //   행의 가운데 (한 줄 입력칸에서 같은 자리). 그룹 (CheckboxGroup · RadioGroup) 은 위 — 첫 항목 줄.
              //   종전엔 라벨이 176px 고정 열이었다. side Form 은 안의 field 에 `--form-label-width` 를 주어
              //   라벨 열을 맞춘다 (S2 subgrid). Form 밖에서는 변수가 없고 top Form 은 auto — 글자 폭.
              //   text-align 은 `--form-label-align`(label-align variant 또는 Form 상속) 소비.
              //   자식 결합자(`>`)로 한정 — DatePicker popover 안 Calendar 라벨까지 매칭 방지.
              nested: [
                {
                  selector: "> .react-aria-Label",
                  styles: {
                    "grid-column": "1",
                    width: "var(--form-label-width)",
                    "align-self": "center",
                    "text-align": "var(--form-label-align, start)",
                    "justify-content": "var(--form-label-align, start)",
                  },
                },
                {
                  selector:
                    '> :not(.react-aria-Label, .react-aria-FieldError, [slot="description"])',
                  styles: {
                    "grid-column": "2",
                    "min-width": "0",
                  },
                },
                {
                  selector: "> .react-aria-FieldError",
                  styles: {
                    "grid-column": "2",
                  },
                },
                {
                  selector: '> [slot="description"]',
                  styles: {
                    "grid-column": "2",
                  },
                },
              ],
            },
          },
          "label-align": {
            end: {
              styles: {
                "--form-label-align": "end",
              },
            },
          },
        },
        delegation: [
          // S2 (2026-11-14 사용자 「DateField · TimeField 도 S2 구조 패턴으로」): the control Group is the
          //   field's box (S2 `FieldGroup` — `CATALOG_BOXED_FIELDS`, the Input rule's box on
          //   `.react-aria-FieldBox`, `edge-to-text` both sides), the DateInput in it lays its box down
          //   (`CATALOG_FIELD_BOX_INPUT_STYLE`). The field places the box: its width and per-size minimum.
          {
            childSelector: ".react-aria-Group",
            prefix: "time-field-input",
            variables: {
              XS: {
                "--time-field-input-min-width": "100px",
              },
              S: {
                "--time-field-input-min-width": "120px",
              },
              M: {
                "--time-field-input-min-width": "150px",
              },
              L: {
                "--time-field-input-min-width": "180px",
              },
              XL: {
                "--time-field-input-min-width": "220px",
              },
            },
            bridges: {
              width: "100%",
              "min-width": "var(--time-field-input-min-width)",
            },
          },
        ],
      },
    },
  },
  // 295 후속 C9 (사용자 「Toast 컴포넌트가 컴포넌트 패널에 없다 · S2 원본대로」): S2 1.8.1 `Toast.tsx`
  //   `toastStyle` — variant 진한 색 (neutral = neutral-subdued) · 흰 글자 · 테두리 없음 · `borderRadius: 'lg'` ·
  //   최소 높이 56 · 최대 폭 336 (`size()` — 터치 × 1.25) · `paddingStart: 16` · `paddingEnd: 8` ·
  //   `paddingY: 12` · `boxShadow: 'elevated'` (= `{shadow.md}`) · `font: 'ui'`. S2 처럼 크기 축이 없다.
  //   variant 아이콘 (CenterBaseline · Icon M) 과 닫기 (CloseButton staticColor white · control M) 는 S2 가 늘
  //   그리는 것이라 Toast 가 자기 여백 안에 그린다 — 시작 여백 = 16 + 아이콘 + 8 (neutral 은 아이콘 없이 16),
  //   끝 여백 = 8 + 닫기 + 16 (`{size.toast.*}` 기기 두 벌 — `device.ts` `S2_TOAST_EDGE`). Canvas =
  //   `ruleShapes.ts` `catalogToastChromeShapes`, DOM = `delegatedDom` `toast` 의 `toast-variant-icon` · `toast-close-button`.
  //   글자 · action 버튼은 자식 노드 (원본 `component-toast` — Text + S2 action Button), 사이 간격 = S2
  //   `toastBody` `columnGap: 24`. 안의 글자는 흰색 (파생 `color` — `presence.ts` `catalogToastText`).
  Toast: {
    originSpacing: {
      "component-toast__body": {
        columnGap: 24,
        rowGap: 8,
      },
    },
    defaultVariant: "info",
    defaultSize: "M",
    variants: {
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subdued}",
            isHovered: "{color.neutral-subdued}",
            isPressed: "{color.neutral-subdued}",
          },
          color: {
            default: "{color.white}",
          },
          borderColor: {
            default: "{color.neutral-subdued}",
          },
        },
      },
      info: {
        paint: {
          backgroundColor: {
            default: "{color.informative-background}",
            isHovered: "{color.informative-background}",
            isPressed: "{color.informative-background}",
          },
          color: {
            default: "{color.white}",
          },
          borderColor: {
            default: "{color.informative}",
          },
        },
      },
      positive: {
        paint: {
          backgroundColor: {
            default: "{color.positive-background}",
            isHovered: "{color.positive-background}",
            isPressed: "{color.positive-background}",
          },
          color: {
            default: "{color.white}",
          },
          borderColor: {
            default: "{color.positive}",
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-background}",
            isHovered: "{color.negative-background}",
            isPressed: "{color.negative-background}",
          },
          color: {
            default: "{color.white}",
          },
          borderColor: {
            default: "{color.negative}",
          },
        },
      },
    },
    containerStyles: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      position: "relative",
      width: "fit-content",
      boxSizing: "border-box",
      paddingTop: "12px",
      paddingRight: "{size.toast.padding-end}",
      paddingBottom: "12px",
      paddingLeft: "{size.toast.padding-start-icon}",
      boxShadow: "{shadow.md}",
    },
    // (neutral 은 아이콘이 없다 — S2 `ICONS[variant]` 에 neutral 없음 — 시작 여백 16.)
    containerVariants: {
      variant: {
        neutral: { styles: { "padding-left": "16px" } },
      },
    },
    sizes: {
      M: {
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.lg}",
        height: 0,
        minHeight: scaled(56),
        maxWidth: scaled(336),
        gap: 24,
        borderWidth: "{border.width.none}",
        iconSize: "{size.icon.M}",
        // S2 `Toast.tsx` `toastStyle` · `toastBody`: 16 before the text · icon, the close button 8 from the
        //   end and 48 reserved for it, 12 above and below, 8 between icon and text and between lines.
        toastEdge: {
          block: 12,
          start: 16,
          iconStart: 16,
          end: 8,
          room: 48,
          iconGap: 8,
          rowGap: 8,
        },
      },
    },
    structure: {
      archetype: "alert",
      element: "div",
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        position: "relative",
        width: "fit-content",
        boxSizing: "border-box",
        paddingTop: "12px",
        paddingRight: "{size.toast.padding-end}",
        paddingBottom: "12px",
        paddingLeft: "{size.toast.padding-start-icon}",
        boxShadow: "{shadow.md}",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
        // ADR-297 Phase 3c — every variant's padding (was `rootSelectors["&[data-variant]"]` — a Toast always
        //   carries one), the neutral one with no icon starts closer (was `&[data-variant="neutral"]`).
        padding: {
          variant: {
            neutral:
              "12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon)",
            info: "12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon)",
            positive:
              "12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon)",
            negative:
              "12px var(--catalog-token-size-toast-padding-end) 12px var(--catalog-token-size-toast-padding-start-icon)",
          },
        },
        paddingLeft: { variant: { neutral: "16px" } },
      },
      composition: {
        delegation: [],
        rootSelectors: {
          // ADR-335 Phase 2 (완성도 표 — 사용자 답 7(c)): forced colors turns the variant fill into the
          //  page's Canvas and drops the elevated shadow, so the box had no edge left (S2 `Toast.tsx`
          //  `toastStyle` has none either) — a hairline CanvasText edge keeps it a box.
          "&": {
            forcedColors: {
              outline: "1px solid CanvasText",
              "outline-offset": "-1px",
            },
          },
          // S2 CenterBaseline 아이콘 — 시작 여백 16 안, 세로 가운데 (`toast-variant-icon`, aria-hidden).
          "& > .toast-variant-icon": {
            styles: {
              position: "absolute",
              left: "16px",
              top: "50%",
              transform: "translateY(-50%)",
              display: "flex",
              color: "inherit",
              "pointer-events": "none",
            },
          },
          "& > .toast-variant-icon svg": {
            styles: {
              width: "var(--catalog-token-size-icon-M)",
              height: "var(--catalog-token-size-icon-M)",
            },
          },
          // S2 CloseButton staticColor="white" — control M, 끝 여백 8 안, 투명 · hover 흰 10%.
          "& > .toast-close-button": {
            styles: {
              position: "absolute",
              right: "8px",
              top: "50%",
              transform: "translateY(-50%)",
              display: "inline-flex",
              "align-items": "center",
              "justify-content": "center",
              width: "var(--catalog-token-size-height-M)",
              height: "var(--catalog-token-size-height-M)",
              padding: "0",
              border: "none",
              "border-radius": "var(--radius-full)",
              background: "transparent",
              color: "inherit",
              outline: "none",
              transition: `background-color 130ms ease-in-out, ${CATALOG_PRESS_TRANSITION}`,
              // S2 CloseButton (`CloseButton.tsx:122`) presses — on top of its centring translate.
              "will-change": CATALOG_PRESS_WILL_CHANGE,
            },
          },
          "& > .toast-close-button[data-pressed]": {
            styles: { transform: catalogPressTransform("translateY(-50%)") },
          },
          "& > .toast-close-button svg": {
            styles: { width: "12px", height: "12px" },
          },
          // (S2 `CloseButton.tsx` static color: `transparent-overlay-200` on hover · keyboard focus · press —
          //  2026-12-06, was white 10% on hover · press.)
          "& > .toast-close-button:is([data-hovered], [data-pressed], [data-focus-visible])":
            {
              styles: { background: "var(--static-white-200)" },
            },
          "& > .toast-close-button[data-focus-visible]": {
            styles: {
              outline: "var(--focus-ring-width) solid white",
              "outline-offset": "var(--focus-ring-offset)",
            },
          },
        },
      },
    },
  },
  ActionButton: {
    defaultVariant: "default",
    defaultSize: "M",
    containerStyles: { ...BUTTON_ROOT_BOX, position: "relative" },
    variants: { default: { paint: ACTION_BUTTON_FORCED_PAINT } },
    sizes: ACTION_BUTTON_SIZES,
    structure: {
      archetype: "button",
      element: "button",
      containerStyles: {
        ...BUTTON_ROOT_BOX,
        position: "relative",
        borderStyle: "none",
      },
      stateStyles: {
        ...ACTION_FOCUS_RING_STATE,
        willChange: CATALOG_PRESS_WILL_CHANGE,
        transform: { isPressed: catalogPressTransform() },
        cursor: { isDisabled: "default" },
        // (S2 `ActionButton.tsx` — it paints itself in forced colors: `ACTION_BUTTON_FORCED_PAINT`, its
        //  focus ring Highlight. Only with its variant's paint — `data-variant` — as a Button.)
        forcedColorAdjust: { forcedColors: { variant: { default: "none" } } },
        outlineColor: { forcedColors: "Highlight" },
      },
      // (2026-11-14, 사용자 「ActionButton 에 Avatar · Badge」) S2 NotificationBadge in the button — its
      //   box · font · double-digit padding per button size (`rule/actionBadge.ts`; the place is the badge's
      //   own inline layout, `catalogActionBadgeLayout`).
      composition: {
        ...ACTION_GROUP_BUTTON_COMPOSITION,
        sizeSelectors: catalogActionBadgeSizeSelectors(),
      },
    },
  },
  ActionButtonGroup: {
    defaultVariant: "default",
    defaultSize: "M",
    containerStyles: BUTTON_GROUP_CONTAINER_STYLES,
    variants: {
      default: {
        paint: {
          backgroundColor: { default: "{color.transparent}" },
          color: { default: "{color.neutral}" },
        },
      },
    },
    sizes: ACTION_GROUP_SIZES,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
        alignItems: "center",
        width: "fit-content",
        height: "fit-content",
      },
      composition: {
        delegation: [],
        containerVariants: {
          orientation: {
            horizontal: { styles: { "flex-direction": "row" } },
            vertical: { styles: { "flex-direction": "column" } },
          },
          density: { compact: { styles: { gap: "var(--spacing-2xs)" } } },
        },
      },
    },
  },
  ToggleButton: {
    defaultVariant: "default",
    defaultSize: "M",
    containerStyles: BUTTON_ROOT_BOX,
    variants: { default: { paint: ACTION_BUTTON_FORCED_PAINT } },
    sizes: ACTION_BUTTON_SIZES,
    structure: {
      archetype: "button",
      element: "button",
      containerStyles: { ...BUTTON_ROOT_BOX, borderStyle: "none" },
      stateStyles: {
        ...ACTION_FOCUS_RING_STATE,
        // S2 `ToggleButton.tsx:101` `pressScale` (`rule/pressScale.ts`).
        willChange: CATALOG_PRESS_WILL_CHANGE,
        transform: { isPressed: catalogPressTransform() },
        ...BUTTON_DISABLED_STATE,
        // (S2 `ToggleButton.tsx` — it paints itself in forced colors: `ACTION_BUTTON_FORCED_PAINT`, its
        //  focus ring Highlight. Only with its variant's paint — `data-variant` — as a Button.)
        forcedColorAdjust: { forcedColors: { variant: { default: "none" } } },
        outlineColor: { forcedColors: "Highlight" },
      },
      composition: ACTION_GROUP_BUTTON_COMPOSITION,
      // ADR-297 Phase 3: paint = the variant trees (generated `:where` blocks) — the class stays for
      //   the Skia child-color gate (the Builder chrome ramp is the Builder's own copy — ADR-305 `styles/widgets/utilities.css`).
      buttonBase: true,
    },
  },
  ToggleButtonGroup: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-913 slice 1 (2026-06-18): Skia layout fallback (resolveContainerStylesFallback →
    //   LOWERCASE_COMPONENT_RULE_CONTAINER) 이 본 필드를 읽어 display:flex 주입. ADR-912 cutover 가
    //   STRUCTURE_META(generate-css 전용) 에만 containerStyles 를 넣고 rule entry 에는 누락시켜,
    //   spec 삭제 후 Skia 가 display 미주입 → 자식 세로 배치 회귀(starter ToggleButtonGroup.css line 4
    //   `display:flex` 정본 미반영). flexDirection 은 orientation(row/column)이 따로 정한다
    //   (당시 implicitStyles 분기 — 2026-10-05 삭제) → base 는 display/alignItems 만(STRUCTURE_META 와 동일).
    containerStyles: BUTTON_GROUP_CONTAINER_STYLES,
    variants: {
      default: {
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isHovered: "{color.transparent}",
            isPressed: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
                isHovered: "{color.transparent}",
                isPressed: "{color.transparent}",
              },
            },
          },
          color: {
            default: "{color.neutral}",
            staticColor: {
              black: {
                default: "{color.black}",
                isHovered: "{color.black}",
                isPressed: "{color.black}",
              },
              white: {
                default: "{color.white}",
                isHovered: "{color.white}",
                isPressed: "{color.white}",
              },
            },
          },
          borderColor: {
            default: "{color.transparent}",
            staticColor: {
              black: {
                default: "{color.transparent}",
              },
              white: {
                default: "{color.transparent}",
              },
            },
          },
        },
      },
    },
    sizes: ACTION_GROUP_SIZES,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
        alignItems: "center",
        height: "fit-content",
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        opacity: { isDisabled: 1 },
        cursor: { isDisabled: "not-allowed" },
        pointerEvents: { isDisabled: "none" },
      },
      composition: {
        containerStyles: {
          width: "fit-content",
        },
        delegation: [
          {
            childSelector: ".react-aria-ToggleButton",
            // --btn-border-radius: SelectionIndicator pill + segmented 코너 radius 공용.
            //   값은 ToggleButton.css 의 size별 border-radius 와 일치(xs→sm, S 7 · M 8 · L 9 ·
            //   XL 10px — 2026-10-30 사용자 결정) — segmented containerVariants 의 first/last-child 코너가 이 변수를
            //   참조하여 size 분기 없이 size별 radius 정합(2026-06-22 segmented 추가).
            variables: {
              XS: {
                "--btn-border-radius": "var(--radius-sm)",
              },
              S: {
                "--btn-border-radius": controlRadiusVar("S"),
              },
              M: {
                "--btn-border-radius": controlRadiusVar("M"),
              },
              L: {
                "--btn-border-radius": controlRadiusVar("L"),
              },
              XL: {
                "--btn-border-radius": controlRadiusVar("XL"),
              },
            },
          },
        ],
        containerVariants: {
          orientation: {
            horizontal: {
              styles: {
                "flex-direction": "row",
              },
            },
            vertical: {
              styles: {
                "flex-direction": "column",
                width: "fit-content",
              },
            },
          },
          density: { compact: { styles: { gap: "var(--spacing-2xs)" } } },
        },
        // S2 ToggleButtonGroup은 버튼 전체가 눌린다. 내부 press는 custom indicator만 사용한다.
        staticSelectors: {
          '&[data-indicator="true"] .react-aria-ToggleButton': {
            "will-change": "auto",
          },
          '&[data-indicator="true"] .react-aria-ToggleButton[data-pressed]': {
            transform: "none",
          },
          ".react-aria-ToggleButton > span": {
            display: "inherit",
            "min-width": "0px",
            "align-items": "center",
            "justify-content": "center",
            gap: "inherit",
            transition: CATALOG_PRESS_TRANSITION,
            "will-change": CATALOG_PRESS_WILL_CHANGE,
          },
          '&[data-indicator="true"] .react-aria-ToggleButton[data-pressed] > span':
            {
              transform: catalogPressTransform(),
            },
        },
      },
      // button-base utility 착용 (usesButtonBaseUtility 소비) — 칠은 variant 트리 (ADR-297).
      //   DOM shared 컴포넌트(ToggleButtonGroup.tsx)가 wrapper 에
      //   `.button-base` 를 붙이고 Skia 자식(Text/Icon/Label) color 상속 게이트가 같은
      //   membership 을 공유한다. 구 3벌 손 미러(preview BUTTON_BASE_TYPES / Skia
      //   BUTTON_BASE_PARENT_TAGS) 를 본 선언으로 단일화 (2026-08-14).
      buttonBase: true,
      indicatorMode: {
        fill: {
          base: "{color.layer-1}",
        },
        selectedText: "{color.on-accent}",
        borderRadius: "{radius.sm}",
        boxShadow: "{shadow.sm}",
        transitionMs: 200,
      },
    },
  },
  Toolbar: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: UNPAINTED_VARIANTS,
    // 2026-11-14 (사용자 「S2 대응 없음 컴포넌트를 S2 패턴으로」): S2 `Toolbar.tsx` 는 스타일 없는 RAC 래퍼이고
    //   스타일을 얹은 것이 `ActionButtonGroup.tsx:64-89` 다 — 간격만 (XS · S 4, M ~ XL 8), 상자 padding ·
    //   모서리 · 상태 칠 없음. 묶음의 size 는 안의 버튼 것 (`CATALOG_SIZE_PROPAGATION.Toolbar`).
    sizes: ACTION_GROUP_SIZES,
    structure: {
      archetype: "default",
      element: "div",
      containerStyles: {
        display: "flex",
        alignItems: "center",
        width: "fit-content",
        height: "fit-content",
      },
      composition: {
        containerStyles: {
          display: "flex",
          "flex-wrap": "wrap",
          gap: "var(--spacing-sm)",
          width: "fit-content",
        },
        containerVariants: {
          orientation: {
            horizontal: {
              styles: {
                "flex-direction": "row",
              },
            },
            vertical: {
              styles: {
                "flex-direction": "column",
                "align-items": "start",
              },
            },
          },
          // S2 `ActionButtonGroup.tsx:73-86` — compact: gap 2 (the buttons' joined corners are the
          //   ActionButton rule's `[data-density="compact"]` selectors).
          density: { compact: { styles: { gap: "var(--spacing-2xs)" } } },
        },
        staticSelectors: {
          ".react-aria-Group": {
            display: "contents",
          },
        },
        delegation: [],
      },
    },
  },
  Tooltip: {
    defaultVariant: "neutral",
    defaultSize: "M",
    variants: {
      neutral: {
        paint: {
          backgroundColor: {
            default: "{color.neutral-subtle}",
            isHovered: "{color.neutral-subtle}",
            isPressed: "{color.neutral-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      // S2 값 정렬 (2026-10-10 — design-data Tooltip): info → informative, positive 삭제.
      informative: {
        paint: {
          backgroundColor: {
            default: "{color.informative-subtle}",
            isHovered: "{color.informative-subtle}",
            isPressed: "{color.informative-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
      negative: {
        paint: {
          backgroundColor: {
            default: "{color.negative-subtle}",
            isHovered: "{color.negative-subtle}",
            isPressed: "{color.negative-subtle}",
          },
          color: {
            default: "{color.neutral}",
          },
        },
      },
    },
    // S2 Tooltip (`Tooltip.tsx` — size 축 없음, 모든 크기에 같은 값, ADR-295 Phase 3c-3c): 최소 높이 24 (control S —
    //   터치 30 도 S2 와 같다) · 글자 `ui-sm` · 좌우 `edge-to-text` (높이 × 3/8 = 9) · 위아래 centerPadding (생성기가 식과
    //   대조 — (24 − 16) / 2 = 4) · 테두리 없음. 모서리는 크기 그대로 (토큰 · 별도).
    sizes: {
      S: {
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 4,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.sm}",
        height: 0,
        maxWidth: 160, // Spectrum 스키마 maxWidth (2026-08-21)
      },
      M: {
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 4,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.sm}",
        height: 0,
        maxWidth: 160, // Spectrum 스키마 maxWidth (2026-08-21)
      },
      L: {
        minHeight: "{size.height.S}",
        paddingX: ofHeight(3, 8),
        paddingY: 4,
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        borderWidth: "{border.width.none}",
        borderRadius: "{radius.md}",
        height: 0,
        maxWidth: 160, // Spectrum 스키마 maxWidth (2026-08-21)
      },
    },
    structure: {
      archetype: "simple",
      element: "div",
      containerStyles: {
        display: "inline-flex",
        alignItems: "center",
        // ADR-303 (사용자 결정 5 a): S2 `Tooltip.tsx:80` 에 boxShadow 가 없다 — 그림자 없음.
      },
      stateStyles: {
        ...FOCUS_RING_STATE,
        ...DISABLED_STATE,
      },
      composition: {
        delegation: [],
        rootSelectors: TOOLTIP_ROOT_SELECTORS,
      },
    },
  },
  // ADR-256 G5 (examples 2 · 9): RAC DialogTrigger · MenuTrigger · TooltipTrigger have no element —
  //   the reference's trigger is the Button itself. The Canvas lays them out as `display: contents`
  //   (Autocomplete 동형 — their children are their parent's items, their box is the union, for
  //   selection only). The closed overlay takes no box on either side.
  MenuTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  TooltipTrigger: {
    defaultSize: "M",
    variants: {},
    sizes: NO_BOX_SIZES,
    structure: WRAPPER_STRUCTURE,
  },
  Tree: {
    // ADR-297 Phase 3g — the tree's and its items' states (옛 수동 `Tree.css` — 생성 sheet 가 없는 rule 이라
    //   상태 블록만 담은 `generated/Tree.css`). 항목의 hover · pressed · selected · disabled · drop target 은 같은 바탕 ·
    //   글자에서 옛 순서 그대로 (forced-colors 의 선택 · focus 가 마지막).
    // ADR-345: the sheet's declarations are `default` leaves of the same trees — `rule/treeDom.ts`.
    partStateStyles: TREE_PART_STATE_STYLES,
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-913 slice 4 (2026-06-19): ListBox/Menu/TagGroup 동형 collection cutover 멤버인데
    //   ADR-912 단계5 step4 배치에서 containerStyles 이관 누락 → spec 삭제 후 Skia layout
    //   fallback(resolveContainerStylesFallback → LOWERCASE_COMPONENT_RULE_CONTAINER)이 빈
    //   객체 반환 → display 미주입 → Taffy block 처리 → TreeItem 세로 배치 안 됨. DOM 은
    //   starter Tree.css(flex column) 적용 → CSS↔Skia 비대칭(D3 G3 위반). ToggleButtonGroup
    //   slice 0 / ListBox 선례 동형 수정. 값 = starter Tree.css(:3-15) + Menu/ListBox 정합.
    containerStyles: {
      display: "flex",
      flexDirection: "column",
      // 실효 gap 0 — starter Tree.css `@supports selector(:has(.foo))` 블록이 gap:0 재선언
      //   (selected 행 이어붙임 디자인, 모던 브라우저 전부 매치). 2xs(2px)는 dead 값 (2026-07-14).
      gap: "0px",
      padding: "{spacing.xs}",
      width: "100%",
      // 2026-08-20: `maxHeight: "300px"` 제거 — ListBox 가 2026-07-29 사용자 결정으로
      //   같은 값을 뺀 것의 누락 적용분이다 ("컨테이너 높이는 내용이 정하고, 잘라야 하면
      //   요소별로 저작한다 — catalog 가 전 인스턴스에 300 을 강제할 근거가 없다").
      //   Tree 는 발산까지 있었다: 수동 `Tree.css` 는 `max-height: 100%`(부모 기준)인데
      //   catalog 만 300 고정이라 DOM↔Skia 가 서로 다른 상한을 썼다.
      // overflow 도 두지 않는다 (사용자 결정 2026-11-13, ListBox 와 같이): `auto` 면 flex item 의 자동
      //   최소 크기가 0 이라 높이가 정해진 세로 flex 부모에서 Tree 를 눌렀다. 스크롤은 저작한 overflow 로.
      outline: "none",
      // ADR-151 B5 (2026-07-16): 수동 Tree.css `border: 1px solid` 를 layout 이 미반영해
      //   세로 2px 발산 (Skia 72 vs CSS 74) — Calendar/RangeCalendar 동형 layout 채널 보정.
      borderWidth: "{border.width.thin}",
    },
    variants: {
      default: {
        paint: {
          backgroundColor: {
            // S2 TreeView `tree` paints no background (only its drop target) — ADR-297 후속 ②.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.border}",
          },
        },
      },
      // S2 강조 축 (2026-10-10): accent → emphasized — 공개 prop 은 isEmphasized.
      emphasized: {
        paint: {
          backgroundColor: {
            // S2 TreeView `tree` paints no background (only its drop target) — ADR-297 후속 ②.
            default: "{color.transparent}",
          },
          color: {
            default: "{color.neutral}",
          },
          borderColor: {
            default: "{color.border}",
          },
        },
      },
    },
    sizes: {
      S: {
        paddingX: 8,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.sm}",
        height: scaled(40),
        iconSize: 14,
      },
      M: {
        paddingX: 12,
        fontSize: "{typography.text-base}",
        borderRadius: "{radius.md}",
        height: scaled(40),
        iconSize: 16,
      },
      L: {
        paddingX: 16,
        fontSize: "{typography.text-lg}",
        borderRadius: "{radius.md}",
        height: scaled(40),
        iconSize: 20,
      },
    },
  },
  TreeItem: {
    defaultVariant: "default",
    defaultSize: "M",
    // ADR-239 Phase 1 (2026-09-25): 행 안 역할 자식 (Label Text · Icon · Description) 의 가로 배치 — layout fallback
    //   채널 (CSS 는 수동 `Tree.css` `.react-aria-TreeItem { display:flex; align-items:center; gap: var(--spacing-2xs) }`
    //   그대로). 왼쪽 여백 (chevron 앞까지 · 들여쓰기) · 최소 높이는 깊이에 따라 implicitStyles 가 채운다.
    containerStyles: {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: "{spacing.2xs}",
    },
    variants: {
      default: {
        // A selected item (2026-10-13 — a TreeItem set Selected starts its Tree's selection): the
        //   DOM's `Tree.css` `.react-aria-TreeItem[data-selected]` accent-subtle fill. Its chevron
        //   glyph and label Text keep their color there (the DOM's Icon · Text own `--fg`): the
        //   row's neutral, selected or not. A `null` here left the Canvas glyph the chevron
        //   Button's own on-accent white on the pale fill — 2026-12-24.
        paint: {
          backgroundColor: {
            default: "{color.transparent}",
            isSelected: {
              default: "{color.accent-subtle}",
            },
          },
          color: {
            default: "{color.neutral}",
            // (2026-11-23: S2 TreeView `treeRow` `isDisabled: gray-400` — the row's chevron glyph ·
            //  label take it, `Tree` sheet's `[data-disabled]` the same variable.)
            isDisabled: "{color.disabled-content}",
          },
          borderColor: {
            isSelected: {
              default: null,
            },
          },
        },

        // ADR-912 R1 후속 (2026-06-12): expand/collapse chevron (TreeItem.spec render.shapes 의
        //   chevron-right 이전, DisclosureHeader (B+icon) 동형). color 는 spec 의
        //   {color.neutral-subdued} 보존. leading_icon skiaPrimitive(append) 가 좌측에 그리고
        //   buildCatalogShapes 가 text 를 icon 폭 + gap 만큼 우측 shift. depth indent 는
        //   _treeLevel × indentPerLevel 로 icon/text 공통 base x 에 가산(buildCatalogShapes).
        leadingIcon: {
          name: "chevron-right",
          gap: 6,
          color: "{color.neutral-subdued}",
        },
      },
    },
    sizes: {
      S: {
        fontSize: "{typography.text-xs}",
        // height 24 = spec rowHeight(fontSize 12 + paddingY 6*2). box(height>0) → text
        //   baseline:middle + leading icon y=height/2 (DisclosureHeader parity). 이전 height:0
        //   (inline)은 leading icon 동반 시 baseline drift.
        height: scaled(40),
        paddingX: 8,
        // iconSize = round(fontSize * 1.1) (spec chevronSize 공식).
        iconSize: 13,
        // indentPerLevel 16 = react-aria-starter Tree.css --spacing-4 + drop indicator 16px 정합.
        indentPerLevel: 16,
        borderRadius: TREE_ROW_RADIUS,
      },
      M: {
        // DOM(starter Tree.css)은 size 변형 없는 고정 메트릭: min-height 32(= paddingY 4*2 +
        //   line box 24) + font-size text-base(16) + chevron svg 16. 구 28/text-sm/15 는
        //   spec rowHeight 산술 잔존으로 CSS 실측 대비 -4~-8 drift (2026-07-14 sweep).
        fontSize: "{typography.text-base}",
        height: scaled(40),
        paddingX: 8,
        iconSize: 16,
        indentPerLevel: 16,
        borderRadius: TREE_ROW_RADIUS,
      },
      L: {
        fontSize: "{typography.text-base}",
        height: scaled(40),
        paddingX: 12,
        iconSize: 18,
        indentPerLevel: 16,
        borderRadius: TREE_ROW_RADIUS,
      },
    },
  },
  // ADR-300 — S2 SideNav family (`@react-spectrum/s2` 1.8.1 `SideNav.tsx` · `SideNavPanel.tsx` — breakdown §3).
  //   DOM = RAC `NavigationTree*` · `Link` · `Button`, Canvas = the same node tree. A collapsed panel is S2's
  //   icon rail: its width is `--collapsedWidth` 42 and its rows show their icon only — the panel's
  //   `isCollapsed` reaches its descendants as the `isCollapsed` condition (DOM `[data-side-panel-collapsed]`
  //   ancestor — S2 `SideNav.tsx:642`; Canvas `presence.ts` `catalogSideNavCollapsed`).
  SideNavPanel: {
    partStateStyles: {
      // S2 `treeContent` · `expandButton` · `SideNavHeader`: `display: none` in a collapsed panel.
      "& .react-aria-SideNavItem .react-aria-Text%": {
        display: { isCollapsed: "none" },
      },
      '& .react-aria-SideNavItem .react-aria-Button[slot="chevron"]%': {
        display: { isCollapsed: "none" },
      },
      "& .react-aria-SideNavHeader%": {
        display: { isCollapsed: "none" },
      },
      // S2 `treeCellGrid` `paddingEnd: { default: 4, isCollapsed: 0 }` (the DOM row is the cell — RAC's
      //   gridcell is `display: contents`) · `treeIcon` `marginEnd: { isCollapsed: 0 }`.
      "& .react-aria-SideNavItem%": {
        paddingInlineEnd: { isCollapsed: "0px" },
      },
      "& .react-aria-SideNavItem .react-aria-Icon%": {
        marginInlineEnd: { isCollapsed: "0px" },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: { default: "{color.transparent}" },
          color: { default: "{color.neutral}" },
        },
      },
    },
    sizes: {
      M: {
        height: 0,
        fontSize: "{typography.text-sm}",
        borderRadius: "{radius.none}",
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // S2 `--collapsedWidth` 42 — the DOM binding and the Canvas both read this value
      //   (`catalogSideNavPartLayout`): it beats an authored width as S2's inline style does.
      // (S2 `SideNavPanel.tsx` `--collapsedWidth: 42` — a sizing number, touch × 1.25.)
      stateStyles: { width: { isCollapsed: scaledLengthRef(42) } },
      // S2 `sideNavPanelStyle`: a column — the nav fills it, the collapse button stays below.
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        // S2 `sideNavPanelStyle` `height: 'full'` — the panel fills the box it stands in.
        height: "100%",
        minHeight: "0px",
        overflow: "hidden",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          // S2 `transition: width 200ms` (none with reduced motion) — a DOM interaction.
          "&": { styles: { transition: "width 200ms" } },
        },
        // 2026-11-18 S2 `SideNavPanel`: the nav sits in the panel's content `div` (a column that
        //   grows) and the collapse ActionButton in its footer `div` (`margin: 4` top · bottom ·
        //   start) — the origin's frames hold those boxes, and these reach the nav through them.
        staticSelectors: {
          // S2 panel: the nav grows, its 160 minimum is unset inside a panel (`isInSideNavPanel`).
          ".react-aria-SideNav": {
            "flex-grow": "1",
            "flex-shrink": "1",
            "min-width": "0px",
          },
        },
      },
    },
  },
  SideNav: {
    partStateStyles: {
      // S2 `tree` focus ring (`outlineOffset: -2`).
      "&%": {
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-inset-offset)" },
      },
    },
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        paint: {
          backgroundColor: { default: "{color.transparent}" },
          color: { default: "{color.neutral-subdued}" },
        },
      },
    },
    sizes: {
      // S2 rows `marginTop: space(6)` (the first 0) — the Canvas column gap · the DOM row margin.
      M: { height: 0, borderRadius: "{radius.none}" },
    },
    structure: {
      archetype: "container",
      element: "div",
      // S2 `sideNavWrapper` + `tree`: `minWidth: 160` (unset inside a panel), `overflowY: auto`,
      //   `--indent` 16.
      containerStyles: {
        display: "flex",
        flexDirection: "column",
        // (S2 sizing numbers — `minWidth: 160` · `--indent: 16`; touch × 1.25.)
        minWidth: scaledLengthRef(160),
        minHeight: "0px",
        overflow: "auto",
        gap: "6px",
        "--indent": scaledLengthRef(16),
      },
      composition: {
        delegation: [],
        rootSelectors: {
          // RAC draws every row as a sibling (`role=row`) — the row margins below are the spacing,
          //   so the column gap (the Canvas's nested items) stays off in the DOM.
          "&": { styles: { "user-select": "none", outline: "none", gap: "0" } },
        },
        // S2 `SideNav.module.css` — the rows' · headers' view transitions (user decision 2: the DOM
        //   runs S2's motion; `sideNav.components.tsx` names the transition types and classes).
        externalStyles: [
          {
            selector:
              "::view-transition-group(.side-nav-item), ::view-transition-group(.side-nav-header)",
            styles: {
              "animation-duration": "200ms",
              "animation-timing-function": "cubic-bezier(0.45, 0, 0.4, 1)",
            },
          },
          {
            selector:
              "::view-transition-old(.side-nav-item), ::view-transition-new(.side-nav-item), ::view-transition-old(.side-nav-header), ::view-transition-new(.side-nav-header)",
            styles: { width: "100%", height: "100%" },
          },
          {
            selector:
              ":root:active-view-transition-type(side-panel-expand, side-nav-item-collapse, side-nav-item-expand)::view-transition-old(root)",
            styles: { animation: "none", opacity: "0" },
          },
          {
            selector:
              ":root:active-view-transition-type(side-panel-expand, side-nav-item-collapse, side-nav-item-expand)::view-transition-new(root)",
            styles: { animation: "none", "mix-blend-mode": "normal" },
          },
          {
            // (A header comes back from `display: none` on expand — its fade waits for the rows.)
            selector:
              ":root:active-view-transition-type(side-panel-expand)::view-transition-new(.side-nav-header)",
            styles: {
              "animation-duration": "100ms",
              "animation-delay": "100ms",
            },
          },
        ],
        staticSelectors: {
          // RAC draws every row as a sibling (`role=row`): S2 `marginTop: space(6)`, the first 0.
          ".react-aria-SideNavItem:not(:first-child)": { "margin-top": "6px" },
          // S2 `SideNavSection`: `marginTop: 24` from the second on.
          ".react-aria-SideNavSection:not(:first-child)": {
            "margin-top": "24px",
          },
        },
      },
    },
  },
  SideNavItem: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // S2 `treeCellGrid` color: `neutral-subdued`, the current row (and a closed current ancestor)
        //   `neutral` bold, disabled `gray-400`. The current-route bar (S2 `indicator`): 2 × 18,
        //   `gray-400` hovered, `gray-800` current — `currentIndicator` below.
        paint: {
          backgroundColor: { default: "{color.transparent}" },
          color: {
            default: "{color.neutral-subdued}",
            isCurrent: "{color.neutral}",
            isDisabled: "{color.border-hover}",
          },
        },
      },
    },
    sizes: {
      // S2 `treeRow`: `minHeight: 32` · `borderRadius: sm` · `font: ui`; `--indent` 16 per level.
      M: {
        height: 0,
        minHeight: scaled(32),
        fontSize: "{typography.text-sm}",
        lineHeight: "{typography.text-sm--line-height}",
        borderRadius: "{radius.sm}",
        indentPerLevel: 16,
      },
    },
    // S2 `indicator`: shown hovered (`gray-400`) and current (`gray-800`).
    partStateStyles: {
      "&%::before": {
        display: { isHovered: "block", isCurrent: "block" },
        background: {
          isHovered: "var(--border-hover)",
          isCurrent: "var(--fg)",
        },
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      // S2 `treeCellGrid` bold current row · `treeRowFocusRing` (2, offset −2).
      stateStyles: {
        fontWeight: { isCurrent: "700" },
        outline: {
          isFocusVisible: "var(--focus-ring-width) solid var(--focus-ring)",
        },
        outlineOffset: { isFocusVisible: "var(--focus-ring-inset-offset)" },
        // No press scale — differs from S2 (`SideNav.tsx:365`), user decision 2026-12-10.
      },
      // The item is a column on the Canvas — its row (SideNavItemContent) then its child items (RAC
      //   draws them as the next rows, the Tree's way).
      containerStyles: {
        width: "100%",
        display: "flex",
        flexDirection: "column",
        gap: "6px",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          // S2 `treeRow`: the DOM row is RAC's `role=row` (a flat sibling of every other row).
          "&": {
            styles: {
              position: "relative",
              display: "flex",
              // (RAC's gridcell is `display: contents` — the row is S2's `treeCellGrid` line: 12 + level
              //   indent before, 4 after, items centered.)
              "flex-direction": "row",
              "align-items": "center",
              // (The column gap is the Canvas's item column — the DOM row's parts are S2's grid line.)
              gap: "0",
              "padding-inline-start": `calc(${scaledLengthRef(12)} + (var(--tree-item-level, 1) - 1) * var(--indent))`,
              "padding-inline-end": "4px",
              "min-height": scaledLengthRef(32),
              "box-sizing": "border-box",
              // (Its color · font size are the paint tree's and the size's — a resting color here
              //   came after the tree in the sheet and beat the current row's.)
              outline: "none",
              cursor: "default",
            },
          },
          // S2 `indicator` — the current-route bar: 2 × 18 at `(level − 1) × indent + 4`, centered.
          "&::before": {
            styles: {
              content: '""',
              position: "absolute",
              display: "none",
              width: scaledLengthRef(2),
              height: scaledLengthRef(18),
              top: "50%",
              transform: "translateY(-50%)",
              "inset-inline-start":
                "calc((var(--tree-item-level, 1) - 1) * var(--indent, 16px) + 4px)",
              "border-radius": "var(--radius-full)",
            },
          },
          // The row's nodes (S2 `treeIcon` · `treeContent` · `expandButton`) — RAC's gridcell is
          //   `display: contents`, so they are the row's flex items (the Canvas's SideNavItemContent row).
          // (S2 `treeIcon` `marginEnd: text-to-visual` — the row's `ui` font × 6/14, touch 8/17.)
          "& > [role=gridcell] > .react-aria-Icon": {
            styles: {
              "flex-shrink": "0",
              "margin-inline-end": SIDE_NAV_ICON_GAP,
            },
          },
          // (Its label takes the row's type and color — S2 `treeCellGrid` · `font: ui`; the Text sheet's
          //   own color · size would win over the inheritance.)
          "& .react-aria-Text": {
            styles: {
              color: "inherit",
              "font-size": "inherit",
              "font-weight": "inherit",
              "line-height": "inherit",
            },
          },
          "& > [role=gridcell] > .react-aria-SideNavItemLink": {
            styles: { "flex-grow": "1", "min-width": "0px" },
          },
          "& > [role=gridcell] > .react-aria-Text": {
            styles: { "flex-grow": "1", "min-width": "0px" },
          },
          // S2 `expandButton`: 32 × 32, no button paint (the Tree chevron's `all: unset`), the glyph in
          //   the row's color; hidden on an item without child items (its box stays — S2
          //   `visibility: hidden`), turned 90° on an expanded item.
          '& > [role=gridcell] > .react-aria-Button[slot="chevron"]': {
            styles: {
              all: "unset",
              display: "flex",
              "align-items": "center",
              "justify-content": "center",
              width: scaledLengthRef(32),
              height: scaledLengthRef(32),
              "flex-shrink": "0",
              color: "inherit",
              cursor: "default",
            },
          },
          '&:not([data-has-child-items]) > [role=gridcell] > .react-aria-Button[slot="chevron"]':
            { styles: { visibility: "hidden" } },
          '&[data-expanded] > [role=gridcell] > .react-aria-Button[slot="chevron"] .react-aria-Icon':
            { styles: { transform: "rotate(90deg)" } },
        },
      },
    },
  },
  SideNavItemContent: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: { M: { height: 0 } },
    structure: {
      archetype: "container",
      element: "div",
      skipCSSGeneration: true,
      // The Canvas row (the DOM's gridcell — `SideNavItem` rule): S2 `treeCellGrid` as a flex line —
      //   `paddingStart` 12 + level indent, `paddingEnd` 4 — collapsed, the SideNavPanel rule's 0
      //   (`catalogSideNavPartLayout` reads both).
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        // (S2 `treeRow` `minHeight: 32` · `treeCellGrid` first column 12 — sizing numbers, touch × 1.25;
        //   `paddingEnd: 4` is S2 spacing.)
        minHeight: scaledLengthRef(32),
        paddingLeft: scaledLengthRef(12),
        paddingRight: "4px",
      },
      // (Its DOM is RAC's gridcell — the row's nodes are placed by the `SideNavItem` rule.)
      composition: { delegation: [] },
    },
  },
  SideNavItemLink: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: { M: { height: 0 } },
    structure: {
      archetype: "container",
      element: "a",
      stateStyles: { cursor: { isDisabled: "default" } },
      // S2 `treeRowLink`: `icon content badge` in a row, `textDecoration: none`, `color: inherit`.
      containerStyles: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        minWidth: "0px",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          "&": {
            styles: {
              "text-decoration": "none",
              color: "inherit",
              outline: "none",
              cursor: "pointer",
            },
          },
        },
        staticSelectors: {
          "> .react-aria-Icon": {
            "flex-shrink": "0",
            "margin-inline-end": SIDE_NAV_ICON_GAP,
          },
          "> .react-aria-Text": { "flex-grow": "1", "min-width": "0px" },
        },
      },
    },
  },
  SideNavSection: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: { default: { paint: {} } },
    sizes: { M: { height: 0 } },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: { display: "flex", flexDirection: "column", gap: "6px" },
      composition: {
        delegation: [],
        // RAC's rowgroup holds the header and the rows as siblings — the rows' margins (the SideNav
        //   rule) are the DOM spacing, the column gap the Canvas's.
        rootSelectors: { "&": { styles: { gap: "0" } } },
      },
    },
  },
  SideNavHeader: {
    defaultVariant: "default",
    defaultSize: "M",
    variants: {
      default: {
        // S2 `SideNavHeader`: `gray-600` (our `neutral-subdued`).
        paint: { color: { default: "{color.neutral-subdued}" } },
      },
    },
    sizes: {
      // S2: `font: ui-sm` · `fontWeight: medium` · `height: 16` · `marginBottom: 8` (the first row's
      //   own 6 follows — S2 rows `marginTop: space(6)` but the first child; the header is first).
      M: {
        height: scaled(16),
        fontSize: "{typography.text-xs}",
        lineHeight: "{typography.text-xs--line-height}",
        fontWeight: 500,
      },
    },
    structure: {
      archetype: "container",
      element: "div",
      containerStyles: {
        display: "flex",
        alignItems: "center",
        // S2 `SideNav.tsx:648` `paddingStart: 'edge-to-text'` = its height 16 × 3/8 (사용자 결정 2026-12-05
        //   「작은 차이 전부 S2」, 종전 12 — the rows' 12 is S2 `treeCellGrid`'s first column, not the header's).
        //   Its height is an S2 sizing number, so the ratio is too — touch × 1.25.
        paddingLeft: scaledLengthRef(6),
        marginBottom: "8px",
      },
      composition: {
        delegation: [],
        rootSelectors: {
          "&": { styles: { position: "relative" } },
          // (Its text is its Text child — S2's header type and color.)
          "& .react-aria-Text": {
            styles: {
              color: "inherit",
              "font-size": "inherit",
              "font-weight": "inherit",
              "line-height": "inherit",
            },
          },
        },
      },
    },
  },
};

// ADR-326 §4.6: a Cascader's item — its row is S2's menu item: the MenuItem rule itself (height · edge
//   · font · corners · hover · focus · selected · disabled), one object for both. The Canvas draws it
//   from Phase 4.
//   사용자 결정 2026-11-29 — plus the reference's branch count: a `Text[slot="count"]` part in the
//   keyboard shortcut's place (S2 `menuitem` area `keyboard` — column 4, 8 after the label).
COMPONENT_RULES_TABLE.CascaderItem = (() => {
  const menuItem = COMPONENT_RULES_TABLE.MenuItem!;
  const composition = menuItem.structure!.composition!;
  return {
    ...menuItem,
    structure: {
      ...menuItem.structure!,
      composition: {
        ...composition,
        staticSelectors: {
          ...(composition.staticSelectors as Record<string, object>),
          '.react-aria-Text[slot="count"]': {
            "grid-column": "4",
            "grid-row": "1",
            "margin-left": "var(--spacing-sm)",
          },
        },
      },
    },
  } as ComponentRule;
})();

// S2 LabeledValue uses field() grid and field label typography.
COMPONENT_RULES_TABLE.LabeledValue = {
  ...COMPONENT_RULES_TABLE.TextField,
  sizes: Object.fromEntries(
    Object.entries(COMPONENT_RULES_TABLE.TextField.sizes)
      .filter(([size]) => size !== "XS")
      .map(([size, values]) => [
        size,
        {
          fontSize: values.fontSize,
          lineHeight: COMPONENT_RULES_TABLE.Label.sizes[size].lineHeight,
          gap: 0,
          height: 0,
        },
      ]),
  ),
  structure: {
    archetype: "container",
    element: "div",
    containerStyles: {
      display: "grid",
      gridTemplateColumns: "minmax(0, 1fr)",
      alignItems: "baseline",
      height: "fit-content",
    },
    composition: {
      delegation: [],
      rootSelectors: {
        "& > .react-aria-Text": {
          styles: { "font-size": "inherit", "line-height": "inherit" },
        },
      },
      // S2 `fieldInput()` (`style-utils.ts`): the value's default width — size containment with an
      //   intrinsic width of `--defaultWidth` (S 192 · M 208 · L 224 · XL 240 — S2 `type: 'width'`, sizing
      //   numbers: touch × 1.25). Compiled into the
      //   value Text's part rule too, so the Canvas and the generated sheet read this one block.
      //   **Why (2026-11-27)**: the part rule alone carried it — the Canvas drew 208 and the DOM the
      //   value's text width (G3 palette LabeledValue@S · M · L · XL).
      sizeSelectors: Object.fromEntries(
        Object.entries({ S: 192, M: 208, L: 224, XL: 240 }).map(
          ([size, width]) => [
            size,
            {
              '> .react-aria-Text[slot="value"]': {
                contain: "inline-size",
                // (A sizing number — touch × 1.25.)
                "contain-intrinsic-width": scaledLengthRef(width),
              },
            },
          ],
        ),
      ),
      containerVariants: {
        "label-position": {
          side: {
            styles: {
              "grid-template-columns": "auto minmax(0, 1fr)",
              "column-gap": "var(--spacing-md)",
            },
          },
          top: { styles: { "grid-template-columns": "minmax(0, 1fr)" } },
        },
      },
    },
  },
};

// LinkButton uses the same editable Button visual contract, rendered as a RAC Link.
// Preserve every shared Button selector when resetting the native anchor decoration.
const buttonStructure = COMPONENT_RULES_TABLE.Button.structure!;
const linkButtonSelectors = buttonStructure.composition?.rootSelectors;
const sharedButtonSelectors =
  linkButtonSelectors && typeof linkButtonSelectors === "object"
    ? Object.fromEntries(Object.entries(linkButtonSelectors))
    : {};
const sharedButtonRoot = sharedButtonSelectors["&"];
const sharedButtonRootBlock =
  sharedButtonRoot && typeof sharedButtonRoot === "object"
    ? Object.fromEntries(Object.entries(sharedButtonRoot))
    : {};
const sharedButtonRootStyles = sharedButtonRootBlock.styles;
const sharedButtonStyleBlock =
  sharedButtonRootStyles && typeof sharedButtonRootStyles === "object"
    ? Object.fromEntries(Object.entries(sharedButtonRootStyles))
    : {};
// (The Button's own border style and pressed shadow were its manual sheet's, which
//  never named a LinkButton: the anchor keeps its look as it was.)
const { borderStyle: _buttonBorderStyle, ...linkButtonStateStyles } =
  buttonStructure.stateStyles!;
const { isPressed: _buttonPressed, ...linkButtonBoxShadow } =
  linkButtonStateStyles.boxShadow as Record<string, unknown>;
COMPONENT_RULES_TABLE.LinkButton = {
  ...COMPONENT_RULES_TABLE.Button,
  structure: {
    ...COMPONENT_RULES_TABLE.Button.structure!,
    element: "a",
    stateStyles: { ...linkButtonStateStyles, boxShadow: linkButtonBoxShadow },
    composition: {
      ...COMPONENT_RULES_TABLE.Button.structure?.composition,
      rootSelectors: {
        ...sharedButtonSelectors,
        "&": {
          ...sharedButtonRootBlock,
          styles: { ...sharedButtonStyleBlock, "text-decoration": "none" },
        },
      },
    },
  },
};

// S2 RangeSlider shares all Slider visual axes; only its two-thumb state differs.
COMPONENT_RULES_TABLE.RangeSlider = { ...COMPONENT_RULES_TABLE.Slider };
COMPONENT_RULES_TABLE.SegmentedControl = {
  defaultSize: "M",
  defaultVariant: "default",
  containerStyles: SEGMENTED_GROUP_CONTAINER,
  variants: {
    default: {
      paint: { backgroundColor: { default: "{color.neutral-surface}" } },
    },
  },
  sizes: {
    M: {
      borderRadius: "{radius.md}",
      fontSize: "{typography.text-sm}",
      lineHeight: "{typography.text-sm--line-height}",
      gap: 4,
    },
  },
  structure: {
    archetype: "container",
    element: "div",
    containerStyles: SEGMENTED_GROUP_CONTAINER,
    composition: {
      rootPaint: "variant",
      delegation: [],
      rootSelectors: {
        "&[data-justified] > .react-aria-SegmentedControlItem": {
          styles: { "flex-grow": 1, "flex-basis": 0 },
        },
      },
      containerVariants: {
        orientation: {
          horizontal: { styles: { "flex-direction": "row" } },
          vertical: { styles: { "flex-direction": "column" } },
        },
      },
    },
  },
};
COMPONENT_RULES_TABLE.SegmentedControlItem = {
  originSpacing: {
    "component-segmentedcontrolitem__content": {
      gap: 6,
    },
  },
  defaultSize: "M",
  defaultVariant: "default",
  localeTypography: COMPONENT_RULES_TABLE.Label.localeTypography,
  containerStyles: SEGMENTED_ITEM_CONTAINER,
  partStateStyles: {
    "&% .react-aria-SelectionIndicator": {
      "border-color": SEGMENTED_INDICATOR_BORDER,
    },
  },
  variants: {
    default: {
      paint: {
        backgroundColor: { default: "{color.transparent}" },
        color: {
          default: "{color.neutral-subdued}",
          isSelected: "{color.neutral-content}",
          isDisabled: "{color.disabled-content}",
        },
      },
    },
  },
  sizes: {
    M: {
      ...COMPONENT_RULES_TABLE.ActionButton.sizes.M,
      minHeight: undefined,
      height: scaled(32),
      minWidth: "{size.height.M}",
      paddingX: scaled((32 * 3) / 8),
      paddingY: 0,
      fontWeight: 400,
      borderWidth: 0,
    },
  },
  structure: {
    archetype: "button",
    element: "button",
    containerStyles: SEGMENTED_ITEM_CONTAINER,
    stateStyles: {
      ...ACTION_FOCUS_RING_STATE,
      outline: { default: "none", ...ACTION_FOCUS_RING_STATE.outline },
    },
    composition: {
      delegation: [],
      staticSelectors: {
        ".react-aria-Text": {
          "min-width": "0px",
          "white-space": "nowrap",
          "text-overflow": "ellipsis",
          overflow: "hidden",
        },
      },
      rootSelectors: {
        "&": { styles: { "z-index": "1" } },
        "&[data-selected]": { styles: { "z-index": "0" } },
        "& > div:not(.react-aria-SelectionIndicator)": {
          styles: {
            "will-change": CATALOG_PRESS_WILL_CHANGE,
            transition: CATALOG_PRESS_TRANSITION,
          },
          reducedMotion: { transition: "none" },
        },
        "&[data-pressed] > div:not(.react-aria-SelectionIndicator)": {
          styles: { transform: catalogPressTransform() },
        },
        "& .react-aria-Text": {
          styles: {
            position: "relative",
            "z-index": 1,
            "font-size": "inherit",
            "font-weight": "inherit",
            "line-height": "inherit",
            color: "inherit",
          },
        },
        "& .react-aria-SelectionIndicator": {
          styles: {
            ...SEGMENTED_INDICATOR_MOTION,
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            background: "var(--bg)",
            // S2 `borderWidth: 2` — the theme's thick width (`SEGMENTED_INDICATOR_VISUAL.borderWidth`).
            "border-width": "var(--border-width-thick)",
            "border-style": "solid",
            // S2 `borderRadius: 'lg'` — `SEGMENTED_INDICATOR_VISUAL.radius` (the Canvas part).
            "border-radius": "var(--radius-lg)",
          },
          reducedMotion: { transition: "none" },
        },
      },
    },
  },
};

// ADR-295 Phase 3c-3: the size blocks' relative forms (`ofHeight` · `em`) → numbers in the installed maps.
defineRuleLengthForms(COMPONENT_RULES_TABLE, (ref) => resolveToken(ref));
// ADR-348 — the copies of a value another value already says (toggle part paint · button border · field button
//   corner · centring padding): built here from their sources, not written in the rules above.
deriveTableCopies(COMPONENT_RULES_TABLE);
