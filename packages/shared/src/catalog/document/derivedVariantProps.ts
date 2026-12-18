import { catalogNotificationBadgeDigits } from "@composition/rendering";

/**
 * A `fieldButton` kind for S2's `inputButton` square — the NumberField steppers · ComboBox ·
 * DatePicker · DateRangePicker · TextField password button · the FieldButton origin's sample.
 * The producer (`presence.ts` `catalogFieldButtonSize`) encodes it here and the Button rule's
 * `field-button` blocks are keyed by the same strings (`componentRulesTable.ts`
 * `FIELD_BUTTON_SM_CORNERS` · `FIELD_BUTTON_CORNER_VARIANTS`). Whether a kind is a square is the
 * block's own data (it sets a width · height) — `libraryVisual.ts` reads it there, not from the name.
 */
export const FIELD_BUTTON_SQUARE_PREFIX = "sm-";
export const catalogFieldButtonSquareKind = (size: string): string =>
  `${FIELD_BUTTON_SQUARE_PREFIX}${size}`;

/**
 * The fields whose own buttons are S2 field buttons, not S2 `Button`s (2026-10-28): the Picker's
 * trigger, NumberField's steppers, ComboBox's · the date pickers' field button, SearchField's clear
 * button. Here they are instances of the Button origin (ADR-253 — the Button rule owns their shape).
 */
export const FIELD_BUTTON_OWNERS: ReadonlySet<string> = new Set([
  "Select",
  "Cascader",
  "NumberField",
  "ComboBox",
  "SearchField",
  "DatePicker",
  "DateRangePicker",
  // (2026-12-18 — type=password 의 보기 · 숨기기 버튼: DatePicker 의 달력 버튼과 같은 field 버튼.)
  "TextField",
  // (2026-10-30 — 사용자 「pagination 의 button 에 border-radius S:7, M:8, L:9, XL:10」: the page
  //  buttons take the same size corners, not the pill.)
  "Pagination",
]);
/**
 * The fields whose buttons take S2 `controlBorderRadius('sm')` (`NumberField.tsx:95` · `ComboBox.tsx:172` ·
 * `DatePicker.tsx:94` — the range picker's is DatePicker's): their `fieldButton` is `sm-<size>`, the
 * Button rule's smaller corner (사용자 결정 2026-12-05 「작은 차이 전부 S2」 — was the template's
 * authored M corner at every size).
 */
export const FIELD_BUTTON_SM_OWNERS: ReadonlySet<string> = new Set([
  "NumberField",
  "ComboBox",
  "DatePicker",
  "DateRangePicker",
  "TextField",
]);
/** The fields whose button is a circle — S2 `ClearButton.tsx` `borderRadius: 'full'` (`fieldButton` `full-<size>`). */
export const FIELD_BUTTON_FULL_OWNERS: ReadonlySet<string> = new Set([
  "SearchField",
]);
/**
 * The fields whose button is a Picker trigger (S2 `Picker.tsx` `inputButton`): the field's own size
 * corner like any field button, and the field button glyph — `picker-<size>`. A Pagination's page
 * buttons are `<size>` alone (the corner, not the glyph).
 */
export const FIELD_BUTTON_PICKER_OWNERS: ReadonlySet<string> = new Set([
  "Select",
  "Cascader",
]);
/** The FieldButton origin's definition — a field's button (ComboBox · date pickers) and the Library sample. */
export const FIELD_BUTTON_DEFINITION_ID =
  "lib:definition:origin-component-fieldbutton";

/** The kind families of a field button: `<size>` alone is a Pagination's page button. */
export type FieldButtonFamily = "sm" | "picker" | "full";
/** `<family>-<size>` — the key of one Button-rule `field-button` block (`componentRulesTable.ts`). */
export const catalogFieldButtonFamilyKind = (
  family: FieldButtonFamily,
  size: string,
): string => `${family}-${size}`;

/**
 * A Button's derived `fieldButton` — the key of the Button rule's `field-button` blocks (DOM
 * `data-field-button`, Canvas `containerVariants`): `sm-<size>` for the `sm`-corner fields,
 * `picker-<size>` for a Select · Cascader trigger, `full-<size>` for a SearchField's clear button, the
 * Button's own size for a Pagination's. A FieldButton outside a field (its Library sample, a placed
 * one) is S2's field button too — the `sm` kind, not the Button pill. Undefined for any other
 * Button. One function: `presence.ts` (the record's derived prop) and the resolver (a part rule's
 * owner condition) read it.
 */
export function catalogFieldButtonKind(
  ownerType: string | undefined,
  size: string,
  isFieldButtonOrigin: boolean,
): string | undefined {
  // (A parent that is no field leaves the button ownerless — the origin check decides.)
  const field =
    ownerType !== undefined && FIELD_BUTTON_OWNERS.has(ownerType)
      ? ownerType
      : undefined;
  if (field === undefined)
    return isFieldButtonOrigin ? catalogFieldButtonSquareKind(size) : undefined;
  if (FIELD_BUTTON_FULL_OWNERS.has(field))
    return catalogFieldButtonFamilyKind("full", size);
  if (FIELD_BUTTON_PICKER_OWNERS.has(field))
    return catalogFieldButtonFamilyKind("picker", size);
  return FIELD_BUTTON_SM_OWNERS.has(field)
    ? catalogFieldButtonSquareKind(size)
    : size;
}

/**
 * Container variant props no binding accepts (2026-10-28): the resolver derives them from a node's
 * place (`catalogDerivedProps`), so a definition's conditional rule keyed on one turns on through
 * the derived props (`catalogDerivedConditionalVisual` · `catalogDerivedRestVisual`), never an
 * authored value. The definition validator accepts these condition keys without `accepts`.
 *
 * - `fieldButton`: a field's own Button — its size (S2 Button is a pill; a field button keeps its
 *   size's corner — `presence.ts` `catalogFieldButtonSize`).
 * - `pinnedEdge`: a pinned Table column's Column · Cell at the edge of its side — the line between
 *   the pinned columns and the rest (ADR-315 Phase 4).
 */
export const CATALOG_DERIVED_VARIANT_PROPS: ReadonlySet<string> = new Set([
  "fieldButton",
  "isEmpty",
  // (2026-11-14) a notification Badge's digits — `single` · `double` (`catalogNotificationBadgeDigits`).
  "notification",
  // (ADR-315 Phase 4) a pinned Column · Cell at its side's edge — `start` · `end` (`presence.ts`,
  //   from the column projection's `_pinnedEdge`).
  "pinnedEdge",
  // (2026-12-04) a Gantt's list column header (`true` — the column projection's
  //   `catalogGanttListHeader`): its label spans the header and draws its bottom line, the cell
  //   none (사용자 요청).
  "ganttListHeader",
  // (ADR-315 Phase 6) a merged Table's body Row (`cells` — its line is its Cells') and each Cell's
  //   line (`bottom`; none under a merged cell) — `presence.ts`, from the column projection's
  //   `_cellLines` · `_cellLine`.
  "cellLines",
  "mergeLine",
  // (2026-12-05 — a Gantt's 「Grid lines」 without row lines: `_rowLine`.)
  "rowLine",
  // (S2 체크리스트 §9.3) a Row in its Table's footer (the totals row) and its Cells — `true`
  //   (`presence.ts`, `catalogTableFooterPart`): S2 `TableFooter`'s row look.
  "inFooter",
  // (ADR-317 Phase 5) a 「Striped rows」 Table's shaded Row (`true`) and a merged run's Cell whose
  //   stripe is not its row's (`on` · `off`) — `presence.ts` `catalogStripeProps`.
  "striped",
  "cellStripe",
  // (ADR-342 Decision 2) a parent row's Cell showing its branch's aggregate (`true`) — a reference.
  "reference",
  // (S2 체크리스트 §9.3 (6-7)) a quiet Card's CardPreview — the card's corner (`sm` · `md` · `lg` ·
  //   `xl`, its size's radius token): S2 `preview` `borderRadius: {isQuiet: borderRadius}`.
  "cardRadius",
]);

/** 저장하지 않는 RAC 상태를 part rule 조건과 증분 invalidation에서 동일하게 읽는다. */
export function catalogPartConditionProps<
  T extends Readonly<Record<string, unknown>>,
>(
  type: string,
  props: T,
): T & { isEmpty?: boolean; notification?: "single" | "double" } {
  if (type === "SearchField")
    return {
      ...props,
      isEmpty: String(props.value ?? props.defaultValue ?? "") === "",
    };
  // (2026-11-14) S2 NotificationBadge: one digit a square, more a pill — the DOM's
  //   `data-notification` (`Badge.tsx`), the same function.
  if (type === "Badge") {
    const notification = catalogNotificationBadgeDigits(props.value);
    return notification ? { ...props, notification } : props;
  }
  return props;
}
