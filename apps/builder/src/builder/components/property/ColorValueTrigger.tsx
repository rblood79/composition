import { memo, useState } from "react";
import { PanelColorSwatch } from "./PanelColorSwatch";
import { Popover } from "@composition/shared/components/Popover";
import { Button } from "react-aria-components/Button";
import { DialogTrigger } from "react-aria-components/Dialog";
import { parseColor } from "react-aria-components/ColorPicker";
import { useI18n } from "../../../i18n";
import {
  ColorPickerPanel,
  type ColorPickerCapabilities,
} from "../../panels/styles/components/ColorPickerPanel";
import {
  normalizeToHex8,
  tryParseRacColor,
} from "../../panels/styles/utils/colorUtils";
import { useLatestCallbacks } from "./latestCallbacks";
import { ColorCellCheck } from "./ColorCellCheck";
import { PropertySegment } from "./PropertySegment";
import { normalizeHexForStyle } from "./PropertyColor.runtime";

import "./ColorValueTrigger.css";

/** 이름이 곧 값인 색 (Badge 색 이름) — 구획 순서대로, `hex` 는 문서 테마의 값 */
export type NamedColorSections = ReadonlyArray<
  ReadonlyArray<{ value: string; label: string; hex: string }>
>;

export interface ColorValueTriggerProps extends ColorPickerCapabilities {
  /** 접근 이름 */
  label: string;
  /** 저장된 글자 그대로 — 색이 아니면 (비었거나 `{{ 변수 }}`) 견본은 빈 칸이다 */
  value: string;
  onChange: (value: string) => void;
  names?: NamedColorSections;
}

/** 저장된 글자의 색 (`#RRGGBBAA`) — RAC 표기 · CSS 색. 색이 아니면 undefined. */
export function colorTextHex(value: string): string | undefined {
  return (
    tryParseRacColor(value)?.toString("hexa") ??
    (normalizeToHex8(value, "") || undefined)
  );
}

/**
 * 색을 글자로 저장하는 칸의 견본 버튼 — 입력 왼쪽 20 칸, 누르면 공용 색 피커 (`ColorPickerPanel`).
 * 글자 입력은 옆 칸에 남는다 (CSS 색 이름 · `{{ 변수 }}`). 고르기 전에는 저장 값을 다시 쓰지 않는다.
 */
const ColorValueTriggerControl = memo(
  function ColorValueTrigger({
    label,
    value,
    onChange,
    names,
    alpha,
    tokens = false,
  }: ColorValueTriggerProps) {
    const { t } = useI18n();
    const named = names?.flat().find((name) => name.value === value);
    const hex = named?.hex ?? colorTextHex(value);
    const picker = (
      <ColorPickerPanel
        value={hex ?? "#000000FF"}
        alpha={alpha}
        tokens={tokens}
        onChangeEnd={(next) => onChange(normalizeHexForStyle(next))}
      />
    );
    return (
      <DialogTrigger>
        <Button
          className="color-value-trigger"
          data-empty={hex === undefined || undefined}
          aria-label={t("colorValue.pick", { label })}
        >
          {/* 색이 아닌 값 (비었거나 변수) 은 체크무늬만 */}
          <PanelColorSwatch color={parseColor(hex ?? "#00000000")} />
        </Button>
        <Popover
          placement="bottom start"
          className="property-color-popover"
          hideArrow
        >
          {names ? (
            <NamedColorPicker
              label={label}
              value={value}
              names={names}
              startOnNames={named !== undefined || hex === undefined}
              onSelect={onChange}
            >
              {picker}
            </NamedColorPicker>
          ) : (
            picker
          )}
        </Popover>
      </DialogTrigger>
    );
  },
  (prev, next) =>
    prev.label === next.label &&
    prev.value === next.value &&
    prev.names === next.names &&
    prev.alpha === next.alpha &&
    prev.tokens === next.tokens,
);

const CALLBACK_KEYS: readonly (keyof ColorValueTriggerProps)[] = ["onChange"];
export function ColorValueTrigger(props: ColorValueTriggerProps) {
  return (
    <ColorValueTriggerControl {...useLatestCallbacks(props, CALLBACK_KEYS)} />
  );
}

/** 「색 이름 | 직접」 — 이름 격자와 자유 색 피커 중 하나 */
function NamedColorPicker({
  label,
  value,
  names,
  startOnNames,
  onSelect,
  children,
}: {
  label: string;
  value: string;
  names: NamedColorSections;
  startOnNames: boolean;
  onSelect: (value: string) => void;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [tab, setTab] = useState<"names" | "custom">(
    startOnNames ? "names" : "custom",
  );
  return (
    <div className="named-color-picker" data-field-surface>
      <PropertySegment
        label={label}
        value={tab}
        onChange={(next) => setTab(next === "custom" ? "custom" : "names")}
        options={[
          { value: "names", label: t("colorValue.names") },
          { value: "custom", label: t("colorValue.custom") },
        ]}
      />
      {tab === "custom"
        ? children
        : names.map((section, index) => (
            <div
              key={index}
              className="named-color-picker__grid"
              role="group"
              aria-label={`${t("colorValue.names")} ${index + 1}`}
            >
              {section.map((name) => (
                <Button
                  key={name.value}
                  className="color-cell"
                  aria-label={name.label}
                  aria-pressed={name.value === value}
                  data-selected={name.value === value || undefined}
                  onPress={() => onSelect(name.value)}
                >
                  <span
                    className="color-cell__fill"
                    title={name.label}
                    style={{ background: name.hex }}
                  />
                  {name.value === value && <ColorCellCheck />}
                </Button>
              ))}
            </div>
          ))}
    </div>
  );
}
