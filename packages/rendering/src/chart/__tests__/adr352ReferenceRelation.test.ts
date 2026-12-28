/**
 * 참조 (shadcn.io) 와 같은 모양 — 계층 · 흐름 · 관계 · 지도 · 평면 분포 (사용자 결정 2026-12-28). 새 차트 그대로 그려, 가리킨
 * 대상마다 무엇이 남고 흐려지는지와 정지 모양의 요점을 본다.
 */
import { describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  computeChartScene,
  completeChartCreationProps,
  createChartInitialProps,
  getChartPresetId,
  type ChartProps,
  type ChartRow,
  type ChartScene,
  type ChartType,
} from "../index";
import { applySceneSelection } from "../selectionPaint";
import type { ChartTarget, Mark, PathMark, TextMark } from "../types";

const draw = async (chartType: ChartType, patch: Partial<ChartProps> = {}) => {
  const props = {
    ...(await completeChartCreationProps(createChartInitialProps(chartType))),
    ...patch,
  } as unknown as ChartProps & { data: ChartRow[] };
  return computeChartScene(
    props,
    props.data,
    { width: 640, height: 360 },
    CHART_DEFAULT_METRICS,
  );
};
const paths = (s: ChartScene) =>
  s.marks.filter((m): m is PathMark => m.kind === "path");
const texts = (s: ChartScene) =>
  s.marks.filter((m): m is TextMark => m.kind === "text");
/** 그 대상을 가리킬 때 남는가 (host 의 규칙 — `stay` ?? `focus` ?? `brighten`, 글자는 `brighten` 이 없다). */
const stays = (m: Mark, id: string) => {
  const own =
    m.stay ??
    (m.kind === "line" ? undefined : m.focus) ??
    (m.kind === "text" ? undefined : m.brighten);
  return own === undefined || own.includes(id);
};
const target = (s: ChartScene, find: (t: ChartTarget) => boolean) =>
  s.targets!.find(find)!;
const lifted = (t: ChartTarget) => (t.lift ?? []) as PathMark[];
const OFF: Partial<ChartProps> = { showTooltip: false };

/** 강조를 끈 차트의 scene 에는 강조 필드가 없다. */
const noEmphasis = (s: ChartScene) => {
  expect(s.marks.some((m) => m.stay)).toBe(false);
  expect((s.targets ?? []).some((t) => t.lift)).toBe(false);
};

describe("treemap", () => {
  it("묶음마다 옅은 상자와 머리줄 — 칸은 순서대로 옅고 같은 색 테두리", async () => {
    const s = await draw("treemap");
    const cells = paths(s).filter((m) => m.brighten);
    const frames = paths(s).filter((m) => !m.brighten);
    expect(frames.length).toBeGreaterThan(2);
    // 상자가 칸 아래에 있다.
    expect(paths(s).slice(0, frames.length)).toEqual(frames);
    for (const f of frames) {
      expect([f.fillOpacity, f.strokeOpacity]).toEqual([0.12, 0.38]);
      const own = cells.filter((c) => c.fillSeries === f.fillSeries);
      const tones = own.map((c) => c.fillOpacity!);
      expect(tones[0]).toBe(0.62);
      if (own.length > 1) expect(tones.at(-1)).toBe(0.36);
      expect([...tones].sort((a, b) => b - a)).toEqual(tones);
      for (const c of own) {
        expect(c.strokeSeries).toBe(c.fillSeries);
        // 칸은 상자 안에 3px 들여 놓인다.
        expect(c.bbox.x - f.bbox.x).toBeGreaterThanOrEqual(2.9);
        expect(f.bbox.x + f.bbox.w - c.bbox.x - c.bbox.w).toBeGreaterThan(2.9);
        expect(f.bbox.y + f.bbox.h - c.bbox.y - c.bbox.h).toBeGreaterThan(2.9);
      }
      const head = texts(s).find(
        (t) => t.weight === 600 && Math.abs(t.x - f.bbox.x - 8) < 0.1,
      )!;
      const amount = texts(s).find((t) => t.anchor === "end" && t.y === head.y);
      expect(head.anchor).toBe("start");
      expect(amount).toBeDefined();
    }
  });
  it("가리킨 칸과 그 묶음의 상자 · 머리줄만 남는다", async () => {
    const s = await draw("treemap");
    const id = s.targets![0]!.id;
    const cell = paths(s).find((m) => m.brighten?.[0] === id)!;
    const kept = s.marks.filter((m) => stays(m, id));
    expect(kept.filter((m) => m.kind === "path")).toHaveLength(2);
    // 칸의 이름 · 값, 머리줄의 이름 · 값.
    expect(kept.filter((m) => m.kind === "text")).toHaveLength(4);
    for (const m of kept)
      if (m.kind === "path") expect(m.fillSeries).toBe(cell.fillSeries);
  });
  it("드릴다운 — 머리줄을 가리키면 그 묶음의 칸이 모두 남는다", async () => {
    const s = await draw("treemap", {
      drillDown: true,
      drill: { path: [], press: true },
    });
    const group = target(s, (t) => t.id.startsWith("group-"));
    const kept = paths(s).filter((m) => stays(m, group.id));
    expect(kept.length).toBeGreaterThan(2);
    expect(new Set(kept.map((m) => m.fillSeries)).size).toBe(1);
  });
  it("강조를 끄면 그 필드가 없다", async () => {
    noEmphasis(await draw("treemap", { hoverStyle: undefined }));
    noEmphasis(await draw("treemap", OFF));
  });
});

describe("sunburst", () => {
  it("새 차트는 구멍 없이 — 「No Hole」 프리셋, 이름은 반지름 방향 · 바깥 고리일수록 옅다", async () => {
    const s = await draw("sunburst");
    expect(
      getChartPresetId("sunburst", createChartInitialProps("sunburst")),
    ).toBe("pie");
    expect(Math.min(...s.targets!.map((t) => t.arc!.r0))).toBe(0);
    const names = texts(s);
    expect(names.length).toBeGreaterThan(3);
    for (const t of names) {
      const own = s.targets!.find((x) => x.x === t.x && x.y === t.y)!;
      // 반지름의 방향과 나란하다 (거꾸로 서지 않게 반 바퀴 돌린 것도).
      const mid = (own.arc!.a0 + own.arc!.a1) / 2 - Math.PI / 2;
      const turn = ((t.angle ?? 0) * Math.PI) / 180;
      expect(Math.abs(Math.cos(mid - turn))).toBeCloseTo(1, 3);
      expect(t.text.endsWith("…")).toBe(false);
    }
    expect(new Set(paths(s).map((m) => m.fillOpacity))).toEqual(
      new Set([1, 0.85]),
    );
  });
  it("가리킨 조각의 조상과 자손만 남고 조각은 바깥으로 커진다", async () => {
    const s = await draw("sunburst");
    const kept = (id: string) =>
      s
        .targets!.filter((t) =>
          stays(
            paths(s).find((m) => m.brighten?.[0] === t.id)!,
            id,
          ),
        )
        .map((t) => t.title);
    const inner = target(s, (t) => !t.title.includes("›"));
    expect(kept(inner.id).every((t) => t.startsWith(inner.title))).toBe(true);
    expect(kept(inner.id).length).toBeGreaterThan(1);
    const leaf = target(s, (t) => t.title.includes("›"));
    expect(kept(leaf.id)).toEqual([leaf.title.split(" › ")[0], leaf.title]);
    const [under, grown, name] = lifted(leaf);
    const own = paths(s).find((m) => m.brighten?.[0] === leaf.id)!;
    expect(under!.fillPaint).toBe("surface");
    expect(grown).toEqual({ ...own, d: under!.d });
    expect(under!.d).not.toBe(own.d);
    // 다시 그린 조각이 제 이름을 가리지 않는다.
    expect(name!.kind).toBe("text");
  });
});

describe("sankey", () => {
  it("저절로 정하는 강조가 없다 — 모든 흐름이 같은 진하기, 노드는 둥글고 이름은 굵다", async () => {
    const s = await draw("sankey");
    const flows = paths(s);
    expect(
      new Set(flows.map((m) => m.fillGradient!.stops[0]!.opacity)),
    ).toEqual(new Set([0.5]));
    expect(s.targets!.every((t) => t.entries[0]!.series !== undefined)).toBe(
      true,
    );
    const names = texts(s).filter((t) => t.weight === 500);
    const values = texts(s).filter((t) => t.weight === undefined);
    expect(names.length).toBeGreaterThan(3);
    expect(values.every((t) => t.fontScale! < 1)).toBe(true);
    // 이름은 마지막 열만 오른쪽, 나머지는 노드 왼쪽.
    expect(new Set(names.map((t) => t.anchor))).toEqual(
      new Set(["start", "end"]),
    );
  });
  it("노드를 가리키면 이어진 흐름이 겹쳐 진해지고 나머지 띠는 restFlow", async () => {
    const s = await draw("sankey");
    expect(paths(s).every((m) => m.rest === "restFlow")).toBe(true);
    const node = target(s, (t) => t.id.startsWith("node-"));
    const near = paths(s).filter((m) => stays(m, node.id));
    expect(near.length).toBeGreaterThan(0);
    expect(new Set(lifted(node))).toEqual(new Set(near));
    noEmphasis(await draw("sankey", OFF));
  });
  it("무엇을 고르든 다시 그리는 흐름의 색이 바닥의 흐름과 같다", async () => {
    const s = await draw("sankey", { selectionMode: "multiple" });
    let checked = 0;
    for (const chosen of s.targets!) {
      const painted = applySceneSelection(s, new Set([chosen.selectKey!]));
      s.targets!.forEach((t, i) =>
        t.lift?.forEach((mark, k) => {
          checked += 1;
          expect(painted.targets![i]!.lift![k]).toEqual(
            painted.marks[s.marks.indexOf(mark)],
          );
        }),
      );
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe("관계", () => {
  it("nodeTree — 가지 이름만 굵고 옅다", async () => {
    const s = await draw("nodeTree");
    for (const t of texts(s))
      expect(t.weight).toBe(t.role === "tick" ? 500 : undefined);
  });
  it("nodeLink — 노드에 바탕색 테두리, 연결선은 1.5 ~ 3.25", async () => {
    const s = await draw("nodeLink");
    const nodes = paths(s).filter((m) => m.strokePaint === "surface");
    const links = paths(s).filter((m) => m.strokePaint === "neutral");
    expect(nodes.every((m) => m.strokeWidth === 1.5)).toBe(true);
    const widths = links.map((m) => m.strokeWidth!);
    expect(Math.max(...widths)).toBe(3.25);
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(1.5);
  });
});

describe("평면 분포", () => {
  it("hexbin — 가리킨 칸만 남고 축 색 테두리 1.5 로 다시 그린다", async () => {
    const s = await draw("hexbin");
    const [t] = s.targets!;
    expect(paths(s).filter((m) => stays(m, t!.id))).toHaveLength(1);
    expect(lifted(t!)).toMatchObject([
      { d: paths(s)[0]!.d, role: "axis", strokeWidth: 1.5 },
    ]);
    noEmphasis(await draw("hexbin", OFF));
  });
  it("density2d — 등고선은 restContour, 점은 0.7", async () => {
    const s = await draw("density2d");
    const contours = paths(s).filter((m) => m.strokeSeries !== undefined);
    const dots = paths(s).filter((m) => m.strokeSeries === undefined);
    expect(contours.every((m) => m.rest === "restContour")).toBe(true);
    expect(dots.every((m) => m.fillOpacity === 0.7 && !m.rest)).toBe(true);
    const [t] = s.targets!;
    expect(contours.some((m) => stays(m, t!.id))).toBe(false);
    expect(dots.filter((m) => stays(m, t!.id))).toHaveLength(1);
    expect(t!.points).toHaveLength(1);
  });
  it("vectorField — 가리킨 화살표를 바탕색 5.5 + 제 색 3 으로", async () => {
    const s = await draw("vectorField");
    const t = target(s, (x) => (x.lift?.length ?? 0) > 0);
    const own = paths(s).find((m) => stays(m, t.id))!;
    expect(lifted(t)).toMatchObject([
      { d: own.d, strokePaint: "surface", strokeWidth: 5.5 },
      { d: own.d, strokePaint: own.strokePaint, strokeWidth: 3 },
    ]);
  });
  it("단계 범례의 표식은 작은 네모", async () => {
    for (const type of ["hexbin", "vectorField", "choropleth"] as const) {
      const { legend } = await draw(type);
      expect(legend!.items.length).toBeGreaterThan(1);
      for (const { swatch, text } of legend!.items) {
        expect([swatch.w, swatch.h, swatch.radius]).toEqual([12, 12, 3]);
        expect(text.x - swatch.x - swatch.w).toBeCloseTo(8, 1);
      }
    }
    // 이름으로 가르는 범례는 띠 그대로다.
    const { legend } = await draw("bubbleMap");
    expect(legend!.items[0]!.swatch).toMatchObject({ w: 15, h: 3 });
  });
});

describe("지도", () => {
  it("choropleth — 채움 0.85 · 경계 0.5, 가리킨 나라는 꽉 찬 색", async () => {
    const s = await draw("choropleth");
    for (const m of paths(s)) {
      expect(m.fillOpacity).toBe(0.85);
      expect(m.strokeWidth).toBe(0.5);
    }
    const [t] = s.targets!;
    expect(lifted(t!)).toMatchObject([{ d: t!.path, fillOpacity: 1 }]);
    expect(paths(s).filter((m) => stays(m, t!.id))).toHaveLength(1);
    noEmphasis(await draw("choropleth", OFF));
  });
  it("choropleth · map 의 표식은 아무것도 흐리지 않고 고리만 두른다", async () => {
    const s = await draw("map");
    const [t] = s.targets!;
    expect(s.marks.every((m) => stays(m, t!.id))).toBe(true);
    expect(lifted(t!)).toMatchObject([{ pulse: true, strokeSeries: 0 }]);
    // 강조를 끈 지도는 그전처럼 밝아진다.
    const plain = await draw("map", { hoverStyle: undefined });
    noEmphasis(plain);
    expect(paths(plain).filter((m) => m.brighten).length).toBe(
      plain.targets!.length,
    );
  });
  it("bubbleMap · globe — 가리킨 원만 남고 축 색 테두리 1.5", async () => {
    for (const type of ["bubbleMap", "globe"] as const) {
      const s = await draw(type);
      const [t] = s.targets!;
      const spots = paths(s).filter((m) => m.focus);
      expect(spots.filter((m) => stays(m, t!.id))).toHaveLength(1);
      expect(spots[0]!.fillOpacity).toBe(type === "bubbleMap" ? 0.65 : 1);
      const [top] = lifted(t!);
      expect(top).toMatchObject({ role: "axis", strokeWidth: 1.5 });
      expect(top!.strokePaint).toBeUndefined();
    }
  });
  it("routeMap — 가리킨 길이 1.5px 굵어지고 지점의 점은 늘 남는다", async () => {
    const s = await draw("routeMap");
    const t = target(s, (x) => x.id.startsWith("route-"));
    const lines = paths(s).filter((m) => m.strokeSeries !== undefined);
    expect(lines.filter((m) => stays(m, t.id))).toHaveLength(1);
    expect(lifted(t)[0]!.strokeWidth).toBeCloseTo(t.strokeWidth! + 1.5, 1);
    const dots = paths(s).filter((m) => m.fillPaint === "neutral");
    expect(dots.length).toBeGreaterThan(2);
    expect(dots.every((m) => stays(m, t.id))).toBe(true);
    // 지점을 가리키면 그곳에 닿는 길이 남는다.
    const place = target(s, (x) => x.id.startsWith("place-"));
    expect(lines.filter((m) => stays(m, place.id))).toHaveLength(
      Number(place.entries[0]!.text),
    );
  });
});
