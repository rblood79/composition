/**
 * GradientStopList - 그래디언트 스톱 목록
 *
 * Gradient Phase 2 + Phase 3 ScrubInput 적용
 * - 각 행: [색상 스와치] [ScrubInput position %] [삭제 버튼]
 * - 스톱 추가/삭제/위치 변경
 *
 * @since 2026-02-10 Gradient Phase 2
 * @updated 2026-02-11 Phase 3 — ScrubInput 적용
 */

import { useOptionalI18n, useSemanticLabel } from "@/i18n";
import { memo, useCallback } from "react";
import { X } from "lucide-react";
import type { GradientStop } from "../../../../types/builder/fill.types";
import { iconSmall } from "../../../../utils/ui/uiConstants";
import { colorOverChecker } from "../../../components/property/transparency";
import { tryParseRacColor } from "../utils/colorUtils";
import { ScrubInput } from "./ScrubInput";

import "./GradientStopList.css";
import { ACTION_ICONS } from "../../../config/actionIcons";
import { Button } from "react-aria-components/Button";
import { ToggleButton } from "react-aria-components/ToggleButton";

/** 여러 화면에 공통으로 나오는 액션의 아이콘 정본 (`config/actionIcons.ts`). */
const AddIcon = ACTION_ICONS.add;

interface GradientStopListProps {
  stops: GradientStop[];
  activeStopIndex: number;
  onStopSelect: (index: number) => void;
  onStopPositionChange: (index: number, position: number) => void;
  onStopAdd: () => void;
  onStopRemove: (index: number) => void;
}

export const GradientStopList = memo(function GradientStopList({
  stops,
  activeStopIndex,
  onStopSelect,
  onStopPositionChange,
  onStopAdd,
  onStopRemove,
}: GradientStopListProps) {
  const textLabel = useSemanticLabel();
  const canDelete = stops.length > 2;

  return (
    <div className="gradient-stop-list">
      {stops.map((stop, index) => (
        <StopRow
          key={index}
          index={index}
          stop={stop}
          isActive={index === activeStopIndex}
          canDelete={canDelete}
          onSelect={onStopSelect}
          onPositionChange={onStopPositionChange}
          onRemove={onStopRemove}
        />
      ))}
      <Button className="gradient-stop-list__add-btn" onPress={onStopAdd}>
        <AddIcon size={iconSmall.size} strokeWidth={1} />
        {textLabel("Add Stop")}
      </Button>
    </div>
  );
});

/** 개별 스톱 행 — ScrubInput 콜백 안정화를 위해 분리 */
const StopRow = memo(function StopRow({
  index,
  stop,
  isActive,
  canDelete,
  onSelect,
  onPositionChange,
  onRemove,
}: {
  index: number;
  stop: GradientStop;
  isActive: boolean;
  canDelete: boolean;
  onSelect: (index: number) => void;
  onPositionChange: (index: number, position: number) => void;
  onRemove: (index: number) => void;
}) {
  const localeText = useOptionalI18n();
  const handlePositionCommit = useCallback(
    (value: number) => {
      onPositionChange(index, value / 100);
    },
    [index, onPositionChange],
  );

  const handleClick = useCallback(() => {
    onSelect(index);
  }, [index, onSelect]);

  // RAC Button 은 누름을 행 (onClick) 으로 올리지 않는다 — 옛 stopPropagation 이 하던 일
  const handleRemove = useCallback(() => {
    onRemove(index);
  }, [index, onRemove]);

  return (
    <div
      className="gradient-stop-list__row"
      data-active={isActive || undefined}
      onClick={handleClick}
    >
      {/* 스와치가 선택 버튼 — 행 onClick 은 마우스 편의, 키보드 경로는 이 버튼 */}
      <ToggleButton
        className="gradient-stop-list__swatch"
        style={colorOverChecker(
          stop.color,
          tryParseRacColor(stop.color)?.getChannelValue("alpha") ?? 1,
        )}
        aria-label={
          localeText?.t("editor.selectStop", { value: index + 1 }) ??
          `Select stop ${index + 1}`
        }
        isSelected={isActive}
        onPress={handleClick}
      />
      <div onClick={(e) => e.stopPropagation()}>
        <ScrubInput
          value={Math.round(stop.position * 100)}
          onCommit={handlePositionCommit}
          min={0}
          max={100}
          suffix="%"
          label={
            localeText?.t("editor.stopPosition", { value: index + 1 }) ??
            `Stop ${index + 1} position`
          }
          className="gradient-stop-list__position-scrub"
        />
      </div>
      <span className="gradient-stop-list__spacer" />
      <Button
        className="gradient-stop-list__delete"
        isDisabled={!canDelete}
        onPress={handleRemove}
        aria-label={
          localeText?.t("editor.removeStop", { value: index + 1 }) ??
          `Remove stop ${index + 1}`
        }
      >
        <X
          size={iconSmall.size}
          strokeWidth={iconSmall.strokeWidth}
          color={iconSmall.color}
        />
      </Button>
    </div>
  );
});
