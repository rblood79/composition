/** ADR-352 Phase 5 (G5) — 드릴다운이 보는 가지 · 가지 범례 · 도구 줄의 장면. */
import { beforeAll, describe, expect, it } from "vitest";
import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  chartCrumbBox,
  chartRangeToolBoxes,
  computeChartScene,
  loadChartFamily,
  withChartPropMetrics,
  withRangeControlMarks,
  type ChartProps,
  type ChartRow,
} from "../index";
import {
  drillTree,
  buildTree,
  treePathKey,
} from "../families/network/hierarchy";

const size = { width: 480, height: 360 };
// 같은 이름 (`Cache`) 의 다른 부모, 부모에서 끝난 행 (Web / "") 을 섞는다.
const rows: ChartRow[] = [
  { team: "Platform", service: "Compute", unit: "VMs", cost: 40 },
  { team: "Platform", service: "Compute", unit: "K8s", cost: 60 },
  { team: "Platform", service: "Cache", unit: "Redis", cost: 20 },
  { team: "Web", service: "Cache", unit: "CDN", cost: 30 },
  { team: "Web", service: "Edge", unit: "Fn", cost: 10 },
  { team: "Web", service: "", unit: "", cost: 5 },
];
const base = (
  chartType: "treemap" | "sunburst",
  more: Partial<ChartProps> = {},
): ChartProps => ({
  ...CHART_DEFAULT_PROPS,
  chartType,
  pathFields: ["team", "service", "unit"],
  metric: "cost",
  showTooltip: true,
  ...more,
});
const sceneOf = (props: ChartProps) =>
  computeChartScene(props, rows, size, CHART_DEFAULT_METRICS);
const keys = (props: ChartProps) =>
  (sceneOf(props).targets ?? []).map((t) => t.selectKey ?? null);
const view = (path: string[], press = true) => ({
  drillDown: true,
  selectionMode: "single" as const,
  drill: { path, press },
});

beforeAll(() => loadChartFamily("network"));

describe.each(["treemap", "sunburst"] as const)("드릴다운 · %s", (type) => {
  it("켜지 않으면 장면이 그대로다 — 들어간 자리 · 단계를 읽지 않는다", () => {
    expect(
      sceneOf(
        base(type, {
          drillDepth: 1,
          drill: { path: ["Platform"], press: false },
        }),
      ),
    ).toEqual(sceneOf(base(type)));
  });

  it("들어간 가지만 그리고, 이름은 전체 경로 · 비율은 그 가지 안에서 · 행은 원래 번호다", () => {
    const targets = sceneOf(base(type, view(["Platform"]))).targets!;
    const redis = targets.find((t) => t.title === "Platform › Cache › Redis")!;
    expect(redis.rows).toEqual([2]);
    expect(redis.entries.map((e) => e.text)).toEqual(["20", "16.7%"]);
    expect(targets.some((t) => t.title.startsWith("Web"))).toBe(false);
  });

  it("같은 이름의 다른 부모로 가지 않는다", () => {
    const titles = sceneOf(base(type, view(["Web", "Cache"])))
      .targets!.filter((t) => t.id !== "up")
      .map((t) => t.title);
    expect(titles).toEqual(["Web › Cache › CDN"]);
  });

  it("단계를 줄이면 잘린 가지가 합과 그 아래 모든 행을 가진 표식 하나가 된다", () => {
    const scene = sceneOf(base(type, { ...view([]), drillDepth: 1 }));
    const platform = scene.targets!.find((t) => t.title === "Platform")!;
    expect([...platform.rows].sort()).toEqual([0, 1, 2]);
    expect(platform.entries[0]!.text).toBe("120");
    expect(platform.selectKey).toBe('["Platform"]');
  });

  it("가지의 색은 어디서 보든 같다", () => {
    const fill = (props: ChartProps) =>
      new Set(
        sceneOf(props).marks.flatMap((m) =>
          m.kind === "rect"
            ? [m.seriesIndex]
            : m.kind === "path"
              ? [m.fillSeries]
              : [],
        ),
      );
    expect([...fill(base(type, view(["Web"])))]).toEqual([1]);
  });

  it("작성자가 선택을 켰으면 (누르기가 드릴이 아니다) key 는 지금처럼 모든 표식의 전체 경로다", () => {
    const own = keys(base(type, view(["Platform"], false)));
    expect(own).toContain('["Platform","Compute","VMs"]');
    expect(own).not.toContain(null);
  });

  it("사라진 길은 남은 데까지만 간다", () => {
    expect(sceneOf(base(type, view(["Platform", "Gone", "X"])))).toEqual(
      sceneOf(base(type, view(["Platform"]))),
    );
  });

  it("가지 범례 — 항목은 하위 가지, 값과 비율, 들어갈 수 있으면 그 key", () => {
    const { legend } = sceneOf(base(type, { ...view([]), branchLegend: true }));
    expect(legend!.items.map((i) => [i.label, i.value?.text, i.id])).toEqual([
      ["Platform", "120 · 72.7%", '["Platform"]'],
      ["Web", "45 · 27.3%", '["Web"]'],
    ]);
    const inner = sceneOf(
      base(type, { ...view(["Platform", "Compute"]), branchLegend: true }),
    ).legend!;
    expect(inner.items.every((i) => i.id === undefined)).toBe(true);
    // (모두 같은 색이라도 항목마다 이어진다.)
    expect(inner.items.map((i) => i.focusKey)).toEqual([0, 1]);
  });
});

it("treemap — 머리글과 잎을 누르면 그 묶음으로, 가지는 자기로 들어간다", () => {
  const scene = sceneOf(base("treemap", { ...view([]), drillDepth: 2 }));
  const of = (title: string) =>
    scene.targets!.filter((t) => t.title === title).map((t) => t.selectKey);
  expect(of("Platform")).toEqual(['["Platform"]']);
  expect(of("Platform › Compute")).toEqual(['["Platform","Compute"]']);
  // (「Web」 에서 끝난 행의 잎 — 들어갈 것이 없어 묶음으로.)
  expect(of("Web › Web")).toEqual(['["Web"]']);
});

it("sunburst — 잎은 누를 것이 없고, 들어가면 가운데가 한 단계 위로 간다", () => {
  const at = (path: string[]) => sceneOf(base("sunburst", view(path))).targets!;
  expect(at([]).find((t) => t.id === "up")).toBeUndefined();
  const up = at(["Platform", "Compute"]).find((t) => t.id === "up")!;
  expect([up.selectKey, up.title]).toEqual(['["Platform"]', "‹ Platform"]);
  expect(
    at(["Platform", "Compute"]).find((t) => t.title.endsWith("VMs"))!.selectKey,
  ).toBeUndefined();
  expect(at(["Platform"]).find((t) => t.id === "up")!.selectKey).toBe("[]");
  // (누르기가 드릴이 아닌 차트의 가운데는 이름뿐이다.)
  const middle = (press: boolean) =>
    sceneOf(base("sunburst", view(["Platform"], press))).marks.flatMap((m) =>
      m.kind === "text" && m.text.includes("Platform") ? [m.text] : [],
    );
  expect([middle(true), middle(false)]).toEqual([["‹ Platform"], ["Platform"]]);
});

it("사본은 전체 트리를 바꾸지 않고 key 가 같다", () => {
  const { root } = buildTree(
    rows.map((r) => [r.team, r.service, r.unit].map(String)),
    rows.map((r) => Number(r.cost)),
  );
  const before = root.children.map((c) => [c.depth, c.children.length]);
  const own = drillTree(root, ["Web"], 1);
  expect(own.children.map(treePathKey)).toEqual(
    root.children[1]!.children.map(treePathKey),
  );
  expect(root.children.map((c) => [c.depth, c.children.length])).toEqual(
    before,
  );
});

describe("도구 줄", () => {
  const boxes = (
    more: Partial<ChartProps>,
    type: ChartProps["chartType"] = "line",
  ) => {
    const props = { ...CHART_DEFAULT_PROPS, chartType: type, ...more };
    return {
      props,
      metrics: withChartPropMetrics(CHART_DEFAULT_METRICS, props),
    };
  };
  const tools = (more: Partial<ChartProps>, type?: ChartProps["chartType"]) => {
    const { props, metrics } = boxes(more, type);
    return chartRangeToolBoxes(props, size, metrics).map((b) => b.tool);
  };
  it("표 · 내려받기는 모든 종류, 드릴다운은 계층만", () => {
    expect(tools({ tableView: true, exportAs: "both" })).toEqual([
      "table",
      "svg",
      "png",
    ]);
    expect(tools({ tableView: true, exportAs: "png" }, "gauge")).toEqual([
      "table",
      "png",
    ]);
    expect(tools({ exportAs: "none" })).toEqual([]);
    const line = boxes({ drillDown: true });
    expect(chartCrumbBox(line.props, size, line.metrics)).toBeNull();
    expect(line.metrics).toBe(CHART_DEFAULT_METRICS);
  });
  it("경로 표시줄은 버튼 앞에서 끝난다", () => {
    const { props, metrics } = boxes(
      { drillDown: true, tableView: true },
      "treemap",
    );
    const box = chartCrumbBox(props, size, metrics)!;
    const [first] = chartRangeToolBoxes(props, size, metrics);
    expect(box.x + box.w).toBeLessThan(first!.x);
    const still = withRangeControlMarks(
      sceneOf({
        ...base("treemap"),
        ...props,
        pathFields: ["team"],
        metric: "cost",
      }),
      props,
      metrics,
    );
    expect(
      still.marks.flatMap((m) => (m.kind === "text" ? [m.text] : [])),
    ).toEqual(expect.arrayContaining(["All", "Table"]));
  });
});
