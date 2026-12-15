/**
 * ADR-343 Decision 8 (breakdown §3.2) — a value read against its limits: the grade, what is left,
 * and how much is used. One function: a `limitPart` field's cells and a Meter's colour read the
 * same answer. Pure — the caller reads the cells (own fields · one reference step) and passes them.
 *
 * Order of the answer (§3.2):
 *  1. a value that is empty, or a ceiling that is empty (a row not measured · a part with no limit),
 *     gives nothing — the element keeps its own defaults. An empty floor is 0, an empty step is no step.
 *     A value present with a path limit whose target row is gone is 「unknown」, as below.
 *  2. a present cell that is not a number, or a ceiling not above the floor, gives the grade
 *     `unknown` and no remaining · ratio (never 0/0 or NaN) — the reason is `unreadable`.
 *  3. the table: `up` (accumulating) — over at the ceiling, action · warn at their steps, remaining =
 *     ceiling − value, ratio = (value − floor) / (ceiling − floor); `down` (what is left) — mirrored.
 */
import type {
  CatalogLimitLevel,
  CatalogLimitPart,
  FieldOption,
} from "../catalog/document/types";

/** A limit cell the caller could not read because the row it is read from is not there. */
export const LIMIT_TARGET_GONE: unique symbol = Symbol("limit-target-gone");
/**
 * ADR-343 Decision 8 — a limit cell read through a reference whose target has not come yet (loading):
 * not an absent step. A grade that needs it waits (empty) — it is never read as 「normal」.
 */
export const LIMIT_TARGET_PENDING: unique symbol = Symbol(
  "limit-target-pending",
);
/**
 * ADR-347 Decision 2 — a limit cell read through a reference whose value more than one target row
 * holds: no row is the limit's (not the first of them). The grade is 「unknown」, as a gone row's.
 */
export const LIMIT_TARGET_AMBIGUOUS: unique symbol = Symbol(
  "limit-target-ambiguous",
);
export type LimitCell =
  | unknown
  | typeof LIMIT_TARGET_GONE
  | typeof LIMIT_TARGET_PENDING
  | typeof LIMIT_TARGET_AMBIGUOUS;

export interface LimitReading {
  readonly value: unknown;
  readonly max: LimitCell;
  readonly min?: LimitCell;
  readonly warn?: LimitCell;
  readonly action?: LimitCell;
  /**
   * ADR-347 Decision 6 — the value's unit and a compared step's when they are not one (an empty unit
   * on either side counts as not one): the grade is 「unknown」. Absent = one unit, or no declared unit
   * on a side (사용자 결정 4).
   */
  readonly unitMismatch?: readonly [string, string];
}
export interface LimitShape {
  readonly direction?: "up" | "down";
  readonly warnAs?: "value" | "percent";
  readonly actionAs?: "value" | "percent";
}
export interface LimitOutcome {
  /** `null` = nothing to say (not measured · no limit). */
  readonly level: CatalogLimitLevel | null;
  readonly remaining: number | null;
  readonly ratio: number | null;
  /**
   * Why remaining · ratio are empty while the grade is `unknown`: a cell not readable as a number ·
   * a target row gone (`unreadable`), a reference key more than one target row holds (`ambiguous` —
   * ADR-347).
   */
  readonly reason?: "unreadable" | "ambiguous" | "unit";
  /** `unit` — the value's unit, then the step's (`["kg", "L"]` — 「단위가 다름: kg · L」). */
  readonly units?: readonly [string, string];
}

const NOTHING: LimitOutcome = { level: null, remaining: null, ratio: null };
const UNREADABLE: LimitOutcome = {
  level: "unknown",
  remaining: null,
  ratio: null,
  reason: "unreadable",
};

const AMBIGUOUS: LimitOutcome = {
  level: "unknown",
  remaining: null,
  ratio: null,
  reason: "ambiguous",
};

const isBlank = (cell: unknown) =>
  cell === undefined || cell === null || cell === "";
/** A number cell: a finite number or a numeric text; `undefined` = present but not a number. */
function numberOf(cell: unknown): number | undefined {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : undefined;
  if (typeof cell === "string" && cell.trim() !== "") {
    const number = Number(cell);
    return Number.isFinite(number) ? number : undefined;
  }
  return undefined;
}

export function limitOutcome(
  reading: LimitReading,
  shape: LimitShape = {},
): LimitOutcome {
  const { value, max, min, warn, action } = reading;
  if (isBlank(value)) return NOTHING;
  // (ADR-347 — a step whose reference key more than one row holds: no row is the limit's.)
  if ([max, min, warn, action].includes(LIMIT_TARGET_AMBIGUOUS))
    return AMBIGUOUS;
  // (A ceiling cell that is empty: the part has no limit — nothing; its row gone: unreadable.)
  if (max === LIMIT_TARGET_GONE) return UNREADABLE;
  if (isBlank(max)) return NOTHING;
  const cells = [min, warn, action];
  if (cells.includes(LIMIT_TARGET_GONE)) return UNREADABLE;
  // (ADR-347 Decision 6 — a value and a step in two units are never compared: no conversion.)
  if (reading.unitMismatch)
    return {
      level: "unknown",
      remaining: null,
      ratio: null,
      reason: "unit",
      units: reading.unitMismatch,
    };
  // (A ceiling · a floor not here yet: nothing can be worked out — as a target not loaded always was.)
  if (max === LIMIT_TARGET_PENDING || min === LIMIT_TARGET_PENDING)
    return NOTHING;
  const warnPending = warn === LIMIT_TARGET_PENDING;
  const actionPending = action === LIMIT_TARGET_PENDING;
  const v = numberOf(value);
  const top = numberOf(max);
  const floor = isBlank(min) ? 0 : numberOf(min);
  const warnAt = isBlank(warn) || warnPending ? null : numberOf(warn);
  const actionAt = isBlank(action) || actionPending ? null : numberOf(action);
  if (
    v === undefined ||
    top === undefined ||
    floor === undefined ||
    warnAt === undefined ||
    actionAt === undefined ||
    top <= floor
  )
    return UNREADABLE;
  const span = top - floor;
  const down = shape.direction === "down";
  const threshold = (at: number, as: LimitShape["warnAs"]) =>
    as === "percent"
      ? down
        ? top - (at / 100) * span
        : floor + (at / 100) * span
      : at;
  const warnLine = warnAt === null ? null : threshold(warnAt, shape.warnAs);
  const actionLine =
    actionAt === null ? null : threshold(actionAt, shape.actionAs);
  const reached = (line: number) => (down ? v <= line : v >= line);
  const level: CatalogLimitLevel = reached(down ? floor : top)
    ? "over"
    : actionLine !== null && reached(actionLine)
      ? "action"
      : warnLine !== null && reached(warnLine)
        ? "warn"
        : "normal";
  // (A step not here yet: the grade stands only when it does not depend on it — over, or past an
  //  action step that was read. Remaining · ratio do not read the steps.)
  const settled =
    level === "over" || level === "action" || (!warnPending && !actionPending);
  return {
    level: settled ? level : null,
    remaining: down ? v - floor : top - v,
    ratio: down ? (top - v) / span : (v - floor) / span,
  };
}

/** One part of an outcome as a cell: the grade's value · a number · empty (`null`). */
export function limitPartOf(
  outcome: LimitOutcome,
  part: CatalogLimitPart,
): string | number | null {
  return part === "level"
    ? outcome.level
    : part === "remaining"
      ? outcome.remaining
      : outcome.ratio;
}

/** The empty-cell reasons a panel names (the cell of a part is empty for one of them). */
export const LIMIT_UNREADABLE_TEXT = "한계 값 확인 불가";

/**
 * The five choices of a `level` field in ADR-341's choice shape — the order is the urgency (the last
 * is the most urgent, so a parent's max is the worst), the tones S2 Badge · StatusLight take.
 * `labels` = the author's language's names (the panel's i18n); a missing one is the value.
 */
export function limitLevelOptions(
  labels: Partial<Record<CatalogLimitLevel, string>> = {},
): FieldOption[] {
  const row = (
    value: CatalogLimitLevel,
    tone: NonNullable<FieldOption["tone"]>,
  ): FieldOption => ({
    value,
    ...(labels[value] ? { label: labels[value] } : {}),
    tone,
  });
  return [
    row("normal", "positive"),
    row("warn", "notice"),
    row("action", "negative"),
    row("unknown", "notice"),
    row("over", "negative"),
  ];
}
