import { GANTT_METRICS as metrics } from "../rule/tableTimeline";
import { Select, SelectValue } from "react-aria-components/Select";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import {
  Calendar,
  CalendarGrid,
  CalendarCell,
} from "react-aria-components/Calendar";
import { useState } from "react";
import { parseDate, parseDateTime } from "@internationalized/date";
import { Button } from "react-aria-components/Button";
import { Modal } from "react-aria-components/Modal";
import { DialogTrigger, Dialog } from "react-aria-components/Dialog";
import { Heading } from "react-aria-components/Heading";
import { Form } from "react-aria-components/Form";
import { TextField, Input } from "react-aria-components/TextField";
import { NumberField } from "react-aria-components/NumberField";
import { Label } from "react-aria-components/Label";
import { Menu, MenuItem, MenuTrigger } from "react-aria-components/Menu";
import { Popover } from "react-aria-components/Popover";
import { useCatalogLocalized } from "./localizedStrings";
import { ScheduleDateField } from "./scheduleDateField.components";
import {
  ganttPeriod,
  shiftTimelineWall,
  timelineDayText,
} from "./tableTimelineDates";
import {
  GANTT_FEATURES,
  TABLE_TIMELINE_SCALES,
  tableTimelineZoomStep,
  type TableTimelineState,
} from "./tableState";
import type {
  GanttDraft,
  GanttScene,
  ganttAccess,
} from "./tableTimelineEditing";

export const ganttWords = {
  en: {
    zoomControl: "Zoom controls",
    hints: "Creation hint",
    infinite: "Scroll into adjacent periods",
    inside: "Label inside bar",
    outside: "Label beside bar",
    auto: "Automatic label position",
    vertical: "Vertical grid lines",
    both: "Horizontal and vertical grid lines",
    none: "Hide grid lines",
    reset: "Reset view options",
    resource: "Resource",
    treeWidth: "Resize task pane",
    settings: "Time axis",
    summary: "Summary progress",
    dependencies: "Dependency arrows",
    baseline: "Planned dates",
    early: "Ahead of plan",
    late: "Behind plan",
    "on-time": "On time",
    indicators: "Off-screen indicators",
    labels: "Bar labels",
    grid: "Grid lines",
    pan: "Horizontal scroll",
    move: "Drag to move",
    resize: "Drag to resize",
    createSlot: "Create on track",
    checkboxes: "Row checkboxes",
    todayMarker: "Today marker",
    weekends: "Non-working days",
    reorder: "Reorder rows",

    day: "Day",
    week: "Week",
    month: "Month",
    quarter: "Quarter",
    year: "Year",
    plus: "Zoom in",
    minus: "Zoom out",
    today: "Today",
    prev: "Previous period",
    next: "Next period",
    create: "Create schedule",
    remove: "Delete schedule",
    edit: "Edit task",
    title: "Task",
    start: "Start",
    end: "End (exclusive)",
    progress: "Progress (%)",
    save: "Save",
    close: "Close",
    cancelled: "Cancelled",
    failed:
      "Could not save the task. Check the period and the writable fields.",
  },
  ko: {
    zoomControl: "확대·축소 조작",
    hints: "일정 추가 위치 표시",
    infinite: "인접 기간 스크롤",
    inside: "막대 안에 이름 표시",
    outside: "막대 옆에 이름 표시",
    auto: "막대 이름 위치 자동",
    vertical: "세로 격자선",
    both: "가로·세로 격자선",
    none: "격자선 숨기기",
    reset: "보기 옵션 초기화",
    resource: "리소스",
    treeWidth: "작업 목록 너비",
    settings: "시간축",
    summary: "요약 진행률",
    dependencies: "의존선",
    baseline: "계획 기간",
    early: "계획보다 빠름",
    late: "계획보다 늦음",
    "on-time": "계획대로",
    indicators: "화면 밖 일정 표시",
    labels: "막대 이름",
    grid: "격자선",
    pan: "가로 스크롤",
    move: "끌어서 이동",
    resize: "끌어서 기간 조절",
    createSlot: "행에서 일정 추가",
    checkboxes: "행 체크박스",
    todayMarker: "오늘 표시",
    weekends: "휴무일 표시",
    reorder: "행 순서 변경",

    day: "일",
    week: "주",
    month: "월",
    quarter: "분기",
    year: "년",
    plus: "확대",
    minus: "축소",
    today: "오늘",
    prev: "이전 기간",
    next: "다음 기간",
    create: "일정 추가",
    remove: "일정 삭제",
    edit: "작업 편집",
    title: "작업",
    start: "시작",
    end: "끝 (미포함)",
    progress: "진행률 (%)",
    save: "저장",
    close: "닫기",
    cancelled: "취소됨",
    failed: "작업을 저장할 수 없습니다. 기간과 필드의 편집 권한을 확인하세요.",
  },
};

export function TimelineMenu({
  scene,
  change,
}: {
  scene: GanttScene;
  change: (state: TableTimelineState) => void;
}) {
  const { view, duration, firstDay, todayDate, navigationDate } = scene;
  const text = useCatalogLocalized(ganttWords);
  const [openMenu, setOpenMenu] = useState<"scale" | "settings" | "calendar">();
  const toggleMenu = (menu: NonNullable<typeof openMenu>, open: boolean) =>
    setOpenMenu((current) =>
      open ? menu : current === menu ? undefined : current,
    );
  function select(id: React.Key) {
    setOpenMenu(undefined);
    if (id === "reset") {
      change({
        ...view,
        hidden: [],
        barLabel: "inside",
        timelineLines: "vertical",
      });
      return;
    }
    if (id === "inside" || id === "outside" || id === "auto") {
      change({
        ...view,
        barLabel: id,
        hidden: view.hidden?.filter((item) => item !== "labels"),
      });
      return;
    }
    if (id === "vertical" || id === "both" || id === "none") {
      change({
        ...view,
        timelineLines: id,
        hidden: view.hidden?.filter((item) => item !== "grid"),
      });
      return;
    }
    const feature = GANTT_FEATURES.find((key) => id === "toggle-" + key);
    if (feature) {
      const hidden = new Set(view.hidden);
      if (hidden.has(feature)) hidden.delete(feature);
      else hidden.add(feature);
      change({ ...view, hidden: [...hidden] });
      return;
    }
    if (id === "plus" || id === "minus") {
      const zoom = tableTimelineZoomStep(view.zoom, id === "plus" ? 1 : -1);
      change({
        ...view,
        zoom,
        offset:
          (view.offset ?? 0) + (duration * (1 / view.zoom - 1 / zoom)) / 2,
      });
    } else {
      const scale = TABLE_TIMELINE_SCALES.find((s) => s === id) ?? view.scale;
      let anchor = Date.parse(id === "today" ? todayDate : navigationDate);
      if (id === "prev" || id === "next")
        anchor = shiftTimelineWall(anchor, scale, id === "prev" ? -1 : 1);
      const period = ganttPeriod(scale, anchor, firstDay);
      change({
        ...view,
        offset: 0,
        scale,
        anchor: timelineDayText(anchor),
        start: timelineDayText(period.start),
        end: timelineDayText(period.end),
        zoom: view.zoom,
      });
    }
  }
  const buttonStyle = {
    height: 24,
    minHeight: 24,
    minWidth: metrics.navButton,
    width: metrics.navButton,
    flexShrink: 0,
    padding: "0 5px",
    background: "transparent",
    border: 0,
    color: "var(--fg)",
    fontSize: 12,
  };
  return (
    <>
      <Button
        style={{ ...buttonStyle, width: metrics.navToday }}
        onPress={() => select("today")}
      >
        {text.today}
      </Button>
      <MenuTrigger
        isOpen={openMenu === "scale"}
        onOpenChange={(open) => toggleMenu("scale", open)}
      >
        <Button
          style={{ ...buttonStyle, width: metrics.navScale }}
          aria-label={text[view.scale]}
        >
          {text[view.scale]} ▾
        </Button>
        <Popover>
          <Menu
            aria-label={text.settings}
            selectionMode="single"
            selectedKeys={[view.scale]}
            onAction={select}
          >
            {TABLE_TIMELINE_SCALES.map((scale) => (
              <MenuItem id={scale} key={scale}>
                {text[scale]}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
      <Button
        aria-label={text.prev}
        style={buttonStyle}
        onPress={() => select("prev")}
      >
        ‹
      </Button>
      <Button
        aria-label={text.next}
        style={buttonStyle}
        onPress={() => select("next")}
      >
        ›
      </Button>
      <DialogTrigger
        isOpen={openMenu === "calendar"}
        onOpenChange={(open) => toggleMenu("calendar", open)}
      >
        <Button
          style={{
            ...buttonStyle,
            flex: "1 0 64px",
            overflow: "hidden",
            whiteSpace: "nowrap",
          }}
        >
          {scene.periodLabel}
        </Button>
        <Popover>
          <Dialog aria-label={scene.periodLabel}>
            <Calendar
              aria-label={scene.periodLabel}
              value={parseDate(navigationDate)}
              onChange={(day) => {
                if (!day) return;
                const anchor = day.toString(),
                  period = ganttPeriod(
                    view.scale,
                    Date.parse(anchor),
                    firstDay,
                  );
                change({
                  ...view,
                  anchor,
                  start: timelineDayText(period.start),
                  end: timelineDayText(period.end),
                  offset: 0,
                });
                toggleMenu("calendar", false);
              }}
            >
              <header>
                <Button slot="previous" aria-label={text.prev}>
                  ‹
                </Button>
                <Heading />
                <Button slot="next" aria-label={text.next}>
                  ›
                </Button>
              </header>
              <CalendarGrid>
                {(date) => <CalendarCell date={date} />}
              </CalendarGrid>
            </Calendar>
          </Dialog>
        </Popover>
      </DialogTrigger>
      {!scene.hidden.has("zoomControl") && (
        <>
          <Button
            aria-label={text.minus}
            style={buttonStyle}
            onPress={() => select("minus")}
          >
            −
          </Button>
          <Button
            aria-label={text.plus}
            style={buttonStyle}
            onPress={() => select("plus")}
          >
            +
          </Button>
        </>
      )}
      <MenuTrigger
        isOpen={openMenu === "settings"}
        onOpenChange={(open) => toggleMenu("settings", open)}
      >
        <Button
          aria-label={text.settings}
          style={{
            ...buttonStyle,
            padding: 0,
            lineHeight: 1,
          }}
        >
          ⋯
        </Button>
        <Popover>
          <Menu aria-label={text.settings} onAction={select}>
            {(
              [
                ...TABLE_TIMELINE_SCALES,
                "plus",
                "minus",
                "today",
                "prev",
                "next",
              ] as const
            ).map((id) => (
              <MenuItem key={id} id={id}>
                {text[id]}
              </MenuItem>
            ))}
            {(
              [
                "inside",
                "outside",
                "auto",
                "vertical",
                "both",
                "none",
                "reset",
              ] as const
            ).map((key) => (
              <MenuItem key={key} id={key}>
                {key === view.barLabel || key === view.timelineLines
                  ? "✓ "
                  : ""}
                {text[key]}
              </MenuItem>
            ))}
            {GANTT_FEATURES.filter((key) => key !== "grid").map((key) => (
              <MenuItem key={"toggle-" + key} id={"toggle-" + key}>
                {scene.hidden.has(key) ? "○ " : "✓ "}
                {
                  text[
                    key === "create"
                      ? "createSlot"
                      : key === "today"
                        ? "todayMarker"
                        : key
                  ]
                }
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
    </>
  );
}

export function GanttTaskDialog({
  initial,
  remove,
  resources,
  access,
  save,
  close,
}: {
  initial: GanttDraft;
  remove?: () => boolean;
  resources?: readonly { key: string; label: string }[];
  access: ReturnType<typeof ganttAccess>;
  save: (value: GanttDraft) => boolean;
  close: () => void;
}) {
  const text = useCatalogLocalized(ganttWords);
  const [draft, set] = useState(initial),
    [failed, report] = useState(false);
  const editable = Object.values(access).some(Boolean);
  return (
    <Modal
      isOpen
      isDismissable
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <Dialog aria-label={initial.title}>
        <Heading slot="title">{editable ? text.edit : initial.title}</Heading>
        <Form
          onSubmit={(e) => {
            e.preventDefault();
            if (save(draft)) close();
            else report(true);
          }}
        >
          <TextField
            value={draft.title}
            isReadOnly={!access.title}
            onChange={(title) => set({ ...draft, title })}
          >
            <Label>{text.title}</Label>
            <Input />
          </TextField>
          {(["start", "end"] as const).map((key) => {
            const day = (draft[key] || draft.start).length === 10;
            const value = draft[key]
              ? day
                ? parseDate(draft[key])
                : parseDateTime(draft[key])
              : null;
            return (
              <ScheduleDateField
                key={key}
                label={text[key]}
                value={value}
                isRequired={key === "start"}
                day={day}
                isReadOnly={!access[key]}
                onChange={(v) => set({ ...draft, [key]: v })}
              />
            );
          })}
          {access.resource && resources?.length ? (
            <Select
              value={draft.resource ?? null}
              onChange={(key) => {
                if (typeof key === "string") set({ ...draft, resource: key });
              }}
            >
              <Label>{text.resource}</Label>
              <Button>
                <SelectValue />
              </Button>
              <Popover>
                <ListBox>
                  {resources.map((resource) => (
                    <ListBoxItem key={resource.key} id={resource.key}>
                      {resource.label}
                    </ListBoxItem>
                  ))}
                </ListBox>
              </Popover>
            </Select>
          ) : null}
          <NumberField
            value={draft.progress}
            minValue={0}
            maxValue={100}
            isReadOnly={!access.progress}
            onChange={(progress) => set({ ...draft, progress })}
          >
            <Label>{text.progress}</Label>
            <Input />
          </NumberField>
          {failed && <p>{text.failed}</p>}
          {editable && <Button type="submit">{text.save}</Button>}
          {remove && (
            <Button onPress={() => (remove() ? close() : report(true))}>
              {text.remove}
            </Button>
          )}
          <Button onPress={close}>{text.close}</Button>
        </Form>
      </Dialog>
    </Modal>
  );
}
