/**
 * ADR-352 Phase 6 — Globe: 구의 정사영과 지점 표식. 처음 가운데는 `centerLongitude` · `centerLatitude`, 방문자가 돌리면
 * `visit.turn`. 뒤쪽의 표식은 그리지도 가리키지도 않는다 (표에는 있다). 남극까지 그린다.
 */
import { circleShape } from "../../marks/dots";
import { r2 } from "../../scales";
import type { ChartProps, ChartTarget, Mark, Rect } from "../../types";
import {
  hiddenEmptyScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import { fieldKey, numberOption } from "../fields";
import { markerLabels } from "../geo/labels";
import { worldCountries } from "../geo/world";
import type { ChartTurn } from "../types";
import {
  areaRadius,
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
import { BORDER, type LonLat } from "./flat";
import {
  drawGlobeCountry,
  frontRuns,
  globePoint,
  globeView,
  type GlobeView,
} from "./sphere";

const LAND_OPACITY = 0.45;
const SEA_OPACITY = 0.15;

export const turnOf = (
  props: Pick<ChartProps, "visit" | "centerLongitude" | "centerLatitude">,
): ChartTurn => {
  const turn = props.visit?.turn;
  const longitude = numberOption(turn?.longitude ?? props.centerLongitude, 0);
  return {
    longitude: ((((longitude + 180) % 360) + 360) % 360) - 180,
    latitude: numberOption(turn?.latitude ?? props.centerLatitude, 0, -90, 90),
  };
};

const viewIn = (props: ChartProps, box: Rect): GlobeView => {
  const { longitude, latitude } = turnOf(props);
  return globeView(
    longitude,
    latitude,
    box.x + box.w / 2,
    box.y + box.h / 2,
    Math.max(0, Math.min(box.w, box.h) / 2 - 1),
  );
};

function layoutGlobe(given: CategoryContext) {
  const { props } = given;
  const spots = readSpots(given);
  const groups = readGroups(given);
  const max = largestOf(spots.map((spot) => spot.size));
  const largest = largestRadius(
    given,
    groups.legend.ctx.frame.outer,
    0.035,
    16,
  );
  const sized = sizeLegend(
    groups.legend.ctx,
    max,
    largest,
    fieldKey(props.sizeField) ?? "",
    groups.grouped,
  );
  return {
    spots,
    groups,
    max,
    largest,
    sized,
    ctx: sized.ctx,
    view: viewIn(props, sized.ctx.frame.outer),
  };
}

export const globeSceneView = (ctx: CategoryContext) => layoutGlobe(ctx).view;

/** 끈 만큼 돌린 자리 — 가운데의 땅이 손을 따라간다. */
export function turnGlobe(view: GlobeView, dx: number, dy: number): ChartTurn {
  const degrees = 180 / Math.PI / Math.max(1, view.radius);
  return turnOf({
    visit: {
      turn: {
        longitude: view.longitude - dx * degrees,
        latitude: view.latitude + dy * degrees,
      },
    },
  });
}

export function globeScene(given: CategoryContext) {
  const { props } = given;
  if (given.frame.outer.w <= 0 || given.frame.outer.h <= 0)
    return noDataScene(given);
  const { spots, groups, max, largest, sized, ctx, view } = layoutGlobe(given);
  if (spots.length === 0) return noDataScene(given);
  const shown = fewer(
    given,
    spots.filter((spot) => !groups.hidden(spot.group)),
  );
  if (shown.length === 0)
    return { ...hiddenEmptyScene(ctx, []), legend: groups.legend.legend };
  const { outer, fontSize } = ctx.frame;
  const disc = {
    ...circleShape(view.x, view.y, view.radius),
  };
  const marks: Mark[] = [
    { kind: "path", ...disc, fillSeries: 0, fillOpacity: SEA_OPACITY },
  ];
  const step = Number(props.graticule);
  if (step > 0) {
    const lines: LonLat[][] = [];
    const every = Array.from({ length: 73 }, (_, i) => i * 5 - 180);
    for (let lon = -180; lon < 180; lon += step)
      lines.push(every.filter((v) => Math.abs(v) <= 90).map((v) => [lon, v]));
    for (let lat = step - 90; lat < 90; lat += step)
      lines.push(every.map((v) => [v, lat]));
    const d = lines
      .flatMap((line) => frontRuns(view, line))
      .map((run) =>
        run.map(([x, y], i) => `${i ? "L" : "M"}${r2(x)} ${r2(y)}`).join(""),
      )
      .join("");
    if (d !== "")
      marks.push({
        kind: "path",
        d,
        bbox: disc.bbox,
        role: "grid",
        strokeWidth: 0.75,
      });
  }
  const land = worldCountries()
    .map((_, i) => drawGlobeCountry(view, i)?.d ?? "")
    .join("");
  if (land !== "")
    marks.push({
      kind: "path",
      d: land,
      bbox: disc.bbox,
      fillRule: "evenodd",
      fillSeries: 0,
      fillOpacity: LAND_OPACITY,
      ...BORDER,
    });
  const area = areaRadius(largest, max);
  const plain = numberOption(props.dotRadius, 4, 1, 40);
  const drawn = shown.map((spot) => ({
    spot,
    ...globePoint(view, spot.at),
    r: spot.size === undefined ? plain : area(spot.size),
  }));
  const visible = drawn.filter((own) => own.depth >= 0 && own.r > 0);
  for (const { spot, x, y, r } of [...visible].sort((a, b) => b.r - a.r))
    marks.push(
      spotMark(`spot-${spot.row}`, x, y, r, groups.color(spot.group), 1, 1.5),
    );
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
        1,
        1.5,
      ),
      rows: [spot.row],
      title: spotTitle(spot),
      entries: [
        ...(spot.size !== undefined
          ? [
              {
                label: "Value",
                text: ctx.input.formatValue(spot.size),
                series: groups.color(spot.group),
              },
            ]
          : []),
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
