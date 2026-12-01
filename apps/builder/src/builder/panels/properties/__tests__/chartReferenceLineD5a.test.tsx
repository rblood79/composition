/**
 * reaviz 옵션 5단계 D5a (사용자 2026-12-01) — 기준선 행의 두께 칸 (모든 기준선 종류) 과 축 칸 (scatter 만 —
 * x 세로선). 기본값 (두께 1 · 축 y) 은 저장 문서에 남기지 않는다.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ResolvedField } from "@composition/shared";
import { I18nProvider } from "@/i18n";
import { ChartReferenceLineControls } from "../ChartReferenceLineControls";

afterEach(cleanup);

const field = (key: string, currentValue: unknown) =>
  ({
    key,
    currentValue,
    origin: "semantic",
    kind: "value",
    isOverridden: true,
  }) as unknown as ResolvedField;

function mount(chartType: string, lines: unknown[], onPatch = vi.fn()) {
  render(
    <I18nProvider initialLocale="en-US">
      <ChartReferenceLineControls
        fields={[field("chartType", chartType), field("referenceLines", lines)]}
        onPatch={onPatch}
      />
    </I18nProvider>,
  );
  return onPatch;
}

describe("D5a — 기준선 행의 두께 · 축 칸", () => {
  it("bar — 두께 칸 (기본 1) 은 있고 축 칸은 없다", () => {
    mount("bar", [{ value: 10 }]);
    const thickness = screen.getByRole("textbox", { name: "Thickness" });
    expect((thickness as HTMLInputElement).value).toBe("1");
    expect(screen.queryAllByText("Y (value)")).toHaveLength(0);
    // scatter 면 같은 선의 축 칸이 기본 Y 를 보인다 (이 단언이 위 「없음」 의 대조군).
    cleanup();
    mount("scatter", [{ value: 10 }]);
    expect(screen.getAllByText("Y (value)").length).toBeGreaterThan(0);
  });

  it("다른 종류로 바꿔 쉬는 x 선 — 그 행에만 축 칸이 남아 Y 로 되돌릴 수 있다", () => {
    mount("line", [{ value: 3, axis: "x" }, { value: 10 }]);
    expect(screen.getAllByText("X (vertical line)").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("Y (value)")).toHaveLength(0);
  });

  it("scatter — 축 칸이 있고 x 선이면 X 를 보인다", () => {
    mount("scatter", [{ value: 3, axis: "x", thickness: 4 }]);
    expect(
      (screen.getByRole("textbox", { name: "Thickness" }) as HTMLInputElement)
        .value,
    ).toBe("4");
    expect(screen.getByRole("button", { name: /Axis/ }).textContent).toContain(
      "X (vertical line)",
    );
  });
});
