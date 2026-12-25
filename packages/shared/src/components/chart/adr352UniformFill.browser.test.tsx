/**
 * ADR-352 Phase 1-B — 균일 채움 (`shapeGradient: false`) 이 DOM 에 닿는다.
 *
 * 막대 · 면 · radar 의 채움은 gradient 정의를 `fill="url(#…)"` 로 읽는다. DOM host 는 막대 shape · 면 gradient ·
 * radar gradient 를 scene 과 따로 만들어 넘기므로 (같은 builder — 입력을 한 번 더 싣는다) 설정이 그 입력에 실리지 않으면
 * Canvas 만 바뀐다. 판정은 그려진 요소가 가리키는 gradient 의 계산된 stop 불투명도다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Chart } from "../Chart";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
});

const ROWS = [
  { category: "A", value: 10, series: "u" },
  { category: "B", value: 30, series: "u" },
  { category: "C", value: 20, series: "u" },
  { category: "A", value: 5, series: "v" },
  { category: "B", value: 15, series: "v" },
  { category: "C", value: 25, series: "v" },
];

function mount(props: Record<string, unknown>) {
  if (!root) {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  root.render(
    <Chart
      isAnimationActive={false}
      {...(props as object)}
      data={ROWS as never}
      style={{ width: 480, height: 300 }}
    />,
  );
}

/** `selector` 요소들이 채움으로 가리키는 gradient 의 stop 불투명도 (요소마다 한 줄). */
function fillStops(selector: string): number[][] {
  return Array.from(host!.querySelectorAll<SVGElement>(selector)).flatMap(
    (el) => {
      const painted = [el, ...el.querySelectorAll<SVGElement>("*")].find((n) =>
        /^url\(/.test(n.getAttribute("fill") ?? ""),
      );
      const id = /#([^")]+)/.exec(painted?.getAttribute("fill") ?? "")?.[1];
      const gradient = id ? host!.querySelector(`[id="${id}"]`) : null;
      if (!gradient) return [];
      return [
        Array.from(gradient.querySelectorAll("stop")).map((stop) =>
          Number(getComputedStyle(stop).stopOpacity),
        ),
      ];
    },
  );
}
const drawn = async (selector: string, count: number) => {
  await vi.waitFor(() => expect(fillStops(selector)).toHaveLength(count));
  return fillStops(selector);
};

describe("ADR-352 균일 채움 — DOM", () => {
  it("막대: 미지정은 명암, false 는 한 색", async () => {
    mount({ chartType: "bar" });
    for (const stops of await drawn(".recharts-rectangle", 6))
      expect(Math.min(...stops)).toBeLessThan(1);
    mount({ chartType: "bar", shapeGradient: false });
    await vi.waitFor(() =>
      expect(
        fillStops(".recharts-rectangle").every((stops) =>
          stops.every((o) => o === 1),
        ),
      ).toBe(true),
    );
    expect(fillStops(".recharts-rectangle")).toHaveLength(6);
  });

  // (면의 명암은 rule `chart.areaFill` — 값 쪽 끝 0.3 → 바닥선 0: 참조 area 처럼 아래로 흐려진다, 사용자 결정 2026-12-25.)
  it("면: 미지정은 아래로 흐려지고 (값 쪽 끝 → 바닥선 0), false 는 전체가 값 쪽 끝의 한 값", async () => {
    mount({ chartType: "area" });
    const before = await drawn(".recharts-area-area", 2);
    for (const stops of before) expect(Math.min(...stops)).toBe(0);
    const peak = Math.max(...before[0]!);
    expect(peak).toBeGreaterThan(0);
    expect(peak).toBeLessThan(1);
    mount({ chartType: "area", shapeGradient: false });
    await vi.waitFor(() =>
      expect(
        fillStops(".recharts-area-area").every((stops) =>
          stops.every((o) => o === peak),
        ),
      ).toBe(true),
    );
    expect(fillStops(".recharts-area-area")).toHaveLength(2);
  });

  it("radar: 미지정은 바깥이 짙고, false 는 전체가 옅은 한 값", async () => {
    mount({ chartType: "radar" });
    const before = await drawn(".recharts-polygon", 2);
    for (const stops of before) expect(new Set(stops).size).toBe(2);
    const base = Math.min(...before[0]!);
    mount({ chartType: "radar", shapeGradient: false });
    await vi.waitFor(() =>
      expect(
        fillStops(".recharts-polygon").every((stops) =>
          stops.every((o) => o === base),
        ),
      ).toBe(true),
    );
    expect(fillStops(".recharts-polygon")).toHaveLength(2);
  });

  it("true 는 미지정과 같다 (막대)", async () => {
    mount({ chartType: "bar" });
    const before = await drawn(".recharts-rectangle", 6);
    mount({ chartType: "bar", shapeGradient: true });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(fillStops(".recharts-rectangle")).toEqual(before);
  });
});
