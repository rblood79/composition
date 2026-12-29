// ADR-353 Phase 2 — delegated DOM bindings of the `schedule` family (eventcalendar · eventcalendarview · eventcalendarevent · timeline · timelineitem).
// Moved out of `delegatedDom.runtime.ts` unchanged: a document installs only the families its types use
// (`domFamilies.ts`), Builder · Preview install all of them (`domFullInstall.ts`).
import { eventCalendarParts } from "../eventCalendarSource";
import { catalogPartSource } from "../../document/originFork";
import { EVENT_EDITOR_TEMPLATE } from "../../document/dialogIdentity";
import { catalogTimelineChromeDom } from "../timeline";
import {
  Timeline,
  TimelineItem,
  type TimelineItemChrome,
  TimelineItemChromeContext,
  type TimelineItemProps,
} from "../../../components/Timeline";
import { createElement, Fragment } from "react";
import { chunkLazy } from "../../../chunk/chunkLazy";
import {
  catalogEmptyState,
  children,
  groupTypeOf,
  marker,
  renderAll,
  str,
} from "../delegatedDom.base";
import { isScheduleEditor } from "../scheduleDialogSurface";
import {
  LazyRootHost,
  chrome,
  chromeData,
  isEmptyStateChild,
  partDerived,
  type DelegatedDomBinding,
} from "../delegatedDom.runtime";

const EventCalendarRoot = chunkLazy(() =>
  import("../eventCalendar.components").then((m) => ({
    default: m.EventCalendarRoot,
  })),
);

const EventCalendarView = chunkLazy(() =>
  import("../eventCalendar.components").then((m) => ({
    default: m.EventCalendarView,
  })),
);

export const DELEGATED_SCHEDULE: Record<string, DelegatedDomBinding> = {
  eventcalendar: {
    watchesChildren: (node, root) => [
      ...[
        ...eventCalendarParts(
          node,
          (id) => root.domInputs.get(id),
          groupTypeOf(root),
        ),
      ]
        .filter(
          (part) =>
            part.ruleId === "EventCalendarView" ||
            // (its view controls — period Select · display toggle · 「Resources」, 2026-12-08)
            (part.ruleId === "Select" && part.props.slot === "view") ||
            (part.ruleId === "ToggleButtonGroup" &&
              part.props.slot === "display") ||
            (part.ruleId === "ToggleButton" && part.props.slot === "resources"),
        )
        .map((part) => part.id),
      // 저장한 Open은 첫 투영 때 대상을 기다린다. 숨겨진 Modal도 대상 도착을 구독한다.
      ...node.children.filter(
        (id) => root.domInputs.get(id)?.ruleId === "Modal",
      ),
    ],
    render: (input) => {
      const { key, ...base } = marker(input);
      const parts = children(input);
      const editorSurface = parts.find((child) =>
        isScheduleEditor(input.root, child, `${EVENT_EDITOR_TEMPLATE}__body`),
      );
      const daySurface = parts.find((child) => {
        if (child.ruleId !== "Popover") return false;
        const body = input.root.domInputs.get(child.children[0]!);
        return (
          !!body &&
          catalogPartSource(
            input.root.runtime.graph.library,
            body.sourceId,
          ).endsWith("__day-list-dialog")
        );
      });
      // 일정 레코드는 View의 날짜·목록 모델이 소비한다. 빈 DOM 구독을 행마다 만들지 않는다.
      const drawn = renderAll(
        input,
        parts.filter(
          (child) =>
            child.ruleId !== "EventCalendarEvent" &&
            child !== daySurface &&
            child !== editorSurface,
        ),
      );
      return createElement(LazyRootHost, {
        key,
        draw: (given) =>
          createElement(
            EventCalendarRoot,
            {
              ...base,
              ...chrome(input, "EventCalendar"),
              style: input.style,
              input,
              daySurface,
              editorSurface,
              ...given,
            },
            ...drawn,
          ),
      });
    },
  },
  eventcalendarview: {
    render: (input) => {
      const { key, ...base } = marker(input);
      return createElement(LazyRootHost, {
        key,
        draw: (given) =>
          createElement(EventCalendarView, {
            ...base,
            ...chrome(input, "EventCalendarView"),
            style: input.style,
            ...given,
          }),
      });
    },
  },
  eventcalendarevent: { render: () => createElement(Fragment) },
  // ADR-323 Phase 2 — a Timeline: an ordered list (`ol > li`, no RAC part — no interaction, no D1
  //  exception). ADR-335 Phase 0: drawn by the RAC-shaped `components/Timeline.tsx`; here the
  //  record → props only. An item's marker · connector place and paint (`catalogTimelineChromeDom` —
  //  the anchors · TokenRefs the Canvas draws its shapes from) reach the item through its chrome
  //  context. They carry no text and take no press (`pointer-events: none`).
  timeline: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const derived = input.node.derivedProps;
      const dataProps = chromeData(input, "Timeline");
      // (Each item's marker · connector by its record id — the item calls it with its props as it
      //  renders, so the record is read then: an item re-renders alone when only its record
      //  changes, and a lookup filled at the list's render would keep its first status.)
      const items = children(input).filter(
        (child) => !isEmptyStateChild(child, input.root),
      );
      const chromeOf = (item: TimelineItemProps) => {
        const derived = partDerived(input, item);
        const drawn = catalogTimelineChromeDom(derived);
        return drawn
          ? {
              status: str(
                derived?._timelineItemStatus,
              ) as TimelineItemChrome["status"],
              marker: drawn.marker,
              connector: drawn.connector,
            }
          : undefined;
      };
      return createElement(
        Timeline,
        {
          key,
          ...markerProps,
          ...dataProps,
          orientation:
            derived?._timelineOrientation === "horizontal"
              ? "horizontal"
              : "vertical",
          style: input.style,
          // (ADR-335 — its empty state child, drawn while it has no items: the list is then a
          //  `div`. The items are the other children.)
          ...catalogEmptyState(input),
        },
        ...(items.length
          ? [
              createElement(
                TimelineItemChromeContext.Provider,
                { value: chromeOf },
                ...renderAll(input, items),
              ),
            ]
          : []),
      );
    },
  },
  timelineitem: {
    render: (input) => {
      const { key, ...markerProps } = marker(input);
      const dataProps = chromeData(input, "TimelineItem");
      return createElement(
        TimelineItem,
        { key, ...markerProps, ...dataProps, style: input.style },
        ...renderAll(input),
      );
    },
  },
};
