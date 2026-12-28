import React from "react";

import "./PropertyInput.css";

export interface PropertyInputProps {
  label?: string;
  /** `false` — 라벨이 사용자가 지은 이름 (필드 · 페이지 · 계열) 이라 그대로 보인다. */
  translateLabel?: boolean;
  value: string | number;
  /**
   * A caller whose write can be refused returns that write's answer: `false` puts the field back
   * to `value` (otherwise the refused text stays shown while the document keeps the old one).
   */
  onChange: (value: string) => unknown;
  type?: "text" | "number" | "color";
  icon?: React.ComponentType<{
    color?: string;
    size?: number;
    strokeWidth?: number;
  }>;
  /** A getter is evaluated only while the local draft is empty. */
  placeholder?: string | (() => string);
  /** Updates of a lazy hint's source; subscribed only while its hint is visible. */
  subscribePlaceholder?: (notify: () => void) => () => void;
  className?: string;
  multiline?: boolean; // New prop for multiline input
  min?: string | number; // 최소값
  max?: string | number; // 최대값
  disabled?: boolean; // Disable input (read-only)
  description?: string; // Optional description (not displayed)
  /**
   * ADR-214 Phase 3 — `{{` 자동완성 후보 (가시성 사슬의 변수 이름). 캐럿 앞이 `{{ 접두` 이면
   * 목록을 보여 주고 Enter/클릭으로 `{{ name }}` 을 넣는다. 미지정이면 종전 입력.
   */
  stateNames?: readonly string[];
  /** `suffix` — legend·아이콘 없이 라벨을 상자 안 우측 (10 mono caps) 으로. */
  labelMode?: "legend" | "suffix";
  suffixLabel?: string;
  /** 컨트롤 아래 필드 상태 문구 (`<span slot="description">` — `PropertySelect.afterControl` 과 같은 자리). */
  afterControl?: React.ReactNode;
  /** 값이 거부됐다 — 그 까닭을 적은 문구의 id. 입력이 오류로 표시되고 (테두리) 문구가 설명이 된다. */
  errorId?: string;
  /** 같은 컨트롤 박스 안 입력 왼쪽의 보조 컨트롤 (색 견본 버튼). */
  startControl?: React.ReactNode;
  /** 같은 컨트롤 박스 안 입력 오른쪽의 보조 컨트롤 (단위·타입 선택 등). */
  endControl?: React.ReactNode;
}

export const STATE_TRIGGER = /\{\{\s*([A-Za-z_$][\w$]*)?$/;

/** 값 비교 memo 는 그대로, 호출은 최신 콜백으로 (`withLatestCallbacks`). */
