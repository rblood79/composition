import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { Chart } from "../Chart";
import {
  CHART_DESCRIPTORS,
  completeChartCreationProps,
  createChartInitialProps,
  isFamilyChartType,
} from "@composition/rendering";
let root: Root;
let host: HTMLDivElement;
afterEach(() => {
  root?.unmount();
  host?.remove();
});
const frame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
// 숫자는 0.01 px 로 맞춰 비교한다 — Recharts 3.10.1 은 진입 animation 의 마지막 프레임을 보간 float
//   (`39.777499999999996`) 로 남기고, 같은 rows 재전송 뒤의 정적 path 는 반올림 값 (`39.7775`) 을 낸다
//   (≈3e-5 px — 보이지 않는 차이, ADR-306 Phase 0). animation 재시작은 px 단위로 움직여 여전히 잡힌다.
const round = (value: string | null) =>
  value?.replace(/-?\d+\.\d+/g, (n) =>
    String(Math.round(Number(n) * 100) / 100),
  ) ?? null;
const signature = () =>
  Array.from(
    host.querySelectorAll(
      ".recharts-surface path, .recharts-surface clipPath rect, [data-chart-family] rect, [data-chart-family] line",
    ),
  )
    .map((node) =>
      [
        "d",
        "x",
        "y",
        "x1",
        "y1",
        "width",
        "height",
        "stroke-dasharray",
        "transform",
      ]
        .map((key) => round(node.getAttribute(key)))
        .join(":"),
    )
    .join("|");
// ADR-217 — 산점도는 Recharts 그래픽 항목 없이 scene path 를 그린다 (P=5,000 점의 점별 요소가 스텝당
//   ~290 ms — P6 perf) → 진입 애니메이션이 없다. 재전송 동일성만 본다 (animation 축은 해당 없음).
// ADR-306 — family 종류도 scene host (Recharts 그래픽 항목 없음) 라 진입은 opacity 한 번 (기하 불변) —
//   재전송 동일성만 본다. 생성 props 는 family chunk 의 sample 로 채운다 (팔레트 생성 경로와 같다).
for (const descriptor of CHART_DESCRIPTORS)
  for (const active of descriptor.chartType === "scatter" ||
  isFamilyChartType(descriptor.chartType)
    ? [false]
    : [false, true])
    it(`${descriptor.chartType} native animation=${active}과 동일 rows 재전송`, async () => {
      const props = (await completeChartCreationProps(
        createChartInitialProps(descriptor.chartType) as unknown as Record<
          string,
          unknown
        >,
      )) as unknown as ReturnType<typeof createChartInitialProps>;
      host = document.createElement("div");
      document.body.append(host);
      root = createRoot(host);
      const render = (rows: typeof props.data) => (
        <Chart
          {...props}
          // (동심선의 값을 켠 radar 는 scene host 가 그린다 — 진입은 opacity 한 번.)
          {...(active ? { ringLabels: false } : {})}
          data={rows}
          isAnimationActive={active}
          animationBegin={0}
          animationDuration={160}
          style={{ width: 320, height: 240 }}
        />
      );
      root.render(render(props.data));
      await vi.waitFor(() =>
        expect(
          host.querySelector(".recharts-surface path, [data-chart-family]"),
        ).toBeTruthy(),
      );
      const snapshots = new Set<string>();
      const start = performance.now();
      while (performance.now() - start < 350) {
        await frame();
        snapshots.add(signature());
      }
      if (
        active &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        expect(snapshots.size, descriptor.chartType).toBeGreaterThan(1);
      else expect(snapshots.size, descriptor.chartType).toBe(1);
      const final = signature();
      root.render(render(structuredClone(props.data)));
      const after = performance.now();
      while (performance.now() - after < 230) {
        await frame();
        expect(
          signature(),
          `${descriptor.chartType} unchanged rows replay`,
        ).toBe(final);
      }
    });
it("wrapper, Area 외곽/점 토큰과 native 키보드 tooltip", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  host.style.setProperty("--chart-series-1", "rgb(201, 10, 20)");
  host.style.setProperty("--chart-series-2", "rgb(20, 30, 202)");
  root.render(
    <Chart
      {...createChartInitialProps("area")}
      showDots
      showTooltip
      isAnimationActive={false}
      variant="default"
      className="user-chart"
      style={{
        width: 480,
        height: 320,
        fontFamily: "monospace",
        padding: 12,
        border: "1px solid black",
        boxSizing: "border-box",
      }}
    />,
  );
  await vi.waitFor(() =>
    expect(host.querySelectorAll(".recharts-area-area").length).toBe(2),
  );
  const wrapper = host.querySelector(".react-aria-Chart")!;
  expect(wrapper.classList.contains("user-chart")).toBe(true);
  // ADR-306 — 공개 size 축 삭제: wrapper 는 data-size 를 내지 않는다.
  expect(wrapper.hasAttribute("data-size")).toBe(false);
  expect(wrapper.getAttribute("data-variant")).toBe("default");
  const svgBox = host
      .querySelector(".recharts-surface")!
      .getBoundingClientRect(),
    wrapperBox = wrapper.getBoundingClientRect();
  expect(Math.abs(svgBox.x - wrapperBox.x)).toBeLessThan(0.1);
  expect(Math.abs(svgBox.y - wrapperBox.y)).toBeLessThan(0.1);
  expect(svgBox.width).toBe(wrapperBox.width);
  expect(svgBox.height).toBe(wrapperBox.height);
  // 면 = gradient 채우기 (색은 stop 에) + 위 경계선 (Recharts 의 곡선 요소 — 면 path 는 긋지 않는다).
  const area = host.querySelector(".recharts-area-area")!;
  expect(getComputedStyle(area).stroke).toBe("none");
  const gradientId = /#([^"')]+)/.exec(getComputedStyle(area).fill)?.[1];
  const stops = Array.from(
    document.getElementById(gradientId!)!.querySelectorAll("stop"),
  );
  expect(stops.map((stop) => getComputedStyle(stop).stopColor)).toEqual([
    "rgb(201, 10, 20)",
    "rgb(201, 10, 20)",
  ]);
  expect(
    getComputedStyle(host.querySelector(".recharts-area-curve")!).stroke,
  ).toBe("rgb(201, 10, 20)");
  // 점 = 점 + 바깥 고리 (ADR-352 — 산점도와 같은 `chartDotRing`), 원 하나를 끊어 칠하는 gradient.
  const dot = host.querySelector(".recharts-area-dots circle")!;
  expect(dot.getAttribute("stroke")).toBe("none");
  const ring = document.getElementById(
    /#([^"')]+)/.exec(dot.getAttribute("fill")!)![1],
  )!;
  expect(
    [...ring.querySelectorAll("stop")].map((el) =>
      el.getAttribute("stop-opacity"),
    ),
  ).toEqual(["1", "1", "0", "0", "1", "1"]);
  expect(Number(dot.getAttribute("r"))).toBeGreaterThan(4);
  expect(getComputedStyle(dot).fontFamily).toBe("monospace");
  const application = host.querySelector<HTMLElement>("[data-chart-targets]")!;
  expect(application).toBeTruthy();
  expect(application.getAttribute("tabindex")).toBe("0");
  application.focus();
  await userEvent.keyboard("{ArrowRight}");
  await vi.waitFor(() =>
    expect(
      host.querySelector(".react-aria-Chart-tooltip")?.textContent,
    ).toContain("Tue"),
  );
  expect(wrapper.getAttribute("role")).toBe("group");
});
it("숨김과 0 크기에서는 렌더하지 않고 표시·resize 후 실측 크기를 사용한다", async () => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const render = (width: number, display = "block") =>
    root.render(
      <Chart
        {...createChartInitialProps("bar")}
        isAnimationActive={false}
        style={{ width, height: 240, display }}
      />,
    );
  render(320, "none");
  await frame();
  await frame();
  expect(host.querySelector(".recharts-surface")).toBeNull();
  render(320);
  await vi.waitFor(() =>
    expect(
      host.querySelector(".recharts-surface")?.getBoundingClientRect().width,
    ).toBe(320),
  );
  render(480);
  await vi.waitFor(() =>
    expect(
      host.querySelector(".recharts-surface")?.getBoundingClientRect().width,
    ).toBe(480),
  );
  render(0);
  await vi.waitFor(() =>
    expect(host.querySelector(".recharts-surface")).toBeNull(),
  );
  render(320);
  await vi.waitFor(() =>
    expect(
      host.querySelector(".recharts-surface")?.getBoundingClientRect().width,
    ).toBe(320),
  );
});
