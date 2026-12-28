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
  type ChartRow,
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
  patch: Partial<ChartProps> & { data?: ChartRow[] } = {},
): Promise<ChartScene> {
  const family = await loadChartFamily(CHART_FAMILY_OF[type]);
  const props = {
    ...CHART_DEFAULT_PROPS,
    ...createChartInitialProps(type),
    ...family.sampleProps(type),
    // 밝기 강조 · 점선 안내선은 가리킴 강조를 켜지 않은 (저장된) 차트의 표시다 — 새 차트의 강조는 `adr352Reference*` 가 본다.
    hoverStyle: "default",
    isAnimationActive: false,
    showTooltip,
    ...patch,
  } as ChartProps;
  const rows = patch.data ?? [...family.sample(type)];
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
  if (t.path && t.stroke) {
    // 선 히트 — 첫 선분 가운데.
    const ps = pointsOf(t.path);
    return { x: (ps[0].x + ps[1].x) / 2, y: (ps[0].y + ps[1].y) / 2 };
  }
  if (t.path) {
    // 채운 모양 히트 (waffle 칸 모음 · ridgeline 띠 + 면) — 대상이 밝히는 첫 그림 · 띠 · 기준점 중 모양 안인 첫 점.
    const m = scene.marks.find(
      (m) => m.kind === "path" && m.brighten?.[0] === t.id,
    );
    const shape = new Path2D(t.path);
    const ctx = document.createElement("canvas").getContext("2d")!;
    const found = [
      ...(m?.kind === "path"
        ? [{ x: m.bbox.x + m.bbox.w / 2, y: m.bbox.y + m.bbox.h / 2 }]
        : []),
      ...(t.rect
        ? [{ x: t.rect.x + t.rect.w / 2, y: t.rect.y + t.rect.h / 2 }]
        : []),
      { x: t.x, y: t.y },
    ].find((p) => ctx.isPointInPath(shape, p.x, p.y));
    if (found) return found;
  }
  return t.rect
    ? { x: t.rect.x + t.rect.w / 2, y: t.rect.y + t.rect.h / 2 }
    : { x: t.x, y: t.y };
};

/** path data 의 좌표 (명령 글자와 함께 — `M` 이 새 모양의 시작). */
function pointsOf(d: string): { cmd: string; x: number; y: number }[] {
  const out: { cmd: string; x: number; y: number }[] = [];
  let cmd = "M";
  for (const m of d.matchAll(/([A-Za-z])?\s*(-?[\d.]+)[ ,]\s*(-?[\d.]+)/g)) {
    if (m[1]) cmd = m[1].toUpperCase();
    out.push({ cmd, x: Number(m[2]), y: Number(m[3]) });
  }
  return out;
}

const brightenOf = (scene: ChartScene, id: string) =>
  scene.marks.filter((m) => m.kind !== "text" && m.brighten?.includes(id))
    .length;

async function leave() {
  await userEvent.hover(host!.firstElementChild as HTMLElement, {
    position: { x: 1, y: 1 },
  });
  await userEvent.unhover(surface());
}

/** 가리킨 대상의 그림을 밝히는 종류 — 선 mark (막대선 · 수염 · 심지 · 연결선) 도 (사용자 2026-12-01 「1 진행」). */
const BRIGHTENED: readonly [FamilyChartType, Partial<ChartProps>][] = [
  ["lollipop", {}],
  ["segmented", {}],
  ["waffle", {}],
  // funnel 기본 = reaviz 가로 깔때기 (2026-12-01 — 단계마다 면 조각), 세로 (역삼각형) · 세로 겹침도 같은 조각.
  ["funnel", {}],
  ["funnel", { funnelOrientation: "vertical" } as Partial<ChartProps>],
  [
    "funnel",
    { funnelOrientation: "vertical", shape: "layered" } as Partial<ChartProps>,
  ],
  ["pareto", {}],
  ["waterfall", {}],
  ["marimekko", {}],
  ["skyline", {}],
  ["gauge", {}],
  ["gauge", { shape: "ticks" } as Partial<ChartProps>],
  ["bullet", {}],
  ["histogram", {}],
  ["heatmap", {}],
  ["calendar", {}],
  ["treemap", {}],
  ["sunburst", {}],
  ["bubble", {}],
  ["sparkline", { shape: "bar" } as Partial<ChartProps>],
  ["bump", {}],
  ["slope", {}],
  ["dumbbell", {}],
  ["box", {}],
  ["box", { shape: "violin" } as Partial<ChartProps>],
  ["beeswarm", {}],
  ["ridgeline", {}],
  ["candlestick", {}],
  ["parallel", {}],
];

it.each(BRIGHTENED)(
  "%s %o — 가리킨 대상의 그림만 밝아지고 벗어나면 돌아온다",
  async (type, patch) => {
    const scene = await mount(type, true, patch);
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

it("funnel 깔때기 · bubble — 가리킨 자리의 맨 위 그림이 밝아진 조각 · 원이고, 칠 밖은 아무것도 가리키지 않는다", async () => {
  for (const type of ["funnel", "bubble"] as const) {
    const scene = await mount(type);
    const targets = scene.targets ?? [];
    for (const t of targets) {
      const { x, y } = inside(scene, t);
      await userEvent.hover(surface(), { position: { x, y } });
      await vi.waitFor(() =>
        expect(
          host!
            .querySelector("[data-chart-target]")
            ?.getAttribute("data-chart-target"),
        ).toBe(t.id),
      );
      // 포인터 아래 맨 위 그림 = 밝아진 그 대상의 모양 (글자 · 경계선은 건너뛴다).
      const box = surface().getBoundingClientRect();
      const under = document
        .elementsFromPoint(box.left + x, box.top + y)
        .find((el) => el.tagName !== "text" && el.tagName !== "tspan");
      expect(
        under?.closest("[data-chart-hot]") != null,
        `${type} ${t.id} — ${under?.tagName}`,
      ).toBe(true);
    }
    await leave();
    // 칠이 없는 자리 (그림 영역 오른쪽 위 모서리 — 깔때기 마지막 열의 얇은 면 위 · 원 밖) 는 대상이 없다 — 열 ·
    //   원의 둘레 상자로 넓히지 않는다.
    await userEvent.hover(surface(), {
      position: { x: scene.plot.x + scene.plot.w - 3, y: scene.plot.y + 3 },
    });
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-chart-target]")).toBeNull(),
    );
    root?.unmount();
    host?.remove();
  }
});

it("선 없는 칠 (bubble 원 · funnel 조각) 의 glow · 빗금이 DOM 에도 걸린다 — Skia 는 칠에도 건다 (Codex 판독 2026-12-01)", async () => {
  const cases: [FamilyChartType, Partial<ChartProps>, "filter" | "mask"][] = [
    ["bubble", { glow: true }, "filter"],
    ["bubble", { fillPattern: "stripes" }, "mask"],
    ["funnel", { glow: true }, "filter"],
  ];
  for (const [type, patch, attr] of cases) {
    const scene = await mount(type, true, patch);
    const fills = scene.marks.filter(
      (m) => m.kind === "path" && m.fillSeries !== undefined,
    ).length;
    const drawn = [
      ...host!.querySelectorAll(`g[data-chart-family="${type}"] path`),
    ].filter((p) => /^url\(#.+\)$/.test(p.getAttribute(attr) ?? ""));
    expect(drawn.length, `${type} ${attr}`).toBe(fills);
    root?.unmount();
    host?.remove();
  }
});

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
  // 기본 gauge (Ring — 한 바퀴, 12 시에서 시작, 2026-12-01) 의 값 호 시작 바로 뒤.
  const start = inRing(10);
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
  for (const p of [inRing(-10), { x: cx, y: cy }]) {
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

/** 선 · 흐름 종류의 열 대상 — 그림 하나가 아니라 범주 열이라, Recharts 선 · 면처럼 점선 안내선을 긋는다. */
const GUIDED: readonly [FamilyChartType, Partial<ChartProps>][] = [
  ["sparkline", {}],
  ["sparkline", { shape: "line" } as Partial<ChartProps>],
  ["stream", {}],
  ["bump", {}],
];

it.each(GUIDED)(
  "%s %o — 열을 가리키면 그 자리에 점선 안내선 (Recharts 선 · 면의 cursor 와 같은 모양), 벗어나면 없다",
  async (type, patch) => {
    const scene = await mount(type, true, patch);
    const targets = scene.targets ?? [];
    const t = targets[Math.floor(targets.length / 2)];
    expect(t?.guide, "열 대상의 안내선").toBeTruthy();
    await userEvent.hover(surface(), { position: inside(scene, t) });
    await vi.waitFor(() => {
      const line = host!.querySelector<SVGLineElement>(
        "[data-chart-interaction] line[stroke-dasharray]",
      );
      expect(line).toBeTruthy();
      expect(line!.getAttribute("stroke-dasharray")).toBe("4 4");
      expect(line!.getAttribute("stroke-width")).toBe("1");
      expect(line!.getAttribute("stroke-linecap")).toBe("round");
      expect(line!.getAttribute("stroke")).toBe(
        "var(--chart-axis, currentColor)",
      );
      expect(Number(line!.getAttribute("x1"))).toBe(t.x);
      expect(Number(line!.getAttribute("x2"))).toBe(t.x);
    });
    await leave();
    await vi.waitFor(() =>
      expect(
        host!.querySelector("[data-chart-interaction] line[stroke-dasharray]"),
      ).toBeNull(),
    );
  },
);

/** 가리킨 자리에서 맞은 대상 id (없으면 ""). */
async function hitAt(p: { x: number; y: number }): Promise<string> {
  await userEvent.hover(surface(), { position: p });
  return vi
    .waitFor(() => {
      const v = host!
        .querySelector("[data-chart-target]")
        ?.getAttribute("data-chart-target");
      expect(v).toBeTruthy();
      return v!;
    })
    .catch(() => "");
}

// (dumbbell 의 연결선 · lollipop 의 막대선은 상자다 — ADR-352 참조 맞춤.)
it.each(["candlestick"] as const)(
  "%s — 밝아진 선 mark 도 그대로 그려진다 (선 위 점의 맨 위 요소가 강조된 선)",
  async (type) => {
    const scene = await mount(type);
    const line = scene.marks.find(
      (m) =>
        m.kind === "line" &&
        m.brighten !== undefined &&
        Math.hypot(m.x2 - m.x1, m.y2 - m.y1) > 16,
    );
    expect(line, "강조되는 선").toBeTruthy();
    if (line?.kind !== "line") return;
    // 선 가운데 — 끝의 점 · 몸통에서 먼 자리 (candlestick 은 심지 끝 2px 안).
    const p =
      type === "candlestick"
        ? { x: line.x1, y: Math.min(line.y1, line.y2) + 2 }
        : { x: (line.x1 + line.x2) / 2, y: (line.y1 + line.y2) / 2 };
    expect(await hitAt(p)).toBe(line.brighten![0]);
    const box = surface().getBoundingClientRect();
    const el = document.elementFromPoint(box.left + p.x, box.top + p.y);
    expect(el?.tagName).toBe("line");
    expect(el?.hasAttribute("data-chart-hot")).toBe(true);
    await leave();
  },
);

/** 점에서 선분까지 거리. */
function segDistance(
  p: { x: number; y: number },
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
    ),
  );
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** 선 대상 (`stroke`) 의 선분들. */
const segmentsOf = (d: string) => {
  const ps = pointsOf(d);
  return ps.slice(1).flatMap((p, i) => (p.cmd === "L" ? [[ps[i], p]] : []));
};

it.each(["slope", "parallel"] as const)(
  "%s — 선의 가운데 점에서 먼 자리 (선분 ¼) 를 가리켜도 그 선이 맞고 밝아진다 (히트 = 그린 선)",
  async (type) => {
    const scene = await mount(type);
    const targets = scene.targets ?? [];
    expect(targets.every((t) => t.path && t.stroke)).toBe(true);
    // 다른 선에서 6px 이상 떨어진 선분 ¼ 자리 — 겹친 곳은 위에 그린 선이 이긴다 (판정 밖).
    let tried = 0;
    for (const t of targets)
      for (const [a, b] of segmentsOf(t.path!)) {
        const p = { x: a.x + (b.x - a.x) * 0.25, y: a.y + (b.y - a.y) * 0.25 };
        const near = targets.some(
          (o) =>
            o !== t &&
            segmentsOf(o.path!).some(([c, d]) => segDistance(p, c, d) < 6),
        );
        if (near || Math.hypot(p.x - t.x, p.y - t.y) < 24) continue;
        expect(await hitAt(p)).toBe(t.id);
        expect(hotAt(p.x, p.y)).toBe(true);
        if (++tried >= 2) {
          await leave();
          return;
        }
      }
    throw new Error(`${type}: 다른 선과 떨어진 자리가 없다 (${tried})`);
  },
);

it("beeswarm — 점의 아래쪽을 가리켜도 그 점이 맞는다 (아래 이웃 점이 아니라)", async () => {
  const scene = await mount("beeswarm");
  const dots = scene.marks.flatMap((m) =>
    m.kind === "path" && m.brighten
      ? [
          {
            id: m.brighten[0],
            cx: m.bbox.x + m.bbox.w / 2,
            cy: m.bbox.y + m.bbox.h / 2,
            r: m.bbox.w / 2,
          },
        ]
      : [],
  );
  expect(dots.length).toBeGreaterThan(4);
  // 바로 아래에 이웃 점이 있는 점 — 기준점이 점 위끝이면 아래쪽 가리킴이 이웃에게 간다.
  const stacked = dots.filter((a) =>
    dots.some((b) => b !== a && Math.abs(b.cx - a.cx) < a.r && b.cy > a.cy),
  );
  expect(stacked.length, "위아래로 붙은 점 (표본)").toBeGreaterThan(0);
  for (const d of stacked.slice(0, 3)) {
    const p = { x: d.cx, y: d.cy + d.r * 0.6 };
    expect(await hitAt(p)).toBe(d.id);
  }
  await leave();
});

it("ridgeline — 위 줄 자리로 솟은 봉우리를 가리켜도 그 봉우리의 줄이 맞는다 (히트 = 그린 면 + 줄 띠)", async () => {
  const scene = await mount("ridgeline");
  const targets = scene.targets ?? [];
  // 줄마다 면 (채운 path) — 봉우리 꼭대기가 자기 줄 띠 위 (윗 줄 자리) 에 있는 줄.
  let checked = 0;
  for (const t of targets) {
    const area = scene.marks.find(
      (m) =>
        m.kind === "path" &&
        m.brighten?.includes(t.id) &&
        m.fillPaint !== undefined,
    );
    if (area?.kind !== "path") continue;
    const ps = pointsOf(area.d);
    const peak = ps.reduce((a, b) => (b.y < a.y ? b : a));
    const base = ps[0].y;
    const bandTop = t.rect ? t.rect.y : base - (base - peak.y) / 2;
    if (peak.y + 3 >= bandTop) continue;
    const p = { x: peak.x, y: peak.y + 3 };
    expect(await hitAt(p)).toBe(t.id);
    expect(hotAt(p.x, p.y)).toBe(true);
    if (++checked >= 2) break;
  }
  expect(checked, "윗 줄 자리로 솟은 봉우리 (표본)").toBeGreaterThan(0);
  await leave();
});

it("sparkline 막대 — 점이 많아 묶어 그려도 막대 가운데를 가리키면 그 막대가 밝아진다 (Codex 판독 2026-12-01)", async () => {
  const family = await loadChartFamily("category");
  const base = [...family.sample("sparkline")] as Record<string, unknown>[];
  const props = family.sampleProps("sparkline") as Partial<ChartProps>;
  const metric = props.metric as string;
  // 그림 폭 / 2 보다 많은 점 — 묶음마다 대표 막대 하나 (`per` > 1).
  const rows = Array.from({ length: 900 }, (_, i) => ({
    ...base[i % base.length],
    ...(props.dimension ? { [props.dimension as string]: `p${i}` } : {}),
    [metric]: 20 + Math.sin(i / 7) * 10 + (i % 5),
  }));
  const scene = await mount("sparkline", true, {
    shape: "bar",
    data: rows,
  } as Partial<ChartProps>);
  void scene;
  const full = computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...createChartInitialProps("sparkline"),
      ...props,
      shape: "bar",
      isAnimationActive: false,
      showTooltip: true,
    } as ChartProps,
    rows,
    (() => {
      const r = host!
        .querySelector<HTMLElement>(".react-aria-Chart")!
        .getBoundingClientRect();
      return { width: r.width, height: r.height };
    })(),
    resolveChartMetrics(resolveComponentRule("Chart")?.chart),
  );
  const bars = full.marks.filter((m) => m.kind === "path" && m.brighten);
  expect(bars.length).toBeGreaterThan(10);
  const misses: string[] = [];
  for (const m of bars.filter((_, i) => i % Math.ceil(bars.length / 8) === 1)) {
    if (m.kind !== "path") continue;
    const p = { x: m.bbox.x + m.bbox.w / 2, y: m.bbox.y + m.bbox.h / 2 };
    const id = await hitAt(p);
    if (id !== m.brighten![0] || !hotAt(p.x, p.y))
      misses.push(`${m.brighten![0]} → ${id}`);
  }
  expect(bars.length, "묶어 그린 막대").toBeLessThan(rows.length);
  expect(misses).toEqual([]);
  await leave();
}, 60000);

it.each(["slope", "parallel"] as const)(
  "%s — 붙은 두 선 중 한 선 위를 가리키면 그 선이 맞는다 (다른 선의 판정 굵기 안이어도 — Codex 판독 2026-12-01)",
  async (type) => {
    const scene = await mount(type);
    const targets = scene.targets ?? [];
    // 선 A 위의 점 중 다른 선 B 가 1.5 ~ 3.5px 떨어진 자리 (B 의 판정 굵기 4px 안).
    for (const a of targets)
      for (const [p0, p1] of segmentsOf(a.path!))
        for (let t = 0.05; t < 0.95; t += 0.01) {
          const p = {
            x: p0.x + (p1.x - p0.x) * t,
            y: p0.y + (p1.y - p0.y) * t,
          };
          const near = targets.filter(
            (o) =>
              o !== a &&
              segmentsOf(o.path!).some(([c, d]) => {
                const dist = segDistance(p, c, d);
                return dist > 1.5 && dist < 3.5;
              }),
          );
          const onOther = targets.some(
            (o) =>
              o !== a &&
              segmentsOf(o.path!).some(([c, d]) => segDistance(p, c, d) <= 1.5),
          );
          if (near.length === 0 || onOther) continue;
          expect(await hitAt(p), `${a.id} 위 (${p.x}, ${p.y})`).toBe(a.id);
          await leave();
          return;
        }
    throw new Error(`${type}: 붙은 선 자리 없음`);
  },
);

/** 포인터 자리를 그린 굵기 안에 덮는 선 중 가장 위에 그린 선 (`z`) — 화면에 보이는 선. */
function visibleLine(
  targets: readonly ChartTarget[],
  p: { x: number; y: number },
) {
  const covering = targets.filter((t) =>
    segmentsOf(t.path!).some(
      ([c, d]) => segDistance(p, c, d) <= t.strokeWidth! / 2,
    ),
  );
  return covering.sort((a, b) => a.z! - b.z!).at(-1);
}

it.each(["slope", "parallel"] as const)(
  "%s — 거의 포갠 두 선 (1.5px 안) · 교차점에서도 포인터 아래 보이는 선이 맞는다 (기록만 했던 LOW — 사용자 2026-12-01)",
  async (type) => {
    const scene = await mount(type);
    const targets = scene.targets ?? [];
    expect(
      targets.every((t) => t.strokeWidth !== undefined && t.z !== undefined),
      "선 대상의 그린 굵기 · 그린 순서",
    ).toBe(true);
    const cases: { p: { x: number; y: number }; why: string }[] = [];
    // 거의 포갠 자리 — 선 A 위, 다른 선이 0.2 ~ 1.5px.
    for (const a of targets) {
      if (cases.length >= 2) break;
      for (const [p0, p1] of segmentsOf(a.path!)) {
        for (let t = 0.05; t < 0.95 && cases.length < 2; t += 0.005) {
          const p = {
            x: p0.x + (p1.x - p0.x) * t,
            y: p0.y + (p1.y - p0.y) * t,
          };
          const close = targets.some(
            (o) =>
              o !== a &&
              segmentsOf(o.path!).some(([c, d]) => {
                const dist = segDistance(p, c, d);
                return dist > 0.2 && dist <= 1.5;
              }),
          );
          if (close) {
            cases.push({ p, why: `${a.id} 위 · 다른 선 1.5px 안` });
            t += 0.2;
          }
        }
      }
    }
    // 교차점 — 가장 위 선과 다른 선이 만나는 자리.
    const top = [...targets].sort((a, b) => a.z! - b.z!).at(-1)!;
    for (const [a, b] of segmentsOf(top.path!))
      for (const o of targets)
        for (const [c, d] of o === top ? [] : segmentsOf(o.path!)) {
          const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
          if (Math.abs(den) < 1e-9) continue;
          const s =
            ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den;
          const u =
            ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den;
          if (s > 0.1 && s < 0.9 && u > 0.1 && u < 0.9 && cases.length < 4)
            cases.push({
              p: { x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s },
              why: `${top.id} × ${o.id} 교차`,
            });
        }
    expect(cases.length, `${type} 검사 자리`).toBeGreaterThan(0);
    const wrong: string[] = [];
    for (const { p, why } of cases) {
      const want = visibleLine(targets, p)?.id ?? "";
      const got = await hitAt(p);
      if (got !== want) wrong.push(`${why}: ${got} (보이는 선 ${want})`);
    }
    expect(wrong).toEqual([]);
    await leave();
  },
);

it("beeswarm 촘촘한 묶음 — 겹친 점 안을 가리키면 위에 그린 점이 맞는다 (기록만 했던 LOW — 사용자 2026-12-01)", async () => {
  const family = await loadChartFamily("distribution");
  const sample = [...family.sample("beeswarm")] as Record<string, unknown>[];
  const props = family.sampleProps("beeswarm") as Partial<ChartProps>;
  const metric = props.metric as string;
  // 한 묶음에 600 점 — 퍼질 폭 상한에 걸려 점이 겹친다.
  const rows = Array.from({ length: 600 }, (_, i) => ({
    ...sample[0],
    [metric]: 50 + Math.sin(i) * 5,
  })) as ChartRow[];
  const scene = await mount("beeswarm", true, { data: rows });
  const dots = scene.marks.flatMap((m, z) =>
    m.kind === "path" && m.brighten
      ? [
          {
            id: m.brighten[0],
            z,
            x: m.bbox.x + m.bbox.w / 2,
            y: m.bbox.y + m.bbox.h / 2,
            r: m.bbox.w / 2,
          },
        ]
      : [],
  );
  // 겹친 쌍 (아래 a · 위 b) — b 안이면서 a 가운데에 더 가까운 자리.
  const picks: { p: { x: number; y: number }; want: string }[] = [];
  for (let i = 0; i < dots.length && picks.length < 3; i++)
    for (let j = i + 1; j < dots.length && picks.length < 3; j++) {
      const a = dots[i];
      const b = dots[j];
      const gap = Math.hypot(a.x - b.x, a.y - b.y);
      if (gap < 0.6 || gap >= a.r + b.r - 1) continue;
      // b 가운데에서 a 쪽으로 b 반지름의 0.85.
      const p = {
        x: b.x + ((a.x - b.x) / gap) * b.r * 0.85,
        y: b.y + ((a.y - b.y) / gap) * b.r * 0.85,
      };
      if (Math.hypot(p.x - a.x, p.y - a.y) >= Math.hypot(p.x - b.x, p.y - b.y))
        continue;
      // 이 자리를 덮는 점 중 가장 위 (나중에 그린) 점이 보인다.
      const top = dots
        .filter((d) => Math.hypot(p.x - d.x, p.y - d.y) <= d.r)
        .at(-1)!;
      picks.push({ p, want: top.id });
    }
  expect(picks.length, "겹친 점 쌍").toBeGreaterThan(0);
  const wrong: string[] = [];
  for (const { p, want } of picks) {
    const got = await hitAt(p);
    if (got !== want) wrong.push(`${got} (보이는 점 ${want})`);
  }
  expect(wrong).toEqual([]);
  await leave();
}, 30000);

it("slope — 두 항목의 끝점이 포개지면 위에 그린 점의 항목이 맞는다 (Codex 판독 2026-12-01 셋째)", async () => {
  // A · B 가 같은 값 (20) 에서 시작 — 시작 점 둘이 포개진다. A 가 가장 많이 올라 강조 (위에 그린다).
  const rows = [
    ["A", 20, 30],
    ["B", 20, 12],
    ["C", 25, 26],
  ].flatMap(([brand, a, b]) => [
    { period: "2025", brand, share: a },
    { period: "2026", brand, share: b },
  ]) as ChartRow[];
  const scene = await mount("slope", true, {
    data: rows,
    dimension: "period",
    color: "brand",
    metric: "share",
  } as Partial<ChartProps> & { data: ChartRow[] });
  const targets = scene.targets ?? [];
  const starts = targets.map((t) => ({
    t,
    p: pointsOf(t.path!)[0],
    q: pointsOf(t.path!)[1],
  }));
  const [low, high] = starts
    .filter((s) =>
      starts.some(
        (o) => o !== s && Math.hypot(o.p.x - s.p.x, o.p.y - s.p.y) < 0.5,
      ),
    )
    .sort((a, b) => a.t.z! - b.t.z!);
  expect(low && high, "포개진 시작 점 둘").toBeTruthy();
  // 위 점 (high, 반지름 ≥ 3) 안 · 위 항목의 선 굵기 밖 · 아래 항목 (low) 의 선이 더 가까운 자리.
  const dLow = (q: { x: number; y: number }) => segDistance(q, low.p, low.q);
  const dHigh = (q: { x: number; y: number }) => segDistance(q, high.p, high.q);
  let p: { x: number; y: number } | null = null;
  for (let a = 0; a < 360 && !p; a += 5)
    for (const r of [2.6, 2.2, 1.8]) {
      const q = {
        x: high.p.x + r * Math.cos((a * Math.PI) / 180),
        y: high.p.y + r * Math.sin((a * Math.PI) / 180),
      };
      if (
        dHigh(q) > high.t.strokeWidth! / 2 + 0.3 &&
        dLow(q) < dHigh(q) - 0.3
      ) {
        p = q;
        break;
      }
    }
  expect(p, "위 점 안 · 아래 선이 더 가까운 자리").toBeTruthy();
  expect(await hitAt(p!)).toBe(high.t.id);
  expect(hotAt(p!.x, p!.y)).toBe(true);
  await leave();
});

// 3단계 D3c (2026-12-01) — family 막대 종류의 배경 막대 (reaviz `GuideBar` — `guideBar`): 가리킨 막대에만, 그림 층
//   아래 (앞 형제), 격자 색 0.15 · scene 대상의 path 그대로.
it.each(["pareto", "waterfall", "histogram", "marimekko"] as const)(
  "%s — guideBar: 가리킨 막대 자리에만 그림 아래 배경 막대",
  async (type) => {
    const scene = await mount(type, true, { guideBar: true, barRadius: 4 });
    const targets = scene.targets ?? [];
    expect(targets.length).toBeGreaterThan(1);
    const guide = () =>
      host!.querySelector<SVGPathElement>("[data-chart-guide-bar] path");
    expect(guide()).toBeNull();
    const t = targets[1];
    const { x, y } = inside(scene, t);
    await userEvent.hover(surface(), { position: { x, y } });
    await vi.waitFor(() => expect(guide()).toBeTruthy());
    expect(guide()!.getAttribute("d")).toBe(t.guideBar!.d);
    expect(Number(guide()!.getAttribute("fill-opacity"))).toBeCloseTo(0.15, 3);
    // 그림 층 (`data-chart-family`) 보다 앞 — 막대를 덮지 않는다.
    const layer = host!.querySelector(`[data-chart-family="${type}"]`)!;
    expect(
      guide()!
        .closest("[data-chart-guide-bar]")!
        .compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // 끄면 없다.
    root?.unmount();
    host?.remove();
    const off = await mount(type, true, { barRadius: 4 });
    const t2 = (off.targets ?? [])[1];
    const p = inside(off, t2);
    await userEvent.hover(surface(), { position: p });
    await new Promise((r) => setTimeout(r, 200));
    expect(guide()).toBeNull();
  },
);

// 5단계 D6 — Radial Bar (reaviz `RadialBar` — `guide` 기본 켬 · `RadialGuideBar` 0.2, 가리키면 `brighten`): 칸 부채꼴
//   어디든 그 범주 — 값 끝까지의 안내 막대가 그림 아래에, 막대는 밝아진다. 끄면 안내 막대가 없다.
it("radialColumn — 가리킨 칸의 안내 막대 (0.2 · scene path) 와 막대 밝힘, guideBar 끄면 없음", async () => {
  const scene = await mount("radialColumn", true, { shape: "bar" });
  const t = (scene.targets ?? [])[0];
  expect(t?.guideBar).toBeTruthy();
  const guide = () =>
    host!.querySelector<SVGPathElement>("[data-chart-guide-bar] path");
  expect(guide()).toBeNull();
  const p = inside(scene, t);
  await userEvent.hover(surface(), { position: p });
  await vi.waitFor(() => expect(guide()).toBeTruthy());
  expect(guide()!.getAttribute("d")).toBe(t.guideBar!.d);
  expect(Number(guide()!.getAttribute("fill-opacity"))).toBeCloseTo(0.2, 3);
  expect(hotAt(p.x, p.y)).toBe(true);
  root?.unmount();
  host?.remove();
  const off = await mount("radialColumn", true, {
    shape: "bar",
    guideBar: false,
  });
  await userEvent.hover(surface(), { position: inside(off, off.targets![0]) });
  await new Promise((r) => setTimeout(r, 200));
  expect(guide()).toBeNull();
});

// 4단계 D4b — Venn hover 흐리기 (reaviz `VennSeries` — 가리킨 영역을 품은 영역만 남고 나머지는 흐린다).
for (const vennLayout of ["size", "fixed"] as const)
  it(`venn (${vennLayout}) — 집합을 가리키면 그 집합이 든 원 · 영역 글자만 남는다, 벗어나면 돌아온다`, async () => {
    const scene = await mount("venn", true, { vennLayout });
    // 「Chat」 만의 영역 글자 자리 (값 90) — 교집합 히트 밖.
    const chat = (scene.targets ?? []).find((t) => t.title === "Chat")!;
    const at = scene.marks.find(
      (m) => m.kind === "text" && m.role === "value" && m.text === "90",
    ) as { x: number; y: number };
    await userEvent.hover(surface(), { position: { x: at.x, y: at.y } });
    await expectChordFocus(scene, chat.id);
    await leave();
    await vi.waitFor(() =>
      expect(host!.querySelectorAll("[data-chart-dim]")).toHaveLength(0),
    );
  });

// 5단계 D5d — sunburst · bubble 의 모양 gradient (reaviz `SunburstArc` · `Bubble` `gradient`) 가 Publish 에서 scene 과 같은
//   두 점 · stop 으로 칠한다 (`AreaGradient` — `userSpaceOnUse`).
it("sunburst · bubble gradient — DOM linearGradient = scene fillGradient", async () => {
  for (const type of ["sunburst", "bubble"] as const) {
    const scene = await mount(type, false, { shapeGradient: true });
    const want = scene.marks
      .filter(
        (m): m is Extract<ChartScene["marks"][number], { kind: "path" }> =>
          m.kind === "path" && m.fillGradient !== undefined,
      )
      .map((m) => [
        m.fillGradient!.x1,
        m.fillGradient!.y1,
        m.fillGradient!.x2,
        m.fillGradient!.y2,
      ]);
    expect(want.length, type).toBeGreaterThan(2);
    const got = [
      ...host!.querySelectorAll<SVGPathElement>(
        `[data-chart-family="${type}"] path[fill^='url(']`,
      ),
    ].map((p) => {
      const id = /url\(#([^)]+)\)/.exec(p.getAttribute("fill")!)![1];
      const g = host!.querySelector(`linearGradient[id="${id}"]`)!;
      return ["x1", "y1", "x2", "y2"].map((a) => Number(g.getAttribute(a)));
    });
    expect(got, type).toEqual(want);
    root!.unmount();
    host!.remove();
  }
});
