/**
 * useSectionCollapse - 섹션 접기/펴기 상태 관리 훅
 *
 * 모든 패널의 `Section` · `SectionSplitStack` · `SectionGroupToggleButton` 이 읽는 패널 공용
 * store (2026-10-28 `panels/styles/hooks/` 에서 이동). persist 키 `styles-panel-collapse` 는
 * 사용자 접힘 상태의 저장 키라 이름을 바꾸지 않는다.
 *
 * Zustand + persist로 localStorage에 저장
 * 키보드 단축키:
 * - Alt/Option + S: 전체 펼침/접기
 * - Alt/Option + Shift + S: Focus Mode 토글
 */

import { useCallback } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * 처음부터 접혀 있는 절 — Position (Layout 탭): static 요소에서 Left/Top 은 비활성이라
 * 펼칠 이유가 없고, position 이 absolute 가 되면 TransformSection 이 펼친다 (panel-ui 01,
 * 2026-09-14). 저장된 상태가 있는 사용자에게도 한 번은 적용한다 (`defaultsApplied`).
 */
export const DEFAULT_COLLAPSED_SECTION_IDS: readonly string[] = [
  "position",
  // Chart 속성 패널 7묶음 — 처음엔 「차트」 · 「데이터」 만 펼친다 (사용자 승인 2026-12-11).
  "chartLabels",
  "chartAxis",
  "chartColor",
  "chartReference",
  "chartBehavior",
];

/**
 * 구 persisted section id → 현행 id (ADR-225 HC6). Navigator 의 재사용 레이아웃 섹션이
 * `navigator-frames` / `navigator-frame-layers` 로 저장돼 있던 사용자를 한 번 승계한다.
 * hydration 에서 구 id 를 **지우고** 신 id 를 넣으므로 다음 persist 에는 구 id 가 남지 않는다 —
 * 그래야 승계 뒤 펼친 섹션이 reload 마다 다시 접히지 않는다.
 */
export const LEGACY_SECTION_ID_MAP: Readonly<Record<string, string>> = {
  "navigator-frames": "navigator-layouts",
  "navigator-frame-layers": "navigator-layout-layers",
};

/** 구 id 를 신 id 로 치환한 집합. old/new 가 함께 있어도 new 하나만 남는다. */
export function migrateLegacySectionIds(ids: Iterable<string>): Set<string> {
  const next = new Set<string>();
  for (const id of ids) {
    next.add(LEGACY_SECTION_ID_MAP[id] ?? id);
  }
  return next;
}

/** `activeFocusSection` 도 같은 mapping — 구 id 면 신 id, 아니면 그대로. */
export function migrateLegacySectionId(id: string | null): string | null {
  if (id === null) return null;
  return LEGACY_SECTION_ID_MAP[id] ?? id;
}

/**
 * ⌥⇧E 전체 토글 대상 — Styles 탭이 그리는 절 전부 (탭 순서대로). Design 격자 보기의 절
 * (`grid-columns` · `grid-rows`) 은 Styles 탭이 아니라 넣지 않는다 — 넣으면 Styles 탭의 토글이
 * 보이지 않는 그 절까지 접는다. 목록 ↔ 실제 절 id 대조: `styleSectionIds.static.test.ts`.
 * 「전부 접힘」 판정은 이 id 집합으로 한다 — 접힌 개수로 세면 다른 패널의 접힌 절 때문에 영원히
 * 거짓이 되어 다시 펼칠 수 없었다.
 */
export const STYLE_PANEL_SECTION_IDS: readonly string[] = [
  "layout",
  "transform",
  "position",
  "fill",
  "border",
  "effect",
  "class-name",
  "typography",
  "responsive",
  "responsive-overrides",
];

/**
 * Section 이 실제로 그리는 접힘 판정 — Focus Mode 면 활성 섹션 외 전부 접힘, 아니면 저장 집합.
 * Section 과 분할 컨테이너(SectionSplitStack) 가 같은 규칙을 읽는다.
 */
export function isSectionCollapsedInState(
  state: Pick<
    SectionCollapseState,
    "collapsedSections" | "focusMode" | "activeFocusSection"
  >,
  sectionId: string,
): boolean {
  if (state.focusMode) return state.activeFocusSection !== sectionId;
  return state.collapsedSections.has(sectionId);
}

/**
 * 섹션 그룹이 전부 접혀 있는가 (일반 모드 기준 — `collapsedSections` 만 본다).
 * Focus Mode 는 Section 이 그릴 때 덮어쓰는 표시 규칙이지 저장 상태가 아니므로 여기서 다루지 않는다.
 * 빈 그룹은 "전부 접힘" 이 아니다 (토글 버튼이 펼침 상태로 보여야 한다).
 */
export function areAllSectionsCollapsed(
  collapsedSections: ReadonlySet<string>,
  sectionIds: readonly string[],
): boolean {
  if (sectionIds.length === 0) return false;
  return sectionIds.every((id) => collapsedSections.has(id));
}

interface SectionCollapseState {
  // State
  collapsedSections: Set<string>;
  focusMode: boolean; // Focus Mode: 한 번에 한 섹션만 펼침
  activeFocusSection: string | null; // Focus Mode에서 현재 활성 섹션

  // Actions
  toggleSection: (sectionId: string) => void;
  isCollapsed: (sectionId: string) => boolean;
  expandSections: (sectionIds: string[]) => void;
  expandAll: () => void;
  collapseAll: (sectionIds?: readonly string[]) => void;
  /** 그룹이 전부 접혀 있으면 그 그룹만 펼치고, 아니면 그 그룹만 접는다 (다른 패널 id 불변). */
  toggleSectionGroup: (sectionIds: readonly string[]) => void;
  toggleFocusMode: () => void;
  setFocusSection: (sectionId: string) => void;
}

export const useSectionCollapse = create<SectionCollapseState>()(
  persist(
    (set, get) => ({
      // Initial state: all sections expanded — except DEFAULT_COLLAPSED_SECTION_IDS
      collapsedSections: new Set<string>(DEFAULT_COLLAPSED_SECTION_IDS),
      focusMode: false,
      activeFocusSection: null,

      // Toggle a single section
      toggleSection: (sectionId: string) =>
        set((state) => {
          if (state.focusMode) {
            // Focus Mode: 클릭한 섹션으로 전환
            return { activeFocusSection: sectionId };
          } else {
            // Normal Mode: 토글
            const newSet = new Set(state.collapsedSections);
            if (newSet.has(sectionId)) {
              newSet.delete(sectionId);
            } else {
              newSet.add(sectionId);
            }
            return { collapsedSections: newSet };
          }
        }),

      // Check if a section is collapsed
      isCollapsed: (sectionId: string) => {
        const state = get();
        if (state.focusMode) {
          // Focus Mode: activeFocusSection이 아니면 접힘
          return state.activeFocusSection !== sectionId;
        } else {
          // Normal Mode: collapsedSections에 있으면 접힘
          return state.collapsedSections.has(sectionId);
        }
      },

      // Expand specific sections (remove from collapsed set)
      expandSections: (sectionIds: string[]) =>
        set((state) => {
          const newSet = new Set(state.collapsedSections);
          sectionIds.forEach((id) => newSet.delete(id));
          return { collapsedSections: newSet };
        }),

      // Expand all sections
      expandAll: () => set({ collapsedSections: new Set() }),

      // Collapse all sections (specific IDs or default style panel sections)
      collapseAll: (sectionIds?: readonly string[]) =>
        set((state) => ({
          collapsedSections: new Set([
            ...state.collapsedSections,
            ...(sectionIds ?? STYLE_PANEL_SECTION_IDS),
          ]),
        })),

      // Toggle a section group as a whole — 그룹 밖 id 는 건드리지 않는다
      toggleSectionGroup: (sectionIds: readonly string[]) =>
        set((state) => {
          const newSet = new Set(state.collapsedSections);
          if (areAllSectionsCollapsed(state.collapsedSections, sectionIds)) {
            sectionIds.forEach((id) => newSet.delete(id));
          } else {
            sectionIds.forEach((id) => newSet.add(id));
          }
          return { collapsedSections: newSet };
        }),

      // Toggle Focus Mode
      toggleFocusMode: () =>
        set((state) => {
          const newFocusMode = !state.focusMode;
          return {
            focusMode: newFocusMode,
            // Focus Mode 활성화 시 첫 번째 섹션만 펼침
            activeFocusSection: newFocusMode ? "transform" : null,
          };
        }),

      // Set active focus section
      setFocusSection: (sectionId: string) =>
        set((state) => {
          if (!state.focusMode) return state;
          return { activeFocusSection: sectionId };
        }),
    }),
    {
      name: "styles-panel-collapse", // localStorage key (저장 호환 — 이름 유지)
      // Custom serialization for Set
      partialize: (state) => ({
        collapsedSections: Array.from(state.collapsedSections),
        focusMode: state.focusMode,
        activeFocusSection: state.activeFocusSection,
        defaultsApplied: Array.from(DEFAULT_COLLAPSED_SECTION_IDS),
      }),
      merge: (
        persistedState: unknown,
        currentState: SectionCollapseState,
      ): SectionCollapseState => {
        const stored = persistedState as Partial<{
          collapsedSections: string[];
          focusMode: boolean;
          activeFocusSection: string | null;
          defaultsApplied: string[];
        }>;
        // 아직 적용한 적 없는 기본 접힘 절은 저장 상태 위에 한 번 더한다
        const applied = new Set(stored?.defaultsApplied ?? []);
        const pendingDefaults = DEFAULT_COLLAPSED_SECTION_IDS.filter(
          (id) => !applied.has(id),
        );

        return {
          ...currentState,
          collapsedSections: migrateLegacySectionIds([
            ...(stored?.collapsedSections || []),
            ...pendingDefaults,
          ]),
          focusMode: stored?.focusMode || false,
          activeFocusSection: migrateLegacySectionId(
            stored?.activeFocusSection || null,
          ),
        };
      },
    },
  ),
);

/**
 * 섹션 그룹 전체 접기/펼치기 — 패널 헤더 토글 버튼과 단축키가 공유하는 단일 판정.
 * `allCollapsed` 는 primitive boolean 구독이라 그룹 밖 섹션 토글에는 리렌더하지 않는다.
 */
export function useSectionGroupToggle(sectionIds: readonly string[]): {
  allCollapsed: boolean;
  toggle: () => void;
} {
  const allCollapsed = useSectionCollapse((s) =>
    areAllSectionsCollapsed(s.collapsedSections, sectionIds),
  );
  const toggleSectionGroup = useSectionCollapse((s) => s.toggleSectionGroup);
  const toggle = useCallback(
    () => toggleSectionGroup(sectionIds),
    [sectionIds, toggleSectionGroup],
  );
  return { allCollapsed, toggle };
}
