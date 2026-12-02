import { GANTT_METRICS as metrics } from "../../../../../packages/shared/src/catalog/rule/tableTimeline";
import type { Shape, TokenRef } from "@composition/rendering";
import type { CatalogRuleShapeInput } from "./rulePaint";
import { tableTimelineScene } from "../../../../../packages/shared/src/catalog/runtime/tableTimelineScene";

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
  const box = (x: number, y: number, w: number, h: number, fill: string) =>
    shapes.push({ type: "rect", x, y, width: w, height: h, fill });
  const label = (
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    fontSize = 12,
    align: "left" | "center" = "left",
    fill = color("{color.neutral}"),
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
        fontWeight: 400,
        fill,
        baseline: "middle",
        align,
        whiteSpace: "nowrap",
        overflow: "clip",
      });
  };
  if (
    input.node.props.catalogGanttSplitter ||
    typeof input.node.props.catalogGanttTreeRow === "string"
  ) {
    const task = scene.trackOf.get(
      String(input.node.props.catalogGanttTreeRow),
    );
    let x = 6;
    if (task && !scene.readOnly && !scene.hidden.has("reorder")) {
      const ink = color("{color.neutral}");
      for (let row = 0; row < 3; row++)
        for (let col = 0; col < 2; col++)
          box(x + 2 + 3 * col, height / 2 - 4 + 3 * row, 1.4, 1.4, ink);
      x += 14;
    }
    if (task && !task.summary && !scene.hidden.has("checkboxes")) {
      const edge = color("{color.border}"),
        top = height / 2 - 5;
      box(x, top, 10, 1, edge);
      box(x, top + 9, 10, 1, edge);
      box(x, top, 1, 10, edge);
      box(x + 9, top, 1, 10, edge);
      x += 17;
    }
    label(
      String(input.node.props.children ?? task?.title ?? ""),
      x,
      height / 2,
      width - x - 4,
    );
    if (input.node.props.catalogGanttSplitter)
      box(width - 1, 0, 1, height, color("{color.border}"));
    return shapes;
  }
  if (input.node.props.catalogGanttNavigation) {
    const korean = String(input.paintProps?.locale ?? "en-US").startsWith("ko");
    const scale = korean
      ? { day: "일", week: "주", month: "월", quarter: "분기", year: "년" }[
          scene.scale
        ]
      : scene.scale[0]!.toUpperCase() + scene.scale.slice(1);
    const { navButton, navGap } = metrics;
    const zoom = !scene.hidden.has("zoomControl");
    const create = !scene.hidden.has("create") && !scene.readOnly;
    let left = 0;
    const button = (text: string, w: number = navButton) => {
      label(text, left, height / 2, w, 12, "center");
      left += w + navGap;
    };
    button(korean ? "오늘" : "Today", metrics.navToday);
    button(scale + " ▾", metrics.navScale);
    button("‹");
    button("›");
    const endControls = 1 + Number(create) + (zoom ? 2 : 0);
    button(
      scene.periodLabel,
      Math.max(64, width - left - endControls * (navButton + navGap)),
    );
    if (zoom) {
      button("−");
      button("+");
    }
    button("⋯");
    if (create) {
      shapes.push({
        type: "roundRect",
        x: left,
        y: (height - navButton) / 2,
        width: navButton,
        height: navButton,
        radius: navButton / 2,
        fill: color("{color.neutral}"),
      });
      label(
        "+",
        left,
        height / 2,
        navButton,
        12,
        "center",
        color("{color.on-neutral}"),
      );
    }
    return shapes;
  }
  for (const weekend of scene.weekends)
    box(
      weekend.x * width,
      0,
      weekend.width * width,
      height,
      color("{color.neutral-subtle}"),
    );
  if (input.type === "Column") {
    for (const [tier, group] of [scene.major, scene.minor].entries())
      for (const tick of group) {
        const y = scene.major.length ? (tier * height) / 2 : 0;
        box(
          tick.x * width,
          y,
          1,
          scene.major.length ? height / 2 : height,
          color("{color.border}"),
        );
        shapes.push({
          type: "text",
          x: tick.x * width + metrics.tickInset,
          y: y + metrics.tickFont / 2,
          text:
            tick.width * width < metrics.compactTickWidth
              ? tick.compact
              : tick.label,
          maxWidth: Math.max(0, tick.width * width - metrics.tickInset),
          fontFamily,
          fontSize: metrics.tickFont,
          fontWeight: 600,
          fill: color("{color.neutral}"),
          baseline: "middle",
          align: "left",
          whiteSpace: "nowrap",
          overflow: "clip",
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
        y2: height,
        stroke: color("{color.border}"),
        strokeAlpha: 0.4,
        strokeWidth: 1,
      });
  }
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
  if (
    input.type === "Cell" &&
    !scene.hidden.has("grid") &&
    scene.view.timelineLines === "both"
  )
    box(0, height - 1, width, 1, color("{color.border}"));
  const accent = color("{color.accent}");
  if (scene.today !== undefined) box(scene.today * width, 0, 1, height, accent);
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
    const fill = bar.task.color || accent;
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
      });
    } else {
      const h = Math.min(
        height / bar.lanes,
        bar.kind === "summary" ? metrics.summaryHeight : metrics.taskHeight,
      );
      box(x, center - h / 2, bar.width * width, h, fill);
      if (bar.progressWidth > 0)
        box(
          x,
          center - h / 2,
          bar.progressWidth * width,
          h,
          color("{color.accent-pressed}"),
        );
      if (!scene.hidden.has("labels") && bar.kind === "task") {
        const outside =
          scene.view.barLabel === "outside" ||
          (scene.view.barLabel === "auto" &&
            bar.width * width < metrics.autoLabelWidth);
        const left = outside ? x + bar.width * width + 4 : x + 5;
        const maxWidth = outside ? width - left : bar.width * width - 10;
        if (maxWidth > 0)
          shapes.push({
            type: "text",
            x: left,
            y: center,
            text: bar.task.title,
            maxWidth,
            fontFamily,
            fontSize: 10,
            fontWeight: 400,
            fill: color(outside ? "{color.neutral}" : "{color.on-accent}"),
            baseline: "middle",
            align: "left",
            whiteSpace: "nowrap",
            overflow: "clip",
          });
      }
    }
  }
  if (!scene.hidden.has("indicators"))
    for (const chip of scene.offscreen.get(part) ?? [])
      label(
        chip.side === "left" ? "‹" : "›",
        chip.side === "left" ? 1 : width - 12,
        height / 2,
        12,
      );
  return shapes;
}
