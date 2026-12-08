/**
 * ADR-335 Phase 3 — Gantt as a RAC-shaped component (breakdown §3 · §5, ADR-334 the Gantt type): a
 * public `GanttProps`, `GanttContext` read with `useContextProps`, the state hook `useGanttState`
 * (the view — its scale and period: `tableTimelineDates`, the period model the Table's scene and
 * the Canvas read too), the behavior hook `useGantt` (its parts' RAC slots: the `today` ·
 * `previous` · `next` · `zoomOut` · `zoomIn` · `addTask` Buttons, the `title` Heading, the `scale`
 * Select) and `useRenderProps` for the default class · render props.
 *
 * DOM: the Gantt is a `div`; its parts are the author's RAC components filled through their
 * contexts' slots wherever they sit — the root gives them (RAC `Provider`, as `Tabs.mjs:106`). Its
 * Table's rows take their own Button context (RAC `Row` — `chevron` · `drag`), so the slots reach
 * the toolbar and the calendar header. What the Table's time axis draws (the bars, their drag, the
 * editor) is the catalog's lazy timeline (ADR-323 · 334): it keeps the running view and gives it
 * here (`viewSource` — the Gantt then follows it). Without one the Gantt keeps its own view from
 * its start values.
 */
import {
  createContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type Ref,
} from "react";
import { ButtonContext } from "react-aria-components/Button";
import { HeadingContext } from "react-aria-components/Heading";
import { useLocale } from "react-aria-components/I18nProvider";
import { SelectContext } from "react-aria-components/Select";
import {
  Provider,
  useContextProps,
  type ContextValue,
  type SlotProps,
} from "react-aria-components/slots";
import {
  useRenderProps,
  type RenderProps,
} from "react-aria-components/useRenderProps";
import {
  ganttFirstDay,
  ganttPeriod,
  ganttPeriodTitle,
  shiftTimelineWall,
  TABLE_TIMELINE_SCALES,
  timelineDayText,
} from "../catalog/runtime/tableTimelineDates";
import {
  type GanttCommand,
  scheduleButtonSlots,
  scheduleSlotTable,
  scheduleUnitSlot,
} from "../catalog/runtime/scheduleHeaderCommand";
import { GANTT_SLOT_NAMES } from "./ganttSlotNames";
import {
  dropOwnProps,
  racDomElement,
  type RacDomAttributes,
} from "./racDomElement";

// (ADR-335 Decision 8 — the Code view imports the parts a Gantt origin places from this file, S2
//  `exports/<Component>.ts` style — `codeViewFileExports`: its toolbar, calendar header, Table and
//  the add-task · editor dialogs.)
export { ActionButton } from "./ActionButton";
export { Avatar } from "./Avatar";
export { Badge } from "./Badge";
export { Button } from "./Button";
export { Checkbox } from "./Checkbox";
export { ColorSwatch } from "./ColorSwatch";
export { Heading } from "./Content";
export { Dialog } from "./Dialog";
export { DialogTrigger } from "./DialogTrigger.components";
export { Description, FieldError, Input, Label, Text } from "./Field";
export { FieldLabel } from "./FieldLabel";
export { Form } from "./Form";
export { Group } from "./Group";
export { Icon } from "./Icon";
export { Illustration } from "./Illustration";
export { ListBox, ListBoxItem } from "./ListBox";
export { MenuItem } from "./Menu";
export { Modal } from "./Modal";
export { Popover } from "./Popover";
export { Toolbar } from "./Toolbar";
export { CalendarHeading } from "react-aria-components/Calendar";
export { CheckboxButton } from "react-aria-components/Checkbox";
export { Collection } from "react-aria-components/Collection";
export { Menu } from "react-aria-components/Menu";
export { Select, SelectValue } from "react-aria-components/Select";
// (The Table and its parts RAC's — the shared `./Table` is the older list component, a large module
//  the runtime does not otherwise load.)
export {
  Cell,
  Column,
  Row,
  Table,
  TableBody,
  TableFooter,
  TableHeader,
} from "react-aria-components/Table";
export { TextField } from "react-aria-components/TextField";
export { GANTT_SLOT_NAMES };

type GanttScale = (typeof TABLE_TIMELINE_SCALES)[number];

/**
 * The running view a Gantt follows (the catalog's — its Table's scene): the scale, the period's
 * name and the toolbar's action — the schedule header's commands (`today` · `previous` · `next` ·
 * a unit · a day — ADR-336) and the zoom buttons.
 */
export interface GanttView {
  readonly scale?: string;
  readonly periodLabel?: string;
  readonly onAction?: (command: GanttCommand) => void;
}

/** An outside source of the view (an external store — `null` until it has one). */
export interface GanttViewSource {
  get(): GanttView | null;
  subscribe(listener: () => void): () => void;
}

export interface GanttRenderProps {
  /** The scale drawn. */
  scale: string;
  /** Its tasks cannot be created or changed. */
  isReadOnly: boolean;
}

export interface GanttProps
  extends
    RenderProps<GanttRenderProps, "div">,
    SlotProps,
    RacDomAttributes<HTMLDivElement, "role"> {
  /** The scale the Gantt opens at. */
  defaultScale?: string;
  /** The day the Gantt opens on (ISO). */
  defaultDate?: string;
  defaultZoom?: number;
  timeZone?: string;
  /** The week's first day (RAC's day name) — else the locale's (ADR-336 사용자 결정 2). */
  firstDayOfWeek?: string;
  showWeekends?: boolean;
  showToday?: boolean;
  /** Its tasks cannot be created or changed. */
  isReadOnly?: boolean;
  scheduleMode?: string;
  overlapPolicy?: string;
  workingDayMoves?: boolean;
  snapUnits?: number;
  barLabel?: string;
  timelineLines?: string;
  hiddenFeatures?: readonly string[];
  defaultTreeWidth?: number;
  /** The list boundary's handle: a line (default) or a pill. */
  handleVariant?: "line" | "pill";
  size?: string;
  density?: string;
  /** The running view to follow (the catalog's). Without one the Gantt keeps its own. */
  viewSource?: GanttViewSource;
  ref?: Ref<HTMLDivElement>;
}

export const GanttContext =
  createContext<ContextValue<GanttProps, HTMLDivElement>>(null);

export interface GanttState {
  /** The view the parts show — `null` while an outside source has none yet. */
  readonly view: GanttView | null;
  readonly isReadOnly: boolean;
}

/** The Gantt's state, for the parts inside it. */
export const GanttStateContext = createContext<GanttState | null>(null);

/** The props that configure the Gantt — not DOM attributes. */
const GANTT_PROPS = [
  "defaultScale",
  "defaultDate",
  "defaultZoom",
  "timeZone",
  "showWeekends",
  "showToday",
  "isReadOnly",
  "scheduleMode",
  "overlapPolicy",
  "workingDayMoves",
  "snapUnits",
  "barLabel",
  "timelineLines",
  "hiddenFeatures",
  "defaultTreeWidth",
  "handleVariant",
  "size",
  "density",
  "viewSource",
] as const;

const NO_SOURCE: GanttViewSource = {
  get: () => null,
  subscribe: () => () => {},
};
const scaleOf = (value: unknown): GanttScale =>
  TABLE_TIMELINE_SCALES.find((scale) => scale === value) ?? "week";
const dayOf = (value: unknown, now: number) => {
  const day =
    typeof value === "string" ? Date.parse(`${value}T00:00:00Z`) : NaN;
  return Number.isFinite(day)
    ? day
    : Date.parse(`${timelineDayText(now)}T00:00:00Z`);
};

/**
 * The Gantt's view: an outside source's (the catalog's running scene), else its own — the scale and
 * reference day from its start values, the period around that day (`ganttPeriod` — the model the
 * Table's scene reads).
 */
export function useGanttState(props: GanttProps): GanttState {
  const source = props.viewSource;
  const given = useSyncExternalStore(
    (source ?? NO_SOURCE).subscribe,
    (source ?? NO_SOURCE).get,
    (source ?? NO_SOURCE).get,
  );
  const { locale } = useLocale();
  const [scale, setScale] = useState<GanttScale>(() =>
    scaleOf(props.defaultScale),
  );
  const [day, setDay] = useState(() => dayOf(props.defaultDate, Date.now()));
  const own = useMemo<GanttView | undefined>(() => {
    if (source) return undefined;
    // (ADR-336 — the period's title by its scale · the week's first day, as the catalog's.)
    const period = ganttPeriod(
      scale,
      day,
      ganttFirstDay(locale, props.firstDayOfWeek),
    );
    return {
      scale,
      periodLabel: ganttPeriodTitle(scale, period.start, period.end, locale),
      // (The schedule header's commands — ADR-336 결정 6; no zoom without a time axis.)
      onAction: (command) => {
        if (command === "today") setDay(dayOf(undefined, Date.now()));
        else if (command === "previous" || command === "next")
          setDay((now) =>
            shiftTimelineWall(now, scale, command === "previous" ? -1 : 1),
          );
        else if (typeof command === "object" && "date" in command)
          setDay((now) => dayOf(command.date, now));
        else if (
          typeof command === "object" &&
          TABLE_TIMELINE_SCALES.includes(command.unit as GanttScale)
        )
          setScale(command.unit as GanttScale);
      },
    };
  }, [source, scale, day, locale, props.firstDayOfWeek]);
  const view = source ? given : own!;
  const isReadOnly = props.isReadOnly === true;
  return useMemo(() => ({ view, isReadOnly }), [view, isReadOnly]);
}

/**
 * The parts' RAC slots from the view. Each context's value keeps its identity while what it reads
 * stays — the toolbar's buttons and Select do not draw again as the period heading moves.
 */
export function useGantt(state: GanttState) {
  const action = state.view?.onAction;
  const scale = state.view?.scale;
  const period = state.view?.periodLabel;
  // (ADR-336 결정 6 — the schedule header's slot tables and commands, as the calendar's.)
  const buttonSlots = useMemo(
    () => ({
      slots: scheduleSlotTable(
        GANTT_SLOT_NAMES.Button,
        action && {
          ...scheduleButtonSlots(action),
          zoomOut: { onPress: () => action("zoomOut") },
          zoomIn: { onPress: () => action("zoomIn") },
          // (Its DialogTrigger opens the add-task dialog — no press of its own.)
          addTask: {},
        },
      ),
    }),
    [action],
  );
  const selectSlots = useMemo(
    () => ({
      slots: scheduleSlotTable(
        GANTT_SLOT_NAMES.Select,
        action && scale
          ? { scale: scheduleUnitSlot(action, scale) }
          : undefined,
      ),
    }),
    [action, scale],
  );
  const headingSlots = useMemo(
    () => ({
      slots: scheduleSlotTable(
        GANTT_SLOT_NAMES.Heading,
        period === undefined ? undefined : { title: { children: period } },
      ),
    }),
    [period],
  );
  return { buttonSlots, headingSlots, selectSlots };
}

export function Gantt(input: GanttProps): ReactNode {
  const [props, ref] = useContextProps(input, input.ref ?? null, GanttContext);
  const state = useGanttState(props);
  const { buttonSlots, headingSlots, selectSlots } = useGantt(state);
  const {
    className,
    style,
    children,
    render,
    slot,
    ref: _ref,
    ...rest
  } = props;
  dropOwnProps(rest, GANTT_PROPS);
  const renderProps = useRenderProps({
    className,
    style,
    children,
    defaultClassName: "react-aria-Gantt",
    values: {
      scale: state.view?.scale ?? scaleOf(props.defaultScale),
      isReadOnly: state.isReadOnly,
    },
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
      "data-size": props.size,
      "data-handle-variant": props.handleVariant === "pill" ? "pill" : "line",
      children: (
        <Provider
          values={[
            [ButtonContext, buttonSlots as never],
            [HeadingContext, headingSlots as never],
            [SelectContext, selectSlots as never],
            [GanttStateContext, state],
          ]}
        >
          {renderProps.children}
        </Provider>
      ),
    },
    renderProps.render,
  );
}
