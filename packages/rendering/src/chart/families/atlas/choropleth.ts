/**
 * ADR-352 Phase 6 — Choropleth: 나라 하나 = 표식 하나, 색 = 값의 단계 (또는 상태). 지점 표식을 얹을 수 있다.
 *
 * - 나라 코드는 ISO 3166-1 숫자 코드를 세 자리로 맞춰 읽는다 (4 · "4" · "004" 는 같은 나라). 모르는 코드는 빼고 알린다.
 * - 같은 나라의 행이 여럿이면 `cellStat` 이 합계 · 평균일 때만 합친다. 아니면 첫 행을 쓰고 알린다.
 * - 값이 없는 나라는 `step-0` 이고 0 은 값의 단계 안에 있다 — 둘은 다른 색이다.
 * - 대상: 데이터가 있는 나라 (행 순서) → 나머지 나라 (이름만) → 표식. 표 (`everyTarget`) 에는 데이터가 있는 것만 있다.
 */
import { CHART_NO_DATA_TEXT } from "../../sceneStates";
import { chartEmphasisOn } from "../../hoverKinds";
import { r2 } from "../../scales";
import { chartRowKeys } from "../../selection";
import { markSelectTargets } from "../../selectionPaint";
import { chartSeriesItems, chartSeriesLookup } from "../../seriesItems";
import type { ChartRow, ChartTarget, Mark, PathMark } from "../../types";
import {
  invalidScene,
  noDataScene,
  sceneOf,
  seriesLegend,
  type CategoryContext,
  type FamilyLegendItem,
} from "../category/common";
import { fieldKey, numberOption, readLabel, readNumber } from "../fields";
import { markerLabels, pulseRing } from "../geo/labels";
import { chartLook } from "../registry";
import { stepScale, type StepScale } from "../steps";
import { circlePath } from "../../marks/dots";
import { coordinate, excludedRows, fewer, validLonLat } from "./common";
import {
  BORDER,
  drawCountry,
  flatProjectionOf,
  flatView,
  graticuleMark,
  inPlot,
  placeOf,
  type FlatView,
  type LonLat,
} from "./flat";
import { countryDots } from "./landDots";
import { shapeOf, shapePath } from "./shapes";
import { countryIndex, countryName, flatCountries, mainlandBox } from "./world";

interface CountryValue {
  code: string;
  rows: number[];
  value: number;
  status: string;
}
interface Marker {
  row: number;
  at: LonLat;
  status: string;
  label: string;
}

/** 세 자리 숫자 코드 — 숫자로 읽히지 않으면 적은 그대로 (모르는 코드가 된다). */
export function countryCode(value: unknown): string {
  const text = String(value ?? "").trim();
  return /^\d{1,3}$/.test(text) ? text.padStart(3, "0") : text;
}

function readChoropleth(ctx: CategoryContext) {
  const { props, rows, input } = ctx;
  const codeKey = fieldKey(props.dimension);
  const valueKey = fieldKey(props.metric);
  const statusKey = fieldKey(props.color);
  const lonKey = fieldKey(props.longitudeField);
  const latKey = fieldKey(props.latitudeField);
  const labelKey = fieldKey(props.labelField);
  const countries = new Map<number, CountryValue>();
  const markers: Marker[] = [];
  const unknown: string[] = [];
  const repeated: string[] = [];
  let empty = 0;
  rows.forEach((row, i) => {
    const status = statusKey === null ? "" : readLabel(row, statusKey);
    const lon = readNumber(row, lonKey);
    const lat = readNumber(row, latKey);
    const marked = validLonLat(lon, lat);
    if (marked)
      markers.push({
        row: i,
        at: [lon, lat],
        status,
        label: labelKey === null ? "" : readLabel(row, labelKey),
      });
    const code = codeKey === null ? "" : countryCode(row[codeKey]);
    if (code === "") {
      if (!marked) empty++;
      return;
    }
    const index = countryIndex(code);
    if (index === undefined) {
      unknown.push(code);
      return;
    }
    const own = countries.get(index);
    if (own) {
      own.rows.push(i);
      repeated.push(code);
    } else countries.set(index, { code, rows: [i], value: NaN, status });
  });
  const folds = props.cellStat === "sum" || props.cellStat === "mean";
  for (const own of countries.values()) {
    if (!folds) {
      own.value = readNumber(rows[own.rows[0]!]!, valueKey);
      continue;
    }
    const values = own.rows
      .map((r) => readNumber(rows[r]!, valueKey))
      .filter(Number.isFinite);
    const sum = values.reduce((a, b) => a + b, 0);
    own.value =
      values.length === 0
        ? NaN
        : props.cellStat === "mean"
          ? sum / values.length
          : sum;
  }
  if (unknown.length > 0)
    input.warning(
      "geo.unknownCountry",
      `${unknown.length} rows have a country code the map does not know`,
      [...new Set(unknown)].slice(0, 5).join(", "),
    );
  if (repeated.length > 0 && !folds)
    input.warning(
      "rows.duplicate",
      "countries repeat — the first row is shown (choose Sum or Mean)",
      [...new Set(repeated)].slice(0, 5).join(", "),
    );
  excludedRows(ctx, empty, "have no country code and no marker place");
  return { countries, markers, valueKey };
}

/** 그리기 전까지 — 장면과 방문자 조작이 같은 자리를 쓴다. */
function layoutChoropleth(given: CategoryContext) {
  const { props, rows } = given;
  const data = readChoropleth(given);
  const { countries, markers } = data;
  const valued = [...countries.values()].filter((c) =>
    Number.isFinite(c.value),
  );
  const steps: StepScale | null =
    valued.length > 0
      ? stepScale(
          props,
          valued.map((c) => c.value),
        )
      : null;
  // 상태 — 처음 나온 순서의 팔레트 색 (`chartSeriesItems` 가 이 종류를 읽으면 작성한 이름 · 색까지).
  const statuses = [
    ...new Set(
      [...countries.values(), ...markers]
        .map((own) => own.status)
        .filter((status) => status !== ""),
    ),
  ];
  const palette = Math.max(1, given.metrics.seriesCount);
  const lookup = chartSeriesLookup(chartSeriesItems(props, rows, palette));
  const colorOf = (status: string) =>
    lookup.get(status)?.seriesIndex ??
    Math.max(0, statuses.indexOf(status)) % palette;
  const showStatus = !steps || markers.some((m) => m.status !== "");
  const items: FamilyLegendItem[] = [
    ...(steps ? steps.legend(given.input.formatValue) : []),
    ...(showStatus
      ? statuses.map((status, i) => ({
          label: lookup.nameOf(status),
          seriesIndex: colorOf(status),
          // (단계 번호와 겹치지 않는 자리.)
          focusKey: 100 + i,
        }))
      : []),
  ];
  const { legend, ctx } = seriesLegend(given, items);
  const view = flatView(props, ctx.frame.outer, [
    ...markers.map((m) => m.at),
    ...(props.mapRegion === "data"
      ? [...countries.keys()].flatMap((index): LonLat[] => {
          const box = mainlandBox(index);
          return [
            [box.x0, box.y0],
            [box.x1, box.y1],
          ];
        })
      : []),
  ]);
  return { ...data, steps, statuses, colorOf, lookup, legend, ctx, view };
}

export const choroplethView = (ctx: CategoryContext): FlatView =>
  layoutChoropleth(ctx).view;

/** 값도 상태도 없는 지도의 나라 · 표식을 얹은 바탕 나라의 칠. */
const PLAIN_OPACITY = 0.45;
/** 나라 칠의 불투명도 — 가리킨 나라는 꽉 찬 색으로 다시 그린다 (참조 `choropleth-default`). */
const FILL_OPACITY = 0.85;

export function choroplethScene(given: CategoryContext) {
  const { props, rows } = given;
  if (
    fieldKey(props.dimension) === null &&
    fieldKey(props.longitudeField) === null
  )
    return invalidScene(given);
  if (rows.length === 0 || given.frame.outer.w <= 0 || given.frame.outer.h <= 0)
    return noDataScene(given);
  const {
    countries,
    markers,
    valueKey,
    steps,
    statuses,
    colorOf,
    lookup,
    legend,
    ctx,
    view,
  } = layoutChoropleth(given);
  const { outer, fontSize } = ctx.frame;
  if (countries.size + markers.length === 0) return noDataScene(given);
  const striped = new Set(props.stripedSeries ?? []);
  // 값 · 상태를 하나라도 읽은 지도에서만 「없음」 이 뜻을 갖는다.
  const told = steps !== null || [...countries.values()].some((c) => c.status);
  const markerIds = markers.map((m) => `marker-${m.row}`);
  const emphasis = chartEmphasisOn(props);
  const marks: Mark[] = [
    ...(chartLook()?.plotPatternMarks(props, outer) ?? []),
    ...graticuleMark(view, props.graticule),
  ];
  const targets: ChartTarget[] = [];
  const rest: { name: string; target: ChartTarget }[] = [];
  const byIndex = new Map<number, ChartTarget>();

  const paintOf = (own: CountryValue | undefined) => {
    if (own && steps && Number.isFinite(own.value)) {
      const step = steps.stepOf(own.value);
      return {
        fillPaint: steps.paint(step),
        fillOpacity: FILL_OPACITY,
        legendKey: step,
      };
    }
    if (own && own.status !== "" && !steps)
      return {
        fillSeries: colorOf(own.status),
        fillOpacity: FILL_OPACITY,
        legendKey: 100 + statuses.indexOf(own.status),
      };
    return told
      ? { fillPaint: "step-0" as const, fillOpacity: FILL_OPACITY }
      : { fillSeries: 0, fillOpacity: PLAIN_OPACITY };
  };

  for (const country of flatCountries(flatProjectionOf(props))) {
    const own = countries.get(country.index);
    const drawn = drawCountry(view, country);
    if (!drawn && !(own && props.everyTarget)) continue;
    const id = `country-${country.index}`;
    const shown =
      drawn && props.landDots ? countryDots(view, country.index) : drawn;
    const mark: PathMark | null = shown && {
      kind: "path",
      focus: [id, ...markerIds],
      ...markSelectTargets(props, [id]),
      ...shown,
      fillRule: "evenodd",
      ...paintOf(own),
      ...(own && striped.has(own.status) ? { fillPattern: "stripes" } : {}),
      ...(props.landDots ? {} : BORDER),
    };
    if (mark) marks.push(mark);
    const at = drawn
      ? {
          x: r2(drawn.bbox.x + drawn.bbox.w / 2),
          y: r2(drawn.bbox.y + drawn.bbox.h / 2),
        }
      : { x: r2(outer.x + outer.w / 2), y: r2(outer.y + outer.h / 2) };
    const entries: { label: string; text: string; series?: number }[] = [];
    if (own && valueKey !== null)
      entries.push({
        label: "Value",
        text: Number.isFinite(own.value)
          ? ctx.input.formatValue(own.value)
          : CHART_NO_DATA_TEXT,
      });
    else if (told) entries.push({ label: "Value", text: CHART_NO_DATA_TEXT });
    if (own?.status)
      entries.push({
        label: "Status",
        text: lookup.nameOf(own.status),
        ...(steps ? {} : { series: colorOf(own.status) }),
      });
    const folded = own && own.rows.length > 1;
    const target: ChartTarget = {
      id,
      ...at,
      ...(drawn ? { path: drawn.d } : {}),
      // (표식이 있는 지도는 표식을 덮지 않게 다시 그리지 않는다.)
      ...(emphasis && mark && markers.length === 0
        ? {
            lift: [
              { ...mark, fillOpacity: r2(mark.fillOpacity! / FILL_OPACITY) },
            ],
          }
        : {}),
      rows: own?.rows ?? [],
      key: country.id,
      selectKey: JSON.stringify(
        country.id === "" ? ["", country.name] : [country.id],
      ),
      ...(folded
        ? {
            item: {
              ...(rows[own.rows[0]!] as ChartRow),
              ...(valueKey !== null
                ? { [valueKey]: Number.isFinite(own.value) ? own.value : null }
                : {}),
            },
          }
        : {}),
      title: country.name,
      entries,
    };
    if (own) byIndex.set(country.index, target);
    else if (!props.everyTarget) rest.push({ name: country.name, target });
  }
  for (const index of countries.keys()) {
    const target =
      byIndex.get(index) ??
      // (그리지 않는 나라 — mercator 의 남극. 표에는 있다.)
      (props.everyTarget
        ? {
            id: `country-${index}`,
            x: outer.x,
            y: outer.y,
            rows: countries.get(index)!.rows,
            title: countryName(index),
            entries: Number.isFinite(countries.get(index)!.value)
              ? [
                  {
                    label: "Value",
                    text: ctx.input.formatValue(countries.get(index)!.value),
                  },
                ]
              : [],
          }
        : undefined);
    if (target) targets.push(target);
  }
  rest.sort((a, b) => (a.name < b.name ? -1 : 1));
  targets.push(...rest.map((own) => own.target));

  // 표식 — 나라 위에. 이름은 표식 옆에.
  const radius = numberOption(props.dotRadius, 4, 1, 40);
  const keys = chartRowKeys(props, rows);
  const placed: { x: number; y: number; r: number; label: string }[] = [];
  for (const marker of fewer(given, markers)) {
    const [x, y] = placeOf(view, ...marker.at);
    const seen = inPlot(outer, x, y);
    if (!seen && !props.everyTarget) continue;
    const id = `marker-${marker.row}`;
    const series = marker.status === "" ? 0 : colorOf(marker.status);
    const shape = shapeOf(
      props.markerShape,
      Math.max(0, statuses.indexOf(marker.status)),
    );
    const own = {
      ...markSelectTargets(props, [id]),
      ...(marker.status === ""
        ? {}
        : { legendKey: 100 + statuses.indexOf(marker.status) }),
    };
    const ring = pulseRing(x, y, radius, series);
    if (seen) {
      const { d, bbox } = shapePath(shape, x, y, radius);
      if (props.markerPulse) marks.push({ ...own, ...ring });
      marks.push({
        kind: "path",
        // (강조를 켠 지도의 표식은 무엇을 가리켜도 남는다 — 참조 `choropleth-markers`.)
        ...(emphasis ? {} : { brighten: [id] }),
        ...own,
        d,
        bbox,
        fillSeries: series,
        fillOpacity: 1,
        fillRule: "evenodd",
        ...BORDER,
        strokeWidth: 1,
      });
      placed.push({ x, y, r: radius, label: marker.label });
    }
    // 핀은 끝이 아니라 머리를 가리킨다.
    const head = shape === "pin" ? y - radius * 2.2 : y;
    targets.push({
      id,
      x: r2(x),
      y: r2(head),
      dotR: r2(radius),
      path: circlePath(x, head, radius + 3),
      ...(emphasis && !props.markerPulse ? { lift: [ring] } : {}),
      rows: [marker.row],
      selectKey: keys[marker.row]!,
      // (나라가 아니라 그 행이 항목이다 — 이름 · 좌표 · 상태가 있다.)
      item: { ...(rows[marker.row] as ChartRow) },
      title:
        marker.label !== ""
          ? marker.label
          : `${coordinate(marker.at[1])}, ${coordinate(marker.at[0])}`,
      entries: [
        ...(marker.status === ""
          ? []
          : [
              {
                label: "Status",
                text: lookup.nameOf(marker.status),
                series,
              },
            ]),
        { label: "Longitude", text: coordinate(marker.at[0]) },
        { label: "Latitude", text: coordinate(marker.at[1]) },
      ],
    });
  }
  if (props.showValueLabels)
    marks.push(...markerLabels(placed, outer, fontSize));
  return sceneOf(ctx, { marks, legend, targets });
}

/** 대상의 자리 — 나라는 본토의 상자, 표식은 점. */
export function choroplethPlace(
  ctx: CategoryContext,
  id: string,
): { box: ReturnType<typeof mainlandBox> } | { at: LonLat } | undefined {
  const [kind, number] = id.split("-");
  if (kind === "country") {
    const index = Number(number);
    return countryName(index) === undefined
      ? undefined
      : { box: mainlandBox(index) };
  }
  const marker = readChoropleth(ctx).markers.find(
    (own) => own.row === Number(number),
  );
  return kind === "marker" && marker ? { at: marker.at } : undefined;
}
