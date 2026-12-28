import { describe, expect, it } from "vitest";
import type { DateAxisDependency } from "@composition/rendering/schedule/dateAxis";
import {
  ganttArrowPath,
  ganttBendPath,
  timelineLinks,
} from "../tableTimelineLinks";

const rows = ["a", "b", "c"].map((key) => ({ key }));
const link = (
  points: [number, number][],
  violated = false,
): DateAxisDependency => ({
  from: "a",
  to: "c",
  violated,
  points: points.map(([x, y]) => ({ x, y })),
});

describe("timelineLinks", () => {
  it("행마다 제 조각만 갖고, 꺾이는 끝은 모서리에 내준다", () => {
    const drawn = timelineLinks(
      [
        link([
          [100, 0.5],
          [200, 0.5],
          [200, 2.5],
          [400, 2.5],
        ]),
      ],
      rows,
      1000,
    );
    expect(drawn.get("a")).toEqual([
      {
        from: "a",
        to: "c",
        violated: false,
        lines: [
          {
            from: { x: 0.1, y: 0.5 },
            to: { x: 0.2, y: 0.5 },
            cut: [false, true],
          },
          {
            from: { x: 0.2, y: 0.5 },
            to: { x: 0.2, y: 1 },
            cut: [true, false],
          },
        ],
        bends: [{ x: 0.2, y: 0.5, a: [-1, 0], b: [0, 1] }],
      },
    ]);
    // 지나가는 행은 세로 조각 하나
    expect(drawn.get("b")![0]!.lines).toEqual([
      { from: { x: 0.2, y: 0 }, to: { x: 0.2, y: 1 }, cut: [false, false] },
    ]);
    expect(drawn.get("b")![0]!.bends).toEqual([]);
    expect(drawn.get("c")![0]).toMatchObject({
      bends: [{ x: 0.2, y: 0.5, a: [0, -1], b: [1, 0] }],
      arrow: { x: 0.4, y: 0.5 },
    });
  });

  it("행 경계를 지나는 가로 조각과 모서리는 두 행이 나눠 그린다", () => {
    // (되돌아가는 선 — 경계 y = 1)
    const drawn = timelineLinks(
      [
        link([
          [500, 0.5],
          [510, 0.5],
          [510, 1],
          [390, 1],
          [390, 1.5],
          [400, 1.5],
        ]),
      ],
      rows,
      1000,
    );
    const flat = (key: string, y: number) =>
      drawn
        .get(key)![0]!
        .lines.filter((line) => line.from.y === y && line.to.y === y);
    expect(flat("a", 1)).toEqual([
      { from: { x: 0.39, y: 1 }, to: { x: 0.51, y: 1 }, cut: [true, true] },
    ]);
    expect(flat("b", 0)).toHaveLength(1);
    expect(drawn.get("a")![0]!.bends.map((bend) => bend.y)).toEqual([
      0.5, 1, 1,
    ]);
    expect(drawn.get("b")![0]!.bends.map((bend) => bend.y)).toEqual([
      0, 0, 0.5,
    ]);
    expect(drawn.get("c")).toBeUndefined();
  });

  it("창 밖은 자르고, 순서를 어긴 선은 모서리를 둥글리지 않는다", () => {
    const cut = timelineLinks(
      [
        link([
          [-50, 0.5],
          [-20, 0.5],
          [-20, 1.5],
          [1200, 1.5],
        ]),
      ],
      rows,
      1000,
    );
    expect(cut.get("a")).toBeUndefined();
    expect(cut.get("b")![0]).toMatchObject({
      lines: [{ from: { x: 0 }, to: { x: 1 }, cut: [false, false] }],
      bends: [],
    });
    expect(cut.get("b")![0]!.arrow).toBeUndefined();
    const broken = timelineLinks(
      [
        link(
          [
            [100, 0.5],
            [200, 0.5],
            [200, 1.5],
            [300, 1.5],
          ],
          true,
        ),
      ],
      rows,
      1000,
    );
    expect(broken.get("a")![0]!.bends).toEqual([]);
    expect(
      broken.get("a")![0]!.lines.every((l) => !l.cut[0] && !l.cut[1]),
    ).toBe(true);
  });

  it("모서리와 화살촉의 path", () => {
    expect(ganttBendPath({ a: [-1, 0], b: [0, 1] }, 4, 10, 20)).toBe(
      "M6 20Q10 20 10 24",
    );
    expect(ganttArrowPath(4.5)).toBe("M-4.5 -4.5L0 0L-4.5 4.5");
  });
});
