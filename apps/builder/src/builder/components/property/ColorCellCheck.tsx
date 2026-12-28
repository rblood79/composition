import { Check } from "lucide-react";

import "./ColorCell.css";
import { iconEditProps } from "../../../utils/ui/uiConstants";

/** 선택된 색 견본의 ✓ — `.color-cell` 을 쓰는 격자가 모두 같이 쓴다. */
export function ColorCellCheck() {
  return (
    <Check
      aria-hidden="true"
      className="color-cell__check"
      size={iconEditProps.size}
      strokeWidth={1}
    />
  );
}
