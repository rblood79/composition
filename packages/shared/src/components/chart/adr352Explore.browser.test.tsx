/**
 * ADR-352 G5 — 드릴다운 · 표 · 내려받기. 실제 브라우저의 Preview DOM 과, 내려받은 파일을 따로 읽은 결과를 본다.
 */
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import { setAssetUrlResolver } from "../../utils/assetRef";
import {
  CHART_DEFAULT_PROPS,
  completeChartCreationProps,
  createChartInitialProps,
  type ChartRow,
} from "@composition/rendering";

let root: Root | undefined;
let host: HTMLDivElement | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = host = undefined;
  setAssetUrlResolver(null);
  vi.restoreAllMocks();
});

const TREE: ChartRow[] = [
  { team: "Platform", service: "Compute", unit: "VMs", cost: 40 },
  { team: "Platform", service: "Compute", unit: "K8s", cost: 60 },
  { team: "Platform", service: "Cache", unit: "Redis", cost: 20 },
  { team: "Web", service: "Cache", unit: "CDN", cost: 30 },
  { team: "Web", service: "Edge", unit: "Fn", cost: 10 },
];
const TREE_PROPS = {
  chartType: "treemap",
  pathFields: ["team", "service", "unit"],
  metric: "cost",
  drillDown: true,
  showValueLabels: true,
  labelKey: "category",
  data: TREE,
};
const SERIES: ChartRow[] = ["Mon", "Tue", "Wed"].flatMap((day, i) => [
  { day, s: "Open", v: 10 + i },
  { day, s: "SECRET-SERIES", v: 777_000 + i },
]);
const BAR = {
  chartType: "bar",
  dimension: "day",
  metric: "v",
  color: "s",
  showLegend: true,
  data: SERIES,
};

function draw(own: Record<string, unknown>) {
  if (!host) {
    host = document.body.appendChild(document.createElement("div"));
    host.style.setProperty("--chart-series-1", "rgb(10, 120, 200)");
    host.style.setProperty("--chart-series-2", "rgb(200, 60, 20)");
    root = createRoot(host);
  }
  root!.render(
    <Chart
      {...(CHART_DEFAULT_PROPS as object)}
      isAnimationActive={false}
      showTooltip
      aria-label="Spend"
      style={{ width: 480, height: 320, boxSizing: "border-box" } as object}
      {...own}
    />,
  );
}
const $ = <T extends Element = HTMLElement>(css: string) =>
  host!.querySelector<T>(css);
const seen = (check: () => void) => vi.waitFor(check, { timeout: 8000 });
const crumbs = () =>
  [...host!.querySelectorAll(".chart-crumb-link")].map((el) => el.textContent);
const names = () =>
  [...host!.querySelectorAll("[data-chart-family] text")].map(
    (el) => el.textContent,
  );
const plot = () => $("[data-chart-targets]")!;
/** 그림 글자의 가운데를 누른다. */
async function pressText(text: string) {
  const el = [...host!.querySelectorAll("[data-chart-family] text")].find(
    (own) => own.textContent!.startsWith(text),
  )!;
  const at = el.getBoundingClientRect();
  const box = plot().getBoundingClientRect();
  await userEvent.click(plot(), {
    position: {
      x: at.left - box.left + at.width / 2,
      y: at.top - box.top + at.height / 2,
    },
  });
}
const button = (name: string) =>
  $<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
/** 도구가 켜졌다 — 실시간 · 드릴다운 묶음이 도착하기 전의 그림에서는 꺼져 있다. */
const usable = (name: string) =>
  seen(() => expect(button(name)?.disabled).toBe(false));

describe("드릴다운", () => {
  it("칸을 누르면 그 가지로, 경로 표시줄로 돌아온다", async () => {
    draw({ ...TREE_PROPS, drillDepth: 2 });
    await seen(() => expect(crumbs()).toEqual(["All"]));
    await seen(() => expect(names().join()).toContain("Compute"));
    await pressText("Compute");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform", "Compute"]));
    expect(names().join()).toContain("VMs");
    expect(names().join()).not.toContain("Web");
    await userEvent.click($(".chart-crumb-link")!);
    await seen(() => expect(crumbs()).toEqual(["All"]));
  });

  it("키보드 — Enter 로 들어가면 첫 표식, 올라오면 나온 가지에 선다", async () => {
    draw({ ...TREE_PROPS, chartType: "sunburst" });
    await seen(() => expect(crumbs()).toEqual(["All"]));
    const now = () =>
      document.getElementById(
        plot().getAttribute("aria-activedescendant") ?? "",
      )?.textContent ?? "";
    await userEvent.tab();
    while (document.activeElement !== plot()) await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    await seen(() => expect(now()).toMatch(/^Platform,/));
    await userEvent.keyboard("{Enter}");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    expect(document.activeElement).toBe(plot());
    await seen(() => expect(now()).toMatch(/^Platform › Compute,/));
    // 가운데 (한 단계 위) 가 마지막 표식이다.
    await userEvent.keyboard("{End}{Enter}");
    await seen(() => expect(crumbs()).toEqual(["All"]));
    await seen(() => expect(now()).toMatch(/^Platform,/));
    // 경로 표시줄에서 올라와도 같다 — 누른 링크는 꺼지므로 초점이 그림으로 온다.
    await userEvent.keyboard("{Enter}");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    // (Space 도 들어간다.)
    await userEvent.keyboard("{Home}[Space]");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform", "Compute"]));
    await userEvent.keyboard("{End}[Space]");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    $(".chart-crumb-link")!.focus();
    await userEvent.keyboard("{Enter}");
    await seen(() => expect(document.activeElement).toBe(plot()));
    await seen(() => expect(now()).toMatch(/^Platform,/));
  });

  it("하위 가지 메뉴 · 가지 범례로도 들어간다", async () => {
    draw({ ...TREE_PROPS, branchLegend: true });
    await seen(() => expect(button("Open Web")).not.toBeNull());
    await userEvent.click(button("Open Web"));
    await seen(() => expect(crumbs()).toEqual(["All", "Web"]));
    await userEvent.click(button("Open a branch"));
    await seen(() =>
      expect(document.querySelectorAll('[role="menuitem"]').length).toBe(2),
    );
    await userEvent.click(document.querySelector('[role="menuitem"]')!);
    await seen(() => expect(crumbs()).toEqual(["All", "Web", "Cache"]));
    // 더 들어갈 가지가 없다.
    expect(button("Open a branch").disabled).toBe(true);
    await seen(() => expect(document.activeElement).toBe(plot()));
  });

  it("키보드로 메뉴에서 마지막 가지를 골라도 초점이 그림에 선다 — 닫힘 전환이 길어도", async () => {
    const slow = document.head.appendChild(document.createElement("style"));
    slow.textContent = `.react-aria-Popover{transition:opacity 400ms}.react-aria-Popover[data-exiting]{opacity:0}`;
    try {
      draw(TREE_PROPS);
      await usable("Open a branch");
      button("Open a branch").focus();
      await userEvent.keyboard("{Enter}");
      await seen(() =>
        expect(document.activeElement?.getAttribute("role")).toBe("menuitem"),
      );
      await userEvent.keyboard("{Enter}");
      await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
      // (들어갈 가지가 남았으면 버튼에 남는다.)
      await seen(() =>
        expect(document.activeElement).toBe(button("Open a branch")),
      );
      await userEvent.keyboard("{Enter}");
      await seen(() =>
        expect(document.activeElement?.getAttribute("role")).toBe("menuitem"),
      );
      await userEvent.keyboard("{Enter}");
      await seen(() =>
        expect(crumbs()).toEqual(["All", "Platform", "Compute"]),
      );
      await seen(() =>
        expect(document.querySelector('[role="menu"]')).toBeNull(),
      );
      await new Promise((r) => setTimeout(r, 300));
      expect(document.activeElement).toBe(plot());
    } finally {
      slow.remove();
    }
  });

  it.each([
    ["선택", { selectionMode: "single" }],
    ["실행", { onAction: () => {} }],
    ["고정", { tooltipPin: true }],
  ])(
    "%s 을 켠 차트는 표식을 눌러도 들어가지 않는다 — 버튼으로만",
    async (_, own) => {
      draw({ ...TREE_PROPS, ...own });
      await seen(() => expect(names().join()).toContain("VMs"));
      await seen(() => expect(crumbs()).toEqual(["All"]));
      await pressText("VMs");
      await new Promise((r) => setTimeout(r, 200));
      expect(crumbs()).toEqual(["All"]);
      await userEvent.keyboard("{Escape}");
      await userEvent.click(button("Open a branch"));
      await seen(() =>
        expect(document.querySelector('[role="menuitem"]')).not.toBeNull(),
      );
      await userEvent.click(document.querySelector('[role="menuitem"]')!);
      await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    },
  );

  it("보던 가지가 사라지면 남은 조상으로 가고 까닭을 적는다, 읽는 열이 바뀌면 처음으로", async () => {
    draw(TREE_PROPS);
    await seen(() => expect(names().join()).toContain("VMs"));
    await seen(() => expect(crumbs()).toEqual(["All"]));
    await pressText("VMs");
    await seen(() => expect(crumbs()).toEqual(["All", "Platform", "Compute"]));
    draw({ ...TREE_PROPS, data: TREE.slice(2) });
    await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    expect($("[data-chart-drill-lost]")!.textContent).toContain("Compute");
    // (읽는 중의 빈 행은 사라진 것이 아니다.)
    draw({ ...TREE_PROPS, data: [] });
    draw({ ...TREE_PROPS, data: TREE.slice(2) });
    await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
    draw({ ...TREE_PROPS, pathFields: ["service", "unit"] });
    await seen(() => expect(crumbs()).toEqual(["All"]));
  });
});

// (새 차트는 경로 · 값 열을 적지 않는다 — 기본 열 이름으로 읽는다.)
it.each(["treemap", "sunburst"] as const)(
  "새로 넣은 %s 도 들어간다",
  async (type) => {
    draw({
      ...(await completeChartCreationProps(createChartInitialProps(type))),
      isAnimationActive: false,
      drillDown: true,
      branchLegend: true,
    });
    await usable("Open a branch");
    const branch = $("button[data-chart-legend-key]")!;
    const name = branch.getAttribute("aria-label")!.replace("Open ", "");
    await userEvent.click(branch);
    await seen(() => expect(crumbs()).toEqual(["All", name]));
    expect($("[data-chart-drill-lost]")!.textContent).toBe("");
  },
);

const table = () => $('[role="grid"].chart-table');
const cells = () =>
  [...host!.querySelectorAll(".chart-table-body [role=row]")].map((row) =>
    [...row.children].map((el) => el.textContent),
  );

describe("표", () => {
  it("같은 값의 표로 바뀌고, 그림은 가려져 초점 · 낭독에서 빠졌다가 그대로 돌아온다", async () => {
    draw({ ...BAR, tableView: true, defaultHiddenSeries: undefined });
    await usable("Show as table");
    await userEvent.click(button("Show as table"));
    await seen(() => expect(table()).not.toBeNull());
    expect(
      [...host!.querySelectorAll(".chart-table-column")].map(
        (el) => el.textContent,
      ),
    ).toEqual(["day", "Open", "SECRET-SERIES"]);
    expect(cells()[0]).toEqual(["Mon", "10", "777,000"]);
    expect(getComputedStyle(plot()).visibility).toBe("hidden");
    expect(document.activeElement).toBe(button("Show as table"));
    await userEvent.tab();
    expect(table()!.contains(document.activeElement)).toBe(true);
    await userEvent.click(button("Show as table"));
    await seen(() => expect(table()).toBeNull());
    expect(getComputedStyle(plot()).visibility).toBe("visible");
  });

  it("그려진 차트에서 켜도 도구 줄의 자리를 비운다", async () => {
    draw(BAR);
    const top = () =>
      Math.min(
        ...[...host!.querySelectorAll(".recharts-bar-rectangle")].map(
          (el) => el.getBoundingClientRect().top,
        ),
      );
    await seen(() => expect(top()).toBeLessThan(1000));
    const before = top();
    draw({ ...BAR, tableView: true });
    await seen(() => expect(button("Show as table")).not.toBeNull());
    await seen(() => expect(top()).toBeGreaterThan(before + 25));
  });

  it("많은 행은 쪽으로 나누고 전체 수를 적는다", async () => {
    draw({
      ...BAR,
      color: "",
      tableView: true,
      data: Array.from({ length: 250 }, (_, i) => ({ day: `d${i}`, v: i })),
    });
    await usable("Show as table");
    await userEvent.click(button("Show as table"));
    await seen(() => expect(cells()).toHaveLength(100));
    const count = () => $("[data-chart-table-count]")!.textContent;
    expect(count()).toBe("1–100 of 250");
    await userEvent.click(button("Next rows"));
    await userEvent.click(button("Next rows"));
    await seen(() => expect(count()).toBe("201–250 of 250"));
    expect(cells().at(-1)).toEqual(["d249", "249"]);
    expect(button("Next rows").disabled).toBe(true);
  });
});

it("표를 연 동안 가지 범례는 눌리지 않고, 경로로 올라가면 초점이 표 버튼에 남는다", async () => {
  draw({ ...TREE_PROPS, tableView: true, branchLegend: true });
  await usable("Show as table");
  await seen(() => expect(button("Open Platform")).not.toBeNull());
  await userEvent.click(button("Open Platform"));
  await seen(() => expect(crumbs()).toEqual(["All", "Platform"]));
  await userEvent.click(button("Show as table"));
  await seen(() => expect(table()).not.toBeNull());
  const branches = [
    ...host!.querySelectorAll<HTMLElement>("button[data-chart-legend-key]"),
  ];
  expect(branches.length).toBeGreaterThan(0);
  for (const own of branches)
    expect(getComputedStyle(own).visibility).toBe("hidden");
  $(".chart-crumb-link")!.focus();
  await userEvent.keyboard("{Enter}");
  await seen(() => expect(crumbs()).toEqual(["All"]));
  await seen(() =>
    expect(document.activeElement).toBe(button("Show as table")),
  );
});

/** 내려받기를 가로챈다 — 파일의 바이트와 이름. */
function catchFiles() {
  const blobs = new Map<string, Blob>();
  const files: { name: string; blob: Blob }[] = [];
  const make = URL.createObjectURL.bind(URL);
  vi.spyOn(URL, "createObjectURL").mockImplementation((own) => {
    const url = make(own as Blob);
    blobs.set(url, own as Blob);
    return url;
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    files.push({ name: this.download, blob: blobs.get(this.href)! });
  });
  return files;
}
const svgOf = async (blob: Blob) => {
  const text = await blob.text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  return { text, doc, root: doc.documentElement };
};

it("다른 차트를 겹친 막대도 화면에서 빗금 · 번짐을 그린다", async () => {
  draw({
    ...BAR,
    color: "",
    data: SERIES.filter((row) => row.s === "Open"),
    layers: [{ type: "line", value: "v" }],
    fillPattern: "stripes",
    glow: true,
  });
  await seen(() =>
    expect(
      host!.querySelectorAll("[data-chart-family] path[mask][filter]"),
    ).toHaveLength(3),
  );
});

describe("내려받기", () => {
  it("SVG — 보이는 그림만, 색 · 크기가 풀린 채, 밖을 가리키는 것 없이", async () => {
    const files = catchFiles();
    host = undefined;
    draw({
      ...BAR,
      exportAs: "both",
      tableView: true,
      defaultHiddenSeries: undefined,
      legendToggle: true,
      gridFade: true,
      fillPattern: "stripes",
      glow: true,
    });
    await usable("Download SVG");
    // 범례로 계열을 숨긴다 — 그 이름 · 값은 파일에 없어야 한다.
    await userEvent.click(button("SECRET-SERIES"));
    await seen(() =>
      expect(button("SECRET-SERIES").getAttribute("aria-pressed")).toBe(
        "false",
      ),
    );
    // (키보드로 — 저장하는 동안에도 초점이 버튼에 남는다.)
    button("Download SVG").focus();
    await userEvent.keyboard("{Enter}");
    await seen(() => expect(files).toHaveLength(1));
    expect(document.activeElement).toBe(button("Download SVG"));
    expect(files[0]!.name).toBe("Spend.svg");
    const { text, doc, root: svg } = await svgOf(files[0]!.blob);
    // 막대의 빗금 · 번짐.
    expect(
      [...doc.querySelectorAll("path[mask][filter]")].filter(
        (el) => el.getAttribute("fill") !== "none",
      ),
    ).toHaveLength(3);
    expect(text).not.toMatch(/SECRET|777/);
    expect(text).toContain("Open");
    expect(text).toContain("Mon");
    // 도구 줄의 자리 (32px) 는 잘라 냈다.
    expect(svg.getAttribute("viewBox")).toBe("0 32 480 288");
    expect(text).toContain("#0a78c8");
    expect(text).not.toMatch(
      /var\(|currentColor|oklch|<script|<style|foreignObject|\son\w+=|href|class=|data-/,
    );
    // 바깥 주소가 없고, 가리키는 정의는 모두 안에 있다.
    for (const [, id] of text.matchAll(/url\(#?([^)]*)\)/g))
      expect(doc.getElementById(id!)).not.toBeNull();
    expect(text.replace(/xmlns="[^"]+"/g, "")).not.toMatch(/https?:/);
  });

  it("PNG — 배율만큼 크고, 막대의 색과 글자가 실제로 있다", async () => {
    const files = catchFiles();
    draw({
      ...BAR,
      color: "",
      data: [{ day: "Mon", v: 5 }],
      exportAs: "png",
      exportScale: 3,
    });
    await usable("Download PNG");
    await userEvent.click(button("Download PNG"));
    await seen(() => expect(files).toHaveLength(1));
    const image = await createImageBitmap(files[0]!.blob);
    expect([image.width, image.height]).toEqual([1440, 864]);
    const canvas = new OffscreenCanvas(image.width, image.height);
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const { data } = ctx.getImageData(0, 0, image.width, image.height);
    let bar = 0;
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) {
      const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
      if (b - r > 100) bar++;
      if (r + g + b < 200) dark++;
    }
    expect(bar).toBeGreaterThan(50_000);
    expect(dark).toBeGreaterThan(50);
    // 바탕은 비치지 않는다.
    expect(data[3]).toBe(255);
  });

  it("악의적인 이름도 글자일 뿐이다", async () => {
    const files = catchFiles();
    const bad = `</text><script>alert(1)</script><image href="http://x"/>\u0001&`;
    draw({
      ...BAR,
      color: "",
      data: [{ day: bad, v: 5 }],
      exportAs: "svg",
      "aria-label": `../a/b:"c"`,
    });
    await usable("Download SVG");
    await userEvent.click(button("Download SVG"));
    await seen(() => expect(files).toHaveLength(1));
    const { doc } = await svgOf(files[0]!.blob);
    expect(doc.querySelector("script, image")).toBeNull();
    expect(files[0]!.name).toBe(".. a b c .svg".replace(" .svg", ".svg"));
  });

  it("들어간 가지 · 경로 · 일부 결과 표시가 파일에 남는다", async () => {
    const files = catchFiles();
    draw({ ...TREE_PROPS, exportAs: "svg", dataNotice: "incomplete" });
    await seen(() => expect(names().join()).toContain("VMs"));
    await usable("Download SVG");
    await seen(() => expect(crumbs()).toEqual(["All"]));
    await pressText("VMs");
    await seen(() => expect(crumbs()).toHaveLength(3));
    await userEvent.click(button("Download SVG"));
    await seen(() => expect(files).toHaveLength(1));
    const { text, root: svg } = await svgOf(files[0]!.blob);
    expect(text).toContain("All › Platform › Compute");
    expect(text).toContain("May show part of the data");
    expect(text).toContain("K8s");
    expect(text).not.toMatch(/Redis|CDN/);
    expect(svg.getAttribute("viewBox")).toBe("0 0 480 320");
  });

  it("그릴 것이 없거나 너무 크면 파일 대신 까닭을 적는다", async () => {
    const files = catchFiles();
    // (ADR-352 Phase 7 — 연결 전의 빈 차트는 자리 모양이라 도구가 없다. 연결된 빈 결과만 도구를 갖는다.)
    draw({ ...BAR, data: [], exportAs: "png" });
    await seen(() =>
      expect($('[data-chart-skeleton="placeholder"]')).not.toBeNull(),
    );
    expect(button("Download PNG")).toBeFalsy();
    draw({ ...BAR, data: [], dataKeys: [], exportAs: "png" });
    await usable("Download PNG");
    await userEvent.click(button("Download PNG"));
    await seen(() =>
      expect($("[data-chart-export-failed]")?.textContent).toBe(
        "Nothing to save",
      ),
    );
    draw({
      ...BAR,
      exportAs: "png",
      exportScale: 4,
      style: { width: 2400, height: 1200 },
    });
    await seen(() => expect($("[data-chart-targets]")).not.toBeNull());
    await userEvent.click(button("Download PNG"));
    await seen(() =>
      expect(
        $("[data-chart-export-failed]")?.getAttribute(
          "data-chart-export-failed",
        ),
      ).toBe("size"),
    );
    expect(files).toEqual([]);
  });
});

describe("판본 · 대량 파일", () => {
  const T = Date.UTC(2026, 0, 1);
  const at = (i: number) => new Date(T + i * 60_000).toISOString();

  it("멈춘 실시간 차트의 표 · 파일은 멈춘 판본이다", async () => {
    const files = catchFiles();
    const live = (value: number, n: number) => {
      const rows = Array.from({ length: n }, (_, i) => ({
        id: `s${i}`,
        t: at(i),
        v: value + i,
      }));
      draw({
        chartType: "line",
        dimension: "t",
        dimensionScale: "time",
        metric: "v",
        color: "",
        liveMode: "history",
        livePause: true,
        tableView: true,
        exportAs: "svg",
        currentValue: true,
        data: rows,
        dataKeys: rows.map((r) => r.id),
        dataSource: "\nGET /t",
        recordId: "live",
      });
    };
    live(100, 3);
    await usable("Show as table");
    await userEvent.click(button("Show as table"));
    await seen(() =>
      expect(cells().map((r) => r[1])).toEqual(["100", "101", "102"]),
    );
    await userEvent.click(button("Pause updates"));
    live(900, 5);
    await seen(() =>
      expect($(".react-aria-ChartNotice")?.textContent).toMatch(
        /Paused.*1 update/,
      ),
    );
    await seen(() =>
      expect(cells().map((r) => r[1])).toEqual(["100", "101", "102"]),
    );
    await userEvent.click(button("Download SVG"));
    await seen(() => expect(files).toHaveLength(1));
    const { text } = await svgOf(files[0]!.blob);
    expect(text).toContain(">102<");
    expect(text).toContain("Paused");
    expect(text).not.toMatch(/>9\d\d</);
    // 따라가면 표도 최신이다.
    await userEvent.click(button("Follow updates"));
    await seen(() => expect(cells().at(-1)![1]).toBe("904"));
  });

  it("데이터 파일의 표는 줄이지 않은 원행이고 전체 수를 적는다", async () => {
    const files = catchFiles();
    const ref = `asset:sha256-${"b".repeat(64)}`;
    const rows = Array.from({ length: 60_000 }, (_, i) => ({
      t: at(i),
      egt: i === 59_999 ? 4321 : 600 + (i % 50),
      n1: 90 + (i % 5),
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(rows)]));
    setAssetUrlResolver({
      resolveSync: () => url,
      ensure: async () => {},
      subscribe: () => () => {},
    } as never);
    draw({
      chartType: "line",
      dimension: "t",
      dimensionScale: "time",
      dataMode: "columns",
      valueFields: ["egt", "n1"],
      color: "",
      dataAsset: ref,
      tableView: true,
      exportAs: "svg",
    });
    await usable("Show as table");
    await userEvent.click(button("Show as table"));
    const count = () => $("[data-chart-table-count]")?.textContent;
    await seen(() => expect(count()).toBe("1–100 of 60,000"));
    expect(cells()[1]!.slice(1)).toEqual(["601", "91"]);
    await userEvent.click(button("Download SVG"));
    await seen(() => expect(files).toHaveLength(1));
    const { doc } = await svgOf(files[0]!.blob);
    expect(doc.querySelectorAll("path").length).toBeGreaterThan(1);
  });
});
