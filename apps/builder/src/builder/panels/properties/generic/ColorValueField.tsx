import { memo, useMemo } from "react";
import type { ResolvedField } from "@composition/shared";
import { isRacColorString } from "../../../../../../../packages/shared/src/catalog/document/colorValue";
import { readThemeTokenValue } from "../../../../../../../packages/shared/src/catalog/document/themedToken";
import { catalogFillColorOf } from "../../../../../../../packages/shared/src/catalog/resolution/resolver";
import {
  ganttBadgeColors,
  ganttBarColor,
} from "../../../../../../../packages/shared/src/catalog/rule/ganttBarColors";
import {
  useResolvedSkiaTheme,
  useThemeConfigVersion,
} from "../../../../stores/themeConfigStore";
import {
  ColorValueTrigger,
  type NamedColorSections,
} from "../../../components/property/ColorValueTrigger";
import { PropertyInput } from "../../../components/property/PropertyInput";
import { useSelectionState } from "../../../components/property/propertySelection";
import { capitalize, variantGridSections } from "./fieldEditor";

/** 일정 · Gantt 가 받는 색 이름 (Badge variant) 과 문서 테마에서의 값 — Canvas 가 칠하는 값과 같다. */
function useBadgeColorNames(): NamedColorSections {
  const themeVersion = useThemeConfigVersion();
  const mode = useResolvedSkiaTheme();
  return useMemo(() => {
    // 토큰 값은 제자리에서 바뀌는 테마 맵에 있다 — 설치 신호로 다시 읽는다.
    void themeVersion;
    const hexOf = (name: string) =>
      ganttBarColor(
        name,
        (ref) =>
          catalogFillColorOf(readThemeTokenValue(ref, "color", mode)) ??
          "#00000000",
      );
    return variantGridSections(
      ganttBadgeColors().map((value) => ({ value })),
    ).map((section) =>
      section.map((value) => ({
        value,
        label: capitalize(value),
        hex: hexOf(value),
      })),
    );
  }, [themeVersion, mode]);
}

const BARE_HEX = /^([0-9a-f]{6}|[0-9a-f]{8})$/i;
const HEX_VALUE = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;

export interface ColorValueFieldProps {
  field: ResolvedField;
  value: unknown;
  onChange: (value: unknown) => void;
  invalidMessage: string;
  stateNames?: readonly string[];
}

/**
 * 색을 글자로 저장하는 prop — 견본 버튼 (공용 피커) + 글자 입력. 컴포넌트 prop 은 테마 색 토큰을 받지
 * 않으므로 피커에 Theme 팔레트가 없다.
 *
 * - `color`: CSS 색 글자 그대로.
 * - `named-color`: 색 이름도 값이다 (`ganttBadgeColors`) — 피커에 이름 격자가 있다.
 * - `rac-color` (ADR-258 Decision 1): only a color RAC accepts (`isRacColorString` — `#rrggbb` ·
 *   `rgb(r, g, b)` · `hsl(…)` · `hsb(…)`, comma syntax) is written. Anything else (`red` ·
 *   `rgb(255 0 0)`) writes nothing and names the error in the field; empty clears to the binding
 *   default.
 */
export const ColorValueField = memo(function ColorValueField(
  props: ColorValueFieldProps,
) {
  return props.field.kind === "named-color" ? (
    <NamedColorValueField {...props} />
  ) : (
    <ColorTextField {...props} />
  );
});

function NamedColorValueField(props: ColorValueFieldProps) {
  return <ColorTextField {...props} names={useBadgeColorNames()} />;
}

function ColorTextField({
  field,
  value,
  onChange,
  invalidMessage,
  stateNames,
  names,
}: ColorValueFieldProps & { names?: NamedColorSections }) {
  // The refusal belongs to the element it was typed on: another selection clears it (the fields
  // stay mounted across a selection of the same type).
  const [invalid, setInvalid] = useSelectionState(false);
  const text = value == null ? "" : String(value);
  // 색 코드는 공용 색 입력과 같이 `#` 없는 대문자로 보인다 — 입력은 어느 쪽이든 받는다
  const shown = HEX_VALUE.test(text) ? text.slice(1).toUpperCase() : text;
  const commit = (raw: string) => {
    const typed = raw.trim();
    const next = BARE_HEX.test(typed) ? `#${typed}` : typed;
    const refused =
      field.kind === "rac-color" && next !== "" && !isRacColorString(next);
    setInvalid(refused);
    if (!refused) onChange(next === "" ? undefined : next);
  };
  return (
    <PropertyInput
      label={field.label}
      value={shown}
      onChange={commit}
      stateNames={field.kind === "rac-color" ? undefined : stateNames}
      startControl={
        <ColorValueTrigger
          label={field.label}
          value={text}
          onChange={commit}
          names={names}
        />
      }
      afterControl={
        invalid ? (
          <span slot="description" role="alert" data-rac-color-invalid="">
            {invalidMessage}
          </span>
        ) : undefined
      }
    />
  );
}
