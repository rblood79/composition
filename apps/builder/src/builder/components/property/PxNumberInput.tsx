/**
 * px 로 읽는 수 칸 — 값은 수, 표시는 `Npx`. 라벨을 끌면 Style 탭처럼 프리셋 값에 걸리고, 끄는 동안은
 * `onPreview` 로 그림에만 보인다.
 */
import { useLabelPhrase } from "../../../i18n";
import { PropertyUnitInput } from "./PropertyUnitInput";
import type { PropertyUnitPreset } from "./propertyUnitPresets";

export function PxNumberInput({
  label,
  value,
  placeholder = "",
  min = 0,
  max = 9999,
  presets,
  onPreview,
  onCommit,
}: {
  label: string;
  value: number | undefined;
  placeholder?: string;
  min?: number;
  max?: number;
  presets?: readonly PropertyUnitPreset[];
  /** `undefined` = 되돌림. */
  onPreview?: (value: number | undefined) => void;
  onCommit: (value: number | undefined) => void;
}) {
  const phrase = useLabelPhrase();
  const read = (next: string): number | undefined => {
    const parsed = Number.parseFloat(next);
    return Number.isFinite(parsed)
      ? Math.min(max, Math.max(min, parsed))
      : undefined;
  };
  return (
    <PropertyUnitInput
      label={label}
      value={value === undefined ? "" : `${value}px`}
      units={["px"]}
      defaultUnit="px"
      unitSuffix
      allowKeywords={false}
      allowEmptyReset
      // (빈 값의 뜻을 placeholder 가 말하면 0 으로 채우지 않는다 — 「Auto」 가 0 에 가렸다.)
      preserveEmptyValueOnUnitChange={placeholder !== ""}
      placeholder={placeholder}
      min={min}
      max={max}
      presets={presets}
      presetAriaLabel={phrase("labelPresets", label)}
      snapScrubToPresets
      onDrag={(next) => {
        const dragged = read(next);
        if (dragged !== undefined) onPreview?.(dragged);
      }}
      onDragCancel={() => onPreview?.(undefined)}
      onChange={(next) => {
        // 쓰기 먼저 — 되돌림이 앞서면 옛 값이 한 프레임 보인다.
        onCommit(read(next));
        onPreview?.(undefined);
      }}
    />
  );
}
