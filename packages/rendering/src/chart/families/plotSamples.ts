/** plot family 의 새 차트 표본 (ADR-352 Phase 6) — Builder 만 읽는다 (Publish 빌드는 `noSamples.ts`). */
import type { ChartProps, ChartRow, FamilyChartType } from "../types";
import { familySamples, gauss, seeded } from "./samples";

const round = (value: number, digits = 1) =>
  Math.round(value * 10 ** digits) / 10 ** digits;

const ROWS: Partial<Record<FamilyChartType, () => ChartRow[]>> = {
  // 출격 사이의 재출동 준비 시간 (분).
  ecdf: () => {
    const rnd = seeded(41);
    return Array.from({ length: 160 }, () => ({
      minutes: round(Math.exp(3.75 + 0.32 * gauss(rnd))),
    }));
  },
  // 비행 시간 (시간) · 연료 사용량 (100 kg) · 임무 뒤의 정비 시간 — 임무 420 회.
  hexbin: () => {
    const rnd = seeded(17);
    return Array.from({ length: 420 }, () => {
      const hours = Math.max(0.3, 1.6 + 0.75 * gauss(rnd));
      return {
        hours: round(hours, 2),
        fuel: round(Math.max(2, 4 + 13 * hours + 4.2 * gauss(rnd))),
        upkeep: round(Math.max(0.5, 3.5 * hours + 1.2 * gauss(rnd))),
      };
    });
  },
  // 엔진 사용 시간과 진동 — 정비 직후와 다음 정비 직전에 몰린다.
  density2d: () => {
    const rnd = seeded(29);
    return Array.from({ length: 220 }, (_, i) =>
      i % 3 === 0
        ? {
            hours: round(Math.max(0, 90 + 38 * gauss(rnd))),
            vibration: round(Math.max(0.2, 1.4 + 0.35 * gauss(rnd)), 2),
          }
        : {
            hours: round(Math.max(0, 310 + 75 * gauss(rnd))),
            vibration: round(Math.max(0.2, 2.6 + 0.55 * gauss(rnd)), 2),
          },
    );
  },
  // 저기압 둘레의 바람 (m/s) — 경위도 격자.
  vectorField: () => {
    const out: ChartRow[] = [];
    for (let lat = 33; lat <= 39; lat += 0.75)
      for (let lon = 124; lon <= 132; lon += 0.75) {
        const dx = lon - 127.5;
        const dy = lat - 37;
        const pull = 16 * Math.exp(-(dx * dx + dy * dy) / 9);
        out.push({
          lon,
          lat,
          east: round(6 - dy * pull * 0.45),
          north: round(-1 + dx * pull * 0.45),
        });
      }
    return out;
  },
};

const PROPS: Partial<Record<FamilyChartType, Partial<ChartProps>>> = {
  ecdf: { metric: "minutes" },
  hexbin: { dimension: "hours", metric: "fuel", sizeField: "upkeep" },
  density2d: { dimension: "hours", metric: "vibration" },
  vectorField: {
    dimension: "lon",
    metric: "lat",
    uField: "east",
    vField: "north",
    coordinates: "geographic",
  },
};

export const SAMPLES = familySamples(ROWS, PROPS);
