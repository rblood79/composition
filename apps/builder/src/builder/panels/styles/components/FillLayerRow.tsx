/**
 * FillLayerRow - Fill 레이어 목록 행 (Fill 절의 모든 레이어가 이 행 — 첫 레이어 포함)
 *
 * 레이아웃 (인스펙터 행 템플릿 `1fr 1fr 28px` — Layout 절과 같은 7칸 격자 3 + 3 | 1):
 *   [swatch · HEX/타입 라벨 (팝오버 trigger)] [눈 토글]  |  [제거 −]
 *   레이어 opacity 는 팝오버의 피커 알파가 정본 (2026-10-28 — 행 scrub 제거).
 *
 * 첫 레이어는 ADR-187 presentation 경로 (연속 preview) 를 Fill 절이 소유하므로
 * `popover` override 로 받는다. 나머지 레이어는 commit-only.
 * fills 가 비어 있으면 절이 backgroundColor 기반 가상 레이어를 같은 행으로 그린다
 * (`isVirtual` — 토글·제거 없음, 색 커밋 시 실제 fill 로 승격).
 *
 * @since 2026-02-10 Color Picker Phase 1
 * @updated 2026-09-14 panel-ui 02 — 첫 레이어 통합 · 눈 토글 28 열
 * @updated 2026-10-28 opacity scrub 자리에 제거 버튼 · 액션 칸 = 눈 토글 하나
 * @updated 2026-12-10 자리 교체 (사용자 요청) — 눈 토글은 본문 안, 제거는 액션 칸
 */

import { memo, useCallback, useMemo } from "react";
import { DialogTrigger } from "react-aria-components/Dialog";
import { Button as AriaButton } from "react-aria-components/Button";
import { ToggleButton as AriaToggleButton } from "react-aria-components/ToggleButton";
import { Eye, EyeOff, Minus } from "lucide-react";
import { imageOverChecker } from "../../../components/property/transparency";
import { tryParseRacColor } from "../utils/colorUtils";
import { SwatchIconButton } from "../../../components/ui";
import { PanelColorSwatch } from "../../../components/property/PanelColorSwatch";
import { Popover } from "@composition/shared/components/Popover";
import type {
  FillItem,
  ColorFillItem,
  ImageFillItem,
} from "../../../../types/builder/fill.types";
import { FillType } from "../../../../types/builder/fill.types";
import { FillDetailPopover } from "./FillDetailPopover";
import { iconProps } from "../../../../utils/ui/uiConstants";
import {
  buildFillSwatchStyle,
  getFillDisplayLabel,
} from "../utils/fillPresentation";
import { useSemanticLabel } from "../../../../i18n";

import "./FillLayerRow.css";
import { useResolvedAssetUrl } from "../../../../lib/assets/useResolvedAssetUrl";
import { useThemeConfigDarkMode } from "../../../../stores/themeConfigStore";
import {
  panelColorTokenName,
  panelFillColorHex,
} from "../../../catalogRuntime/panelTokens";

/** 컨텍스트 메뉴·다중 선택 툴바와 같은 삭제 아이콘 정본 (`config/actionIcons.ts`). */

/**
 * 첫 레이어 — presentation 경로 (연속 preview + presentation-aware commit). catalog Builder 는
 * 모든 레이어가 Styles host 미리보기를 쓴다 (`livePreview`, 커밋은 행 기본 경로).
 */
export interface FillLayerRowPopoverOverrides {
  /** Drags preview through the Styles host (catalog): a cancel puts the record back. */
  readonly livePreview?: boolean;
  readonly onColorPresentationCancel?: (
    reason: "pointer-cancel" | "escape",
  ) => void;
  readonly onColorChange?: (color: string) => void;
  readonly onColorChangeEnd?: (color: string) => void;
  readonly onOpacityChange?: (opacity: number) => void;
  readonly onOpacityChangeEnd?: (opacity: number) => void;
  readonly onUpdate?: (updates: Partial<FillItem>) => void;
  readonly onUpdateEnd?: (updates: Partial<FillItem>) => void;
  readonly onTypeChange?: (newType: FillType) => void;
}

interface FillLayerRowProps {
  fill: FillItem;
  onToggle: (fillId: string) => void;
  onUpdate: (fillId: string, updates: Partial<FillItem>) => void;
  onRemove: (fillId: string) => void;
  onTypeChange: (fillId: string, newType: FillType) => void;
  /** fills 가 비어 있을 때의 가상 레이어 — 토글·제거 없음 (커밋은 `popover` 가 승격) */
  isVirtual?: boolean;
  popover?: FillLayerRowPopoverOverrides;
}

// 첫 fill 전용 presentation owner가 없는 secondary row는 terminal commit-only다.
// raw callback에 canonical updater를 다시 연결하지 않도록 명시적인 no-op을 전달한다.
const ignoreContinuousColorChange = (_color: string): void => {};
const ignoreContinuousOpacityChange = (_opacity: number): void => {};
const ignoreContinuousFillUpdate = (_updates: Partial<FillItem>): void => {};

function withOpacity(hex: string, opacity: number): string {
  const color = tryParseRacColor(hex);
  return color && opacity < 1
    ? color
        .withChannelValue("alpha", color.getChannelValue("alpha") * opacity)
        .toString("hexa")
    : hex;
}

export const FillLayerRow = memo(function FillLayerRow({
  fill,
  onToggle,
  onUpdate,
  onRemove,
  onTypeChange,
  isVirtual = false,
  popover,
}: FillLayerRowProps) {
  const localize = useSemanticLabel();
  const isColor = fill.type === FillType.Color;
  const isGradient =
    fill.type === FillType.LinearGradient ||
    fill.type === FillType.RadialGradient ||
    fill.type === FillType.AngularGradient;
  const isMeshGradient = fill.type === FillType.MeshGradient;

  // ADR-298 Phase 3 — a theme color token shows its value in the active mode and its name (a chip).
  const mode = useThemeConfigDarkMode() === "dark" ? "dark" : "light";
  const shownFill = useMemo(() => {
    const hex = (color: string) => panelFillColorHex(color, mode);
    const item = fill as FillItem & {
      color?: string;
      stops?: { color: string; position: number }[];
    };
    return {
      ...item,
      // 단색의 투명도는 `opacity` 에 따로 저장된다 — 견본 · 글자는 합친 색 (피커의 HEX 와 같은 값)
      ...(isColor && item.color
        ? { color: withOpacity(hex(item.color), item.opacity) }
        : {}),
      ...(item.stops
        ? {
            stops: item.stops.map((stop) => ({
              ...stop,
              color: hex(stop.color),
            })),
          }
        : {}),
    } as FillItem;
  }, [fill, mode, isColor]);
  const colorValue = isColor ? (shownFill as ColorFillItem).color : "#000000FF";
  const tokenName = isColor
    ? panelColorTokenName((fill as ColorFillItem).color)
    : undefined;
  const displayLabel = tokenName ?? getFillDisplayLabel(shownFill);
  // ADR-235 — image fill 의 `asset:` 이 준비되면 swatch 를 다시 만든다
  const imageUrl = useResolvedAssetUrl(
    fill.type === FillType.Image ? (fill as ImageFillItem).url : null,
  );
  const swatchStyle = useMemo(
    () => {
      const style = buildFillSwatchStyle(shownFill);
      // (Mesh 는 색 여러 겹이라 그대로 — 바탕색이 투명을 덮는다.)
      return style?.backgroundImage &&
        !style.backgroundColor &&
        shownFill.type !== FillType.MeshGradient
        ? imageOverChecker(style.backgroundImage, style.backgroundSize)
        : style;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- imageUrl 은 해석 준비 신호
    [shownFill, imageUrl],
  );

  const handleToggle = useCallback(() => {
    onToggle(fill.id);
  }, [fill.id, onToggle]);

  const handleRemove = useCallback(() => {
    onRemove(fill.id);
  }, [fill.id, onRemove]);

  const handleOpacityCommit = useCallback(
    (opacity: number) => {
      if (popover?.onOpacityChangeEnd) {
        popover.onOpacityChangeEnd(opacity);
        return;
      }
      onUpdate(fill.id, { opacity });
    },
    [fill.id, onUpdate, popover],
  );
  const handleColorChangeEnd = useCallback(
    (color: string) => {
      if (popover?.onColorChangeEnd) {
        popover.onColorChangeEnd(color);
        return;
      }
      if (isColor) {
        onUpdate(fill.id, { color } as Partial<ColorFillItem>);
      }
    },
    [fill.id, isColor, onUpdate, popover],
  );

  const handleFillUpdateEnd = useCallback(
    (updates: Partial<FillItem>) => {
      if (popover?.onUpdateEnd) {
        popover.onUpdateEnd(updates);
        return;
      }
      onUpdate(fill.id, updates);
    },
    [fill.id, onUpdate, popover],
  );

  const handleTypeChange = useCallback(
    (newType: FillType) => {
      if (popover?.onTypeChange) {
        popover.onTypeChange(newType);
        return;
      }
      onTypeChange(fill.id, newType);
    },
    [fill.id, onTypeChange, popover],
  );

  return (
    <div
      className="fill-layer-row"
      data-enabled={fill.enabled || undefined}
      data-virtual={isVirtual || undefined}
    >
      <div className="react-aria-Group fill-layer-row__body">
        <DialogTrigger>
          <AriaButton
            className="fill-layer-row__trigger"
            aria-label={localize("Edit fill")}
          >
            {isColor && <PanelColorSwatch color={colorValue} />}
            {isGradient && (
              <div
                className="fill-layer-row__gradient-swatch"
                style={swatchStyle}
              />
            )}
            {isMeshGradient && (
              <div
                className="fill-layer-row__mesh-swatch"
                style={swatchStyle}
              />
            )}
            {fill.type === FillType.Image && (
              <div
                className="fill-layer-row__image-swatch"
                style={swatchStyle}
              />
            )}
            <span className="fill-layer-row__hex" data-token={tokenName}>
              {displayLabel}
            </span>
          </AriaButton>
          <Popover
            placement="bottom start"
            className="fill-detail-popover-container"
            hideArrow
          >
            <FillDetailPopover
              fill={fill}
              livePreview={popover?.livePreview}
              onColorPresentationCancel={popover?.onColorPresentationCancel}
              onColorChange={
                popover?.onColorChange ?? ignoreContinuousColorChange
              }
              onColorChangeEnd={handleColorChangeEnd}
              onOpacityChange={
                popover?.onOpacityChange ?? ignoreContinuousOpacityChange
              }
              onOpacityChangeEnd={handleOpacityCommit}
              onUpdate={popover?.onUpdate ?? ignoreContinuousFillUpdate}
              onUpdateEnd={handleFillUpdateEnd}
              onTypeChange={handleTypeChange}
            />
          </Popover>
        </DialogTrigger>

        {/* 눈 토글 — 이 레이어의 상태라 본문 안 */}
        <AriaToggleButton
          className="fill-layer-row__action fill-layer-row__visibility"
          isSelected={fill.enabled}
          isDisabled={isVirtual}
          onChange={handleToggle}
          aria-label={localize("Toggle fill visibility")}
        >
          {fill.enabled ? (
            <Eye
              color={iconProps.color}
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
            />
          ) : (
            <EyeOff
              color={iconProps.color}
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
            />
          )}
        </AriaToggleButton>
      </div>

      {/* 제거 — 같은 탭의 Opacity · Blur · Box Shadows 와 같은 액션 칸 */}
      <SwatchIconButton
        onPress={handleRemove}
        isDisabled={isVirtual}
        aria-label={localize("Remove fill")}
      >
        <Minus
          size={iconProps.size}
          strokeWidth={iconProps.strokeWidth}
          color={iconProps.color}
        />
      </SwatchIconButton>
    </div>
  );
});
