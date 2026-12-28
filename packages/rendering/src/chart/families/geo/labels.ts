/**
 * 지도 표식의 이름 — 표식 오른쪽. 그림 영역을 넘거나 다른 이름 · 표식과 겹치면 왼쪽, 거기도 막히면 적지 않는다 (이름은
 * 툴팁에 있다). 앞 표식이 먼저다.
 */
import { approxTextWidth, r2 } from "../../scales";
import { circleShape } from "../../marks/dots";
import type { PathMark, Rect, TextMark } from "../../types";

const GAP = 4;

/** 표식 둘레의 맥박 고리 — 가리킨 표식에도 두른다 (참조 `choropleth-markers`). */
export function pulseRing(
  x: number,
  y: number,
  radius: number,
  series: number,
): PathMark {
  const r = radius * 2.2;
  return {
    kind: "path",
    pulse: true,
    ...circleShape(x, y, r),
    strokeSeries: series,
    strokeWidth: 1.5,
    strokeOpacity: 0.45,
  };
}

export function markerLabels(
  markers: readonly {
    x: number;
    y: number;
    r: number;
    label: string;
    /** 가리킴 강조에서 이름이 남는 대상 — 없으면 늘 남는다. */
    stay?: readonly string[];
  }[],
  plot: Rect,
  fontSize: number,
): TextMark[] {
  const taken = markers.map(({ x, y, r }) => [x - r, y - r, x + r, y + r]);
  const half = fontSize / 2;
  return markers.flatMap(({ x, y, r, label, stay }, own): TextMark[] => {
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
          weight: 500,
          ...(stay ? { stay } : {}),
        },
      ];
    }
    return [];
  });
}
