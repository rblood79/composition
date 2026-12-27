/**
 * 지도 표식의 이름 — 표식 오른쪽. 그림 영역을 넘거나 다른 이름 · 표식과 겹치면 왼쪽, 거기도 막히면 적지 않는다 (이름은
 * 툴팁에 있다). 앞 표식이 먼저다.
 */
import { approxTextWidth, r2 } from "../../scales";
import type { Rect, TextMark } from "../../types";

const GAP = 4;

export function markerLabels(
  markers: readonly { x: number; y: number; r: number; label: string }[],
  plot: Rect,
  fontSize: number,
): TextMark[] {
  const taken = markers.map(({ x, y, r }) => [x - r, y - r, x + r, y + r]);
  const half = fontSize / 2;
  return markers.flatMap(({ x, y, r, label }, own): TextMark[] => {
    if (label === "") return [];
    const width = approxTextWidth(label, fontSize);
    for (const side of [1, -1]) {
      const near = x + side * (r + GAP);
      const x0 = side > 0 ? near : near - width;
      const x1 = x0 + width;
      if (
        x0 < plot.x ||
        x1 > plot.x + plot.w ||
        y - half < plot.y ||
        y + half > plot.y + plot.h ||
        taken.some(
          (b, i) =>
            i !== own &&
            x0 < b[2] &&
            b[0] < x1 &&
            y - half < b[3] &&
            b[1] < y + half,
        )
      )
        continue;
      taken.push([x0, y - half, x1, y + half]);
      return [
        {
          kind: "text",
          x: r2(near),
          y: r2(y),
          text: label,
          anchor: side > 0 ? "start" : "end",
          baseline: "middle",
          role: "value",
        },
      ];
    }
    return [];
  });
}
