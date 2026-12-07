/**
 * ADR-323 Phase 2 · ADR-335 Phase 1 — a Timeline date text: its machine-readable value (the `time`
 * element's `dateTime`) and its words in the site's language. A leaf file (Intl only — no record,
 * no token): the resolver's derived values (`presence.ts`) and the public `TimelineItem`
 * (`components/Timeline.tsx`) read the same functions.
 */
/** An ISO day · day and time (· seconds · fraction · offset) — the one grammar both functions read. */
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

/**
 * A date text's machine-readable value (the `time` element's `dateTime`): an ISO day · day and time
 * (· offset) as written, the space between day and time as `T`; undefined for any other text (the
 * element stays a `span` — a `time` with an invalid value is not one).
 */
export function catalogTimelineDateTime(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().replace(/^(\d{4}-\d{2}-\d{2}) (?=\d)/, "$1T");
  return ISO_DATE_TIME.test(text) ? text : undefined;
}

const dateTextFormats = new Map<string, Intl.DateTimeFormat>();
/**
 * ADR-335 Phase 1 (user answer 7(c) — the completeness table's 「날짜는 ISO 글자 그대로」): a date
 * text's words in the site's language — LabeledValue's date defaults (`dateStyle: "long"`, plus
 * `timeStyle: "short"` with a time). A day · a day and time without an offset read as written (the
 * wall clock — formatted in UTC so no time zone moves the day); one with an offset is that instant
 * in the reader's zone. The value is the `dateTime` (`catalogTimelineDateTime`); both consumers draw
 * the returned text (the date Text's derived `children`).
 */
export function catalogTimelineDateText(
  dateTime: string,
  locale: string | undefined,
): string {
  const [, y, m, d, hh, mm, ss, offset] = ISO_DATE_TIME.exec(dateTime) ?? [];
  if (!y) return dateTime;
  const kind = hh === undefined ? "date" : offset ? "instant" : "wall";
  const key = `${locale ?? ""}\u0000${kind}`;
  let format = dateTextFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      ...(kind === "date" ? {} : { timeStyle: "short" }),
      ...(kind === "instant" ? {} : { timeZone: "UTC" }),
    });
    dateTextFormats.set(key, format);
  }
  const at =
    kind === "instant"
      ? new Date(dateTime)
      : new Date(
          Date.UTC(
            Number(y),
            Number(m) - 1,
            Number(d),
            Number(hh ?? 0),
            Number(mm ?? 0),
            Number(ss ?? 0),
          ),
        );
  // (A day that does not exist — month 13, day 45 — is no date: `Date.UTC` would roll it over.)
  const exists =
    !Number.isNaN(at.getTime()) &&
    (kind === "instant" ||
      (at.getUTCFullYear() === Number(y) &&
        at.getUTCMonth() === Number(m) - 1 &&
        at.getUTCDate() === Number(d)));
  return exists ? format.format(at) : dateTime;
}
