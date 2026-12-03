/**
 * ADR-330 Phase 0 — 요소 선택 1회의 패널 비용을 세는 카운터 (`docCounters` 의 `panel*` 필드).
 *
 * 프레임 하니스가 부류마다 reset → snapshot 해 `counts.doc` 로 싣고 ratchet 이 등급 A · 필수 키로
 * 판정한다 (R7). 세는 것은 commit 단위다 — layout effect 는 그 컴포넌트가 commit 된 횟수만큼 돈다
 * (render 를 버린 경우는 세지 않는다). dev 빌드 (게이트가 재는 개발 서버) 와 하니스 production 빌드
 * (`VITE_COMPOSITION_HARNESS=1` — 전환 종류별 production 값) 에서만 켜지고, 일반 빌드에서는 hook 이
 * 빈 함수다.
 */
import { useLayoutEffect } from "react";
import { docCounters } from "./docCounters";

type PanelCounter =
  "panelSectionMounts" | "layersPanelRenders" | "actionBarRenders";

// dev · test (vitest 는 NODE_ENV "test") · 하니스 빌드. 일반 production 빌드에서만 꺼진다.
export const PANEL_COUNTERS_ON =
  process.env.NODE_ENV !== "production" ||
  import.meta.env.VITE_COMPOSITION_HARNESS === "1";

const noop = (): void => {};

/** 컴포넌트가 mount 될 때마다 1. */
export const usePanelMountCount: (counter: PanelCounter) => void =
  PANEL_COUNTERS_ON
    ? (counter) => {
        useLayoutEffect(() => {
          docCounters[counter] += 1;
        }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount 만 센다
      }
    : noop;

/** 컴포넌트가 commit 될 때마다 1 (mount 포함). */
export const usePanelCommitCount: (counter: PanelCounter) => void =
  PANEL_COUNTERS_ON
    ? (counter) => {
        useLayoutEffect(() => {
          docCounters[counter] += 1;
        });
      }
    : noop;
