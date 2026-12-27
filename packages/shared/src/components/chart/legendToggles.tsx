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
import { useRef, type PointerEvent } from "react";
import {
  Button,
  Dialog,
  DialogTrigger,
  Popover,
  ToggleButton,
} from "react-aria-components";
import {
  LEGEND_SWATCH_H,
  LEGEND_SWATCH_W,
  LEGEND_LABEL_GAP,
  legendItemKey,
  type LegendScene,
} from "@composition/rendering";
import { useComponentStrings } from "../../i18n";
import {
  legendFocusKeys,
  noteLegendScopePointerType,
  paintVar,
  seriesVar,
} from "./svgDecorations";

export interface ChartLegendToggle {
  hidden: readonly string[];
  onChange: (next: string[]) => void;
}

type LegendOverflow = NonNullable<LegendScene["overflow"]>;

/** RAC의 기본 최소 크기가 SVG의 hit 영역을 넓히지 않게 한다. */
export function hitStyle(hit: LegendOverflow["hit"], focused: boolean) {
  return {
    position: "absolute" as const,
    left: hit.x,
    top: hit.y,
    width: hit.w,
    height: hit.h,
    minWidth: 0,
    minHeight: 0,
    margin: 0,
    padding: 0,
    border: 0,
    borderRadius: 2,
    background: "transparent",
    cursor: "pointer",
    outline: focused ? "2px solid var(--focus-ring-color, Highlight)" : "none",
    outlineOffset: 1,
  };
}

function changeVisibility(toggle: ChartLegendToggle, id: string) {
  return (shown: boolean) => {
    const next = toggle.hidden.filter((key) => key !== id);
    if (!shown) next.push(id);
    toggle.onChange(next);
  };
}

function LegendMore({
  more,
  toggle,
}: {
  more: LegendOverflow;
  toggle?: ChartLegendToggle;
}) {
  const strings = useComponentStrings();
  const label = strings("chartLegendMore", { count: more.entries.length });
  const trigger = useRef<HTMLButtonElement>(null);
  const hidden = new Set(toggle?.hidden);
  return (
    <DialogTrigger>
      <Button
        ref={trigger}
        data-chart-legend-more=""
        aria-label={label}
        style={({ isFocusVisible }) => hitStyle(more.hit, isFocusVisible)}
      />
      <Popover
        style={{
          width: "max-content",
          maxWidth: "calc(100vw - 32px)",
          overflow: "auto",
        }}
      >
        <Dialog
          aria-label={label}
          className="chart-legend-list"
          style={{
            display: "grid",
            gap: 4,
            maxHeight: "50vh",
            overflow: "auto",
            color: "var(--fg)",
          }}
          ref={(node) => {
            // Popover는 포털에 있다. 차트에 적용된 모노 팔레트와 사용자 색을 그대로 전달한다.
            if (!node || !trigger.current) return;
            const style = getComputedStyle(trigger.current);
            for (const name of style)
              if (name.startsWith("--chart-"))
                node.style.setProperty(name, style.getPropertyValue(name));
          }}
        >
          {() =>
            more.entries.map((entry, index) => {
              const content = (
                <>
                  <span
                    style={{
                      flex: "none",
                      width: LEGEND_SWATCH_W,
                      height: LEGEND_SWATCH_H,
                      background: entry.fillPaint
                        ? paintVar(entry.fillPaint)
                        : seriesVar(entry.colorIndex),
                    }}
                  />
                  {entry.label}
                  {entry.value ? (
                    <span style={{ marginInlineStart: "auto" }}>
                      {entry.value}
                    </span>
                  ) : null}
                </>
              );
              const style = {
                display: "flex",
                alignItems: "center",
                gap: LEGEND_LABEL_GAP,
                textAlign: "start" as const,
                overflowWrap: "anywhere" as const,
                padding: 6,
              };
              return toggle && entry.id !== undefined ? (
                <ToggleButton
                  key={entry.id}
                  aria-label={entry.label}
                  isSelected={!hidden.has(entry.id)}
                  onChange={changeVisibility(toggle, entry.id)}
                  style={({ isSelected }) => ({
                    ...style,
                    justifyContent: "start",
                    width: "100%",
                    textDecoration: isSelected ? "none" : "line-through",
                  })}
                >
                  {content}
                </ToggleButton>
              ) : (
                <div key={index} style={style}>
                  {content}
                </div>
              );
            })
          }
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

export function ChartLegendToggles({
  legend,
  toggle,
}: {
  legend: LegendScene | null | undefined;
  toggle: ChartLegendToggle | undefined;
}) {
  if (!legend || (!toggle && !legend.overflow)) return null;
  const hidden = new Set(toggle?.hidden);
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
      {toggle &&
        legend.items.map((item) => {
          if (item.id === undefined) return null;
          const own = legendItemKey(item);
          const focus = own !== undefined && focusKeys.includes(own);
          return (
            <ToggleButton
              key={item.id}
              data-chart-legend-toggle=""
              {...(focus ? { "data-chart-legend-key": own } : {})}
              aria-label={item.label}
              isSelected={!hidden.has(item.id)}
              onChange={changeVisibility(toggle, item.id)}
              onPointerEnter={noteToggle}
              onPointerDown={noteToggle}
              onPointerMove={noteToggle}
              style={({ isFocusVisible }) => hitStyle(item.hit, isFocusVisible)}
            />
          );
        })}
      {legend.overflow && <LegendMore more={legend.overflow} toggle={toggle} />}
    </div>
  );
}

export function noteToggle(event: PointerEvent<Element>): void {
  noteLegendScopePointerType(event.currentTarget, event.pointerType);
}
