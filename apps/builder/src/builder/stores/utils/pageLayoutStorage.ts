import { safeStorage } from "./safeStorage";
/**
 * Settings 의 Page layout (배치 방향) · Page gap 의 localStorage 전용 저장.
 *
 * 이 저장소에는 방향과 간격만 둔다. 실제 좌표는 공용 `pagePlacement.ts`에서
 * 페이지 순서와 프레임 크기, 배치 설정을 입력으로 계산한다 (ADR-232).
 *
 * 모든 접근은 try/catch — 사설 창·저장소 차단·파싱 실패는 기본값으로 흡수한다.
 */

import {
  normalizePageLayoutDirection,
  type PageLayoutDirection,
} from "../canvasSettings";
import { PAGE_STACK_GAP } from "../../workspace/canvas/pageLayoutConstants";

export interface PageLayoutSettings {
  direction: PageLayoutDirection;
  /** 페이지 사이 간격 (world px, ≥ 0) */
  gap: number;
}

export const PAGE_LAYOUT_STORAGE_KEY = "composition.pageLayout.v1";

export const DEFAULT_PAGE_LAYOUT_SETTINGS: PageLayoutSettings = {
  direction: "auto",
  gap: PAGE_STACK_GAP,
};

/** 느슨한 입력을 스키마에 맞춰 정규화 — 필드 단위로 기본값 대체 */
export function normalizePageLayoutSettings(
  input: unknown,
): PageLayoutSettings {
  if (typeof input !== "object" || input === null) {
    return { ...DEFAULT_PAGE_LAYOUT_SETTINGS };
  }
  const raw = input as Record<string, unknown>;
  const gap = raw.gap;
  return {
    direction:
      typeof raw.direction === "string"
        ? normalizePageLayoutDirection(raw.direction)
        : DEFAULT_PAGE_LAYOUT_SETTINGS.direction,
    gap:
      typeof gap === "number" && Number.isFinite(gap) && gap >= 0
        ? gap
        : DEFAULT_PAGE_LAYOUT_SETTINGS.gap,
  };
}

export function readPageLayoutSettings(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): PageLayoutSettings {
  if (!storage) return { ...DEFAULT_PAGE_LAYOUT_SETTINGS };
  try {
    const raw = storage.getItem(PAGE_LAYOUT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PAGE_LAYOUT_SETTINGS };
    return normalizePageLayoutSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PAGE_LAYOUT_SETTINGS };
  }
}

export function writePageLayoutSettings(
  settings: PageLayoutSettings,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(PAGE_LAYOUT_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
