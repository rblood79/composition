import {
  ganttTickText,
  ganttLabelOutside,
  GANTT_OFF_DAY,
  GANTT_METRICS as metrics,
  GANTT_TODAY,
  ganttTodayAlpha,
} from "../../../../../packages/shared/src/catalog/rule/tableTimeline";
import {
  ganttBarColor,
  GANTT_BAR_OPACITY,
} from "../../../../../packages/shared/src/catalog/rule/ganttBarColors";
import { snapBoxRect, type Shape, type TokenRef } from "@composition/rendering";
import { catalogRadiusPx } from "../../../../../packages/shared/src/catalog/rule/themeRadius";
import { RESIZABLE_PILL } from "../../../../../packages/shared/src/catalog/document/resizableChrome";
import { cssVarColor } from "../../../../../packages/shared/src/catalog/runtime/rulePaint";
import type { CatalogRuleShapeInput } from "./rulePaint";
import { tableTimelineScene } from "../../../../../packages/shared/src/catalog/runtime/tableTimelineScene";
import {
  CATALOG_CELL_LINE_PROP,
  catalogCellLineWidth,
  catalogGanttOffscreenChipWeight,
} from "../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import { catalogBorderSideWidths } from "../../../../../packages/shared/src/catalog/runtime/authoredStyle";

/**
 * The time axis' boxes on the device px grid, as the DOM paints its track's elements and background
 * layers (`snapBoxRect` — the cell's own coordinates): a date line · the today line · a bar's ends
 * at a fractional place stand on whole device px, each edge on its own. Words keep their place
 * (the DOM does not snap text across), and so do the dependency lines · milestones (the DOM's SVG).
 * What a clip box holds moves with its box — a hatch's tile starts at its box, as a background's —
 * and what filled the box fills the snapped one (a hatch a fraction short left a bare sliver).
 */
const BOXES: ReadonlySet<Shape["type"]> = new Set([
  "rect",
  "roundRect",
  "gradient",
  "container",
]);
const onDevicePx = (shape: Shape): Shape => {
  if (!BOXES.has(shape.type)) return shape;
  const box = shape as {
    x?: unknown;
    y?: unknown;
    width?: unknown;
    height?: unknown;
  };
  if (
    typeof box.x !== "number" ||
    typeof box.y !== "number" ||
    typeof box.width !== "number" ||
    typeof box.height !== "number"
  )
    return shape;
  const snapped = snapBoxRect(
    shape as Shape & { x: number; y: number; width: number; height: number },
  );
  if (snapped.type !== "container") return snapped as Shape;
  const grown = snapped.height - box.height;
  return {
    ...snapped,
    children: snapped.children.map((child) => {
      const inner = child as { width?: unknown; height?: unknown };
      return inner.width === box.width && typeof inner.height === "number"
        ? ({
            ...child,
            width: snapped.width,
            height: inner.height + grown,
          } as Shape)
        : child;
    }),
  } as Shape;
};

export function tableTimelineShapes(
  input: CatalogRuleShapeInput,
  fontFamily: string,
  color: (ref: TokenRef) => string,
): Shape[] {
  return timelineShapes(input, fontFamily, color).map(onDevicePx);
}

function timelineShapes(
  input: CatalogRuleShapeInput,
  fontFamily: string,
  color: (ref: TokenRef) => string,
): Shape[] {
  const props = input.paintProps?.table as
    Readonly<Record<string, unknown>> | undefined;
  const scene =
    props &&
    tableTimelineScene(props, input.paintProps?.locale as string | undefined);
  if (!scene) return [];
  const { width } = input.rect;
  const header = input.type === "Column";
  // (The time axis' own box, as the DOM's track — `inset: 0` in the cell's padding box: over the
  //  header's bottom line (the Column's, the Table's part rule) and over a row line the cell
  //  carries in its own box (`_cellLine` `bottom` · `clear` — a merged Table's). A cell drawing
  //  into that pixel twice — its own and `reach` — tinted the row under a group row.)
  const cellLine = input.node.props[CATALOG_CELL_LINE_PROP];
  // (the row line's width — the Cell rule's, `catalogCellLineWidth`)
  const rowLine = catalogCellLineWidth();
  // (the Column's bottom line — its record's side width, else its one width)
  const lineUnder = header
    ? (catalogBorderSideWidths(input.node.visual)?.[2] ??
        Number(input.node.visual?.borderWidth ?? 0)) ||
      0
    : cellLine === "bottom" || cellLine === "clear"
      ? rowLine
      : 0;
  const height = input.rect.height - lineUnder;
  const shapes: Shape[] = [];
  const box = (
    x: number,
    y: number,
    w: number,
    h: number,
    fill: string,
    fillAlpha?: number,
  ) =>
    shapes.push({ type: "rect", x, y, width: w, height: h, fill, fillAlpha });
  const label = (
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    fontSize = 12,
    align: "left" | "center" = "left",
    fill = color("{color.neutral}"),
    fontWeight = 400,
  ) => {
    if (maxWidth > 0)
      shapes.push({
        type: "text",
        x,
        y,
        text,
        maxWidth,
        fontFamily,
        fontSize,
        fontWeight,
        fill,
        baseline: "middle",
        align,
        whiteSpace: "nowrap",
        overflow: "clip",
      });
  };
  const tierHeight = header && scene.major.length ? height / 2 : height;
  // (A body cell's place in the Table's body — `canvasBinding.ts` `ganttBodyPlace`: the DOM draws the
  //  grid and the today line once down the body, `Table.css` `[data-gantt-body]`.)
  const bodyY = Number(input.paintProps?.bodyY ?? 0);
  const bodyHeight = Number(input.paintProps?.bodyHeight ?? 0);
  // (A body cell's grid reaches into the row line's pixel under it — the DOM's body layer is over the
  //  rows' paint, their line among it, `Table.css` `[data-gantt-body]`.)
  const reach = header ? 0 : rowLine;
  for (const weekend of scene.weekends) {
    const bounds = {
      x: weekend.x * width,
      y: height - tierHeight,
      width: weekend.width * width,
      height: tierHeight + reach,
    };
    shapes.push({
      type: "rect",
      ...bounds,
      fill: color("{color.neutral-subtle}"),
      fillAlpha: header
        ? GANTT_OFF_DAY.headerOpacity
        : GANTT_OFF_DAY.bodyOpacity,
    });
    if (!header) {
      const radians = (GANTT_OFF_DAY.angle * Math.PI) / 180;
      const stop = 1 - GANTT_OFF_DAY.stripeWidth / GANTT_OFF_DAY.period;
      const border = color("{color.border}");
      // (The hatch runs from the body's top, as the DOM's one body layer: the cell starts its tile
      //  where the body's reaches it — a row's height down, the stripes repeat every
      //  `period / |cos angle|`.)
      const repeat = GANTT_OFF_DAY.period / Math.abs(Math.cos(radians));
      const phase = ((bodyY % repeat) + repeat) % repeat;
      shapes.push({
        type: "container",
        ...bounds,
        clip: true,
        children: [
          {
            type: "gradient",
            x: 0,
            y: -phase,
            width: bounds.width,
            height: bounds.height + phase,
            gradient: {
              type: "linear",
              repeatVector: [
                Math.sin(radians) * GANTT_OFF_DAY.period,
                -Math.cos(radians) * GANTT_OFF_DAY.period,
              ],
              stops: [
                { offset: 0, color: border, alpha: 0 },
                { offset: stop, color: border, alpha: 0 },
                {
                  offset: stop,
                  color: border,
                  alpha: GANTT_OFF_DAY.stripeOpacity,
                },
                {
                  offset: 1,
                  color: border,
                  alpha: GANTT_OFF_DAY.stripeOpacity,
                },
              ],
            },
          },
        ],
      });
    }
  }
  if (header) {
    const border = color("{color.border}");
    const afterEdge = input.node.props.catalogGanttAxisAfterEdge === true;
    for (const [tier, group] of [scene.major, scene.minor].entries()) {
      if (!group.length) continue;
      const y = scene.major.length ? tier * tierHeight : 0;
      // (The periods' line. The units' is the Column's bottom line — the Table's part rule, its
      //  own color: a second line here covered it, 2026-12-24.)
      const line = tier === 0 ? 1 : 0;
      if (line) box(0, y + tierHeight - 1, width, 1, border);
      // (A unit cell keeps its whole width — `tick.cell` — and the cell's edge cuts it: its labels
      //  stand in a box clipped to the cell, as the DOM's track cuts them.)
      const labels: Shape[] = [];
      for (const tick of group) {
        // (At the axis's start, right after the start side's edge column, the line is that
        //  column's list header's — `ruleShapes.ts`.)
        if (!(afterEdge && tick.x <= 0))
          box(tick.x * width, y, 1, tierHeight - line, border);
        const cell = tick.cell ?? tick;
        labels.push({
          type: "text",
          x: cell.x * width + metrics.tickInset,
          y: y + (tierHeight - line) / 2,
          text: ganttTickText(tick, cell.width * width),
          maxWidth: Math.max(0, cell.width * width - 2 * metrics.tickInset),
          fontFamily:
            tier === 1 && scene.scale === "day"
              ? metrics.hourFontFamily
              : fontFamily,
          fontSize: metrics.tickFont,
          fontWeight: metrics.tickWeight,
          fill: color("{color.neutral-subdued}"),
          baseline: "middle",
          lineHeight: 1.1,
          align: tier === 0 ? "left" : "center",
          whiteSpace: "nowrap",
          overflow: "clip",
        });
      }
      shapes.push({
        type: "container",
        x: 0,
        y: 0,
        width,
        height,
        clip: true,
        children: labels,
      });
    }
  }
  if (
    input.type === "Cell" &&
    !scene.hidden.has("grid") &&
    scene.view.timelineLines !== "none"
  ) {
    // (A 1px box from the tick — the DOM's body layer, `ganttLineAt`: a stroked line stood half a
    //  pixel before it, cut at the axis' start, and its round caps ran over the next row.)
    for (const tick of scene.minor)
      box(tick.x * width, 0, 1, height + reach, color("{color.border}"), 0.4);
  }
  // (The today line over the grid and the row's line, under a group row's cell line and the links ·
  //  bars. The DOM draws it once down the body, fading top to bottom (ReUI — `GANTT_TODAY.fade`), in
  //  the body's layer over the rows' paint and under the cells: a body cell draws its slice, into the
  //  row line pixel under it. The header's is solid, with a dot at its foot.)
  if (scene.today !== undefined && header) {
    const x = scene.today * width;
    box(x, 0, 1, height, color("{color.accent}"));
    shapes.push({
      type: "roundRect",
      x: x - GANTT_TODAY.dot / 2,
      y: height - GANTT_TODAY.dot,
      width: GANTT_TODAY.dot,
      height: GANTT_TODAY.dot,
      radius: GANTT_TODAY.dot / 2,
      fill: color("{color.accent}"),
    });
  } else if (scene.today !== undefined) {
    const span = height + reach;
    const at = (y: number) => (bodyHeight > 0 ? y / bodyHeight : 0);
    const top = at(bodyY),
      bottom = at(bodyY + span);
    const accent = color("{color.accent}");
    const stops = [{ offset: 0, color: accent, alpha: ganttTodayAlpha(top) }];
    if (top < 0.5 && bottom > 0.5)
      stops.push({
        offset: (0.5 - top) / (bottom - top),
        color: accent,
        alpha: ganttTodayAlpha(0.5),
      });
    stops.push({ offset: 1, color: accent, alpha: ganttTodayAlpha(bottom) });
    shapes.push({
      type: "gradient",
      x: scene.today * width,
      y: 0,
      width: 1,
      height: span,
      gradient: { type: "linear", angle: 0, stops },
    });
  }
  // (The row divider is the row's — 「Grid lines」 `both`, `tableColumns.ts`; a row whose cells
  //  carry it marks this one.)
  if (input.type === "Cell" && cellLine === "bottom")
    box(0, height, width, rowLine, color("{color.border}"));
  if (input.type === "Cell" && !scene.hidden.has("dependencies")) {
    for (const line of scene.lines.get(
      String(input.node.props.catalogTimelinePart),
    ) ?? []) {
      const x = line.x * width,
        y = line.y * height,
        dx = line.width * width,
        dy = line.height * height;
      const stroke = color(
        line.violated ? "{color.negative}" : "{color.neutral-subdued}",
      );
      shapes.push({
        type: "line",
        x1: x,
        y1: y,
        x2: x + dx,
        y2: y + dy,
        stroke,
        strokeWidth: 1,
        ...(line.violated ? { strokeDasharray: [3, 3] } : {}),
      });
      if (line.arrow)
        shapes.push({
          type: "path",
          x: x + dx - 4,
          y: y - 2,
          width: 4,
          height: 5,
          d: "M0 0 L4 2.5 L0 5 Z",
          fill: stroke,
        });
    }
  }

  const part = String(input.node.props.catalogTimelinePart);
  if (input.type !== "Cell") return shapes;
  if (!scene.hidden.has("baseline"))
    for (const base of scene.baselines.get(part) ?? [])
      box(
        base.x * width,
        ((base.lane + 0.82) * height) / base.lanes,
        Math.max(base.width * width, base.milestone ? 3 : 0),
        3,
        color("{color.neutral-subdued}"),
      );
  for (const key of scene.byTrack.get(part) ?? []) {
    const bar = scene.bars.get(key)!;
    const fill = ganttBarColor(bar.task.color, color);
    const center = ((bar.lane + 0.5) * height) / bar.lanes;
    const x = bar.x * width;
    if (bar.kind === "milestone") {
      const radius = metrics.milestoneBounds / 2;
      shapes.push({
        type: "path",
        x: x - radius,
        y: center - radius,
        width: 2 * radius,
        height: 2 * radius,
        d: `M ${radius} 0 L ${radius * 2} ${radius} L ${radius} ${radius * 2} L 0 ${radius} Z`,
        fill,
        fillAlpha: GANTT_BAR_OPACITY.milestone,
      });
    } else {
      const summary = bar.kind === "summary";
      const h = Math.min(
        height / bar.lanes,
        summary ? metrics.summaryHeight : metrics.taskHeight,
      );
      const w = bar.width * width,
        top = center - h / 2,
        done = bar.progressWidth * width;
      const corner = summary
        ? metrics.summaryHeight / 2
        : catalogRadiusPx(metrics.taskRadius);
      const round = (
        left: number,
        y: number,
        span: number,
        tall: number,
        radius: number | [number, number, number, number],
        fillAlpha: number,
      ) =>
        shapes.push({
          type: "roundRect",
          x: left,
          y,
          width: span,
          height: tall,
          radius,
          fill,
          fillAlpha,
        });
      round(x, top, w, h, corner, GANTT_BAR_OPACITY.base);
      if (done > 0) {
        // (The DOM fill follows the bar's corners: both ends once it is full.)
        const full = summary || bar.progressWidth >= bar.width;
        round(
          x,
          top,
          done,
          h,
          full ? corner : [corner, 0, 0, corner],
          GANTT_BAR_OPACITY.progress,
        );
        if (!full)
          box(x + done - 1, top, 1, h, fill, GANTT_BAR_OPACITY.progressEdge);
      }
      const labels = !scene.hidden.has("labels");
      if (summary) {
        const capY = center - metrics.summaryCapHeight / 2;
        for (const [clipped, left] of [
          [bar.clippedStart, x],
          [bar.clippedEnd, x + w - metrics.summaryCapWidth],
        ] as const)
          if (!clipped)
            round(
              left,
              capY,
              metrics.summaryCapWidth,
              metrics.summaryCapHeight,
              metrics.summaryCapWidth / 2,
              GANTT_BAR_OPACITY.progress,
            );
        if (labels && bar.task.progress !== undefined && !bar.clippedEnd) {
          const left = x + w + metrics.outsideLabelGap;
          label(
            bar.task.progress + "%",
            left,
            center,
            width - left,
            metrics.labelFont,
            "left",
            color("{color.neutral-subdued}"),
          );
        }
      } else if (labels) {
        const outside = ganttLabelOutside(scene.view.barLabel, x, w, width);
        const left = outside
          ? x + w + metrics.outsideLabelGap
          : x + metrics.labelInset;
        label(
          bar.task.title,
          left,
          center,
          outside ? width - left : w - 2 * metrics.labelInset,
          metrics.labelFont,
          "left",
          color("{color.neutral}"),
          metrics.labelWeight,
        );
      }
    }
  }
  if (!scene.hidden.has("indicators"))
    for (const chip of scene.offscreen.get(part) ?? []) {
      const r = metrics.offscreenChip / 2;
      const cx =
        chip.side === "left"
          ? metrics.offscreenChipInset + r
          : width - metrics.offscreenChipInset - r;
      // (The DOM's button is `offscreenChip` across, its line inside that box — the converter
      //  draws a circle's line inside its radius too: half a line less made it a px smaller.)
      shapes.push({
        type: "circle",
        x: cx,
        y: height / 2,
        radius: r,
        fill: color("{color.base}"),
        stroke: color("{color.border}"),
        strokeWidth: 1,
      });
      label(
        chip.side === "left" ? "‹" : "›",
        cx - r,
        height / 2,
        metrics.offscreenChip,
        metrics.labelFont,
        "center",
        color("{color.neutral-subdued}"),
        catalogGanttOffscreenChipWeight(),
      );
    }
  // (2026-12-06 — the Gantt's 「Handle: Pill」: the list boundary's pill, mid-body, at its rest shape — the
  //  DOM's `catalogGanttResizerSelectors`. Each body row draws its slice, after its cells: over the bars,
  //  as the DOM's header layer.)
  const handleX = input.paintProps?.ganttHandleX;
  if (typeof handleX === "number" && bodyHeight > 0) {
    const { thickness, length, color: pillColor } = RESIZABLE_PILL.states.rest;
    const middle = bodyHeight / 2 - bodyY;
    if (middle + length / 2 > 0 && middle - length / 2 < height)
      shapes.push({
        type: "container",
        x: handleX - thickness,
        y: 0,
        width: thickness * 2,
        height,
        clip: true,
        children: [
          {
            type: "roundRect",
            x: thickness / 2,
            y: middle - length / 2,
            width: thickness,
            height: length,
            radius: thickness / 2,
            fill: cssVarColor(pillColor, input.theme ?? "light") as string,
          },
        ],
      } as Shape);
  }
  return shapes;
}
