/**
 * 고친 버그를 속성으로 — Styles 칸의 단위 변경 (PropertyUnitInput).
 *
 * - eac1aff80: 단위 변경 (▾ 메뉴) 만 칸 글자를 `parseFloat` 로 읽어, 토큰 칸 (글자 = 단계 이름 「M」)
 *   의 단위를 % 로 바꾸면 12% 가 아니라 기본값 100% 가 저장됐다. → 칸이 무엇을 보이든 (토큰 단계 ·
 *   px · % 숫자) 단위를 바꾸면 보이던 숫자에 새 단위를 붙여 저장한다.
 */
import { resolveToken } from "@composition/rendering";
import { cleanup, fireEvent, render } from "@testing-library/react";
import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NodeId } from "../../../../../../packages/shared/src/catalog/document/types";
import { PropertyUnitInput } from "../../components/property/PropertyUnitInput";
import { PropertySelectionContext } from "../../components/property/propertySelection";
import { SPACING_PRESET_OPTIONS } from "../../components/property/propertyUnitPresets";

afterEach(cleanup);

const BOX = "project:node:box" as NodeId;
const STEPS = ["xs", "sm", "md", "lg", "xl"] as const;

type Start =
  | { kind: "token"; step: (typeof STEPS)[number] }
  | { kind: "px" | "%"; n: number };

const start: fc.Arbitrary<Start> = fc.oneof(
  fc.constantFrom(...STEPS).map((step) => ({ kind: "token" as const, step })),
  fc.record({
    kind: fc.constantFrom("px" as const, "%" as const),
    n: fc.integer({ min: 1, max: 400 }),
  }),
);

const shown = (s: Start): number =>
  s.kind === "token"
    ? Number(resolveToken(`{spacing.${s.step}}` as never))
    : s.n;

describe("unit change keeps the shown number — eac1aff80", () => {
  it("token step · px · % → the other unit", () => {
    fc.assert(
      fc.property(start, fc.constantFrom("px", "%"), (from, to) => {
        fc.pre(from.kind !== to);
        const onChange = vi.fn();
        const view = render(
          <PropertySelectionContext.Provider
            value={{ useSelectedId: () => BOX, readSelectedId: () => BOX }}
          >
            <PropertyUnitInput
              label="Left"
              labelMode="icon"
              value={
                from.kind === "token"
                  ? SPACING_PRESET_OPTIONS.find((o) => o.id === from.step)!
                      .value
                  : `${from.n}${from.kind}`
              }
              units={["px", "%"]}
              presets={SPACING_PRESET_OPTIONS}
              presetUnits
              onChange={onChange}
            />
          </PropertySelectionContext.Provider>,
        );
        try {
          fireEvent.click(view.getAllByRole("button")[0]!);
          fireEvent.click(view.getByRole("option", { name: to }));
          expect(onChange).toHaveBeenLastCalledWith(`${shown(from)}${to}`);
        } finally {
          view.unmount();
        }
      }),
      { numRuns: 60 },
    );
  });
});
