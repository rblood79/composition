// windowTrack.runtime.tsx 와 windowTrack.components.tsx 가 같이 쓰는 선언 — 두 파일이 서로를 import 하는 순환을
// 끊으려고 runtime 에서 옮겼다 (이 파일은 둘 중 어느 쪽도 값으로 import 하지 않는다).
import type { Rect } from "@composition/rendering";

export const CHART_WINDOW_TRACK_LABEL = "Visible range";

export const CHART_WINDOW_THUMB_LABELS = ["Range start", "Range end"];

export interface ChartWindowTrackProps {
  track: Rect;
  start: number;
  /** 끝 (exclusive) */
  end: number;
  /** 범주 수 — Slider `maxValue` */
  n: number;
  /**
   * 창 변경 (clamp 전 값). 최소 창 위반은 모델이 §2.3 규약 (`end = start + min(fitEff, n)`, n 에서
   * 부족하면 start 축소) 으로 맞춘다 — 시작 thumb 을 최소 창에서 오른쪽으로 밀면 창이 통째로
   * 밀리고 (211 의 화살표 1 슬롯 그대로), 끝 thumb 은 최소보다 좁아지지 않는다.
   */
  onChange: (start: number, end: number) => void;
}
