import { localCalendarRows } from "./eventCalendarLocal";
import type { DelegatedDomInput } from "./delegatedDom.runtime";
import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { parseDate } from "@internationalized/date";
import { ButtonContext } from "react-aria-components/Button";
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  type CalendarProps,
} from "react-aria-components/Calendar";
import { DEFAULT_SLOT } from "react-aria-components";
import { Dialog } from "react-aria-components/Dialog";
import {
  GridList,
  GridListHeader,
  GridListItem,
  GridListSection,
} from "react-aria-components/GridList";
import { HeadingContext } from "react-aria-components/Heading";
import { I18nProvider } from "react-aria-components/I18nProvider";
import { Popover } from "react-aria-components/Popover";
import { ToggleButtonGroupContext } from "react-aria-components/ToggleButtonGroup";
import {
  catalogEventCalendarWindow,
  catalogEventCalendarViewOf,
  catalogEventCalendarStep,
  eventCalendarSlotMinutes,
} from "./eventCalendar";
import {
  eventCalendarScene,
  type EventCalendarScene,
} from "./eventCalendarScene";
import { EventCalendarTimeGrid } from "./eventCalendarTimeGrid.components";
import {
  editScheduleTarget,
  newScheduleTarget,
  scheduleBinding,
  writeSchedule,
  type ScheduleTarget,
  type ScheduleDraft,
} from "./scheduleEditing";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import type { CalendarDragAccess } from "./eventCalendarDrag.components";
const EditDialog = lazy(() =>
  import("./scheduleEditDialog.components").then((m) => ({
    default: m.ScheduleEditDialog,
  })),
);
import type {
  CalendarEventRow,
  EventCalendarSource,
} from "./eventCalendarSource";
import { useCatalogLocalized } from "./localizedStrings";

const words = {
  en: {
    calendar: "Event calendar",
    previous: "Previous month",
    next: "Next month",
    previousPeriod: "Previous period",
    nextPeriod: "Next period",
    cancelled: "Cancelled",
    failed: "The event could not be changed.",
    views: "Calendar view",
    empty: "No events",
    loadError: "Events could not be loaded for this period.",
  },
  ko: {
    calendar: "일정 달력",
    previous: "이전 달",
    next: "다음 달",
    previousPeriod: "이전 기간",
    nextPeriod: "다음 기간",
    cancelled: "취소됨",
    failed: "일정을 변경할 수 없습니다.",
    views: "달력 보기",
    empty: "일정 없음",
    loadError: "이 기간의 일정을 불러올 수 없습니다.",
  },
};
const ViewContext = createContext<{
  scene: EventCalendarScene;
  navigate: (day: string) => void;
  open: (row: CalendarEventRow) => void;
  drag?: CalendarDragAccess;
  create?: (
    day: string,
    minutes: number,
    length: number,
    resource?: string,
  ) => void;
} | null>(null);

const noSubscription = () => () => {};

export function EventCalendarRoot({
  input,
  children,
  ...base
}: {
  input: DelegatedDomInput;
  children?: ReactNode;
  style?: CSSProperties;
}) {
  const owner = input.node;
  const view = owner.children
    .map((id) => input.root.domInputs.get(id))
    .find((n) => n?.ruleId === "EventCalendarView");
  const serialized = view?.derivedProps?._eventCalendarView;
  const decoded = useMemo<EventCalendarSource | undefined>(
    () => (typeof serialized === "string" ? JSON.parse(serialized) : undefined),
    [serialized],
  );
  const source = useMemo(
    () =>
      decoded ?? {
        props: owner.props,
        rows: [],
        view: "month",
        locale: input.root.environmentLocale,
        groupId: undefined,
      },
    [decoded, owner.props, input.root.environmentLocale],
  );
  const keys = source.groupId
    ? input.runtimeProps?.(source.groupId)?.selectedKeys
    : undefined;
  const selection = input.setRuntimeProps
    ? Array.isArray(keys)
      ? keys[0]
      : source.view
    : undefined;
  const runtimeDate = input.runtimeProps?.(owner.id)?.referenceDate;
  const reference = typeof runtimeDate === "string" ? runtimeDate : undefined;
  const entry = input.root.runtime.graph.getEntry(owner.sourceId as never);
  const binding = entry?.kind === "node" ? entry.binding : undefined;
  const loadError =
    owner.props.loadingState === "error" ||
    (!!binding && input.loadingOf?.(binding.collectionId) === "error");
  const text = useCatalogLocalized(words);
  // 정적 렌더에서는 RAC 그룹의 선택과 달력의 탐색이 이 인스턴스 안에서만 동작한다.
  const [localDate, setLocalDate] = useState<string>();
  const [localView, setLocalView] = useState<string>();
  const [localRows, setLocalRows] = useState<Record<string, CalendarEventRow>>(
    {},
  );
  const edits =
    (input.runtimeProps?.(owner.id)?.scheduleEdits as
      typeof localRows | undefined) ?? localRows;
  const sceneSource = useMemo(() => {
    if (binding || !Object.keys(edits).length) return source;
    const rows = new Map(source.rows.map((row) => [row.key, row]));
    for (const row of Object.values(edits)) rows.set(row.key, row);
    return { ...source, rows: [...rows.values()] };
  }, [source, edits, binding]);
  const readLocal = () =>
    binding ? localCalendarRows(input.root, owner.id) : undefined;
  const indexed = useSyncExternalStore(
    input.schedule?.subscribe ?? noSubscription,
    readLocal,
    readLocal,
  );
  const scene = useMemo(
    () =>
      eventCalendarScene(
        sceneSource,
        reference ?? localDate,
        selection ?? localView,
        undefined,
        indexed,
      ),
    [sceneSource, reference, localDate, selection, localView, indexed],
  );
  function navigate(day: string) {
    if (input.setRuntimeProps)
      input.setRuntimeProps(owner.id, { referenceDate: day });
    else setLocalDate(day);
    const change = input.handlersOf?.(owner.id)?.onPeriodChange;
    if (change) {
      const period = catalogEventCalendarWindow(
        { ...scene.input, referenceDate: day },
        scene.view,
      );
      change(day, period.from, period.until);
    }
  }
  const [editor, setEditor] = useState<{
    target: ScheduleTarget;
    binding: ReturnType<typeof scheduleBinding>;
  }>();
  const access = scheduleBinding(input);
  const writable =
    !owner.props.isReadOnly &&
    (!access ||
      (access.writable(access.roles?.start) &&
        (!access.roles?.end || access.writable(access.roles.end))));
  const slot = eventCalendarSlotMinutes(source.props.slotDuration);
  const startMinute =
    Math.min(
      23,
      Math.max(0, Math.trunc(Number(source.props.dayStartHour) || 0)),
    ) * 60;
  function open(row: CalendarEventRow) {
    const target = editScheduleTarget(row, scene.input.timeZone, slot);
    if (target) setEditor({ target, binding: access });
  }
  const handlers = () => input.handlersOf?.(owner.id);
  const [failure, setFailure] = useState("");
  function commit(
    target: ScheduleTarget,
    draft: ScheduleDraft,
    openedBinding: typeof access,
  ) {
    const key = writeSchedule(
      input,
      target,
      draft,
      scene.input.timeZone,
      openedBinding,
      (row) => {
        if (input.setRuntimeProps) {
          const current = input.runtimeProps?.(owner.id)?.scheduleEdits as
            typeof localRows | undefined;
          input.setRuntimeProps(owner.id, {
            scheduleEdits: { ...current, [row.key]: row },
          });
        } else setLocalRows((rows) => ({ ...rows, [row.key]: row }));
      },
    );
    if (!key) {
      setFailure(text.failed);
      announce(text.failed);
      return false;
    }
    setFailure("");
    handlers()?.onEventChange?.(key, draft.start, draft.end);
    announce([draft.label, draft.start, draft.end].join(", "));
    return true;
  }
  function create(
    day: string,
    minutes: number,
    length: number,
    resource?: string,
    fromGrid = true,
  ) {
    if (!writable) return;
    const target = newScheduleTarget(day, minutes, length, resource);
    if (fromGrid)
      handlers()?.onSlotSelect?.(null, target.draft.start, target.draft.end);
    setEditor({ target, binding: access });
  }
  function createFirst() {
    create(
      scene.timeGrid?.columns[0]?.date ?? scene.window.from,
      startMinute,
      slot,
      undefined,
      false,
    );
  }
  const drag: CalendarDragAccess | undefined = writable
    ? {
        snap: eventCalendarSlotMinutes(source.props.snapDuration ?? 15),
        resize: !access || !!access.roles?.end,
        target: (row) => editScheduleTarget(row, scene.input.timeZone, slot),
        write: (target, draft) => {
          commit(target, draft, access);
        },
        cancelled: () => announce(text.cancelled),
      }
    : undefined;
  const step = (n: -1 | 0 | 1) =>
    navigate(catalogEventCalendarStep(scene.input, n, undefined, scene.view));
  return (
    <div {...base}>
      {(loadError || failure) && (
        <div role="alert">{failure || text.loadError}</div>
      )}
      <I18nProvider locale={scene.locale}>
        <ButtonContext.Provider
          value={{
            slots: {
              [DEFAULT_SLOT]: {},
              previous: {
                onPress: () => step(-1),
                "aria-label": scene.timeGrid
                  ? text.previousPeriod
                  : text.previous,
              },
              next: {
                onPress: () => step(1),
                "aria-label": scene.timeGrid ? text.nextPeriod : text.next,
              },
              today: { onPress: () => step(0) },
              create: { onPress: createFirst, isDisabled: !writable },
            },
          }}
        >
          <HeadingContext.Provider
            value={{
              slots: {
                [DEFAULT_SLOT]: {},
                title: { children: scene.title },
              },
            }}
          >
            <ToggleButtonGroupContext.Provider
              value={{
                slots: {
                  [DEFAULT_SLOT]: {},
                  view: {
                    "aria-label": text.views,
                    onSelectionChange: (keys) => {
                      const view = String([...keys][0] ?? "month");
                      if (selection === undefined) setLocalView(view);
                      const period = catalogEventCalendarWindow(
                        scene.input,
                        catalogEventCalendarViewOf(view),
                      );
                      handlers()?.onViewChange?.(view);
                      handlers()?.onPeriodChange?.(
                        scene.reference,
                        period.from,
                        period.until,
                      );
                    },
                  },
                },
              }}
            >
              <ViewContext.Provider
                value={{
                  scene,
                  navigate,
                  open,
                  drag,
                  create: writable ? create : undefined,
                }}
              >
                {children}
                {editor && (
                  <Suspense fallback={null}>
                    <EditDialog
                      target={editor.target}
                      writable={!!writable}
                      hasEnd={!access || !!access.roles?.end}
                      titleWritable={
                        !access || access.writable(access.roles?.title)
                      }
                      close={() => setEditor(undefined)}
                      save={(draft) =>
                        commit(editor.target, draft, editor.binding)
                      }
                    />
                  </Suspense>
                )}
              </ViewContext.Provider>
            </ToggleButtonGroupContext.Provider>
          </HeadingContext.Provider>
        </ButtonContext.Provider>
      </I18nProvider>
    </div>
  );
}

function EventList({
  scene,
  picked,
}: {
  scene: EventCalendarScene;
  picked?: string;
}) {
  const text = useCatalogLocalized(words);
  const context = useContext(ViewContext);
  const days = picked
    ? scene.agenda.filter((day) => day.date === picked)
    : scene.agenda;
  const { line } = scene.metrics;
  return (
    <GridList
      className="schedule-agenda"
      aria-label={picked ?? text.calendar}
      onAction={(id) => {
        for (const day of days) {
          const event = day.events.find(
            ({ row }) => day.date + "/" + row.key === id,
          );
          if (event) {
            context?.open(event.row);
            return;
          }
        }
      }}
      renderEmptyState={() => text.empty}
    >
      {days.map((day) => (
        <GridListSection key={day.date} id={day.date}>
          <GridListHeader style={{ height: line }}>{day.title}</GridListHeader>
          {day.events.map(({ row }) => (
            <GridListItem
              key={row.key}
              id={day.date + "/" + row.key}
              textValue={row.label}
              style={{ height: line }}
            >
              {row.label}
            </GridListItem>
          ))}
        </GridListSection>
      ))}
    </GridList>
  );
}

function Month({
  scene,
  navigate,
}: NonNullable<React.ContextType<typeof ViewContext>>) {
  const text = useCatalogLocalized(words);
  const {
    cells,
    input,
    reference,
    metrics: { line },
    maxLines,
  } = scene;
  const lookup = useMemo(
    () => new Map(cells.map((cell) => [cell.date, cell])),
    [cells],
  );
  const anchor = useRef<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string>();
  return (
    <>
      <Calendar
        ref={host}
        className="schedule-month"
        aria-label={text.calendar}
        firstDayOfWeek={
          input.firstDayOfWeek as CalendarProps<
            ReturnType<typeof parseDate>
          >["firstDayOfWeek"]
        }
        focusedValue={parseDate(reference)}
        onFocusChange={(date) => navigate(date.toString())}
        value={picked ? parseDate(picked) : null}
        onChange={(date) => {
          if (!date) return;
          const day = date.toString();
          anchor.current =
            host.current?.querySelector<HTMLElement>(
              `[data-schedule-day="${day}"]`,
            ) ?? host.current;
          setPicked(day);
        }}
      >
        <CalendarGrid className="schedule-grid" weekdayStyle="short">
          <CalendarGridHeader>
            {(day) => (
              <CalendarHeaderCell style={{ height: line }}>
                {day}
              </CalendarHeaderCell>
            )}
          </CalendarGridHeader>
          <CalendarGridBody>
            {(date) => {
              const cell = lookup.get(date.toString());
              return (
                <CalendarCell
                  date={date}
                  className="schedule-cell"
                  data-schedule-day={date.toString()}
                  data-schedule-today={cell?.today || undefined}
                >
                  <span className="schedule-day">{cell?.day ?? date.day}</span>
                  {cell?.lines.map((event) => (
                    <span
                      className="schedule-band"
                      key={event.key}
                      data-event-key={event.key}
                      style={{
                        top: (event.line + 1) * line,
                        height: line,
                        backgroundColor: event.color,
                      }}
                    >
                      {event.text}
                    </span>
                  ))}
                  {!!cell?.more && (
                    <span
                      className="schedule-more"
                      style={{ top: maxLines * line }}
                    >
                      +{cell.more}
                    </span>
                  )}
                </CalendarCell>
              );
            }}
          </CalendarGridBody>
        </CalendarGrid>
      </Calendar>
      {picked && (
        <Popover
          isOpen
          triggerRef={anchor}
          onOpenChange={(open) => {
            if (!open) setPicked(undefined);
          }}
          placement="bottom start"
        >
          <Dialog aria-label={picked}>
            <EventList scene={scene} picked={picked} />
          </Dialog>
        </Popover>
      )}
    </>
  );
}

export function EventCalendarView({
  style,
  ...base
}: {
  style?: CSSProperties;
}) {
  const context = useContext(ViewContext);
  if (!context) return null;
  const { scene } = context;
  const { line, font } = scene.metrics;
  return (
    <div
      {...base}
      style={
        {
          ...style,
          "--schedule-weeks": scene.month?.weeks.length,
          "--schedule-line": line + "px",
          "--schedule-cell-min": line * (scene.maxLines + 1) + "px",
          fontSize: font,
          lineHeight: line + "px",
        } as CSSProperties
      }
    >
      {scene.timeGrid ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: scene.input.showAgenda
              ? `minmax(0, ${scene.gridFraction}fr) minmax(0, ${1 - scene.gridFraction}fr)`
              : "minmax(0, 1fr)",
            alignItems: "start",
          }}
        >
          <EventCalendarTimeGrid
            grid={scene.timeGrid}
            line={line}
            font={font}
            open={context.open}
            create={context.create}
            drag={context.drag}
          />
          {scene.input.showAgenda && <EventList scene={scene} />}
        </div>
      ) : scene.view === "agenda" ? (
        <EventList scene={scene} />
      ) : (
        <Month {...context} />
      )}
    </div>
  );
}
