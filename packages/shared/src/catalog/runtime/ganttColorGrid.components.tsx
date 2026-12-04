import { useId } from "react";
import { ListBox, ListBoxItem } from "react-aria-components/ListBox";
import { tokenToCSSVar } from "@composition/rendering/renderers/utils/tokenResolver";
import {
  ganttBadgeColors,
  ganttBarColor,
  GANTT_DEFAULT_COLOR,
} from "../rule/ganttBarColors";
import { ganttWords } from "../document/ganttLabels";
import { useCatalogLocalized } from "./localizedStrings";

const korean: Record<string, string> = {
  gray: "회색",
  accent: "강조",
  informative: "정보",
  neutral: "중립",
  positive: "긍정",
  notice: "주의",
  negative: "부정",
  red: "빨강",
  orange: "주황",
  yellow: "노랑",
  green: "초록",
  blue: "파랑",
  purple: "보라",
  indigo: "남색",
  cyan: "시안",
  pink: "분홍",
  turquoise: "청록",
  fuchsia: "푸시아",
  magenta: "마젠타",
  chartreuse: "연두",
  celery: "셀러리",
  seafoam: "민트",
  brown: "갈색",
  cinnamon: "계피색",
  silver: "은색",
};
export const colorNames = { ko: korean, en: {} as Record<string, string> };

export function GanttColorGrid({
  value,
  originalColor = value,
  onChange,
}: {
  value?: string;
  originalColor?: string;
  onChange: (value: string) => void;
}) {
  const labelId = useId();
  const names = useCatalogLocalized(colorNames);
  const words = useCatalogLocalized(ganttWords);
  const current = value || GANTT_DEFAULT_COLOR;
  const choices =
    originalColor && !ganttBadgeColors.includes(originalColor)
      ? [originalColor, ...ganttBadgeColors]
      : ganttBadgeColors;
  function label(key: string) {
    return (
      names[key] ??
      (ganttBadgeColors.includes(key)
        ? key.charAt(0).toUpperCase() + key.slice(1)
        : key)
    );
  }
  return (
    <div className="gantt-color-field">
      <div className="gantt-color-label">
        <span id={labelId}>{words.color}</span>
        <span>{label(current)}</span>
      </div>
      <ListBox
        aria-labelledby={labelId}
        className="gantt-color-grid"
        layout="grid"
        selectionMode="single"
        selectionBehavior="replace"
        disallowEmptySelection
        selectedKeys={[current]}
        onSelectionChange={(keys) => {
          if (keys === "all") return;
          const [key] = keys;
          if (typeof key === "string") onChange(key);
        }}
      >
        {choices.map((key) => (
          <ListBoxItem
            key={key}
            id={key}
            className="gantt-color-swatch"
            aria-label={label(key)}
            textValue={label(key)}
            style={{ backgroundColor: ganttBarColor(key, tokenToCSSVar) }}
          >
            {({ isSelected }) => (
              <span title={label(key)} aria-hidden="true">
                {isSelected && <span className="gantt-color-check">✓</span>}
              </span>
            )}
          </ListBoxItem>
        ))}
      </ListBox>
    </div>
  );
}
