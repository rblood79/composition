/**
 * ADR-336 Phase 1 — the header both schedule roots (Gantt · EventCalendar) put above their view: one
 * builder for the parts they share and one word table. Each origin gives what differs — its id
 * prefix, the part keys its placed documents already address (HC2 — the ids stay), its unit Select's
 * slot · items, the title's width — and keeps its own controls (Gantt − · + · add task, the
 * calendar's display · 「Resources」 toggles · create).
 *
 * The toolbar's order is one (사용자 결정 3, 2026-12-08): today · the period header (previous ·
 * title · next) · the unit Select · the root's own controls · create.
 */
import type { LibraryTemplateId, LibraryTemplateNode } from "./types";

/** The header's words both roots show (the unit names are the Select's items). */
export const scheduleNavWords = {
  en: {
    today: "Today",
    previousPeriod: "Previous period",
    nextPeriod: "Next period",
    day: "Day",
    days: "Several days",
    week: "Week",
    month: "Month",
    quarter: "Quarter",
    year: "Year",
  },
  ko: {
    today: "오늘",
    previousPeriod: "이전 기간",
    nextPeriod: "다음 기간",
    day: "일",
    days: "여러 날",
    week: "주",
    month: "월",
    quarter: "분기",
    year: "년",
  },
} as const;

type ScheduleNavWord = keyof typeof scheduleNavWords.en;

/** An English text and its Korean (`localizedProps`). */
export type ScheduleWords = readonly [en: string, ko: string];

/** The part keys an origin's header uses — its placed documents address them (HC2). */
export interface ScheduleHeaderKeys {
  readonly today: string;
  readonly periodHeader: string;
  readonly periodMonth: string;
  readonly previous: string;
  readonly title: string;
  readonly next: string;
  readonly unit: string;
  readonly unitButton: string;
  readonly unitValue: string;
  readonly unitChevron: string;
  readonly unitPopover: string;
  readonly unitList: string;
}

export interface ScheduleHeaderSpec {
  /** The template id of a part key (the origin's prefix). */
  readonly id: (key: string) => LibraryTemplateId;
  readonly keys: ScheduleHeaderKeys;
  /** The period title's box — a Gantt holds it at 128, a calendar's range title grows. */
  readonly titleVisual: LibraryTemplateNode["visual"];
  readonly unit: {
    /** The root's RAC slot (Gantt `scale` · EventCalendar `view` — different meanings, ADR-336 결정 10). */
    readonly slot: string;
    /** Its name — the placeholder RAC names the trigger by. */
    readonly placeholder: ScheduleWords;
    /** A start value written in the template (the Gantt's comes from its Table). */
    readonly value?: string;
    readonly items: readonly {
      readonly key: string;
      readonly id: string;
      readonly label: ScheduleWords;
    }[];
  };
}

function part(
  id: LibraryTemplateId,
  definitionId: LibraryTemplateNode["definitionId"],
  props: LibraryTemplateNode["props"],
  children: readonly LibraryTemplateId[] = [],
  localizedProps?: LibraryTemplateNode["localizedProps"],
): LibraryTemplateNode {
  return {
    id,
    definitionId,
    props,
    visual: {},
    children: [...children],
    ...(localizedProps ? { localizedProps } : {}),
  };
}

/** A header ActionButton (S2 `ActionButtonGroup`'s — the root's size reaches it). */
export function scheduleActionButton(
  id: LibraryTemplateId,
  props: LibraryTemplateNode["props"],
  label?: ScheduleWords,
): LibraryTemplateNode {
  return part(
    id,
    "lib:definition:origin-component-actionbutton",
    { ...props, label: label?.[0] ?? "" },
    [],
    label ? { label: { ko: label[1] } } : undefined,
  );
}

const words = (word: ScheduleNavWord): ScheduleWords => [
  scheduleNavWords.en[word],
  scheduleNavWords.ko[word],
];

/**
 * The shared header parts: 「Today」, the period — a Calendar's header as it stands (`CalendarHeader
 * > CalendarMonth > previous + CalendarHeading + next`; the previous · next buttons are S2
 * `CalendarButton`s — quiet icon-only ActionButtons; the heading is the root's `title` slot) — and
 * the unit Select (`Button > SelectValue + chevron` and `Popover > ListBox > ListBoxItem…`).
 */
export function scheduleHeaderParts(
  spec: ScheduleHeaderSpec,
): LibraryTemplateNode[] {
  const { id, keys, unit } = spec;
  return [
    scheduleActionButton(
      id(keys.today),
      { slot: "today", icon: "" },
      words("today"),
    ),
    {
      ...part(id(keys.periodHeader), "lib:definition:type-CalendarHeader", {}, [
        id(keys.periodMonth),
      ]),
      visual: { width: "fit-content" },
      layout: { flexShrink: "0" },
    },
    part(id(keys.periodMonth), "lib:definition:type-CalendarMonth", {}, [
      id(keys.previous),
      id(keys.title),
      id(keys.next),
    ]),
    scheduleActionButton(id(keys.previous), {
      slot: "previous",
      icon: "chevron-left",
      isQuiet: true,
    }),
    {
      ...part(id(keys.title), "lib:definition:type-CalendarHeading", {
        slot: "title",
      }),
      visual: spec.titleVisual,
      layout: { flexShrink: "0" },
    },
    scheduleActionButton(id(keys.next), {
      slot: "next",
      icon: "chevron-right",
      isQuiet: true,
    }),
    // (As wide as the unit's name at the root's size, at least 90 — the toolbar does not move
    //  between the short names at M. Fit content reads the value text's width.)
    {
      ...part(
        id(keys.unit),
        "lib:definition:type-Select",
        {
          slot: unit.slot,
          placeholder: unit.placeholder[0],
          ...(unit.value === undefined ? {} : { value: unit.value }),
        },
        [id(keys.unitButton), id(keys.unitPopover)],
        { placeholder: { ko: unit.placeholder[1] } },
      ),
      visual: { width: "fit-content", minWidth: 90 },
    },
    part(
      id(keys.unitButton),
      "lib:definition:type-Button",
      { variant: "secondary" },
      [id(keys.unitValue), id(keys.unitChevron)],
    ),
    part(id(keys.unitValue), "lib:definition:type-SelectValue", {}),
    part(id(keys.unitChevron), "lib:definition:type-Icon", {
      iconName: "chevron-down",
      size: "XS",
    }),
    part(id(keys.unitPopover), "lib:definition:type-Popover", {}, [
      id(keys.unitList),
    ]),
    part(
      id(keys.unitList),
      "lib:definition:type-ListBox",
      {},
      unit.items.map((item) => id(item.key)),
    ),
    ...unit.items.map((item) =>
      part(
        id(item.key),
        "lib:definition:type-ListBoxItem",
        { id: item.id, children: item.label[0] },
        [],
        { children: { ko: item.label[1] } },
      ),
    ),
  ];
}

/** A unit item from the word table. */
export function scheduleUnitItem(
  key: string,
  id: string,
  word: ScheduleNavWord,
) {
  return { key, id, label: words(word) } as const;
}

/**
 * The header Toolbar's children in the one order (사용자 결정 3): today · period · (a spacer the
 * root lays out with) · unit · the root's own controls · create.
 */
export function scheduleToolbarChildren(
  id: (key: string) => LibraryTemplateId,
  keys: Pick<ScheduleHeaderKeys, "today" | "periodHeader" | "unit">,
  own: readonly string[],
  create: string,
  spacer?: string,
): LibraryTemplateId[] {
  return [
    keys.today,
    keys.periodHeader,
    ...(spacer ? [spacer] : []),
    keys.unit,
    ...own,
    create,
  ].map(id);
}
