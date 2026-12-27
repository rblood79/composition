import {
  catalogAvatarSizeFits,
  catalogAvatarGroupSizeFits,
} from "./avatarSizeValue";
import {
  catalogLabeledValueFits,
  catalogLabeledFormatFits,
} from "./labeledValue";
import { catalogSelectionCountFits } from "./selectionCountValue";
import {
  catalogSelectionKeysFits,
  catalogSelectionValueFits,
} from "./selectionKeysValue";
import { catalogAutoFocusFits } from "./autoFocusValue";
import {
  catalogCalendarValueFits,
  catalogDateRangeFits,
} from "./dateRangeValue";
import { isRichText } from "./textRuns";
import { isRacColorString } from "./colorValue";
import { catalogNumberFormatFits } from "./numberFormatValue";
import { catalogNumberRangeFits } from "./numberRangeValue";
import { catalogValidationRulesFit } from "./validationRules";
import { catalogUnavailableDatesFit } from "./unavailableDates";
import { catalogFilterPresetsFit, catalogFilterQueryFits } from "./filterQuery";
import { catalogChartLayersFit } from "./chartLayersValue";
import { catalogChartTooltipFieldsFit } from "./chartTooltipFieldsValue";
import type { CalendarDuration, PropVar, PropWhen, ValueType } from "./types";

/**
 * A scalar value against its declared value type. `slot` (ADR-256 Decision 4) holds a slot name or
 * `false` (the explicit detach) — a condition, a part rule or a template value keyed on a slot name
 * (`[slot="description"]`) matches it like a string.
 */
export function scalarFitsType(
  value: unknown,
  type: ValueType | string | undefined,
): boolean {
  if (type === "avatarSize") return catalogAvatarSizeFits(value);
  if (type === "avatarGroupSize") return catalogAvatarGroupSizeFits(value);
  if (type === "selectionCount") return catalogSelectionCountFits(value);
  if (type === "selectionKeys") return catalogSelectionKeysFits(value);
  if (type === "selectionValue") return catalogSelectionValueFits(value);
  if (type === "dateRange") return false;
  if (type === "calendarValue") return typeof value === "string";
  if (type === "autoFocus") return catalogAutoFocusFits(value);
  if (type === "labeledValue") return catalogLabeledValueFits(value);
  if (type === "labeledFormat") return catalogLabeledFormatFits(value);
  if (type === "slot") return typeof value === "string" || value === false;
  if (
    type === "numberRange" ||
    type === "validationRules" ||
    type === "unavailableDates" ||
    type === "filterQuery" ||
    type === "filterPresets" ||
    type === "chartLayers" ||
    type === "chartTooltipFields"
  )
    return false;
  if (type === "columnSize") return catalogColumnSizeFits(value, false);
  if (type === "columnStaticSize") return catalogColumnSizeFits(value, true);
  if (type === "calendarDuration" || type === "numberFormat") return false;
  if (type === "racColor") return isRacColorString(value);
  return type !== undefined && typeof value === type;
}

/** ADR-352 Phase 4 — a stored project file's reference; an address, a path or a data URL is not one. */
export const catalogAssetRefFits = (value: unknown): value is string =>
  typeof value === "string" && /^asset:sha256-[0-9a-f]{64}$/.test(value);

/**
 * A prop value against its declared value type — one rule for the document validator (`graph.ts`),
 * the library (`library.ts`) and rule defaults: a typed duration only where `calendarDuration` is
 * accepted (never a token), a string list, a list of flat item records, a token reference (its
 * token type is checked separately) or a scalar of that type.
 */
export function catalogPropValueFits(value: unknown, type: string): boolean {
  // (ADR-284 Phase 6 — a variable's value fits any prop: it is read when the record resolves.)
  // (ADR-352 Phase 4 — not a stored file's: its bytes are kept by the reference the document holds.)
  if (type === "assetRef") return catalogAssetRefFits(value);
  if (isPropVar(value)) return true;
  if (type === "labeledValue") return catalogLabeledValueFits(value);
  if (type === "labeledFormat") return catalogLabeledFormatFits(value);
  // (ADR-299 — range-formatted text is a string prop's value; where it may stand is the graph's.)
  if (isRichText(value)) return type === "string";
  if (type === "calendarDuration") return catalogCalendarDurationFits(value);
  if (type === "numberFormat") return catalogNumberFormatFits(value);
  if (type === "numberRange") return catalogNumberRangeFits(value);
  if (type === "validationRules") return catalogValidationRulesFit(value);
  if (type === "unavailableDates") return catalogUnavailableDatesFit(value);
  if (type === "filterQuery") return catalogFilterQueryFits(value);
  if (type === "filterPresets") return catalogFilterPresetsFit(value);
  if (type === "chartLayers") return catalogChartLayersFit(value);
  if (type === "chartTooltipFields") return catalogChartTooltipFieldsFit(value);
  if (type === "selectionKeys") return catalogSelectionKeysFits(value);
  if (type === "selectionValue") return catalogSelectionValueFits(value);
  if (type === "dateRange") return catalogDateRangeFits(value);
  if (type === "calendarValue") return catalogCalendarValueFits(value);
  if (type === "autoFocus") return catalogAutoFocusFits(value);
  if (type === "slot") return scalarFitsType(value, type);
  if (type === "string[]")
    return (
      Array.isArray(value) && value.every((item) => typeof item === "string")
    );
  if (type === "items")
    return (
      Array.isArray(value) &&
      value.every(
        (item) => !!item && typeof item === "object" && !Array.isArray(item),
      )
    );
  if (Array.isArray(value)) return false;
  // (ADR-284 Phase 6 — a value condition is a boolean.)
  if (value && typeof value === "object")
    return (
      "tokenId" in value ||
      (isPropWhen(value) && type === "boolean") ||
      isPropVar(value)
    );
  return scalarFitsType(value, type);
}

/** ADR-256 Phase 9 — the units of a Calendar's authored `visibleDuration`. */
export const CALENDAR_DURATION_UNITS = ["days", "weeks", "months"] as const;

/**
 * ADR-256 Phase 9 — a Calendar · RangeCalendar `visibleDuration` as stored: exactly one of
 * `days` · `weeks` · `months` with a safe whole count ≥ 1 (RAC `DateDuration`'s other keys are not
 * authored). Anything else — empty, two units, extra keys, an array, a numeric string, 0, a
 * fraction — does not fit.
 */
export function catalogCalendarDurationFits(
  value: unknown,
): value is CalendarDuration {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  if (Object.getPrototypeOf(value) !== Object.prototype) return false;
  const keys = Object.keys(value);
  if (keys.length !== 1) return false;
  const [unit] = keys;
  if (!(CALENDAR_DURATION_UNITS as readonly string[]).includes(unit))
    return false;
  const count = (value as Record<string, unknown>)[unit];
  return typeof count === "number" && Number.isSafeInteger(count) && count >= 1;
}

const COLUMN_FR = /^([1-9]\d*)fr$/;
const COLUMN_PERCENT = /^(\d+)%$/;

/**
 * ADR-257 — S2 1.8.0 `ColumnSize` (`staticOnly` = `ColumnStaticSize`) as stored: a finite px
 * number ≥ 0, `"Nfr"` (whole N ≥ 1), `"N%"` (whole N). S2's type also admits a numeric string
 * (`${number}`), but RAC's `parseStaticWidth` throws on one — the document keeps numbers only
 * (a composition restriction of the notation, not the meaning).
 */
export function catalogColumnSizeFits(
  value: unknown,
  staticOnly: boolean,
): boolean {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0;
  if (typeof value !== "string") return false;
  return COLUMN_PERCENT.test(value) || (!staticOnly && COLUMN_FR.test(value));
}

/** ADR-284 Phase 6 — a prop's value condition (`{ kind: "when", … }`). */
export function isPropWhen(value: unknown): value is PropWhen {
  return (
    !!value &&
    typeof value === "object" &&
    (value as { kind?: unknown }).kind === "when"
  );
}

/** ADR-284 Phase 6 — a prop that is a variable's value (`{ kind: "var", ref: "!var.<id>" }`). */
export function isPropVar(value: unknown): value is PropVar {
  return (
    !!value &&
    typeof value === "object" &&
    (value as { kind?: unknown }).kind === "var"
  );
}
