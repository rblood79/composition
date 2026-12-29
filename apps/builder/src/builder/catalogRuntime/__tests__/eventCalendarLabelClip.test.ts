/**
 * 2026-12-30 — which of an EventCalendar's labels are cut at their own box: those whose element clips
 * in the DOM (`rule/eventCalendar.ts` `clipped` — an event chip's title). The weekday names and the
 * day numbers run over, as the table's heads do. The converter dropped the shapes' `overflow`, and a
 * long title was drawn over its chip's end (「프로젝트 시작」 in a narrow calendar).
 */
import { describe, expect, it } from "vitest";
import type { Shape } from "@composition/rendering";
import { EVENT_CALENDAR_VIEW_RULE } from "../../../../../../packages/shared/src/catalog/rule/eventCalendar";
import type { CatalogConsumerNode } from "../../../../../../packages/shared/src/catalog/runtime/compositionRoot";
import type { SkiaNodeData } from "../../workspace/canvas/skia/nodeRendererTypes";
import { specShapesToSkia } from "../../workspace/canvas/skia/specShapeConverter";
import { eventCalendarShapes } from "../eventCalendarShapes";

const texts = (shapes: Shape[], width: number, height: number) =>
  (specShapesToSkia(shapes, "light", width, height).children ?? []).flatMap(
    (child: SkiaNodeData) => (child.text ? [child.text] : []),
  );

describe("an EventCalendar's labels", () => {
  it("an event's title is cut at its box; a weekday and a day number are not", () => {
    const node = {
      id: "view",
      ruleId: "EventCalendarView",
      derivedProps: {
        _eventCalendarView: JSON.stringify({
          props: {
            defaultDate: "2026-11-23",
            timeZone: "UTC",
            locale: "en-US",
          },
          rows: [{ key: "a", label: "Project start", start: "2026-11-24" }],
          view: "month",
        }),
      },
    } as unknown as CatalogConsumerNode;
    const size = { width: 210, height: 480 };
    const drawn = texts(
      eventCalendarShapes(
        {
          node,
          type: "EventCalendarView",
          rule: EVENT_CALENDAR_VIEW_RULE,
          authoredVisual: {},
          rect: size,
        },
        "Pretendard",
        () => "#000000",
      ),
      size.width,
      size.height,
    );
    const of = (content: string) =>
      drawn.find((text) => text.content === content)!;
    expect(of("Project start").clipBand).toBe(0);
    expect(of("Sun").clipBand).toBeUndefined();
    expect(of("24").clipBand).toBeUndefined();
  });
});
