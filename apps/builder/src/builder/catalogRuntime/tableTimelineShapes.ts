import {
  ganttTickText,
  ganttLabelOutside,
  GANTT_OFF_DAY,
  GANTT_METRICS as metrics,
} from "../../../../../packages/shared/src/catalog/rule/tableTimeline";
import {
  ganttBarColor,
  GANTT_BAR_OPACITY,
} from "../../../../../packages/shared/src/catalog/rule/ganttBarColors";
import type { Shape, TokenRef } from "@composition/rendering";
import type { CatalogRuleShapeInput } from "./rulePaint";
import { tableTimelineScene } from "../../../../../packages/shared/src/catalog/runtime/tableTimelineScene";
import { CATALOG_CELL_LINE_PROP } from "../../../../../packages/shared/src/catalog/runtime/tableCellMerge";
import { ganttRowLinesShown } from "../../../../../packages/shared/src/catalog/runtime/ganttTrackBackground";

export function tableTimelineShapes(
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
  const { width, height } = input.rect;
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
  const header = input.type === "Column";
  const tierHeight = header && scene.major.length ? height / 2 : height;
  // (A body row whose line is unseen: its grid reaches into the line's pixel under the cell —
  //  `ganttRowLinesShown`, the DOM track's inset.)
  const reach =
    header ||
    ganttRowLinesShown(scene.view.timelineLines, scene.hidden.has("grid"))
      ? 0
      : 1;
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
      shapes.push({
        type: "gradient",
        ...bounds,
        gradient: {
          type: "linear",
          repeatVector: [
            Math.sin(radians) * GANTT_OFF_DAY.period,
            -Math.cos(radians) * GANTT_OFF_DAY.period,
          ],
          stops: [
            { offset: 0, color: border, alpha: 0 },
            { offset: stop, color: border, alpha: 0 },
            { offset: stop, color: border, alpha: GANTT_OFF_DAY.stripeOpacity },
            { offset: 1, color: border, alpha: GANTT_OFF_DAY.stripeOpacity },
          ],
        },
      });
    }
  }
  if (header) {
    const border = color("{color.border}");
    const afterEdge = input.node.props.catalogGanttAxisAfterEdge === true;
    for (const [tier, group] of [scene.major, scene.minor].entries()) {
      if (!group.length) continue;
      const y = scene.major.length ? tier * tierHeight : 0;
      box(0, y + tierHeight - 1, width, 1, border);
      // (A unit cell keeps its whole width — `tick.cell` — and the cell's edge cuts it: its labels
      //  stand in a box clipped to the cell, as the DOM's track cuts them.)
      const labels: Shape[] = [];
      for (const tick of group) {
        // (At the axis's start, right after the start side's edge column, the line is that
        //  column's list header's — `ruleShapes.ts`.)
        if (!(afterEdge && tick.x <= 0))
          box(tick.x * width, y, 1, tierHeight - 1, border);
        const cell = tick.cell ?? tick;
        labels.push({
          type: "text",
          x: cell.x * width + metrics.tickInset,
          y: y + (tierHeight - 1) / 2,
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
    for (const tick of scene.minor)
      shapes.push({
        type: "line",
        x1: tick.x * width,
        x2: tick.x * width,
        y1: 0,
        y2: height + reach,
        stroke: color("{color.border}"),
        strokeAlpha: 0.4,
        strokeWidth: 1,
      });
  }
  // (The row divider is the row's — 「Grid lines」 `both`, `tableColumns.ts`; a row whose cells
  //  carry it marks this one.)
  if (
    input.type === "Cell" &&
    input.node.props[CATALOG_CELL_LINE_PROP] === "bottom"
  )
    box(0, height - 1, width, 1, color("{color.border}"));
  // (The today line over the grid, under the links · bars — the DOM's track background's top
  //  layer, below the track's elements. A body cell's runs into the row line pixel under it —
  //  shown or not, one line down the rows like the DOM's strip.)
  if (scene.today !== undefined)
    box(
      scene.today * width,
      0,
      1,
      height + (header ? 0 : 1),
      color("{color.accent}"),
    );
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
      const corner = summary ? metrics.summaryHeight / 2 : metrics.taskRadius;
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
      shapes.push({
        type: "circle",
        x: cx,
        y: height / 2,
        radius: r - 0.5,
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
      );
    }
  return shapes;
}
