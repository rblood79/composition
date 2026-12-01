/**
 * reaviz 옵션 4단계 D4b (사용자 2026-12-01 「기본값과 옵션까지 둘다」) — Venn 영역 글자 종류 · 전체 표시 (reaviz `VennLabel`
 * `labelType` · `showAll`), 빗금 · 번짐 (`VennArc` `mask` · `glow`), hover 때 나머지 흐리기 (`VennSeries`), 고정 모양
 * 배치 (`VennDiagram` `type: "starEuler"`). 기대값은 리터럴로 둔다.
 */
import { beforeAll, describe, expect, it } from "vitest";

import {
  CHART_DEFAULT_METRICS,
  CHART_DEFAULT_PROPS,
  computeChartScene,
} from "../computeChartScene";
import { getChartDescriptor } from "../authoring";
import { networkFamily } from "../families/network";
import { vennLabelMarks, vennShapePath } from "../families/network/venn";
import { approxTextWidth } from "../scales";
import { VENN_SHAPES } from "../families/network/vennShapes";
import { loadChartFamily } from "../families/registry";
import type { ChartProps, ChartRow, ChartScene, Mark } from "../types";

type PathMark = Extract<Mark, { kind: "path" }>;
type TextMark = Extract<Mark, { kind: "text" }>;

beforeAll(async () => {
  await loadChartFamily("network");
});

const SIZE = { width: 480, height: 300 };
const venn = (
  patch: Partial<ChartProps> = {},
  rows?: ChartRow[],
  size = SIZE,
): ChartScene =>
  computeChartScene(
    {
      ...CHART_DEFAULT_PROPS,
      ...getChartDescriptor("venn").defaults,
      chartType: "venn",
      ...networkFamily.sampleProps("venn"),
      showTooltip: true,
      ...patch,
    } as ChartProps,
    rows ?? networkFamily.sample("venn"),
    size,
    CHART_DEFAULT_METRICS,
  );
const shapes = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "path" && (m as PathMark).fillSeries !== undefined,
  ) as PathMark[];
const values = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "text" && (m as TextMark).role === "value",
  ) as TextMark[];
const names = (s: ChartScene) =>
  s.marks.filter(
    (m) => m.kind === "text" && (m as TextMark).role === "legend",
  ) as TextMark[];

describe("D4b — 영역 글자 (vennLabel · displayAllLabels)", () => {
  it("sets — 영역 글자가 집합 이름 「A | B」 (원 반지름 폭으로 줄바꿈 · 기본은 값)", () => {
    expect(values(venn()).map((t) => t.text)).toContain("35");
    const marks = values(venn({ vennLabel: "sets" }));
    // 같은 x 의 줄을 위에서부터 이어 붙인 영역 글자.
    const groups = new Map<number, TextMark[]>();
    for (const m of marks) groups.set(m.x, [...(groups.get(m.x) ?? []), m]);
    const joined = [...groups.values()].map((g) =>
      g
        .sort((a, b) => a.y - b.y)
        .map((m) => m.text)
        .join(" "),
    );
    expect(joined).toContain("Email");
    expect(joined).toContain("Email | Chat");
    expect(joined).toContain("Email | Chat | Phone");
    expect(joined).not.toContain("35");
    // 「|」 는 혼자 한 줄이 되지 않는다 (앞 이름 끝에 붙는다).
    expect(marks.some((m) => m.text.trim() === "|")).toBe(false);
    // 여러 줄이면 줄 간격 = 글자 1.2 배, 가운데 = 영역 자리.
    const three = [...groups.values()].find((g) => g.length > 1)!;
    expect(three[1].y - three[0].y).toBeCloseTo(
      CHART_DEFAULT_METRICS.fontSize * 1.2,
      1,
    );
  });

  it("좁은 원 — 이름 사이에서 줄을 바꾸고 「|」 는 앞 이름 끝에", () => {
    const rows: ChartRow[] = [
      { sets: "Alpha", users: 100 },
      { sets: "Beta", users: 100 },
      { sets: "Gamma", users: 100 },
      { sets: "Alpha|Beta|Gamma", users: 30 },
    ];
    const marks = values(
      venn({ vennLabel: "sets", displayAllLabels: true }, rows, {
        width: 360,
        height: 252,
      }),
    );
    expect(marks.some((m) => m.text.trim() === "|")).toBe(false);
    expect(marks.some((m) => /^\w+ \|$/.test(m.text))).toBe(true);
  });

  it("vennLabelMarks — 「Alpha」 만 들어가는 폭에서도 「|」 가 혼자 줄이 되지 않는다", () => {
    const w = approxTextWidth("Alpha", 12) + 1;
    const lines = vennLabelMarks(0, 0, ["Alpha", "Beta"], w, 12, true).map(
      (m) => m.text,
    );
    expect(lines).not.toContain("|");
    expect(lines[0].startsWith("Alph")).toBe(true);
  });

  it("작은 영역 — 기본은 글자를 빼고, All Labels 면 낸다", () => {
    const rows: ChartRow[] = [
      { sets: "A", users: 100 },
      { sets: "B", users: 100 },
      { sets: "A|B", users: 0.5 },
    ];
    expect(values(venn({}, rows)).map((t) => t.text)).toEqual(["100", "100"]);
    expect(
      values(venn({ displayAllLabels: true }, rows)).map((t) => t.text),
    ).toEqual(["100", "100", "0.5"]);
  });
});

describe("D4b — 빗금 · 번짐", () => {
  it("원에 fillPattern stripes · glow", () => {
    const s = venn({ fillPattern: "stripes", glow: true });
    expect(shapes(s)).toHaveLength(3);
    expect(shapes(s).every((m) => m.fillPattern === "stripes")).toBe(true);
    expect(shapes(s).every((m) => m.glow === true)).toBe(true);
    expect(shapes(venn()).some((m) => m.fillPattern || m.glow)).toBe(false);
  });
});

describe("D4b — hover 때 나머지 흐리기 (focus)", () => {
  it("원은 그 집합이 든 대상에서 남는다 · 영역 글자는 가리킨 집합을 모두 품을 때", () => {
    const s = venn();
    const byTitle = new Map(s.targets!.map((t) => [t.title, t.id]));
    const email = shapes(s)[0];
    expect(email.focus).toContain(byTitle.get("Email"));
    expect(email.focus).toContain(byTitle.get("Email ∩ Chat"));
    expect(email.focus).not.toContain(byTitle.get("Chat"));
    expect(email.focus).not.toContain(byTitle.get("Chat ∩ Phone"));
    const ec = values(s).find((t) => t.text === "35")!;
    expect(ec.focus).toContain(byTitle.get("Email"));
    expect(ec.focus).toContain(byTitle.get("Chat"));
    expect(ec.focus).toContain(byTitle.get("Email ∩ Chat"));
    expect(ec.focus).not.toContain(byTitle.get("Phone"));
    expect(ec.focus).not.toContain(byTitle.get("Email ∩ Phone"));
  });
});

describe("D4b — 고정 모양 배치 (vennLayout fixed — reaviz starEuler)", () => {
  it("vennShapePath — 회전한 타원 · 원", () => {
    expect(vennShapePath({ cx: 10, cy: 20, rx: 5, ry: 5, rotation: 0 })).toBe(
      "M 15 20 A 5 5 0 1 0 5 20 A 5 5 0 1 0 15 20 Z",
    );
    expect(vennShapePath({ cx: 0, cy: 0, rx: 2, ry: 1, rotation: 90 })).toBe(
      "M 0 2 A 2 1 90 1 0 0 -2 A 2 1 90 1 0 0 2 Z",
    );
  });

  it("집합 셋 — 같은 반지름 원 셋 · 영역 7 개 대상 · 크기와 무관", () => {
    const s = venn({ vennLayout: "fixed" });
    const circles = shapes(s);
    expect(circles).toHaveLength(3);
    const radii = circles.map((m) => m.bbox!.w);
    expect(new Set(radii.map((r) => Math.round(r))).size).toBe(1);
    expect(s.targets).toHaveLength(7);
    // 이름 = 크기 큰 순 (Email 120 · Chat 90 · Phone 60) 이 틀 집합 0 · 1 · 2.
    expect(names(s).map((t) => t.text)).toEqual(["Email", "Chat", "Phone"]);
    // 값 — 큰 호가 있는 영역만 (reaviz `VennLabel`).
    const large = VENN_SHAPES[2].intersections.filter((a) => a.large).length;
    expect(values(s)).toHaveLength(large);
    expect(
      values(venn({ vennLayout: "fixed", displayAllLabels: true })),
    ).toHaveLength(7);
    // 집합 이름 글자도 고정 틀 자리에.
    expect(
      values(venn({ vennLayout: "fixed", vennLabel: "sets" })).map(
        (t) => t.text,
      ),
    ).toContain("Email");
    // 고정 배치는 줄바꿈 없이 한 줄 (reaviz — 원이 없어 폭이 없다).
    expect(
      values(
        venn({
          vennLayout: "fixed",
          vennLabel: "sets",
          displayAllLabels: true,
        }),
      ).map((t) => t.text),
    ).toContain("Email | Chat | Phone");
    // 행이 없는 영역은 0, 있는 영역은 그 값.
    const tip = s.targets!.find((t) => t.title === "Email ∩ Chat ∩ Phone")!;
    expect(tip.entries[0].text).toBe("8");
  });

  it("고정 배치 hover 흐리기 — 모양은 그 집합이 든 대상, 영역 글자는 가리킨 집합을 모두 품을 때", () => {
    const s = venn({ vennLayout: "fixed" });
    const byTitle = new Map(s.targets!.map((t) => [t.title, t.id]));
    const email = shapes(s)[0];
    expect(email.focus).toContain(byTitle.get("Email"));
    expect(email.focus).toContain(byTitle.get("Email ∩ Chat ∩ Phone"));
    expect(email.focus).not.toContain(byTitle.get("Chat"));
    expect(email.focus).not.toContain(byTitle.get("Chat ∩ Phone"));
    // 가운데 영역 (값 8) 은 틀에서 큰 호가 없어 All Labels 를 켜야 글자가 난다.
    const all = values(
      venn({ vennLayout: "fixed", displayAllLabels: true }),
    ).find((t) => t.text === "8")!;
    expect(all.focus).toContain(byTitle.get("Chat ∩ Phone"));
  });

  it("집합 넷 — 타원 (회전 45°) · 영역 15 개", () => {
    const rows: ChartRow[] = ["A", "B", "C", "D"].map((k, i) => ({
      sets: k,
      users: 40 - i,
    }));
    const s = venn({ vennLayout: "fixed" }, rows);
    expect(shapes(s)).toHaveLength(4);
    expect(shapes(s)[0].d).toMatch(/A [\d.]+ [\d.]+ 45 1 0/);
    expect(s.targets).toHaveLength(15);
  });

  it("집합 여섯 — 큰 다섯만 · 진단", () => {
    const rows: ChartRow[] = ["A", "B", "C", "D", "E", "F"].map((k, i) => ({
      sets: k,
      users: 10 + i,
    }));
    const s = venn({ vennLayout: "fixed" }, rows);
    expect(shapes(s)).toHaveLength(5);
    expect(names(s).map((t) => t.text)).toEqual(["F", "E", "D", "C", "B"]);
    expect(s.diagnostics?.some((d) => d.code === "budget.tooManySeries")).toBe(
      true,
    );
  });

  it("틀은 상자 안 — 원 · 이름 글자 자리가 차트 상자를 넘지 않는다", () => {
    const s = venn({ vennLayout: "fixed" });
    for (const m of shapes(s)) {
      expect(m.bbox!.x).toBeGreaterThanOrEqual(-0.01);
      expect(m.bbox!.x + m.bbox!.w).toBeLessThanOrEqual(SIZE.width + 0.01);
    }
  });
});
