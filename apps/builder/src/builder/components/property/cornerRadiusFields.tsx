/** 네 모서리 칸 (Style 탭 Border · Chart 막대 모서리) 의 아이콘 · 이름. 배치는 `.style-border-corners`. */
import type { ComponentType } from "react";
import { CornerRadius, type CornerRadiusCorner } from "../icons";

type CornerIcon = ComponentType<{
  color?: string;
  size?: number;
  strokeWidth?: number;
}>;

// 코너 글리프가 라벨 (panel-ui 02 — 대조 B5; 종전 「TL」 글자 suffix). 접근 이름은 label 그대로.
export const CORNER_ICONS: Record<CornerRadiusCorner, CornerIcon> = {
  tl: (p) => <CornerRadius corner="tl" {...p} />,
  tr: (p) => <CornerRadius corner="tr" {...p} />,
  bl: (p) => <CornerRadius corner="bl" {...p} />,
  br: (p) => <CornerRadius corner="br" {...p} />,
};

export const CORNER_LABELS: Record<CornerRadiusCorner, string> = {
  tl: "Top left radius",
  tr: "Top right radius",
  bl: "Bottom left radius",
  br: "Bottom right radius",
};
