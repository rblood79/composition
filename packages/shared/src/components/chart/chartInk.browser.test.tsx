/**
 * Chart 칸 안 이름표 (treemap · sunburst) 의 글자색 — 그 칸 칠의 **실제 색** 에서 검정 · 흰색 중 WCAG 대비가 큰
 * 쪽 (어떤 색이든 4.58 이상). 팔레트 · 테마가 칸 색을 덮어써도 (사용자 토큰) 따라간다 (2026-11-30 판독 — 미리
 * 정한 역할 (`on-fill` · 팔레트별 표) 은 mono 칸 색을 테마가 바꾸면 1.09 : 1 까지 떨어졌다).
 *
 * 외부 oracle = 브라우저가 계산한 글자 · 칸의 `fill` (computed style). 테마는 Preview 와 같은 경로로 싣는다.
 */
import { useEffect, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  CHART_DEFAULT_PROPS,
  createChartInitialProps,
  loadChartFamily,
  type ChartFamily,
  type ChartPalette,
  type ChartProps,
} from "@composition/rendering";
import { applyCatalogPreviewTheme } from "../../catalog/runtime/domView.runtime";
import { DEFAULT_BASE_TYPOGRAPHY } from "../../catalog/runtime/fontDefaults";
import { resolveThemeSnapshot } from "../../catalog/runtime/resolveThemeSnapshot";
import { createThemeDefinition } from "../../theme/themesCollection";
import { Chart } from "../Chart";
import "../styles/theme/preview-system.css";
import "../styles/theme/shared-tokens.css";
import "../styles/theme/generated/tailwind-palette.css";
import "../styles/theme/generated/semantic-palette.css";
import "../styles/theme/generated/chart-palette.css";
import "../styles/generated/Chart.css";

let host: HTMLDivElement | undefined;
let root: Root | undefined;
afterEach(() => {
  root?.unmount();
  host?.remove();
  root = undefined;
  host = undefined;
  document.getElementById("runtime-theme-vars")?.remove();
  document.getElementById("chart-ink-override")?.remove();
  document.documentElement.removeAttribute("data-theme");
});

let networkFamily: ChartFamily;
beforeAll(async () => {
  networkFamily = await loadChartFamily("network");
});

const SNAPSHOT = resolveThemeSnapshot(createThemeDefinition("chart", "Chart"), {
  baseTypographySeed: DEFAULT_BASE_TYPOGRAPHY,
});

/**
 * 브라우저가 계산한 색 (rgb · rgba · color(srgb-linear …)) 을 canvas 에 칠해 sRGB 바이트로 읽는다 — `under` 를
 * 먼저 칠하면 반투명 색은 그 위에 합성된 화면 색이 된다.
 */
function rgbOf(css: string, under = "#ffffff"): number[] {
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.fillStyle = under;
  ctx.fillRect(0, 0, 1, 1);
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  return Array.from(ctx.getImageData(0, 0, 1, 1).data).slice(0, 3);
}
const luminance = (css: string, under?: string) => {
  const [r, g, b] = rgbOf(css, under).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** 글자 `a` 와 바탕 `under` 위에 합성한 칸 `b` 의 대비. */
const contrast = (a: string, b: string, under?: string) => {
  const [x, y] = [luminance(a) + 0.05, luminance(b, under) + 0.05];
  return Math.max(x, y) / Math.min(x, y);
};

async function inCellContrasts(
  type: "treemap" | "sunburst",
  palette: ChartPalette,
  mode: "light" | "dark",
  override?: [string, string],
  /** Chart 상자에 줄 style (작성 칠 — 여러 층은 `background-image`) 과 그때의 화면 바탕 (oracle). */
  boxed?: { style: Record<string, string>; under: string },
): Promise<string[]> {
  applyCatalogPreviewTheme({
    key: "",
    colorMode: mode,
    install: () => {},
    snapshot: () => SNAPSHOT,
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const props = {
    ...CHART_DEFAULT_PROPS,
    ...createChartInitialProps(type),
    ...networkFamily.sampleProps(type),
    isAnimationActive: false,
    palette,
  } as ChartProps;
  root.render(
    <Chart
      {...(props as object)}
      data={[...networkFamily.sample(type)]}
      style={{ width: 640, height: 360, ...boxed?.style }}
    />,
  );
  await vi.waitFor(
    () =>
      expect(host!.querySelector("[data-chart-family] text")).not.toBeNull(),
    { timeout: 5000 },
  );
  // 사용자 토큰이 칸 색을 덮어쓴 테마 — 테마 변수처럼 문서 머리의 style 로 싣는다 (`#runtime-theme-vars` 와 같은
  //   자리 — React 렌더 없이 바뀌는 값). 화면이 다시 계산할 때까지 두 프레임 기다린다.
  if (override) {
    const style = document.createElement("style");
    style.id = "chart-ink-override";
    style.textContent = `.react-aria-Chart { ${override[0]}: ${override[1]}; }`;
    document.head.append(style);
    for (let i = 0; i < 2; i++)
      await new Promise((r) => requestAnimationFrame(() => r(null)));
  }
  const g = host.querySelector("[data-chart-family]")!;
  const cells = Array.from(
    g.querySelectorAll<SVGGraphicsElement>("rect, path"),
  ).filter((el) => getComputedStyle(el).fill.startsWith("rgb"));
  // 칸 아래는 Chart 상자 바탕 (불투명 — `--bg-overlay`).
  const under =
    boxed?.under ??
    getComputedStyle(host.querySelector<HTMLElement>(".react-aria-Chart")!)
      .backgroundColor;
  const out: string[] = [];
  for (const t of Array.from(g.querySelectorAll<SVGTextElement>("text"))) {
    // (머리줄의 값은 축 글자처럼 테마의 옅은 색이다 — 작성한 바탕은 읽지 않는다.)
    if (boxed && t.getAttribute("text-anchor") === "end") continue;
    const box = t.getBoundingClientRect();
    const point = new DOMPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    // 글자 가운데 점을 덮는 칸 (svg 좌표 — 원형 조각은 경로 안 판정).
    // 옅은 칸 (treemap 의 묶음 상자 · 칸, sunburst 의 바깥 고리) 은 아래부터 차례로 겹친 화면 색으로 잰다.
    const layers = cells.filter(
      (c) =>
        c instanceof SVGGeometryElement &&
        c.isPointInFill(point.matrixTransform(c.getScreenCTM()!.inverse())),
    );
    if (layers.length === 0) continue;
    const fill = layers.reduce((below, c) => {
      const { fill, fillOpacity } = getComputedStyle(c);
      const [top, bottom] = [rgbOf(fill, below), rgbOf(below, under)];
      return `rgb(${top.map((v, i) => Math.round(v * Number(fillOpacity) + bottom[i]! * (1 - Number(fillOpacity)))).join(", ")})`;
    }, under);
    out.push(
      `${t.textContent} [${getComputedStyle(t).fill} on ${fill}] ${contrast(getComputedStyle(t).fill, fill, under).toFixed(2)}`,
    );
  }
  return out;
}

const tooLow = (rows: string[]) =>
  rows.filter((r) => Number(r.split(" ").pop()) < 4.5);

describe("칸 안 이름표 = 칠의 실제 색에서 검정 · 흰색 (WCAG 4.5 이상)", () => {
  for (const type of ["treemap", "sunburst"] as const)
    for (const palette of ["categorical", "mono"] as const)
      for (const mode of ["light", "dark"] as const)
        it(`${type} ${palette} ${mode}`, async () => {
          const rows = await inCellContrasts(type, palette, mode);
          expect(rows.length).toBeGreaterThan(0);
          expect(tooLow(rows)).toEqual([]);
        });

  for (const [name, override] of [
    ["mono 가장 진한 단을 밝게", ["--chart-accent-1", "#f4f4f4"]],
    ["mono 가장 진한 단을 중간 회색으로", ["--chart-accent-1", "#777777"]],
    ["범주 1 을 진하게", ["--chart-categorical-1", "#102030"]],
    // 2026-11-30 판독 — 반투명 칸은 바탕과 합성한 색 (#0000001a → 흰 바탕 위 #e5e5e5) 으로 판정해야 한다.
    ["mono 가장 진한 단을 반투명 검정으로", ["--chart-accent-1", "#0000001a"]],
    // 경계 근처 불투명 색 — DOM 이 중간 회색을 내지 않고 검정 · 흰색 중 하나만.
    ["mono 가장 진한 단을 경계 색으로", ["--chart-accent-1", "#cf3986"]],
  ] as const)
    it(`테마가 칸 색을 덮어씀 — ${name}`, async () => {
      const palette = override[0].includes("accent") ? "mono" : "categorical";
      const rows = await inCellContrasts("treemap", palette, "light", [
        ...override,
      ]);
      expect(rows.length).toBeGreaterThan(0);
      expect(tooLow(rows)).toEqual([]);
    });

  // 2026-11-30 판독 — Fill 패널의 여러 층은 DOM 에서 `background-image` 로 쌓이고 (`fillAdapter.ts`, 단색 층 =
  //   `linear-gradient(c, c)`) inline `background-color` 는 투명이다 (칠이 rule 바탕을 대신한다 —
  //   `catalogAuthoredDomStyle`). 바탕 판정이 `backgroundColor` 만 읽으면 투명을 보고 반투명 칸 위에 검정을 골랐다.
  it("Chart 작성 칠 여러 층 (background-image) 위의 반투명 칸", async () => {
    const rows = await inCellContrasts(
      "treemap",
      "mono",
      "light",
      ["--chart-accent-1", "#ffffff1a"],
      {
        style: {
          backgroundColor: "transparent",
          backgroundImage:
            "linear-gradient(#000000, #000000), linear-gradient(#202020, #202020)",
        },
        under: "#000000",
      },
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(tooLow(rows)).toEqual([]);
  });

  // 2026-11-30 판독 — 그라데이션 바탕은 stop 위치로 가중한 평균 (stop 단순 평균이면 반은 흰색으로 본다).
  it("Chart 그라데이션 바탕 (검정 0 ~ 95 % · 흰색 96 % ~) 위의 반투명 칸", async () => {
    const rows = await inCellContrasts(
      "treemap",
      "mono",
      "light",
      ["--chart-accent-1", "#ffffff1a"],
      {
        style: {
          backgroundColor: "transparent",
          backgroundImage:
            "linear-gradient(to right, #000000 0%, #000000 95%, #ffffff 96%, #ffffff 100%)",
        },
        under: "#000000",
      },
    );
    expect(rows.length).toBeGreaterThan(0);
    expect(tooLow(rows)).toEqual([]);
  });
});

describe("옅은 칠 위 글자 (`inkAlpha` — funnel 깔때기 열 글자, 2026-12-01)", () => {
  it("그 자리 불투명도를 곱해 바탕 위에 합성한 색으로 고른다 — 진한 칠 1 = 흰색, 0.5 = 검정", async () => {
    const { computeChartInks, chartInkKey } = await import("./useChartInks");
    host = document.createElement("div");
    host.style.setProperty("--chart-series-1", "rgb(60, 60, 60)");
    host.style.background = "#ffffff";
    document.body.append(host);
    const inks = computeChartInks(host, [
      { index: 0 },
      { index: 0, alpha: 0.5 },
    ]);
    expect(inks.get(chartInkKey(0))).toBe("#ffffff");
    expect(inks.get(chartInkKey(0, 0.5))).toBe("#000000");
    // 고른 쪽의 대비 — 흰 바탕 위 50 % 칠과 검정 글자.
    expect(
      contrast("#000000", "rgba(60, 60, 60, 0.5)", "#ffffff"),
    ).toBeGreaterThan(4.5);
  });
});

describe("그림 층이 host 의 effect 뒤 commit 에 붙는 경우 (Recharts `Customized`, 2026-12-25)", () => {
  // Publish 에서 차트 계산 코드를 첫 로드 밖으로 옮기자 드러났다: family 그리기 모듈이 host 의 첫 렌더보다 먼저
  // 와 있으면 host 는 한 번만 그려지고, 그 뒤 commit 에 붙는 그림 층은 아무도 다시 읽지 않았다 — 칸 안 글자가
  // 첫 프레임의 CSS 상대 색 (알파 무시) 으로 남았다 (실측 10 회 중 5 회, 깔때기 글자가 검정 대신 흰색).
  it("host 가 다시 그려질 다른 이유가 없어도, 그림 층이 붙는 순간 글자색을 계산한다", async () => {
    const { useChartInks, chartInkKey } = await import("./useChartInks");
    const SPOTS = [{ index: 0 }, { index: 0, alpha: 0.5 }];
    function Layer({ attach }: { attach: (node: SVGGElement | null) => void }) {
      // 한 commit 늦게 붙는다 (host 의 layout effect 는 이미 빈 자리를 보고 끝났다).
      const [shown, setShown] = useState(false);
      useEffect(() => setShown(true), []);
      return shown ? <g ref={attach} data-layer="" /> : null;
    }
    function Host() {
      const { inks, attach } = useChartInks(SPOTS);
      return (
        <svg
          data-ink={inks.get(chartInkKey(0)) ?? ""}
          data-ink-half={inks.get(chartInkKey(0, 0.5)) ?? ""}
        >
          <Layer attach={attach} />
        </svg>
      );
    }
    host = document.createElement("div");
    host.style.setProperty("--chart-series-1", "rgb(60, 60, 60)");
    host.style.background = "#ffffff";
    document.body.append(host);
    root = createRoot(host);
    root.render(<Host />);
    await vi.waitFor(() =>
      expect(host!.querySelector("[data-layer]")).not.toBeNull(),
    );
    const svg = host.querySelector("svg")!;
    await vi.waitFor(() =>
      expect(svg.getAttribute("data-ink")).toBe("#ffffff"),
    );
    expect(svg.getAttribute("data-ink-half")).toBe("#000000");
  });
});
