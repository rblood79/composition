/**
 * ADR-336 Phase 3 (F8 · F9) — the schedule header's commands, one shape for both roots: 「Today」,
 * the previous · next period, a unit picked in the header's Select, a day (a rule's 「날짜로 이동」).
 * Each root applies a command to its own state place (HC5 — the Gantt's Table state, the calendar's
 * runtime props; ADR-336 결정 6). And the RAC slot tables the roots give their header parts through
 * their contexts — every slot name present from the first render (RAC throws on a slot its provider
 * lacks), the default slot keeping a slot-less part as it is.
 *
 * Pure — no React, no record (the components read it: `adr335RacAnatomy` allowed imports).
 */
import { DEFAULT_SLOT } from "react-aria-components/slots";

export type ScheduleHeaderCommand =
  | "today"
  | "previous"
  | "next"
  | { readonly unit: string }
  | { readonly date: string };

/** A Gantt header's command: the schedule header's and its zoom buttons. */
export type GanttCommand = ScheduleHeaderCommand | "zoomIn" | "zoomOut";

/** A slot table: the default slot, then each name's values (empty without them). */
export function scheduleSlotTable(
  names: readonly string[],
  values?: Readonly<Record<string, object>>,
): Record<string | typeof DEFAULT_SLOT, object> {
  return Object.fromEntries([
    [DEFAULT_SLOT, {}],
    ...names.map((name) => [name, values?.[name] ?? {}]),
  ]) as Record<string | typeof DEFAULT_SLOT, object>;
}

/** The header Buttons' slot values — 「Today」 · previous · next run the root's command. */
export function scheduleButtonSlots(
  run: (command: ScheduleHeaderCommand) => void,
  extra: Readonly<Partial<Record<"today" | "previous" | "next", object>>> = {},
): Record<"today" | "previous" | "next", object> {
  return {
    today: { onPress: () => run("today"), ...extra.today },
    previous: { onPress: () => run("previous"), ...extra.previous },
    next: { onPress: () => run("next"), ...extra.next },
  };
}

/** The unit Select's slot value — the root's unit and its change as a command. */
export function scheduleUnitSlot(
  run: (command: ScheduleHeaderCommand) => void,
  value?: string,
  extra: object = {},
): object {
  return {
    ...(value === undefined ? {} : { value }),
    onChange: (key: unknown) => {
      if (typeof key === "string") run({ unit: key });
    },
    ...extra,
  };
}
