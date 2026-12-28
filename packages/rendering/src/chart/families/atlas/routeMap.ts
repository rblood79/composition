/**
 * ADR-352 Phase 6 — Route Map: 행 하나 = 두 지점을 잇는 대권 하나 (`greatCircle.ts`). 날짜변경선에서 둘로 갈려도 대상은
 * 하나다. 선의 폭은 가중치에 비례하고 (가장 큰 값 = `sizeRange` 의 큰 쪽, 작은 쪽보다 가늘지 않다), 출발지와 도착지가 같으면
 * 정지점이다. 지점은 이름이 아니라 좌표로 합친다.
 */
import { chartEmphasisOn } from "../../hoverKinds";
import { circlePath, circleShape } from "../../marks/dots";
import { r2 } from "../../scales";
import type { ChartTarget, Mark, PathMark } from "../../types";
import {
  hiddenEmptyScene,
  noDataScene,
  sceneOf,
  type CategoryContext,
} from "../category/common";
import {
  fieldKey,
  numberList,
  numberOption,
  readLabel,
  readNumber,
} from "../fields";
import { markerLabels } from "../geo/labels";
import {
  coordinate,
  excludedRows,
  fewer,
  largestOf,
  readGroups,
  validLonLat,
} from "./common";
import {
  BORDER,
  flatProjectionOf,
  flatView,
  graticuleMark,
  inPlot,
  landMark,
  placeOf,
  type LonLat,
} from "./flat";
import { greatCircleRuns } from "./greatCircle";
import { flatCountries } from "./world";

interface Leg {
  row: number;
  from: LonLat;
  to: LonLat;
  names: readonly [string, string];
  weight?: number;
  group: string;
}

const spell = ([lon, lat]: LonLat) => `${coordinate(lat)}, ${coordinate(lon)}`;

function readLegs(ctx: CategoryContext): Leg[] {
  const { props, rows } = ctx;
  const keys = [
    props.dimension,
    props.metric,
    props.longitudeField,
    props.latitudeField,
  ].map((ref) => fieldKey(ref));
  const weightKey = fieldKey(props.sizeField);
  const groupKey = fieldKey(props.color);
  const nameKeys = [props.sourceField, props.targetField].map((ref) =>
    fieldKey(ref),
  );
  let off = 0;
  let below = 0;
  const legs = rows.flatMap((row, i): Leg[] => {
    const [a, b, c, d] = keys.map((key) => readNumber(row, key)) as [
      number,
      number,
      number,
      number,
    ];
    if (!validLonLat(a, b) || !validLonLat(c, d)) {
      off++;
      return [];
    }
    const weight = weightKey === null ? NaN : readNumber(row, weightKey);
    if (weight < 0) {
      below++;
      return [];
    }
    const name = (key: string | null | undefined, at: LonLat) =>
      (key ? readLabel(row, key) : "") || spell(at);
    return [
      {
        row: i,
        from: [a, b],
        to: [c, d],
        names: [name(nameKeys[0], [a, b]), name(nameKeys[1], [c, d])],
        ...(Number.isFinite(weight) ? { weight } : {}),
        group: groupKey === null ? "" : readLabel(row, groupKey),
      },
    ];
  });
  excludedRows(ctx, off, "have no longitude · latitude in range");
  excludedRows(ctx, below, "have a weight below 0");
  return legs;
}

function layoutRoutes(given: CategoryContext) {
  const { props } = given;
  const legs = readLegs(given);
  const groups = readGroups(given);
  const shown = fewer(
    given,
    legs.filter((leg) => !groups.hidden(leg.group)),
  );
  const { ctx } = groups.legend;
  // 데이터에 맞출 때는 휘어 오르는 길까지 든다.
  const points =
    props.mapRegion === "data"
      ? shown.flatMap((leg): LonLat[] => [
          leg.from,
          leg.to,
          ...greatCircleRuns(leg.from, leg.to, (lon, lat) => [lon, lat]).flat(),
        ])
      : [];
  const view = flatView(props, ctx.frame.outer, points);
  return { legs, groups, shown, ctx, view };
}

export const routeMapView = (ctx: CategoryContext) => layoutRoutes(ctx).view;
/** 대상 (`route-<행>`) 의 두 끝. */
export function routeEnds(
  ctx: CategoryContext,
  id: string,
): readonly [LonLat, LonLat] | undefined {
  const leg = readLegs(ctx).find((own) => `route-${own.row}` === id);
  return leg && [leg.from, leg.to];
}

/** 가리킨 길이 굵어지는 폭 px (참조 `route-map-default`). */
const LIFT = 1.5;

export function routeMapScene(given: CategoryContext) {
  const { props } = given;
  if (given.frame.outer.w <= 0 || given.frame.outer.h <= 0)
    return noDataScene(given);
  const { legs, groups, shown, ctx, view } = layoutRoutes(given);
  if (legs.length === 0) return noDataScene(given);
  if (shown.length === 0)
    return { ...hiddenEmptyScene(ctx, []), legend: groups.legend.legend };
  const { outer, fontSize } = ctx.frame;
  const range = numberList(props.sizeRange);
  const thick = Math.min(40, Math.max(0.5, range.at(-1) ?? 5));
  const thin = Math.min(thick, Math.max(0.5, range.length > 1 ? range[0]! : 1));
  const max = largestOf(legs.map((leg) => leg.weight));
  const radius = numberOption(props.dotRadius, 2.5, 1, 40);
  const place = (lon: number, lat: number) => placeOf(view, lon, lat);
  const marks: Mark[] = [
    ...graticuleMark(view, props.graticule),
    ...landMark(view, flatCountries(flatProjectionOf(props))),
  ];
  const targets: ChartTarget[] = [];
  const stops = new Map<string, { at: LonLat; name: string; ids: string[] }>();
  const lines: { width: number; mark: PathMark }[] = [];
  const emphasis = chartEmphasisOn(props);
  for (const leg of shown) {
    const id = `route-${leg.row}`;
    [leg.from, leg.to].forEach((at, end) => {
      const key = at.join();
      const stop = stops.get(key);
      if (stop) stop.ids.push(id);
      else stops.set(key, { at, name: leg.names[end]!, ids: [id] });
    });
    const series = groups.color(leg.group);
    const still = leg.from.join() === leg.to.join();
    // (표는 길을 읽지 않는다 — 아주 큰 자리에서 휘는 길을 잘게 나누면 몇 초가 든다.)
    const runs = props.everyTarget
      ? []
      : greatCircleRuns(leg.from, leg.to, place);
    const width = r2(
      leg.weight === undefined || max === 0
        ? thin
        : Math.max(thin, (leg.weight / max) * thick),
    );
    const d = runs
      .map((run) =>
        run.map(([x, y], i) => `${i ? "L" : "M"}${r2(x)} ${r2(y)}`).join(""),
      )
      .join("");
    const longest = runs.reduce<[number, number][]>(
      (a, b) => (b.length > a.length ? b : a),
      [],
    );
    const middle =
      longest[Math.floor(longest.length / 2)] ?? place(...leg.from);
    const seen =
      runs.length === 0
        ? inPlot(outer, ...middle)
        : runs.some((run) => run.some(([x, y]) => inPlot(outer, x, y)));
    const mark: PathMark = {
      kind: "path",
      // (지점을 가리키면 그곳에 닿는 길이 남는다.)
      focus: [id, `place-${leg.from.join()}`, `place-${leg.to.join()}`],
      brighten: [id],
      d,
      bbox: { ...outer },
      strokeSeries: series,
      strokeWidth: width,
      clip: { ...outer },
    };
    if (runs.length > 0) lines.push({ width, mark });
    if (!seen && !props.everyTarget) continue;
    targets.push({
      id,
      x: r2(middle[0]),
      y: r2(middle[1]),
      ...(runs.length > 0
        ? { path: d, stroke: Math.max(8, width + 4), strokeWidth: width }
        : { reach: r2(radius + 6) }),
      // (가리킨 길을 굵게 다시 긋는다 — 참조 `route-map-default`.)
      ...(emphasis && runs.length > 0
        ? { lift: [{ ...mark, strokeWidth: r2(width + LIFT) }] }
        : {}),
      rows: [leg.row],
      title: still ? leg.names[0] : `${leg.names[0]} → ${leg.names[1]}`,
      entries: [
        ...(leg.weight !== undefined
          ? [
              {
                label: "Value",
                text: ctx.input.formatValue(leg.weight),
                series,
              },
            ]
          : []),
        ...(groups.grouped
          ? [
              {
                label: "Group",
                text: groups.lookup.nameOf(leg.group),
                ...(leg.weight === undefined ? { series } : {}),
              },
            ]
          : []),
      ],
    });
  }
  // 굵은 길부터 — 가는 길이 묻히지 않는다.
  marks.push(...lines.sort((a, b) => b.width - a.width).map((own) => own.mark));
  const dots = [...stops.values()].flatMap((stop) => {
    const [x, y] = place(...stop.at);
    return inPlot(outer, x, y) ? [{ ...stop, x, y }] : [];
  });
  // 지점도 가리킨다 — 이름과 닿는 노선 수. 표는 노선만 싣는다.
  if (!props.everyTarget)
    for (const { x, y, ids, name, at } of dots)
      targets.push({
        id: `place-${at.join()}`,
        x: r2(x),
        y: r2(y),
        // (점 안에서는 지나는 선보다 먼저 맞는다.)
        path: circlePath(x, y, radius + 3),
        dotR: radius,
        // (고르는 것은 노선이라 key 가 없다.)
        rows: [],
        title: name,
        entries: [
          { label: "Routes", text: String(ids.length), paint: "neutral" },
        ],
      });
  // (지점의 점은 무엇을 가리켜도 남는다.)
  for (const { x, y, ids } of dots)
    marks.push({
      kind: "path",
      ...(props.selectionMode === "single" || props.selectionMode === "multiple"
        ? { selectTargets: ids }
        : {}),
      ...circleShape(x, y, radius),
      fillPaint: "neutral",
      ...BORDER,
      strokeWidth: 1.5,
    });
  if (props.showValueLabels)
    marks.push(
      ...markerLabels(
        // (길이 지점에서 뻗어 나가므로 이름은 그 위로 비켜 적는다.)
        dots.map(({ x, y, name }) => ({
          x,
          y: y - fontSize * 0.8,
          r: 0,
          label: name,
        })),
        outer,
        fontSize,
      ),
    );
  return sceneOf(ctx, { marks, legend: groups.legend.legend, targets });
}
