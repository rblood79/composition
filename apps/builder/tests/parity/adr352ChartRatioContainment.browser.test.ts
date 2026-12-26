// ADR-352 — Chart 상자 (width 100% · min-width min(320, 100%) · aspect-ratio 16/9 · inline-size containment 320) 의
// Chrome ↔ 엔진 대조. 폭을 정할 것이 없는 부모에서는 320, 좁은 부모에서는 부모 폭.
import { beforeAll, expect, it } from "vitest";
import { EngineLayout } from "@/builder/workspace/canvas/wasm-bindings/engine";
import { initEngineWasm } from "@/builder/workspace/canvas/wasm-bindings/engineWasm";
import { catalogInlineSizeContainment } from "../../../../packages/shared/src/catalog/runtime/inlineSizeContainment";

beforeAll(async () => initEngineWasm());

const layout = { contain: "inline-size", containIntrinsicWidth: "294px" };

for (const mode of ["narrow", "hug-column", "hug-row", "wide"] as const) {
  it(`contained ratio box: ${mode}`, () => {
    const outer = document.createElement("div");
    outer.style.cssText = "position:absolute;width:800px;display:flex;";
    const host = document.createElement("div");
    const chart = document.createElement("div");
    const hug = mode.startsWith("hug");
    const hostStyle: Record<string, string> = {
      display: "flex",
      flexDirection: mode === "hug-row" ? "row" : "column",
      ...(mode === "narrow" ? { width: "288px" } : {}),
      ...(mode === "wide" ? { width: "600px" } : {}),
      ...(hug ? { alignItems: "flex-start" } : {}),
    };
    Object.assign(host.style, hostStyle);
    chart.style.cssText =
      "display:block;box-sizing:border-box;width:100%;min-width:min(320px,100%);aspect-ratio:16/9;padding:12px;border:1px solid;contain:inline-size;contain-intrinsic-width:294px;";
    host.append(chart);
    outer.append(host);
    document.body.append(outer);
    try {
      const used = chart.getBoundingClientRect();
      const engine = new EngineLayout();
      const leaf = {
        style: {
          display: "block",
          width: "100%",
          minWidth: "min(320px, 100%)",
          aspectRatio: 16 / 9,
          paddingTop: "12px",
          paddingRight: "12px",
          paddingBottom: "12px",
          paddingLeft: "12px",
          borderTop: "1px",
          borderRight: "1px",
          borderBottom: "1px",
          borderLeft: "1px",
          ...catalogInlineSizeContainment(layout),
        },
        children: [],
      };
      const handles = engine.buildTreeBatch(
        JSON.stringify([
          leaf,
          { style: hostStyle, children: [0] },
          { style: { display: "flex", width: "800px" }, children: [1] },
        ]),
      );
      engine.computeLayout(handles.at(-1)!, 800, -1);
      const box = engine.getLayoutsBatch(handles).get(handles[0])!;
      expect({ width: used.width, height: used.height }).toEqual({
        width: { narrow: 288, "hug-column": 320, "hug-row": 320, wide: 600 }[
          mode
        ],
        height: expect.any(Number),
      });
      expect(Math.abs(box.width - used.width)).toBeLessThan(0.5);
      expect(Math.abs(box.height - used.height)).toBeLessThan(0.5);
    } finally {
      outer.remove();
    }
  });
}
