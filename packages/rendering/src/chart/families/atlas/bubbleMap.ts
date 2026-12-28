/**
 * ADR-352 Phase 6 — Bubble Map: 원의 넓이가 값에 비례한다 (반지름 ∝ √값). 값 0 은 그릴 넓이가 없어 표에만 있고, 음수는 빼고
 * 알린다. 큰 원부터 그려 작은 원이 위에 온다. 겹친 원은 포인터에 가장 가까운 중심이 맞는다 (같으면 행 순서).
 */
import { r2 } from "../../scales";
import type { ChartTarget, Mark } from "../../types";
import {
  hiddenEmptyScene,
  invalidScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import { fieldKey } from "../fields";
import { markerLabels } from "../geo/labels";
import {
  areaRadius,
  BUBBLE_OPACITY,
  coordinate,
  largestRadius,
  readGroups,
  readSpots,
  sizeLegend,
  fewer,
  largestOf,
  spotLift,
  spotMark,
  spotTitle,
} from "./common";
import {
  flatProjectionOf,
  flatView,
  graticuleMark,
  inPlot,
  landMark,
  placeOf,
} from "./flat";
import { flatCountries } from "./world";

function layoutBubbles(given: CategoryContext) {
  const { props } = given;
  const spots = readSpots(given);
  const groups = readGroups(given);
  const shown = fewer(
    given,
    spots.filter((spot) => !groups.hidden(spot.group)),
  );
  // (숨긴 그룹이 있어도 남은 원의 크기는 그대로다.)
  const max = largestOf(spots.map((spot) => spot.size));
  const largest = largestRadius(given, groups.legend.ctx.frame.outer, 0.06, 30);
  const sized = sizeLegend(
    groups.legend.ctx,
    max,
    largest,
    fieldKey(props.sizeField) ?? "",
    groups.grouped,
  );
  const view = flatView(
    props,
    sized.ctx.frame.outer,
    shown.map((spot) => spot.at),
  );
  return { spots, groups, shown, max, largest, sized, ctx: sized.ctx, view };
}

export const bubbleMapView = (ctx: CategoryContext) => layoutBubbles(ctx).view;

export function bubbleMapScene(given: CategoryContext) {
  const { props } = given;
  if (fieldKey(props.sizeField) === null) return invalidScene(given);
  if (given.frame.outer.w <= 0 || given.frame.outer.h <= 0)
    return noDataScene(given);
  const { spots, groups, shown, max, largest, sized, ctx, view } =
    layoutBubbles(given);
  if (spots.length === 0) return noDataScene(given);
  if (shown.length === 0)
    return {
      ...hiddenEmptyScene(ctx, []),
      legend: groups.legend.legend,
    };
  const { outer, fontSize } = ctx.frame;
  const radius = areaRadius(largest, max);
  const drawn = shown.map((spot) => {
    const [x, y] = placeOf(view, ...spot.at);
    return { spot, x, y, r: radius(spot.size!), seen: inPlot(outer, x, y) };
  });
  const marks: Mark[] = [
    ...graticuleMark(view, props.graticule),
    ...landMark(view, flatCountries(flatProjectionOf(props))),
  ];
  const visible = drawn.filter((own) => own.seen && own.r > 0);
  for (const { spot, x, y, r } of [...visible].sort((a, b) => b.r - a.r))
    marks.push({
      ...spotMark(
        `spot-${spot.row}`,
        x,
        y,
        r,
        groups.color(spot.group),
        BUBBLE_OPACITY,
        1,
      ),
      clip: { ...outer },
    });
  if (props.showValueLabels)
    marks.push(
      ...markerLabels(
        visible.map(({ spot, x, y, r }) => ({
          x,
          y,
          r,
          label: spot.label,
          stay: [`spot-${spot.row}`],
        })),
        outer,
        fontSize,
      ),
    );
  const targets = (props.everyTarget ? drawn : visible).map(
    ({ spot, x, y, r }): ChartTarget => ({
      id: `spot-${spot.row}`,
      x: r2(x),
      y: r2(y),
      reach: r2(r + 4),
      ...spotLift(
        ctx,
        `spot-${spot.row}`,
        x,
        y,
        r,
        groups.color(spot.group),
        0.9,
        1,
      ),
      rows: [spot.row],
      title: spotTitle(spot),
      entries: [
        {
          label: "Value",
          text: ctx.input.formatValue(spot.size!),
          series: groups.color(spot.group),
        },
        ...(groups.grouped
          ? [{ label: "Group", text: groups.lookup.nameOf(spot.group) }]
          : []),
        { label: "Longitude", text: coordinate(spot.at[0]) },
        { label: "Latitude", text: coordinate(spot.at[1]) },
      ],
    }),
  );
  return sceneOf(ctx, {
    marks: [...marks, ...sized.marks],
    legend: groups.legend.legend,
    targets,
  });
}
