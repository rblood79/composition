import { describe, expect, it } from "vitest";
import { specShapesToSkia } from "./specShapeConverter";

// 2026-12-05 user 「헤더 두번째줄 칸 … 마지막 셀 width 가 다른 셀처럼 고정」: a Gantt header's unit
// labels keep their cell's whole width and the cell's edge cuts them — a `container` shape with
// `clip` cuts its children at its box (the DOM track's `overflow: hidden`).
describe("specShapesToSkia — a clipping container", () => {
  it("clip 을 단 container 는 자기 상자로 자식을 자른다 (inset 0)", () => {
    const root = specShapesToSkia(
      [
        {
          type: "container",
          x: 0,
          y: 0,
          width: 100,
          height: 20,
          clip: true,
          children: [
            {
              type: "text",
              x: -30,
              y: 10,
              text: "22 Sun",
              fontSize: 12,
              fontFamily: "sans-serif",
            },
          ],
        },
      ],
      "light",
      100,
      20,
    );
    const box = root.children?.[0];
    expect(box?.width).toBe(100);
    expect(box?.height).toBe(20);
    expect(box?.clipPath).toEqual({
      type: "inset",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderRadius: 0,
      // (a clip box — the executor puts its edges on the page's device px grid)
      box: true,
    });
    expect(box?.children?.[0]?.type).toBe("text");
  });

  it("clip 이 없는 container 는 자르지 않는다", () => {
    const root = specShapesToSkia(
      [{ type: "container", x: 0, y: 0, width: 100, height: 20, children: [] }],
      "light",
      100,
      20,
    );
    expect(root.children?.[0]?.clipPath).toBeUndefined();
  });
});
