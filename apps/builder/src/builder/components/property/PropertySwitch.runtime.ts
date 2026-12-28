import type React from "react";

export interface PropertySwitchProps {
  label: string;
  /** `false` — 라벨이 사용자가 지은 이름 (필드 · 페이지 · 계열) 이라 그대로 보인다. */
  translateLabel?: boolean;
  isSelected: boolean;
  onChange: (isSelected: boolean) => void;
  /**
   * 칸 안 앞 표시 — 스위치가 켜고 끄는 대상 (Search & sharing 의 검색 · sitemap, 사용자 지정 2026-11-10).
   * 대상이 아이콘으로 분명한 칸에만 준다.
   */
  icon?: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
  }>;
  className?: string;
  description?: string; // Optional description (not displayed)
  /**
   * `legend` (기본, 필드 위 18 행 + 28 상자) / `inline` — 라벨 왼쪽 · 스위치 오른쪽 한 행 28,
   * 상자 없음 (「Disabled ─────── ●」). 접근 이름은 aria-label 그대로.
   */
  labelMode?: "legend" | "inline";
}

/** 값 비교 memo 는 그대로, 호출은 최신 콜백으로 (`withLatestCallbacks`). */
