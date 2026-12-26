/** distribution family 의 새 차트 표본 — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). 출처: ztd-charts 0.5.0 (`3c4376c`, MIT). */
import type { ChartProps, ChartRow, FamilyChartType } from "../types";
import { familySamples, gauss, seeded } from "./samples";

const ROWS: Partial<Record<FamilyChartType, () => ChartRow[]>> = {
  // API 요청 지연 200 건 (ms) — 20 건마다 캐시를 놓친 느린 요청이 꼬리를 만든다.
  histogram: () => {
    const rnd = seeded(17);
    return Array.from({ length: 200 }, (_, i) => ({
      ms: Math.round(
        i % 20 === 0
          ? 650 + rnd() * 800
          : Math.exp(Math.log(170) + gauss(rnd) * 0.42),
      ),
    }));
  },
  // 지점별 응답 시간 (ms).
  box: () => {
    const rnd = seeded(5);
    const apis = [
      { api: "/login", mu: 120, sd: 30 },
      { api: "/search", mu: 210, sd: 60 },
      { api: "/cart", mu: 150, sd: 35 },
      { api: "/pay", mu: 320, sd: 80 },
      { api: "/feed", mu: 180, sd: 45 },
    ];
    return apis.flatMap((a) =>
      Array.from({ length: 30 }, (_, i) => ({
        api: a.api,
        ms: Math.max(
          30,
          Math.round(
            a.mu + gauss(rnd) * a.sd + (i % 19 === 0 ? a.sd * 3.2 : 0),
          ),
        ),
      })),
    );
  },
  // 플랜별 하루 사용 시간 (분).
  beeswarm: () => {
    const rnd = seeded(7);
    const plans = [
      { plan: "Free", mu: 9, sd: 4, n: 70 },
      { plan: "Basic", mu: 17, sd: 5, n: 55 },
      { plan: "Pro", mu: 26, sd: 6, n: 40 },
    ];
    return plans.flatMap((pl) =>
      Array.from({ length: pl.n }, (_, i) => ({
        id: `${pl.plan}-${i + 1}`,
        plan: pl.plan,
        minutes: Math.max(
          1,
          Math.round((pl.mu + gauss(rnd) * pl.sd) * 10) / 10,
        ),
      })),
    );
  },
  // 지역별 배송 시간 (시간).
  ridgeline: () => {
    const rnd = seeded(11);
    const regions = [
      { region: "Seoul", mu: 18, sd: 5 },
      { region: "Gyeonggi", mu: 22, sd: 6 },
      { region: "Gangwon", mu: 34, sd: 9 },
      { region: "Chungcheong", mu: 28, sd: 7 },
      { region: "Jeolla", mu: 31, sd: 8 },
      { region: "Gyeongsang", mu: 29, sd: 7 },
      { region: "Jeju", mu: 46, sd: 11 },
    ];
    return regions.flatMap((r) =>
      Array.from({ length: 30 }, () => ({
        region: r.region,
        hours: Math.max(2, Math.round((r.mu + gauss(rnd) * r.sd) * 10) / 10),
      })),
    );
  },
};

const PROPS: Partial<Record<FamilyChartType, Partial<ChartProps>>> = {
  // 분위 선은 패널 목록 칸 (string-array) 이 보이도록 기본값 [50, 95] 을 글자로 싣는다.
  histogram: { metric: "ms", threshold: 400, percentiles: ["50", "95"] },
  box: { dimension: "api", metric: "ms" },
  beeswarm: { dimension: "plan", metric: "minutes", labelField: "id" },
  ridgeline: { dimension: "region", metric: "hours" },
};

export const SAMPLES = familySamples(ROWS, PROPS);
