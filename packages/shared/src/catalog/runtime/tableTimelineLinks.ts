import type {
  DateAxisDependency,
  DateAxisRow,
} from "@composition/rendering/schedule/dateAxis";

/** x는 시간축 너비, y는 행 높이에 대한 비율이다. */
export interface GanttLinkPoint {
  x: number;
  y: number;
}
/** 곧은 조각. 왼쪽 · 위 끝에서 시작한다. `cut` = 그 끝을 둥근 모서리가 잇는다 (모서리 반지름만큼 짧게 그린다). */
export interface GanttLinkLine {
  from: GanttLinkPoint;
  to: GanttLinkPoint;
  cut: readonly [boolean, boolean];
}
/** 둥근 모서리. 꺾이는 점과 두 이웃 쪽 방향 (가로 · 세로 −1 · 0 · 1). */
export interface GanttLinkBend extends GanttLinkPoint {
  a: readonly [number, number];
  b: readonly [number, number];
}
/** Table의 한 행이 담당하는 의존선 하나의 조각. */
export interface GanttLink {
  from: string;
  to: string;
  violated: boolean;
  lines: GanttLinkLine[];
  bends: GanttLinkBend[];
  /** 화살촉의 끝 — 마지막 곧은 조각이 여기서 끝난다. */
  arrow?: GanttLinkPoint;
  /** 이정표로 가는 선 — 마름모의 왼쪽 끝에서 멈춘다. */
  milestone?: boolean;
}

/** 둥근 모서리의 path. `x` · `y` = 꺾이는 점. */
export const ganttBendPath = (
  { a, b }: Pick<GanttLinkBend, "a" | "b">,
  radius: number,
  x = 0,
  y = 0,
) =>
  `M${x + a[0] * radius} ${y + a[1] * radius}Q${x} ${y} ${x + b[0] * radius} ${y + b[1] * radius}`;
/** 열린 화살촉의 path. `x` · `y` = 끝. */
export const ganttArrowPath = (size: number, x = 0, y = 0) =>
  `M${x - size} ${y - size}L${x} ${y}L${x - size} ${y + size}`;

const unit = (value: number) => Math.min(1, Math.max(0, value));

/**
 * 의존선을 행마다 나눈다. 행 경계에 놓인 가로 조각과 모서리는 두 행이 반씩 그린다 (칸이 자른다). 순서를 어긴 선은
 * 점선이라 모서리를 둥글리지 않는다.
 */
export function timelineLinks(
  links: readonly DateAxisDependency[],
  rows: readonly DateAxisRow[],
  axisWidth: number,
  milestones?: ReadonlySet<string>,
) {
  const byRow = new Map<string, GanttLink[]>();
  for (const link of links) {
    const parts = new Map<number, GanttLink>();
    const partOf = (row: number) => {
      let part = parts.get(row);
      if (!part) {
        const { from, to, violated } = link;
        part = { from, to, violated, lines: [], bends: [] };
        parts.set(row, part);
        const key = rows[row]!.key;
        const list = byRow.get(key);
        if (list) list.push(part);
        else byRow.set(key, [part]);
      }
      return part;
    };
    /** 높이 `y0` ~ `y1` 이 닿는 행 (한 높이가 행 경계면 위 · 아래 두 행). */
    const rowsOf = (y0: number, y1 = y0) => {
      const first = y0 === y1 ? Math.ceil(y0) - 1 : Math.floor(y0);
      const last = y0 === y1 ? Math.floor(y0) : Math.ceil(y1) - 1;
      const out: number[] = [];
      for (
        let row = Math.max(0, first);
        row <= Math.min(rows.length - 1, last);
        row++
      )
        out.push(row);
      return out;
    };
    const points = link.points
      .map(({ x, y }) => ({ x: x / axisWidth, y }))
      .filter((p, i, all) => p.x !== all[i - 1]?.x || p.y !== all[i - 1]?.y);
    points.forEach((p, i) => {
      const prev = points[i - 1],
        next = points[i + 1];
      if (
        !link.violated &&
        prev &&
        next &&
        (prev.y === p.y) !== (p.y === next.y) &&
        p.x >= 0 &&
        p.x <= 1
      )
        for (const row of rowsOf(p.y))
          partOf(row).bends.push({
            x: p.x,
            y: p.y - row,
            a: [Math.sign(prev.x - p.x), Math.sign(prev.y - p.y)],
            b: [Math.sign(next.x - p.x), Math.sign(next.y - p.y)],
          });
      if (!prev) return;
      const [a, b] = prev.x < p.x || prev.y < p.y ? [prev, p] : [p, prev];
      if (b.x < 0 || a.x > 1) return;
      for (const row of rowsOf(a.y, b.y))
        partOf(row).lines.push({
          from: { x: unit(a.x), y: unit(a.y - row) },
          to: { x: unit(b.x), y: unit(b.y - row) },
          cut: [false, false],
        });
    });
    const end = points.at(-1);
    if (end && end.x >= 0 && end.x < 1)
      for (const row of rowsOf(end.y)) {
        const part = partOf(row);
        part.arrow = { x: end.x, y: end.y - row };
        if (milestones?.has(link.to)) part.milestone = true;
      }
  }
  // (A line's end a bend stands at is the bend's to draw.)
  for (const parts of byRow.values())
    for (const { lines, bends } of parts)
      for (const line of lines) {
        const at = (p: GanttLinkPoint) =>
          bends.some((bend) => bend.x === p.x && bend.y === p.y);
        line.cut = [at(line.from), at(line.to)];
      }
  return byRow;
}
