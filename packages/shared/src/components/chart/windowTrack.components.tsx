/**
 * ADR-211 창 트랙 — layout 이 예약한 자리 (플롯 아래) 에 얹는 뷰 상태 Slider.
 *
 * shared RAC `Slider` 를 그대로 쓴다 (변경 0). ADR-216: **thumb 둘** (`value: [start, end]`) ·
 * `0 … n` · step 1 — 화살표 1 슬롯, Home/End 끝, PageUp/Down 은 RAC 기본. 손잡이 = d3
 * `MODE_HANDLE` (한쪽 경계만), 채움 (thumb 사이) 드래그 = d3 `MODE_DRAG` (창 이동, 길이 보존 —
 * `dx` 를 `[−start, n − end]` 로 clamp). thumb 교차는 RAC 가 막고, 최소 창 (`min(fitEff, n)`) 은
 * 모델 (`clampWindowRange`, §2.3 — start 를 지키고 end 를 민다) 이 강제한다.
 *
 * 이 모듈은 `Chart.tsx` (initial 번들) 만 import 한다 — lazy `RechartsChart` 청크가 shared
 * `Slider` 를 직접 import 하면 rolldown 이 Slider·Label·Skeleton 을 initial 과 lazy 가 같이
 * 읽는 별도 청크로 떼어내 gzip 순증 ~2.5 KiB 가 붙는다 (P4 실측). RechartsChart 는 render prop
 * 으로 받는다.
 */

import { useRef, type PointerEvent as ReactPointerEvent } from "react";

import { Slider } from "../Slider";
import {
  CHART_WINDOW_THUMB_LABELS,
  CHART_WINDOW_TRACK_LABEL,
  ChartWindowTrackProps,
} from "./windowTrack.base";

export function ChartWindowTrack({
  track,
  start,
  end,
  n,
  onChange,
}: ChartWindowTrackProps) {
  // 본체 (채움) 드래그 — RAC 트랙의 pointer 처리 (가까운 thumb 이동) 보다 먼저 capture 로 잡는다.
  const drag = useRef<{
    pointerId: number;
    originX: number;
    start: number;
    end: number;
  } | null>(null);
  const slotPx = n > 0 ? track.w / n : 0;
  const onPointerDownCapture = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement | null;
    // (두 손잡이 사이면 막대 위아래도 창을 잡는다 — 그린 막대는 4px 다.)
    const box = event.currentTarget.getBoundingClientRect();
    const slot = ((event.clientX - box.left) / Math.max(1, box.width)) * n;
    if (
      slotPx <= 0 ||
      target?.closest(".react-aria-SliderThumb") ||
      !(
        target?.closest(".react-aria-SliderFill") ||
        (slot > start && slot < end)
      )
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    drag.current = {
      pointerId: event.pointerId,
      originX: event.clientX,
      start,
      end,
    };
    // 합성 pointer (테스트 · 일부 입력기) 는 활성 pointer 가 없어 capture 가 throw 한다 — 드래그 자체는 유지.
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* no active pointer */
    }
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) return;
    const length = state.end - state.start;
    const raw = Math.round((event.clientX - state.originX) / slotPx);
    // d3 MODE_DRAG — dx 를 [−start, n − end] 로 clamp 해 길이를 보존한다.
    const dx = Math.min(Math.max(raw, -state.start), n - state.end);
    const nextStart = state.start + dx;
    if (nextStart !== start) onChange(nextStart, nextStart + length);
  };
  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId !== event.pointerId) return;
    drag.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* no active pointer */
    }
  };
  return (
    <div
      className="chart-window-track-host"
      data-chart-window-start={start}
      data-chart-window-end={end}
      data-chart-window-n={n}
      onPointerDownCapture={onPointerDownCapture}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      style={{
        position: "absolute",
        left: track.x,
        top: track.y,
        width: track.w,
        height: track.h,
      }}
    >
      <Slider
        aria-label={CHART_WINDOW_TRACK_LABEL}
        className="chart-window-track"
        thumbLabels={CHART_WINDOW_THUMB_LABELS}
        minValue={0}
        maxValue={n}
        step={1}
        value={[start, end]}
        onChange={(value) => {
          if (!Array.isArray(value)) return;
          const [s, e] = value;
          if (s !== start || e !== end) onChange(s, e);
        }}
        showValueLabel={false}
        style={{
          width: "100%",
          height: "100%",
          // 라벨·값 행이 없다 — 트랙 한 줄을 예약 높이 가운데에 (thumb 18 이 24 안에 든다).
          gridTemplateAreas: '"track"',
          gridTemplateColumns: "1fr",
          gap: 0,
          alignContent: "center",
        }}
      />
    </div>
  );
}
