/**
 * ADR-194 Phase 2 G2 — 스케일·눈금 경계.
 *
 * 경계 4종(음수 / 0 / 단일값 / NaN)이 **예외가 아니라 유한한 결과**로 접히는지가
 * 계약이다. 여기서 NaN 이 새면 path `d` 문자열에 "NaN" 이 실려 Skia 가 통째로
 * 미렌더하고 (MakeFromSVGString → null) DOM 은 콘솔 경고만 내는 비대칭이 된다.
 */
import { describe, it, expect } from "vitest";
import {
  approxTextWidth,
  bandScale,
  formatTick,
  linearScale,
  niceTicks,
  tickFractionDigits,
  r2,
  toFiniteNumber,
  clampLabelCenter,
  labelWidthUpper,
} from "../scales";

describe("linearScale", () => {
  it("domain 을 range 로 선형 매핑한다 (역방향 range 포함)", () => {
    const s = linearScale([0, 100], [200, 0]);
    expect(s(0)).toBe(200);
    expect(s(100)).toBe(0);
    expect(s(50)).toBe(100);
  });

  it("domain 폭 0 은 range 중앙으로 접는다 (0 나눗셈 → NaN 차단)", () => {
    const s = linearScale([5, 5], [0, 80]);
    expect(s(5)).toBe(40);
    expect(Number.isFinite(s(5))).toBe(true);
  });

  it("비유한 입력도 유한 좌표를 낸다", () => {
    const s = linearScale([0, 10], [0, 100]);
    expect(Number.isFinite(s(NaN))).toBe(true);
    expect(Number.isFinite(s(Infinity))).toBe(true);
  });
});

describe("bandScale", () => {
  it("범주를 균등 분할하고 padding 만큼 좁힌다", () => {
    const b = bandScale(4, [0, 400], 0.2);
    expect(b.step).toBe(100);
    expect(b.bandwidth).toBe(80);
    expect(b.at(0)).toBe(10);
    expect(b.at(3)).toBe(310);
  });

  it("범주 0개는 bandwidth 0 (호출부가 empty 로 갈린다)", () => {
    const b = bandScale(0, [0, 400]);
    expect(b.bandwidth).toBe(0);
    expect(b.count).toBe(0);
  });
});

describe("niceTicks — 값은 단계의 자리까지 반올림한다 (Codex 판독 2026-12-01 — 그전 늘 소수 둘째 자리)", () => {
  it("단계 0.002 — 상한이 데이터를 덮는다 (0.053 · 23 개 → 0.054, 그전 0.05)", () => {
    const { domain, ticks } = niceTicks(0, 0.053, 23);
    expect(domain).toEqual([0, 0.054]);
    expect(ticks).toHaveLength(28);
    expect(ticks.slice(0, 3)).toEqual([0, 0.002, 0.004]);
    expect(new Set(ticks).size).toBe(ticks.length);
  });

  it("값이 0.005 아래 — domain 이 [0, 0] 이 되지 않는다 (눈금 수와 무관한 기존 결함)", () => {
    expect(niceTicks(0, 0.003, 5).domain).toEqual([0, 0.003]);
    expect(niceTicks(0, 0.003, 23).domain).toEqual([0, 0.003]);
    expect(niceTicks(-0.003, 0.002, 5).domain).toEqual([-0.003, 0.002]);
  });

  it("아주 작은 값 (1e-7) 도 같다 — 눈금이 서로 다른 값", () => {
    const { domain, ticks } = niceTicks(0, 1e-7, 5);
    expect(domain).toEqual([0, 1e-7]);
    expect(ticks).toEqual([0, 2e-8, 4e-8, 6e-8, 8e-8, 1e-7]);
  });

  it("소수 자리 수로 자르지 않는다 — 1e-16 · 1e-30 도 domain 이 값을 덮는다", () => {
    expect(niceTicks(0, 1e-16, 5).domain).toEqual([0, 1e-16]);
    expect(niceTicks(0, 3e-30, 5).domain).toEqual([0, 3e-30]);
    // 부동소수 누적 오차는 지운다 (0.1 + 0.2 = 0.30000000000000004).
    expect(niceTicks(0, 0.3, 3).ticks).toEqual([0, 0.1, 0.2, 0.3]);
  });

  it("큰 수의 작은 차이도 남는다 — 1e15 · 1e15 + 2 (유효 숫자로 다듬으면 양 끝이 같아졌다)", () => {
    const { domain, ticks } = niceTicks(1e15, 1e15 + 2, 5);
    expect(domain).toEqual([1e15, 1e15 + 2]);
    expect(ticks).toEqual([1e15, 1e15 + 0.5, 1e15 + 1, 1e15 + 1.5, 1e15 + 2]);
  });

  // Codex 판독 여섯째 — 배수 번호 (1e16) 에서는 +1 이 같은 수라 번호로 도는 반복이 끝나지 않았다.
  it("배수 번호가 2⁵³ 을 넘는 범위 — 끝나고, 양 끝 둘을 낸다 (1e15 · 1e15 + 0.5)", () => {
    const { domain, ticks } = niceTicks(1e15, 1e15 + 0.5, 5);
    expect(domain).toEqual([1e15, 1e15 + 0.5]);
    expect(ticks).toEqual([1e15, 1e15 + 0.5]);
  });

  it("어떤 크기 · 눈금 수에서도 끝난다 — 유한한 개수 · 오름차순 · domain 이 값을 덮는다", () => {
    const spans = [
      5e-324, 1e-300, 1e-16, 1e-7, 0.003, 0.5, 1, 7, 1e6, 1e15, 1e300,
    ];
    const bases = [0, 1, -1, 1e-9, 123.456, -9.87e5, 1e15, -1e15, 1e16, 1e300];
    for (const base of bases)
      for (const span of spans)
        for (const count of [1, 2, 5, 23, 200]) {
          const lo = base;
          const hi = base + span;
          const { domain, ticks } = niceTicks(lo, hi, count);
          const label = `${lo} ~ ${hi} / ${count}`;
          expect(ticks.length, label).toBeGreaterThanOrEqual(2);
          expect(ticks.length, label).toBeLessThanOrEqual(2001);
          expect(ticks.every(Number.isFinite), label).toBe(true);
          for (let i = 1; i < ticks.length; i++)
            expect(ticks[i], label).toBeGreaterThan(ticks[i - 1]);
          expect(domain[0], label).toBeLessThanOrEqual(Math.min(lo, hi));
          expect(domain[1], label).toBeGreaterThanOrEqual(Math.max(lo, hi));
        }
  });

  it("음수 범위의 0 은 +0 이다", () => {
    expect(Object.is(niceTicks(-30, 0, 5).domain[1], 0)).toBe(true);
    expect(niceTicks(-0.3, 0, 3).ticks).toEqual([-0.3, -0.2, -0.1, 0]);
  });

  it("단계가 0.01 이상이면 그전 결과 그대로 (둘째 자리 반올림과 같다)", () => {
    expect(niceTicks(0, 30, 23).ticks).toHaveLength(31);
    expect(niceTicks(0, 0.5, 10).ticks).toEqual([
      0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5,
    ]);
    expect(niceTicks(0, 0.25, 5).ticks).toEqual([
      0, 0.05, 0.1, 0.15, 0.2, 0.25,
    ]);
  });
});

describe("formatTick · tickFractionDigits — 눈금 단계가 잘면 글자 자리도 넓힌다", () => {
  it("기본은 소수 둘째 자리 (그전 그대로)", () => {
    expect(formatTick(0.052)).toBe("0.05");
    expect(formatTick(1234.5)).toBe("1,234.5");
    expect(tickFractionDigits([0, 20, 40])).toBe(2);
    expect(tickFractionDigits([0, 0.05, 0.1])).toBe(2);
  });

  it("단계 0.002 → 3 자리 · 2e-8 → 8 자리 — 눈금 글자가 겹치지 않는다", () => {
    const fine = niceTicks(0, 0.053, 23).ticks;
    expect(tickFractionDigits(fine)).toBe(3);
    const texts = fine.map((t) => formatTick(t, tickFractionDigits(fine)));
    expect(new Set(texts).size).toBe(texts.length);
    expect(texts.at(-1)).toBe("0.054");
    const tiny = niceTicks(0, 1e-7, 5).ticks;
    expect(tickFractionDigits(tiny)).toBe(8);
    expect(formatTick(tiny[1], 8)).toBe("0.00000002");
  });
});

describe("niceTicks — 경계", () => {
  it("일반 범위는 1/2/5×10ⁿ 눈금을 낸다", () => {
    expect(niceTicks(0, 100, 5).ticks).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(0, 10, 5).ticks).toEqual([0, 2, 4, 6, 8, 10]);
  });

  it("음수 포함 범위는 0 을 지난다", () => {
    const { domain, ticks } = niceTicks(-30, 70, 5);
    expect(domain[0]).toBeLessThanOrEqual(-30);
    expect(domain[1]).toBeGreaterThanOrEqual(70);
    expect(ticks).toContain(0);
  });

  it("단일값 v(≠0) 는 0 과 v 를 담는 폭 있는 domain 이 된다", () => {
    const { domain, ticks } = niceTicks(42, 42, 5);
    expect(domain[1] - domain[0]).toBeGreaterThan(0);
    expect(domain[0]).toBeLessThanOrEqual(42);
    expect(domain[1]).toBeGreaterThanOrEqual(42);
    expect(ticks.length).toBeGreaterThan(1);
  });

  it("단일값 0 은 [0,1]", () => {
    expect(niceTicks(0, 0, 5)).toEqual({ domain: [0, 1], ticks: [0, 0.5, 1] });
  });

  it("음의 단일값도 폭 있는 domain (하한이 값보다 작다)", () => {
    const { domain } = niceTicks(-7, -7, 5);
    expect(domain[0]).toBeLessThanOrEqual(-7);
    expect(domain[1]).toBeGreaterThanOrEqual(-7);
    expect(domain[1] - domain[0]).toBeGreaterThan(0);
  });

  it("NaN/Infinity 는 [0,1] 로 접힌다", () => {
    expect(niceTicks(NaN, 10).domain).toEqual([0, 1]);
    expect(niceTicks(0, Infinity).domain).toEqual([0, 1]);
  });

  it("count ≤ 0 이어도 눈금이 최소 2개는 나온다", () => {
    expect(niceTicks(0, 100, 0).ticks.length).toBeGreaterThanOrEqual(2);
  });

  it("모든 눈금이 유한하고 domain 안에 있다 (무작위 100케이스)", () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let i = 0; i < 100; i++) {
      const a = (rand() - 0.5) * 10 ** Math.floor(rand() * 6);
      const b = (rand() - 0.5) * 10 ** Math.floor(rand() * 6);
      const { domain, ticks } = niceTicks(Math.min(a, b), Math.max(a, b), 5);
      expect(Number.isFinite(domain[0])).toBe(true);
      expect(Number.isFinite(domain[1])).toBe(true);
      expect(ticks.length).toBeGreaterThan(0);
      for (const t of ticks) {
        expect(Number.isFinite(t)).toBe(true);
        expect(t).toBeGreaterThanOrEqual(domain[0] - 1e-6);
        expect(t).toBeLessThanOrEqual(domain[1] + 1e-6);
      }
    }
  });
});

describe("보조 함수", () => {
  it("toFiniteNumber — 숫자 문자열은 받고 나머지는 null", () => {
    expect(toFiniteNumber(3)).toBe(3);
    expect(toFiniteNumber("4.5")).toBe(4.5);
    expect(toFiniteNumber("")).toBeNull();
    expect(toFiniteNumber("abc")).toBeNull();
    expect(toFiniteNumber(null)).toBeNull();
    expect(toFiniteNumber(NaN)).toBeNull();
  });

  it("formatTick — locale 무관 en-US 고정 (두 consumer 문자열 동일)", () => {
    expect(formatTick(1234.5)).toBe("1,234.5");
    expect(formatTick(0)).toBe("0");
    expect(formatTick(NaN)).toBe("");
  });

  it("r2 — 소수 2자리 고정", () => {
    expect(r2(1 / 3)).toBe(0.33);
    expect(r2(10)).toBe(10);
  });

  it("approxTextWidth — 길이·폰트에 비례", () => {
    expect(approxTextWidth("", 12)).toBe(0);
    expect(approxTextWidth("abcd", 10)).toBe(22);
  });
});

// 값 라벨 자리 (판독 2026-11-30) — 라벨 폭이 범위와 꼭 같으면 가운데로 민다 (`<=` 로 비교해 가운데를 그대로 둬
//   양끝이 잘렸다). 폭 상한은 이모지 (글자 묶음 하나) 를 넓게 센다 — 코드 포인트마다 0.65em 으로 세 넘쳤다.
describe("값 라벨 자리 — clampLabelCenter · labelWidthUpper", () => {
  it("라벨 폭이 범위와 꼭 같으면 범위 가운데", () => {
    expect(clampLabelCenter(10, "월요일", 11, 50, 83, 33)).toBe(66.5);
    expect(clampLabelCenter(200, "월요일", 11, 50, 83, 33)).toBe(66.5);
  });

  it("라벨이 범위보다 넓으면 그대로 (호출자가 그리지 않는다)", () => {
    expect(clampLabelCenter(10, "월요일", 11, 50, 80, 33)).toBe(10);
  });

  it("이모지 · 조합 이모지는 글자 묶음 하나가 넓은 글자 (≥ 1.3em — 실측 1.31em)", () => {
    expect(labelWidthUpper("😀", 10)).toBeGreaterThanOrEqual(13);
    // 가족 이모지 (ZWJ 조합 — 코드 포인트 7) 도 한 묶음 — 묶음 폭은 하나 몫.
    const family = "👨‍👩‍👧‍👦";
    expect(labelWidthUpper(family, 10)).toBeGreaterThanOrEqual(13);
    expect(labelWidthUpper(family, 10)).toBeLessThan(20);
    expect(labelWidthUpper("A😀", 10)).toBeGreaterThanOrEqual(19.5);
    // 키캡 이모지 (숫자 + U+FE0F + U+20E3) · 이모지 표시 선택자가 붙은 글자도 이모지 폭 (판독 2026-11-30).
    expect(labelWidthUpper("1️⃣", 10)).toBeGreaterThanOrEqual(13);
    expect(labelWidthUpper("#️⃣", 10)).toBeGreaterThanOrEqual(13);
    expect(labelWidthUpper("❤️", 10)).toBeGreaterThanOrEqual(13);
    // 숫자 · 기호 자체는 그대로 (이모지 속성이 있어도 글자 표시).
    expect(labelWidthUpper("1#", 10)).toBe(13);
  });
});
