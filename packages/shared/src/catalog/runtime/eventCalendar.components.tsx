import { localCalendarRows } from "./eventCalendarLocal";
import type { DelegatedDomInput } from "./delegatedDom.runtime";
import {
  cloneElement,
  type ReactElement,
  type RefObject,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { parseDate } from "@internationalized/date";
import {
  Calendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  type CalendarProps,
} from "react-aria-components/Calendar";
import {
  GridList,
  GridListHeader,
  GridListItem,
  GridListSection,
} from "react-aria-components/GridList";
import { Text } from "react-aria-components/Text";
import {
  EventCalendar,
  EventCalendarView as EventCalendarViewBox,
} from "../../components/EventCalendar";
import {
  catalogEventCalendarWindow,
  catalogEventCalendarViewOf,
  eventCalendarIsList,
  EVENT_CALENDAR_WORDS,
  eventCalendarSlotMinutes,
  type CatalogEventCalendarViewKind,
} from "./eventCalendar";
import {
  eventCalendarScene,
  type EventCalendarScene,
} from "./eventCalendarScene";
import { installedBaseText } from "./themeMaps";
import {
  EventCalendarTimeGrid,
  scheduleColorStyle,
} from "./eventCalendarTimeGrid.components";
import {
  EVENT_CALENDAR_CHIP as chip,
  eventCalendarCellMin,
  eventCalendarList,
} from "../rule/eventCalendarMetrics";
import {
  editScheduleTarget,
  newScheduleTarget,
  scheduleBinding,
  scheduleResourceNames,
  withShownResourceName,
  sameScheduleBinding,
  writeSchedule,
  type ScheduleTarget,
  type ScheduleDraft,
} from "./scheduleEditing";
import { announce } from "react-aria/private/live-announcer/LiveAnnouncer";
import type { CalendarDragAccess } from "./eventCalendarDrag.components";
import { EventEditorOrigin } from "./eventEditorOrigin.components";
import {
  scheduleRefusalText,
  scheduleRefusalWords,
  type ScheduleRefusal,
} from "./scheduleWriteRules";
import type { CatalogConsumerNode } from "./compositionRoot";
import type {
  CalendarEventRow,
  EventCalendarSource,
} from "./eventCalendarSource";
import { eventCalendarSelectedView } from "./eventCalendarSource";
import { useCatalogLocalized } from "./localizedStrings";

const words = {
  en: {
    calendar: "Event calendar",
    cancelled: "Cancelled",
    removed: "Event deleted",
    failed: "The event could not be changed.",
    empty: EVENT_CALENDAR_WORDS.en.empty,
    loadError: "Events could not be loaded for this period.",
  },
  ko: {
    calendar: "일정 달력",
    cancelled: "취소됨",
    removed: "일정을 삭제했습니다",
    failed: "일정을 변경할 수 없습니다.",
    empty: EVENT_CALENDAR_WORDS.ko.empty,
    loadError: "이 기간의 일정을 불러올 수 없습니다.",
  },
};
/**
 * What the running calendar's view draws with (the day list, the editor, the drag — the catalog's
 * run-time parts; the calendar's state is the public `EventCalendarStateContext`).
 */
const CalendarRunContext = createContext<{
  dayList: (
    date: string,
    anchor: RefObject<HTMLElement | null>,
    close: () => void,
  ) => ReactNode;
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
  daySurface,
  editorSurface,
  children,
  ...base
}: {
  input: DelegatedDomInput;
  daySurface?: CatalogConsumerNode;
  editorSurface?: CatalogConsumerNode;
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
  // (The view = the header's controls' running values together — period Select · display ·
  //  「Resources」, 2026-12-08.)
  const selection = input.setRuntimeProps
    ? eventCalendarSelectedView(
        owner,
        (id: string) => input.root.domInputs.get(id),
        input.root.typeOf,
        (id: string) => input.runtimeProps?.(id),
      ).view
    : undefined;
  const runtimeDate = input.runtimeProps?.(owner.id)?.referenceDate;
  const reference = typeof runtimeDate === "string" ? runtimeDate : undefined;
  const entry = input.root.runtime.graph.getEntry(owner.sourceId as never);
  const binding = entry?.kind === "node" ? entry.binding : undefined;
  const loadError =
    owner.props.loadingState === "error" ||
    (!!binding && input.loadingOf?.(binding.collectionId) === "error");
  const text = useCatalogLocalized(words);
  // 정적 렌더에서는 보기 Select 의 선택과 달력의 탐색이 이 인스턴스 안에서만 동작한다.
  const [localDate, setLocalDate] = useState<string>();
  const [localView, setLocalView] = useState<string>();
  const [localRows, setLocalRows] = useState<
    Record<string, CalendarEventRow | null>
  >({});
  const edits =
    (input.runtimeProps?.(owner.id)?.scheduleEdits as
      typeof localRows | undefined) ?? localRows;
  const sceneSource = useMemo(() => {
    if (binding || !Object.keys(edits).length) return source;
    const rows = new Map(source.rows.map((row) => [row.key, row]));
    for (const [key, row] of Object.entries(edits)) {
      if (row) rows.set(key, withShownResourceName(row, source.rows));
      else rows.delete(key);
    }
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
    reportPeriod(day, scene.view);
  }
  /** `onPeriodChange` with the window `view` shows from `day`. */
  function reportPeriod(day: string, view: CatalogEventCalendarViewKind) {
    const change = handlers()?.onPeriodChange;
    if (!change) return;
    const period = catalogEventCalendarWindow(
      { ...scene.input, referenceDate: day },
      view,
    );
    change(day, period.from, period.until);
  }
  const [opened, setEditor] = useState<{
    target: ScheduleTarget;
    binding: ReturnType<typeof scheduleBinding>;
  }>();
  const access = scheduleBinding(input);
  const writable = !owner.props.isReadOnly && (!access || access.datesWritable);
  const slot = eventCalendarSlotMinutes(source.props.slotDuration);
  const startMinute =
    Math.min(
      23,
      Math.max(0, Math.trunc(Number(source.props.dayStartHour) || 0)),
    ) * 60;
  const [dismissed, dismiss] = useState<CatalogConsumerNode>();
  const sample = editorSurface?.props.catalogDialogTarget;
  const savedOpen =
    editorSurface &&
    editorSurface !== dismissed &&
    !editorSurface.props.catalogDialogUnavailable &&
    (input.runtimeProps?.(editorSurface.id)?.isOpen ??
      editorSurface.props.isOpen ??
      editorSurface.props.defaultOpen);
  const sampleTarget = useMemo(() => {
    if (!savedOpen) return;
    if (sample === "create" && writable)
      return newScheduleTarget(
        scene.timeGrid?.columns[0]?.date ?? scene.window.from,
        startMinute,
        slot,
      );
    for (const { row } of scene.byKey.values())
      if (row.key === sample || row.collectionKey === sample)
        return editScheduleTarget(row, scene.input.timeZone, slot);
  }, [savedOpen, sample, scene, writable, startMinute, slot]);
  const editor =
    opened ?? (sampleTarget && { target: sampleTarget, binding: access });
  function closeEditor() {
    setEditor(undefined);
    if (editorSurface && savedOpen) {
      dismiss(editorSurface);
      input.setRuntimeProps?.(editorSurface.id, { isOpen: false });
    }
  }
  const resourceField = access?.roles?.resource;
  const showResource = access
    ? !!resourceField
    : scene.view === "resource" || editor?.target.draft.resource != null;
  function open(row: CalendarEventRow) {
    const target = editScheduleTarget(row, scene.input.timeZone, slot);
    if (target) setEditor({ target, binding: access });
  }
  const handlers = () => input.handlersOf?.(owner.id);
  const [failure, setFailure] = useState("");
  const refusals = useCatalogLocalized(scheduleRefusalWords);
  function editLocal(key: string, row: CalendarEventRow | null) {
    if (input.setRuntimeProps) {
      const current = input.runtimeProps?.(owner.id)?.scheduleEdits as
        typeof localRows | undefined;
      input.setRuntimeProps(owner.id, {
        scheduleEdits: { ...current, [key]: row },
      });
    } else setLocalRows((rows) => ({ ...rows, [key]: row }));
  }
  function removeEvent(row: CalendarEventRow, opened: typeof access) {
    const current = scheduleBinding(input);
    const node = input.root.domInputs.get(owner.id);
    if (!node || node.props.isReadOnly || !sameScheduleBinding(opened, current))
      return false;
    if (current) {
      if (
        !current.datesWritable ||
        row.storeKey === undefined ||
        !input.schedule?.remove(current.collectionId, [row.storeKey], {
          storeKeys: true,
        }).ok
      )
        return false;
    } else editLocal(row.key, null);
    setFailure("");
    handlers()?.onEventChange?.(
      row.collectionKey ?? row.key,
      row.start,
      row.end,
    );
    announce(text.removed);
    return true;
  }
  function commit(
    target: ScheduleTarget,
    draft: ScheduleDraft,
    openedBinding: typeof access,
    onRefused?: (refusal: ScheduleRefusal) => void,
  ) {
    let failed: string = text.failed;
    const saved = writeSchedule(
      input,
      target,
      draft,
      scene.input.timeZone,
      slot,
      openedBinding,
      (row) => editLocal(row.key, row),
      (refusal) => {
        failed = scheduleRefusalText(refusals, refusal);
        onRefused?.(refusal);
      },
      source.rows,
    );
    if (!saved) {
      // (The form says it itself.)
      if (!onRefused) setFailure(failed);
      announce(failed);
      return false;
    }
    setFailure("");
    if (!saved.unchanged) {
      handlers()?.onEventChange?.(
        saved.key,
        saved.draft.start,
        saved.draft.end,
      );
      announce(
        [saved.draft.label, saved.draft.start, saved.draft.end].join(", "),
      );
    }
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
  return (
    <EventCalendar
      {...base}
      scene={scene}
      isReadOnly={!writable}
      errorMessage={failure || (loadError ? text.loadError : undefined)}
      onNavigate={navigate}
      onViewChange={(view) => {
        if (selection === undefined) setLocalView(view);
        handlers()?.onViewChange?.(view);
        reportPeriod(scene.reference, catalogEventCalendarViewOf(view));
      }}
      onCreate={createFirst}
    >
      <CalendarRunContext.Provider
        value={{
          scene,
          dayList: (date, anchor, close) =>
            daySurface &&
            input.renderChild(daySurface.id, {
              controlPart(part, el) {
                const patch = (props: Record<string, unknown>) =>
                  cloneElement(
                    el as ReactElement<Record<string, unknown>>,
                    props,
                  );
                if (part.id === daySurface.id)
                  return patch({
                    isOpen: true,
                    triggerRef: anchor,
                    onOpenChange: (open: boolean) => {
                      if (!open) close();
                    },
                  });
                if (part.ruleId === "Dialog")
                  return patch({
                    "aria-label": part.ariaLabel ?? scene.dayTitle(date),
                  });
                if (part.ruleId === "GridList")
                  return <EventList scene={scene} picked={date} element={el} />;
              },
            }),
          navigate,
          open,
          drag,
          create: writable ? create : undefined,
        }}
      >
        {children}
        {editor && editorSurface && (
          <EventEditorOrigin
            key={editor.target.row?.key ?? "create"}
            input={input}
            surface={editorSurface}
            target={editor.target}
            writable={
              writable &&
              (!access ||
                !editor.target.row ||
                editor.target.row.storeKey !== undefined)
            }
            hasEnd={!access || !!access.roles?.end}
            resources={scheduleResourceNames(
              input.schedule?.shownSources(),
              access,
              source.rows,
            )}
            resourceWritable={
              showResource
                ? !access || access.writable(resourceField)
                : undefined
            }
            remove={
              editor.target.row
                ? () => removeEvent(editor.target.row!, editor.binding)
                : undefined
            }
            titleWritable={!access || access.writable(access.roles?.title)}
            close={closeEditor}
            save={(draft, onRefused) =>
              commit(editor.target, draft, editor.binding, onRefused)
            }
          />
        )}
      </CalendarRunContext.Provider>
    </EventCalendar>
  );
}

function EventList({
  scene,
  picked,
  element,
}: {
  scene: EventCalendarScene;
  picked?: string;
  element?: ReactElement;
}) {
  const text = useCatalogLocalized(words);
  const context = useContext(CalendarRunContext);
  const days = picked
    ? scene.agenda.filter((day) => day.date === picked)
    : scene.agenda;
  // 목록은 GridList 의 행 · 구역 머리 모양 그대로다 (`GridList.css` · GridListItem rule) — 일정 색은
  // 행 앞 표시 자리의 점, 시각은 설명 줄. Canvas 가 같은 값 (`eventCalendarList` — 설치된 토큰) 으로 그린다.
  const list = eventCalendarList(installedBaseText().lineHeight);
  const clipped: CSSProperties = { overflow: "hidden", whiteSpace: "nowrap" };
  const props = {
    "aria-label": picked ? scene.dayTitle(picked) : text.calendar,
    onAction: (id: string | number) => {
      for (const day of days) {
        const event = day.events.find(
          ({ row }) => day.date + "/" + row.key === id,
        );
        if (event) {
          context?.open(event.row);
          return;
        }
      }
    },
    renderEmptyState: () => (
      <div
        style={{
          padding: `${list.row.padY}px ${list.row.padX}px`,
          fontSize: list.row.font,
          lineHeight: list.row.line + "px",
          color: "var(--fg-muted)",
        }}
      >
        {text.empty}
      </div>
    ),
    children: days.map((day) => (
      <GridListSection key={day.date} id={day.date}>
        <GridListHeader
          style={{ ...clipped, top: 0, lineHeight: list.head.line + "px" }}
        >
          {day.title}
        </GridListHeader>
        {day.events.map((event) => (
          <GridListItem
            key={event.row.key}
            id={day.date + "/" + event.row.key}
            textValue={event.row.label}
          >
            <span
              style={{
                gridRow: "1 / span 2",
                width: list.dot.size,
                height: list.dot.size,
                marginInlineEnd: list.dot.gap,
                borderRadius: "50%",
                background: "var(--schedule-color)",
                ...scheduleColorStyle(event.row.color),
              }}
            />
            <Text style={clipped}>{event.row.label}</Text>
            <Text slot="description" style={clipped}>
              {event.time}
            </Text>
          </GridListItem>
        ))}
      </GridListSection>
    )),
  };
  return element ? (
    cloneElement(element as ReactElement<Record<string, unknown>>, props)
  ) : (
    // (RAC's class replaces the default one — without it the GridList sheet's section header rules,
    // scoped to a GridList, do not reach the agenda.)
    <GridList className="react-aria-GridList schedule-agenda" {...props} />
  );
}

function Month(
  context: NonNullable<React.ContextType<typeof CalendarRunContext>>,
) {
  const { dayList, scene, navigate } = context;
  const text = useCatalogLocalized(words);
  const { cells, input, reference, layout, maxLines } = scene;
  const lookup = useMemo(
    () => new Map(cells.map((cell) => [cell.date, cell])),
    [cells],
  );
  const anchor = useRef<HTMLElement | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string>();
  // The row the day's list opened in the editor. Once it leaves the day (deleted · moved), the list
  // closes with the editor — the editor's focus would return to that row, now gone, and land on the
  // body (Escape would no longer reach the list). With the list gone too, it returns to the day cell.
  const [opened, setOpened] = useState<{ day: string; key: string }>();
  const listedRow =
    !opened ||
    opened.day !== picked ||
    scene.agenda.some(
      (day) =>
        day.date === picked &&
        day.events.some(({ row }) => row.key === opened.key),
    );
  useEffect(() => {
    if (!listedRow) {
      setPicked(undefined);
      setOpened(undefined);
    }
  }, [listedRow]);
  const chipLine = { height: layout.bar, lineHeight: layout.bar + "px" };
  // chip 폭이 `timeFrom` 에 못 미치면 0, 넘으면 `size` (chip 안쪽 폭의 % 로 가른다).
  const timeRoom = (size: number) =>
    `clamp(0px, calc((100% - ${layout.timeFrom - 2 * chip.pad}px) * 9999), ${size}px)`;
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
              <CalendarHeaderCell style={{ height: layout.head }}>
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
                  data-schedule-weekend={cell?.weekend || undefined}
                >
                  {cell?.bands.map((band) => {
                    const start = band.continuesBefore ? 0 : chip.inset;
                    const end = band.continuesAfter ? 0 : chip.inset;
                    return (
                      <span
                        className="schedule-band"
                        key={band.key}
                        data-event-key={band.key}
                        data-continues-before={
                          band.continuesBefore || undefined
                        }
                        data-continues-after={band.continuesAfter || undefined}
                        style={{
                          ...chipLine,
                          top: layout.cellTop + band.line * layout.lane,
                          insetInlineStart: start,
                          width: `calc(${band.span * 100}% - ${start + end}px)`,
                          ...scheduleColorStyle(band.color),
                        }}
                      >
                        <span className="schedule-title">{band.text}</span>
                        {band.time && (
                          <span
                            className="schedule-time"
                            style={{
                              width: timeRoom(layout.timeSlot),
                              marginInlineStart: timeRoom(chip.gap),
                            }}
                          >
                            {band.time}
                          </span>
                        )}
                      </span>
                    );
                  })}
                  {!!cell?.more && (
                    <span
                      className="schedule-more"
                      style={{
                        ...chipLine,
                        top: layout.cellTop + (maxLines - 1) * layout.lane,
                        insetInline: chip.inset + chip.pad,
                      }}
                    >
                      {cell.moreText}
                    </span>
                  )}
                  <span
                    className="schedule-day"
                    style={{
                      top: layout.dayInset,
                      insetInlineStart: `calc(50% - ${layout.day / 2}px)`,
                      width: layout.day,
                      height: layout.day,
                    }}
                  >
                    {cell?.day ?? date.day}
                  </span>
                </CalendarCell>
              );
            }}
          </CalendarGridBody>
        </CalendarGrid>
      </Calendar>
      {picked && listedRow && (
        <CalendarRunContext.Provider
          value={{
            ...context,
            open: (row) => {
              setOpened({ day: picked, key: row.key });
              context.open(row);
            },
          }}
        >
          {dayList(picked, anchor, () => {
            setPicked(undefined);
            setOpened(undefined);
          })}
        </CalendarRunContext.Provider>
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
  const context = useContext(CalendarRunContext);
  if (!context) return null;
  const { scene } = context;
  const { layout } = scene;
  return (
    <EventCalendarViewBox
      {...base}
      style={
        {
          ...style,
          "--schedule-weeks": scene.month?.weeks.length,
          "--schedule-head": layout.head + "px",
          "--schedule-cell-min":
            eventCalendarCellMin(layout, scene.maxLines) + "px",
          fontSize: layout.font,
          lineHeight: layout.line + "px",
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
            layout={layout}
            allDay={scene.words.allDay}
            open={context.open}
            create={context.create}
            drag={context.drag}
          />
          {scene.input.showAgenda && <EventList scene={scene} />}
        </div>
      ) : eventCalendarIsList(scene.view) ? (
        <EventList scene={scene} />
      ) : (
        <Month {...context} />
      )}
    </EventCalendarViewBox>
  );
}
