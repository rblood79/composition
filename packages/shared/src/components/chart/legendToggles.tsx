/**
 * ADR-327 Phase 4 — 범례 토글 (`legendToggle`). 범례 항목마다 RAC `ToggleButton` 하나를 그 항목의 자리 (`LegendItem.hit`)
 * 에 겹쳐 놓는다 — 범례의 모양은 SVG (scene 의 `LegendScene` — Canvas 와 같은 mark) 가 그대로 그리고, 버튼은 투명하다
 * (SVG 안에는 `<button>` 을 둘 수 없다). 버튼은 그림 영역 listbox 밖의 형제다 (listbox 의 자식은 option 뿐).
 *
 * - 눌림 (`isSelected`) = 그 항목이 **보인다** (Recharts 범례의 active 와 같은 뜻 — 누르면 숨는다). 이름 = 범례 글자.
 * - identity 가 없는 항목 (「기타」 묶음 · 값 열 범례) 은 버튼을 두지 않는다 (토글 대상 아님).
 * - hover 흐리기: 버튼이 포인터를 받으므로 SVG 항목의 `:hover` 대신 버튼에 같은 색 번호 (`data-chart-legend-key`) 를
 *   달고 범위 (`data-chart-legend-scope`) 의 규칙이 읽는다 (`ChartLegendFocusStyle`).
 */
import type { PointerEvent } from "react";
import { ToggleButton } from "react-aria-components";
import type { LegendScene } from "@composition/rendering";
import { legendFocusKeys, noteLegendScopePointerType } from "./svgDecorations";

/** 범례 토글의 실행 값 — 지금 숨긴 항목과 바꾸는 함수 (Chart 의 `hiddenSeries` 상태). */
export interface ChartLegendToggle {
  hidden: readonly string[];
  onChange: (next: string[]) => void;
}

export function ChartLegendToggles({
  legend,
  toggle,
}: {
  legend: LegendScene | null | undefined;
  toggle: ChartLegendToggle | undefined;
}) {
  if (!toggle || !legend) return null;
  const items = legend.items.filter((item) => item.id !== undefined);
  if (items.length === 0) return null;
  const hidden = new Set(toggle.hidden);
  const focusKeys = legendFocusKeys(legend);
  return (
    <div
      data-chart-legend-toggles=""
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: 0,
        height: 0,
        zIndex: 3,
      }}
    >
      {items.map((item) => {
        const id = item.id!;
        const focus = focusKeys.includes(item.seriesIndex);
        return (
          <ToggleButton
            key={id}
            data-chart-legend-toggle=""
            {...(focus ? { "data-chart-legend-key": item.seriesIndex } : {})}
            aria-label={item.label}
            isSelected={!hidden.has(id)}
            onChange={(shown) =>
              toggle.onChange(
                shown
                  ? toggle.hidden.filter((key) => key !== id)
                  : [...toggle.hidden.filter((key) => key !== id), id],
              )
            }
            onPointerEnter={noteToggle}
            onPointerDown={noteToggle}
            onPointerMove={noteToggle}
            style={({ isFocusVisible }) => ({
              position: "absolute",
              left: item.hit.x,
              top: item.hit.y,
              width: item.hit.w,
              height: item.hit.h,
              margin: 0,
              padding: 0,
              border: 0,
              borderRadius: 2,
              background: "transparent",
              cursor: "pointer",
              outline: isFocusVisible
                ? "2px solid var(--focus-ring-color, Highlight)"
                : "none",
              outlineOffset: 1,
            })}
          />
        );
      })}
    </div>
  );
}

function noteToggle(event: PointerEvent<Element>): void {
  noteLegendScopePointerType(event.currentTarget, event.pointerType);
}
