/**
 * family 차트 hover (사용자 2026-11-30 — reaviz 대조에서 놓친 동작 1 · 3).
 *
 * - 가리킨 대상의 그림 (막대 · 칸 · 호 · 점) 만 Recharts 막대 · 호와 같은 밝기 filter 로 밝아진다
 *   (`Mark.brighten` → `data-chart-hot` + `filter="url(#…)"` — `CHART_ACTIVE_BAR_BRIGHTNESS`). 벗어나면 돌아온다.
 * - 툴팁을 끄면 Recharts 막대처럼 강조도 없다 (가리킬 대상이 없다).
 * - chord 는 sankey 처럼 흐린다 — 띠 어디를 가리켜도 그 띠 + 양 끝 마디만 남는다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import {
  CHART_DEFAULT_PROPS,
  CHART_FAMILY_OF,
  computeChartScene,
  createChartInitialProps,
  loadChartFamily,
  resolveChartMetrics,
  type ChartProps,
  type ChartScene,
  type ChartTarget,
  type FamilyChartType,
} from "@composition/rendering";
import { resolveComponentRule } from "../../catalog/resolvers/resolveComponentRule";
import { CHART_ACTIVE_BAR_BRIGHTNESS } from "./chartInteraction";
import { CHART_LEGEND_DIM_OPACITY } from "./svgDecorations";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
});

async function mount(
  type: FamilyChartType,
  showTooltip = true,
  patch: Partial<ChartProps> = {},
): Promise<ChartScene> {
  const family = await loadChartFamily(CHART_FAMILY_OF[type]);
  const props = {
    ...CHART_DEFAULT_PROPS,
    ...createChartInitialProps(type),
    ...family.sampleProps(type),
    isAnimationActive: false,
    showTooltip,
    ...patch,
  } as ChartProps;
  const rows = [...family.sample(type)];
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(
    <Chart
      {...(props as object)}
      data={rows}
      style={{ width: 720, height: 420, boxSizing: "border-box" }}
    />,
  );
  await vi.waitFor(() =>
    expect(host!.querySelector(`[data-chart-family="${type}"]`)).toBeTruthy(),
  );
  const el = host.querySelector<HTMLElement>(".react-aria-Chart")!;
  const r = el.getBoundingClientRect();
  return computeChartScene(
    props,
    rows,
    { width: r.width, height: r.height },
    resolveChartMetrics(resolveComponentRule("Chart")?.chart),
  );
}

const surface = () => host!.querySelector<HTMLElement>("[data-chart-targets]")!;

/**
 * 대상 안쪽 한 점 — 고리 조각이면 가운데 반지름 · 가운데 각도, 칸 모음 히트 (`path` — waffle) 면 그 대상이 밝히는 첫
 * 칸의 가운데, 사각형이면 가운데, 아니면 툴팁 기준점.
 */
const inside = (scene: ChartScene, t: ChartTarget) => {
  if (t.arc) {
    const r = (t.arc.r0 + t.arc.r1) / 2;
    const a = (t.arc.a0 + t.arc.a1) / 2;
    return { x: t.arc.cx + r * Math.sin(a), y: t.arc.cy - r * Math.cos(a) };
  }
  if (t.path) {
    const m = scene.marks.find(
      (m) =>
        (m.kind === "rect" || m.kind === "path") && m.brighten?.[0] === t.id,
    );
    if (m?.kind === "path")
      return { x: m.bbox.x + m.bbox.w / 2, y: m.bbox.y + m.bbox.h / 2 };
  }
  return t.rect
    ? { x: t.rect.x + t.rect.w / 2, y: t.rect.y + t.rect.h / 2 }
    : { x: t.x, y: t.y };
};

const brightenOf = (scene: ChartScene, id: string) =>
  scene.marks.filter(
    (m) => (m.kind === "rect" || m.kind === "path") && m.brighten?.includes(id),
  ).length;

async function leave() {
  await userEvent.hover(host!.firstElementChild as HTMLElement, {
    position: { x: 1, y: 1 },
  });
  await userEvent.unhover(surface());
}

const BRIGHTENED: readonly FamilyChartType[] = [
  "lollipop",
  "segmented",
  "waffle",
  "funnel",
  "pareto",
  "waterfall",
  "marimekko",
  "skyline",
  "gauge",
  "bullet",
  "histogram",
  "heatmap",
  "calendar",
  "treemap",
  "sunburst",
];

it.each(BRIGHTENED)(
  "%s — 가리킨 대상의 그림만 밝아지고 벗어나면 돌아온다",
  async (type) => {
    const scene = await mount(type);
    const target = (scene.targets ?? []).find(
      (t) => brightenOf(scene, t.id) > 0,
    );
    expect(target, "강조 그림이 있는 대상").toBeTruthy();
    const { x, y } = inside(scene, target!);
    await userEvent.hover(surface(), { position: { x, y } });
    // 실제로 가리킨 대상 — 툴팁 표시 (`data-chart-target`).
    let id = "";
    await vi.waitFor(() => {
      id =
        host!
          .querySelector("[data-chart-target]")
          ?.getAttribute("data-chart-target") ?? "";
      expect(id).not.toBe("");
    });
    const hot = host!.querySelectorAll("[data-chart-hot]");
    expect(hot.length).toBe(brightenOf(scene, id));
    expect(hot.length).toBeGreaterThan(0);
    // filter 는 차트 안의 밝기 filter — 막대 · 호와 같은 배율.
    for (const el of hot) {
      const ref = el.getAttribute("filter")!.match(/^url\(#(.+)\)$/)![1];
      const filter = host!.querySelector(`filter[id="${ref}"]`)!;
      expect(filter).toBeTruthy();
      for (const fn of filter.querySelectorAll("feFuncR, feFuncG, feFuncB"))
        expect(fn.getAttribute("slope")).toBe(
          String(CHART_ACTIVE_BAR_BRIGHTNESS),
        );
    }
    await leave();
    await vi.waitFor(() =>
      expect(host!.querySelectorAll("[data-chart-hot]")).toHaveLength(0),
    );
  },
);

it("툴팁을 끄면 강조도 없다 (Recharts 막대와 같다 — 가리킬 대상이 없다)", async () => {
  const scene = await mount("pareto", false);
  expect(scene.targets).toHaveLength(0);
  expect(host!.querySelector("[data-chart-brighten]")).toBeNull();
  expect(host!.querySelector("[data-chart-targets]")).toBeNull();
});

async function expectChordFocus(scene: ChartScene, id: string) {
  const focusable = scene.marks.filter(
    (m) => m.kind !== "line" && m.focus !== undefined,
  );
  const kept = focusable.filter(
    (m) => m.kind !== "line" && m.focus!.includes(id),
  ).length;
  await vi.waitFor(() => {
    const all = host!.querySelectorAll("[data-chart-focus]");
    const dim = host!.querySelectorAll("[data-chart-dim]");
    expect(all.length).toBe(focusable.length);
    expect(all.length - dim.length).toBe(kept);
    expect(dim.length).toBeGreaterThan(0);
    for (const el of dim)
      expect(Number(getComputedStyle(el).opacity)).toBeCloseTo(
        CHART_LEGEND_DIM_OPACITY,
        2,
      );
  });
}

it("chord — 마디를 가리키면 그 마디 · 이어진 띠 · 이웃 마디만, 벗어나면 돌아온다", async () => {
  const scene = await mount("chord");
  const group = (scene.targets ?? []).find((t) => t.id.startsWith("group-"))!;
  await userEvent.hover(surface(), { position: { x: group.x, y: group.y } });
  await expectChordFocus(scene, group.id);
  await leave();
  await vi.waitFor(() =>
    expect(host!.querySelectorAll("[data-chart-dim]")).toHaveLength(0),
  );
});

it("chord — 띠의 가운데 점에서 먼 곳을 가리켜도 그 띠 · 양 끝 마디만 남는다", async () => {
  const scene = await mount("chord");
  // 띠 path 의 첫 점 (출발 마디 호 위) 에서 원 가운데 쪽으로 조금 들어간 자리 — 가운데 점 둘레 (r 6 + 12) 밖.
  const plot = scene.plot;
  const cx = plot.x + plot.w / 2;
  const cy = plot.y + plot.h / 2;
  const pick = (scene.targets ?? [])
    .filter((t) => t.id.startsWith("chord-") && t.path)
    .map((t) => {
      const m = t.path!.match(/^M\s*([\d.-]+)[ ,]([\d.-]+)/)!;
      const px = Number(m[1]);
      const py = Number(m[2]);
      const x = px + (cx - px) * 0.08;
      const y = py + (cy - py) * 0.08;
      return { t, x, y, far: Math.hypot(t.x - x, t.y - y) - (t.r ?? 0) };
    })
    .sort((a, b) => b.far - a.far);
  // 그 자리를 실제로 가리켰을 때 맞는 대상 — 겹친 띠 · 마디가 있으면 위의 것이 이긴다.
  for (const p of pick) {
    await userEvent.hover(surface(), { position: { x: p.x, y: p.y } });
    const id = await vi
      .waitFor(() => {
        const v = host!
          .querySelector("[data-chart-target]")
          ?.getAttribute("data-chart-target");
        expect(v).toBeTruthy();
        return v!;
      })
      .catch(() => "");
    if (id !== p.t.id) continue;
    expect(p.far).toBeGreaterThan(12);
    await expectChordFocus(scene, id);
    // 포인터를 차트 밖으로 — 다음 파일의 차트가 남은 포인터 자리에서 hover 를 받지 않게.
    await leave();
    return;
  }
  throw new Error("띠 하나도 띠 모양 안에서 맞지 않았다");
});

/** 화면 위 한 점 (차트 상자 기준) 의 맨 위 요소가 강조된 그림인지. */
function hotAt(x: number, y: number): boolean {
  const box = surface().getBoundingClientRect();
  const el = document.elementFromPoint(box.left + x, box.top + y);
  return el?.closest("[data-chart-hot]") !== null && el !== null;
}

it("waffle — 다른 항목의 둘레 상자 안에 있는 칸을 가리켜도 그 칸의 항목이 밝아진다 (Codex 판독)", async () => {
  const scene = await mount("waffle");
  const targets = scene.targets ?? [];
  // 칸 하나의 가운데가 다른 항목 대상의 상자 안에도 드는 칸 — 둘레 상자 히트면 다른 항목이 이긴다.
  const cells = scene.marks.flatMap((m) =>
    m.kind === "path" && m.brighten
      ? [
          {
            id: m.brighten[0],
            x: m.bbox.x + m.bbox.w / 2,
            y: m.bbox.y + m.bbox.h / 2,
          },
        ]
      : [],
  );
  const overlapped = cells.filter((c) =>
    targets.some(
      (t) =>
        t.id !== c.id &&
        t.rect !== undefined &&
        c.x >= t.rect.x &&
        c.x <= t.rect.x + t.rect.w &&
        c.y >= t.rect.y &&
        c.y <= t.rect.y + t.rect.h,
    ),
  );
  expect(overlapped.length, "둘레 상자가 겹치는 칸 (표본)").toBeGreaterThan(0);
  for (const c of [overlapped[0], overlapped[overlapped.length - 1]]) {
    await userEvent.hover(surface(), { position: { x: c.x, y: c.y } });
    await vi.waitFor(() =>
      expect(
        host!
          .querySelector("[data-chart-target]")
          ?.getAttribute("data-chart-target"),
      ).toBe(c.id),
    );
    expect(hotAt(c.x, c.y)).toBe(true);
  }
  await leave();
});

it("gauge — 값 호 어디를 가리켜도 값 호가 밝아지고, 값 밖 트랙 · 가운데는 강조하지 않는다 (Codex 판독)", async () => {
  const scene = await mount("gauge");
  const value = scene.marks.find(
    (m) => m.kind === "path" && m.brighten?.includes("value"),
  );
  expect(value).toBeTruthy();
  // 값 호 · 트랙 — 같은 중심 · 반지름의 고리. 트랙 = 값 호와 겹치는 fillRole grid path.
  const track = scene.marks.find(
    (m) => m.kind === "path" && m.fillRole === "grid",
  )!;
  expect(track).toBeTruthy();
  const box = track.kind === "path" ? track.bbox : null!;
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const R = box.w / 2;
  // 호 위의 점 — 각도 (12 시 = 0, 시계 방향, 도) · 고리 안쪽 가장자리에서 조금 안.
  const inRing = (deg: number) => {
    // 고리 두께 안 — 바깥 반지름에서 1.5px 안쪽.
    const r = R - 1.5;
    const rad = (deg * Math.PI) / 180;
    return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
  };
  // 기본 gauge (240° 호, 시작 −120°) 의 값 호 시작 바로 뒤 — 12 시에서 먼 아래 왼쪽.
  const start = inRing(-110);
  await userEvent.hover(surface(), { position: start });
  await vi.waitFor(() =>
    expect(
      host!
        .querySelector("[data-chart-target]")
        ?.getAttribute("data-chart-target"),
    ).toBe("value"),
  );
  expect(hotAt(start.x, start.y)).toBe(true);
  await leave();
  // 값 밖 트랙 (끝 바로 앞 — 표본 값은 끝까지 차지 않는다) · 가운데 — 강조 없음.
  for (const p of [inRing(115), { x: cx, y: cy }]) {
    await userEvent.hover(surface(), { position: p });
    await new Promise((r) => setTimeout(r, 120));
    expect(host!.querySelectorAll("[data-chart-hot]")).toHaveLength(0);
  }
  await leave();
});

it("waffle — 칸의 둥근 모서리 밖 (사각형 안) 은 가리키지 않는다 (Codex 판독 둘째)", async () => {
  const scene = await mount("waffle");
  // 모서리 반지름 2 이상인 칸 (칸 path 의 첫 명령 다음이 호 — `roundRectPath`).
  const cell = scene.marks.find(
    (m) => m.kind === "path" && m.brighten && /A/.test(m.d),
  );
  expect(cell, "둥근 칸").toBeTruthy();
  const b = cell!.kind === "path" ? cell!.bbox : null!;
  await userEvent.hover(surface(), {
    position: { x: b.x + 0.3, y: b.y + 0.3 },
  });
  await new Promise((r) => setTimeout(r, 120));
  expect(host!.querySelector("[data-chart-target]")).toBeNull();
  expect(host!.querySelectorAll("[data-chart-hot]")).toHaveLength(0);
  // 같은 칸 가운데는 잡힌다.
  await userEvent.hover(surface(), {
    position: { x: b.x + b.w / 2, y: b.y + b.h / 2 },
  });
  await vi.waitFor(() =>
    expect(
      host!
        .querySelector("[data-chart-target]")
        ?.getAttribute("data-chart-target"),
    ).toBe(cell!.kind === "path" ? cell!.brighten![0] : ""),
  );
  await leave();
});

it("gauge ticks — 마지막 켜진 눈금과 값 자리 사이 빈 곳은 값 툴팁을 띄우지 않고, 켜진 눈금은 띄운다 (Codex 판독 둘째)", async () => {
  type Line = Extract<ChartScene["marks"][number], { kind: "line" }>;
  const ticksOf = (scene: ChartScene) =>
    scene.marks.filter(
      (m) => m.kind === "line" && m.role === "grid" && m.width !== undefined,
    ) as Line[];
  // 1 회차 — 눈금 수. 2 회차 — 값이 k 번째와 k+1 번째 눈금 사이 한가운데에 오게 값 범위를 잡는다.
  const first = ticksOf(await mount("gauge", true, { shape: "ticks" }));
  root?.unmount();
  host?.remove();
  const family = await loadChartFamily("kpi");
  const value = Number(
    (family.sample("gauge")[0] as Record<string, unknown>).value,
  );
  const n = first.length;
  const k = Math.floor(n * 0.6);
  const frac = (k + 0.5) / (n - 1);
  const scene = await mount("gauge", true, {
    shape: "ticks",
    valueMin: 0,
    valueMax: value / frac,
  });
  const ticks = ticksOf(scene);
  expect(ticks).toHaveLength(n);
  const lit = ticks.filter((m) => m.paint === "accent");
  expect(lit).toHaveLength(k + 1);
  // 빈 곳 — 마지막 켜진 눈금에서 값 자리 쪽으로 눈금 간격의 0.35 (반 굵기 ≤ 간격 × 0.21 밖), 눈금 길이 가운데.
  const a = ticks[k];
  const b = ticks[k + 1];
  const gapPoint = {
    x: (a.x1 + a.x2) / 2 + ((b.x1 + b.x2) / 2 - (a.x1 + a.x2) / 2) * 0.35,
    y: (a.y1 + a.y2) / 2 + ((b.y1 + b.y2) / 2 - (a.y1 + a.y2) / 2) * 0.35,
  };
  await userEvent.hover(surface(), { position: gapPoint });
  await new Promise((r) => setTimeout(r, 120));
  expect(host!.querySelector("[data-chart-target]")).toBeNull();
  await userEvent.hover(surface(), {
    position: { x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2 },
  });
  await vi.waitFor(() =>
    expect(
      host!
        .querySelector("[data-chart-target]")
        ?.getAttribute("data-chart-target"),
    ).toBe("value"),
  );
  await leave();
});
