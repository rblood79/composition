import type {
  DateAxisDependency,
  DateAxisRow,
} from "@composition/rendering/schedule/dateAxis";

export interface GanttLine {
  x: number;
  y: number;
  width: number;
  height: number;
  violated: boolean;
  arrow?: boolean;
}

/** Table의 각 행이 담당하는 꺾은선 조각. y는 행 높이, x는 시간축 너비에 대한 비율이다. */
export function timelineLineSegments(
  links: readonly DateAxisDependency[],
  rows: readonly DateAxisRow[],
  axisWidth: number,
) {
  const lines = new Map<string, GanttLine[]>();
  for (const link of links) {
    for (let i = 1; i < link.points.length; i++) {
      const a = link.points[i - 1]!,
        b = link.points[i]!;
      const x0 = Math.min(a.x, b.x) / axisWidth,
        x1 = Math.max(a.x, b.x) / axisWidth;
      const y0 = Math.min(a.y, b.y),
        y1 = Math.max(a.y, b.y);
      if (x1 < 0 || x0 > 1) continue;
      const left = Math.max(0, x0),
        right = Math.min(1, x1);
      const last = y0 === y1 ? Math.floor(y0) : Math.ceil(y1) - 1;
      for (
        let index = Math.max(0, Math.floor(y0));
        index <= Math.min(rows.length - 1, last);
        index++
      ) {
        const key = rows[index]!.key;
        const list = lines.get(key) ?? [];
        const top = Math.max(0, y0 - index);
        list.push({
          x: left,
          y: top,
          width: right - left,
          height: Math.min(1, y1 - index) - top,
          violated: link.violated,
          arrow: i === link.points.length - 1 && b.x >= 0 && b.x < axisWidth,
        });
        lines.set(key, list);
      }
    }
  }
  return lines;
}
