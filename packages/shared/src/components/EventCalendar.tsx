/**
 * ADR-335 Phase 2 — EventCalendar · EventCalendarView · EventCalendarEvent as RAC-shaped components
 * (breakdown §3 · §5, ADR-323 the calendar): a public `Props` type each, a `<Name>Context` read with
 * `useContextProps`, the state hook `useEventCalendarState` (the calendar's model — its period,
 * view, days and events: `eventCalendarScene`, the pure model the Canvas's shapes read too), the
 * behavior hook `useEventCalendar` (the header's RAC slots: previous · next · today · create
 * Buttons, the title Heading, the view Select — names in the site's language) and
 * `useEventCalendarEvent` (an event as the calendar reads it), `useRenderProps` for the default
 * class · render props.
 *
 * DOM: the calendar and its view are `div`s; the header's parts are the author's RAC Button ·
 * Heading · Select (the Gantt toolbar's parts — 2026-12-08), filled through their contexts' slots. An event is a data item — the
 * calendar draws it (a month band, a time-grid Button, an agenda row), it draws no element itself.
 * What the days and events look like in a running Preview (the month grid, the time grid and its
 * drag, the agenda, the day list, the editor) is the catalog's lazy chunk
 * (`catalog/runtime/eventCalendar.components.tsx` — ADR-323 HC6) that draws these and gives the
 * calendar its model (`scene`). Without one the calendar reads its own props (no events).
 */
import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { ButtonContext } from "react-aria-components/Button";
import { HeadingContext } from "react-aria-components/Heading";
import { I18nProvider, useLocale } from "react-aria-components/I18nProvider";
import {
  Provider,
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import { SelectContext } from "react-aria-components/Select";
import { ToggleButtonContext } from "react-aria-components/ToggleButton";
import { ToggleButtonGroupContext } from "react-aria-components/ToggleButtonGroup";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import {
  eventCalendarScene,
  eventCalendarSceneStep,
  type EventCalendarScene,
} from "../catalog/runtime/eventCalendarScene";
import { scheduleNavWords } from "../catalog/document/scheduleNav";
import {
  scheduleButtonSlots,
  scheduleSlotTable,
  scheduleUnitSlot,
  type ScheduleHeaderCommand,
} from "../catalog/runtime/scheduleHeaderCommand";
import { useCatalogLocalized } from "../catalog/runtime/localizedStrings";
import {
  CATALOG_EVENT_CALENDAR_PERIODS,
  eventCalendarComposeView,
  eventCalendarViewParts,
  type CatalogEventCalendarViewParts,
} from "../catalog/runtime/eventCalendar";
import {
  dropOwnProps,
  racDomElement,
  type RacDomAttributes,
} from "./racDomElement";

// (ADR-335 Decision 8 — the Code view imports the parts an EventCalendar origin places from this
//  file, S2 `exports/<Component>.ts` style — `codeViewFileExports`: the header's toolbar · buttons ·
//  period heading · view Select, the day list popover and the event editor's modal.)
export { ActionButton } from "./ActionButton";
export { Avatar } from "./Avatar";
export { Badge } from "./Badge";
export { Button } from "./Button";
export { Heading } from "./Content";
export { DialogTrigger } from "./DialogTrigger.components";
export { Description, Text } from "./Field";
export { Icon } from "./Icon";
export { ListBox, ListBoxItem } from "./ListBox";
export { Modal } from "./Modal";
export { Popover } from "./Popover";
export { ToggleButton } from "./ToggleButton";
export { ToggleButtonGroup } from "./ToggleButtonGroup";
export { Toolbar } from "./Toolbar";
export { CalendarHeading } from "react-aria-components/Calendar";
export { Collection } from "react-aria-components/Collection";
export { OverlayArrow } from "react-aria-components/Popover";
export { Select, SelectValue } from "react-aria-components/Select";

/** The header's names (the calendar's own — its Buttons carry an icon, no text). */
const words = {
  en: {
    previous: "Previous month",
    next: "Next month",
    previousPeriod: scheduleNavWords.en.previousPeriod,
    nextPeriod: scheduleNavWords.en.nextPeriod,
    views: "Calendar view",
    display: "Display",
  },
  ko: {
    previous: "이전 달",
    next: "다음 달",
    previousPeriod: scheduleNavWords.ko.previousPeriod,
    nextPeriod: scheduleNavWords.ko.nextPeriod,
    views: "달력 보기",
    display: "표시",
  },
};

// ── EventCalendar ──────────────────────────────────────────────────────

export interface EventCalendarRenderProps {
  /**
   * The view drawn: a period (`month` · `week` · `day` · `days`), its list (`agenda` — a month's,
   * `agenda-<period>`), or a day by resource (`resource`) — `eventCalendarComposeView`.
   */
  view: string;
  /** Its events cannot be created or changed. */
  isReadOnly: boolean;
}

export interface EventCalendarProps
  extends
    RenderProps<EventCalendarRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "role"> {
  /**
   * The calendar's model (`eventCalendarScene` — its period, view, days and events). The catalog
   * gives it; without one the calendar reads its own props below.
   */
  scene?: EventCalendarScene;
  /** The day the calendar opens on (ISO). */
  defaultDate?: string;
  timeZone?: string;
  locale?: string;
  calendarSystem?: string;
  firstDayOfWeek?: string;
  dayStartHour?: number;
  dayEndHour?: number;
  slotDuration?: number;
  snapDuration?: number;
  daysInView?: number;
  showWeekends?: boolean;
  showAgenda?: boolean;
  maxEventLines?: number;
  size?: string;
  /** Events cannot be created or changed: 「Create event」 is disabled. */
  isReadOnly?: boolean;
  /** The reference day changed (previous · next · today) — given, the caller keeps it. */
  onNavigate?: (day: string) => void;
  /** The view Select's key changed. */
  onViewChange?: (view: string) => void;
  /** 「Create event」. */
  onCreate?: () => void;
  /** A failed write · load, said in the alert line. */
  errorMessage?: string;
  ref?: Ref<HTMLDivElement>;
}

export const EventCalendarContext =
  createContext<ContextValue<EventCalendarProps, HTMLDivElement>>(null);

export interface EventCalendarState {
  readonly scene: EventCalendarScene;
  readonly view: string;
  readonly isReadOnly: boolean;
  /** The reference day one period back · on, or today. */
  step(direction: -1 | 0 | 1): string;
  /** Show a day (the calendar's own, when no caller keeps it). */
  navigate(day: string): void;
  /** Show a view (the calendar's own, when no caller keeps it). */
  selectView(view: string): void;
}

/** The calendar's state, for its view and the parts inside it. */
export const EventCalendarStateContext =
  createContext<EventCalendarState | null>(null);

const CALENDAR_PROPS = [
  "defaultDate",
  "timeZone",
  "locale",
  "calendarSystem",
  "firstDayOfWeek",
  "dayStartHour",
  "dayEndHour",
  "slotDuration",
  "snapDuration",
  "daysInView",
  "showWeekends",
  "showAgenda",
  "maxEventLines",
  "size",
] as const;

export function useEventCalendarState(
  props: EventCalendarProps,
): EventCalendarState {
  const { locale } = useLocale();
  const [day, setDay] = useState<string>();
  const [view, setView] = useState<string>();
  const given = props.scene;
  const own = useMemo(() => {
    if (given) return undefined;
    const values: Record<string, unknown> = {};
    for (const name of CALENDAR_PROPS) values[name] = props[name];
    values.locale ||= locale;
    return eventCalendarScene(
      { props: values, rows: [], view: "month", locale },
      day,
      view,
    );
    // (The props a scene reads — listed, so a new render with the same values keeps it.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [given, locale, day, view, ...CALENDAR_PROPS.map((name) => props[name])]);
  const scene = (given ?? own)!;
  const isReadOnly = props.isReadOnly === true;
  const { onNavigate, onViewChange } = props;
  // (One value while what it reads stays — the parts under the state context do not draw again.)
  return useMemo<EventCalendarState>(
    () => ({
      scene,
      view: scene.view,
      isReadOnly,
      step: (direction) => eventCalendarSceneStep(scene, direction),
      navigate: (next) => (onNavigate ?? setDay)(next),
      selectView: (next) => {
        if (!given) setView(next);
        onViewChange?.(next);
      },
    }),
    [scene, given, isReadOnly, onNavigate, onViewChange],
  );
}

/**
 * The header's slots (RAC Button · Heading · the period Select · the display ToggleButtonGroup · the
 * 「Resources」 ToggleButton — 2026-12-08) and the alert line.
 */
export function useEventCalendar(
  props: EventCalendarProps,
  state: EventCalendarState,
) {
  const text = useCatalogLocalized(words);
  // (Previous · next step a month in a month's grid or list, else the period.)
  const monthly = state.view === "month" || state.view === "agenda";
  const { onCreate } = props;
  // The view is the header's three controls together (사용자 결정 2026-12-08): each changes its part.
  const parts = eventCalendarViewParts(state.view);
  const choose = (next: Partial<CatalogEventCalendarViewParts>) =>
    state.selectView(eventCalendarComposeView({ ...parts, ...next }));
  // (ADR-336 결정 6 — the schedule header's commands, applied to the calendar's own state place: its
  //  reference day, its view's period.)
  const run = (command: ScheduleHeaderCommand) => {
    if (command === "today") state.navigate(state.step(0));
    else if (command === "previous") state.navigate(state.step(-1));
    else if (command === "next") state.navigate(state.step(1));
    else if ("date" in command) state.navigate(command.date);
    else {
      const period = CATALOG_EVENT_CALENDAR_PERIODS.find(
        (value) => value === command.unit,
      );
      if (period) choose({ period });
    }
  };
  // (Each slot table keeps its identity while what it reads stays — the header's Buttons and the
  //  calendar's event Buttons under the Button context do not draw again.)
  const buttonSlots = useMemo(
    () =>
      scheduleSlotTable(["today", "previous", "next", "create"], {
        ...scheduleButtonSlots(run, {
          previous: {
            "aria-label": monthly ? text.previous : text.previousPeriod,
          },
          next: { "aria-label": monthly ? text.next : text.nextPeriod },
        }),
        create: { onPress: onCreate, isDisabled: state.isReadOnly },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, text, monthly, onCreate],
  );
  const headingSlots = useMemo(
    () =>
      scheduleSlotTable(["title"], { title: { children: state.scene.title } }),
    [state.scene.title],
  );
  const viewGroupSlots = useMemo(
    () =>
      scheduleSlotTable(["view"], {
        view: scheduleUnitSlot(run, undefined, { "aria-label": text.views }),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, text],
  );
  const displaySlots = useMemo(
    () =>
      scheduleSlotTable(["display"], {
        display: {
          "aria-label": text.display,
          onSelectionChange: (keys: Iterable<unknown>) =>
            choose({ list: [...keys].includes("list") }),
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, text],
  );
  // (「Resources」 splits a day's time grid — off in a list or another period.)
  const resourcesOff = parts.period !== "day" || parts.list;
  const toggleSlots = useMemo(
    () =>
      scheduleSlotTable(["resources"], {
        resources: {
          onChange: (isSelected: boolean) => choose({ resources: isSelected }),
          isDisabled: resourcesOff,
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, resourcesOff],
  );
  return {
    alertProps: { role: "alert" as const },
    buttonSlots,
    headingSlots,
    viewGroupSlots,
    displaySlots,
    toggleSlots,
  };
}

export function EventCalendar(input: EventCalendarProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    EventCalendarContext,
  );
  const state = useEventCalendarState(props);
  const {
    alertProps,
    buttonSlots,
    headingSlots,
    viewGroupSlots,
    displaySlots,
    toggleSlots,
  } = useEventCalendar(props, state);
  const buttonContext = useMemo(() => ({ slots: buttonSlots }), [buttonSlots]);
  const headingContext = useMemo(
    () => ({ slots: headingSlots }),
    [headingSlots],
  );
  const viewGroupContext = useMemo(
    () => ({ slots: viewGroupSlots }),
    [viewGroupSlots],
  );
  const displayContext = useMemo(
    () => ({ slots: displaySlots }),
    [displaySlots],
  );
  const toggleContext = useMemo(() => ({ slots: toggleSlots }), [toggleSlots]);
  const {
    scene: _scene,
    isReadOnly: _isReadOnly,
    onNavigate: _onNavigate,
    onViewChange: _onViewChange,
    onCreate: _onCreate,
    errorMessage,
    className,
    style,
    children,
    render,
    slot,
    ref: _ref,
    ...rest
  } = props;
  dropOwnProps(rest, CALENDAR_PROPS);
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-EventCalendar",
    values: { view: state.view, isReadOnly: state.isReadOnly },
    render,
  });
  return racDomElement(
    "div",
    {
      ...rest,
      ref,
      slot: slot ?? undefined,
      className: renderProps.className,
      style: renderProps.style,
      children: (
        <>
          {errorMessage && <div {...alertProps}>{errorMessage}</div>}
          <I18nProvider locale={state.scene.locale}>
            <ButtonContext.Provider value={buttonContext}>
              <HeadingContext.Provider value={headingContext}>
                <Provider
                  values={[
                    [SelectContext, viewGroupContext as never],
                    [ToggleButtonGroupContext, displayContext as never],
                    [ToggleButtonContext, toggleContext as never],
                    [EventCalendarStateContext, state],
                  ]}
                >
                  {renderProps.children}
                </Provider>
              </HeadingContext.Provider>
            </ButtonContext.Provider>
          </I18nProvider>
        </>
      ),
    },
    renderProps.render,
  );
}

// ── EventCalendarView ──────────────────────────────────────────────────

export interface EventCalendarViewRenderProps {
  /** The calendar's view drawn here. */
  view: string;
}

export interface EventCalendarViewProps
  extends
    RenderProps<EventCalendarViewRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "role"> {
  ref?: Ref<HTMLDivElement>;
}

export const EventCalendarViewContext =
  createContext<ContextValue<EventCalendarViewProps, HTMLDivElement>>(null);

/** The box the calendar's days and events are drawn in (outside a calendar, nothing). */
export function EventCalendarView(input: EventCalendarViewProps): ReactNode {
  const [props, ref] = useContextProps(
    input,
    input.ref ?? null,
    EventCalendarViewContext,
  );
  const state = useContext(EventCalendarStateContext);
  const {
    className,
    style,
    children,
    render,
    slot,
    ref: _ref,
    ...rest
  } = props;
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-EventCalendarView",
    values: { view: state?.view ?? "month" },
    render,
  });
  if (!state) return null;
  return racDomElement(
    "div",
    {
      ...rest,
      ref,
      slot: slot ?? undefined,
      className: renderProps.className,
      style: renderProps.style,
      children: renderProps.children,
    },
    renderProps.render,
  );
}

// ── EventCalendarEvent ─────────────────────────────────────────────────

export interface EventCalendarEventProps {
  /** The event's key. */
  id?: string;
  /** Its title. */
  label?: string;
  /** Its start (an ISO day, or day and time). */
  start?: string;
  /** Its end — exclusive (an ISO day, or day and time). */
  end?: string;
  allDay?: boolean;
  /** Its color (a CSS color). */
  color?: string;
  /** The resource it is booked on (the 「Resources」 view's column). */
  resource?: string;
  /** Its typeahead text (a collection item's — RAC). */
  textValue?: string;
}

export const EventCalendarEventContext =
  createContext<ContextValue<EventCalendarEventProps, HTMLElement>>(null);

/** An event as the calendar reads it (its row of the calendar's model). */
export function useEventCalendarEvent(props: EventCalendarEventProps) {
  return {
    key: props.id ?? "",
    label: props.label ?? props.textValue ?? "",
    start: props.start,
    end: props.end,
    allDay: props.allDay,
    color: props.color,
    resource: props.resource,
  };
}

/**
 * An event of the calendar — a data item: the calendar draws it (its month band, its time-grid
 * Button, its agenda row), so it draws no element of its own.
 */
export function EventCalendarEvent(input: EventCalendarEventProps): ReactNode {
  const [props] = useContextProps(input, null, EventCalendarEventContext);
  useEventCalendarEvent(props);
  return null;
}
