/**
 * BoxShadowLayerRow — Effect 절 Box Shadows 목록 행 (레이어 하나)
 *
 *   [swatch · 「0 · 4 · 12 · 0」 (팝오버 trigger → BoxShadowEditor) · inset 토글]  |  [제거 −]
 *
 * 인스펙터 격자 3 · 3 | 1. 제거는 같은 절의 Opacity · Blur 와 같은 액션 칸, inset 토글은 본문 안
 * (2026-12-10 사용자 지적 — 종전 (10-28) 은 둘이 반대 자리). inset/outer 글자 꼬리표 없음 — 토글
 * 아이콘이 상태를 보인다.
 * inset 전환 · 제거는 topology 변경 — presentation owner 가 거부하므로 절이 canonical commit 으로 보낸다.
 */

import { memo } from "react";
import { DialogTrigger } from "react-aria-components/Dialog";
import { Button as AriaButton } from "react-aria-components/Button";
import { ToggleButton as AriaToggleButton } from "react-aria-components/ToggleButton";
import { Minus, Square } from "lucide-react";
import { PanelColorSwatch } from "../../../components/property/PanelColorSwatch";
import { Popover } from "@composition/shared/components/Popover";
import { FieldChip } from "../../../components/property/FieldChip";
import { SquareOff } from "../../../components/icons";
import { SwatchIconButton } from "../../../components/ui";
import { iconProps } from "../../../../utils/ui/uiConstants";
import type {
  BoxShadowPresentationLayer,
  BoxShadowPresentationValue,
} from "../../../presentation/boxShadowPresentation";
import { BoxShadowEditor, type BoxShadowEditorProps } from "./BoxShadowEditor";
import { useSemanticLabel } from "../../../../i18n";
import { parseRacColorOrBlack } from "../utils/colorUtils";

export type BoxShadowLayerAction = "inset" | "remove";

interface BoxShadowLayerRowProps {
  readonly value: BoxShadowPresentationValue;
  readonly layerIndex: number;
  /** 편집기 remount 키 (절이 boxShadow 문자열 + topology 세대로 만든다) — 행 자체는 안정. */
  readonly editorKey: string;
  readonly onAction: (action: BoxShadowLayerAction, layerIndex: number) => void;
  readonly editor: Pick<
    BoxShadowEditorProps,
    "onCancel" | "onCommit" | "onPreview" | "livePreview"
  >;
  /**
   * ADR-298 Phase 5 (시안 Style 탭) — 값이 `{shadow.*}` 토큰이면 그 용도 칩 (Emphasized · Elevated · Dragged). 행은 토큰
   * 하나를 뜻하고 요약은 첫 레이어 「x y blur · 알파%」 — 편집하면 리터럴 레이어가 된다.
   */
  readonly token?: string;
}

function describeLayer(layer: BoxShadowPresentationLayer): string {
  return [layer.offsetX, layer.offsetY, layer.blur, layer.spread].join(" · ");
}

/** 토큰 행 요약 — 「0 2 8 · 8%」 (시안: 위치 · 흐림 뒤 알파). */
function describeTokenLayer(layer: BoxShadowPresentationLayer): string {
  const alpha = parseRacColorOrBlack(layer.color).getChannelValue("alpha");
  return `${[layer.offsetX, layer.offsetY, layer.blur].join(" ")} · ${Math.round(alpha * 100)}%`;
}

export const BoxShadowLayerRow = memo(function BoxShadowLayerRow({
  value,
  layerIndex,
  editorKey,
  onAction,
  editor,
  token,
}: BoxShadowLayerRowProps) {
  const localize = useSemanticLabel();
  const layer = value.layers[layerIndex];
  if (!layer) return null;

  return (
    <div className="effect-layer-row" data-inset={layer.inset || undefined}>
      <div className="react-aria-Group effect-layer-row__body">
        <DialogTrigger>
          <AriaButton
            className="effect-layer-row__trigger"
            aria-label={localize("Edit shadow layer")}
          >
            {token && <FieldChip token={token}>{token}</FieldChip>}
            {!token && (
              <PanelColorSwatch color={parseRacColorOrBlack(layer.color)} />
            )}
            <span className="effect-layer-row__value">
              {token ? describeTokenLayer(layer) : describeLayer(layer)}
            </span>
          </AriaButton>
          <Popover
            placement="bottom start"
            className="box-shadow-popover"
            hideArrow
          >
            <BoxShadowEditor
              key={editorKey}
              value={value}
              layerIndex={layerIndex}
              onCancel={editor.onCancel}
              onCommit={editor.onCommit}
              onPreview={editor.onPreview}
              livePreview={editor.livePreview}
            />
          </Popover>
        </DialogTrigger>
        {/* inset 토글 — 이 레이어의 속성이라 본문 안 */}
        <AriaToggleButton
          className="effect-layer-row__action effect-layer-row__inset"
          isSelected={Boolean(layer.inset)}
          onChange={() => onAction("inset", layerIndex)}
          aria-label={
            layer.inset
              ? localize("Outer shadow layer")
              : localize("Inset shadow layer")
          }
        >
          {layer.inset ? (
            <SquareOff
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
              color={iconProps.color}
            />
          ) : (
            <Square
              size={iconProps.size}
              strokeWidth={iconProps.strokeWidth}
              color={iconProps.color}
            />
          )}
        </AriaToggleButton>
      </div>
      {/* 제거 — Opacity · Blur 행과 같은 액션 칸 */}
      <SwatchIconButton
        onPress={() => onAction("remove", layerIndex)}
        aria-label={
          token ? localize("Remove shadow") : localize("Remove shadow layer")
        }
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
