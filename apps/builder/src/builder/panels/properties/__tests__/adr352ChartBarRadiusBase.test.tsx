/**
 * ADR-352 Phase 1 (사용자 결정 2026-12-25 「막대 모서리 = theme 의 round 값 연동」) — 패널의 「Bar Radius」 칸.
 *
 * 값이 없는 막대는 활성 rule 의 radius 토큰으로 그려진다 (`chartBarStyle`). 칸의 기준값도 같은 값이어야 한다 — 0 으로
 * 두면 둥근 막대를 고른 화면에 「0」 이 뜨고, 그 0 을 눌러 확정하면 직각이 저장된다 (live 2026-12-25).
 */
import { cleanup, render } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "@/i18n";
import { ChartBarCornerFields, ChartBarRadiusField } from "../ChartBarCorners";
import {
  FieldValueSourceContext,
  type FieldValueSource,
} from "../generic/fieldValueSource";

afterEach(cleanup);

const source = (values: Record<string, unknown>): FieldValueSource => ({
  useVariableNames: () => [],
  useValue: (_id, _origin, key, base) => (key in values ? values[key] : base),
  useValuesSnapshot: (_id, _origin, keys, bases) =>
    JSON.stringify(
      keys.map((key, i) => (key in values ? values[key] : bases[i])),
    ),
});
const draw = (node: ReactElement, values: Record<string, unknown> = {}) =>
  render(node, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <I18nProvider>
        <FieldValueSourceContext.Provider value={source(values)}>
          {children}
        </FieldValueSourceContext.Provider>
      </I18nProvider>
    ),
  });
const inputs = (view: ReturnType<typeof render>) =>
  [...view.container.querySelectorAll("input")].map((input) => input.value);

describe("ADR-352 막대 모서리 칸의 기준값", () => {
  const field = (baseValue: unknown) => (
    <ChartBarRadiusField
      elementId="el-1"
      baseValue={baseValue}
      label="Bar Radius"
      presets={[]}
      onPatch={vi.fn()}
      onPreview={vi.fn()}
    />
  );

  it("값이 없으면 계약의 기준값 (rule 의 radius 토큰을 푼 px) 을 보인다", () => {
    expect(inputs(draw(field(4)))).toEqual(["4"]);
    cleanup();
    // 테마의 모서리 단계가 바뀌면 기준값이 따라온다 (xl = 8, none = 0).
    expect(inputs(draw(field(8)))).toEqual(["8"]);
    cleanup();
    expect(inputs(draw(field(0)))).toEqual(["0"]);
  });

  it("값을 쓴 막대는 그 값이다 — 0 도", () => {
    expect(inputs(draw(field(4), { barRadius: 0 }))).toEqual(["0"]);
    cleanup();
    expect(inputs(draw(field(4), { barRadius: 12 }))).toEqual(["12"]);
  });

  it("네 방향 칸 — 쓰지 않은 방향은 기준값으로 채워 보인다 (그려지는 모서리와 같다)", () => {
    const view = draw(
      <ChartBarCornerFields
        elementId="el-1"
        baseValue={4}
        open
        onPatch={vi.fn()}
      />,
      { barRadiusTopLeft: 9 },
    );
    expect(inputs(view).map((value) => Number.parseFloat(value))).toEqual([
      9, 4, 4, 4,
    ]);
  });
});
