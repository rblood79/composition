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

import { type ReactNode } from "react";

import { ChartWindowTrack } from "./windowTrack.components";
import { type ChartWindowTrackProps } from "./windowTrack.base";

// 공개 경로 `@composition/shared/components/chart/windowTrack.runtime` 의 export 를 유지한다 — 선언은
// windowTrack.base.ts 로 옮겼다 (components 와의 순환을 끊으려고).
export {
  CHART_WINDOW_TRACK_LABEL,
  CHART_WINDOW_THUMB_LABELS,
  type ChartWindowTrackProps,
} from "./windowTrack.base";

export type RenderChartWindowTrack = (
  props: ChartWindowTrackProps,
) => ReactNode;

// (컴포넌트가 아니라 render 함수다 — 상수를 base 로 옮긴 뒤 이 파일의 export 가 이것뿐이라 규칙이 컴포넌트 파일로 본다.)
// eslint-disable-next-line react-refresh/only-export-components
export const renderChartWindowTrack: RenderChartWindowTrack = (props) => (
  <ChartWindowTrack {...props} />
);
