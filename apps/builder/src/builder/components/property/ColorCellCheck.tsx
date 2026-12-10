import { Check } from "lucide-react";

import "./ColorCell.css";

/** 선택된 색 견본의 ✓ — `.color-cell` 을 쓰는 격자가 모두 같이 쓴다. */
export function ColorCellCheck() {
  return (
    <Check
      aria-hidden="true"
      className="color-cell__check"
      size={14}
      strokeWidth={1}
    />
  );
}
