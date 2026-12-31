/**
 * LayoutPresetSelector - 레이아웃 프리셋 선택 컴포넌트
 *
 * Phase 6: Layout 프리셋 시스템 메인 컴포넌트
 *
 * 기능:
 * 1. 카테고리별 프리셋 그리드 표시
 * 2. SVG 미리보기 썸네일
 * 3. 적용 방식 — 재배치 (기본, 바로 적용) · 덮어쓰기 · 병합. 다이얼로그는 재배치에서 자리가 없는
 *    Slot 에 내용이 있을 때와 덮어쓰기일 때만 연다
 * 4. 프리셋 적용 (History 단일 엔트리)
 */

import { memo, useCallback, useMemo, useState } from "react";
import {
  Check,
  Columns2,
  Layout,
  LayoutDashboard,
  LayoutGrid,
  LayoutPanelTop,
  List,
  PanelsTopLeft,
  Rows3,
} from "lucide-react";
import { Button } from "@composition/shared/components";
import { PropertySegment } from "../../../../components/property/PropertySegment";
import { PresetPreview } from "./PresetPreview";
import { ExistingSlotDialog } from "./ExistingSlotDialog";
import { derivePreviewAreas } from "./derivePreviewAreas";
import {
  LAYOUT_PRESETS,
  PRESET_CATEGORIES,
  PRESET_ORDER,
} from "./presetDefinitions";
import type {
  ExistingSlotInfo,
  PresetApplyMode,
  PresetLeftoverSlot,
  PreviewArea,
} from "./types";
import type { BreakpointName } from "@composition/shared";
import "./styles.css";
import { iconEditProps } from "../../../../../utils/ui/uiConstants";
import { translateKey, useI18n } from "@/i18n";

/**
 * 아이콘 이름 → 컴포넌트 조회 (ADR-168 P-5).
 *
 * 카테고리별 매핑이 아니라 **이름 조회 맵**이다. 어느 카테고리가 어느 아이콘을 쓰는지는
 * `PRESET_CATEGORIES[x].icon` 문자열이 단독으로 정한다 — 카테고리를 추가할 때 손댈 곳이
 * 메타 한 곳으로 줄고, 두 목록이 어긋날 자리가 없어진다.
 */
/** 썸네일 4:3 — 카드 100 안에서 preview 58. */
const PRESET_PREVIEW_WIDTH = 77;
const PRESET_PREVIEW_HEIGHT = 58;

const ICON_BY_NAME: Record<string, typeof Layout> = {
  Layout,
  Columns2,
  LayoutGrid,
  LayoutDashboard,
  LayoutPanelTop,
  List,
  PanelsTopLeft,
  Rows3,
};

/**
 * The preset grid and the existing-slot dialog, over any document (ADR-248 4e-6-37): the old store
 * (`LayoutPresetSelector`) and the catalog layout (`CatalogLayoutBodySection`) pass their slots and
 * apply function.
 */
export const LayoutPresetGrid = memo(function LayoutPresetGrid({
  breakpoint: activeBreakpoint,
  existingSlots,
  currentPresetKey,
  applyPreset,
  leftoversOf,
  isApplying,
  scope = "frame",
}: {
  /** The thumbnails' breakpoint (the header's Canvas breakpoint). */
  breakpoint: BreakpointName;
  existingSlots: readonly ExistingSlotInfo[];
  currentPresetKey: string | null;
  applyPreset: (
    presetKey: string,
    mode: PresetApplyMode,
    into?: Readonly<Record<string, string>>,
  ) => unknown;
  /** Slots with content the preset has no place for (a rearrange asks where it goes). */
  leftoversOf: (presetKey: string) => readonly PresetLeftoverSlot[];
  isApplying: boolean;
  /** Where the presets go: a layout's root takes every preset, a content area inside it only `content` ones (ADR-304). */
  scope?: "frame" | "content";
}) {
  const { t } = useI18n();
  const presetName = (key: string) =>
    translateKey(
      t,
      `editor.layoutPresets.${key}`,
      LAYOUT_PRESETS[key]?.name ?? "",
    );
  // 선택된 프리셋 상태
  const [selectedPresetKey, setSelectedPresetKey] = useState<string | null>(
    null,
  );
  const [mode, setMode] = useState<PresetApplyMode>("rearrange");
  // 다이얼로그 열림 상태
  const [dialogOpen, setDialogOpen] = useState(false);
  const [leftovers, setLeftovers] = useState<readonly PresetLeftoverSlot[]>([]);

  // 카테고리별 프리셋 그룹화.
  //
  // 초기값을 `PRESET_CATEGORIES` 에서 만든다 (ADR-168 P-4). 하드코딩이던 시절엔 메타에만
  // 있는 신규 카테고리의 프리셋이 들어오면 `groups[category]` 가 undefined 라 `.push` 에서
  // TypeError 로 패널 전체가 죽었다. 이제 카테고리 추가는 메타 한 곳으로 끝난다.
  const presetsByCategory = useMemo(() => {
    const groups: Record<string, string[]> = Object.fromEntries(
      Object.keys(PRESET_CATEGORIES).map((category) => [category, []]),
    );

    PRESET_ORDER.forEach((key) => {
      const preset = LAYOUT_PRESETS[key];
      if (!preset) return;
      if (scope === "content" && preset.scope !== "content") return;
      // 메타에 없는 카테고리도 흘려보내지 않는다 — 프리셋이 조용히 사라지느니 드러나야 한다
      (groups[preset.category] ??= []).push(key);
    });

    return groups;
  }, [scope]);

  // 썸네일 사각형은 breakpoint 가 바뀔 때만 다시 파생한다. 프리셋 10개 × 파생을 매 렌더마다
  // 돌리면 `PresetPreview` 의 `memo` 도 무력해진다 (areas 배열 identity 가 매번 새로 생김).
  const areasByPreset = useMemo(() => {
    const derived: Record<string, PreviewArea[]> = {};
    PRESET_ORDER.forEach((key) => {
      const preset = LAYOUT_PRESETS[key];
      if (preset) derived[key] = derivePreviewAreas(preset, activeBreakpoint);
    });
    return derived;
  }, [activeBreakpoint]);

  // 프리셋 클릭 핸들러 — 잃는 것도 물을 것도 없으면 바로 적용한다 (되돌리기 한 번)
  const handlePresetClick = useCallback(
    (presetKey: string) => {
      const asks = mode === "rearrange" ? leftoversOf(presetKey) : [];
      if (asks.length || (mode === "replace" && existingSlots.length > 0)) {
        // selected 는 다이얼로그가 열린 동안만
        setLeftovers(asks);
        setSelectedPresetKey(presetKey);
        setDialogOpen(true);
      } else {
        // selected 를 남기면 `.selected` (연한 표면) 가 `.applied` (accent 채움) 를 덮어
        //   적용 표시가 사라진다
        applyPreset(presetKey, mode);
      }
    },
    [mode, leftoversOf, existingSlots.length, applyPreset],
  );

  // 다이얼로그 확인 핸들러
  const handleDialogConfirm = useCallback(
    (into: Readonly<Record<string, string>>) => {
      if (selectedPresetKey) applyPreset(selectedPresetKey, mode, into);
      setDialogOpen(false);
      setSelectedPresetKey(null);
    },
    [selectedPresetKey, applyPreset, mode],
  );

  // 다이얼로그 닫기 핸들러
  const handleDialogClose = useCallback(() => {
    setDialogOpen(false);
    setSelectedPresetKey(null);
  }, []);

  return (
    <>
      {existingSlots.length > 0 && (
        <PropertySegment
          label={t("propertiesPanel.slotApplyMode")}
          value={mode}
          onChange={(value) => setMode(value as PresetApplyMode)}
          options={[
            {
              value: "rearrange",
              label: t("propertiesPanel.slotRearrange"),
            },
            { value: "replace", label: t("propertiesPanel.slotReplace") },
            { value: "merge", label: t("propertiesPanel.slotMerge") },
          ]}
        />
      )}
      {Object.entries(PRESET_CATEGORIES).map(([categoryKey, meta]) => {
        const presetKeys = presetsByCategory[categoryKey];
        if (!presetKeys || presetKeys.length === 0) return null;

        const CategoryIcon = ICON_BY_NAME[meta.icon] ?? Layout;

        return (
          <div key={categoryKey} className="list-subgroup">
            {/* 그룹 헤더 = legend 18 (아이콘 16 · 이름 · 우측 카운트 mono 10) */}
            <div className="list-subgroup-header">
              <CategoryIcon
                size={iconEditProps.size}
                className="list-subgroup-icon"
              />
              <span className="list-subgroup-title">
                {translateKey(
                  t,
                  `editor.layoutPresetCategory.${categoryKey}`,
                  meta.label,
                )}
              </span>
              <span className="list-subgroup-count">{presetKeys.length}</span>
            </div>

            <div className="list-group" role="list">
              {presetKeys.map((presetKey) => {
                const preset = LAYOUT_PRESETS[presetKey];
                if (!preset) return null;

                const isSelected = selectedPresetKey === presetKey;
                const isApplied = currentPresetKey === presetKey;

                return (
                  <Button
                    key={presetKey}
                    variant="secondary"
                    className={`list-item preset-card ${isSelected ? "selected" : ""} ${isApplied ? "applied" : ""}`}
                    onPress={() => handlePresetClick(presetKey)}
                    isDisabled={isApplying}
                  >
                    {/* 카드 100 = pad 8 + preview 58 + gap 8 + 이름 행 18 + pad 8
                        (Components 카드와 같은 세로 모듈). 배지는 이름 행 우측 mono 10. */}
                    <PresetPreview
                      areas={areasByPreset[presetKey] ?? []}
                      width={PRESET_PREVIEW_WIDTH}
                      height={PRESET_PREVIEW_HEIGHT}
                    />
                    <span className="preset-card__name-row">
                      <span className="list-item-name">
                        {presetName(presetKey)}
                      </span>
                      {isApplied && (
                        <span
                          className="list-item-badge applied"
                          role="img"
                          aria-label={t("propertiesPanel.presetApplied")}
                          title={t("propertiesPanel.presetApplied")}
                        >
                          <Check size={iconEditProps.size} strokeWidth={1} />
                        </span>
                      )}
                    </span>
                  </Button>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* 기존 Slot 처리 다이얼로그 */}
      <ExistingSlotDialog
        // (Each opening starts from its own choices.)
        key={selectedPresetKey ?? ""}
        isOpen={dialogOpen}
        mode={mode === "rearrange" ? "rearrange" : "replace"}
        leftovers={leftovers}
        existingSlots={existingSlots}
        presetName={selectedPresetKey ? presetName(selectedPresetKey) : ""}
        onConfirm={handleDialogConfirm}
        onClose={handleDialogClose}
      />
    </>
  );
});
