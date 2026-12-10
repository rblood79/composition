import {
  ColorSwatch,
  type ColorSwatchProps,
} from "@composition/shared/components/ColorSwatch";

import { colorOverChecker } from "./transparency";

/** 빌더 패널의 색 견본 — 투명한 색은 체크무늬 위에 보인다. */
export function PanelColorSwatch({ color }: Pick<ColorSwatchProps, "color">) {
  return (
    <ColorSwatch
      color={color}
      style={({ color: shown, defaultStyle }) => ({
        ...defaultStyle,
        backgroundColor: undefined,
        ...colorOverChecker(
          shown.toString("css"),
          shown.getChannelValue("alpha"),
        ),
      })}
    />
  );
}
