/** ADR-352 Phase 6 — choropleth 표식의 모양. 핀은 끝이, 나머지는 가운데가 그 지점이다. */
import { circlePath } from "../../marks/dots";
import { r2 } from "../../scales";
import type { ChartMarkerShape, Rect } from "../../types";
import { circleBox } from "./common";

type Shape = Exclude<ChartMarkerShape, "auto">;
/** `auto` 가 상태마다 차례로 주는 모양. */
const BY_STATUS: readonly Shape[] = [
  "circle",
  "square",
  "diamond",
  "triangle",
  "pin",
];

export const shapeOf = (
  given: ChartMarkerShape | undefined,
  status: number,
): Shape =>
  given === "auto"
    ? BY_STATUS[status % BY_STATUS.length]!
    : (given ?? "circle");

export function shapePath(
  shape: Shape,
  x: number,
  y: number,
  r: number,
): { d: string; bbox: Rect } {
  const path = (...points: [number, number][]) =>
    `${points.map(([px, py], i) => `${i ? "L" : "M"} ${r2(px)} ${r2(py)}`).join(" ")} Z`;
  switch (shape) {
    case "square": {
      const s = r * 0.89;
      return {
        d: path([x - s, y - s], [x + s, y - s], [x + s, y + s], [x - s, y + s]),
        bbox: circleBox(x, y, s),
      };
    }
    case "diamond": {
      const s = r * 1.25;
      return {
        d: path([x, y - s], [x + s, y], [x, y + s], [x - s, y]),
        bbox: circleBox(x, y, s),
      };
    }
    case "triangle": {
      const s = r * 1.3;
      return {
        d: path(
          [x, y - s],
          [x + s * 0.87, y + s / 2],
          [x - s * 0.87, y + s / 2],
        ),
        bbox: circleBox(x, y, s),
      };
    }
    case "pin": {
      // 머리 원 (가운데 (x, y − 2.2r)) 과 끝을 접선으로 잇고 가운데를 비운다.
      const head = y - r * 2.2;
      const sin = 1 / 2.2;
      const cos = Math.sqrt(1 - sin * sin);
      const left = r2(x - r * cos);
      const right = r2(x + r * cos);
      const side = r2(head + r * sin);
      return {
        d: `M ${r2(x)} ${r2(y)} L ${left} ${side} A ${r2(r)} ${r2(r)} 0 1 1 ${right} ${side} Z ${circlePath(x, head, r * 0.4)}`,
        bbox: {
          x: r2(x - r),
          y: r2(head - r),
          w: r2(r * 2),
          h: r2(r * 3.2),
        },
      };
    }
    default:
      return { d: circlePath(x, y, r), bbox: circleBox(x, y, r) };
  }
}
