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
          text: tick.label,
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
  if (input.type === "Cell") {
    for (const line of scene.lines.get(
      String(input.node.props.catalogTimelinePart),
    ) ?? []) {
      box(
        line.x * width,
        line.y * height,
        line.width * width || 1,
        line.height * height || 1,
        color(line.violated ? "{color.negative}" : "{color.neutral-subdued}"),
      );
    }
  }
  const accent = color("{color.accent}");
  if (scene.today !== undefined) box(scene.today * width, 0, 1, height, accent);
  const bar =
    input.type === "Cell" &&
    scene.bars.get(String(input.node.props.catalogTimelinePart));
  if (bar) {
    const x = bar.x * width;
    if (bar.kind === "milestone") {
      const radius = metrics.milestoneBounds / 2;
      shapes.push({
        type: "path",
        x: x - radius,
        y: height / 2 - radius,
        width: 2 * radius,
        height: 2 * radius,
        d: `M ${radius} 0 L ${radius * 2} ${radius} L ${radius} ${radius * 2} L 0 ${radius} Z`,
        fill: accent,
      });
    } else {
      const h =
        bar.kind === "summary" ? metrics.summaryHeight : metrics.taskHeight;
      box(x, (height - h) / 2, bar.width * width, h, accent);
      if (bar.progressWidth > 0)
        box(
          x,
          (height - h) / 2,
          bar.progressWidth * width,
          h,
          color("{color.accent-pressed}"),
        );
    }
  }
  return shapes;
}
