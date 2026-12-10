import { PanelColorSwatch } from "./PanelColorSwatch";

import { Popover } from "@composition/shared/components/Popover";

import { memo, useCallback, useState } from "react";

import { Button as AriaButton } from "react-aria-components/Button";

import { DialogTrigger } from "react-aria-components/Dialog";

import {
  semanticLabelKeys,
  translateKey,
  useOptionalI18n,
} from "../../../i18n";

import { ColorPickerPanel } from "../../panels/styles/components/ColorPickerPanel";

import {
  parseRacColorOrBlack,
  toDisplayHex,
} from "../../panels/styles/utils/colorUtils";

import { colorTextHex } from "./ColorValueTrigger";
import { useLatestCallbacks } from "./latestCallbacks";
import { PropertyInput } from "./PropertyInput";

import {
  normalizeHexForStyle,
  PropertyColorProps,
} from "./PropertyColor.runtime";
import { usePropertySelection } from "./propertySelection";
import { useThemeConfigDarkMode } from "../../../stores/themeConfigStore";
import {
  panelColorTokenName,
  panelFillColorHex,
} from "../../catalogRuntime/panelTokens";

/**
 * PropertyColor — 색상 스와치 + 풀 컬러 피커 popover.
 *
 * 내부 피커는 fill popover 와 동일한 공용 `ColorPickerPanel` (HSB ColorArea +
 * Hue/Alpha 슬라이더 + EyeDropper + HEX/RGBA/CSS 포맷 입력) 을 소비한다 —
 * 종전 자체 구현(ColorArea+Hue+맨 hex input, 미스타일)을 대체 (2026-08-14).
 *
 * 드래그/커밋 계약은 ColorPickerPanel 이 소유한다. `livePreview` 인 대상만 onChange를
 * preview (`onPreview`) 로 전달하고, 아니면 commit-only로 닫는다. onChangeEnd는 dedup commit으로 연결한다. 외부 value 재동기화는 resetKey
 * 변경 시에만 일어나므로 preview가 value prop을 선반영해도 commit 판정 기준이
 * 오염되지 않는다 (구 isPreviewSessionRef 수동 가드 대체 — style-ssot.md
 * commit-skip 함정의 설계 차단).
 */
export const PropertyColorControl = memo(
  function PropertyColor({
    label,
    value,
    onChange,
    onPreview,
    livePreview = false,
    onPresentationCancel,
    className,
    placeholder,
    showValue = false,
    alpha,
    tokens,
  }: PropertyColorProps) {
    // 값이 없으면 placeholder 색을 흐린 글자로 보인다 (값이 비면 견본이 검정으로 보여 「설정됨」 처럼 읽혔다)
    const shown = value || placeholder || "";
    // ADR-298 Phase 3 — a theme color token shows its value in the active mode and its name.
    const mode = useThemeConfigDarkMode() === "dark" ? "dark" : "light";
    const swatch = panelFillColorHex(shown, mode);
    const tokenName = panelColorTokenName(shown);
    const i18n = useOptionalI18n();
    const displayLabel =
      label && i18n
        ? translateKey(i18n.t, semanticLabelKeys[label] ?? label, label)
        : label;
    const selection = usePropertySelection();
    const selectedElementId = selection.useSelectedId();

    const handlePreview = useCallback(
      (hexa: string) => {
        if (!livePreview) return;
        onPreview?.(normalizeHexForStyle(hexa));
      },
      [onPreview, livePreview],
    );
    const handleCommit = useCallback(
      (hexa: string) => {
        onChange(normalizeHexForStyle(hexa));
      },
      [onChange],
    );

    // 직접 입력 — `#` 없는 코드 · CSS 색을 받는다. 색이 아니면 저장하지 않고 칸을 되돌린다.
    const [rejected, setRejected] = useState(0);
    const commitText = (raw: string) => {
      const typed = raw.trim();
      const hex = colorTextHex(
        /^[0-9a-f]{3,8}$/i.test(typed) ? `#${typed}` : typed,
      );
      if (!hex) {
        setRejected((count) => count + 1);
        return;
      }
      handleCommit(alpha === false ? `${hex.slice(0, 7)}FF` : hex);
    };

    const name =
      displayLabel ||
      (i18n
        ? translateKey(i18n.t, semanticLabelKeys.Color ?? "Color", "Color")
        : "Color");
    const popover = (
      // 전용 클래스 — 공용 Popover/타 popover 무영향으로 inset 을 이 popover 만 소유.
      //   (구 color-picker-popover 는 shared ColorPicker.css 의 dead Dialog 규칙과 이름 충돌)
      <Popover
        placement="bottom start"
        className="property-color-popover"
        hideArrow
      >
        <ColorPickerPanel
          // 요소 전환 시에만 외부 value 로 재동기화 (편집 세션 보존)
          key={selectedElementId ?? "none"}
          value={shown}
          resetKey={selectedElementId ?? "none"}
          alpha={alpha}
          tokens={tokens}
          onChange={handlePreview}
          onChangeEnd={handleCommit}
          livePreview={livePreview}
          onPresentationCancel={onPresentationCancel}
        />
      </Popover>
    );

    // 「■ 000000」 — 견본은 피커, 글자는 직접 입력 (컴포넌트의 색 값 칸과 같은 모양 · 동작)
    if (showValue)
      return (
        <PropertyInput
          key={rejected}
          label={label ?? name}
          className={`property-color-input ${className || ""}`}
          value={value ? (tokenName ?? toDisplayHex(swatch)) : ""}
          placeholder={placeholder ? toDisplayHex(swatch) : undefined}
          onChange={commitText}
          startControl={
            <DialogTrigger>
              <AriaButton className="color-value-trigger" aria-label={name}>
                <PanelColorSwatch
                  color={parseRacColorOrBlack(shown ? swatch : "#00000000")}
                />
              </AriaButton>
              {popover}
            </DialogTrigger>
          }
        />
      );

    return (
      <fieldset
        className={`properties-aria property-color-input ${className || ""}`}
      >
        {displayLabel && (
          <legend className="fieldset-legend">{displayLabel}</legend>
        )}
        <DialogTrigger>
          <AriaButton
            className="react-aria-Group color-swatch-button"
            aria-label={name}
          >
            <PanelColorSwatch color={parseRacColorOrBlack(swatch)} />
          </AriaButton>
          {popover}
        </DialogTrigger>
      </fieldset>
    );
  },
  (prevProps, nextProps) => {
    // 커스텀 비교: onChange/onPreview 함수 참조는 무시하고 실제 값만 비교
    return (
      prevProps.label === nextProps.label &&
      prevProps.value === nextProps.value &&
      prevProps.className === nextProps.className &&
      prevProps.placeholder === nextProps.placeholder &&
      prevProps.showValue === nextProps.showValue &&
      prevProps.alpha === nextProps.alpha &&
      prevProps.tokens === nextProps.tokens &&
      prevProps.livePreview === nextProps.livePreview
    );
  },
);
const CALLBACK_KEYS: readonly (keyof PropertyColorProps)[] = [
  "onChange",
  "onPreview",
  "onPresentationCancel",
];
export function PropertyColor(props: PropertyColorProps) {
  const current = useLatestCallbacks(props, CALLBACK_KEYS);
  return <PropertyColorControl {...current} />;
}
