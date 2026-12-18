import { catalogNotificationBadgeDigits } from "@composition/rendering";

/**
 * A `fieldButton` kind for S2's `inputButton` square — the NumberField steppers · ComboBox ·
 * DatePicker · DateRangePicker · TextField password button · the FieldButton origin's sample.
 * The producer (`presence.ts` `catalogFieldButtonSize`) encodes it, the readers (`libraryVisual.ts`
 * `catalogTakesDerivedVariant` — the box the engine lays out) decode it here: one definition. The
 * Button rule's `field-button` blocks are keyed by the same strings (`componentRulesTable.ts`
 * `FIELD_BUTTON_SM_CORNERS`).
 */
export const FIELD_BUTTON_SQUARE_PREFIX = "sm-";
export const catalogFieldButtonSquareKind = (size: string): string =>
  `${FIELD_BUTTON_SQUARE_PREFIX}${size}`;
export const catalogFieldButtonIsSquare = (kind: unknown): boolean =>
  typeof kind === "string" && kind.startsWith(FIELD_BUTTON_SQUARE_PREFIX);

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
